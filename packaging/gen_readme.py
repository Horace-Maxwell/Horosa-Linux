#!/usr/bin/env python3
"""生成仓根四种语言的 README:packaging/readme/ 的 Linux 模板 + 从 app/ 的 Mac README 抽取的截图与全功能清单。

用法:python3 packaging/gen_readme.py .          写出
     python3 packaging/gen_readme.py . --check  只核对仓里的是不是最新
"""
import json
import pathlib
import re
import sys

REPO = pathlib.Path(sys.argv[1])
APP = REPO / "app"
R = "Horace-Maxwell/Horosa-Linux"
GH = f"https://github.com/{R}"

# 模板 → 输出文件、上游来源、截图段与功能段的起止标题
LANGS = {
    "zh": ("README.md", "README.md", "### 截图", "## 二、技术栈", "## 三、全功能清单", "## 网页版一键启动"),
    "zh_hant": ("README_ZH_HANT.md", "README_ZH_HANT.md", "### 截圖", "## 二、技術棧", "## 三、全功能清單", "## 四、下載與安裝"),
    "en": ("README_EN.md", "README_EN.md", "### Screenshots", "## 2. Technology Stack", "## 3. What's Inside", "## 4. Download & Install"),
    "ja": ("README_JA.md", "README_JA.md", "### スクリーンショット", "## 2. 技術スタック", "## 3. 機能一覧", "## 4. ダウンロードとインストール"),
}

# 抽来的段落里只对 Mac 成立、或上游已经换掉的说法
REWORD = [
    ("⌘K", "Ctrl+K"),
    ("⌘/", "Ctrl+/"),
    ("Babylon.js", "Three.js"),
    ("系统菜单与命令面板", "窗口菜单与命令面板"),
    ("系統選單與命令面板", "視窗選單與命令面板"),
    ("The system menu uses", "The window menu uses"),
    ("システムメニューも", "ウィンドウのメニューも"),
]
LEFT = re.compile(r"⌘|\bMac\b|macOS|Finder|Babylon\.js|\.pkg|系统菜单|系統選單|system menu|システムメニュー")

BADGES = f"""[![License](https://img.shields.io/github/license/{R}?style=for-the-badge&color=9a7536)](LICENSE)
[![Release](https://img.shields.io/github/v/release/{R}?style=for-the-badge&label=release&color=15130f)]({GH}/releases/latest)
[![Platform](https://img.shields.io/badge/Linux-x86__64%20%C2%B7%20arm64%20%C2%B7%20glibc%202.35%2B-15130f?style=for-the-badge&logo=linux&logoColor=white)]({GH}/releases/latest)
[![Build](https://img.shields.io/github/actions/workflow/status/{R}/build-linux.yml?branch=main&style=for-the-badge&label=build)]({GH}/actions/workflows/build-linux.yml)

[![AppImage · deb · rpm](https://img.shields.io/badge/package-AppImage%20%C2%B7%20deb%20%C2%B7%20rpm-1f6feb?style=flat-square)]({GH}/releases/latest)
[![Upstream](https://img.shields.io/badge/upstream-macOS%20v{{VER}}-8a8270?style=flat-square)](UPSTREAM.json)
[![MCP](https://img.shields.io/badge/AI-MCP%20%C2%B7%20CLI%20%C2%B7%20REST-8a8270?style=flat-square)](#mcp)
[![Stars](https://img.shields.io/github/stars/{R}?style=flat-square)]({GH}/stargazers)"""

STAR = f"""## Star History

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=horace-maxwell/horosa-linux&type=Date&theme=dark" />
  <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=horace-maxwell/horosa-linux&type=Date" width="100%" />
</picture>

<sub>[star-history.com](https://star-history.com/#{R}&Date)</sub>"""


def between(text, start, end):
    i = text.index(start)
    return text[i:text.index(end, i)].rstrip().removesuffix("---").rstrip()


