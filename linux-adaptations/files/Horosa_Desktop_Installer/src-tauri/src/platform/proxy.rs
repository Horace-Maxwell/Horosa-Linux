//! 出网走哪个代理:先看环境变量,再看桌面设置。每次重连都重新读,本机地址永远直连。
//!
//! 桌面设置先问 GIO(覆盖 GNOME、桌面门户与自动配置);它没有对应模块时(AppImage、KDE、多数轻量桌面)会一律回「直连」,
//! 再自己读 KDE 的 kioslaverc 与宿主的 `gsettings`。

use crate::download::Route;
use reqwest::Url;
use std::net::IpAddr;

pub(crate) fn proxy_routes(url: &Url) -> Vec<Route> {
    let host = url.host_str().unwrap_or_default().trim_matches(['[', ']']);
    if is_loopback(host) {
        return vec![Route::direct()];
    }
    if let Some(routes) = from_env(url, &|name| std::env::var(name).ok()) {
        return routes;
    }
    #[cfg(target_os = "linux")]
    if let Some(routes) = desktop::routes(url) {
        return routes;
    }
    vec![Route::direct()]
}

fn is_loopback(host: &str) -> bool {
    host.eq_ignore_ascii_case("localhost")
        || host.to_ascii_lowercase().ends_with(".localhost")
        || host.parse::<IpAddr>().is_ok_and(|ip| ip.is_loopback())
}

/// None = 环境变量里没有配代理。
pub(super) fn from_env(url: &Url, get: &dyn Fn(&str) -> Option<String>) -> Option<Vec<Route>> {
    let own = format!("{}_proxy", url.scheme());
    let read = |name: &str| {
        [name.to_string(), name.to_ascii_uppercase()]
            .iter()
            .filter_map(|name| get(name))
            .map(|value| value.trim().to_string())
            .find(|value| !value.is_empty())
    };
    let proxy = read(&own).or_else(|| read("all_proxy"))?;
    if read("no_proxy").is_some_and(|list| bypassed(url, list.split([',', ' ']))) {
        return Some(vec![Route::direct()]);
    }
    Some(candidates(&proxy, "环境变量"))
}

/// 一条代理地址变成要依次试的出路。没写协议当 HTTP 代理;SOCKS 让代理去解析域名(本机解析到的可能是假地址)。
pub(super) fn candidates(proxy: &str, source: &str) -> Vec<Route> {
    let proxy = proxy.trim();
    if proxy.is_empty() || proxy.starts_with("direct:") {
        return vec![Route::direct()];
    }
    let (scheme, rest) = proxy.split_once("://").unwrap_or(("http", proxy));
    let scheme = scheme.to_ascii_lowercase();
    let schemes: &[&str] = match scheme.as_str() {
        "socks" => &["socks5h", "socks4a"],
        "socks5" => &["socks5h", "socks5"],
        "socks4" => &["socks4a", "socks4"],
        other => &[other],
    };
    schemes
        .iter()
        .map(|scheme| {
            let address = rest.trim_end_matches('/').rsplit('@').next().unwrap_or("");
            Route {
                proxy: Some(format!("{scheme}://{rest}")),
                via: format!("代理 {scheme}://{address}({source})"),
            }
        })
        .collect()
}

/// 不走代理的名单:`*`、域名(含子域名;前面的 `.`、`*.` 可有可无)、IP、网段,都可以带端口。
pub(super) fn bypassed<'a>(url: &Url, list: impl IntoIterator<Item = &'a str>) -> bool {
    let host = url
        .host_str()
        .unwrap_or_default()
        .trim_matches(['[', ']'])
        .to_ascii_lowercase();
    let address = host.parse::<IpAddr>().ok();
    list.into_iter().any(|entry| {
        let entry = entry.trim().trim_matches(['\'', '"']).to_ascii_lowercase();
        if entry.is_empty() {
            return false;
        }
        if entry == "*" {
            return true;
        }
        if let Some((net, bits)) = entry.split_once('/') {
            return match (address, net.parse::<IpAddr>(), bits.parse::<u32>()) {
                (Some(ip), Ok(net), Ok(bits)) => same_network(ip, net, bits),
                _ => false,
            };
        }
        let (name, port) = match entry.rsplit_once(':') {
            Some((name, port)) if !name.contains(':') => (name.to_string(), port.parse().ok()),
            _ => (entry.trim_matches(['[', ']']).to_string(), None),
        };
        if port.is_some() && port != url.port_or_known_default() {
            return false;
        }
        let name = name.trim_start_matches('*').trim_start_matches('.');
        host == name
            || (address.is_none()
                && host
                    .strip_suffix(name)
                    .is_some_and(|head| head.ends_with('.')))
    })
}

