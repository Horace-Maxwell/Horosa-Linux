<div align="center">

**简体中文** · [繁體中文](README_ZH_HANT.md) · [English](README_EN.md) · [日本語](README_JA.md)

# 星阙 Horosa · Linux 版

### 地表最强全能玄学术数 Linux 工作站

中西术数一站式桌面工作站：占星、八字、紫微、奇门、六壬等 26 门技法，离线排盘、推运与 AI 解读<br />
*An all-in-one desktop workstation for Chinese and Western divination arts — now on Linux*

{{BADGES}}

**[⬇️ 下载](#四下载与安装)** · **[🖼 截图](#截图)** · **[📚 全功能清单](#三全功能清单)** · [🐧 Linux 与 macOS 的差异](#五linux-版说明) · [🤖 交给 AI](#mcp) · [📜 所有版本]({{GH}}/releases)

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

**本仓是星阙的 Linux 发行版。** 功能与 [macOS 版]({{MAC}}) 同一套源码、同一版本号，本仓在其上加一层 Linux 适配（系统路径、端口探测、通知、文件管理器、菜单栏与快捷键、界面里的系统说法、运行时布局等），并负责打出 AppImage / deb / rpm 与 Linux 运行时包。

- **当前版本**：{{VER}}（运行时 `{{RT}}`），跟随 macOS 版发版
- **平台**：Linux x86_64 与 arm64（aarch64），glibc 2.35+（Ubuntu 22.04 / Debian 12 / Fedora 37 及更新），需要 WebKitGTK 4.1
- **安装包**：AppImage（任意发行版）· deb（Ubuntu / Debian / Mint）· rpm（Fedora / openSUSE）
- **界面语言**：简体中文 · 繁體中文 · English · 日本語
- **许可**：AGPL-3.0-only

### 界面语言

星阙有简体中文、繁体中文、English、日本語四种界面，在页头「设置」里切换，立刻生效、重开沿用。

- **安装时就能选**：一行命令安装时第一步就问用哪种语言；直接双击安装包的，第一次打开跟随系统语言，那一页右上角也能随时换。
- **整套都换**：按钮、说明、盘面标注、右栏各页、帮助手册，连同窗口菜单栏、系统对话框、启动窗口、偏好设置和诊断中心。
- **字形跟着语言走**：同一个汉字在大陆、台湾、日本写法不同，每种界面用当地的字形（本机装了相应字体时）。
- **术语照英文文献**：各门术数用本行英文专著与学术译法里通行的名称（如奇门、太乙的八门作 Gate，六壬四课作 Four Prognostications），同一个词在同一门术数里只有一个译名；帮助手册附中英术语对照。
- **原文不译**：古籍引文、历史条目与人名照原文显示，名家印章保留汉字。

{{SHOTS}}

<sub>截图摄于 macOS 版；Linux 版是同一套界面，窗口边框随你的桌面环境（GNOME / KDE 等）。</sub>

---

## 二、技术栈

| 层 | 技术 | 说明 |
| --- | --- | --- |
| 桌面壳 | **Tauri 2（Rust）+ WebKitGTK 4.1** | 原生外壳：生命周期 / 窗口 / 运行时引导 / 更新检查 / 缩放持久化；Linux 上界面跑在 WebKitGTK 里 |
| 前端 | **React 17 + UMI 3 + TypeScript / JS**，Ant Design | D3 绘盘、Three.js 三维、ECharts 地图 |
| 后端（业务） | **Java 17 / Spring Boot 2.7**（多模块 Maven） | 承载占星与中国术数核心服务；运行时内置 jlink 精简 JRE 17（含 CDS 归档） |
| 后端（计算） | **Python 3.12**（python-build-standalone） | 封装 Swiss Ephemeris（`pyswisseph`）+ flatlib（改写版）+ vendored 传统术数计算引擎；CherryPy REST |

**本机运行**：外壳启动运行时里的 Java 业务后端和 Python 计算引擎（端口动态分配，多实例不撞，也不占用其它软件的端口），界面跑在外壳的 WebView 里。星历、典籍书库等数据都在运行时包里，排盘与推运不用联网。AI 分析经业务后端转发给你配置的模型接口（Anthropic / OpenAI / Gemini / Ollama 等）。

**运行时包**（`horosa-runtime-linux-x64.tar.gz`，约 650 MB，解开约 1.5 GB）：前端构建产物 + Java 后端 + 精简 JRE + 独立 Python 与全部依赖，首次启动时由外壳下载、校验并安装到用户目录，之后离线可用。

---

{{FEATURES}}

---

## 四、下载与安装

### 一行命令安装（推荐）

```bash
curl -fsSL https://raw.githubusercontent.com/{{REPO}}/main/install.sh | sh
```

脚本会认出这台电脑的处理器架构与发行版，从 [Releases]({{GH}}/releases/latest) 下载对应的包（Debian / Ubuntu 系用 deb，Fedora / openSUSE 用 rpm，其余发行版用 AppImage），核对 SHA-256 后安装。

**开头先选语言。** 脚本第一步会问用哪种语言（English / 简体中文 / 繁體中文 / 日本語，默认项是系统语言，直接回车即可）。选定之后，安装过程的全部提示都用这种语言，星阙第一次打开时——下载本机组件的那一页和主界面——也是这种语言。

{{PROMPT:2}}

| 想要 | 命令 |
| --- | --- |
| 只装给当前用户，不要管理员密码（AppImage） | `curl -fsSL https://raw.githubusercontent.com/{{REPO}}/main/install.sh \| sh -s -- --user` |
| 先看它会做什么，不改动任何东西 | `… \| sh -s -- --dry-run` |
| 装指定版本 | `… \| sh -s -- --version {{VER}}` |
| 直接指定语言，不提问 | `… \| sh -s -- --lang zh-CN`（或 `zh-TW`、`en`、`ja`） |
| 什么都不问，跟随系统语言（脚本、CI 里用） | `… \| sh -s -- -y` |
| 卸载（命盘和设置保留） | `… \| sh -s -- --uninstall` |
| 全部选项 | `… \| sh -s -- --help` |

不想把网上的脚本直接交给 sh：先 `curl -fsSLO https://raw.githubusercontent.com/{{REPO}}/main/install.sh` 下载下来看一遍，再 `sh install.sh`。也可以照下面的办法手动下载安装。

### 安装过程的语言

- **用一行命令安装**：开头选的语言管到底——安装提示、第一次启动的那一页、主界面都是它。已经在用星阙的账户重装时，默认项是星阙当前的语言；选了别的就换成新选的。
- **双击 deb / rpm / AppImage 安装**（没有经过安装脚本）：**第一次启动**（下载并安装本机组件的那一页）跟随系统界面语言：系统是简体中文就显示简体，台湾 / 香港 / 澳门的繁体中文显示繁体，日文显示日文，其余语言显示英文。判定次序与大多数 Linux 程序相同：`LANGUAGE` → `LC_ALL` → `LC_MESSAGES` → `LANG`。
- 那一页右上角有 **简体中文 / 繁體中文 / English / 日本語** 四个按钮，安装中途随时可换；选的语言会带进主界面。之后在「设置」里也能换。
- 已经在用的老用户升级后语言不变。
- 应用菜单里的名称同样跟随系统语言：中文系统显示「星阙」（繁体与日文「星闕」），其余显示 Horosa；GNOME「软件」、KDE Discover 里的简介也有这四种语言。
- 想强制某种语言启动（比如打包测试）：`HOROSA_LANG=zh_CN`（或 `zh_TW`、`en`、`ja`）。

<table>
<tr>
<td width="50%"><img src="docs/screenshots/zh-CN/setup.png" alt="首次启动（中文系统）" /><br/><sub>中文系统上的首次启动</sub></td>
<td width="50%"><img src="docs/screenshots/en/setup.png" alt="首次启动（英文系统）" /><br/><sub>英文系统上的首次启动；右上角随时切换</sub></td>
</tr>
</table>

### 手动下载

到 **[Releases]({{GH}}/releases/latest)** 下载其中一种桌面包即可。首次启动会自动下载并安装本机组件（约 650 MB），装好后离线可用。

文件名里的 `x64` 是 Intel / AMD 的 64 位电脑（绝大多数台式机与笔记本）；ARM 电脑（树莓派 4 / 5、ARM 笔记本、ARM 云主机）把下面命令里的 `x64` 换成 `arm64`。拿不准就在终端里敲 `uname -m`：`x86_64` 选 x64，`aarch64` 选 arm64。

#### AppImage（任意发行版，免安装）

```bash
chmod +x Horosa-Desktop-linux-x64.AppImage
./Horosa-Desktop-linux-x64.AppImage
```

AppImage 不带依赖声明，系统里要有 WebKitGTK 4.1 与 GTK 3（桌面版发行版大多自带；没有时 Ubuntu / Debian：`sudo apt install libwebkit2gtk-4.1-0`，Fedora：`sudo dnf install webkit2gtk4.1`，Arch：`sudo pacman -S webkit2gtk-4.1`，openSUSE：`sudo zypper install libwebkit2gtk-4_1-0`）。它不需要 libfuse2；容器之类没有 FUSE 的环境里加参数 `--appimage-extract-and-run` 运行。

#### deb（Ubuntu / Debian / Linux Mint）

```bash
sudo apt install ./Horosa-Desktop-linux-x64.deb
```

依赖（`libwebkit2gtk-4.1-0`、`libgtk-3-0`）由 apt 自动补齐。卸载：`sudo apt remove horosa`。

#### rpm（Fedora / openSUSE）

```bash
sudo dnf install ./Horosa-Desktop-linux-x64.rpm                             # Fedora
sudo zypper install --allow-unsigned-rpm ./Horosa-Desktop-linux-x64.rpm     # openSUSE
```

依赖按库名声明（`libwebkit2gtk-4.1.so.0`、`libgtk-3.so.0`），两家的包管理器都会自动补齐。卸载：`sudo dnf remove horosa` / `sudo zypper remove horosa`。

装好后在应用菜单里找「星阙」（系统语言不是中文或日文时显示为 Horosa）。卸载不会删你的数据，见下节「数据位置」。

### 系统要求

| 项 | 要求 |
| --- | --- |
| CPU | x86_64 或 arm64（aarch64） |
| 系统 | glibc 2.35+：Ubuntu 22.04、Debian 12、Fedora 37、Linux Mint 21、openSUSE Tumbleweed、Arch / Manjaro 及更新 |
| 字体 | 一款简体中文字体（如 Noto CJK；界面切到英文时盘面上的干支、星名仍是汉字） |
| 图形 | WebKitGTK 4.1；X11 与 Wayland 均可 |
| 磁盘 | 约 2 GB（运行时 1.5 GB + 下载缓存） |
| 内存 | 建议 4 GB 以上 |

每次发版前，自动构建会把这三种安装包放进下面这些发行版的干净环境里真启动一次，等第一张盘画出来、再验退出时后台服务全部回收：

| 发行版 | deb | rpm | AppImage |
| --- | :-: | :-: | :-: |
| Ubuntu 22.04 | ✓ | | ✓ |
| Ubuntu 24.04 | ✓（x64 · arm64） | | ✓ |
| Debian 12 | ✓ | | ✓（arm64） |
| Debian 13 | ✓ | | |
| Fedora（最新版） | | ✓（x64 · arm64） | ✓ |
| openSUSE Tumbleweed | | ✓ | |
| Arch Linux | | | ✓ |

不在表里的发行版（Mint、Pop!_OS、Manjaro、EndeavourOS、Zorin、Kali……）只要满足上面的系统要求，用 AppImage 或它上游那一家的包即可。

---

## 五、Linux 版说明

### 与 macOS 版的差异

| | macOS 版 | Linux 版 |
| --- | --- | --- |
| 安装包 | 签名公证的 `.pkg`（离线全量） | AppImage / deb / rpm（桌面壳）+ 首启下载运行时 |
| 运行时位置 | `/Users/Shared/Horosa` 或用户目录 | `~/.local/share/com.horacedong.horosa/runtime/current` |
| 应用自更新 | 应用内下载并替换 | 提示有新版本，到 Releases 下载新包替换 |
| 运行时更新 | 按部件增量更新 | 换上新版桌面包后，首次启动核对本机已有的组件，只下载变了的部分 |
| 打开链接 / 文件 | `open` | `xdg-open`（跟随系统默认程序） |
| 系统通知 | 通知中心 | `notify-send`（libnotify） |
| API 密钥存放 | 系统钥匙串 | 系统密钥环（GNOME Keyring / KWallet）；没有密钥环服务时不加密，存在应用数据目录 |
| 快捷键 | ⌘ 系 | Ctrl 系：命令面板 Ctrl+K、新建 Ctrl+N、保存 Ctrl+S、快捷键一览 Ctrl+/；界面与帮助里的提示同步改成 Ctrl 写法 |
| 菜单栏 | 屏幕顶部的系统菜单 | 窗口内的菜单栏；退出 Ctrl+Q、关闭窗口 Ctrl+W、全屏 F11；标题跟随界面语言 |
| 关窗后待命 | — | 菜单「星阙 → 关闭窗口后在后台待命」，缺省关；打开后关窗只是藏起来，再启动时窗口立刻回来 |
| 界面里的系统说法 | Finder、这台 Mac、系统设置 | 文件管理器、这台电脑；权限、路径类提示按 Linux 的实际情况写（四种语言都是） |
| 典籍图版 / 影印缓存 | `~/Library/Application Support/Horosa`、`~/Library/Caches/Horosa` | `~/.local/share/HorosaData`、`~/.cache/Horosa`（早先版本写在 `~/Library` 下的会自动挪过来） |
| 汉字字体 | 苹方 / 宋体等系统字体 | 自动映射到本机已装的字体（Noto CJK → 思源 → 文泉驿等），简、繁、日各用当地字形 |
| 报告导出 PDF | 系统网页引擎排版 | WebKitGTK 排版，同样是矢量文字，可选中、可搜索 |
| 退出 / 注销 | 随应用退出回收后台服务 | 同左；注销、关机、`kill` 发来的 SIGTERM 也按正常退出回收 |

功能、排盘结果、导入导出格式与 macOS 版一致，两边的数据可以互相导入。

### 数据位置

| 内容 | 路径 |
| --- | --- |
| 应用数据（命盘、设置、日志） | `~/.local/share/com.horacedong.horosa/` |
| 本机组件（运行时） | `~/.local/share/com.horacedong.horosa/runtime/current/` |
| 日志 | `~/.local/share/com.horacedong.horosa/logs/` |
| 典籍图版包（可选数据） | `~/.local/share/HorosaData/dianji_figures/` |
| 影印本页面缓存 | `~/.cache/Horosa/dianji_scans/` |
| 自动备份 | 「文档」文件夹下的 `Horosa Backups/` |

设置了 `XDG_DATA_HOME` / `XDG_CACHE_HOME` 时以它们为准。完全删除星阙：卸载桌面包后删掉上面的目录。

### 已知限制

- 应用本体不自动替换，新版本需手动下载新包；换包后运行时会自动补装到对应版本。
- API 密钥加密保存，主密钥放在系统密钥环（GNOME Keyring / KWallet）；系统没有密钥环服务时不加密，只存在应用数据目录。
- 少数显卡驱动 + Wayland 组合下可能出现白屏或渲染异常，见[排障](#九常见问题与排障)。
- arm64 包由自动构建在 ARM 机器上打包并启动验证，尚无真机长期使用的反馈；遇到问题请[提 Issue]({{GH}}/issues)。
- 英文界面的文字宽度随系统字体而定，个别按钮会折成两行。

---

## 六、从源码构建

```bash
# 1. 系统依赖（Ubuntu / Debian）
sudo apt install libwebkit2gtk-4.1-dev libxdo-dev libayatana-appindicator3-dev \
  librsvg2-dev patchelf file curl rsync patch rpm build-essential

# 2. 需要 Node 18+ 与 Rust（rustup）；JDK 17 与 Maven 不用装，脚本会下载钉版本的
git clone {{GH}}.git && cd Horosa-Linux
bash packaging/build_linux.sh
```

产物都在 `dist/`：

| 文件 | 说明 |
| --- | --- |
| `Horosa-Desktop-linux-x64.AppImage` | 桌面壳（AppImage） |
| `Horosa-Desktop-linux-x64.deb` | 桌面壳（deb） |
| `Horosa-Desktop-linux-x64.rpm` | 桌面壳（rpm） |
| `horosa-runtime-linux-x64.tar.gz` + `.sha256` | 运行时包 |
| `SHA256SUMS-desktop.txt` | 桌面包校验和 |

在 arm64 机器上构建时文件名里是 `arm64`（校验和文件为 `SHA256SUMS-desktop-arm64.txt`）；只原生构建，不交叉编译。只改了桌面壳时用 `bash packaging/build_linux.sh --skip-runtime` 跳过运行时打包。正式发布的包都在 GitHub Actions 的 Ubuntu 22.04 上构建，保证 glibc 2.35 的系统也能运行；在更新的系统上自己打的运行时包只适合本机使用。

---

## 七、仓库结构与跟随 macOS 发版

```
app/                   macOS 版某个发版的完整源码 + 已施加的 Linux 适配（可直接构建）
linux-adaptations/
  files/               Linux 新增的文件（platform/、tauri.linux.conf.json、release_config.linux.json）
  wording.py           文案层：把界面里只对 Mac 成立的说法按规则改成 Linux 的（简 / 繁 / 英 / 日与对照表一起改）
  patches/             对已有文件的 Linux 改动（一个补丁管一个文件）
  apply.sh             施加 / 复核适配层（幂等；--check 只复核）
  sync_from_mac.sh     跟 macOS 新版本：整份替换 app/ → 施回适配层 → 写 UPSTREAM.json
  regen_patch.py       改完 app/ 里的文件后重生对应补丁
packaging/             构建与打包脚本，以及发行版冒烟测试 smoke_test.sh
UPSTREAM.json          当前 app/ 对应的 macOS tag 与 commit
```

- **跟 macOS 发版**：`bash linux-adaptations/sync_from_mac.sh v{{VER}}`。补丁施不上（上游改了同一处）会停下并指出是哪个补丁，处理办法见 [linux-adaptations/README.md](linux-adaptations/README.md)。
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
它在下载约 650 MB 的运行时包，进度条会显示百分比。断线会自动重连，已下载的一直保留；关掉星阙、重启电脑后再打开，也从原处接着下。系统或桌面设置里配的代理会自动使用。连续 3 分钟收不到数据时会停下来，给出三个选择：继续下载、用浏览器下载、选择已下好的文件。

**下载总是失败，或者这台电脑没有网络？**
用浏览器或另一台电脑从 [{{RT}} 的发布页]({{GH}}/releases/tag/v{{RT}}) 下载 `horosa-runtime-linux-x64.tar.gz`（ARM 电脑下载 `arm64` 那个，不用解压），放进这台电脑的「下载」文件夹再打开星阙，会自动找到并核对；放在别处就在下载失败的那一页点「选择已下好的文件」。仍有问题时可在菜单「诊断」里导出诊断包，里面有每次断线的原因。

**界面白屏、闪烁或渲染异常？**
多见于部分 NVIDIA 驱动 + Wayland。只有一块 NVIDIA 显卡（专有驱动）的机器，星阙启动时已经自动加上下面第一个开关；其余机器可以先试着这样启动，看是否改善：

```bash
WEBKIT_DISABLE_DMABUF_RENDERER=1 ./Horosa-Desktop-linux-x64.AppImage
```

仍不行再试 `WEBKIT_DISABLE_COMPOSITING_MODE=1`（关闭硬件合成，3D 天球等会变慢）。这两个开关只用来绕开驱动问题：在渲染正常的机器上（实测 Intel + NVIDIA 混合显卡、GNOME Wayland）它们不会更快，拖动改窗口大小反而更卡，所以不是所有机器的默认。自动开关不合适时用 `HOROSA_GPU_WORKAROUND=0` 关掉。欢迎把显卡、发行版、桌面环境和效果[反馈到 Issues]({{GH}}/issues)。

**怎么切换界面语言？**
右上角「设置」里切换显示语言：简体、繁體、English、日本語 四档，菜单栏和系统对话框跟着一起换。

**想让它打开得更快？**
在菜单「星阙」里勾上「关闭窗口后在后台待命」。之后关窗只是把窗口藏起来，再点图标立刻回到刚才那一页，不用重新启动。待命期间后台服务仍占内存；两小时没人叫、或装了新版，它会自己退出。要当场退出用 Ctrl+Q。

**盘面上的汉字都是方框？**
系统里没有中文字体（星阙会提醒一次）。装上 Noto CJK 后重新打开即可，命令见下一条。

**中文字形像日文、或者切换页签很慢？**
星阙会把界面里的苹方、宋体等字体自动对应到本机的中文字体，简体界面用大陆字形。如果系统里一款简体中文字体都没有，WebKit 只能逐字兜底，既慢又可能挑中日文字形。装上 Noto CJK 即可（Ubuntu / Debian：`sudo apt install fonts-noto-cjk`；Fedora：`sudo dnf install google-noto-sans-cjk-fonts google-noto-serif-cjk-fonts`；Arch：`sudo pacman -S noto-fonts-cjk`；openSUSE：`sudo zypper install google-noto-sans-sc-fonts`）。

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
- 上游 macOS 版：[Horosa-MacOS]({{MAC}})
- 应用源码：`app/Horosa-Web/` —— 前端 `astrostudyui`，后端 `astrostudysrv` 与 `astropy`，vendored 引擎 `vendor`
- 社区文档：[CONTRIBUTING.md](app/CONTRIBUTING.md) · [SECURITY.md](app/SECURITY.md) · [SUPPORT.md](app/SUPPORT.md) · [CODE_OF_CONDUCT.md](app/CODE_OF_CONDUCT.md)

---

## 作者的其他项目

- **[星阙 Horosa · macOS 版]({{MAC}})**：本仓的上游，签名公证的 Apple Silicon 桌面版
- **[星阙 Horosa · Windows 版]({{WIN}})**：同一套功能的 Windows 桌面版
- **[Horosa Skill](https://github.com/Horace-Maxwell/horosa-skill)**：星阙术数 Skill，让 AI 直接调用星阙的排盘引擎（支持 Linux）
- **[星阙 Horosa · Apple Watch 版](https://apps.apple.com/app/id6812405168)**：黄历、八字、六壬、奇门、六爻，全部在手表上离线计算，不需要 iPhone；App Store 免费下载（中国大陆区暂未上架）
- **[星阙 3D · Meta Quest 版](https://github.com/Horace-Maxwell/Horosa-3D)**：把天文馆、3D 星盘与主限法天球带进 Meta Quest 头显，全部在头显本机计算、断网可用；已上架 Meta Horizon Store
- **[星阙 Horosa 手机版 · Mac 适配](https://github.com/Horace-Maxwell/Horosa-PhoneAPP-Mac)**：参考荀爽所发的星阙手机 App 做的 Mac 适配，请不要忘记爽哥和所有开发团队人员的贡献
- **[FactPack](https://github.com/Horace-Maxwell/factpack)**：个人每日新闻简报助手
- **[UI-Studio](https://github.com/Horace-Maxwell/UI-Studio)**：从调研到交付的完整界面设计流程

---

{{STAR}}