def linuxize(block, where):
    block = re.sub(r'\b(src|srcset)="docs/', r'\1="app/docs/', block)
    block = re.sub(r'\n<a id="[\w-]+"></a>\s*$', "", block)
    for old, new in REWORD:
        block = block.replace(old, new)
    prose = re.sub(r'="[^"]*"', "", block)
    left = LEFT.search(prose)
    if left:
        sys.exit(f"{where}:还有只对 Mac 成立的说法「{left.group()}」,补进 REWORD")
    return block


def installer_prompt(number):
    """install.sh 开头那一问,原样取自脚本,免得两处写得不一样。"""
    sh = (REPO / "install.sh").read_text(encoding="utf-8")
    title = re.search(r"\$\{C_BOLD\}(Language · .+?)\$\{C_OFF\}", sh).group(1)
    names = re.findall(r'"  [1-4]\) ([^"]+)"', sh)[:4]
    ask = re.search(r'"(Enter 1-4 · [^"]*)\[\$al_num\]: "', sh).group(1)
    rows = "\n".join(f"  {i}) {name}" for i, name in enumerate(names, 1))
    return f"```text\n{title}\n{rows}\n{ask}[{number}]:\n```"


def anchors(text):
    """GitHub 给标题生成的锚点 + 手写的 <a id>。"""
    text = re.sub(r"```.*?```", "", text, flags=re.S)
    made = set(re.findall(r'<a id="([\w-]+)"', text))
    for h in re.findall(r"^#+ (.+)$", text, flags=re.M):
        made.add(re.sub(r"[^\w\- ]", "", h.lower()).replace(" ", "-"))
    return made


version = json.loads((REPO / "UPSTREAM.json").read_text(encoding="utf-8"))["tag"].removeprefix("v")
runtime = json.loads((APP / "Horosa_Desktop_Installer/config/release_config.linux.json").read_text(encoding="utf-8"))["runtimeVersion"]
shapes = {}
for lang, (out, source, shots, shots_end, features, features_end) in LANGS.items():
    upstream = (APP / source).read_text(encoding="utf-8")
    text = (REPO / f"packaging/readme/{lang}.md").read_text(encoding="utf-8")
    values = {
        "SHOTS": linuxize(between(upstream, shots, shots_end), source),
        "FEATURES": linuxize(between(upstream, features, features_end), source),
        "BADGES": BADGES,
        "STAR": STAR,
        "REPO": R,
        "GH": GH,
        "MAC": "https://github.com/Horace-Maxwell/Horosa-MacOS",
        "WIN": "https://github.com/Horace-Maxwell/Horosa-Windows",
        "VER": version,
        "RT": runtime,
    }
    text = re.sub(r"\{\{PROMPT:(\d)\}\}", lambda m: installer_prompt(m.group(1)), text)
    for _ in range(2):  # 徽章里还套着版本号
        text = re.sub(r"\{\{?([A-Z]+)\}\}?", lambda m: values.get(m.group(1), m.group()), text)
    dead = [a for a in re.findall(r"\]\(#([^)]+)\)", text) if a not in anchors(text)]
    dead += [p for p in re.findall(r'(?:src|srcset)="((?:app|docs)/[^"]+)"|\]\(((?:app|linux-adaptations|docs)/[^)#]+|[A-Z][\w.]+)\)', text) for p in p if p and not (REPO / p).exists() and not p.startswith("README")]
    if dead:
        sys.exit(f"{out}:链接指向不存在的地方:{dead}")
    shapes[lang] = len(re.findall(r"^## ", text, flags=re.M))
    target = REPO / out
    if "--check" in sys.argv:
        if not target.exists() or target.read_text(encoding="utf-8") != text:
            sys.exit(f"{out} 不是最新的:python3 packaging/gen_readme.py .")
    else:
        target.write_text(text, encoding="utf-8")
if len(set(shapes.values())) > 1:
    sys.exit(f"各语言的章节数对不上:{shapes}")
print("ok", version, runtime, shapes)
