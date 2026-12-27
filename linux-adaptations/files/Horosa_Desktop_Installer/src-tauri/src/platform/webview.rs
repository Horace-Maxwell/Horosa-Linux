//! 每扇网页视图(主窗口与次窗口)建窗时额外挂的脚本。

pub(crate) fn webview_platform_init_script() -> Option<&'static str> {
    #[cfg(target_os = "linux")]
    {
        static SCRIPT: std::sync::OnceLock<String> = std::sync::OnceLock::new();
        Some(SCRIPT.get_or_init(|| {
            format!(
                "{}\n{LINUX_ADOPT_SHELL_LANGUAGE_INIT_SCRIPT}",
                super::fonts::font_alias_script()
            )
        }))
    }
    #[cfg(not(target_os = "linux"))]
    {
        None
    }
}

/// 主界面最早时刻接下壳定的界面语言(见 language.rs)。只认地址上带 `shellScriptForce=1` 的那一次,
/// 写完就抹掉两个参数,免得「重新载入」时又把后来在设置里改的语言改回去。
#[cfg(target_os = "linux")]
const LINUX_ADOPT_SHELL_LANGUAGE_INIT_SCRIPT: &str = r#"(function () {
  try {
    var q = new URLSearchParams(window.location.search);
    if (q.get('shellScriptForce') !== '1') { return; }
    var s = q.get('shellScript');
    if (s === 'hans' || s === 'hant' || s === 'en' || s === 'ja') {
      if (window.localStorage.getItem('horosa.ui.script') !== s) {
        window.localStorage.setItem('horosa.ui.script', s);
      }
    }
    q.delete('shellScript');
    q.delete('shellScriptForce');
    var rest = q.toString();
    window.history.replaceState(window.history.state, '',
      window.location.pathname + (rest ? '?' + rest : '') + window.location.hash);
  } catch (e) { /* 存储不可用:照主界面自己的默认 */ }
})();"#;
