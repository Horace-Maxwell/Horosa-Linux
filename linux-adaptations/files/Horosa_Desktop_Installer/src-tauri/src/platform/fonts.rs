//! 网页视图的字体。前端字体栈写的是 macOS / Windows 的字体名,Linux 上都没有,要接到本机装了的字体上,
//! 还要让每次查找足够便宜。

use crate::*;

/// 同一个汉字各地写法不同(直・骨・戶),每种界面语言用当地的字形;排在后面的是缺了才用的
struct Faces {
    /// 页面 `html` 上的 `lang`;简体与英文界面用第一组
    lang: &'static str,
    sans: &'static [&'static str],
    serif: &'static [&'static str],
    kai: &'static [&'static str],
}

const FACES: [Faces; 3] = [
    Faces {
        lang: "zh-Hans",
        sans: &[
            "Noto Sans CJK SC",
            "Source Han Sans SC",
            "Source Han Sans CN",
            "Noto Sans SC",
            "WenQuanYi Micro Hei",
            "WenQuanYi Zen Hei",
            "Droid Sans Fallback",
        ],
        serif: &[
            "Noto Serif CJK SC",
            "Source Han Serif SC",
            "Source Han Serif CN",
            "Noto Serif SC",
            "AR PL UMing CN",
        ],
        kai: &["AR PL UKai CN", "LXGW WenKai"],
    },
    Faces {
        lang: "zh-Hant",
        sans: &[
            "Noto Sans CJK TC",
            "Source Han Sans TC",
            "Source Han Sans TW",
            "Noto Sans TC",
        ],
        serif: &[
            "Noto Serif CJK TC",
            "Source Han Serif TC",
            "Source Han Serif TW",
            "Noto Serif TC",
            "AR PL UMing TW",
        ],
        kai: &["TW-Kai", "AR PL UKai TW", "LXGW WenKai TC"],
    },
    Faces {
        lang: "ja",
        sans: &[
            "Noto Sans CJK JP",
            "Source Han Sans JP",
            "Noto Sans JP",
            "IPAexGothic",
            "IPAGothic",
            "TakaoPGothic",
            "VL PGothic",
        ],
        serif: &[
            "Noto Serif CJK JP",
            "Source Han Serif JP",
            "Noto Serif JP",
            "IPAexMincho",
            "IPAMincho",
            "TakaoPMincho",
        ],
        kai: &["Klee One"],
    },
];

/// 前端写的名字,按黑体 / 宋体 / 楷体分
const SANS_NAMES: &[&str] = &[
    "PingFang SC",
    "PingFang TC",
    "PingFang HK",
    "-apple-system",
    "BlinkMacSystemFont",
    "SF Pro Text",
    "SF Pro Display",
    "Helvetica Light",
    "Hiragino Sans",
    "Hiragino Sans GB",
    "Hiragino Kaku Gothic ProN",
    "Heiti SC",
    "STHeiti",
    "Microsoft YaHei",
];
const SERIF_NAMES: &[&str] = &["Songti SC", "STSong", "SimSun", "song"];
const KAI_NAMES: &[&str] = &["Kaiti SC", "STKaiti", "KaiTi"];

/// 没装就该直接落到字体栈下一项的名字;后几行是 scriptFonts.js 与报告里按 macOS 字体文件名写的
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
    "New Peninim MT",
    "Raanana",
    "Arial Hebrew",
    "Hiragino Sans CNS",
    "Microsoft JhengHei",
    "Yu Gothic",
    "Meiryo",
    "PingFangSC-Regular",
    "HelveticaNeue-Bold",
    "Arial-BoldMT",
    "HiraginoSans-W2",
    "Hiragino Sans W2",
    "HiraginoSans-W3",
    "Hiragino Sans W3",
    "HiraginoSans-W4",
    "Hiragino Sans W4",
    "HiraginoSans-W6",
    "Hiragino Sans W6",
    "HiraginoSans-W7",
    "Hiragino Sans W7",
    "HiraMinProN-W3",
    "Hiragino Mincho ProN W3",
    "HiraMinProN-W6",
    "Hiragino Mincho ProN W6",
    "YuKyo-Medium",
    "YuKyokasho Medium",
    "Klee-Medium",
    "YuKyo-Bold",
    "YuKyokasho Bold",
    "Klee-Demibold",
    "STSongti-TC-Light",
    "STSongti-TC-Regular",
    "STSongti-TC-Bold",
    "STKaitiTC-Regular",
    "STKaitiTC-Bold",
    "STKaitiTC-Black",
];

