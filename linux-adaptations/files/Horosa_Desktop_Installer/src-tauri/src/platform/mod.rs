//! 宿主平台差异的收口:业务模块只调这里的函数,不在各处散写 cfg。

mod direct_start;
mod environment;
mod file_dialog;
#[cfg(target_os = "linux")]
mod fonts;
mod guard;
mod language;
mod launch;
mod menu;
mod placement;
mod process;
mod proxy;
#[cfg(target_os = "linux")]
mod report_pdf;
#[cfg(target_os = "linux")]
mod secret_service;
mod session;
mod standby;
#[cfg(test)]
mod tests;
mod webview;

pub(crate) use direct_start::*;
pub(crate) use environment::*;
pub(crate) use file_dialog::pick_file;
pub(crate) use language::*;
pub(crate) use launch::*;
pub(crate) use menu::*;
pub(crate) use placement::*;
pub(crate) use process::*;
pub(crate) use proxy::*;
#[cfg(target_os = "linux")]
pub(crate) use report_pdf::render_report_pdf;
#[cfg(target_os = "linux")]
pub(crate) use secret_service::ai_master_key;
pub(crate) use session::*;
pub(crate) use standby::*;
pub(crate) use webview::*;

use crate::*;

/// 运行时包里 Python / Java / bundle 所在的子目录,与 start_horosa_local.sh 的 RUNTIME_PLAT 一致。
#[cfg(target_os = "macos")]
pub(crate) const RUNTIME_PLATFORM_DIR: &str = "mac";
#[cfg(not(target_os = "macos"))]
pub(crate) const RUNTIME_PLATFORM_DIR: &str = "linux";

pub(crate) fn runtime_platform_rel(rest: &str) -> String {
    format!("runtime/{}/{}", RUNTIME_PLATFORM_DIR, rest)
}

/// 运行时、下载缓存、安装来源标记的共同根目录(HOROSA_SHARED_RUNTIME_DIR 可整体改位置,见 runtime_paths)。
pub(crate) fn default_shared_assets_root() -> PathBuf {
    #[cfg(target_os = "macos")]
    {
        PathBuf::from("/Users/Shared/Horosa")
    }
    #[cfg(not(target_os = "macos"))]
    {
        std::env::var_os("XDG_DATA_HOME")
            .map(PathBuf::from)
            .filter(|p| p.is_absolute())
            .or_else(|| std::env::var_os("HOME").map(|h| PathBuf::from(h).join(".local/share")))
            .unwrap_or_else(|| PathBuf::from("/tmp"))
            .join("Horosa")
    }
}

/// Linux 的桌面程序由用户自己换包,清单只用来知道有没有新版本:不进「下载并替换软件」那条路;
/// 运行环境跟着桌面程序走(它启动时自己补齐),不单独提示。
pub(crate) fn apply_platform_update_policy(plan: &mut UpdatePlan) {
    if cfg!(target_os = "linux") {
        plan.notify_only = true;
        plan.runtime_version = None;
    }
}

/// 诊断包 system-info 里的系统版本段。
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
        let os_release = fs::read_to_string("/etc/os-release").unwrap_or_default();
        let name = os_release
            .lines()
            .find_map(|l| l.strip_prefix("PRETTY_NAME="))
            .unwrap_or_default()
            .trim_matches('"');
        let kernel = fs::read_to_string("/proc/sys/kernel/osrelease").unwrap_or_default();
        format!(
            "OSName={name}\nKernel={}\nArch={}\n",
            kernel.trim(),
            std::env::consts::ARCH
        )
    }
}

/// Linux 版自己加的原生文案。放在 linux_strings.json 而不是源码字面量里:上游 jest 会把 src/*.rs 的中文字面量收进壳三页的字表。
#[cfg(any(target_os = "linux", test))]
pub(crate) fn linux_text(id: &str, script: ShellScript) -> String {
    static TABLE: std::sync::OnceLock<serde_json::Value> = std::sync::OnceLock::new();
    TABLE
        .get_or_init(|| {
            serde_json::from_str(include_str!("../../linux_strings.json")).unwrap_or_default()
        })
        .get(id)
        .and_then(|entry| entry.get(script.as_str()))
        .and_then(|text| text.as_str())
        .unwrap_or(id)
        .to_string()
}