fn same_network(ip: IpAddr, net: IpAddr, bits: u32) -> bool {
    let differ = match (ip, net) {
        (IpAddr::V4(a), IpAddr::V4(b)) => u128::from(u32::from(a) ^ u32::from(b)) << 96,
        (IpAddr::V6(a), IpAddr::V6(b)) => u128::from(a) ^ u128::from(b),
        _ => return false,
    };
    differ.leading_zeros() >= bits
}

/// `gsettings list-recursively org.gnome.system.proxy` 的输出 → 代理地址;没开代理回 None,自动配置回它的脚本地址。
#[derive(Debug, PartialEq)]
pub(super) enum Desktop {
    Proxy(String),
    Script(String),
    Direct,
}

#[cfg(any(target_os = "linux", test))]
pub(super) fn from_gsettings(text: &str, url: &Url) -> Option<Desktop> {
    let read = |group: &str, key: &str| {
        let want = format!("org.gnome.system.proxy{group} {key} ");
        text.lines()
            .find_map(|line| line.strip_prefix(&want))
            .map(|value| value.trim().trim_matches('\'').to_string())
            .filter(|value| !value.is_empty())
    };
    match read("", "mode")?.as_str() {
        "auto" => Some(Desktop::Script(
            read("", "autoconfig-url").unwrap_or_else(|| "wpad://".to_string()),
        )),
        "manual" => {
            let ignored = read("", "ignore-hosts").unwrap_or_default();
            if bypassed(url, ignored.trim_matches(['[', ']']).split(',')) {
                return Some(Desktop::Direct);
            }
            let entry = |kind: &str, scheme: &str| {
                let host = read(&format!(".{kind}"), "host")?;
                let port = read(&format!(".{kind}"), "port").filter(|port| port != "0")?;
                Some(format!("{scheme}://{host}:{port}"))
            };
            let own = entry(url.scheme(), "http").map(|address| {
                // 账号密码只有 HTTP 代理一组
                let on = read(".http", "use-authentication").is_some_and(|v| v == "true");
                match (on, read(".http", "authentication-user")) {
                    (true, Some(user)) => {
                        let password = read(".http", "authentication-password").unwrap_or_default();
                        let quote = |text: &str| urlencode(text);
                        address.replacen(
                            "://",
                            &format!("://{}:{}@", quote(&user), quote(&password)),
                            1,
                        )
                    }
                    _ => address,
                }
            });
            own.or_else(|| entry("socks", "socks")).map(Desktop::Proxy)
        }
        _ => None,
    }
}

#[cfg(any(target_os = "linux", test))]
fn urlencode(text: &str) -> String {
    text.bytes()
        .map(|b| match b {
            b'a'..=b'z' | b'A'..=b'Z' | b'0'..=b'9' | b'-' | b'.' | b'_' | b'~' => {
                (b as char).to_string()
            }
            _ => format!("%{b:02X}"),
        })
        .collect()
}

/// KDE 的 `~/.config/kioslaverc`。地址写成 `http://主机 端口` 或 `http://主机:端口`。
#[cfg(any(target_os = "linux", test))]
pub(super) fn from_kioslaverc(text: &str, url: &Url) -> Option<Desktop> {
    let section = text
        .split("\n[")
        .map(|part| part.trim_start_matches('['))
        .find(|part| part.lines().next().map(str::trim_end) == Some("Proxy Settings]"))?;
    let read = |key: &str| {
        section
            .lines()
            .filter_map(|line| line.split_once('='))
            .find(|(name, _)| name.trim().trim_end_matches("[$e]") == key)
            .map(|(_, value)| value.trim().to_string())
            .filter(|value| !value.is_empty())
    };
    match read("ProxyType")?.as_str() {
        "1" => {
            let listed = read("NoProxyFor")
                .is_some_and(|list| bypassed(url, list.split(',').filter(|e| !e.is_empty())));
            let only_listed = read("ReversedException").is_some_and(|v| v == "true");
            if listed != only_listed {
                return Some(Desktop::Direct);
            }
            let own = read(&format!("{}Proxy", url.scheme())).or_else(|| read("socksProxy"))?;
            let address = match own.trim().rsplit_once(' ') {
                Some((host, port)) => format!("{}:{port}", host.trim_end_matches(['/', ':'])),
                None => own,
            };
            Some(Desktop::Proxy(address))
        }
        "2" => read("Proxy Config Script").map(Desktop::Script),
        "3" => Some(Desktop::Script("wpad://".to_string())),
        _ => None,
    }
}

