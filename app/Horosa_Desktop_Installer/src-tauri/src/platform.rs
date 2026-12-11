//! 宿主平台差异的收口(macOS / Linux):内置运行时子目录、「用系统默认程序打开」、系统版本串。
//! 规矩:新写平台分支一律加在这里,业务模块只调这里的函数,不在各处散写 cfg。

use super::*;

/// 运行时包里内置 Python / Java / bundle 所在的子目录名:`runtime/<这个>/…`。
/// 与 Horosa-Web/start_horosa_local.sh 的 RUNTIME_PLAT 同一取值(脚本按 uname 判定)。
#[cfg(target_os = "macos")]
pub(crate) const RUNTIME_PLATFORM_DIR: &str = "mac";
#[cfg(not(target_os = "macos"))]
pub(crate) const RUNTIME_PLATFORM_DIR: &str = "linux";

/// `runtime/<平台>/<rest>` 相对路径(rest 不带前导 /)。
pub(crate) fn runtime_platform_rel(rest: &str) -> String {
    format!("runtime/{}/{}", RUNTIME_PLATFORM_DIR, rest)
}

/// 用系统默认程序打开一个 URL 或文件(macOS `open`;Linux `xdg-open`)。
/// 调用方负责校验参数(外链只放行 http/https);参数作独立 arg 传入,不经 shell。
pub(crate) fn system_open_command() -> Command {
    #[cfg(target_os = "macos")]
    {
        Command::new("open")
    }
    #[cfg(not(target_os = "macos"))]
    {
        host_command("xdg-open")
    }
}

/// 起一个「宿主系统」的子进程(脚本、xdg-open、notify-send、用户配置的 MCP 服务器……)。
/// AppImage 的 AppRun 会往环境里塞 LD_LIBRARY_PATH / PYTHONHOME / GTK_PATH 等指向包内旧库的变量;
/// 原样传给子进程,宿主的 dirname 等会加载包内旧 libsystemd 直接失败(实测启动脚本第 8 行即退出)、
/// 运行时的 Python 会被 PYTHONHOME 带偏。这里把这些变量从子进程环境里剔掉(只剔指向 $APPDIR 的条目)。
/// 不是 AppImage(deb、开发构建、macOS)时与 Command::new 完全相同。
pub(crate) fn host_command(program: impl AsRef<std::ffi::OsStr>) -> Command {
    #[allow(unused_mut)]
    let mut command = Command::new(program);
    #[cfg(target_os = "linux")]
    scrub_appimage_env(&mut command);
    command
}

#[cfg(target_os = "linux")]
fn scrub_appimage_env(command: &mut Command) {
    let Some(appdir) = std::env::var_os("APPDIR").map(PathBuf::from) else {
        return;
    };
    // 路径列表类:去掉 $APPDIR 下的条目,留下宿主原有的
    const PATH_LISTS: &[&str] = &[
        "PATH",
        "LD_LIBRARY_PATH",
        "XDG_DATA_DIRS",
        "PYTHONPATH",
        "PERLLIB",
        "GI_TYPELIB_PATH",
        "QT_PLUGIN_PATH",
        "GST_PLUGIN_SYSTEM_PATH",
        "GST_PLUGIN_SYSTEM_PATH_1_0",
    ];
    for var in PATH_LISTS {
        let Some(value) = std::env::var_os(var) else {
            continue;
        };
        let kept: Vec<PathBuf> = std::env::split_paths(&value)
            .filter(|p| !p.as_os_str().is_empty() && !p.starts_with(&appdir))
            .collect();
        match std::env::join_paths(&kept) {
            Ok(joined) if !kept.is_empty() => {
                command.env(var, joined);
            }
            _ => {
                command.env_remove(var);
            }
        }
    }
    // 只为包内 GTK 服务的单值变量:宿主程序不该继承
    const APPIMAGE_ONLY: &[&str] = &[
        "PYTHONHOME",
        "APPDIR",
        "GSETTINGS_SCHEMA_DIR",
        "GTK_DATA_PREFIX",
        "GTK_THEME",
        "GTK_EXE_PREFIX",
        "GTK_PATH",
        "GTK_IM_MODULE_FILE",
        "GDK_PIXBUF_MODULE_FILE",
        "GIO_EXTRA_MODULES",
        "GDK_BACKEND",
    ];
    for var in APPIMAGE_ONLY {
        command.env_remove(var);
    }
}

