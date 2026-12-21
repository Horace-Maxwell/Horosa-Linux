//! 进程最早时刻(GTK / WebKit 初始化之前)按本机环境做的适配。

use crate::*;

/// 本程序改过的环境变量与用户原来的值(没设过 = None)。
#[cfg(target_os = "linux")]
static HOST_ENV: Mutex<Vec<(&str, Option<std::ffi::OsString>)>> = Mutex::new(Vec::new());

#[cfg(target_os = "linux")]
fn override_env(name: &'static str, value: impl AsRef<std::ffi::OsStr>) {
    if let Ok(mut saved) = HOST_ENV.lock() {
        saved.push((name, std::env::var_os(name)));
        std::env::set_var(name, value);
    }
}

/// 起宿主程序时把上面改过的变量还原成用户原来的值。
#[cfg(target_os = "linux")]
pub(super) fn restore_host_env(command: &mut Command) {
    for (name, original) in HOST_ENV.lock().iter().flat_map(|saved| saved.iter()) {
        match original {
            Some(value) => command.env(name, value),
            None => command.env_remove(name),
        };
    }
}

/// main 的第一行调:此时进程只有一个线程,改环境变量是安全的。用户自己设过的渲染变量不动。
pub(crate) fn apply_startup_env_workarounds() {
    #[cfg(target_os = "linux")]
    {
        init_xlib_threads();
        if std::env::var_os("APPDIR").is_some() {
            if let Some(list) = appimage_im_modules(
                std::env::var("GTK_IM_MODULE").ok().as_deref(),
                std::env::var("XMODIFIERS").ok().as_deref(),
            ) {
                override_env("GTK_IM_MODULE", list);
            }
        }
        if let Some(config) = super::fonts::prepare_font_config() {
            override_env("FONTCONFIG_FILE", config);
        }
        // 只有 NVIDIA 专有驱动一块显卡时,WebKitGTK 的 DMABUF 渲染会白屏或崩溃;有核显 / AMD 的机器关掉它反而更卡
        let disabled = std::env::var_os("HOROSA_GPU_WORKAROUND").is_some_and(|v| v == "0");
        if !disabled
            && std::env::var_os("WEBKIT_DISABLE_DMABUF_RENDERER").is_none()
            && Path::new("/sys/module/nvidia").exists()
            && only_nvidia_gpus(Path::new("/sys/class/drm"))
        {
            override_env("WEBKIT_DISABLE_DMABUF_RENDERER", "1");
        }
    }
}

/// AppImage 里只带了 ibus / fcitx / xim 三种输入法模块。GTK 按冒号列表依次找:用户点名的 → XMODIFIERS 里的 → XIM,
/// 点名的模块包里没有(hime、uim……)时还能经 XIM 打字。None = 不用改。
#[cfg(any(target_os = "linux", test))]
pub(crate) fn appimage_im_modules(
    requested: Option<&str>,
    xmodifiers: Option<&str>,
) -> Option<String> {
    let requested = requested.unwrap_or_default();
    let from_x = xmodifiers
        .and_then(|v| v.trim().strip_prefix("@im="))
        .filter(|v| *v != "none")
        .unwrap_or_default();
    let mut modules: Vec<&str> = Vec::new();
    for name in requested.split(':').chain([from_x]).map(str::trim) {
        if !name.is_empty() && !modules.contains(&name) {
            modules.push(name);
        }
    }
    if modules.is_empty() {
        return None;
    }
    if !modules.contains(&"xim") {
        modules.push("xim");
    }
    let list = modules.join(":");
    (list != requested).then_some(list)
}

/// Tauri 会在后台线程里直接用 GDK 的 X 连接。libX11 1.8 之前缺省不加锁(Ubuntu 22.04),
/// 两个线程同时用会让 GDK 判成连接出错并 _exit(1);所以要赶在任何 Xlib 调用之前打开线程安全。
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

/// `/sys/class/drm` 下的显卡是否全是 NVIDIA(PCI 厂商号 0x10de);一块都认不出时回 false。
#[cfg(any(target_os = "linux", test))]
pub(crate) fn only_nvidia_gpus(drm_root: &Path) -> bool {
    let Ok(entries) = fs::read_dir(drm_root) else {
        return false;
    };
    let mut nvidia = false;
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().to_string();
        // card0 是显卡,card0-DP-1 是接口
        let is_card = name
            .strip_prefix("card")
            .is_some_and(|n| !n.is_empty() && n.bytes().all(|b| b.is_ascii_digit()));
        if !is_card {
            continue;
        }
        if let Ok(vendor) = fs::read_to_string(entry.path().join("device/vendor")) {
            if !vendor.trim().eq_ignore_ascii_case("0x10de") {
                return false;
            }
            nvidia = true;
        }
    }
    nvidia
}