#[cfg(target_os = "linux")]
mod desktop {
    use super::*;
    use crate::platform::host_command;
    use gtk::gio::prelude::ProxyResolverExt;
    use std::path::PathBuf;
    use std::process::Stdio;
    use std::sync::mpsc;
    use std::time::Duration;

    /// 自动配置脚本要先下回来再执行,可能卡住:放到别的线程做,过时不候。
    const PATIENCE: Duration = Duration::from_secs(10);

    pub(super) fn routes(url: &Url) -> Option<Vec<Route>> {
        let (send, receive) = mpsc::channel();
        let url = url.clone();
        std::thread::spawn(move || {
            let found = from_gio(&url)
                .or_else(|| from_kde(&url))
                .or_else(|| from_host_gsettings(&url));
            let _ = send.send(found);
        });
        receive.recv_timeout(PATIENCE).ok().flatten()
    }

    fn named(addresses: impl IntoIterator<Item = String>) -> Option<Vec<Route>> {
        let routes: Vec<Route> = addresses
            .into_iter()
            .flat_map(|address| candidates(&address, "桌面设置"))
            .collect();
        routes
            .iter()
            .any(|route| route.proxy.is_some())
            .then_some(routes)
    }

    /// 只回「直连」时当作没有答复:可能是真没配,也可能是缺模块,由后两种读法定。
    fn from_gio(url: &Url) -> Option<Vec<Route>> {
        let resolver = gtk::gio::ProxyResolver::default();
        let found = resolver
            .lookup(url.as_str(), None::<&gtk::gio::Cancellable>)
            .ok()?;
        named(found.iter().map(|address| address.to_string()))
    }

    fn settle(answer: Desktop, url: &Url) -> Option<Vec<Route>> {
        match answer {
            Desktop::Proxy(address) => named([address]),
            Desktop::Script(script) => named(run_script(&script, url)?),
            Desktop::Direct => Some(vec![Route::direct()]),
        }
    }

    fn from_kde(url: &Url) -> Option<Vec<Route>> {
        let desktop = std::env::var("XDG_CURRENT_DESKTOP").unwrap_or_default();
        if !desktop.split(':').any(|name| name == "KDE") {
            return None;
        }
        let config = std::env::var_os("XDG_CONFIG_HOME")
            .map(PathBuf::from)
            .filter(|path| path.is_absolute())
            .or_else(|| std::env::var_os("HOME").map(|home| PathBuf::from(home).join(".config")))?;
        let text = std::fs::read_to_string(config.join("kioslaverc")).ok()?;
        settle(from_kioslaverc(&text, url)?, url)
    }

    fn from_host_gsettings(url: &Url) -> Option<Vec<Route>> {
        let output = host_command("gsettings")
            .args(["list-recursively", "org.gnome.system.proxy"])
            .stdin(Stdio::null())
            .stderr(Stdio::null())
            .output()
            .ok()?;
        settle(
            from_gsettings(&String::from_utf8_lossy(&output.stdout), url)?,
            url,
        )
    }

    /// 自动配置脚本交给桌面自带的服务(glib-networking 的 PACRunner)去跑。
    fn run_script(script: &str, url: &Url) -> Option<Vec<String>> {
        zbus::blocking::Connection::session()
            .ok()?
            .call_method(
                Some("org.gtk.GLib.PACRunner"),
                "/org/gtk/GLib/PACRunner",
                Some("org.gtk.GLib.PACRunner"),
                "Lookup",
                &(script, url.as_str()),
            )
            .ok()?
            .body()
            .deserialize()
            .ok()
    }
}
