<div align="center">

**简体中文** · [繁體中文](README_ZH_HANT.md) · [English](README_EN.md) · [日本語](README_JA.md)

# 星阙 Horosa · Linux 版

### 地表最强全能玄学术数 Linux 工作站

中西术数一站式桌面工作站：占星、八字、紫微、奇门、六壬等 26 门技法，离线排盘、推运与 AI 解读<br />
*An all-in-one desktop workstation for Chinese and Western divination arts — now on Linux*

[![License](https://img.shields.io/github/license/Horace-Maxwell/Horosa-Linux?style=for-the-badge&color=9a7536)](LICENSE)
[![Release](https://img.shields.io/github/v/release/Horace-Maxwell/Horosa-Linux?style=for-the-badge&label=release&color=15130f)](https://github.com/Horace-Maxwell/Horosa-Linux/releases/latest)
[![Platform](https://img.shields.io/badge/Linux-x86__64%20%C2%B7%20arm64%20%C2%B7%20glibc%202.35%2B-15130f?style=for-the-badge&logo=linux&logoColor=white)](https://github.com/Horace-Maxwell/Horosa-Linux/releases/latest)
[![Build](https://img.shields.io/github/actions/workflow/status/Horace-Maxwell/Horosa-Linux/build-linux.yml?branch=main&style=for-the-badge&label=build)](https://github.com/Horace-Maxwell/Horosa-Linux/actions/workflows/build-linux.yml)

[![AppImage · deb · rpm](https://img.shields.io/badge/package-AppImage%20%C2%B7%20deb%20%C2%B7%20rpm-1f6feb?style=flat-square)](https://github.com/Horace-Maxwell/Horosa-Linux/releases/latest)
[![Upstream](https://img.shields.io/badge/upstream-macOS%20v3.18.0-8a8270?style=flat-square)](UPSTREAM.json)
[![MCP](https://img.shields.io/badge/AI-MCP%20%C2%B7%20CLI%20%C2%B7%20REST-8a8270?style=flat-square)](#mcp)
[![Stars](https://img.shields.io/github/stars/Horace-Maxwell/Horosa-Linux?style=flat-square)](https://github.com/Horace-Maxwell/Horosa-Linux/stargazers)

**[⬇️ 下载](#四下载与安装)** · **[🖼 截图](#截图)** · **[📚 全功能清单](#三全功能清单)** · [🐧 Linux 与 macOS 的差异](#五linux-版说明) · [🤖 交给 AI](#mcp) · [📜 所有版本](https://github.com/Horace-Maxwell/Horosa-Linux/releases)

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

**本仓是星阙的 Linux 发行版。** 功能与 [macOS 版](https://github.com/Horace-Maxwell/Horosa-MacOS) 同一套源码、同一版本号，本仓在其上加一层 Linux 适配（系统路径、端口探测、通知、文件管理器、菜单栏与快捷键、界面里的系统说法、运行时布局等），并负责打出 AppImage / deb / rpm 与 Linux 运行时包。

- **当前版本**：3.18.0（运行时 `3.18.0-runtime2`），跟随 macOS 版发版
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

### 截图

<p align="center"><img src="app/docs/assets/tour.gif" alt="星阙 Horosa 六个工作区巡览：占星、八字、紫微、奇门、六壬、三式合一（虚构盘例）" width="900" /></p>

<table>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/hans/astrology-dark.webp"><img src="app/docs/assets/screenshots/hans/astrology-light.webp" alt="占星（西方本命盘）" /></picture><br/><sub><b>占星（西方本命盘）</b>——左栏时间地点与流派预设，中栏星盘，右栏信息 / 相位 / 行星 / 古典 / 可能性 / 格局页签；格局速览列出命主星、三围、互容与接纳。</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/hans/bazi-dark.webp"><img src="app/docs/assets/screenshots/hans/bazi-light.webp" alt="八字" /></picture><br/><sub><b>八字</b>——简 / 细 / 古法三盘，十神、藏干与神煞，五行力量、格局用神；大运、流年、流月、流日逐层联动。</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/hans/ziwei-dark.webp"><img src="app/docs/assets/screenshots/hans/ziwei-light.webp" alt="紫微斗数" /></picture><br/><sub><b>紫微斗数</b>——十二宫命盘与四化飞线；右栏基本信息、四柱与行运大限，另有运限、格局、资料参考页签。</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/hans/vedic-dark.webp"><img src="app/docs/assets/screenshots/hans/vedic-light.webp" alt="印度占星（吠陀）" /></picture><br/><sub><b>印度占星（吠陀）</b>——南印 / 北印 / 东印盘式，D1–D60 分盘，Vimshottari 等大运逐层展开，分盘、大运、八分、KP 等页签。</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/hans/directions-dark.webp"><img src="app/docs/assets/screenshots/hans/directions-light.webp" alt="星运 · 主限法" /></picture><br/><sub><b>星运 · 主限法</b>——方法、弧法、宫制、时间键、顺逆一排设定，逐条列出推运的年龄与日期；右侧一列直达其余三十多种推运法。</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/hans/planetarium-dark.webp"><img src="app/docs/assets/screenshots/hans/planetarium-light.webp" alt="天文馆" /></picture><br/><sub><b>天文馆</b>——地表观测 / 天球外观双模，实时星空、黄赤交角与恒星时；点选天体读坐标与出没、中天时刻。</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/hans/sanshi-dark.webp"><img src="app/docs/assets/screenshots/hans/sanshi-light.webp" alt="三式合一" /></picture><br/><sub><b>三式合一</b>——太乙、六壬、遁甲同屏：四课三传嵌在九宫盘中宫，概览 / 太乙 / 六壬 / 遁甲 / 紫微四化页签。</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/hans/qimen-dark.webp"><img src="app/docs/assets/screenshots/hans/qimen-light.webp" alt="奇门遁甲" /></picture><br/><sub><b>奇门遁甲</b>——时家转盘置闰，九宫星 / 门 / 神 / 干，击刑、入墓、门迫、空亡、驿马标在盘上；概览 / 神煞 / 八宫 / 化解 / 用神页签。</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/hans/liuren-dark.webp"><img src="app/docs/assets/screenshots/hans/liuren-light.webp" alt="大六壬" /></picture><br/><sub><b>大六壬</b>——天地盘、四课三传与十二天将；右栏格局、毕法、参考、占断等页签。</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/hans/liuyao-dark.webp"><img src="app/docs/assets/screenshots/hans/liuyao-light.webp" alt="六爻纳甲" /></picture><br/><sub><b>六爻纳甲</b>——时间、数字、铜钱、手动起卦，本卦 / 之卦 / 伏神，世应、六亲、六兽逐爻排列；装卦、断诀、占类、卦辞页签。</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/hans/classics-dark.webp"><img src="app/docs/assets/screenshots/hans/classics-light.webp" alt="典籍" /></picture><br/><sub><b>典籍</b>——186 种术数古籍的离线书库，按门类浏览，每部标朝代、作者、完整度与底本；可按书名或正文全库检索。</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/hans/almanac-dark.webp"><img src="app/docs/assets/screenshots/hans/almanac-light.webp" alt="黄历" /></picture><br/><sub><b>黄历</b>——月历网格标农历、节气与日干支，另有老黄历、通书择日、日子馆页签。</sub></td>
</tr>
</table>

<div align="center">
<picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/hans/navigation-dark.webp"><img src="app/docs/assets/screenshots/hans/navigation-light.webp" alt="导航弹层" width="900" /></picture>
<p><em>导航弹层——命盘与推运、易与三式、工具工作台三组归类，支持搜索与最近使用。</em></p>
</div>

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

## 三、全功能清单

导航把所有模块归为三组：**命**（命盘与推运）、**卜**（易与三式）、**工具**。模块名与应用内页签一一对应。

### 命 · 命盘与推运

这一层的强项是连贯：读本命、沿时间推开、再带进第二个人，全程不离开同一个工作面。

#### 占星（西方本命盘）
- 回归 / 恒星黄道本命盘；左栏起盘参数、中栏 D3 圆盘、右栏多页签信息。
- **流派一键预设**（含自定）：Brennan / Valens / Ptolemy / Dykes / Houlding / Zoller —— 每档联动黄道·宫制·界系·三分；默认 Brennan 档 = 零回归基线。
- **黄道系统**：回归 + 多种恒星 ayanāṃśa（印度主流族 / 真星定标 / 西占恒星 / 银道银心 / 历史巴比伦 + 历元）。
- **宫位制**：整宫 Whole Sign、Alcabitius、Koch、Porphyry、Equal、Meridian、Sunshine、Pullen SD/SR、APC、福点整宫 等多种。
- **界系（Bounds）**：Egyptian（默认）/ Ptolemaic / Lilly。**三分（Triplicity）**：Dorothean（默认）/ Ptolemaic / Ptolemaic Water Variant。
- **古典参数**（右栏「古典」页签）：日夜生盘（sect）、出界（out-of-bounds）、喜乐宫（joy）、宗派、野逸、月站、Thema Mundi、衍生宫、显赫度（eminence）、klimata。
- **右栏页签**：信息 / 相位 / 行星（+希腊点 Lots）/ 古典 / 可能性 / 格局 / 埃及。
- **3D 盘**（Three.js，与 2D 同数据源）、**星体地图 / 占星地理定位 ACG**（含地图选点）。
- **AI / 储存**：底部快捷坞导航各推运法；多类快照；存为命盘、批注。

#### 星运（推运总台）
- **主限法（Primary Directions）**：
  - **方位法（弧算法）**：Ptolemy（半弧比例，默认）/ Alcabitius / Meridian / Porphyry / Equal（黄道）/ Equal（时圈）/ Placidus / Regiomontanus / Campanus / Topocentric / Morinus / Horizontal / Koch / Along-Ecliptic / Edmund Jones 等，均按几何定义实现；两种写法结果确有不同的方法分「（改进）」（严格球面几何，默认）与「（经典）」（传统程序的写法）两项。
  - **方向类型**：In Zodiaco（黄道，默认）/ In Mundo（世俗，各方位法按自身世俗位置定义，含世俗子午 / 地平平行与急动平行）/ Field Plane（场平面）。
  - **取点与方向设置**：相位侧、忽略应星 / 迫星黄纬、传统逆向、月亮视差、真位置、相位点黄纬（五档）、日期年长、恒星迫星；当前组合下不起作用的设置置灰并说明原因。
  - **向运方向**：顺向 Direct / 逆向 Converse / 顺逆合展；**迫星**：映点迫星（antiscia）/ 界限迫星（terms）。
  - **时间换算（time keys，38 档）**：Ptolemy（默认）、Naibod、Cardano、Umar、Wöllner、Plantiko、真太阳弧、Simmonite、Kepler、Brahe、上升弧 / 垂直弧计时等，逐档按定义实现，另有 7 档「（经典）」传统写法。
- **其它推运法**（各独立子页 / 页签）：太阳弧、法达（Firdaria）、小限（Profections）、太阳返照、太阴返照、十年法、十年分段、黄道星释（Zodiacal Releasing）、行星年龄、印占推运、Jaynes 二次推运、行星弧、波斯向运、129 年体系、Balbillus、三分主星、关键点、月相推运、其它回归、产前朔望、二次推运总台、返照时间线、分布、年龄推进点、星历、演进推运（Néroman，对数时标）、推运图（Bezza，真太阳弧下的世俗推进与接触）、周日小限（Jay，赤经中天每年 +30°）、双黄道（Michon，回归 / 恒星黄道叠合与五族）。

#### 八字（四柱）
- 四柱排盘走前端本地引擎；十神、五行力量旺衰、天干地支双层解读。
- **断命流派选择器**：传统综合（默认）/ 扶抑 / 格局 / 调候 / 病药 / 盲派 / 纳音古法。
- **解读层**：命宫数法、五行旺衰、格局（正格 / 变格 / 杂格）、用神三派（扶抑 / 格局 / 调候 + 病药 / 通关）、月律分野、神煞补全、虚岁 / 周岁、盲派结构、纳音古法盘。
- **推运**：大运 / 流年 / 流月 / 流日 / 流时 / 小运（多运限笛卡尔组合）；神煞面板随所选运限刷新。
- **口径选项**：命宫起法（含星命式「逢酉安身」）、节气（不调整 / 按纬度调整）、交节比较（按换算后的出生时刻 / 按出生的绝对时刻）、禄刃定格、卦释配卦。

#### 紫微（紫微斗数）
- 十二宫本命盘（默认字节零回归；任一传本开关走前端本地引擎双路）。
- **四化流派**：通行·飞星（默认基表）/ 全书系 / 中州派 / 北派·通用飞星 / 飞星派 / 透派。
- **分歧点开关**：大限跨度、天马基准、星集、三盘、天伤天使（固定 / 阴阳互换）、闰月、晚子时、定年界线、火铃（三合 / 南派）、空劫命名。
- 天地人三盘、格局本地化（含断语 / 来源 / 破条件）、长生标签层。
- 切到地盘 / 人盘时，命主可固定取天盘命主（默认）或随观察盘命宫重取。
- **推运（运限）**：大限 / 流年（含小限）/ 流月 / 流日 / 流时；四化滑窗最多 3 层（自化仅无运限时）。

#### 七政（七政四余 / 果老星宗）
- 28 宿度系 + 七政（日月水金火木土）+ 四余（罗睺 / 计都 / 紫炁 / 月孛）。
- **双引擎**：Horosa 自研 / Kinastro（Qizheng）。**宿度制**：正恒星 / 古法立成 / 赤道回归。
- 庙旺陷落、化曜、虚实强弱、罗计真平交点 / 月孛真平远地点、七政擢升度数、报时星按真太阳时 / 平太阳时 / 钟表时。
- **大限**：洞微大限（共转法）/ 羽毛大限（古法渐进）。出生神煞 / 流年神煞。三盘面（环形大限盘 / 精选盘 / Qizheng 图）。

#### 印占（印度吠陀占星）
- 北 / 南 / 东印盘式 + 顺逆时针镜像；多种宫制 + 与西占同族 ayanāṃśa。
- **分盘 Vargas**：D1 Rashi … D60（主流分盘 + 分盘集网格）。
- **大运 Dasha**：Vimshottari（默认 120 年）+ Yogini（36）/ Ashtottari（108）/ KP（180）；主期 / Antardasha / 三级子期；Naisargika 自然大运。
- Yoga 自动识别、27 Nakshatra、Shadbala、Ashtakavarga、Vimsopaka、KP（真 Placidus 体系 + 订正）、Tajika / Argala / Gochara、Muhurta / Choghadia 择时、八分点、六座运、多流派器。

#### 辅盘
- **量化盘 / 汉堡学派**：四派 = classic / pure / uranian 美国对称 / cosmo 宇宙生物学；90°（或 45°）拨盘（盘基共 22 档）、中点树、中点相位、中点赤经 / 赤纬坐标、公式求解与聚焦因子、六宫框、图形星历、超海王星虚星（TNP）、次限推运层、校时、宇宙图。
- **希腊星术**：十三分盘（13 次谐波，界限 / 阿拉伯点）。
- **十二分盘、占星地图 / 重置盘、谐波盘（N 次）、龙盘（Draconic）、卜卦盘（五流派）、择日盘、世俗盘**。

#### 合盘
- 关系盘：比较盘（双向相位 / 中点 / 映点）/ 组合盘（中点生成第三盘）/ 影响盘（Synastry，内外双层）/ 时空中点盘 / 马克斯盘 + 关系量化评分。

#### 数算
- 邵子神数 / 铁板神数（扣入法 + 大运）/ 鬼谷分定经（两头钳）/ 北极神数 / 南极神数 / 蠢子数 / 邵子参评数（金锁银匙）/ 河洛理数（先后天八卦 + 爻辞）。

#### 其他（命）
- 演禽 / 万化仙禽（三宫 / 星禽 / 吞啖）；策天飞星（18 星飞布，两派：书法 / 原法）。

### 卜 · 易与三式

易与三式不止是几个独立页签，三式合一已做成一个真正能工作的整合面。

#### 三式（合一）
- 奇门 + 太乙 + 六壬整合呈现于一面，与三式各独立页**同输入同结果 + 同富显示**。
- 快捷页签：概览 / 太乙 / 六壬 / 遁甲（右栏富显示对齐独立页）；全选项流派对齐独立页（奇门各家本地局法、月家定局法、太乙 timeBasis）。

#### 遁甲（奇门遁甲）
- 起局法（置闰 / 拆补 / 茅山 / 无闰 / 阴盘报数）；盘式（转盘 / 飞盘 / 混合）；时家 / 日家 / 月家 / 年家；空亡驿马（日 / 时）；直使。
- 用神取用（基本类 + 查用类 + 生克类）；八宫面板。

#### 六壬（大六壬）
- 四课三传 + 64 课经（课体）。
- 贵人五法、月将三派、分昼夜三派、涉害取舍（含边界口径）、大格、小局、毕法（64 课匹配库）、七政四余子页。
- **AI / 储存**：流派挂载快照（含导出补登）。

#### 六爻（六爻纳甲）
- 全层引擎；**流派预设 + 自定**：通用 / 增删卜易·野鹤 / 卜筮正宗 / 易隐 / 邵伟华新派 / 盲派 / custom。
- 起卦法：摇卦 / 蓍草 / 时间（梅花）/ 报数 / 装卦；断卦设置（占类 / 月破 / 土长生 / 变爻范围 / 卦身 / 飞伏 / 变卦装法 / 神煞 / 六神 / 年界线）；本 / 互 / 之 / 错 / 综卦。

#### 太乙（太乙神数）
- 计神积年（多种古法常数）；盘式（時 / 年 / 月 / 日 / 分計 + 命法式样）；主客算几何（默认 / 加一宫 / 不加一宫）；格局胜负；分野；诸神之算（多类数理）。
- **流派覆盖层**（多轴开关，纯前端派生覆盖）；命法特化；大小限运。盘面落宫高亮 + 格局连线 + 点击面板。

#### 分至（节气盘）
- 24 节气盘 + 回归 / 恒星黄道行星位置 + 节气时刻。

#### 风水
- **两类八派**：户型图阳宅（纳气盘法 / 八卦阳宅法）；理气起盘罗盘（八宅·大游年 / 玄空飞星 / 三合·十二长生水法 / 金锁玉关 / 乾坤国宝 / 紫白飞星）。
- 玄空进阶（替卦兼向 / 城门 / 七星打劫 / 流月）；元运 / 坐向 / 流年流月 / 水口 / 坐卦 / 命。

#### 其他（卜）
- **宿占**（28 / 27 宿月宿 + 宿主 + 纳音）、**统摄法**（四象映八卦）、**皇极经世 / 皇极轨策**（四起卦法 + 时空盘）、**五兆**（五起盘法 + 五分法）、**太玄**（太玄经 81 首揲筮 + 读卦深度）、**荆诀**、**神易数**。
- **飞宫**（飞宫排盘）、**小成图**（大衍筮法，两分 / 三分变体）、**小六壬**（掌诀六神）。
- **金口诀**（多流派）：贵人体系 / 月将换将 / 盘式；五动三动 / 格局 / 四位生克 / 用神 / 神煞 / 应期 / 地分 / 空亡 / 纳音。
- **地占（天文地占）**：16 图盾牌（四母四女四甥 + 判官 + 调和者 + 两见证）/ 宫位图形入宫 / 占星定局 / 完美相位同伴。**多流派**（古典定局 / 行星共鸣 / 现代综合 / 阿拉伯沙占 / 印度骰占 / Sikidy / Hakata）；范围 L0–L4 / 黄道（古典 / 行星）/ 起卦（随机 / 时间 seed 可复现 / 手工 seed）；断语逐图含义。
- **塔罗**：**多牌组**（核心四套 + BOTA / Wirth / Egyptian / Etteilla / Lenormand 36 / Grand Tableau / Kipper 36 / Sibilla 52 / 扑克 52 / Visconti / Minchiate 97）；**多牌阵**；定局法（是否 / 精华 / 生命牌 / 年牌 / 计数链 / 合成叙事）；变体 A/B/C / 尊位 / 同 seed 跨流派一致。

### 工具 · 工作台

#### AI 分析
- **多 LLM 接入**：OpenAI / DeepSeek / Anthropic / Gemini / OpenRouter / Ollama（本地）/ Moonshot(Kimi) / 智谱 / 硅基流动 / Groq / xAI / 自定义 OpenAI 兼容端点。
- **思考 / 推理档**（off / low / medium / high / xhigh / max）；按协议族映射（Anthropic thinking budget / OpenAI reasoning_effort / Gemini thinkingConfig）；视觉模型自动识别。
- 流式对话（SSE，可停止）+ 历史记录 + 资料库（RAG：分块 / 向量嵌入 / 检索 / 关键词 + 向量重排）。
- **技法挂载**：命盘类与事盘类各式法 + 起课时间可铸式法；一键挂载全部式法。
- **结构化导出**：按技法 / 页签过滤段；md / html / json / csv / pdf / docx。

#### 天文馆
- Three.js 实时三维天象。**纯天文**：只借宫位，无岁差。
- 日月行星 + 南北交点 + 行星轨迹；中国星官（28 宿四象 / 三垣 / 北斗 / 星官 / 银河，恒真实距星）；西方 88 星座 + IAU 边界 + 星名；四套坐标网格（地平 / 赤道 / 黄道 / 宿度）；刻度叠加；极点与岁差圈 / 日行迹；星等过滤（1.0~6.5，默认 4.0）；点击读坐标 / 角距测量 / 升落中天时刻（大气折射 Bennett）。

#### 黄历
- 农历日期 / 24 节气 / 择日 / 宜忌。

#### 数据库
- 内置高可信名人星盘目录（数万条 A/AA 级名人出生数据），全程离线、秒级检索：关键词 / 星座 / 性别 / 出生年 / 评级 / 分类多维筛选与排序。
- 详情含黄道星盘轮（逆时针、经度递增）、生平事件与分类标签；**一键加入命盘管理**——任选名人导入本地命盘库，在占星 / 八字 / 紫微等任意技法页直接排盘。

#### 玄学史（中国玄学史）
- 以二十四史、太平广记等公有古籍为底，汇编历代玄学人物 · 故事 · 术数源流与天象记录（数千条玄学事件 + 上万条星象记录）。
- 离线中国历史地图 + 人物关系力导图 + 编年时间轴，按朝代 / 技法 / 人物检索；选中历史时刻可一键带入排盘，古籍原文支持反查对照。

#### 典籍
- 离线古籍书库：186 部术数典籍、约 1,700 卷、660 万字，每部写明作者与时代、完整程度、底本与数字文本来源。书架与书目两种看法，读过的书排在「接着读」。
- 阅读器：卷 → 篇两级目录、双行小注与歌诀照原书排，页码点一下即对照影印底本；人名、书名、术语自动标出；划线、批注与笔记，全库与书内检索。
- 原文可一键加入 AI 分析的参考，引用时附段号与出处（简短 / GB/T 7714 / 学术脚注）；读到的断语可直接送去「验证」。

#### 验证
- 把一句断语（来自典籍或你自己）写成命题：盘面条件 × 生平结果，拿内置名人库实测。先试 60 人看判据准不准，再跑全量。
- 结论用白话写明，附风险比与 95% 区间、精确检验的 p 值与门槛、按资料等级 / 性别 / 出生年代分组的森林图，以及从起盘到裁决一步一行、可照着复算的证据链。
- 第一次完整运行前锁定命题（先定判据、再看结果），之后的改动另存新版并留档；可撤销，删除进回收站。

#### 辅助（参考）
- 八卦类象 / 十二串宫 / 八字规则速查；真太阳时计算器。

### 跨技法能力

- **本地储存**：命盘与事盘本地保存（标签、快照、后端原始结构化数据），JSON 导入导出，重开恢复现场。
- **命盘批注**（memo）、起盘配置抽屉（相位选择 / 容许度 / 显示星体 / 星盘组件 / 星盘分布）、小工具抽屉。
- **命令面板与快捷键**：Ctrl+K 打开命令面板，每个页面、子页和主要功能都能搜到、回车就去；Ctrl+/ 看快捷键一览。窗口菜单与命令面板用同一张命令表。
- **AI 照你的话操作当前页**（在 AI 分析里开着行动能力时）：翻页、换选项、起一课；会换掉当前内容的按你定的审批档先问。删除、恢复、密钥、授权、导入导出、装更新只有你本人能点。
- **看得清、点得准**：只显图标的按钮都有名字，盘面与画布有文字说明，天文馆有「天体清单」；页面可以只用键盘操作。

---

## 四、下载与安装

### 一行命令安装（推荐）

```bash
curl -fsSL https://raw.githubusercontent.com/Horace-Maxwell/Horosa-Linux/main/install.sh | sh
```

脚本会认出这台电脑的处理器架构与发行版，从 [Releases](https://github.com/Horace-Maxwell/Horosa-Linux/releases/latest) 下载对应的包（Debian / Ubuntu 系用 deb，Fedora / openSUSE 用 rpm，其余发行版用 AppImage），核对 SHA-256 后安装。

**开头先选语言。** 脚本第一步会问用哪种语言（English / 简体中文 / 繁體中文 / 日本語，默认项是系统语言，直接回车即可）。选定之后，安装过程的全部提示都用这种语言，星阙第一次打开时——下载本机组件的那一页和主界面——也是这种语言。

```text
Language · 语言 · 語言 · 言語
  1) English
  2) 简体中文
  3) 繁體中文
  4) 日本語
Enter 1-4 · 输入 1-4 · 輸入 1-4 · 1-4 を入力 [2]:
```

| 想要 | 命令 |
| --- | --- |
| 只装给当前用户，不要管理员密码（AppImage） | `curl -fsSL https://raw.githubusercontent.com/Horace-Maxwell/Horosa-Linux/main/install.sh \| sh -s -- --user` |
| 先看它会做什么，不改动任何东西 | `… \| sh -s -- --dry-run` |
| 装指定版本 | `… \| sh -s -- --version 3.18.0` |
| 直接指定语言，不提问 | `… \| sh -s -- --lang zh-CN`（或 `zh-TW`、`en`、`ja`） |
| 什么都不问，跟随系统语言（脚本、CI 里用） | `… \| sh -s -- -y` |
| 卸载（命盘和设置保留） | `… \| sh -s -- --uninstall` |
| 全部选项 | `… \| sh -s -- --help` |

不想把网上的脚本直接交给 sh：先 `curl -fsSLO https://raw.githubusercontent.com/Horace-Maxwell/Horosa-Linux/main/install.sh` 下载下来看一遍，再 `sh install.sh`。也可以照下面的办法手动下载安装。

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

到 **[Releases](https://github.com/Horace-Maxwell/Horosa-Linux/releases/latest)** 下载其中一种桌面包即可。首次启动会自动下载并安装本机组件（约 650 MB），装好后离线可用。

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
- arm64 包由自动构建在 ARM 机器上打包并启动验证，尚无真机长期使用的反馈；遇到问题请[提 Issue](https://github.com/Horace-Maxwell/Horosa-Linux/issues)。
- 英文界面的文字宽度随系统字体而定，个别按钮会折成两行。

---

## 六、从源码构建

```bash
# 1. 系统依赖（Ubuntu / Debian）
sudo apt install libwebkit2gtk-4.1-dev libxdo-dev libayatana-appindicator3-dev \
  librsvg2-dev patchelf file curl rsync patch rpm build-essential

# 2. 需要 Node 18+ 与 Rust（rustup）；JDK 17 与 Maven 不用装，脚本会下载钉版本的
git clone https://github.com/Horace-Maxwell/Horosa-Linux.git && cd Horosa-Linux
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

- **跟 macOS 发版**：`bash linux-adaptations/sync_from_mac.sh v3.18.0`。补丁施不上（上游改了同一处）会停下并指出是哪个补丁，处理办法见 [linux-adaptations/README.md](linux-adaptations/README.md)。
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
用浏览器或另一台电脑从 [3.18.0-runtime2 的发布页](https://github.com/Horace-Maxwell/Horosa-Linux/releases/tag/v3.18.0-runtime2) 下载 `horosa-runtime-linux-x64.tar.gz`（ARM 电脑下载 `arm64` 那个，不用解压），放进这台电脑的「下载」文件夹再打开星阙，会自动找到并核对；放在别处就在下载失败的那一页点「选择已下好的文件」。仍有问题时可在菜单「诊断」里导出诊断包，里面有每次断线的原因。

**界面白屏、闪烁或渲染异常？**
多见于部分 NVIDIA 驱动 + Wayland。只有一块 NVIDIA 显卡（专有驱动）的机器，星阙启动时已经自动加上下面第一个开关；其余机器可以先试着这样启动，看是否改善：

```bash
WEBKIT_DISABLE_DMABUF_RENDERER=1 ./Horosa-Desktop-linux-x64.AppImage
```

仍不行再试 `WEBKIT_DISABLE_COMPOSITING_MODE=1`（关闭硬件合成，3D 天球等会变慢）。这两个开关只用来绕开驱动问题：在渲染正常的机器上（实测 Intel + NVIDIA 混合显卡、GNOME Wayland）它们不会更快，拖动改窗口大小反而更卡，所以不是所有机器的默认。自动开关不合适时用 `HOROSA_GPU_WORKAROUND=0` 关掉。欢迎把显卡、发行版、桌面环境和效果[反馈到 Issues](https://github.com/Horace-Maxwell/Horosa-Linux/issues)。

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
- 上游 macOS 版：[Horosa-MacOS](https://github.com/Horace-Maxwell/Horosa-MacOS)
- 应用源码：`app/Horosa-Web/` —— 前端 `astrostudyui`，后端 `astrostudysrv` 与 `astropy`，vendored 引擎 `vendor`
- 社区文档：[CONTRIBUTING.md](app/CONTRIBUTING.md) · [SECURITY.md](app/SECURITY.md) · [SUPPORT.md](app/SUPPORT.md) · [CODE_OF_CONDUCT.md](app/CODE_OF_CONDUCT.md)

---

## 作者的其他项目

- **[星阙 Horosa · macOS 版](https://github.com/Horace-Maxwell/Horosa-MacOS)**：本仓的上游，签名公证的 Apple Silicon 桌面版
- **[星阙 Horosa · Windows 版](https://github.com/Horace-Maxwell/Horosa-Windows)**：同一套功能的 Windows 桌面版
- **[Horosa Skill](https://github.com/Horace-Maxwell/horosa-skill)**：星阙术数 Skill，让 AI 直接调用星阙的排盘引擎（支持 Linux）
- **[星阙 Horosa · Apple Watch 版](https://apps.apple.com/app/id6812405168)**：黄历、八字、六壬、奇门、六爻，全部在手表上离线计算，不需要 iPhone；App Store 免费下载（中国大陆区暂未上架）
- **[星阙 3D · Meta Quest 版](https://github.com/Horace-Maxwell/Horosa-3D)**：把天文馆、3D 星盘与主限法天球带进 Meta Quest 头显，全部在头显本机计算、断网可用；已上架 Meta Horizon Store
- **[星阙 Horosa 手机版 · Mac 适配](https://github.com/Horace-Maxwell/Horosa-PhoneAPP-Mac)**：参考荀爽所发的星阙手机 App 做的 Mac 适配，请不要忘记爽哥和所有开发团队人员的贡献
- **[FactPack](https://github.com/Horace-Maxwell/factpack)**：个人每日新闻简报助手
- **[UI-Studio](https://github.com/Horace-Maxwell/UI-Studio)**：从调研到交付的完整界面设计流程

---

## Star History

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=horace-maxwell/horosa-linux&type=Date&theme=dark" />
  <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=horace-maxwell/horosa-linux&type=Date" width="100%" />
</picture>

<sub>[star-history.com](https://star-history.com/#Horace-Maxwell/Horosa-Linux&Date)</sub>
