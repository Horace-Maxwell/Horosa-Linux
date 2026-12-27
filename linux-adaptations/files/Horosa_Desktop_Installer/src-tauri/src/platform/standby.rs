//! 后台待命(菜单里的开关,缺省关):关掉主窗口只是藏起来,下次启动把它叫回前台,不必重新开机。
//! 藏着的那个进程在运行时目录里开一个套接字;新启动的进程先连它,连上就让它显示出来,自己退出。

use crate::*;

#[cfg(target_os = "linux")]
mod imp {
    use super::*;
    use std::io::{Read, Write};
    use std::os::fd::AsRawFd;
    use std::os::unix::net::{UnixListener, UnixStream};

    /// 藏了这么久没人叫就真的退出,把内存还给系统
    const MAX_HIDDEN: Duration = Duration::from_secs(2 * 60 * 60);

    /// 刚叫回前台的时刻。关窗那一下按键若还压在网页进程里,会在重新显示时补到,窗口就一闪又没了:这一小段里的关窗不作数
    static SHOWN: Mutex<Option<Instant>> = Mutex::new(None);

    /// 同一个用户换了 HOME / 数据目录就是另一份数据,互不相认。没有 XDG_RUNTIME_DIR 时不提供待命。
    fn socket_path() -> Option<PathBuf> {
        let dir = std::env::var_os("XDG_RUNTIME_DIR")
            .map(PathBuf::from)
            .filter(|dir| dir.is_absolute())?;
        let mut hash = Sha256::new();
        for name in [
            "HOME",
            "XDG_CONFIG_HOME",
            "XDG_DATA_HOME",
            "HOROSA_SHARED_RUNTIME_DIR",
        ] {
            hash.update(
                std::env::var_os(name)
                    .unwrap_or_default()
                    .as_encoded_bytes(),
            );
            hash.update([0]);
        }
        let id: String = hash.finalize()[..6]
            .iter()
            .map(|b| format!("{b:02x}"))
            .collect();
        Some(dir.join(format!("horosa-standby-{id}.sock")))
    }

    /// 建菜单时 Tauri 的路径服务还没就绪,自己按环境变量找配置目录
    fn switch_path() -> Option<PathBuf> {
        let config = std::env::var_os("XDG_CONFIG_HOME")
            .map(PathBuf::from)
            .filter(|dir| dir.is_absolute())
            .or_else(|| std::env::var_os("HOME").map(|home| PathBuf::from(home).join(".config")))?;
        Some(config.join("com.horacedong.horosa/linux-standby"))
    }

    pub(crate) fn standby_enabled() -> bool {
        switch_path().is_some_and(|path| path.exists())
    }

    pub(crate) fn toggle_standby() {
        let Some(path) = switch_path() else { return };
        if path.exists() {
            let _ = fs::remove_file(&path);
        } else {
            let _ = path.parent().map(fs::create_dir_all);
            let _ = fs::write(&path, b"");
        }
    }

    /// 装了新版:磁盘上的程序已经不是正在跑的这一个
    fn program_replaced() -> bool {
        fs::read_link("/proc/self/exe")
            .is_ok_and(|exe| exe.to_string_lossy().ends_with(" (deleted)"))
    }

    /// 开机第一件事。返回 true = 已经把藏着的窗口叫出来了,本进程可以退出。
    pub(crate) fn wake_standby() -> bool {
        socket_path().is_some_and(|path| wake_at(&path))
    }

    pub(super) fn wake_at(path: &Path) -> bool {
        let Ok(mut stream) = UnixStream::connect(path) else {
            return false;
        };
        let _ = stream.set_read_timeout(Some(Duration::from_secs(8)));
        // 桌面环境发给本进程的「允许抢到前台」凭据,转交给真正要显示的窗口
        let token = ["XDG_ACTIVATION_TOKEN", "DESKTOP_STARTUP_ID"]
            .iter()
            .find_map(|name| std::env::var(name).ok())
            .unwrap_or_default();
        if stream.write_all(format!("{token}\n").as_bytes()).is_err() {
            return false;
        }
        // 回一个字节 = 已显示;不回就断开 = 它让位(装了新版),此时它已退出、端口也还了
        let mut reply = [0u8; 1];
        matches!(stream.read(&mut reply), Ok(1))
    }

