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
        Command::new("xdg-open")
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
