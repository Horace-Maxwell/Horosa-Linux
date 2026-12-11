#!/usr/bin/env python3
"""生成 Horosa-Linux 仓根 README.md / README_EN.md:Linux 专属段落 + 从 app/ 的 Mac README 抽取的截图与全功能清单。"""
import pathlib
import re
import sys

REPO = pathlib.Path(sys.argv[1])
APP = REPO / "app"
R = "Horace-Maxwell/Horosa-Linux"
GH = f"https://github.com/{R}"
MAC = "https://github.com/Horace-Maxwell/Horosa-Web-App-comprehensively-improved-MacOS"
WIN = "https://github.com/Horace-Maxwell/Horosa-Web-App-comprehensively-improved-Windows"


def between(text, start, end):
    i = text.index(start)
    j = text.index(end, i)
    return text[i:j].rstrip().rstrip("-").rstrip()


def repath(block):
    return re.sub(r'src="docs/', 'src="app/docs/', block)


zh_src = (APP / "README.md").read_text(encoding="utf-8")
en_src = (APP / "README_EN.md").read_text(encoding="utf-8")
zh_shots = repath(between(zh_src, "### 截图", "## 二、技术栈"))
zh_features = between(zh_src, "## 三、全功能清单", "## 网页版一键启动")
en_shots = repath(between(en_src, "### Screenshots", "## 2. Technology Stack"))
en_features = between(en_src, "## 3. What's Inside", "## 4. Download & Install")
ver = re.search(r"\*\*当前版本\*\*：([^（\n]+)（运行时 `([^`]+)`）", zh_src)
APP_VER, RT_VER = ver.group(1).strip(), ver.group(2)

BADGES = f"""[![License](https://img.shields.io/github/license/{R}?style=for-the-badge&color=9a7536)](LICENSE)
[![Release](https://img.shields.io/github/v/release/{R}?style=for-the-badge&label=release&color=15130f)]({GH}/releases/latest)
[![Platform](https://img.shields.io/badge/Linux-x86__64%20%C2%B7%20glibc%202.35%2B-15130f?style=for-the-badge&logo=linux&logoColor=white)]({GH}/releases/latest)
[![Build](https://img.shields.io/github/actions/workflow/status/{R}/build-linux.yml?branch=main&style=for-the-badge&label=build)]({GH}/actions/workflows/build-linux.yml)

[![AppImage · deb](https://img.shields.io/badge/package-AppImage%20%C2%B7%20deb-1f6feb?style=flat-square)]({GH}/releases/latest)
[![Upstream](https://img.shields.io/badge/upstream-macOS%20v{APP_VER}-8a8270?style=flat-square)](UPSTREAM.json)
[![MCP](https://img.shields.io/badge/AI-MCP%20%C2%B7%20CLI%20%C2%B7%20REST-8a8270?style=flat-square)](#mcp)
[![Stars](https://img.shields.io/github/stars/{R}?style=flat-square)]({GH}/stargazers)"""

STAR = f"""## Star History

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=horace-maxwell/horosa-linux&type=Date&theme=dark" />
  <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=horace-maxwell/horosa-linux&type=Date" width="100%" />
</picture>

<sub>[star-history.com](https://star-history.com/#{R}&Date)</sub>
"""