/// 给每个前端名字定义一个只覆盖中日韩区段的 @font-face 别名;拉丁字母、数字和扩展 B 以后的罕见字仍走原字体栈。
/// 用 local(),不发网络请求。
fn alias_css(own: &Faces) -> String {
    const RANGE: &str = "U+2E80-2FDF,U+3000-312F,U+3190-31FF,U+3200-33FF,U+3400-4DBF,U+4E00-9FFF,U+F900-FAFF,U+FE10-FE1F,U+FE30-FE4F,U+FF00-FFEF";
    let base = &FACES[0];
    let (sans, serif, kai) = (
        [own.sans, base.sans],
        [own.serif, base.serif],
        [own.kai, base.kai],
    );
    let mut css = String::new();
    for (names, targets) in [
        (SANS_NAMES, vec![sans]),
        (SERIF_NAMES, vec![serif, sans]),
        // 日文没有楷体可用时用明朝体,不借中文的楷体
        (
            KAI_NAMES,
            if own.lang == "ja" {
                vec![[own.kai, own.serif], serif, sans]
            } else {
                vec![kai, serif, sans]
            },
        ),
    ] {
        let mut sources: Vec<&str> = Vec::new();
        for font in targets.iter().flatten().copied().flatten() {
            if !sources.contains(font) {
                sources.push(font);
            }
        }
        for name in names {
            // 真装了页面点名的那款就用它;换了语言时它多半是大陆字形,不能排前面
            let first = (own.lang == base.lang).then_some(*name);
            let src: Vec<String> = first
                .into_iter()
                .chain(sources.iter().copied())
                .map(|font| format!("local(\"{font}\")"))
                .collect();
            css.push_str(&format!(
                "@font-face{{font-family:\"{name}\";src:{};unicode-range:{RANGE};font-weight:1 1000;}}\n",
                src.join(",")
            ));
        }
    }
    css
}

/// 建窗时按壳交给页面的语言挂上别名,之后页面换了语言(`html` 的 `lang` 变了)就换成那种语言的字形。
pub(super) fn font_alias_script() -> String {
    let tables: serde_json::Map<String, serde_json::Value> = FACES
        .iter()
        .map(|f| (f.lang.to_string(), alias_css(f).into()))
        .collect();
    let tables = serde_json::Value::Object(tables);
    format!(
        r#"(function () {{
  if (window.__horosaLinuxFontAlias) {{ return; }}
  window.__horosaLinuxFontAlias = true;
  var tables = {tables};
  var shown = {{ hant: 'zh-Hant', ja: 'ja' }}[window.__HOROSA_SHELL_SCRIPT] || 'zh-Hans';
  var style = null;
  function put() {{
    var root = document.documentElement;
    if (!root) {{ return false; }}
    style = document.createElement('style');
    style.id = 'horosa-linux-cjk-font-alias';
    style.textContent = tables[shown];
    (document.head || root).appendChild(style);
    new MutationObserver(function () {{
      var lang = root.getAttribute('lang');
      var next = tables[lang] ? lang : 'zh-Hans';
      if (next === shown) {{ return; }}
      shown = next;
      style.textContent = tables[shown];
    }}).observe(root, {{ attributes: true, attributeFilter: ['lang'] }});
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
    let mut names: Vec<&str> = [ABSENT, SANS_NAMES, SERIF_NAMES, KAI_NAMES].concat();
    for faces in &FACES {
        names.extend([faces.sans, faces.serif, faces.kai].concat());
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