    /// 主窗口要关时问一句。返回 true = 改为藏起来。
    pub(crate) fn hide_instead_of_close(app: &AppHandle, label: &str) -> bool {
        if label != MAIN_WINDOW_LABEL
            || !standby_enabled()
            || app_is_exiting()
            || current_session_snapshot(app).is_none()
            || program_replaced()
        {
            return false;
        }
        let shown = SHOWN.lock().unwrap_or_else(|e| e.into_inner());
        if shown.is_some_and(|at| at.elapsed() < Duration::from_millis(400)) {
            return true;
        }
        let (Some(path), Some(window)) = (socket_path(), app.get_webview_window(label)) else {
            return false;
        };
        let _ = fs::remove_file(&path);
        let Ok(listener) = UnixListener::bind(&path) else {
            return false;
        };
        let handle = app.clone();
        let spawned = thread::Builder::new()
            .name("horosa-standby".into())
            .spawn(move || {
                let caller = wait_for_caller(&listener, MAX_HIDDEN);
                let _ = fs::remove_file(&path);
                match caller {
                    Some((mut stream, token)) => {
                        let shown = handle.clone();
                        let _ = handle.run_on_main_thread(move || {
                            show_again(&shown, &token);
                            let _ = stream.write_all(b"1");
                        });
                    }
                    None => handle.exit(0),
                }
            });
        if spawned.is_err() {
            return false;
        }
        let _ = window.hide();
        true
    }

    /// 等到有人来叫;到时、或程序被换成新版则返回 None。让位时连接留着不关,进程一退系统替我们断开。
    pub(super) fn wait_for_caller(
        listener: &UnixListener,
        limit: Duration,
    ) -> Option<(UnixStream, String)> {
        let started = Instant::now();
        loop {
            let left = limit.checked_sub(started.elapsed())?;
            let mut poll = libc::pollfd {
                fd: listener.as_raw_fd(),
                events: libc::POLLIN,
                revents: 0,
            };
            let wait = left.min(Duration::from_secs(60)).as_millis() as libc::c_int;
            let ready = unsafe { libc::poll(&mut poll, 1, wait) } > 0;
            let caller = ready.then(|| listener.accept().ok()).flatten();
            if program_replaced() {
                std::mem::forget(caller);
                return None;
            }
            if let Some((mut stream, _)) = caller {
                let _ = stream.set_read_timeout(Some(Duration::from_secs(2)));
                let mut token = Vec::new();
                let mut byte = [0u8; 1];
                while token.len() < 512
                    && matches!(stream.read(&mut byte), Ok(1))
                    && byte[0] != b'\n'
                {
                    token.push(byte[0]);
                }
                return Some((stream, String::from_utf8_lossy(&token).into_owned()));
            }
        }
    }

    fn show_again(app: &AppHandle, token: &str) {
        use gtk::prelude::GtkWindowExt;
        let Some(window) = app.get_webview_window(MAIN_WINDOW_LABEL) else {
            return;
        };
        if let Ok(gtk_window) = window.gtk_window() {
            if !token.is_empty() {
                gtk_window.set_startup_id(token);
            }
            *SHOWN.lock().unwrap_or_else(|e| e.into_inner()) = Some(Instant::now());
            let _ = window.show();
            gtk_window.present();
        }
    }
}

#[cfg(target_os = "linux")]
pub(crate) use imp::{hide_instead_of_close, standby_enabled, toggle_standby, wake_standby};

#[cfg(not(target_os = "linux"))]
pub(crate) fn wake_standby() -> bool {
    false
}

#[cfg(not(target_os = "linux"))]
pub(crate) fn hide_instead_of_close(_app: &AppHandle, _label: &str) -> bool {
    false
}

#[cfg(all(test, target_os = "linux"))]
mod tests {
    use super::imp::{wait_for_caller, wake_at};
    use super::*;
    use std::io::Write;
    use std::os::unix::net::UnixListener;

    #[test]
    fn a_second_launch_wakes_the_hidden_window_and_leaves() {
        let dir = std::env::temp_dir().join(format!("horosa-standby-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let path = dir.join("s.sock");
        assert!(!wake_at(&path), "没有人在待命:照常启动");
        let listener = UnixListener::bind(&path).unwrap();
        let hidden = thread::spawn(move || {
            let (mut stream, _token) = wait_for_caller(&listener, Duration::from_secs(5)).unwrap();
            stream.write_all(b"1").unwrap();
        });
        assert!(wake_at(&path));
        hidden.join().unwrap();
        // 对方断开而没有回话 = 让位:照常启动
        fs::remove_file(&path).unwrap();
        let listener = UnixListener::bind(&path).unwrap();
        let leaving = thread::spawn(move || drop(listener.accept()));
        assert!(!wake_at(&path));
        leaving.join().unwrap();
        // 到时没人来叫
        fs::remove_file(&path).unwrap();
        let listener = UnixListener::bind(&path).unwrap();
        assert!(wait_for_caller(&listener, Duration::from_millis(30)).is_none());
        let _ = fs::remove_dir_all(&dir);
    }
}