/// 打开 URL / 文件,不等待、不出声(失败只回 Err,由调用方决定要不要提示)。
pub(crate) fn system_open(target: impl AsRef<std::ffi::OsStr>) -> std::io::Result<()> {
    system_open_command()
        .arg(target)
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map(|_| ())
}

/// 在文件管理器里显示某个文件(macOS `open -R` 选中它;Linux 打开它所在的目录)。
pub(crate) fn reveal_in_file_manager(path: &Path) {
    #[cfg(target_os = "macos")]
    {
        let _ = Command::new("/usr/bin/open")
            .arg("-R")
            .arg(path)
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status();
    }
    #[cfg(not(target_os = "macos"))]
    {
        let dir = path.parent().unwrap_or(path);
        let _ = system_open(dir);
    }
}

/// 诊断包 system-info 里的系统版本段(macOS `sw_vers` 原文;Linux /etc/os-release 的 PRETTY_NAME + 内核版本)。
pub(crate) fn host_os_version_text() -> String {
    #[cfg(target_os = "macos")]
    {
        Command::new("/usr/bin/sw_vers")
            .output()
            .map(|o| String::from_utf8_lossy(&o.stdout).to_string())
            .unwrap_or_default()
    }
    #[cfg(not(target_os = "macos"))]
    {
        let pretty = fs::read_to_string("/etc/os-release")
            .ok()
            .and_then(|text| {
                text.lines()
                    .find_map(|l| l.strip_prefix("PRETTY_NAME="))
                    .map(|v| v.trim_matches('"').to_string())
            })
            .unwrap_or_default();
        let kernel = fs::read_to_string("/proc/sys/kernel/osrelease")
            .map(|s| s.trim().to_string())
            .unwrap_or_default();
        format!(
            "OSName={}\nKernel={}\nArch={}\n",
            pretty,
            kernel,
            std::env::consts::ARCH
        )
    }
}

/// 共享资产根(运行时 / 下载缓存 / 安装来源标记都在它下面):
/// macOS = /Users/Shared/Horosa(.pkg 装给全机账户共用);
/// Linux = $XDG_DATA_HOME/Horosa(缺省 ~/.local/share/Horosa)——Linux 桌面安装包(AppImage / deb)不带 root 后装步骤,
/// 运行时按账户下载解压到这里。两平台都可用 HOROSA_SHARED_RUNTIME_DIR 整体改位置(见 runtime_paths)。
pub(crate) fn default_shared_assets_root() -> PathBuf {
    #[cfg(target_os = "macos")]
    {
        PathBuf::from("/Users/Shared/Horosa")
    }
    #[cfg(not(target_os = "macos"))]
    {
        let data_home = std::env::var_os("XDG_DATA_HOME")
            .map(PathBuf::from)
            .filter(|p| p.is_absolute())
            .or_else(|| std::env::var_os("HOME").map(|h| PathBuf::from(h).join(".local/share")))
            .unwrap_or_else(|| PathBuf::from("/tmp"));
        data_home.join("Horosa")
    }
}

/// 每扇网页视图建窗时额外挂的平台脚本(主窗口 + 次窗口都挂;没有则 None)。
/// macOS:无。Linux:见 `LINUX_CJK_FONT_ALIAS_INIT_SCRIPT`。
pub(crate) fn webview_platform_init_script() -> Option<&'static str> {
    #[cfg(target_os = "linux")]
    {
        Some(LINUX_CJK_FONT_ALIAS_INIT_SCRIPT)
    }
    #[cfg(not(target_os = "linux"))]
    {
        None
    }
}

