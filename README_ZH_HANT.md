<div align="center">

[简体中文](README.md) · **繁體中文** · [English](README_EN.md) · [日本語](README_JA.md)

# 星闕 Horosa · Linux 版

### 地表最強全能玄學術數 Linux 工作站

中西術數一站式桌面工作站：占星、八字、紫微、奇門、六壬等 26 門技法，離線排盤、推運與 AI 解讀<br />
*An all-in-one desktop workstation for Chinese and Western divination arts — now on Linux*

[![License](https://img.shields.io/github/license/Horace-Maxwell/Horosa-Linux?style=for-the-badge&color=9a7536)](LICENSE)
[![Release](https://img.shields.io/github/v/release/Horace-Maxwell/Horosa-Linux?style=for-the-badge&label=release&color=15130f)](https://github.com/Horace-Maxwell/Horosa-Linux/releases/latest)
[![Platform](https://img.shields.io/badge/Linux-x86__64%20%C2%B7%20arm64%20%C2%B7%20glibc%202.35%2B-15130f?style=for-the-badge&logo=linux&logoColor=white)](https://github.com/Horace-Maxwell/Horosa-Linux/releases/latest)
[![Build](https://img.shields.io/github/actions/workflow/status/Horace-Maxwell/Horosa-Linux/build-linux.yml?branch=main&style=for-the-badge&label=build)](https://github.com/Horace-Maxwell/Horosa-Linux/actions/workflows/build-linux.yml)

[![AppImage · deb · rpm](https://img.shields.io/badge/package-AppImage%20%C2%B7%20deb%20%C2%B7%20rpm-1f6feb?style=flat-square)](https://github.com/Horace-Maxwell/Horosa-Linux/releases/latest)
[![Upstream](https://img.shields.io/badge/upstream-macOS%20v3.18.0-8a8270?style=flat-square)](UPSTREAM.json)
[![MCP](https://img.shields.io/badge/AI-MCP%20%C2%B7%20CLI%20%C2%B7%20REST-8a8270?style=flat-square)](#mcp)
[![Stars](https://img.shields.io/github/stars/Horace-Maxwell/Horosa-Linux?style=flat-square)](https://github.com/Horace-Maxwell/Horosa-Linux/stargazers)

**[⬇️ 下載](#四下載與安裝)** · **[🖼 截圖](#截圖)** · **[📚 全功能清單](#三全功能清單)** · [🐧 Linux 與 macOS 的差異](#五linux-版說明) · [🤖 交給 AI](#mcp) · [📜 所有版本](https://github.com/Horace-Maxwell/Horosa-Linux/releases)

</div>

---

## 目錄

1. [星闕是什麼](#一星闕是什麼)
2. [技術棧](#二技術棧)
3. [全功能清單（命 / 卜 / 工具）](#三全功能清單)
4. [下載與安裝](#四下載與安裝)
5. [Linux 版說明（差異 · 資料位置 · 已知限制）](#五linux-版說明)
6. [從原始碼建置](#六從原始碼建置)
7. [儲存庫結構與跟隨 macOS 發版](#七儲存庫結構與跟隨-macos-發版)
8. [無頭模式 · MCP · REST](#mcp)
9. [常見問題與排障](#九常見問題與排障)
10. [許可與第三方](#十許可與第三方)
11. [致謝](#十一致謝)
12. [文件與入口](#十二文件與入口)

---

## 一、星闕是什麼

星闕 Horosa 是一套桌面端玄學工作站，把幾乎所有玄學術數放進同一個應用裡。從西方占星（本命、推運鏈、合盤）到中國術數（八字、紫微、奇門、六壬、太乙、六爻、風水、七政四餘），再到印度吠陀、希臘化、漢堡量化、塔羅、地占等，外加內建多 LLM AI 分析。

目標是：**不再在十幾個單一用途的網頁排盤器之間來回切換，也不用手工拼裝底層的 Python / Java / 星曆執行環境**。下載一個包，開啟就是成品，排盤離線可用。

**本儲存庫是星闕的 Linux 發行版。** 功能與 [macOS 版](https://github.com/Horace-Maxwell/Horosa-MacOS) 同一套原始碼、同一版本號，本儲存庫在其上加一層 Linux 適配（系統路徑、連接埠探測、通知、檔案管理器、選單列與快速鍵、介面裡的系統說法、執行環境佈局等），並負責打出 AppImage / deb / rpm 與 Linux 執行環境包。

- **當前版本**：3.18.0（執行環境 `3.18.0-runtime2`），跟隨 macOS 版發版
- **平台**：Linux x86_64 與 arm64（aarch64），glibc 2.35+（Ubuntu 22.04 / Debian 12 / Fedora 37 及更新），需要 WebKitGTK 4.1
- **安裝檔**：AppImage（任意發行版）· deb（Ubuntu / Debian / Mint）· rpm（Fedora / openSUSE）
- **介面語言**：簡體中文 · 繁體中文 · English · 日本語
- **許可**：AGPL-3.0-only

### 介面語言

星闕有簡體中文、繁體中文、English、日本語四種介面，在頁頭「設定」裡切換，立刻生效、重開沿用。

- **安裝時就能選**：一行命令安裝時第一步就問用哪種語言；直接雙擊安裝檔的，第一次開啟跟隨系統語言，那一頁右上角也能隨時換。
- **整套都換**：按鈕、說明、盤面標註、右欄各頁、幫助手冊，連同視窗選單列、系統對話框、啟動視窗、偏好設定和診斷中心。
- **字形跟著語言走**：同一個漢字在大陸、台灣、日本寫法不同，每種介面用當地的字形（本機裝了相應字型時）。
- **術語照英文文獻**：各門術數用本行英文專著與學術譯法裡通行的名稱（如奇門、太乙的八門作 Gate，六壬四課作 Four Prognostications），同一個詞在同一門術數裡只有一個譯名；幫助手冊附中英術語對照。
- **原文不譯**：古籍引文、歷史條目與人名照原文顯示，名家印章保留漢字。

### 截圖

<p align="center"><img src="app/docs/assets/tour.gif" alt="星闕 Horosa 六個工作區巡覽：占星、八字、紫微、奇門、六壬、三式合一（虛構盤例）" width="900" /></p>

<table>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/hant/astrology-dark.webp"><img src="app/docs/assets/screenshots/hant/astrology-light.webp" alt="占星（西方本命盤）" /></picture><br/><sub><b>占星（西方本命盤）</b>——左欄時間地點與流派預設，中欄星盤，右欄信息 / 相位 / 行星 / 古典 / 可能性 / 格局頁籤；格局速覽列出命主星、三圍、互容與接納。</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/hant/bazi-dark.webp"><img src="app/docs/assets/screenshots/hant/bazi-light.webp" alt="八字" /></picture><br/><sub><b>八字</b>——簡 / 細 / 古法三盤，十神、藏干與神煞，五行力量、格局用神；大運、流年、流月、流日逐層聯動。</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/hant/ziwei-dark.webp"><img src="app/docs/assets/screenshots/hant/ziwei-light.webp" alt="紫微斗數" /></picture><br/><sub><b>紫微斗數</b>——十二宮命盤與四化飛線；右欄基本信息、四柱與行運大限，另有運限、格局、資料參考頁籤。</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/hant/vedic-dark.webp"><img src="app/docs/assets/screenshots/hant/vedic-light.webp" alt="印度占星（吠陀）" /></picture><br/><sub><b>印度占星（吠陀）</b>——南印 / 北印 / 東印盤式，D1–D60 分盤，Vimshottari 等大運逐層展開，分盤、大運、八分、KP 等頁籤。</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/hant/directions-dark.webp"><img src="app/docs/assets/screenshots/hant/directions-light.webp" alt="星運 · 主限法" /></picture><br/><sub><b>星運 · 主限法</b>——方法、弧法、宮制、時間鍵、順逆一排設定，逐條列出推運的年齡與日期；右側一列直達其餘三十多種推運法。</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/hant/planetarium-dark.webp"><img src="app/docs/assets/screenshots/hant/planetarium-light.webp" alt="天文館" /></picture><br/><sub><b>天文館</b>——地表觀測 / 天球外觀雙模，即時星空、黃赤交角與恆星時；點選天體讀座標與出沒、中天時刻。</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/hant/sanshi-dark.webp"><img src="app/docs/assets/screenshots/hant/sanshi-light.webp" alt="三式合一" /></picture><br/><sub><b>三式合一</b>——太乙、六壬、遁甲同一畫面：四課三傳嵌在九宮盤中宮，概覽 / 太乙 / 六壬 / 遁甲 / 紫微四化頁籤。</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/hant/qimen-dark.webp"><img src="app/docs/assets/screenshots/hant/qimen-light.webp" alt="奇門遁甲" /></picture><br/><sub><b>奇門遁甲</b>——時家轉盤置閏，九宮星 / 門 / 神 / 干，擊刑、入墓、門迫、空亡、驛馬標在盤上；概覽 / 神煞 / 八宮 / 化解 / 用神頁籤。</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/hant/liuren-dark.webp"><img src="app/docs/assets/screenshots/hant/liuren-light.webp" alt="大六壬" /></picture><br/><sub><b>大六壬</b>——天地盤、四課三傳與十二天將；右欄格局、畢法、參考、占斷等頁籤。</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/hant/liuyao-dark.webp"><img src="app/docs/assets/screenshots/hant/liuyao-light.webp" alt="六爻納甲" /></picture><br/><sub><b>六爻納甲</b>——時間、數字、銅錢、手動起卦，本卦 / 之卦 / 伏神，世應、六親、六獸逐爻排列；裝卦、斷訣、占類、卦辭頁籤。</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/hant/classics-dark.webp"><img src="app/docs/assets/screenshots/hant/classics-light.webp" alt="典籍" /></picture><br/><sub><b>典籍</b>——186 種術數古籍的離線書庫，按門類瀏覽，每部標朝代、作者、完整度與底本；可按書名或正文全庫檢索。</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/hant/almanac-dark.webp"><img src="app/docs/assets/screenshots/hant/almanac-light.webp" alt="黃曆" /></picture><br/><sub><b>黃曆</b>——月曆網格標農曆、節氣與日干支，另有老黃曆、通書擇日、日子館頁籤。</sub></td>
</tr>
</table>

<div align="center">
<picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/hant/navigation-dark.webp"><img src="app/docs/assets/screenshots/hant/navigation-light.webp" alt="導航彈層" width="900" /></picture>
<p><em>導航彈層——命盤與推運、易與三式、工具工作臺三組歸類，支援搜尋與最近使用。</em></p>
</div>

<sub>截圖攝於 macOS 版；Linux 版是同一套介面，視窗邊框隨你的桌面環境（GNOME / KDE 等）。</sub>

---

## 二、技術棧

| 層 | 技術 | 說明 |
| --- | --- | --- |
| 桌面殼 | **Tauri 2（Rust）+ WebKitGTK 4.1** | 原生外殼：生命週期 / 視窗 / 執行環境引導 / 更新檢查 / 縮放持久化；Linux 上介面跑在 WebKitGTK 裡 |
| 前端 | **React 17 + UMI 3 + TypeScript / JS**，Ant Design | D3 繪盤、Three.js 三維、ECharts 地圖 |
| 後端（業務） | **Java 17 / Spring Boot 2.7**（多模組 Maven） | 承載占星與中國術數核心服務；執行環境內建 jlink 精簡 JRE 17（含 CDS 歸檔） |
| 後端（計算） | **Python 3.12**（python-build-standalone） | 封裝 Swiss Ephemeris（`pyswisseph`）+ flatlib（改寫版）+ vendored 傳統術數計算引擎；CherryPy REST |

**本機執行**：外殼啟動執行環境裡的 Java 業務後端和 Python 計算引擎（連接埠動態分配，多實例不撞，也不佔用其它軟體的連接埠），介面跑在外殼的 WebView 裡。星曆、典籍書庫等資料都在執行環境包裡，排盤與推運不用連網。AI 分析經業務後端轉發給你配置的模型介面（Anthropic / OpenAI / Gemini / Ollama 等）。

**執行環境包**（`horosa-runtime-linux-x64.tar.gz`，約 650 MB，解開約 1.5 GB）：前端建置產物 + Java 後端 + 精簡 JRE + 獨立 Python 與全部依賴，首次啟動時由外殼下載、校驗並安裝到使用者目錄，之後離線可用。

---

## 三、全功能清單

導航把所有模組歸為三組：**命**（命盤與推運）、**卜**（易與三式）、**工具**。模組名與應用內頁籤一一對應。

### 命 · 命盤與推運

這一層的強項是連貫：讀本命、沿時間推開、再帶進第二個人，全程不離開同一個工作面。

#### 占星（西方本命盤）
- 回歸 / 恆星黃道本命盤；左欄起盤參數、中欄 D3 圓盤、右欄多頁籤資訊。
- **流派一鍵預設**（含自訂）：Brennan / Valens / Ptolemy / Dykes / Houlding / Zoller —— 每檔聯動黃道·宮制·界系·三分；預設 Brennan 檔 = 零回歸基線。
- **黃道系統**：回歸 + 多種恆星 ayanāṃśa（印度主流族 / 真星定標 / 西占恆星 / 銀道銀心 / 歷史巴比倫 + 曆元）。
- **宮位制**：整宮 Whole Sign、Alcabitius、Koch、Porphyry、Equal、Meridian、Sunshine、Pullen SD/SR、APC、福點整宮 等多種。
- **界系（Bounds）**：Egyptian（預設）/ Ptolemaic / Lilly。**三分（Triplicity）**：Dorothean（預設）/ Ptolemaic / Ptolemaic Water Variant。
- **古典參數**（右欄「古典」頁籤）：日夜生盤（sect）、出界（out-of-bounds）、喜樂宮（joy）、宗派、野逸、月站、Thema Mundi、衍生宮、顯赫度（eminence）、klimata。
- **右欄頁籤**：信息 / 相位 / 行星（+希臘點 Lots）/ 古典 / 可能性 / 格局 / 埃及。
- **3D 盤**（Three.js，與 2D 同資料源）、**星體地圖 / 占星地理定位 ACG**（含地圖選點）。
- **AI / 儲存**：底部快捷塢導航各推運法；多類快照；存為命盤、批註。

#### 星運（推運總檯）
- **主限法（Primary Directions）**：
  - **方位法（弧算法）**：Ptolemy（半弧比例，預設）/ Alcabitius / Meridian / Porphyry / Equal（黃道）/ Equal（時圈）/ Placidus / Regiomontanus / Campanus / Topocentric / Morinus / Horizontal / Koch / Along-Ecliptic / Edmund Jones 等，均按幾何定義實現；兩種寫法結果確有不同的方法分「（改進）」（嚴格球面幾何，預設）與「（經典）」（傳統程式的寫法）兩項。
  - **方向類型**：In Zodiaco（黃道，預設）/ In Mundo（世俗，各方位法按自身世俗位置定義，含世俗子午 / 地平平行與急動平行）/ Field Plane（場平面）。
  - **取點與方向設置**：相位側、忽略應星 / 迫星黃緯、傳統逆向、月亮視差、真位置、相位點黃緯（五檔）、日期年長、恆星迫星；當前組合下不起作用的設定置灰並說明原因。
  - **向運方向**：順向 Direct / 逆向 Converse / 順逆合展；**迫星**：映點迫星（antiscia）/ 界限迫星（terms）。
  - **時間換算（time keys，38 檔）**：Ptolemy（預設）、Naibod、Cardano、Umar、Wöllner、Plantiko、真太陽弧、Simmonite、Kepler、Brahe、上升弧 / 垂直弧計時等，逐檔按定義實現，另有 7 檔「（經典）」傳統寫法。
- **其它推運法**（各獨立子頁 / 頁籤）：太陽弧、法達（Firdaria）、小限（Profections）、太陽返照、太陰返照、十年法、十年分段、黃道星釋（Zodiacal Releasing）、行星年齡、印占推運、Jaynes 二次推運、行星弧、波斯向運、129 年體系、Balbillus、三分主星、關鍵點、月相推運、其它回歸、產前朔望、二次推運總檯、返照時間線、分佈、年齡推進點、星曆。

#### 八字（四柱）
- 四柱排盤走前端本地引擎；十神、五行力量旺衰、天干地支雙層解讀。
- **斷命流派選擇器**：傳統綜合（預設）/ 扶抑 / 格局 / 調候 / 病藥 / 盲派 / 納音古法。
- **解讀層**：命宮數法、五行旺衰、格局（正格 / 變格 / 雜格）、用神三派（扶抑 / 格局 / 調候 + 病藥 / 通關）、月律分野、神煞補全、虛歲 / 週歲、盲派結構、納音古法盤。
- **推運**：大運 / 流年 / 流月 / 流日 / 流時 / 小運（多運限笛卡爾組合）；神煞面板隨所選運限更新。
- **口徑選項**：命宮起法（含星命式「逢酉安身」）、節氣（不調整 / 按緯度調整）、交節比較（按換算後的出生時刻 / 按出生的絕對時刻）、祿刃定格、卦釋配卦。

#### 紫微（紫微斗數）
- 十二宮本命盤（預設位元組零回歸；任一傳本開關走前端本地引擎雙路）。
- **四化流派**：通行·飛星（預設基表）/ 全書系 / 中州派 / 北派·通用飛星 / 飛星派 / 透派。
- **分歧點開關**：大限跨度、天馬基準、星集、三盤、天傷天使（固定 / 陰陽互換）、閏月、晚子時、定年界線、火鈴（三合 / 南派）、空劫命名。
- 天地人三盤、格局本地化（含斷語 / 來源 / 破條件）、長生標籤層。
- 切到地盤 / 人盤時，命主可固定取天盤命主（預設）或隨觀察盤命宮重取。
- **推運（運限）**：大限 / 流年（含小限）/ 流月 / 流日 / 流時；四化滑窗最多 3 層（自化僅無運限時）。

#### 七政（七政四餘 / 果老星宗）
- 28 宿度系 + 七政（日月水金火木土）+ 四餘（羅睺 / 計都 / 紫炁 / 月孛）。
- **雙引擎**：Horosa 自研 / Kinastro（Qizheng）。**宿度制**：正恆星 / 古法立成 / 赤道回歸。
- 廟旺陷落、化曜、虛實強弱、羅計真平交點 / 月孛真平遠地點、七政擢升度數、報時星按真太陽時 / 平太陽時 / 鐘錶時。
- **大限**：洞微大限（共轉法）/ 羽毛大限（古法漸進）。出生神煞 / 流年神煞。三盤面（環形大限盤 / 精選盤 / Qizheng 圖）。

#### 印占（印度吠陀占星）
- 北 / 南 / 東印盤式 + 順逆時針鏡像；多種宮制 + 與西占同族 ayanāṃśa。
- **分盤 Vargas**：D1 Rashi … D60（主流分盤 + 分盤集網格）。
- **大運 Dasha**：Vimshottari（預設 120 年）+ Yogini（36）/ Ashtottari（108）/ KP（180）；主期 / Antardasha / 三級子期；Naisargika 自然大運。
- Yoga 自動識別、27 Nakshatra、Shadbala、Ashtakavarga、Vimsopaka、KP（真 Placidus 體系 + 訂正）、Tajika / Argala / Gochara、Muhurta / Choghadia 擇時、八分點、六座運、多流派器。

#### 輔盤
- **量化盤 / 漢堡學派**：四派 = classic / pure / uranian 美國對稱 / cosmo 宇宙生物學；90°（或 45°）撥盤（盤基共 22 檔）、中點樹、中點相位、中點赤經 / 赤緯座標、公式求解與聚焦因子、六宮框、圖形星曆、超海王星虛星（TNP）、次限推運層、校時、宇宙圖。
- **希臘星術**：十三分盤（13 次諧波，界限 / 阿拉伯點）。
- **十二分盤、占星地圖 / 重置盤、諧波盤（N 次）、龍盤（Draconic）、卜卦盤（五流派）、擇日盤、世俗盤**。

#### 合盤
- 關係盤：比較盤（雙向相位 / 中點 / 映點）/ 組合盤（中點生成第三盤）/ 影響盤（Synastry，內外雙層）/ 時空中點盤 / 馬克斯盤 + 關係量化評分。

#### 數算
- 邵子神數 / 鐵板神數（扣入法 + 大運）/ 鬼谷分定經（兩頭鉗）/ 北極神數 / 南極神數 / 蠢子數 / 邵子參評數（金鎖銀匙）/ 河洛理數（先後天八卦 + 爻辭）。

#### 其他（命）
- 演禽 / 萬化仙禽（三宮 / 星禽 / 吞啖）；策天飛星（18 星飛布，兩派：書法 / 原法）。

### 卜 · 易與三式

易與三式不止是幾個獨立頁籤，三式合一已做成一個真正能工作的整合面。

#### 三式（合一）
- 奇門 + 太乙 + 六壬整合呈現於一面，與三式各獨立頁**同輸入同結果 + 同富顯示**。
- 快捷頁籤：概覽 / 太乙 / 六壬 / 遁甲（右欄富顯示對齊獨立頁）；全選項流派對齊獨立頁（奇門各家本地局法、月家定局法、太乙 timeBasis）。

#### 遁甲（奇門遁甲）
- 起局法（置閏 / 拆補 / 茅山 / 無閏 / 陰盤報數）；盤式（轉盤 / 飛盤 / 混合）；時家 / 日家 / 月家 / 年家；空亡驛馬（日 / 時）；直使。
- 用神取用（基本類 + 查用類 + 生剋類）；八宮面板。

#### 六壬（大六壬）
- 四課三傳 + 64 課經（課體）。
- 貴人五法、月將三派、分晝夜三派、涉害取捨（含邊界口徑）、大格、小局、畢法（64 課匹配庫）、七政四餘子頁。
- **AI / 儲存**：流派掛載快照（含匯出補登）。

#### 六爻（六爻納甲）
- 全層引擎；**流派預設 + 自訂**：通用 / 增刪卜易·野鶴 / 卜筮正宗 / 易隱 / 邵偉華新派 / 盲派 / custom。
- 起卦法：搖卦 / 蓍草 / 時間（梅花）/ 報數 / 裝卦；斷卦設定（占類 / 月破 / 土長生 / 變爻範圍 / 卦身 / 飛伏 / 變卦裝法 / 神煞 / 六神 / 年界線）；本 / 互 / 之 / 錯 / 綜卦。

#### 太乙（太乙神數）
- 計神積年（多種古法常數）；盤式（時 / 年 / 月 / 日 / 分計 + 命法式樣）；主客算幾何（預設 / 加一宮 / 不加一宮）；格局勝負；分野；諸神之算（多類數理）。
- **流派覆蓋層**（多軸開關，純前端派生覆蓋）；命法特化；大小限運。盤面落宮高亮 + 格局連線 + 點選面板。

#### 分至（節氣盤）
- 24 節氣盤 + 回歸 / 恆星黃道行星位置 + 節氣時刻。

#### 風水
- **兩類八派**：戶型圖陽宅（納氣盤法 / 八卦陽宅法）；理氣起盤羅盤（八宅·大遊年 / 玄空飛星 / 三合·十二長生水法 / 金鎖玉關 / 乾坤國寶 / 紫白飛星）。
- 玄空進階（替卦兼向 / 城門 / 七星打劫 / 流月）；元運 / 坐向 / 流年流月 / 水口 / 坐卦 / 命。

#### 其他（卜）
- **宿占**（28 / 27 宿月宿 + 宿主 + 納音）、**統攝法**（四象映八卦）、**皇極經世 / 皇極軌策**（四起卦法 + 時空盤）、**五兆**（五起盤法 + 五分法）、**太玄**（太玄經 81 首揲筮 + 讀卦深度）、**荊訣**、**神易數**。
- **飛宮**（飛宮排盤）、**小成圖**（大衍筮法，兩分 / 三分變體）、**小六壬**（掌訣六神）。
- **金口訣**（多流派）：貴人體系 / 月將換將 / 盤式；五動三動 / 格局 / 四位生剋 / 用神 / 神煞 / 應期 / 地分 / 空亡 / 納音。
- **地占（天文地占）**：16 圖盾牌（四母四女四甥 + 判官 + 調和者 + 兩見證）/ 宮位圖形入宮 / 占星定局 / 完美相位同伴。**多流派**（古典定局 / 行星共鳴 / 現代綜合 / 阿拉伯沙占 / 印度骰占 / Sikidy / Hakata）；範圍 L0–L4 / 黃道（古典 / 行星）/ 起卦（隨機 / 時間 seed 可復現 / 手工 seed）；斷語逐圖含義。
- **塔羅**：**多牌組**（核心四套 + BOTA / Wirth / Egyptian / Etteilla / Lenormand 36 / Grand Tableau / Kipper 36 / Sibilla 52 / 撲克 52 / Visconti / Minchiate 97）；**多牌陣**；定局法（是否 / 精華 / 生命牌 / 年牌 / 計數鏈 / 合成敘事）；變體 A/B/C / 尊位 / 同 seed 跨流派一致。

### 工具 · 工作臺

#### AI 分析
- **多 LLM 接入**：OpenAI / DeepSeek / Anthropic / Gemini / OpenRouter / Ollama（本地）/ Moonshot(Kimi) / 智譜 / 硅基流動 / Groq / xAI / 自訂 OpenAI 相容端點。
- **思考 / 推理檔**（off / low / medium / high / xhigh / max）；按協議族映射（Anthropic thinking budget / OpenAI reasoning_effort / Gemini thinkingConfig）；視覺模型自動識別。
- 流式對話（SSE，可停止）+ 歷史記錄 + 資料庫（RAG：分塊 / 向量嵌入 / 檢索 / 關鍵詞 + 向量重排）。
- **技法掛載**：命盤類與事盤類各式法 + 起課時間可鑄式法；一鍵掛載全部式法。
- **結構化匯出**：按技法 / 頁籤過濾段；md / html / json / csv / pdf / docx。

#### 天文館
- Three.js 即時三維天象。**純天文**：只借宮位，無歲差。
- 日月行星 + 南北交點 + 行星軌跡；中國星官（28 宿四象 / 三垣 / 北斗 / 星官 / 銀河，恆真實距星）；西方 88 星座 + IAU 邊界 + 星名；四套座標網格（地平 / 赤道 / 黃道 / 宿度）；刻度疊加；極點與歲差圈 / 日行跡；星等過濾（1.0~6.5，預設 4.0）；點選讀座標 / 角距測量 / 升落中天時刻（大氣折射 Bennett）。

#### 黃曆
- 農曆日期 / 24 節氣 / 擇日 / 宜忌。

#### 數據庫
- 內建高可信名人星盤目錄（數萬條 A/AA 級名人出生資料），全程離線、秒級檢索：關鍵詞 / 星座 / 性別 / 出生年 / 評級 / 分類多維篩選與排序。
- 詳情含黃道星盤輪（逆時針、經度遞增）、生平事件與分類標籤；**一鍵加入命盤管理**——任選名人匯入本地命盤庫，在占星 / 八字 / 紫微等任意技法頁直接排盤。

#### 玄學史（中國玄學史）
- 以二十四史、太平廣記等公有古籍為底，彙編歷代玄學人物 · 故事 · 術數源流與天象記錄（數千條玄學事件 + 上萬條星象記錄）。
- 離線中國歷史地圖 + 人物關係力導圖 + 編年時間軸，按朝代 / 技法 / 人物檢索；選中歷史時刻可一鍵帶入排盤，古籍原文支援反查對照。

#### 典籍
- 離線古籍書庫：186 部術數典籍、約 1,700 卷、660 萬字，每部寫明作者與時代、完整程度、底本與數位文本來源。書架與書目兩種看法，讀過的書排在「接著讀」。
- 閱讀器：卷 → 篇兩級目錄、雙行小注與歌訣照原書排，頁碼點一下即對照影印底本；人名、書名、術語自動標出；劃線、批註與筆記，全庫與書內檢索。
- 原文可一鍵加入 AI 分析的參考，引用時附段號與出處（簡短 / GB/T 7714 / 學術腳註）；讀到的斷語可直接送去「驗證」。

#### 驗證
- 把一句斷語（來自典籍或你自己）寫成命題：盤面條件 × 生平結果，拿內建名人庫實測。先試 60 人看判據準不準，再跑全量。
- 結論用白話寫明，附風險比與 95% 區間、精確檢驗的 p 值與門檻、按資料等級 / 性別 / 出生年代分組的森林圖，以及從起盤到裁決一步一行、可照著復算的證據鏈。
- 第一次完整執行前鎖定命題（先定判據、再看結果），之後的改動另存新版並留檔；可撤銷，刪除進回收站。

#### 輔助（參考）
- 八卦類象 / 十二串宮 / 八字規則速查；真太陽時計算器。

### 跨技法能力

- **本地儲存**：命盤與事盤本地儲存（標籤、快照、後端原始結構化資料），JSON 匯入匯出，重開恢復現場。
- **命盤批註**（memo）、起盤配置抽屜（相位選擇 / 容許度 / 顯示星體 / 星盤組件 / 星盤分佈）、小工具抽屜。
- **命令面板與快速鍵**：Ctrl+K 打開命令面板，每個頁面、子頁和主要功能都能搜到、按 Enter 就去；Ctrl+/ 看快速鍵一覽。視窗選單與命令面板用同一張命令表。
- **AI 照你的話操作當前頁**（在 AI 分析裡開著行動能力時）：翻頁、換選項、起一課；會換掉當前內容的按你定的審批檔先問。刪除、恢復、金鑰、授權、匯入匯出、裝更新只有你本人能點。
- **看得清、點得準**：只顯圖示的按鈕都有名字，盤面與畫布有文字說明，天文館有「天體清單」；頁面可以只用鍵盤操作。

---

## 四、下載與安裝

### 一行命令安裝（推薦）

```bash
curl -fsSL https://raw.githubusercontent.com/Horace-Maxwell/Horosa-Linux/main/install.sh | sh
```

腳本會認出這台電腦的處理器架構與發行版，從 [Releases](https://github.com/Horace-Maxwell/Horosa-Linux/releases/latest) 下載對應的包（Debian / Ubuntu 系用 deb，Fedora / openSUSE 用 rpm，其餘發行版用 AppImage），核對 SHA-256 後安裝。

**開頭先選語言。** 腳本第一步會問用哪種語言（English / 简体中文 / 繁體中文 / 日本語，預設選項是系統語言，直接按 Enter即可）。選定之後，安裝過程的全部提示都用這種語言，星闕第一次開啟時——下載本機元件的那一頁和主介面——也是這種語言。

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
| 只裝給當前使用者，不要管理員密碼（AppImage） | `curl -fsSL https://raw.githubusercontent.com/Horace-Maxwell/Horosa-Linux/main/install.sh \| sh -s -- --user` |
| 先看它會做什麼，不改動任何東西 | `… \| sh -s -- --dry-run` |
| 裝指定版本 | `… \| sh -s -- --version 3.18.0` |
| 直接指定語言，不提問 | `… \| sh -s -- --lang zh-TW`（或 `zh-CN`、`en`、`ja`） |
| 什麼都不問，跟隨系統語言（腳本、CI 裡用） | `… \| sh -s -- -y` |
| 移除（命盤和設定保留） | `… \| sh -s -- --uninstall` |
| 全部選項 | `… \| sh -s -- --help` |

不想把網上的腳本直接交給 sh：先 `curl -fsSLO https://raw.githubusercontent.com/Horace-Maxwell/Horosa-Linux/main/install.sh` 下載下來看一遍，再 `sh install.sh`。也可以照下面的辦法手動下載安裝。

### 安裝過程的語言

- **用一行命令安裝**：開頭選的語言管到底——安裝提示、第一次啟動的那一頁、主介面都是它。已經在用星闕的帳號重裝時，預設選項是星闕當前的語言；選了別的就換成新選的。
- **雙擊 deb / rpm / AppImage 安裝**（沒有經過安裝腳本）：**第一次啟動**（下載並安裝本機元件的那一頁）跟隨系統介面語言：系統是簡體中文就顯示簡體，台灣 / 香港 / 澳門的繁體中文顯示繁體，日文顯示日文，其餘語言顯示英文。判定次序與大多數 Linux 程式相同：`LANGUAGE` → `LC_ALL` → `LC_MESSAGES` → `LANG`。
- 那一頁右上角有 **简体中文 / 繁體中文 / English / 日本語** 四個按鈕，安裝中途隨時可換；選的語言會帶進主介面。之後在「設定」裡也能換。
- 已經在用的老使用者升級後語言不變。
- 應用程式選單裡的名稱同樣跟隨系統語言：中文與日文系統顯示「星阙」或「星闕」，其餘顯示 Horosa；GNOME「軟體」、KDE Discover 裡的簡介也有這四種語言。
- 想強制某種語言啟動（比如打包測試）：`HOROSA_LANG=zh_TW`（或 `zh_CN`、`en`、`ja`）。

<table>
<tr>
<td width="50%"><img src="docs/screenshots/zh-TW/setup.png" alt="首次啟動（中文系統）" /><br/><sub>中文系統上的首次啟動</sub></td>
<td width="50%"><img src="docs/screenshots/en/setup.png" alt="首次啟動（英文系統）" /><br/><sub>英文系統上的首次啟動；右上角隨時切換</sub></td>
</tr>
</table>

### 手動下載

到 **[Releases](https://github.com/Horace-Maxwell/Horosa-Linux/releases/latest)** 下載其中一種桌面包即可。首次啟動會自動下載並安裝本機元件（約 650 MB），裝好後離線可用。

檔案名裡的 `x64` 是 Intel / AMD 的 64 位元電腦（絕大多數桌上型電腦與筆電）；ARM 電腦（樹莓派 4 / 5、ARM 筆電、ARM 雲端主機）把下面命令裡的 `x64` 換成 `arm64`。拿不準就在終端機裡敲 `uname -m`：`x86_64` 選 x64，`aarch64` 選 arm64。

#### AppImage（任意發行版，免安裝）

```bash
chmod +x Horosa-Desktop-linux-x64.AppImage
./Horosa-Desktop-linux-x64.AppImage
```

AppImage 不帶依賴聲明，系統裡要有 WebKitGTK 4.1 與 GTK 3（桌面版發行版大多自帶；沒有時 Ubuntu / Debian：`sudo apt install libwebkit2gtk-4.1-0`，Fedora：`sudo dnf install webkit2gtk4.1`，Arch：`sudo pacman -S webkit2gtk-4.1`，openSUSE：`sudo zypper install libwebkit2gtk-4_1-0`）。它不需要 libfuse2；容器之類沒有 FUSE 的環境裡加上參數 `--appimage-extract-and-run` 執行。

#### deb（Ubuntu / Debian / Linux Mint）

```bash
sudo apt install ./Horosa-Desktop-linux-x64.deb
```

依賴（`libwebkit2gtk-4.1-0`、`libgtk-3-0`）由 apt 自動補齊。移除：`sudo apt remove horosa`。

#### rpm（Fedora / openSUSE）

```bash
sudo dnf install ./Horosa-Desktop-linux-x64.rpm                             # Fedora
sudo zypper install --allow-unsigned-rpm ./Horosa-Desktop-linux-x64.rpm     # openSUSE
```

依賴按庫名聲明（`libwebkit2gtk-4.1.so.0`、`libgtk-3.so.0`），兩家的包管理器都會自動補齊。移除：`sudo dnf remove horosa` / `sudo zypper remove horosa`。

裝好後在應用程式選單裡找「星闕」（系統語言不是中文或日文時顯示為 Horosa）。移除不會刪你的資料，見下節「資料位置」。

### 系統要求

| 項 | 要求 |
| --- | --- |
| CPU | x86_64 或 arm64（aarch64） |
| 系統 | glibc 2.35+：Ubuntu 22.04、Debian 12、Fedora 37、Linux Mint 21、openSUSE Tumbleweed、Arch / Manjaro 及更新 |
| 字型 | 一款簡體中文字型（如 Noto CJK；介面切到英文時盤面上的干支、星名仍是漢字） |
| 圖形 | WebKitGTK 4.1；X11 與 Wayland 均可 |
| 磁碟 | 約 2 GB（執行環境 1.5 GB + 下載快取） |
| 記憶體 | 建議 4 GB 以上 |

每次發版前，自動建置會把這三種安裝檔放進下面這些發行版的乾淨環境裡實際啟動一次，等第一張盤畫出來、再驗退出時後台服務全部回收：

| 發行版 | deb | rpm | AppImage |
| --- | :-: | :-: | :-: |
| Ubuntu 22.04 | ✓ | | ✓ |
| Ubuntu 24.04 | ✓（x64 · arm64） | | ✓ |
| Debian 12 | ✓ | | ✓（arm64） |
| Debian 13 | ✓ | | |
| Fedora（最新版） | | ✓（x64 · arm64） | ✓ |
| openSUSE Tumbleweed | | ✓ | |
| Arch Linux | | | ✓ |

不在表裡的發行版（Mint、Pop!_OS、Manjaro、EndeavourOS、Zorin、Kali……）只要滿足上面的系統要求，用 AppImage 或它上游那一家的包即可。

---

## 五、Linux 版說明

### 與 macOS 版的差異

| | macOS 版 | Linux 版 |
| --- | --- | --- |
| 安裝檔 | 簽章公證的 `.pkg`（離線全量） | AppImage / deb / rpm（桌面殼）+ 首次啟動時下載執行環境 |
| 執行環境位置 | `/Users/Shared/Horosa` 或使用者目錄 | `~/.local/share/com.horacedong.horosa/runtime/current` |
| 應用自更新 | 應用內下載並替換 | 提示有新版本，到 Releases 下載新包替換 |
| 執行環境更新 | 按部件增量更新 | 換上新版桌面包後，首次啟動核對本機已有的元件，只下載變了的部分 |
| 開啟連結 / 檔案 | `open` | `xdg-open`（跟隨系統預設程式） |
| 系統通知 | 通知中心 | `notify-send`（libnotify） |
| API 金鑰存放 | 系統鑰匙圈 | 系統金鑰環（GNOME Keyring / KWallet）；沒有金鑰環服務時不加密，存在應用資料目錄 |
| 快速鍵 | ⌘ 系 | Ctrl 系：命令面板 Ctrl+K、新建 Ctrl+N、儲存 Ctrl+S、快速鍵一覽 Ctrl+/；介面與幫助裡的提示同步改成 Ctrl 寫法 |
| 選單列 | 螢幕頂部的系統選單 | 視窗內的選單列；退出 Ctrl+Q、關閉視窗 Ctrl+W、全螢幕 F11；標題跟隨介面語言 |
| 關窗後待命 | — | 選單「星闕 → 關閉視窗後在背景待命」，預設關；開啟後關窗只是藏起來，再啟動時視窗立刻回來 |
| 介面裡的系統說法 | Finder、這台 Mac、系統設定 | 檔案管理器、這台電腦；權限、路徑類提示按 Linux 的實際情況寫（四種語言都是） |
| 典籍圖版 / 影印快取 | `~/Library/Application Support/Horosa`、`~/Library/Caches/Horosa` | `~/.local/share/HorosaData`、`~/.cache/Horosa`（早先版本寫在 `~/Library` 下的會自動挪過來） |
| 漢字字型 | 蘋方 / 宋體等系統字型 | 自動映射到本機已裝的字型（Noto CJK → 思源 → 文泉驛等），簡、繁、日各用當地字形 |
| 報告匯出 PDF | 系統網頁引擎排版 | WebKitGTK 排版，同樣是向量文字，可選中、可搜尋 |
| 退出 / 登出 | 隨應用退出回收後台服務 | 同左；登出、關機、`kill` 發來的 SIGTERM 也按正常退出回收 |

功能、排盤結果、匯入匯出格式與 macOS 版一致，兩邊的資料可以互相匯入。

### 資料位置

| 內容 | 路徑 |
| --- | --- |
| 應用資料（命盤、設定、日誌） | `~/.local/share/com.horacedong.horosa/` |
| 本機元件（執行環境） | `~/.local/share/com.horacedong.horosa/runtime/current/` |
| 日誌 | `~/.local/share/com.horacedong.horosa/logs/` |
| 典籍圖版包（可選資料） | `~/.local/share/HorosaData/dianji_figures/` |
| 影印本頁面快取 | `~/.cache/Horosa/dianji_scans/` |
| 自動備份 | 「文件」資料夾下的 `Horosa Backups/` |

設定了 `XDG_DATA_HOME` / `XDG_CACHE_HOME` 時以它們為準。完全刪除星闕：移除桌面包後刪掉上面的目錄。

### 已知限制

- 應用本體不自動替換，新版本需手動下載新包；換包後執行環境會自動補裝到對應版本。
- API 金鑰加密儲存，主金鑰放在系統金鑰環（GNOME Keyring / KWallet）；系統沒有金鑰環服務時不加密，只存在應用資料目錄。
- 少數顯示卡驅動 + Wayland 組合下可能出現白畫面或渲染異常，見[排障](#九常見問題與排障)。
- arm64 包由自動建置在 ARM 機器上打包並啟動驗證，尚無真機長期使用的回饋；遇到問題請[提 Issue](https://github.com/Horace-Maxwell/Horosa-Linux/issues)。
- 英文介面的文字寬度隨系統字型而定，個別按鈕會折成兩行。

---

## 六、從原始碼建置

```bash
# 1. 系統依賴（Ubuntu / Debian）
sudo apt install libwebkit2gtk-4.1-dev libxdo-dev libayatana-appindicator3-dev \
  librsvg2-dev patchelf file curl rsync patch rpm build-essential

# 2. 需要 Node 18+ 與 Rust（rustup）；JDK 17 與 Maven 不用裝，腳本會下載釘版本的
git clone https://github.com/Horace-Maxwell/Horosa-Linux.git && cd Horosa-Linux
bash packaging/build_linux.sh
```

產物都在 `dist/`：

| 檔案 | 說明 |
| --- | --- |
| `Horosa-Desktop-linux-x64.AppImage` | 桌面殼（AppImage） |
| `Horosa-Desktop-linux-x64.deb` | 桌面殼（deb） |
| `Horosa-Desktop-linux-x64.rpm` | 桌面殼（rpm） |
| `horosa-runtime-linux-x64.tar.gz` + `.sha256` | 執行環境包 |
| `SHA256SUMS-desktop.txt` | 桌面包校驗碼 |

在 arm64 機器上建置時檔案名裡是 `arm64`（校驗碼檔案為 `SHA256SUMS-desktop-arm64.txt`）；只原生建置，不交叉編譯。只改了桌面殼時用 `bash packaging/build_linux.sh --skip-runtime` 跳過執行環境打包。正式發佈的包都在 GitHub Actions 的 Ubuntu 22.04 上建置，保證 glibc 2.35 的系統也能執行；在更新的系統上自己打的執行環境包只適合本機使用。

---

## 七、儲存庫結構與跟隨 macOS 發版

```
app/                   macOS 版某個發版的完整原始碼 + 已施加的 Linux 適配（可直接建置）
linux-adaptations/
  files/               Linux 新增的檔案（platform/、tauri.linux.conf.json、release_config.linux.json）
  wording.py           文案層：把介面裡只對 Mac 成立的說法按規則改成 Linux 的（簡 / 繁 / 英 / 日與對照表一起改）
  patches/             對已有檔案的 Linux 改動（一個補丁管一個檔案）
  apply.sh             施加 / 複核適配層（冪等；--check 只複核）
  sync_from_mac.sh     跟 macOS 新版本：整份替換 app/ → 施回適配層 → 寫 UPSTREAM.json
  regen_patch.py       改完 app/ 裡的檔案後重生對應補丁
packaging/             建置與打包腳本，以及發行版冒煙測試 smoke_test.sh
UPSTREAM.json          當前 app/ 對應的 macOS tag 與 commit
```

- **跟 macOS 發版**：`bash linux-adaptations/sync_from_mac.sh v3.18.0`。補丁施不上（上游改了同一處）會停下並指出是哪個補丁，處理辦法見 [linux-adaptations/README.md](linux-adaptations/README.md)。
- **改 Linux 行為**：改 `app/` 後必須用 `regen_patch.py` 把改動落進適配層，`apply.sh --check` 通過才算完成；否則下次同步會被沖掉。
- **判定方式**：補丁「在不在」靠能否乾淨地反向施加來判斷，不靠標記字串 —— 上游收編一半、只施上一半都會當場報錯，不會被靜默跳過。
- 給人和 AI 代理的維護規則：[AGENTS.md](AGENTS.md)。

---

<a id="mcp"></a>

## 八、無頭模式 · MCP · REST

星闕的全部 AI 工具（建檔、起盤、合盤取數、各流派擇日、名人庫、玄學史……）可以交給外部 AI 呼叫：

- **桌面版內建**：在「AI 分析」裡開啟「外部智能體連接」，Claude、Cursor、Codex 等即可經外殼的 MCP / REST 介面呼叫星闕的工具（預設關閉）。
- **終端機 `./horosa`**（在 `app/` 下）：`./horosa doctor` / `./horosa tools` / `./horosa call <工具> k=v …`，Linux 上會自動找 `runtime/linux/` 下的 Java 與 Python。一鍵 `./horosa setup` 目前仍只支援 macOS，Linux 上請先按上節建置。
- **只要術數引擎、不要桌面介面**：用 [Horosa Skill](https://github.com/Horace-Maxwell/horosa-skill)，它有官方 linux-x64 執行環境，`uvx` 一行即可接入 AI。
- 完整用法與各 AI 客戶端配法見 [app/docs/HEADLESS.md](app/docs/HEADLESS.md)。

---

## 九、常見問題與排障

**需要自己裝 Python 或 Java 嗎？**
不需要。首次啟動下載的執行環境包裡自帶獨立的 Python 3.12 與精簡 JRE 17。

**首次啟動一直停在「準備本機元件」？**
它在下載約 650 MB 的執行環境包，進度條會顯示百分比。斷線會自動重連，已下載的一直保留；關掉星闕、重新開機後再打開，也從原處接著下載。系統或桌面設定裡配的代理會自動使用。連續 3 分鐘收不到資料時會停下來，給出三個選擇：繼續下載、用瀏覽器下載、選擇已下好的檔案。

**下載總是失敗，或者這台電腦沒有網路？**
用瀏覽器或另一台電腦從 [3.18.0-runtime2 的發布頁](https://github.com/Horace-Maxwell/Horosa-Linux/releases/tag/v3.18.0-runtime2) 下載 `horosa-runtime-linux-x64.tar.gz`（ARM 電腦下載 `arm64` 那個，不用解壓縮），放進這台電腦的「下載」資料夾再打開星闕，會自動找到並核對；放在別處就在下載失敗的那一頁點「選擇已下好的檔案」。仍有問題時可在選單「診斷」裡匯出診斷包，裡面有每次斷線的原因。

**介面白畫面、閃爍或渲染異常？**
多見於部分 NVIDIA 驅動 + Wayland。只有一塊 NVIDIA 顯示卡（專有驅動）的機器，星闕啟動時已經自動加上下面第一個開關；其餘機器可以先試著這樣啟動，看是否改善：

```bash
WEBKIT_DISABLE_DMABUF_RENDERER=1 ./Horosa-Desktop-linux-x64.AppImage
```

仍不行再試 `WEBKIT_DISABLE_COMPOSITING_MODE=1`（關閉硬體合成，3D 天球等會變慢）。這兩個開關只用來繞開驅動問題：在渲染正常的機器上（實測 Intel + NVIDIA 混合顯示卡、GNOME Wayland）它們不會更快，拖曳改變視窗大小反而更卡，所以不是所有機器的預設。自動開關不合適時用 `HOROSA_GPU_WORKAROUND=0` 關掉。歡迎把顯示卡、發行版、桌面環境和效果[回饋到 Issues](https://github.com/Horace-Maxwell/Horosa-Linux/issues)。

**怎麼切換介面語言？**
右上角「設定」裡切換顯示語言：简体、繁體、English、日本語 四檔，選單列和系統對話框跟著一起換。

**想讓它打開得更快？**
在選單「星闕」裡勾上「關閉視窗後在背景待命」。之後關窗只是把視窗藏起來，再點圖示立刻回到剛才那一頁，不用重新啟動。待命期間背景服務仍佔記憶體；兩小時沒人叫、或裝了新版，它會自己退出。要當場退出用 Ctrl+Q。

**盤面上的漢字都是方框？**
系統裡沒有中文字型（星闕會提醒一次）。裝上 Noto CJK 後重新開啟即可，命令見下一條。

**中文字形像日文、或者切換頁籤很慢？**
星闕會把介面裡的蘋方、宋體等字型自動對應到本機的中文字型，簡體介面用大陸字形。如果系統裡一款簡體中文字型都沒有，WebKit 只能逐字兜底，既慢又可能挑中日文字形。裝上 Noto CJK 即可（Ubuntu / Debian：`sudo apt install fonts-noto-cjk`；Fedora：`sudo dnf install google-noto-sans-cjk-fonts google-noto-serif-cjk-fonts`；Arch：`sudo pacman -S noto-fonts-cjk`；openSUSE：`sudo zypper install google-noto-sans-sc-fonts`）。

**升級會刪掉我的資料嗎？**
不會。更新只替換程式和執行環境，命盤、事盤與設定都在應用資料目錄裡。

**能和 macOS / Windows 版互通資料嗎？**
能。用「全量備份」匯出，再在另一台機器上匯入即可。

**Linux 版和 macOS 版功能一樣嗎？**
一樣，同一套原始碼、同一版本號；差異只在系統整合層面，見[第五節](#五linux-版說明)。

---

## 十、許可與第三方

- **本專案**：[AGPL-3.0-only](LICENSE)。
- **法律與隱私**：服務條款 / 隱私政策 / 安全說明 / 網路說明 / 開源聲明，見 [app/docs/legal](app/docs/legal/)（中英雙語）。
- **第三方**：完整清單與授權條款全文見 [THIRD_PARTY_NOTICES.md](app/THIRD_PARTY_NOTICES.md)。
  - vendored 傳統術數計算引擎：部分上游聲明 MIT（授權條款全文在對應 `app/Horosa-Web/vendor/*/LICENSE` 保留）；部分上游未聲明許可，單獨標註、不擅自假定為任何開源許可。
  - 天球座標參考資料 d3-celestial（BSD 3-Clause；星座線 / IAU 邊界 / 中國三垣派生）。
  - flatlib（改寫版）。
  - Swiss Ephemeris（`pyswisseph`）。
  - Linux 執行環境另含 [python-build-standalone](https://github.com/astral-sh/python-build-standalone)（Python 軟體基金會許可等）與 [Eclipse Temurin](https://adoptium.net/) JRE 17（GPLv2 + Classpath Exception）。

---

## 十一、致謝

星闕的源流不能忘。最早的星闕 Horosa 由**鄭大哥**一手建立，**荀爽-Herakleios** 參與輔助設計，並把相關 App 與 Web 公開出來，後來者才有得研究、學習與延展。本 Linux 版建立在他們搭好的星闕體系、術數工作流與公開分享精神之上，也建立在 macOS 版的全部工作之上。

特別感謝 [kentang2017](https://github.com/kentang2017) 長期公開的傳統術數 Python 專案 —— 星闕接入或適配了其中多項計算引擎；已聲明 MIT 的上游在 [`THIRD_PARTY_NOTICES.md`](app/THIRD_PARTY_NOTICES.md) 與對應 vendored 目錄保留授權條款，未找到明確開源聲明的專案則單獨標註、避免混同。感謝 Horosa Skill issue 裡呼籲 Linux 支援、貢獻 Linux 建置地基的朋友們，也感謝每一位持續測試、回饋、修復，推動星闕變得更完整的人。

---

## 十二、文件與入口

- Linux 適配層機制：[linux-adaptations/README.md](linux-adaptations/README.md)
- 維護規則（人與 AI 代理）：[AGENTS.md](AGENTS.md)
- 上游 macOS 版：[Horosa-MacOS](https://github.com/Horace-Maxwell/Horosa-MacOS)
- 應用原始碼：`app/Horosa-Web/` —— 前端 `astrostudyui`，後端 `astrostudysrv` 與 `astropy`，vendored 引擎 `vendor`
- 社區文件：[CONTRIBUTING.md](app/CONTRIBUTING.md) · [SECURITY.md](app/SECURITY.md) · [SUPPORT.md](app/SUPPORT.md) · [CODE_OF_CONDUCT.md](app/CODE_OF_CONDUCT.md)

---

## 作者的其他專案

- **[星闕 Horosa · macOS 版](https://github.com/Horace-Maxwell/Horosa-MacOS)**：本儲存庫的上游，簽章公證的 Apple Silicon 桌面版
- **[星闕 Horosa · Windows 版](https://github.com/Horace-Maxwell/Horosa-Windows)**：同一套功能的 Windows 桌面版
- **[Horosa Skill](https://github.com/Horace-Maxwell/horosa-skill)**：星闕術數 Skill，讓 AI 直接呼叫星闕的排盤引擎（支援 Linux）
- **[星闕 Horosa · Apple Watch 版](https://apps.apple.com/app/id6812405168)**：黃曆、八字、六壬、奇門、六爻，全部在手錶上離線計算，不需要 iPhone；App Store 免費下載（中國大陸區暫未上架）
- **[星闕 3D · Meta Quest 版](https://github.com/Horace-Maxwell/Horosa-3D)**：把天文館、3D 星盤與主限法天球帶進 Meta Quest 頭顯，全部在頭顯本機計算、斷網可用；已上架 Meta Horizon Store
- **[星闕 Horosa 手機版 · Mac 適配](https://github.com/Horace-Maxwell/Horosa-PhoneAPP-Mac)**：參考荀爽所發的星闕手機 App 做的 Mac 適配，請不要忘記爽哥和所有開發團隊人員的貢獻
- **[FactPack](https://github.com/Horace-Maxwell/factpack)**：個人每日新聞簡報助手
- **[UI-Studio](https://github.com/Horace-Maxwell/UI-Studio)**：從調研到交付的完整介面設計流程

---

## Star History

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=horace-maxwell/horosa-linux&type=Date&theme=dark" />
  <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=horace-maxwell/horosa-linux&type=Date" width="100%" />
</picture>

<sub>[star-history.com](https://star-history.com/#Horace-Maxwell/Horosa-Linux&Date)</sub>
