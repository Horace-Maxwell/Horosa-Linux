//! 界面语言的首启定档。上游缺省简体、只能进主界面后在设置里换;Linux 版:
//!
//! 1. 全新安装按系统界面语言定档(gettext 次序),写进 `shell_script`,以后不再猜;老用户不动。
//! 2. install.sh 问过语言的,写在配置目录的 `language_handoff`(hans / hant / en);壳读到就照办,不论新老用户。
//! 3. 定下的档经地址参数带进主界面(webview.rs 接)。主界面接过去之前,交接文件里留着 `adopt`:
//!    首启没走完就退出时,下次照样接得上,不会被主界面自己的缺省档覆盖。
//!
//! `HOROSA_LANG`(hans / hant / en 或 locale 写法)强制本次启动的语言,打包测试用。

use crate::*;
#[cfg(target_os = "linux")]
use std::sync::atomic::AtomicU8;

/// 开机时从 `shell_script` 读到的档
#[cfg(target_os = "linux")]
static SCRIPT_AT_BOOT: AtomicU8 = AtomicU8::new(0);
/// 本次启动的语言是 `HOROSA_LANG` 指定的
#[cfg(target_os = "linux")]
static SCRIPT_FORCED_BY_ENV: AtomicBool = AtomicBool::new(false);
/// 主界面还没接过去时,交接文件的路径
#[cfg(target_os = "linux")]
static HANDOFF_PENDING: Mutex<Option<PathBuf>> = Mutex::new(None);

/// 文件名、三个取值与 `adopt` 是和 install.sh 的约定,两边要一起改。
#[cfg(any(target_os = "linux", test))]
pub(crate) const LANGUAGE_HANDOFF_FILE: &str = "language_handoff";
#[cfg(any(target_os = "linux", test))]
pub(crate) const LANGUAGE_HANDOFF_ADOPT: &str = "adopt";

#[cfg(any(target_os = "linux", test))]
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum FirstRunPlan {
    /// 什么都不动(老用户,或以前定过档)
    Keep,
    /// 主界面还没接过壳现在的档:档不变,导航时带过去
    Adopt,
    /// 改成这一档并记下,导航时带过去(安装时选的,或全新安装按系统语言定的)
    Switch(ShellScript),
}

#[cfg(any(target_os = "linux", test))]
pub(crate) fn first_run_plan(
    handoff: Option<&str>,
    has_shell_script_file: bool,
    prior_use: bool,
    system: impl FnOnce() -> ShellScript,
) -> FirstRunPlan {
    match handoff.map(str::trim) {
        Some(LANGUAGE_HANDOFF_ADOPT) => FirstRunPlan::Adopt,
        Some(text) => match script_for_locale(text) {
            Some(script) => FirstRunPlan::Switch(script),
            // 内容认不得(写坏了):当它不存在
            None => first_run_plan(None, has_shell_script_file, prior_use, system),
        },
        None if has_shell_script_file || prior_use => FirstRunPlan::Keep,
        None => FirstRunPlan::Switch(system()),
    }
}

/// 一个 locale 名 → 显示档。认 POSIX 写法(zh_TW.UTF-8、zh_CN@pinyin、sr_RS@latin)与 BCP 47 写法(zh-Hant-HK);
/// 中文按字形分:写明 Hant / Hans 的照写明的,否则台湾、香港、澳门 = 繁体,其余 = 简体;粤语(yue)按繁体。
/// 英文 = 英文。其它语言、C / POSIX、空串 → None(由调用方决定兜底)。
#[cfg(any(target_os = "linux", test))]
pub(crate) fn script_for_locale(tag: &str) -> Option<ShellScript> {
    let lower = tag.trim().to_ascii_lowercase();
    match lower.as_str() {
        "hans" => return Some(ShellScript::Hans),
        "hant" => return Some(ShellScript::Hant),
        _ => {}
    }
    // 去掉字符集(.UTF-8),留下 @ 修饰(可能写着 hant / hans)
    let (head, modifier) = match lower.split_once('@') {
        Some((h, m)) => (h, m),
        None => (lower.as_str(), ""),
    };
    let head = head.split('.').next().unwrap_or("");
    let mut parts = head.split(['_', '-']).filter(|p| !p.is_empty());
    let lang = parts.next()?;
    let rest: Vec<&str> = parts
        .chain(modifier.split(['_', '-']).filter(|p| !p.is_empty()))
        .collect();
    match lang {
        "en" => Some(ShellScript::En),
        "zh" | "cmn" | "yue" | "wuu" | "hak" | "nan" | "lzh" => {
            if rest.contains(&"hant") {
                Some(ShellScript::Hant)
            } else if rest.contains(&"hans") {
                Some(ShellScript::Hans)
            } else if rest.iter().any(|r| matches!(*r, "tw" | "hk" | "mo"))
                || (rest.is_empty() && matches!(lang, "yue" | "hak" | "nan" | "lzh"))
            {
                Some(ShellScript::Hant)
            } else {
                Some(ShellScript::Hans)
            }
        }
        _ => None,
    }
}

