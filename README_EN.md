<div align="center">

[简体中文](README.md) · [繁體中文](README_ZH_HANT.md) · **English** · [日本語](README_JA.md)

# Horosa · Linux Edition

### An all-in-one desktop workstation for Chinese and Western divination arts — on Linux

26 techniques, offline charts, timing and AI analysis. *地表最强全能玄学术数 Linux 工作站*

[![License](https://img.shields.io/github/license/Horace-Maxwell/Horosa-Linux?style=for-the-badge&color=9a7536)](LICENSE)
[![Release](https://img.shields.io/github/v/release/Horace-Maxwell/Horosa-Linux?style=for-the-badge&label=release&color=15130f)](https://github.com/Horace-Maxwell/Horosa-Linux/releases/latest)
[![Platform](https://img.shields.io/badge/Linux-x86__64%20%C2%B7%20arm64%20%C2%B7%20glibc%202.35%2B-15130f?style=for-the-badge&logo=linux&logoColor=white)](https://github.com/Horace-Maxwell/Horosa-Linux/releases/latest)
[![Build](https://img.shields.io/github/actions/workflow/status/Horace-Maxwell/Horosa-Linux/build-linux.yml?branch=main&style=for-the-badge&label=build)](https://github.com/Horace-Maxwell/Horosa-Linux/actions/workflows/build-linux.yml)

[![AppImage · deb · rpm](https://img.shields.io/badge/package-AppImage%20%C2%B7%20deb%20%C2%B7%20rpm-1f6feb?style=flat-square)](https://github.com/Horace-Maxwell/Horosa-Linux/releases/latest)
[![Upstream](https://img.shields.io/badge/upstream-macOS%20v3.18.0-8a8270?style=flat-square)](UPSTREAM.json)
[![MCP](https://img.shields.io/badge/AI-MCP%20%C2%B7%20CLI%20%C2%B7%20REST-8a8270?style=flat-square)](#mcp)
[![Stars](https://img.shields.io/github/stars/Horace-Maxwell/Horosa-Linux?style=flat-square)](https://github.com/Horace-Maxwell/Horosa-Linux/stargazers)

**[⬇️ Download](#4-download--install)** · **[🖼 Screenshots](#screenshots)** · **[📚 Features](#3-whats-inside)** · [🐧 Linux vs macOS](#5-about-the-linux-edition) · [🤖 Use with AI](#mcp) · [📜 All releases](https://github.com/Horace-Maxwell/Horosa-Linux/releases)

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
12. [Documentation & Entry Points](#12-documentation--entry-points)

---

## 1. What Horosa Is

Horosa is a desktop workstation for metaphysics and divination that puts almost every traditional art inside a single application. Western astrology (natal charts, the full timing chain, relationship charts) sits next to the Chinese systems (Bazi, Ziwei, Qimen, Liuren, Taiyi, Liuyao, Feng Shui, Qizheng Siyu), Vedic astrology, Hellenistic astrology, Hamburg-school quantitative charts, Tarot, geomancy and more — with built-in multi-LLM AI analysis on top.

The goal: **stop hopping between a dozen single-purpose web chart calculators, and never hand-assemble the Python / Java / ephemeris runtime underneath.** Download one package, open a finished app; charting works offline.

**This repository is the Linux distribution of Horosa.** It is the same source and the same version number as the [macOS edition](https://github.com/Horace-Maxwell/Horosa-MacOS), plus a Linux adaptation layer (system paths, port probing, notifications, file manager, menu bar and shortcuts, platform wording in the interface, runtime layout) and the packaging that produces the AppImage, deb, rpm and the Linux runtime.

- **Current version**: 3.18.0 (runtime `3.18.0-runtime2`), tracking the macOS releases
- **Platform**: Linux x86_64 and arm64 (aarch64), glibc 2.35+ (Ubuntu 22.04 / Debian 12 / Fedora 37 and newer), WebKitGTK 4.1
- **Packages**: AppImage (any distribution) · deb (Ubuntu / Debian / Mint) · rpm (Fedora / openSUSE)
- **Interface languages**: English · Simplified Chinese · Traditional Chinese · Japanese
- **License**: AGPL-3.0-only

### Interface languages

Horosa's interface is available in Simplified Chinese, Traditional Chinese, English and Japanese. Switch in **Settings** at the top of the page; the change applies immediately and is remembered.

- **Choose while installing**: the one-line installer asks for a language first. If you open a package directly, the first launch follows the system language, and the buttons in the top-right corner of that screen change it at any time.
- **Everything switches**: buttons, notes, chart labels, the right-hand tabs and the help manual, as well as the window menu bar, system dialogs, and the launch, Preferences and Diagnostics windows.
- **Glyphs follow the language**: the same Chinese character is drawn differently in mainland China, Taiwan and Japan; each interface uses the local form when a matching font is installed.
- **Terms follow the English literature**: each technique uses the names established in English books and scholarship (for example, the Eight Gates in Qimen and Taiyi, and the Four Prognostications in Liuren), with one rendering per term within a technique. The help manual includes a Chinese–English glossary.
- **Sources stay in the original**: quotations from the classics, historical entries and personal names appear as written, and the masters' seals keep their Chinese characters.

### Screenshots

<p align="center"><img src="app/docs/assets/tour.gif" alt="A tour of six Horosa workspaces: Western astrology, Bazi, Zi Wei, Qimen, Liu Ren and the Three Arts (sample charts)" width="900" /></p>

<table>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/en/astrology-dark.webp"><img src="app/docs/assets/screenshots/en/astrology-light.webp" alt="Astrology (Western natal chart)" /></picture><br/><sub><b>Astrology (Western natal chart)</b> — time, place and school presets on the left, the wheel in the centre, and Info / Aspects / Planets / Classical tabs on the right (more under ⋯), with a pattern overview of the chart ruler, mutual receptions and receptions.</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/en/bazi-dark.webp"><img src="app/docs/assets/screenshots/en/bazi-light.webp" alt="Bazi" /></picture><br/><sub><b>Bazi</b> — simple / detailed / classical plates with ten gods and hidden stems, five-element strength, structure and useful god; major luck, annual, monthly and daily periods linked layer by layer.</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/en/ziwei-dark.webp"><img src="app/docs/assets/screenshots/en/ziwei-light.webp" alt="Ziwei (Purple Star astrology)" /></picture><br/><sub><b>Ziwei (Purple Star astrology)</b> — the twelve-palace chart with Sihua flying lines; basic info, four pillars and major limits on the right, plus Periods, Patterns and Reference tabs.</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/en/vedic-dark.webp"><img src="app/docs/assets/screenshots/en/vedic-light.webp" alt="Vedic astrology (Jyotish)" /></picture><br/><sub><b>Vedic astrology (Jyotish)</b> — the chart in South Indian style (North and East Indian styles and D1–D60 divisional charts can be chosen), Vimshottari and other dashas level by level, with Varga / Panchanga / Dasha / Planets tabs (more under ⋯).</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/en/directions-dark.webp"><img src="app/docs/assets/screenshots/en/directions-light.webp" alt="Forecasting · primary directions" /></picture><br/><sub><b>Forecasting · primary directions</b> — method, arc, house system, time key and direct / converse in one toolbar; every direction listed with its age and date, and a right-hand column that reaches the 30-plus other timing techniques.</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/en/planetarium-dark.webp"><img src="app/docs/assets/screenshots/en/planetarium-light.webp" alt="Planetarium" /></picture><br/><sub><b>Planetarium</b> — ground-observer and celestial-sphere modes, a real-time sky with obliquity and sidereal time, and a body list with altitude and azimuth; click a body for its coordinates and rise / transit / set times.</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/en/sanshi-dark.webp"><img src="app/docs/assets/screenshots/en/sanshi-light.webp" alt="San Shi United" /></picture><br/><sub><b>San Shi United</b> — Taiyi, Liuren and Qimen on one screen: the four lessons and three transmissions set inside the nine-palace plate, with Overview / Taiyi / Liuren / Qimen / Ziwei Sihua tabs.</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/en/qimen-dark.webp"><img src="app/docs/assets/screenshots/en/qimen-light.webp" alt="Qimen Dunjia" /></picture><br/><sub><b>Qimen Dunjia</b> — the hour-based rotating plate with intercalation; stars, doors, deities and stems in nine palaces; Overview / Shen Sha / Eight Palaces tabs on the right (more under ⋯).</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/en/liuren-dark.webp"><img src="app/docs/assets/screenshots/en/liuren-light.webp" alt="Da Liuren" /></picture><br/><sub><b>Da Liuren</b> — heaven and earth plates, four lessons, three transmissions and the twelve generals; Patterns / Info / Bi Fa / Reference tabs on the right (more under ⋯).</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/en/liuyao-dark.webp"><img src="app/docs/assets/screenshots/en/liuyao-light.webp" alt="Liuyao (Najia)" /></picture><br/><sub><b>Liuyao (Najia)</b> — cast by time, yarrow stalks, at random or by hand, among other methods; original / changed / hidden hexagrams with Shi-Ying, six relations and six beasts line by line; Overview / Hexagram Setup / Judgment tabs (more under ⋯).</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/en/classics-dark.webp"><img src="app/docs/assets/screenshots/en/classics-light.webp" alt="Classics" /></picture><br/><sub><b>Classics</b> — an offline library of 186 classical works on the arts, browsed by discipline, each with its period, author, completeness and base edition, shown as covers or a catalogue; search by title or full text.</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/en/almanac-dark.webp"><img src="app/docs/assets/screenshots/en/almanac-light.webp" alt="Almanac" /></picture><br/><sub><b>Almanac</b> — a month grid with lunar dates, solar terms and day pillars, with Lunar Calendar, Traditional Almanac, Tong Shu date selection and Date Studio tabs.</sub></td>
</tr>
</table>

<div align="center">
<picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/en/navigation-dark.webp"><img src="app/docs/assets/screenshots/en/navigation-light.webp" alt="Navigation overlay" width="900" /></picture>
<p><em>Navigation overlay — Charts & Forecasting, Yi & San Shi, and Tools grouped together, with search and recents.</em></p>
</div>

<sub>Screenshots were taken on macOS; the Linux edition has the same interface, with window decorations from your desktop environment.</sub>

---

## 2. Technology Stack

| Layer | Technology | Notes |
| --- | --- | --- |
| Desktop shell | **Tauri 2 (Rust) + WebKitGTK 4.1** | Native shell: lifecycle / windows / runtime bootstrap / update checks / zoom persistence |
| Frontend | **React 17 + UMI 3 + TypeScript / JS**, Ant Design | D3 chart drawing, Three.js 3D, ECharts maps |
| Backend (business) | **Java 17 / Spring Boot 2.7** (multi-module Maven) | Core astrology and Chinese-method services; the runtime ships a jlink-trimmed JRE 17 with a CDS archive |
| Backend (computation) | **Python 3.12** (python-build-standalone) | Wraps Swiss Ephemeris (`pyswisseph`) + flatlib (modified) + vendored traditional-method engines; CherryPy REST |

The shell starts the Java and Python backends from the runtime on dynamically allocated ports and renders the interface in its WebView. Ephemerides and the classics library ship inside the runtime, so charting and timing need no network. The runtime (`horosa-runtime-linux-x64.tar.gz`, about 650 MB, 1.5 GB unpacked) is downloaded, verified and installed into your user directory on first launch.

---

## 3. What's Inside

The navigation groups every module under three headings: **Fate (命)** — charts and timing, **Divination (卜)** — the Yi and the Three Formulae, and **Tools (工具)**. Module names map one-to-one onto the tabs inside the app.

### Fate (命) · Charts & Forecasting

The strength of this layer is continuity: read a natal chart, walk it forward through time, then bring in a second person — all on the same surface.

#### Astrology (Western natal chart)
- Tropical / sidereal natal charts; chart parameters on the left, a D3 wheel in the center, multi-tab details on the right.
- **One-click school presets** (plus custom): Brennan / Valens / Ptolemy / Dykes / Houlding / Zoller — each preset sets zodiac, house system, bounds and triplicities together; the default Brennan preset is the zero-regression baseline.
- **Zodiacs**: tropical plus many sidereal ayanāṃśas (mainstream Indian family / true-star calibrated / Western sidereal / galactic / historical Babylonian + epochs).
- **House systems**: Whole Sign, Alcabitius, Koch, Porphyry, Equal, Meridian, Sunshine, Pullen SD/SR, APC, Whole Sign from the Part of Fortune, and more.
- **Bounds**: Egyptian (default) / Ptolemaic / Lilly. **Triplicities**: Dorothean (default) / Ptolemaic / Ptolemaic water variant.
- **Classical parameters** (the "Classical" tab): sect, out-of-bounds, planetary joys, hayz, feral, lunar mansions, Thema Mundi, derived houses, eminence, klimata.
- **Right-hand tabs**: Info / Aspects / Planets (+ Hellenistic Lots) / Classical / Possibilities / Patterns / Egyptian.
- **3D chart** (Three.js, same data source as the 2D wheel), **astro-map / astrocartography (ACG)** with map point picking.
- **AI / storage**: the bottom quick dock jumps to each timing technique; multiple snapshot types; save as a chart record, add notes.

#### Forecasting (the directions hub)
- **Primary directions**:
  - **Methods (arc algorithms)**: Ptolemy (semi-arc proportion, default) / Alcabitius / Meridian / Porphyry / Equal (ecliptic) / Equal (hour circle) / Placidus / Regiomontanus / Campanus / Topocentric / Morinus / Horizontal / Koch / Along-Ecliptic / Edmund Jones and more, each implemented from its geometric definition; where the two readings really differ, a method is offered as "(improved)" (strict spherical geometry, default) and "(classic)" (the traditional program convention).
  - **Direction types**: in zodiaco (default) / in mundo (each method's own mundane position, with mundane meridian / horizon parallels and rapt parallels) / field plane.
  - **Point and direction settings**: aspect side, ignore significator / promissor latitude, traditional converse, lunar parallax, true position, aspect-point latitude (five modes), date year length, fixed-star promissors; settings with no effect in the current combination are greyed out with the reason.
  - **Motion**: direct / converse / both; **promissors**: antiscia / terms (bounds).
  - **Time keys (38)**: Ptolemy (default), Naibod, Cardano, Umar, Wöllner, Plantiko, true solar arc, Simmonite, Kepler, Brahe, ascendant-arc / vertical-arc timing and more, each implemented from its definition, plus 7 "(classic)" traditional variants.
- **Other timing techniques** (each on its own sub-page or tab): solar arc, Firdaria, profections, solar return, lunar return, decennials, decennial segments, zodiacal releasing, planetary ages, Vedic progressions, Jaynes secondary progressions, planetary arc, Persian directions, the 129-year system, Balbillus, triplicity lords, key points, lunar-phase progressions, other returns, prenatal syzygy, the secondary-progression hub, return timeline, distributions, age-point, the ephemeris, evolutive directions (Néroman, logarithmic time scale), the direction figure (Bezza, mundane motion under the true solar arc with contacts), diurnal profections (Jay, RAMC +30° per year) and the double zodiac (Michon, tropical / sidereal superpositions in five harmonic families).

#### Bazi (Four Pillars)
- Four-pillar charting runs on the frontend's local engine; ten gods, five-element strength, stem and branch readings on two layers.
- **School selector for interpretation**: classic synthesis (default) / support-restrain / pattern / seasonal adjustment / disease-remedy / blind school / Nayin classical.
- **Reading layers**: life-palace numerology, five-element prosperity, patterns (regular / variant / miscellaneous), three schools of useful god (support-restrain / pattern / seasonal adjustment + disease-remedy / mediation), monthly commander, complete Shensha, nominal / actual age, blind-school structure, Nayin classical plate.
- **Timing**: major luck / annual / monthly / daily / hourly / minor luck (Cartesian combinations of several period levels); the Shensha panel follows the selected period.
- **Calibre options**: life-palace method (including the Xingming method, which places the body palace at You), solar terms (as computed, or shifted by latitude), how the birth time is compared with a solar-term boundary (the corrected birth time, or the absolute moment of birth), how the Jianlu and Yangren patterns are set, and how the trigrams are paired with the stems.

#### Ziwei (Purple Star astrology)
- Twelve-palace natal chart (default output is byte-for-byte stable; any variant switch runs the frontend's local engine as a second path).
- **Sihua (four transformations) schools**: common Feixing (default base table) / Quanshu lineage / Zhongzhou school / Northern school · general Feixing / Feixing school / Tou school.
- **Divergence switches**: major-limit span, Tianma basis, star set, three plates, Tianshang / Tianshi (fixed / yin-yang swap), leap month, late Zi hour, year boundary, Huo / Ling (triple-harmony / Southern school), Kong / Jie naming.
- Heaven / Earth / Human plates, localized patterns (with verdicts / sources / breaking conditions), a long-life label layer.
- On the Earth and Human plates, the life lord either stays with the Heaven plate (default) or is re-derived from that plate's life palace.
- **Timing (luck periods)**: major limit / annual (incl. minor limit) / monthly / daily / hourly; stacked Sihua cards up to 3 layers (self-transformation only when no period is selected).

#### Qizheng (Qizheng Siyu / Guolao)
- The 28-mansion degree system + the seven governors (Sun, Moon, Mercury, Venus, Mars, Jupiter, Saturn) + the four remainders (Rahu / Ketu / Ziqi / Yuebei).
- **Two engines**: Horosa's own / Kinastro (Qizheng). **Mansion degree systems**: true sidereal / classical tables / equatorial tropical.
- Dignities, transformations, true / mean nodes, Yuebei true / mean apogee, exaltation degrees, time-telling star by true solar time, mean solar time or clock time.
- **Major limits**: Dongwei (co-rotation) / Yumao (classical progressive). Natal and annual Shensha. Three plate views (ring major-limit plate / curated plate / Qizheng diagram).

#### Vedic astrology (Jyotish)
- North / South / East Indian chart styles with clockwise / counter-clockwise mirroring; many house systems and the same ayanāṃśa family as the Western module.
- **Vargas**: D1 Rashi … D60 (mainstream divisional charts + a divisional grid).
- **Dashas**: Vimshottari (default, 120 years) + Yogini (36) / Ashtottari (108) / KP (180); mahadasha / antardasha / third-level sub-periods; Naisargika natural dasha.
- Automatic Yoga detection, 27 Nakshatras, Shadbala, Ashtakavarga, Vimsopaka, KP (true Placidus system with corrections), Tajika / Argala / Gochara, Muhurta / Choghadia electional timing, octants, six-seat progressions, multi-school toolkits.

#### Auxiliary charts
- **Quantitative / Hamburg school**: four schools = classic / pure / Uranian (American symmetrical) / cosmobiology; 90° (or 45°) dial (22 dial bases), midpoint trees, midpoint aspects, midpoints in right ascension / declination, a formula solver with a focus factor, six-house frames, graphic ephemeris, trans-Neptunian points (TNPs), a secondary-progression layer, rectification, cosmogram.
- **Hellenistic**: the thirteen-division chart (13th harmonic; bounds / Arabic parts).
- **Twelfth-parts, astrocartography / relocation chart, harmonic charts (N-th), Draconic chart, horary charts (five schools), electional charts, mundane charts.**

#### Relationship charts
- Comparison (bi-directional aspects / midpoints / antiscia) / composite (a third chart from midpoints) / synastry (inner and outer rings) / time-space midpoint / Marks chart, plus quantitative relationship scoring.

#### Numerology (Shushu)
- Shaozi Shenshu / Tieban Shenshu (the "hooking" method + major luck) / Guigu Fendingjing (two-headed pincers) / Beiji Shenshu / Nanji Shenshu / Chunzi Shu / Shaozi Canping Shu (golden lock and silver key) / Heluo Lishu (pre- and post-heaven trigrams with line texts).

#### Other (Fate)
- Yanqin / Wanhua Xianqin (three palaces / star-bird / devouring); Cetian Feixing (18 stars, two schools: book method / original method).

### Divination (卜) · The Yi and the Three Formulae

The Yi and the Three Formulae are more than independent tabs: San Shi United is a genuinely working integrated surface.

#### San Shi United (the Three Formulae together)
- Qimen + Taiyi + Liuren presented on one surface, **same input, same result and same rich display** as each standalone page.
- Quick tabs: Overview / Taiyi / Liuren / Qimen (right-hand rich display aligned with the standalone pages); every school option matches the standalone page (local Qimen plate methods of each lineage, monthly-formula plate setting, Taiyi time basis).

#### Qimen Dunjia
- Plate-setting methods (intercalation / split-and-supplement / Maoshan / no-leap / yin-plate by number); plate styles (rotating / flying / hybrid); hour / day / month / year formulae; void and post-horse (day / hour); duty envoy.
- Useful-god selection (basic + lookup + generation/control classes); eight-palace panel.

#### Da Liuren
- Four lessons, three transmissions + the 64 lesson classics (lesson bodies).
- Five noble-person methods, three monthly-general schools, three day/night divisions, harm-involvement selection (with boundary conventions), major patterns, minor situations, Bifa (a 64-lesson matching library), a Qizheng Siyu sub-page.
- **AI / storage**: school-aware mounted snapshots (with export supplements).

#### Liuyao (Najia hexagrams)
- A full-layer engine; **school presets + custom**: general / Zengshan Buyi · Yehe / Bushi Zhengzong / Yiyin / Shao Weihua's new school / blind school / custom.
- Casting methods: coins / yarrow stalks / time (Meihua) / numbers / manual; verdict settings (question type / monthly break / earth long-life / changing-line range / hexagram body / flying-hidden / changed-hexagram installation / Shensha / six beasts / year boundary); original / nuclear / changed / inverse / reversed hexagrams.

#### Taiyi (Taiyi Shenshu)
- Accumulated years for the reckoning deity (several classical constants); plate styles (hour / year / month / day / minute reckoning + fate-method layouts); host–guest reckoning geometry (default / plus one palace / without); pattern win-lose; field allocation; the deities' reckonings (several numerical classes).
- **School overlay layer** (multi-axis switches, derived purely on the frontend); fate-method specialization; major and minor limits. Palace highlighting + pattern lines + click-through panels.

#### Solstices & Equinoxes (solar-term chart)
- The 24-solar-term chart + tropical / sidereal planetary positions + solar-term times.

#### Feng Shui
- **Two families, eight schools**: floor-plan residential (Naqi plate method / Bagua residential method); compass-based Liqi charting (Bazhai · Da Youmian / Xuankong Feixing / Sanhe · twelve-stage water method / Jinsuo Yuguan / Qiankun Guobao / Zibai Feixing).
- Advanced Xuankong (replacement trigram with inclined facing / city gate / seven-star robbery / monthly stars); period / sitting-facing / annual & monthly / water mouth / sitting trigram / fate.

#### Other (Divination)
- **Mansion divination** (28 / 27 lunar mansions + mansion lord + Nayin), **Tongshe method** (four images mapped onto the eight trigrams), **Huangji Jingshi / Huangji Guice** (four casting methods + a time-space plate), **Wuzhao** (five plate methods + five division methods), **Taixuan** (the 81 heads of the Taixuan Jing with stalk casting + reading depth), **Jingjue**, **Shenyishu**.
- **Feigong** (flying-palace charting), **Xiaochengtu** (the Great Derivation yarrow method, two- / three-division variants), **Xiao Liuren** (palm six-deity method).
- **Jinkou Jue** (several schools): noble-person systems / monthly-general replacement / plate styles; five movements and three movements / patterns / four-position generation and control / useful gods / Shensha / timing / earth division / void / Nayin.
- **Geomancy (astrological geomancy)**: the sixteen figures in a shield chart (four mothers, four daughters, four nieces + judge + reconciler + two witnesses) / figures in houses / astrological house assignment / perfection and companionship. **Several schools** (classical house assignment / planetary resonance / modern synthesis / Arabic sand divination / Indian dice divination / Sikidy / Hakata); scope L0–L4 / zodiac (classical / planetary) / casting (random / reproducible time seed / manual seed); figure-by-figure meanings.
- **Tarot**: **many decks** (the core four + BOTA / Wirth / Egyptian / Etteilla / Lenormand 36 / Grand Tableau / Kipper 36 / Sibilla 52 / playing cards 52 / Visconti / Minchiate 97); **many spreads**; reading methods (yes-no / quintessence / life card / year card / counting chains / composite narrative); variants A/B/C / reversals / one seed gives the same result across schools.

### Tools (工具) · Workbenches

#### AI Analysis
- **Multi-LLM access**: OpenAI / DeepSeek / Anthropic / Gemini / OpenRouter / Ollama (local) / Moonshot (Kimi) / Zhipu / SiliconFlow / Groq / xAI / any custom OpenAI-compatible endpoint.
- **Thinking / reasoning levels** (off / low / medium / high / xhigh / max), mapped per protocol family (Anthropic thinking budget / OpenAI reasoning effort / Gemini thinking config); vision-capable models are detected automatically.
- Streaming chat (SSE, stoppable) + conversation history + a materials library (RAG: chunking / vector embeddings / retrieval / keyword + vector re-ranking).
- **Technique mounting**: every chart-type and case-type technique, plus techniques castable from a casting time; one click mounts them all.
- **Structured export**: filter sections by technique / tab; md / html / json / csv / pdf / docx.

#### Planetarium
- Real-time 3D sky on Three.js. **Pure astronomy**: it borrows only the house frame and applies no sidereal (precession) offset.
- Sun, Moon, planets + lunar nodes + planetary tracks; Chinese asterisms (the 28 mansions in four symbols / the three enclosures / the Big Dipper / asterisms / the Milky Way, always on their real stars); the 88 Western constellations + IAU boundaries + star names; four coordinate grids (horizon / equatorial / ecliptic / mansion degrees); scale overlays; poles and the precession circle / the analemma; magnitude filter (1.0–6.5, default 4.0); click to read coordinates / angular-distance measurement / rise, transit and set times (Bennett atmospheric refraction).

#### Almanac
- Lunar calendar dates / 24 solar terms / date selection / suitable and unsuitable activities.

#### Database
- A built-in catalog of high-confidence celebrity charts (tens of thousands of A/AA-rated birth records), fully offline with sub-second search: keyword / sign / gender / birth year / rating / category filters and sorting.
- Each entry shows a zodiac wheel (counter-clockwise, increasing longitude), life events and category tags; **one click adds it to chart management** — import any celebrity into your local chart library and cast it directly on the astrology / Bazi / Ziwei pages.

#### History of Chinese Metaphysics
- Built on public-domain classics (the Twenty-Four Histories, the Taiping Guangji and others): a compilation of figures, stories, the lineages of the arts and celestial-event records (thousands of events and tens of thousands of observations).
- An offline historical map of China + a force-directed relationship graph + a chronological timeline, searchable by dynasty / discipline / person; any historical moment can be sent straight into a chart, with the original classical text available for cross-checking.

#### Classics
- An offline library of 186 classical works on the arts (about 1,700 fascicles, 6.6 million characters). Each work lists its author and period, how complete it is, its base edition and the source of the digital text. Browse it as a bookshelf or a catalogue; books you have opened appear under "Continue reading".
- The reader shows a fascicle → section outline, keeps interlinear notes and verses laid out as in the original, and links each page number to the scanned base text. Persons, books and terms are marked; you can highlight, annotate and keep notes, and search the whole library or one book.
- Send any passage to AI analysis as a reference, cited by paragraph number and source (short form, GB/T 7714 or academic footnote), or send a verdict you read straight to Verify.

#### Verify
- Turn a verdict, from the classics or your own, into a claim — a chart condition and a life outcome — and test it against the built-in celebrity database. Try it on 60 people first to check the criteria, then run the full set.
- The result is stated in plain words, with the risk ratio and its 95% interval, an exact test's p-value against a fixed threshold, a forest plot by data rating, sex and birth decade, and an evidence chain from casting to verdict that you can recompute step by step.
- A claim is locked before its first full run, so the criteria are fixed before you see the result; later edits are saved as new versions and kept on record. Changes can be undone, and deleted claims go to a recycle bin.

#### Reference
- Trigram imagery / the twelve chained palaces / quick Bazi rule lookups; a true-solar-time calculator.

### Cross-technique capabilities

- **Local storage**: chart records and case records are saved locally (tags, snapshots, raw structured backend data), with JSON import / export and full state restore on reopen.
- **Chart notes** (memo), the charting configuration drawer (aspect selection / orbs / displayed bodies / chart components / chart distribution), and a small-tools drawer.
- **Command palette and shortcuts**: Ctrl+K opens a command palette that reaches every page, sub-page and main action; Ctrl+/ lists the keyboard shortcuts. The window menu uses the same command list.
- **AI that works the current page** (with Agent Actions on in AI analysis): the assistant can switch pages, change options and cast a chart when you ask; anything that would replace what you are looking at asks first, according to the approval level you set. Deleting, restoring, keys, permissions, import / export and installing updates are left to you.
- **Readable and reachable**: icon-only buttons are labelled, charts and canvases have text descriptions, the planetarium has a Body List, and pages can be used from the keyboard alone.

---

## 4. Download & Install

**One-line install (recommended):**

```bash
curl -fsSL https://raw.githubusercontent.com/Horace-Maxwell/Horosa-Linux/main/install.sh | sh
```

The script detects the CPU architecture and distribution, downloads the matching package from [Releases](https://github.com/Horace-Maxwell/Horosa-Linux/releases/latest) (deb on Debian / Ubuntu, rpm on Fedora / openSUSE, AppImage everywhere else), verifies its SHA-256, and installs it.

**It starts by asking for a language.** The first thing the script does is ask which language to use (English / 简体中文 / 繁體中文 / 日本語; the default is the system language, so pressing Enter is enough). From then on every message of the installation is in that language, and so is Horosa the first time it opens: both the screen that downloads the local runtime and the main window.

```text
Language · 语言 · 語言 · 言語
  1) English
  2) 简体中文
  3) 繁體中文
  4) 日本語
Enter 1-4 · 输入 1-4 · 輸入 1-4 · 1-4 を入力 [1]:
```

| To | Run |
| --- | --- |
| Install for the current user only, no administrator password (AppImage) | `curl -fsSL https://raw.githubusercontent.com/Horace-Maxwell/Horosa-Linux/main/install.sh \| sh -s -- --user` |
| See what it would do without changing anything | `… \| sh -s -- --dry-run` |
| Install a specific release | `… \| sh -s -- --version 3.18.0` |
| Set the language without being asked | `… \| sh -s -- --lang en` (or `zh-CN`, `zh-TW`, `ja`) |
| Ask nothing and follow the system language (scripts, CI) | `… \| sh -s -- -y` |
| Uninstall (charts and settings are kept) | `… \| sh -s -- --uninstall` |
| List all options | `… \| sh -s -- --help` |

Prefer not to pipe a script into sh? Download it with `curl -fsSLO https://raw.githubusercontent.com/Horace-Maxwell/Horosa-Linux/main/install.sh`, read it, then run `sh install.sh`. Or install by hand as described below.

**Language during setup:**

- **Installed with the one-line command**: the language chosen at the start applies throughout: the installer's messages, the first-launch screen and the main window. On an account that already uses Horosa, the default offered is Horosa's current language; choosing another one switches it.
- **Installed by double-clicking a deb / rpm / AppImage** (no install script involved): the **first launch** (the screen that downloads and installs the local runtime) follows the system interface language: Simplified Chinese systems get Simplified Chinese, Traditional Chinese systems (Taiwan, Hong Kong, Macau) get Traditional Chinese, Japanese systems get Japanese, everything else gets English. The lookup order is the usual one on Linux: `LANGUAGE` → `LC_ALL` → `LC_MESSAGES` → `LANG`.
- That screen has **简体中文 / 繁體中文 / English / 日本語** buttons in the top-right corner, so the language can be changed mid-setup; the choice carries into the main window. It can also be changed later in Settings.
- Existing users keep their current language after upgrading.
- The application-menu entry follows the system language too (Horosa, 星阙 or 星闕), and the description shown in GNOME Software and KDE Discover is available in all four languages.
- To force a language at launch (for packaging tests): `HOROSA_LANG=en` (or `zh_CN`, `zh_TW`, `ja`).

<table>
<tr>
<td width="50%"><img src="docs/screenshots/en/setup.png" alt="First launch on an English system" /><br/><sub>First launch on an English system; switch language in the top-right corner</sub></td>
<td width="50%"><img src="docs/screenshots/zh-CN/setup.png" alt="First launch on a Chinese system" /><br/><sub>First launch on a Chinese system</sub></td>
</tr>
</table>

**Manual download:** grab one of the desktop packages from **[Releases](https://github.com/Horace-Maxwell/Horosa-Linux/releases/latest)**. On first launch Horosa downloads and installs its local runtime (about 650 MB); after that it works offline.

`x64` in the file names is for Intel / AMD 64-bit computers (most desktops and laptops). On ARM computers (Raspberry Pi 4 / 5, ARM laptops, ARM cloud machines) replace `x64` with `arm64` in the commands below. Not sure? Run `uname -m`: `x86_64` means x64, `aarch64` means arm64.

**AppImage** (any distribution, no install):

```bash
chmod +x Horosa-Desktop-linux-x64.AppImage
./Horosa-Desktop-linux-x64.AppImage
```

The AppImage declares no dependencies: the system needs WebKitGTK 4.1 and GTK 3 (most desktop distributions have them; otherwise `sudo apt install libwebkit2gtk-4.1-0` on Ubuntu / Debian, `sudo dnf install webkit2gtk4.1` on Fedora, `sudo pacman -S webkit2gtk-4.1` on Arch, `sudo zypper install libwebkit2gtk-4_1-0` on openSUSE). It does not need libfuse2; where FUSE is unavailable (containers), run it with `--appimage-extract-and-run`.

**deb** (Ubuntu / Debian / Linux Mint):

```bash
sudo apt install ./Horosa-Desktop-linux-x64.deb      # uninstall: sudo apt remove horosa
```

**rpm** (Fedora / openSUSE):

```bash
sudo dnf install ./Horosa-Desktop-linux-x64.rpm                             # Fedora; uninstall: sudo dnf remove horosa
sudo zypper install --allow-unsigned-rpm ./Horosa-Desktop-linux-x64.rpm     # openSUSE; uninstall: sudo zypper remove horosa
```

**Requirements**: x86_64 or arm64 · glibc 2.35+ · WebKitGTK 4.1 (X11 or Wayland) · a Simplified Chinese font such as Noto CJK (charts keep Chinese terms even in the English interface) · about 2 GB of disk · 4 GB+ RAM recommended.

Before every release, the automated build installs these packages in clean environments of the distributions below, launches Horosa, waits for the first chart to be drawn, and checks that the background services stop when it quits:

| Distribution | deb | rpm | AppImage |
| --- | :-: | :-: | :-: |
| Ubuntu 22.04 | ✓ | | ✓ |
| Ubuntu 24.04 | ✓ (x64 · arm64) | | ✓ |
| Debian 12 | ✓ | | ✓ (arm64) |
| Debian 13 | ✓ | | |
| Fedora (latest) | | ✓ (x64 · arm64) | ✓ |
| openSUSE Tumbleweed | | ✓ | |
| Arch Linux | | | ✓ |

Distributions not in the table (Mint, Pop!_OS, Manjaro, EndeavourOS, Zorin, Kali…) work with the AppImage or with the package of the family they derive from, as long as they meet the requirements above.

---

## 5. About the Linux Edition

| | macOS | Linux |
| --- | --- | --- |
| Package | Signed, notarized offline `.pkg` | AppImage / deb / rpm shell + runtime downloaded on first launch |
| Runtime location | `/Users/Shared/Horosa` or the user directory | `~/.local/share/com.horacedong.horosa/runtime/current` |
| App self-update | Downloads and replaces in place | Notifies you; download the new package from Releases |
| Runtime updates | Incremental, in-app | After installing a new package, the matching runtime downloads on first launch |
| Open links / files | `open` | `xdg-open` |
| Notifications | Notification Center | `notify-send` (libnotify) |
| API key storage | Keychain | System keyring (GNOME Keyring / KWallet); without a keyring service, unencrypted in the app data directory |
| Shortcuts | ⌘-based | Ctrl-based: Command Palette Ctrl+K, New Ctrl+N, Save Ctrl+S, shortcut sheet Ctrl+/; hints in the interface and help are written the Ctrl way |
| Menu bar | System menu bar | In-window menu bar; Quit Ctrl+Q, Close Window Ctrl+W, Full Screen F11; its title follows the interface language |
| Keep ready after closing | — | Menu “Horosa → Keep Ready in Background After Closing”, off by default; when on, closing only hides the window and the next launch brings it straight back |
| Platform wording | Finder, this Mac, System Settings | File manager, this computer; permission and path hints describe Linux (in all four languages) |
| Classics plates / scan cache | `~/Library/Application Support/Horosa`, `~/Library/Caches/Horosa` | `~/.local/share/HorosaData`, `~/.cache/Horosa` (data that earlier versions wrote under `~/Library` is moved automatically) |
| Chinese and Japanese fonts | PingFang / Songti system fonts | Mapped automatically to the installed fonts (Noto CJK → Source Han → WenQuanYi and others), with the local glyph forms for each interface language |
| Report export to PDF | Laid out by the system web engine | Laid out by WebKitGTK; the text is vector, selectable and searchable too |
| Quit / logout | Background services stop with the app | Same; SIGTERM from logout, shutdown or `kill` is handled as a normal quit |

Features, chart results and import / export formats are identical to the macOS edition, so backups move freely between them.

**Data**: app data, charts and settings live in `~/.local/share/com.horacedong.horosa/` (honours `XDG_DATA_HOME`); logs are under its `logs/`. The optional Classics plate pack goes to `~/.local/share/HorosaData/`, the scan cache to `~/.cache/Horosa/`, and automatic backups to `Horosa Backups/` in your Documents folder. Uninstalling the package leaves your data in place.

**Known limits**: no in-place app self-update; API keys are encrypted with a master key kept in the system keyring (GNOME Keyring / KWallet), but stay unencrypted on systems without a keyring service; a few driver + Wayland combinations may show a blank window or rendering glitches (see [troubleshooting](#9-faq--troubleshooting)); the arm64 packages are built and launch-tested on ARM machines by the automated build but have no long-term field feedback yet; in the English interface text width depends on your system font, so a few buttons wrap onto two lines.

---

## 6. Build from Source

```bash
sudo apt install libwebkit2gtk-4.1-dev libxdo-dev libayatana-appindicator3-dev \
  librsvg2-dev patchelf file curl rsync patch rpm build-essential
# Node 18+ and Rust (rustup) are required; JDK 17 and Maven are fetched at pinned versions
git clone https://github.com/Horace-Maxwell/Horosa-Linux.git && cd Horosa-Linux
bash packaging/build_linux.sh          # outputs land in dist/
```

The build is native only (no cross-compiling): on an arm64 machine the outputs are named `…-linux-arm64.*`. `--skip-runtime` rebuilds only the desktop shell. Official packages are built on Ubuntu 22.04 in GitHub Actions so they run on glibc 2.35; a runtime built on a newer distribution is only suitable for that machine.

---

## 7. Repository Layout & Following macOS Releases

- `app/` — the complete source of a macOS release with the Linux adaptations applied (directly buildable); `UPSTREAM.json` records which tag.
- `linux-adaptations/` — `files/` (new Linux-only files), `wording.py` (rule-based rewrite of Mac-only wording in all four interface languages), `patches/` (one patch per modified file), `apply.sh` (idempotent apply / `--check`), `sync_from_mac.sh <tag>` (replace `app/` wholesale and re-apply), `regen_patch.py`.
- `packaging/` — build scripts and the distribution smoke test (`smoke_test.sh`).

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

**Stuck at "preparing local components" on first launch?** It is downloading the ~650 MB runtime. A dropped connection is picked up again by itself and nothing already downloaded is lost, even if you quit Horosa or restart the computer. Proxies set in the environment or in the desktop settings are used automatically. If no data arrives for 3 minutes it stops and offers to continue, to download with your browser, or to choose a file you already have.

**The download keeps failing, or this computer has no network?** Download `horosa-runtime-linux-x64.tar.gz` (`arm64` on ARM computers; do not unpack it) from the [3.18.0-runtime2 release page](https://github.com/Horace-Maxwell/Horosa-Linux/releases/tag/v3.18.0-runtime2) with a browser or on another computer, put it in this computer's Downloads folder and open Horosa: it is found and verified automatically. If it is somewhere else, use **Choose Downloaded File** on the page that reports the failed download. If it still does not work, export a diagnostics bundle from the menu; it records why each connection dropped.

**What does an update download?** After you install a newer package, Horosa checks the components already on this computer and downloads only the parts that changed.

**How do I change the interface language?** In Settings (top right), choose Simplified Chinese, Traditional Chinese, English or Japanese. The menu bar and system dialogs follow.

**Want it to open faster?** Tick “Keep Ready in Background After Closing” in the Horosa menu. Closing the window then only hides it, and the next launch returns to the same page at once instead of starting over. The background services keep using memory meanwhile; Horosa quits by itself after two hours unused or once a new version is installed. Ctrl+Q quits straight away.

**Chinese characters show as boxes?** No Chinese font is installed (Horosa tells you once). Install Noto CJK and reopen: `sudo apt install fonts-noto-cjk` (Ubuntu / Debian), `sudo dnf install google-noto-sans-cjk-fonts` (Fedora), `sudo pacman -S noto-fonts-cjk` (Arch), `sudo zypper install google-noto-sans-sc-fonts` (openSUSE).

**Blank window, flicker or rendering glitches?** Most common with some NVIDIA drivers on Wayland. On machines whose only GPU is an NVIDIA card with the proprietary driver, Horosa already applies the first switch below at startup; elsewhere, try:

```bash
WEBKIT_DISABLE_DMABUF_RENDERER=1 ./Horosa-Desktop-linux-x64.AppImage
```

If that does not help, try `WEBKIT_DISABLE_COMPOSITING_MODE=1` (disables hardware compositing; 3D views get slower). Both switches only work around driver problems: on a machine that renders correctly (measured on Intel + NVIDIA hybrid graphics, GNOME Wayland) they are not faster and make window resizing choppier, so they are not on for every machine. Set `HOROSA_GPU_WORKAROUND=0` to turn the automatic switch off. Please [report](https://github.com/Horace-Maxwell/Horosa-Linux/issues) your GPU, distribution, desktop and result.

**Chinese text looks Japanese, or switching tabs is slow?** Horosa maps the interface's PingFang / Songti fonts to the Chinese fonts installed on your system, using mainland forms in the English and Simplified Chinese interfaces. With no Simplified Chinese font at all, WebKit falls back glyph by glyph, which is slow and may pick Japanese glyph forms. Install Noto CJK (`sudo apt install fonts-noto-cjk` on Ubuntu / Debian, `sudo dnf install google-noto-sans-cjk-fonts google-noto-serif-cjk-fonts` on Fedora).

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

## 12. Documentation & Entry Points

- How the Linux adaptation layer works: [linux-adaptations/README.md](linux-adaptations/README.md)
- Maintenance rules (humans and AI agents): [AGENTS.md](AGENTS.md)
- Upstream macOS edition: [Horosa-MacOS](https://github.com/Horace-Maxwell/Horosa-MacOS)
- App source: `app/Horosa-Web/` — frontend `astrostudyui`, backends `astrostudysrv` and `astropy`, vendored engines `vendor`
- Community documents: [CONTRIBUTING.md](app/CONTRIBUTING.md) · [SECURITY.md](app/SECURITY.md) · [SUPPORT.md](app/SUPPORT.md) · [CODE_OF_CONDUCT.md](app/CODE_OF_CONDUCT.md)

---

## Other projects by the author

- **[Horosa for macOS](https://github.com/Horace-Maxwell/Horosa-MacOS)**: the upstream of this repository
- **[Horosa for Windows](https://github.com/Horace-Maxwell/Horosa-Windows)**: the same workstation for Windows
- **[Horosa Skill](https://github.com/Horace-Maxwell/horosa-skill)**: the Horosa engines as an agent skill your AI can call (Linux supported)
- **[Horosa for Apple Watch](https://apps.apple.com/app/id6812405168)**: almanac, Bazi, Da Liuren, Qimen and Liuyao computed offline on the watch
- **[Horosa 3D for Meta Quest](https://github.com/Horace-Maxwell/Horosa-3D)**: the planetarium, 3D charts and the primary-directions sphere on a Meta Quest headset, computed on the device and usable offline
- **[FactPack](https://github.com/Horace-Maxwell/factpack)** · **[UI-Studio](https://github.com/Horace-Maxwell/UI-Studio)**

---

## Star History

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=horace-maxwell/horosa-linux&type=Date&theme=dark" />
  <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=horace-maxwell/horosa-linux&type=Date" width="100%" />
</picture>

<sub>[star-history.com](https://star-history.com/#Horace-Maxwell/Horosa-Linux&Date)</sub>
