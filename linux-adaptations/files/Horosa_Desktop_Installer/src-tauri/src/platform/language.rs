//! 界面语言的 Linux 部分。首启定档、记住、采用安装时选的语言都走 shell_text.rs;这里只补三件:
//!
//! 1. 系统首选语言按 gettext 次序从环境变量读。
//! 2. 启动页上改了语言时,经地址参数带进主界面(建窗脚本里交给页面的是开窗时的档)。
//! 3. `HOROSA_LANG`(hans / hant / en / ja 或 locale 写法)强制本次启动的语言。

use crate::*;
#[cfg(target_os = "linux")]
use std::sync::atomic::AtomicU8;

/// 建窗脚本交给页面的档
#[cfg(target_os = "linux")]
static SCRIPT_AT_BOOT: AtomicU8 = AtomicU8::new(0);
#[cfg(target_os = "linux")]
static SCRIPT_FORCED_BY_ENV: AtomicBool = AtomicBool::new(false);

/// POSIX 的 locale 名 → BCP 47 写法:去掉字符集(zh_TW.UTF-8),@ 修饰并进子标签(zh_CN@hant)。
#[cfg(any(target_os = "linux", test))]
pub(crate) fn language_tag(locale: &str) -> String {
    let (head, modifier) = locale.trim().split_once('@').unwrap_or((locale.trim(), ""));
    let mut tag = head.split('.').next().unwrap_or("").replace('_', "-");
    if !modifier.is_empty() {
        tag.push('-');
        tag.push_str(modifier);
    }
    tag
}

/// 系统界面语言,从前往后试。次序同 gettext:LC_ALL → LC_MESSAGES → LANG 取第一个非空的;它是 C / POSIX 或都没设时
/// 没有首选语言(LANGUAGE 不作数),否则 LANGUAGE 里列的在前、它自己在后。不看 LC_TIME 等:时间用中文格式不等于要中文界面。
#[cfg(any(target_os = "linux", test))]
pub(crate) fn languages_from_env(get: impl Fn(&str) -> Option<String>) -> Vec<String> {
    let non_empty = |name: &str| get(name).filter(|v| !v.trim().is_empty());
    let Some(locale) = non_empty("LC_ALL")
        .or_else(|| non_empty("LC_MESSAGES"))
        .or_else(|| non_empty("LANG"))
    else {
        return Vec::new();
    };
    let own = language_tag(&locale);
    if ["c", "posix"].contains(&own.to_ascii_lowercase().as_str()) {
        return Vec::new();
    }
    let mut tags: Vec<String> = non_empty("LANGUAGE")
        .unwrap_or_default()
        .split(':')
        .map(language_tag)
        .filter(|t| !t.is_empty())
        .collect();
    tags.push(own);
    tags
}

#[cfg(target_os = "linux")]
pub(crate) fn system_languages() -> Vec<String> {
    languages_from_env(|name| std::env::var(name).ok())
}

/// 这台机器上是不是已经用过星阙(偏好、窗口记录、页面存储任何一样在 = 老用户,语言不替他改)。
/// 不能只看目录空不空:运行时与日志也在应用数据目录里。
#[cfg(target_os = "linux")]
pub(crate) fn has_prior_app_state(app: &AppHandle) -> bool {
    let paths = app.path();
    let exists = |dir: Result<PathBuf, tauri::Error>, names: &[&str]| {
        dir.is_ok_and(|d| names.iter().any(|name| d.join(name).exists()))
    };
    exists(
        paths.app_config_dir(),
        &["preferences.json", "window-state.json"],
    ) || exists(paths.app_data_dir(), &["localstorage"])
}

/// 紧跟在 `load_persisted_shell_script` 之后调。
pub(crate) fn note_boot_language(app: &AppHandle) {
    #[cfg(target_os = "linux")]
    {
        SCRIPT_AT_BOOT.store(shell_script() as u8, Ordering::Relaxed);
        let Some(forced) = std::env::var("HOROSA_LANG")
            .ok()
            .filter(|v| !v.trim().is_empty())
            .map(|v| {
                ShellScript::parse(v.trim())
                    .unwrap_or_else(|| script_for_languages(&[language_tag(&v)]))
            })
        else {
            return;
        };
        SCRIPT_FORCED_BY_ENV.store(true, Ordering::Relaxed);
        set_shell_script(forced);
        if let Ok(dir) = app.path().app_config_dir() {
            let _ = fs::create_dir_all(&dir);
            let _ = fs::write(dir.join(SHELL_SCRIPT_FILE), forced.as_str());
        }
    }
    #[cfg(not(target_os = "linux"))]
    {
        let _ = app;
    }
}

/// 给主界面地址补上壳定的缩放与界面语言(首启按系统语言 / 启动页上点的)。
pub(crate) fn with_shell_params(url: &str, zoom: f64) -> String {
    let sep = if url.contains('?') { '&' } else { '?' };
    format!("{url}{sep}shellZoom={zoom}{}", main_app_url_extra())
}

/// 导航到主界面的地址上要多挂的参数(以 `&` 起头,没有则空串);webview.rs 的脚本接。
fn main_app_url_extra() -> String {
    #[cfg(target_os = "linux")]
    {
        main_app_url_extra_for(
            shell_script(),
            SCRIPT_AT_BOOT.load(Ordering::Relaxed),
            SCRIPT_FORCED_BY_ENV.load(Ordering::Relaxed),
        )
    }
    #[cfg(not(target_os = "linux"))]
    {
        String::new()
    }
}

#[cfg(any(target_os = "linux", test))]
pub(crate) fn main_app_url_extra_for(now: ShellScript, at_boot: u8, forced: bool) -> String {
    if now as u8 == at_boot && !forced {
        return String::new();
    }
    format!("&shellScript={}&shellScriptForce=1", now.as_str())
}