/// 系统界面语言 → 显示档。次序同 gettext:LC_ALL → LC_MESSAGES → LANG 取第一个非空的;它是 C / POSIX 或都没设 → 英文,
/// LANGUAGE 不作数;否则先按 LANGUAGE 的次序找第一个认得的,再看它自己。都不认得(德语、日语……)→ 英文。
/// 不看 LC_TIME 等:时间、货币用中文格式不等于要中文界面。
#[cfg(any(target_os = "linux", test))]
pub(crate) fn detect_system_script(get: impl Fn(&str) -> Option<String>) -> ShellScript {
    let non_empty = |name: &str| {
        get(name)
            .map(|v| v.trim().to_string())
            .filter(|v| !v.is_empty())
    };
    let Some(locale) = non_empty("LC_ALL")
        .or_else(|| non_empty("LC_MESSAGES"))
        .or_else(|| non_empty("LANG"))
    else {
        return ShellScript::En;
    };
    let base = locale
        .split(['.', '@'])
        .next()
        .unwrap_or("")
        .to_ascii_lowercase();
    if base == "c" || base == "posix" {
        return ShellScript::En;
    }
    let language = non_empty("LANGUAGE").unwrap_or_default();
    language
        .split(':')
        .chain(std::iter::once(locale.as_str()))
        .find_map(script_for_locale)
        .unwrap_or(ShellScript::En)
}

/// 这台机器上是不是已经用过星阙(偏好、窗口记录、页面存储任何一样在 = 老用户,语言不替他改)
#[cfg(target_os = "linux")]
fn has_prior_use(config_dir: &Path, data_dir: Option<&Path>) -> bool {
    ["preferences.json", "window-state.json"]
        .iter()
        .any(|name| config_dir.join(name).exists())
        || data_dir.is_some_and(|dir| dir.join("localstorage").exists())
}

/// 开机定档(紧跟在上游 `load_persisted_shell_script` 之后调)。macOS 上什么都不做。
pub(crate) fn apply_first_run_language(app: &AppHandle) {
    #[cfg(target_os = "linux")]
    {
        SCRIPT_AT_BOOT.store(shell_script() as u8, Ordering::Relaxed);
        let config_dir = app.path().app_config_dir().ok();
        let persist = |script: ShellScript| {
            if let Some(dir) = config_dir.as_ref() {
                let _ = fs::create_dir_all(dir);
                let _ = fs::write(dir.join("shell_script"), script.as_str());
            }
        };
        if let Some(forced) = std::env::var("HOROSA_LANG")
            .ok()
            .and_then(|v| script_for_locale(&v))
        {
            SCRIPT_FORCED_BY_ENV.store(true, Ordering::Relaxed);
            set_shell_script(forced);
            persist(forced);
            return;
        }
        let Some(dir) = config_dir.as_ref() else {
            return;
        };
        let handoff_path = dir.join(LANGUAGE_HANDOFF_FILE);
        let handoff = fs::read_to_string(&handoff_path).ok();
        let plan = first_run_plan(
            handoff.as_deref(),
            dir.join("shell_script").exists(),
            has_prior_use(dir, app.path().app_data_dir().ok().as_deref()),
            || detect_system_script(|name| std::env::var(name).ok()),
        );
        if let FirstRunPlan::Switch(script) = plan {
            set_shell_script(script);
            persist(script);
            let _ = fs::write(&handoff_path, LANGUAGE_HANDOFF_ADOPT);
        }
        if plan != FirstRunPlan::Keep {
            if let Ok(mut pending) = HANDOFF_PENDING.lock() {
                *pending = Some(handoff_path);
            }
        } else if handoff.is_some() {
            // 认不得的交接文件:清掉,免得每次开机都读
            let _ = fs::remove_file(&handoff_path);
        }
    }
    #[cfg(not(target_os = "linux"))]
    {
        let _ = app;
    }
}

/// 导航到主界面的地址上要多挂的参数(以 `&` 起头,没有则空串)。见文件头第 3 条。
pub(crate) fn main_app_url_extra() -> String {
    #[cfg(target_os = "linux")]
    {
        let handed_off = HANDOFF_PENDING
            .lock()
            .ok()
            .and_then(|mut pending| pending.take())
            .map(|path| {
                let _ = fs::remove_file(path);
            })
            .is_some();
        main_app_url_extra_for(
            shell_script(),
            SCRIPT_AT_BOOT.load(Ordering::Relaxed),
            SCRIPT_FORCED_BY_ENV.load(Ordering::Relaxed) || handed_off,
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
