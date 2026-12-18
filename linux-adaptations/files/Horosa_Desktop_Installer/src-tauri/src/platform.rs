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

// ───────────────────────── 菜单栏(非 macOS)─────────────────────────
//
// macOS 的菜单栏靠一批「系统自带项」(退出 / 关闭窗口 / 最小化 / 全屏 / 隐藏 / 服务…)。Linux 上菜单库(muda,GTK)
// 不支持其中大半,建菜单时静默丢掉:结果是菜单里没有「退出」、「窗口」菜单整个是空的、分隔线叠在一起,
// 还留着一条只对 .app 有意义的「移入『应用程序』文件夹」。这里按同一批菜单项重排一份 Linux 版:
// 系统项换成自己接事件的普通项(退出 Ctrl+Q、关闭窗口 Ctrl+W、全屏 F11),去掉 Mac 专属项与空菜单。

pub(crate) const MENU_PLATFORM_QUIT: &str = "platform_quit";
pub(crate) const MENU_PLATFORM_CLOSE_WINDOW: &str = "platform_close_window";
pub(crate) const MENU_PLATFORM_FULLSCREEN: &str = "platform_fullscreen";

/// 应用菜单的标题。macOS 由系统按应用名显示;Linux 的菜单栏画在窗口里,跟着界面显示语言走。
pub(crate) fn app_menu_title() -> String {
    app_menu_title_for(shell_script())
}

pub(crate) fn app_menu_title_for(script: ShellScript) -> String {
    if cfg!(target_os = "macos") {
        return APP_NAME.to_string();
    }
    match script {
        ShellScript::En => "Horosa".to_string(),
        ShellScript::Hant => "星闕".to_string(),
        ShellScript::Hans => APP_NAME.to_string(),
    }
}

/// `build_menu` 建好的各菜单项(引用);字段与 ui_menu.rs 里的局部变量同名。上游加了新菜单项时这里要跟着加。
pub(crate) struct PlatformMenuItems<'a, R: Runtime> {
    pub(crate) preferences: &'a MenuItem<R>,
    pub(crate) check_updates: &'a MenuItem<R>,
    pub(crate) reinstall_runtime: &'a MenuItem<R>,
    pub(crate) restart_services: &'a MenuItem<R>,
    pub(crate) show_main_window: &'a MenuItem<R>,
    pub(crate) show_diagnostics: &'a MenuItem<R>,
    pub(crate) open_logs: &'a MenuItem<R>,
    pub(crate) open_data: &'a MenuItem<R>,
    pub(crate) open_runtime: &'a MenuItem<R>,
    pub(crate) reload_main: &'a MenuItem<R>,
    pub(crate) open_releases: &'a MenuItem<R>,
    pub(crate) zoom_in: &'a MenuItem<R>,
    pub(crate) zoom_out: &'a MenuItem<R>,
    pub(crate) zoom_reset: &'a MenuItem<R>,
    pub(crate) chart_new: &'a MenuItem<R>,
    pub(crate) chart_list: &'a MenuItem<R>,
    pub(crate) case_list: &'a MenuItem<R>,
    pub(crate) chart_save: &'a MenuItem<R>,
    pub(crate) palette: &'a MenuItem<R>,
    pub(crate) nav_back: &'a MenuItem<R>,
    pub(crate) nav_forward: &'a MenuItem<R>,
    pub(crate) ai_open: &'a MenuItem<R>,
    pub(crate) manual: &'a MenuItem<R>,
    pub(crate) shortcuts: &'a MenuItem<R>,
}

/// 非 macOS 的菜单栏(见上方说明)。返回 None = 本平台用上游原样的菜单(macOS)。
pub(crate) fn build_platform_menu<R: Runtime>(
    app: &tauri::AppHandle<R>,
    items: &PlatformMenuItems<'_, R>,
) -> Option<tauri::Result<Menu<R>>> {
    if cfg!(target_os = "macos") {
        return None;
    }
    Some(build_platform_menu_inner(app, items))
}

