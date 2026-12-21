//! 会话事件:终止信号的退出清理、桌面通知、启动后的环境体检。

use crate::*;

/// 注销、关机、`kill`、关掉启动它的终端都会发 SIGTERM / SIGHUP / SIGINT,缺省处置是立刻终止,
/// Java / Python 后端就成了孤儿。这里转成 `app.exit(0)`,走与菜单「退出」同一条清理路径。
/// 信号处理函数只写一个字节到自建管道;SA_RESETHAND 让第二次收到同一信号时直接终止。
#[cfg(target_os = "linux")]
pub(crate) fn install_termination_handler(app: &AppHandle) {
    use std::io::Read;
    use std::os::fd::FromRawFd;
    use std::sync::atomic::{AtomicI32, Ordering as AtomicOrdering};

    static SIGNAL_PIPE_WRITE: AtomicI32 = AtomicI32::new(-1);

    extern "C" fn on_termination_signal(sig: libc::c_int) {
        let fd = SIGNAL_PIPE_WRITE.load(AtomicOrdering::Relaxed);
        if fd >= 0 {
            let byte = sig as u8;
            unsafe {
                libc::write(fd, &byte as *const u8 as *const libc::c_void, 1);
            }
        }
    }

    if SIGNAL_PIPE_WRITE.load(AtomicOrdering::Relaxed) >= 0 {
        return;
    }
    let mut fds = [0 as libc::c_int; 2];
    if unsafe { libc::pipe2(fds.as_mut_ptr(), libc::O_CLOEXEC) } != 0 {
        return;
    }
    let mut reader = unsafe { std::fs::File::from_raw_fd(fds[0]) };
    let handle = app.clone();
    let spawned = std::thread::Builder::new()
        .name("horosa-termination".into())
        .spawn(move || {
            let mut byte = [0u8; 1];
            if reader.read_exact(&mut byte).is_ok() {
                handle.exit(0);
            }
        });
    if spawned.is_err() {
        unsafe {
            libc::close(fds[1]);
        }
        return;
    }
    SIGNAL_PIPE_WRITE.store(fds[1], AtomicOrdering::Relaxed);
    for sig in [libc::SIGTERM, libc::SIGHUP, libc::SIGINT] {
        unsafe {
            let mut action: libc::sigaction = std::mem::zeroed();
            action.sa_sigaction = on_termination_signal as extern "C" fn(libc::c_int) as usize;
            action.sa_flags = libc::SA_RESTART | libc::SA_RESETHAND;
            libc::sigemptyset(&mut action.sa_mask);
            libc::sigaction(sig, &action, std::ptr::null_mut());
        }
    }
}

#[cfg(not(target_os = "linux"))]
pub(crate) fn install_termination_handler(_app: &AppHandle) {}

/// 没装 notify-send 就不发:通知只是状态提示。函数名沿用 macOS 版(notify.rs),调用方不分平台。
#[cfg(not(target_os = "macos"))]
pub(crate) fn show_macos_notification(title: &str, body: &str) {
    let _ = spawn_detached(
        host_command("notify-send")
            .args(["--app-name", APP_NAME, "--", title, body])
            .stdout(Stdio::null())
            .stderr(Stdio::null()),
    );
}

/// 系统里没有中文字体时提醒一次:盘面上的汉字会全是方框,英文界面的用户很难猜到原因。
pub(crate) fn spawn_environment_checks(app: &AppHandle) {
    #[cfg(target_os = "linux")]
    {
        let marker = app
            .path()
            .app_data_dir()
            .ok()
            .map(|dir| dir.join(".linux-cjk-font-hint-shown"));
        std::thread::Builder::new()
            .name("horosa-env-checks".into())
            .spawn(move || {
                std::thread::sleep(Duration::from_secs(8));
                if marker.as_ref().is_some_and(|m| m.exists()) {
                    return;
                }
                let Ok(out) = host_command("fc-list")
                    .args([":lang=zh", "family"])
                    .stdin(Stdio::null())
                    .stderr(Stdio::null())
                    .output()
                else {
                    return;
                };
                if !out.status.success() || !String::from_utf8_lossy(&out.stdout).trim().is_empty()
                {
                    return;
                }
                let script = shell_script();
                let title = linux_text("cjk_font.title", script);
                let body = linux_text("cjk_font.body", script);
                show_macos_notification(&title, &body);
                if let Some(marker) = marker {
                    let _ = fs::write(marker, b"1\n");
                }
            })
            .ok();
    }
    #[cfg(not(target_os = "linux"))]
    {
        let _ = app;
    }
}