ZH = f"""<div align="center">

简体中文 · [English](README_EN.md)

# 星阙 Horosa · Linux 版

### 地表最强全能玄学术数 Linux 工作站

中西术数一站式桌面工作站：占星、八字、紫微、奇门、六壬等 26 门技法，离线排盘、推运与 AI 解读<br />
*An all-in-one desktop workstation for Chinese and Western divination arts — now on Linux*

{BADGES}

**[⬇️ 下载](#四下载与安装)** · **[🖼 截图](#截图)** · **[📚 全功能清单](#三全功能清单)** · [🐧 Linux 与 macOS 的差异](#五linux-版说明) · [🤖 交给 AI](#mcp) · [📜 所有版本]({GH}/releases)

</div>

---

## 目录

1. [星阙是什么](#一星阙是什么)
2. [技术栈](#二技术栈)
3. [全功能清单（命 / 卜 / 工具）](#三全功能清单)
4. [下载与安装](#四下载与安装)
5. [Linux 版说明（差异 · 数据位置 · 已知限制）](#五linux-版说明)
6. [从源码构建](#六从源码构建)
7. [仓库结构与跟随 macOS 发版](#七仓库结构与跟随-macos-发版)
8. [无头模式 · MCP · REST](#mcp)
9. [常见问题与排障](#九常见问题与排障)
10. [许可与第三方](#十许可与第三方)
11. [致谢](#十一致谢)
12. [文档与入口](#十二文档与入口)

---

## 一、星阙是什么

星阙 Horosa 是一套桌面端玄学工作站，把几乎所有玄学术数放进同一个应用里。从西方占星（本命、推运链、合盘）到中国术数（八字、紫微、奇门、六壬、太乙、六爻、风水、七政四余），再到印度吠陀、希腊化、汉堡量化、塔罗、地占等，外加内置多 LLM AI 分析。

目标是：**不再在十几个单一用途的网页排盘器之间来回切换，也不用手工拼装底层的 Python / Java / 星历运行时**。下载一个包，打开就是成品，排盘离线可用。

**本仓是星阙的 Linux 发行版。** 功能与 [macOS 版]({MAC}) 同一套源码、同一版本号，本仓在其上加一层 Linux 适配（系统路径、端口探测、通知、文件管理器、运行时布局等），并负责打出 AppImage / deb 与 Linux 运行时包。

- **当前版本**：{APP_VER}（运行时 `{RT_VER}`），跟随 macOS 版发版
- **平台**：Linux x86_64，glibc 2.35+（Ubuntu 22.04 / Debian 12 / Fedora 37 及更新），需要 WebKitGTK 4.1
- **安装包**：AppImage（任意发行版）· deb（Ubuntu / Debian）
- **许可**：AGPL-3.0-only

{zh_shots}

<sub>截图摄于 macOS 版；Linux 版是同一套界面，窗口边框随你的桌面环境（GNOME / KDE 等）。</sub>

---

## 二、技术栈

| 层 | 技术 | 说明 |
| --- | --- | --- |
| 桌面壳 | **Tauri 2（Rust）+ WebKitGTK 4.1** | 原生外壳：生命周期 / 窗口 / 运行时引导 / 更新检查 / 缩放持久化；Linux 上界面跑在 WebKitGTK 里 |
| 前端 | **React 17 + UMI 3 + TypeScript / JS**，Ant Design | D3 绘盘、Babylon.js / Three.js 三维、Plotly 星体地图、Monaco 编辑 AI 导出模板 |
| 后端（业务） | **Java 17 / Spring Boot 2.7**（多模块 Maven） | 承载占星与中国术数核心服务；运行时内置 jlink 精简 JRE 17（含 CDS 归档） |
| 后端（计算） | **Python 3.12**（python-build-standalone） | 封装 Swiss Ephemeris（`pyswisseph`）+ flatlib（改写版）+ vendored 传统术数计算引擎；CherryPy REST |

**本机运行**：外壳启动运行时里的 Java 业务后端和 Python 计算引擎（端口动态分配，多实例不撞，也不占用其它软件的端口），界面跑在外壳的 WebView 里。星历、典籍书库等数据都在运行时包里，排盘与推运不用联网。AI 分析经业务后端转发给你配置的模型接口（Anthropic / OpenAI / Gemini / Ollama 等）。

**运行时包**（`horosa-runtime-linux-x64.tar.gz`，约 650 MB，解开约 1.5 GB）：前端构建产物 + Java 后端 + 精简 JRE + 独立 Python 与全部依赖，首次启动时由外壳下载、校验并安装到用户目录，之后离线可用。

---

{zh_features}

---

## 四、下载与安装

到 **[Releases]({GH}/releases/latest)** 下载其中一种桌面包即可。首次启动会自动下载并安装本机组件（约 650 MB），装好后离线可用。

> 首个 Linux 正式版发布之前，可以按[「从源码构建」](#六从源码构建)自己打包，或在 [Actions]({GH}/actions/workflows/build-linux.yml) 的构建产物里下载。

### AppImage（任意发行版，免安装）

```bash
chmod +x Horosa-Desktop-linux-x64.AppImage
./Horosa-Desktop-linux-x64.AppImage
```

系统没有 FUSE 2 时会报 `dlopen(): error loading libfuse.so.2`：装上它（Ubuntu 24.04+：`sudo apt install libfuse2t64`；22.04：`sudo apt install libfuse2`），或者直接加参数 `--appimage-extract-and-run` 运行。

### deb（Ubuntu / Debian）

```bash
sudo apt install ./Horosa-Desktop-linux-x64.deb
```

装好后在应用菜单里找「星阙」。依赖（`libwebkit2gtk-4.1-0`、`libgtk-3-0`）由 apt 自动补齐。卸载：`sudo apt remove horosa`（不会删你的数据，见下节「数据位置」）。

### 系统要求

| 项 | 要求 |
| --- | --- |
| CPU | x86_64（ARM64 暂不提供） |
| 系统 | glibc 2.35+：Ubuntu 22.04、Debian 12、Fedora 37、Linux Mint 21、openSUSE Tumbleweed 及更新 |
| 图形 | WebKitGTK 4.1；X11 与 Wayland 均可 |
| 磁盘 | 约 2 GB（运行时 1.5 GB + 下载缓存） |
| 内存 | 建议 4 GB 以上 |

---

## 五、Linux 版说明

### 与 macOS 版的差异

| | macOS 版 | Linux 版 |
| --- | --- | --- |
| 安装包 | 签名公证的 `.pkg`（离线全量） | AppImage / deb（桌面壳）+ 首启下载运行时 |
| 运行时位置 | `/Users/Shared/Horosa` 或用户目录 | `~/.local/share/com.horacedong.horosa/runtime/current` |
| 应用自更新 | 应用内下载并替换 | 提示有新版本，到 Releases 下载新包替换 |
| 运行时更新 | 按部件增量更新 | 换上新版桌面包后，首次启动自动下载对应版本的运行时 |
| 打开链接 / 文件 | `open` | `xdg-open`（跟随系统默认程序） |
| 系统通知 | 通知中心 | `notify-send`（libnotify） |
| API 密钥存放 | 系统钥匙串 | 应用数据目录（暂未接入 Secret Service） |
| 中文字体 | 苹方 / 宋体等系统字体 | 自动映射到本机已装的简体中文字体（Noto CJK SC → 思源 → 文泉驿） |
| 退出 / 注销 | 随应用退出回收后台服务 | 同左；注销、关机、`kill` 发来的 SIGTERM 也按正常退出回收 |

功能、排盘结果、导入导出格式与 macOS 版一致，两边的数据可以互相导入。

### 数据位置

| 内容 | 路径 |
| --- | --- |
| 应用数据（命盘、设置、日志） | `~/.local/share/com.horacedong.horosa/` |
| 本机组件（运行时） | `~/.local/share/com.horacedong.horosa/runtime/current/` |
| 日志 | `~/.local/share/com.horacedong.horosa/logs/` |

设置了 `XDG_DATA_HOME` 时以它为准。完全删除星阙：卸载桌面包后删掉上面的目录。

### 已知限制（首版）

- 应用本体不自动替换，新版本需手动下载新包；换包后运行时会自动补装到对应版本。
- API 密钥暂存于应用数据目录，未接入系统钥匙串（GNOME Keyring / KWallet）。
- 少数显卡驱动 + Wayland 组合下可能出现白屏或渲染异常，见[排障](#九常见问题与排障)。
- 只提供 x86_64；ARM64（树莓派、ARM 笔记本）暂未打包。

---

## 六、从源码构建

```bash
# 1. 系统依赖（Ubuntu / Debian）
sudo apt install libwebkit2gtk-4.1-dev libxdo-dev libayatana-appindicator3-dev \\
  librsvg2-dev patchelf file curl rsync patch build-essential

# 2. 需要 Node 18+ 与 Rust（rustup）；JDK 17 与 Maven 不用装，脚本会下载钉版本的
git clone {GH}.git && cd Horosa-Linux
bash packaging/build_linux.sh
```

产物都在 `dist/`：

| 文件 | 说明 |
| --- | --- |
| `Horosa-Desktop-linux-x64.AppImage` | 桌面壳（AppImage） |
| `Horosa-Desktop-linux-x64.deb` | 桌面壳（deb） |
| `horosa-runtime-linux-x64.tar.gz` + `.sha256` | 运行时包 |
| `SHA256SUMS-desktop.txt` | 桌面包校验和 |

只改了桌面壳时用 `bash packaging/build_linux.sh --skip-runtime` 跳过运行时打包。正式发布的包都在 GitHub Actions 的 Ubuntu 22.04 上构建，保证 glibc 2.35 的系统也能运行；在更新的系统上自己打的运行时包只适合本机使用。

---

## 七、仓库结构与跟随 macOS 发版

```
app/                   macOS 版某个发版的完整源码 + 已施加的 Linux 适配（可直接构建）
linux-adaptations/
  patches/             对已有文件的 Linux 改动（一个补丁管一个文件）
  files/               Linux 新增的文件（platform.rs、tauri.linux.conf.json、release_config.linux.json）
  apply.sh             施加 / 复核适配层（幂等；--check 只复核）
  sync_from_mac.sh     跟 macOS 新版本：整份替换 app/ → 施回适配层 → 写 UPSTREAM.json
  regen_patch.py       改完 app/ 里的文件后重生对应补丁
packaging/             构建与打包脚本
UPSTREAM.json          当前 app/ 对应的 macOS tag 与 commit
```

- **跟 macOS 发版**：`bash linux-adaptations/sync_from_mac.sh v3.17.0`。补丁施不上（上游改了同一处）会停下并指出是哪个补丁，处理办法见 [linux-adaptations/README.md](linux-adaptations/README.md)。
- **改 Linux 行为**：改 `app/` 后必须用 `regen_patch.py` 把改动落进适配层，`apply.sh --check` 通过才算完成；否则下次同步会被冲掉。
- **判定方式**：补丁「在不在」靠能否干净地反向施加来判断，不靠标记字符串 —— 上游收编一半、只施上一半都会当场报错，不会被静默跳过。
- 给人和 AI 代理的维护规则：[AGENTS.md](AGENTS.md)。

---

<a id="mcp"></a>

## 八、无头模式 · MCP · REST

星阙的全部 AI 工具（建档、起盘、合盘取数、各流派择日、名人库、玄学史……）可以交给外部 AI 调用：

- **桌面版内置**：在「AI 分析」里开启「外部智能体连接」，Claude、Cursor、Codex 等即可经外壳的 MCP / REST 接口调用星阙的工具（默认关闭）。
- **终端 `./horosa`**（在 `app/` 下）：`./horosa doctor` / `./horosa tools` / `./horosa call <工具> k=v …`，Linux 上会自动找 `runtime/linux/` 下的 Java 与 Python。一键 `./horosa setup` 目前仍只支持 macOS，Linux 上请先按上节构建。
- **只要术数引擎、不要桌面界面**：用 [Horosa Skill](https://github.com/Horace-Maxwell/horosa-skill)，它有官方 linux-x64 运行时，`uvx` 一行即可接入 AI。
- 完整用法与各 AI 客户端配法见 [app/docs/HEADLESS.md](app/docs/HEADLESS.md)。

---

## 九、常见问题与排障

**需要自己装 Python 或 Java 吗？**
不需要。首次启动下载的运行时包里自带独立的 Python 3.12 与精简 JRE 17。

**首次启动一直停在「准备本机组件」？**
它在下载约 650 MB 的运行时包，进度条会显示百分比；网络中断会自动重试并断点续传。仍失败时可在菜单「诊断」里导出诊断包。

**界面白屏、闪烁或渲染异常？**
多见于部分 NVIDIA 驱动 + Wayland。可以先试着这样启动，看是否改善：

```bash
WEBKIT_DISABLE_DMABUF_RENDERER=1 ./Horosa-Desktop-linux-x64.AppImage
```

仍不行再试 `WEBKIT_DISABLE_COMPOSITING_MODE=1`（关闭硬件合成，3D 天球等会变慢）。这两个开关只用来绕开驱动问题：在渲染正常的机器上（实测 Intel + NVIDIA 混合显卡、GNOME Wayland）它们不会更快，拖动改窗口大小反而更卡，所以不是默认。欢迎把显卡、发行版、桌面环境和效果[反馈到 Issues]({GH}/issues)。

**中文字形像日文、或者切换页签很慢？**
星阙会把界面里的苹方、宋体等字体自动对应到本机的简体中文字体。如果系统里一款简体中文字体都没有，WebKit 只能逐字兜底，既慢又可能挑中日文字形。装上 Noto CJK 即可（Ubuntu / Debian：`sudo apt install fonts-noto-cjk`；Fedora：`sudo dnf install google-noto-sans-cjk-fonts google-noto-serif-cjk-fonts`）。

**升级会删掉我的数据吗？**
不会。更新只替换程序和运行时，命盘、事盘与设置都在应用数据目录里。

**能和 macOS / Windows 版互通数据吗？**
能。用「全量备份」导出，再在另一台机器上导入即可。

**Linux 版和 macOS 版功能一样吗？**
一样，同一套源码、同一版本号；差异只在系统集成层面，见[第五节](#五linux-版说明)。

---

## 十、许可与第三方

- **本项目**：[AGPL-3.0-only](LICENSE)。
- **法律与隐私**：服务条款 / 隐私政策 / 安全说明 / 网络说明 / 开源声明，见 [app/docs/legal](app/docs/legal/)（中英双语）。
- **第三方**：完整清单与许可证文本见 [THIRD_PARTY_NOTICES.md](app/THIRD_PARTY_NOTICES.md)。
  - vendored 传统术数计算引擎：部分上游声明 MIT（许可证文本在对应 `app/Horosa-Web/vendor/*/LICENSE` 保留）；部分上游未声明许可，单独标注、不擅自假定为任何开源许可。
  - 天球坐标参考数据 d3-celestial（BSD 3-Clause；星座线 / IAU 边界 / 中国三垣派生）。
  - flatlib（改写版）。
  - Swiss Ephemeris（`pyswisseph`）。
  - Linux 运行时另含 [python-build-standalone](https://github.com/astral-sh/python-build-standalone)（Python 软件基金会许可等）与 [Eclipse Temurin](https://adoptium.net/) JRE 17（GPLv2 + Classpath Exception）。

---

## 十一、致谢

星阙的源流不能忘。最早的星阙 Horosa 由**郑大哥**一手创建，**荀爽-Herakleios** 参与辅助设计，并把相关 App 与 Web 公开出来，后来者才有得研究、学习与延展。本 Linux 版建立在他们搭好的星阙体系、术数工作流与公开分享精神之上，也建立在 macOS 版的全部工作之上。

特别感谢 [kentang2017](https://github.com/kentang2017) 长期公开的传统术数 Python 项目 —— 星阙接入或适配了其中多项计算引擎；已声明 MIT 的上游在 [`THIRD_PARTY_NOTICES.md`](app/THIRD_PARTY_NOTICES.md) 与对应 vendored 目录保留许可证，未找到明确开源声明的项目则单独标注、避免混同。感谢 Horosa Skill issue 里呼吁 Linux 支持、贡献 Linux 构建地基的朋友们，也感谢每一位持续测试、反馈、修复，推动星阙变得更完整的人。

---

## 十二、文档与入口

- Linux 适配层机制：[linux-adaptations/README.md](linux-adaptations/README.md)
- 维护规则（人与 AI 代理）：[AGENTS.md](AGENTS.md)
- 上游 macOS 版：[Horosa-Web-App-comprehensively-improved-MacOS]({MAC})
- 应用源码：`app/Horosa-Web/` —— 前端 `astrostudyui`，后端 `astrostudysrv` 与 `astropy`，vendored 引擎 `vendor`
- 社区文档：[CONTRIBUTING.md](app/CONTRIBUTING.md) · [SECURITY.md](app/SECURITY.md) · [SUPPORT.md](app/SUPPORT.md) · [CODE_OF_CONDUCT.md](app/CODE_OF_CONDUCT.md)

---

## 作者的其他项目

- **[星阙 Horosa · macOS 版]({MAC})**：本仓的上游，签名公证的 Apple Silicon 桌面版
- **[星阙 Horosa · Windows 版]({WIN})**：同一套功能的 Windows 桌面版
- **[Horosa Skill](https://github.com/Horace-Maxwell/horosa-skill)**：星阙术数 Skill，让 AI 直接调用星阙的排盘引擎（支持 Linux）
- **[星阙 Horosa · Apple Watch 版](https://apps.apple.com/app/id6812405168)**：黄历、八字、六壬、奇门、六爻，全部在手表上离线计算，不需要 iPhone；App Store 免费下载（中国大陆区暂未上架）
- **[星阙 Horosa 手机版 · Mac 适配](https://github.com/Horace-Maxwell/Horosa-PhoneAPP-Mac)**：参考荀爽所发的星阙手机 App 做的 Mac 适配，请不要忘记爽哥和所有开发团队人员的贡献
- **[FactPack](https://github.com/Horace-Maxwell/factpack)**：个人每日新闻简报助手
- **[UI-Studio](https://github.com/Horace-Maxwell/UI-Studio)**：从调研到交付的完整界面设计流程

---

{STAR}"""