/// Linux:把前端写死的 Mac / Windows 中文字体名映射到本机已装的简体中文字体(只管中日韩字符区段)。
///
/// 前端字体栈按 macOS 写:图表文字 `Helvetica Light`、界面 `-apple-system, "PingFang SC"`、
/// 典籍 `"Songti SC", "STSong"`……Linux 上这些字体都不存在,WebKitGTK 只能对每段中文逐字走
/// fontconfig 兜底(FcFontSort),首次进一个页签要多花成百上千毫秒排版
/// (实测 8 个主页签首访合计 6.1 s → 3.4 s;排版 918 → 338 ms、脚本 956 → 470 ms)。
/// 兜底在英文 locale 下还会挑中「Noto Sans CJK JP」,中文按日本字形画(直、骨、角、化等)。
///
/// 做法:页面最早时刻注入一段 @font-face,给这些字体名各定义一个只覆盖中日韩区段(unicode-range)的别名,
/// 依次试本机真有的同名字体 → Noto CJK SC → 思源 → 文泉驿 → Droid Sans Fallback;
/// 拉丁字母、数字与扩展 B 以后的罕见字(交给随包的 HorosaRareCJK)仍走原字体栈,外观不变。
/// local() 不发网络请求,不受页面 CSP 的 font-src 限制;两个页面源的 style-src 都放行 inline。
#[cfg(target_os = "linux")]
const LINUX_CJK_FONT_ALIAS_INIT_SCRIPT: &str = r#"(function () {
  if (window.__horosaLinuxFontAlias) { return; }
  window.__horosaLinuxFontAlias = true;
  var RANGE = 'U+2E80-2FDF,U+3000-312F,U+3190-31FF,U+3200-33FF,U+3400-4DBF,U+4E00-9FFF,U+F900-FAFF,U+FE10-FE1F,U+FE30-FE4F,U+FF00-FFEF';
  var SANS = ['Noto Sans CJK SC', 'Source Han Sans SC', 'Source Han Sans CN', 'Noto Sans SC', 'WenQuanYi Micro Hei', 'WenQuanYi Zen Hei', 'Droid Sans Fallback'];
  var SERIF = ['Noto Serif CJK SC', 'Source Han Serif SC', 'Source Han Serif CN', 'Noto Serif SC', 'AR PL UMing CN'].concat(SANS);
  var KAI = ['AR PL UKai CN', 'LXGW WenKai'].concat(SERIF);
  var GROUPS = [
    [SANS, ['PingFang SC', 'PingFang TC', 'PingFang HK', '-apple-system', 'BlinkMacSystemFont', 'SF Pro Text', 'SF Pro Display', 'Helvetica Light', 'Hiragino Sans GB', 'Heiti SC', 'STHeiti', 'Microsoft YaHei']],
    [SERIF, ['Songti SC', 'STSong', 'SimSun', 'song']],
    [KAI, ['Kaiti SC', 'STKaiti', 'KaiTi']]
  ];
  var css = '';
  GROUPS.forEach(function (g) {
    g[1].forEach(function (name) {
      var src = [name].concat(g[0]).map(function (n) { return 'local("' + n + '")'; }).join(',');
      css += '@font-face{font-family:"' + name + '";src:' + src + ';unicode-range:' + RANGE + ';font-weight:1 1000;}\n';
    });
  });
  function put() {
    var root = document.head || document.documentElement;
    if (!root) { return false; }
    var style = document.createElement('style');
    style.id = 'horosa-linux-cjk-font-alias';
    style.textContent = css;
    root.appendChild(style);
    return true;
  }
  if (!put()) { document.addEventListener('readystatechange', put, { once: true }); }
})();"#;

/// Linux:把 SIGTERM / SIGHUP / SIGINT 当成「正常退出」。
///
/// 注销、关机、`kill`、关掉启动它的终端,发的都是这几个信号;缺省处置是立刻终止进程,
/// 退出清理(stop 脚本回收 Java / Python 后端)一步都不跑,后端成孤儿常驻吃内存,直到下次启动才被回收。
/// 这里把信号转成 `app.exit(0)`,走与菜单「退出」同一条清理路径(RunEvent::ExitRequested → spawn_exit_cleanup)。
/// 信号处理函数只往自建管道写一个字节(异步信号安全);SA_RESETHAND 让第二次收到同一信号时按缺省处置直接终止,
/// 事件循环卡死时仍能被结束。macOS 上无操作(注销走 AppKit terminate:,本就回调 RunEvent::Exit)。
#[cfg(target_os = "linux")]
pub(crate) fn install_termination_handler(app: &tauri::AppHandle) {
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
pub(crate) fn install_termination_handler(_app: &tauri::AppHandle) {}
