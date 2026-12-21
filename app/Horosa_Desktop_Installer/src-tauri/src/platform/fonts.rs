//! 网页视图的字体。前端字体栈写的是 macOS / Windows 的字体名,Linux 上都没有,要接到本机装了的字体上,
//! 还要让每次查找足够便宜。

use crate::*;

const SANS: &[&str] = &[
    "Noto Sans CJK SC",
    "Source Han Sans SC",
    "Source Han Sans CN",
    "Noto Sans SC",
    "WenQuanYi Micro Hei",
    "WenQuanYi Zen Hei",
    "Droid Sans Fallback",
];
const SERIF: &[&str] = &[
    "Noto Serif CJK SC",
    "Source Han Serif SC",
    "Source Han Serif CN",
    "Noto Serif SC",
    "AR PL UMing CN",
];
const KAI: &[&str] = &["AR PL UKai CN", "LXGW WenKai"];

/// 前端写的名字 → 依次试的本机字体
const ALIASES: &[(&[&str], &[&[&str]])] = &[
    (
        &[
            "PingFang SC",
            "PingFang TC",
            "PingFang HK",
            "-apple-system",
            "BlinkMacSystemFont",
            "SF Pro Text",
            "SF Pro Display",
            "Helvetica Light",
            "Hiragino Sans GB",
            "Heiti SC",
            "STHeiti",
            "Microsoft YaHei",
        ],
        &[SANS],
    ),
    (&["Songti SC", "STSong", "SimSun", "song"], &[SERIF, SANS]),
    (&["Kaiti SC", "STKaiti", "KaiTi"], &[KAI, SERIF, SANS]),
];
/// 没装就该直接落到字体栈下一项的名字
const ABSENT: &[&str] = &[
    "Helvetica Neue",
    "Iowan Old Style",
    "Roboto",
    "New York",
    "Ma Shan Zheng",
    "ui-monospace",
    "SF Mono",
    "SFMono-Regular",
    "Menlo",
    "Monaco",
];

/// 给每个前端名字定义一个只覆盖中日韩区段的 @font-face 别名;拉丁字母、数字和扩展 B 以后的罕见字仍走原字体栈。
/// 用 local(),不发网络请求。
pub(super) fn font_alias_script() -> String {
    const RANGE: &str = "U+2E80-2FDF,U+3000-312F,U+3190-31FF,U+3200-33FF,U+3400-4DBF,U+4E00-9FFF,U+F900-FAFF,U+FE10-FE1F,U+FE30-FE4F,U+FF00-FFEF";
    let mut css = String::new();
    for (names, targets) in ALIASES {
        for name in *names {
            let sources: Vec<String> = std::iter::once(name)
                .chain(targets.iter().copied().flatten())
                .map(|font| format!("local(\"{font}\")"))
                .collect();
            css.push_str(&format!(
                "@font-face{{font-family:\"{name}\";src:{};unicode-range:{RANGE};font-weight:1 1000;}}\n",
                sources.join(",")
            ));
        }
    }
    let css = serde_json::Value::String(css);
    format!(
        r#"(function () {{
  if (window.__horosaLinuxFontAlias) {{ return; }}
  window.__horosaLinuxFontAlias = true;
  function put() {{
    var root = document.head || document.documentElement;
    if (!root) {{ return false; }}
    var style = document.createElement('style');
    style.id = 'horosa-linux-cjk-font-alias';
    style.textContent = {css};
    root.appendChild(style);
    return true;
  }}
  if (!put()) {{ document.addEventListener('readystatechange', put, {{ once: true }}); }}
}})();"#
    )
}

/// 系统的 fontconfig 会给每次查找追加替补字体名(Ubuntu 26.04 约 250 个),WebKitGTK 逐个核对它们的强弱,
/// 一次要 8 ms,而每种字号、字重都要查一次,开机光这一项就占一秒多。这份配置照样引用系统与用户的全部设置,
/// 只把上面这些名字的替补列表去掉:装了就用,没装就由字体栈的下一项接手。
pub(super) fn font_config_xml(system_config: &str) -> String {
    let mut names: Vec<&str> = ABSENT.to_vec();
    for (aliases, targets) in ALIASES {
        names.extend(aliases.iter().chain(targets.iter().copied().flatten()));
    }
    names.sort_unstable();
    names.dedup();
    let mut xml = format!(
        "<?xml version=\"1.0\"?>\n<!DOCTYPE fontconfig SYSTEM \"urn:fontconfig:fonts.dtd\">\n<fontconfig>\n<include>{system_config}</include>\n"
    );
    for name in names {
        xml.push_str(&format!(
            "<match target=\"pattern\"><test qual=\"first\" name=\"family\"><string>{name}</string></test>\
             <edit name=\"family\" mode=\"assign_replace\" binding=\"strong\"><string>{name}</string></edit></match>\n"
        ));
    }
    xml.push_str("</fontconfig>\n");
    xml
}

/// 写好本程序专用的 fontconfig 配置并返回路径;用户自己指定过配置、或系统配置不在常规位置时不插手。
pub(super) fn prepare_font_config() -> Option<PathBuf> {
    const SYSTEM_CONFIG: &str = "/etc/fonts/fonts.conf";
    let customised = ["FONTCONFIG_FILE", "FONTCONFIG_PATH", "FONTCONFIG_SYSROOT"]
        .iter()
        .any(|name| std::env::var_os(name).is_some());
    if customised || !Path::new(SYSTEM_CONFIG).is_file() {
        return None;
    }
    let cache = std::env::var_os("XDG_CACHE_HOME")
        .map(PathBuf::from)
        .filter(|p| p.is_absolute())
        .or_else(|| std::env::var_os("HOME").map(|h| PathBuf::from(h).join(".cache")))?;
    let path = cache.join("com.horacedong.horosa/fonts.conf");
    let xml = font_config_xml(SYSTEM_CONFIG);
    if fs::read_to_string(&path).ok().as_deref() != Some(xml.as_str()) {
        fs::create_dir_all(path.parent()?).ok()?;
        let fresh = path.with_extension(format!("conf.{}", std::process::id()));
        fs::write(&fresh, &xml).ok()?;
        fs::rename(&fresh, &path).ok()?;
    }
    Some(path)
}
