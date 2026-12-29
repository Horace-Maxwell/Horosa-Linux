//! 每扇网页视图(主窗口与次窗口)建窗时额外挂的脚本,与界面自己的代理设置。

use tauri::WebviewWindow;

/// 界面和本机服务之间永远直连。桌面代理没把本机排除在外时(「忽略主机」是空的、自动配置脚本什么都送进代理),
/// WebKit 会照办,界面就连不上自己的后端;只在这种情况下换成等价、但排除了本机的设置。各窗口共用一套,设一次就够。
#[cfg_attr(not(target_os = "linux"), allow(unused_variables))]
pub(crate) fn keep_local_requests_direct(window: &WebviewWindow) {
    #[cfg(target_os = "linux")]
    {
        use gtk::gio::{prelude::ProxyResolverExt, Cancellable, ProxyResolver};
        use webkit2gtk::{
            NetworkProxyMode, NetworkProxySettings, WebViewExt, WebsiteDataManagerExt,
        };
        let window = window.clone();
        // 自动配置脚本可能要先下载:不在主线程上等
        std::thread::spawn(move || {
            let proxy_for = |url: &str| {
                let found = ProxyResolver::default().lookup(url, None::<&Cancellable>);
                let first = found.ok()?.first()?.to_string();
                (first != "direct://").then_some(first)
            };
            let Some(local) = proxy_for("http://127.0.0.1/") else {
                return;
            };
            let outside = proxy_for("https://github.com/").unwrap_or(local);
            let _ = window.with_webview(move |view| {
                let Some(manager) = view.inner().website_data_manager() else {
                    return;
                };
                let hosts = ["localhost", "127.0.0.0/8", "::1"];
                let mut settings = NetworkProxySettings::new(Some(&outside), &hosts);
                manager.set_network_proxy_settings(NetworkProxyMode::Custom, Some(&mut settings));
            });
        });
    }
}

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