EN = f"""<div align="center">

[简体中文](README.md) · English

# Horosa · Linux Edition

### An all-in-one desktop workstation for Chinese and Western divination arts — on Linux

26 techniques, offline charts, timing and AI analysis. *地表最强全能玄学术数 Linux 工作站*

{BADGES}

**[⬇️ Download](#4-download--install)** · **[🖼 Screenshots](#screenshots)** · **[📚 Features](#3-whats-inside)** · [🐧 Linux vs macOS](#5-about-the-linux-edition) · [🤖 Use with AI](#mcp) · [📜 All releases]({GH}/releases)

</div>

---

## Contents

1. [What Horosa Is](#1-what-horosa-is)
2. [Technology Stack](#2-technology-stack)
3. [What's Inside (Fate / Divination / Tools)](#3-whats-inside)
4. [Download & Install](#4-download--install)
5. [About the Linux Edition (differences · data · known limits)](#5-about-the-linux-edition)
6. [Build from Source](#6-build-from-source)
7. [Repository Layout & Following macOS Releases](#7-repository-layout--following-macos-releases)
8. [Headless · MCP · REST](#mcp)
9. [FAQ & Troubleshooting](#9-faq--troubleshooting)
10. [License & Third-Party Notices](#10-license--third-party-notices)
11. [Acknowledgements](#11-acknowledgements)

---

## 1. What Horosa Is

Horosa is a desktop workstation for metaphysics and divination that puts almost every traditional art inside a single application. Western astrology (natal charts, the full timing chain, relationship charts) sits next to the Chinese systems (Bazi, Ziwei, Qimen, Liuren, Taiyi, Liuyao, Feng Shui, Qizheng Siyu), Vedic astrology, Hellenistic astrology, Hamburg-school quantitative charts, Tarot, geomancy and more — with built-in multi-LLM AI analysis on top.

The goal: **stop hopping between a dozen single-purpose web chart calculators, and never hand-assemble the Python / Java / ephemeris runtime underneath.** Download one package, open a finished app; charting works offline.

**This repository is the Linux distribution of Horosa.** It is the same source and the same version number as the [macOS edition]({MAC}), plus a Linux adaptation layer (system paths, port probing, notifications, file manager, runtime layout) and the packaging that produces the AppImage, the deb and the Linux runtime.

- **Current version**: {APP_VER} (runtime `{RT_VER}`), tracking the macOS releases
- **Platform**: Linux x86_64, glibc 2.35+ (Ubuntu 22.04 / Debian 12 / Fedora 37 and newer), WebKitGTK 4.1
- **Packages**: AppImage (any distribution) · deb (Ubuntu / Debian)
- **License**: AGPL-3.0-only

{en_shots}

<sub>Screenshots were taken on macOS; the Linux edition has the same interface, with window decorations from your desktop environment.</sub>

---

## 2. Technology Stack

| Layer | Technology | Notes |
| --- | --- | --- |
| Desktop shell | **Tauri 2 (Rust) + WebKitGTK 4.1** | Native shell: lifecycle / windows / runtime bootstrap / update checks / zoom persistence |
| Frontend | **React 17 + UMI 3 + TypeScript / JS**, Ant Design | D3 chart drawing, Babylon.js / Three.js 3D, Plotly astro-maps, Monaco editor for AI export templates |
| Backend (business) | **Java 17 / Spring Boot 2.7** (multi-module Maven) | Core astrology and Chinese-method services; the runtime ships a jlink-trimmed JRE 17 with a CDS archive |
| Backend (computation) | **Python 3.12** (python-build-standalone) | Wraps Swiss Ephemeris (`pyswisseph`) + flatlib (modified) + vendored traditional-method engines; CherryPy REST |

The shell starts the Java and Python backends from the runtime on dynamically allocated ports and renders the interface in its WebView. Ephemerides and the classics library ship inside the runtime, so charting and timing need no network. The runtime (`horosa-runtime-linux-x64.tar.gz`, about 650 MB, 1.5 GB unpacked) is downloaded, verified and installed into your user directory on first launch.

---

{en_features}

---

## 4. Download & Install

Grab one of the desktop packages from **[Releases]({GH}/releases/latest)**. On first launch Horosa downloads and installs its local runtime (about 650 MB); after that it works offline.

> Until the first Linux release is published, build it yourself ([Build from Source](#6-build-from-source)) or download the build artifacts from [Actions]({GH}/actions/workflows/build-linux.yml).

**AppImage** (any distribution, no install):

```bash
chmod +x Horosa-Desktop-linux-x64.AppImage
./Horosa-Desktop-linux-x64.AppImage
```

If it fails with `dlopen(): error loading libfuse.so.2`, install FUSE 2 (`sudo apt install libfuse2t64` on Ubuntu 24.04+, `libfuse2` on 22.04) or run it with `--appimage-extract-and-run`.

**deb** (Ubuntu / Debian):

```bash
sudo apt install ./Horosa-Desktop-linux-x64.deb      # uninstall: sudo apt remove horosa
```

**Requirements**: x86_64 · glibc 2.35+ · WebKitGTK 4.1 (X11 or Wayland) · about 2 GB of disk · 4 GB+ RAM recommended.

---

## 5. About the Linux Edition

| | macOS | Linux |
| --- | --- | --- |
| Package | Signed, notarized offline `.pkg` | AppImage / deb shell + runtime downloaded on first launch |
| Runtime location | `/Users/Shared/Horosa` or the user directory | `~/.local/share/com.horacedong.horosa/runtime/current` |
| App self-update | Downloads and replaces in place | Notifies you; download the new package from Releases |
| Runtime updates | Incremental, in-app | After installing a new package, the matching runtime downloads on first launch |
| Open links / files | `open` | `xdg-open` |
| Notifications | Notification Center | `notify-send` (libnotify) |
| API key storage | Keychain | App data directory (Secret Service not wired yet) |
| Chinese fonts | PingFang / Songti system fonts | Mapped automatically to the installed Simplified Chinese fonts (Noto CJK SC → Source Han → WenQuanYi) |
| Quit / logout | Background services stop with the app | Same; SIGTERM from logout, shutdown or `kill` is handled as a normal quit |

Features, chart results and import / export formats are identical to the macOS edition, so backups move freely between them.

**Data**: app data, charts and settings live in `~/.local/share/com.horacedong.horosa/` (honours `XDG_DATA_HOME`); logs are under its `logs/`. Uninstalling the package leaves your data in place.

**Known limits in the first release**: no in-place app self-update; API keys are not yet stored in the system keyring; a few driver + Wayland combinations may show a blank window or rendering glitches (see [troubleshooting](#9-faq--troubleshooting)); x86_64 only.

---

## 6. Build from Source

```bash
sudo apt install libwebkit2gtk-4.1-dev libxdo-dev libayatana-appindicator3-dev \\
  librsvg2-dev patchelf file curl rsync patch build-essential
# Node 18+ and Rust (rustup) are required; JDK 17 and Maven are fetched at pinned versions
git clone {GH}.git && cd Horosa-Linux
bash packaging/build_linux.sh          # outputs land in dist/
```

`--skip-runtime` rebuilds only the desktop shell. Official packages are built on Ubuntu 22.04 in GitHub Actions so they run on glibc 2.35; a runtime built on a newer distribution is only suitable for that machine.

---

## 7. Repository Layout & Following macOS Releases

- `app/` — the complete source of a macOS release with the Linux adaptations applied (directly buildable); `UPSTREAM.json` records which tag.
- `linux-adaptations/` — `patches/` (one patch per modified file), `files/` (new Linux-only files), `apply.sh` (idempotent apply / `--check`), `sync_from_mac.sh <tag>` (replace `app/` wholesale and re-apply), `regen_patch.py`.
- `packaging/` — build scripts.

Whether a patch is present is decided by whether it reverse-applies cleanly, not by marker strings, so a half-absorbed or half-applied patch fails loudly instead of being skipped. Maintenance rules for humans and AI agents: [AGENTS.md](AGENTS.md); mechanism details: [linux-adaptations/README.md](linux-adaptations/README.md).

---

<a id="mcp"></a>

## 8. Headless · MCP · REST

- **Inside the desktop app**: enable "external agent connection" in AI Analysis and Claude, Cursor, Codex and others can call Horosa's tools through the shell's MCP / REST endpoints (off by default).
- **Terminal `./horosa`** (under `app/`): `doctor` / `tools` / `call <tool> k=v …` find the Java and Python under `runtime/linux/`. The one-shot `./horosa setup` is still macOS-only; on Linux, build first.
- **Engines without the desktop UI**: use [Horosa Skill](https://github.com/Horace-Maxwell/horosa-skill), which ships an official linux-x64 runtime.
- Full guide: [app/docs/HEADLESS.md](app/docs/HEADLESS.md).

---

## 9. FAQ & Troubleshooting

**Do I need Python or Java?** No — the runtime carries its own Python 3.12 and JRE 17.

**Stuck at "preparing local components" on first launch?** It is downloading the ~650 MB runtime with resumable retries. If it keeps failing, export a diagnostics bundle from the menu.

**Blank window, flicker or rendering glitches?** Most common with some NVIDIA drivers on Wayland. Try:

```bash
WEBKIT_DISABLE_DMABUF_RENDERER=1 ./Horosa-Desktop-linux-x64.AppImage
```

If that does not help, try `WEBKIT_DISABLE_COMPOSITING_MODE=1` (disables hardware compositing; 3D views get slower). Both switches only work around driver problems: on a machine that renders correctly (measured on Intel + NVIDIA hybrid graphics, GNOME Wayland) they are not faster and make window resizing choppier, so they are not defaults. Please [report]({GH}/issues) your GPU, distribution, desktop and result.

**Chinese text looks Japanese, or switching tabs is slow?** Horosa maps the interface's PingFang / Songti fonts to the Simplified Chinese fonts installed on your system. With no Simplified Chinese font at all, WebKit falls back glyph by glyph, which is slow and may pick Japanese glyph forms. Install Noto CJK (`sudo apt install fonts-noto-cjk` on Ubuntu / Debian, `sudo dnf install google-noto-sans-cjk-fonts google-noto-serif-cjk-fonts` on Fedora).

**Will updates remove my data?** No. Updates replace the program and the runtime only.

---

## 10. License & Third-Party Notices

- **This project**: [AGPL-3.0-only](LICENSE).
- **Legal & privacy**: [app/docs/legal](app/docs/legal/) (Chinese and English).
- **Third parties**: [THIRD_PARTY_NOTICES.md](app/THIRD_PARTY_NOTICES.md) — vendored traditional-method engines (MIT where declared; undeclared upstreams are listed separately with no license assumed), d3-celestial (BSD 3-Clause), flatlib (modified), Swiss Ephemeris (`pyswisseph`). The Linux runtime also bundles [python-build-standalone](https://github.com/astral-sh/python-build-standalone) and an [Eclipse Temurin](https://adoptium.net/) JRE 17 (GPLv2 + Classpath Exception).

---

## 11. Acknowledgements

Horosa was originally created by **郑大哥**, with **荀爽-Herakleios** contributing to the design; they released the related App and Web versions so others could study and extend them. This Linux edition stands on that work and on everything built for the macOS edition. Special thanks to [kentang2017](https://github.com/kentang2017) for the openly shared Python projects on traditional Chinese divination, to everyone who asked for and contributed to Linux support, and to everyone who keeps testing, reporting and fixing things.

---

## Other projects by the author

- **[Horosa for macOS]({MAC})**: the upstream of this repository
- **[Horosa for Windows]({WIN})**: the same workstation for Windows
- **[Horosa Skill](https://github.com/Horace-Maxwell/horosa-skill)**: the Horosa engines as an agent skill your AI can call (Linux supported)
- **[Horosa for Apple Watch](https://apps.apple.com/app/id6812405168)**: almanac, Bazi, Da Liuren, Qimen and Liuyao computed offline on the watch
- **[FactPack](https://github.com/Horace-Maxwell/factpack)** · **[UI-Studio](https://github.com/Horace-Maxwell/UI-Studio)**

---

{STAR}"""

(REPO / "README.md").write_text(ZH, encoding="utf-8")
(REPO / "README_EN.md").write_text(EN, encoding="utf-8")
print("ok", APP_VER, RT_VER, len(ZH.splitlines()), len(EN.splitlines()))