fn build_platform_menu_inner<R: Runtime>(
    app: &tauri::AppHandle<R>,
    i: &PlatformMenuItems<'_, R>,
) -> tauri::Result<Menu<R>> {
    let sep = || PredefinedMenuItem::separator(app);
    let quit = MenuItem::with_id(
        app,
        MENU_PLATFORM_QUIT,
        &shell_text("menu.quit"),
        true,
        Some("CmdOrCtrl+Q"),
    )?;
    let close_window = MenuItem::with_id(
        app,
        MENU_PLATFORM_CLOSE_WINDOW,
        &shell_text("menu.close_window"),
        true,
        Some("CmdOrCtrl+W"),
    )?;
    let fullscreen = MenuItem::with_id(
        app,
        MENU_PLATFORM_FULLSCREEN,
        &shell_text("menu.fullscreen"),
        true,
        Some("F11"),
    )?;

    let app_menu = Submenu::with_items(
        app,
        app_menu_title(),
        true,
        &[
            &PredefinedMenuItem::about(app, Some(&shell_text("menu.about")), None)?,
            &sep()?,
            i.preferences,
            &sep()?,
            i.check_updates,
            i.reinstall_runtime,
            i.restart_services,
            &sep()?,
            &quit,
        ],
    )?;
    let file_menu = Submenu::with_items(
        app,
        &shell_text("menu.file"),
        true,
        &[
            i.chart_new,
            i.chart_list,
            i.case_list,
            &sep()?,
            i.chart_save,
            &sep()?,
            i.show_main_window,
            i.show_diagnostics,
            &sep()?,
            i.open_runtime,
            i.open_logs,
            i.open_data,
            &sep()?,
            &close_window,
        ],
    )?;
    let edit_menu = Submenu::with_items(
        app,
        &shell_text("menu.edit"),
        true,
        &[
            &PredefinedMenuItem::cut(app, Some(&shell_text("menu.cut")))?,
            &PredefinedMenuItem::copy(app, Some(&shell_text("menu.copy")))?,
            &PredefinedMenuItem::paste(app, Some(&shell_text("menu.paste")))?,
            &PredefinedMenuItem::select_all(app, Some(&shell_text("menu.select_all")))?,
        ],
    )?;
    let view_menu = Submenu::with_items(
        app,
        &shell_text("menu.view"),
        true,
        &[
            i.palette,
            i.nav_back,
            i.nav_forward,
            i.ai_open,
            &sep()?,
            i.reload_main,
            &sep()?,
            i.zoom_in,
            i.zoom_out,
            i.zoom_reset,
            &sep()?,
            &fullscreen,
        ],
    )?;
    let help_menu = Submenu::with_items(
        app,
        &shell_text("menu.help"),
        true,
        &[i.manual, i.shortcuts, &sep()?, i.open_releases],
    )?;
    Menu::with_items(
        app,
        &[&app_menu, &file_menu, &edit_menu, &view_menu, &help_menu],
    )
}

/// 上面三条自接事件的菜单项。返回 true = 这个 id 是它们之一(已处理)。
pub(crate) fn handle_platform_menu_event(app: &AppHandle, id: &str) -> bool {
    let focused = || {
        app.webview_windows()
            .into_values()
            .find(|w| w.is_focused().unwrap_or(false))
            .or_else(|| app.get_webview_window(MAIN_WINDOW_LABEL))
    };
    match id {
        // 与 SIGTERM 同一条路:走正常退出流程,后端随之回收
        MENU_PLATFORM_QUIT => app.exit(0),
        MENU_PLATFORM_CLOSE_WINDOW => {
            if let Some(window) = focused() {
                let _ = window.close();
            }
        }
        MENU_PLATFORM_FULLSCREEN => {
            if let Some(window) = focused() {
                let on = window.is_fullscreen().unwrap_or(false);
                let _ = window.set_fullscreen(!on);
            }
        }
        _ => return false,
    }
    true
}

// ───────────────────────── 启动时的环境适配(Linux)─────────────────────────

/// 进程最早时刻(GTK / WebKit 初始化之前)按本机环境补渲染相关的环境变量。用户自己设过的变量一律不动;
/// `HOROSA_GPU_WORKAROUND=0` 整个关掉。
///
/// 另外在这里打开 Xlib 的线程安全(见 `init_xlib_threads`;它与显卡无关,只是同样要赶在最前面)。
/// 环境变量目前只有一条:只有 NVIDIA 专有驱动一块显卡的机器,关掉 WebKitGTK 的 DMABUF 渲染路径
/// (`WEBKIT_DISABLE_DMABUF_RENDERER=1`)。这条路径在 NVIDIA 专有驱动上的通病是窗口全白或启动即崩;
/// 核显 / AMD / 核显 + 独显的混合机器不受影响,也就不动(在渲染正常的机器上关掉它,拖窗反而更卡,实测过)。
pub(crate) fn apply_startup_env_workarounds() {
    #[cfg(target_os = "linux")]
    {
        init_xlib_threads();
        if std::env::var_os("HOROSA_GPU_WORKAROUND").is_some_and(|v| v == "0") {
            return;
        }
        if std::env::var_os("WEBKIT_DISABLE_DMABUF_RENDERER").is_none()
            && Path::new("/sys/module/nvidia").exists()
            && only_nvidia_gpus(Path::new("/sys/class/drm"))
        {
            // 单线程阶段(main 的第一行),此时改环境变量是安全的
            std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1");
        }
    }
}

/// 打开 Xlib 的线程安全(`XInitThreads`),必须赶在进程里任何一次 Xlib 调用之前。
///
/// 为什么需要:窗口框架(Tauri)取显示器信息时会在「调用它的那个线程」上直接问 GDK 要工作区(读 `_NET_WORKAREA`),
/// 而外壳是在后台线程里摆主窗口的 —— 于是有两个线程同时用 GDK 的那条 X 连接。libX11 1.8 起线程安全是缺省打开的,
/// 所以新系统上相安无事;Ubuntu 22.04 的 libX11 是 1.7.5,缺省不加锁:两个线程的请求序号对不上,Xlib 判成「连接出错」,
/// GDK 随即 `_exit(1)` —— 表现是星阙启动几秒后(后端刚就绪、要显示主窗口时)整个消失,终端里一行报错都没有。
/// 这条是在发行版冒烟里用 strace 查出来的:主线程收到的是一条正常的应答,连接并没有断。
///
/// libX11 用 dlopen 取,不加链接依赖;系统里没有它(纯 Wayland 的精简系统)就什么都不做。库不卸载。
#[cfg(target_os = "linux")]
fn init_xlib_threads() {
    unsafe {
        let lib = libc::dlopen(
            b"libX11.so.6\0".as_ptr() as *const libc::c_char,
            libc::RTLD_NOW | libc::RTLD_GLOBAL,
        );
        if lib.is_null() {
            return;
        }
        let sym = libc::dlsym(lib, b"XInitThreads\0".as_ptr() as *const libc::c_char);
        if sym.is_null() {
            return;
        }
        let init: extern "C" fn() -> libc::c_int = std::mem::transmute(sym);
        init();
    }
}

/// `/sys/class/drm` 下的显卡(card0、card1…,不含 card0-DP-1 这类接口)是否全是 NVIDIA(PCI 厂商号 0x10de)。
/// 一块显卡都认不出时回 false(不乱开开关)。
#[cfg(any(target_os = "linux", test))]
pub(crate) fn only_nvidia_gpus(drm_root: &Path) -> bool {
    let Ok(entries) = fs::read_dir(drm_root) else {
        return false;
    };
    let (mut nvidia, mut other) = (0, 0);
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().to_string();
        let Some(index) = name.strip_prefix("card") else {
            continue;
        };
        if index.is_empty() || !index.bytes().all(|b| b.is_ascii_digit()) {
            continue;
        }
        match fs::read_to_string(entry.path().join("device/vendor")) {
            Ok(vendor) if vendor.trim().eq_ignore_ascii_case("0x10de") => nvidia += 1,
            Ok(_) => other += 1,
            Err(_) => {}
        }
    }
    nvidia > 0 && other == 0
}

/// 启动后在后台做的环境体检(不挡启动)。目前一条:系统里一个中文字体都没有时发一次通知 ——
/// 界面即使切到英文,盘面上的干支、星名、卦名仍是汉字,没有中文字体就全是方框,用户很难猜到原因。
/// 只提醒一次(应用数据目录里落一个标记);装上字体后不再出现。fontconfig 的 `fc-list` 不在时不判断。
pub(crate) fn spawn_environment_checks(app: &tauri::AppHandle) {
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
                if !out.status.success() || !String::from_utf8_lossy(&out.stdout).trim().is_empty() {
                    return;
                }
                let (title, body) = match shell_script() {
                    ShellScript::En => (
                        "No Chinese font installed",
                        "Chinese characters in charts will show as boxes. Install Noto CJK (Debian / Ubuntu: fonts-noto-cjk · Fedora: google-noto-sans-cjk-fonts · Arch: noto-fonts-cjk), then reopen Horosa.",
                    ),
                    ShellScript::Hant => (
                        "系統裡沒有中文字體",
                        "盤面上的漢字會顯示成方框。請安裝 Noto CJK(Debian / Ubuntu:fonts-noto-cjk · Fedora:google-noto-sans-cjk-fonts · Arch:noto-fonts-cjk),再重新打開星闕。",
                    ),
                    ShellScript::Hans => (
                        "系统里没有中文字体",
                        "盘面上的汉字会显示成方框。请安装 Noto CJK(Debian / Ubuntu:fonts-noto-cjk · Fedora:google-noto-sans-cjk-fonts · Arch:noto-fonts-cjk),再重新打开星阙。",
                    ),
                };
                show_macos_notification(title, body);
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
