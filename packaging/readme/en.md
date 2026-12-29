<div align="center">

[简体中文](README.md) · [繁體中文](README_ZH_HANT.md) · **English** · [日本語](README_JA.md)

# Horosa · Linux Edition

### An all-in-one desktop workstation for Chinese and Western divination arts — on Linux

26 techniques, offline charts, timing and AI analysis. *地表最强全能玄学术数 Linux 工作站*

{{BADGES}}

**[⬇️ Download](#4-download--install)** · **[🖼 Screenshots](#screenshots)** · **[📚 Features](#3-whats-inside)** · [🐧 Linux vs macOS](#5-about-the-linux-edition) · [🤖 Use with AI](#mcp) · [📜 All releases]({{GH}}/releases)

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

**This repository is the Linux distribution of Horosa.** It is the same source and the same version number as the [macOS edition]({{MAC}}), plus a Linux adaptation layer (system paths, port probing, notifications, file manager, menu bar and shortcuts, platform wording in the interface, runtime layout) and the packaging that produces the AppImage, deb, rpm and the Linux runtime.

- **Current version**: {{VER}} (runtime `{{RT}}`), tracking the macOS releases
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

{{SHOTS}}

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

{{FEATURES}}

---

## 4. Download & Install

**One-line install (recommended):**

```bash
curl -fsSL https://raw.githubusercontent.com/{{REPO}}/main/install.sh | sh
```

The script detects the CPU architecture and distribution, downloads the matching package from [Releases]({{GH}}/releases/latest) (deb on Debian / Ubuntu, rpm on Fedora / openSUSE, AppImage everywhere else), verifies its SHA-256, and installs it.

**It starts by asking for a language.** The first thing the script does is ask which language to use (English / 简体中文 / 繁體中文 / 日本語; the default is the system language, so pressing Enter is enough). From then on every message of the installation is in that language, and so is Horosa the first time it opens: both the screen that downloads the local runtime and the main window.

{{PROMPT:1}}

| To | Run |
| --- | --- |
| Install for the current user only, no administrator password (AppImage) | `curl -fsSL https://raw.githubusercontent.com/{{REPO}}/main/install.sh \| sh -s -- --user` |
| See what it would do without changing anything | `… \| sh -s -- --dry-run` |
| Install a specific release | `… \| sh -s -- --version {{VER}}` |
| Set the language without being asked | `… \| sh -s -- --lang en` (or `zh-CN`, `zh-TW`, `ja`) |
| Ask nothing and follow the system language (scripts, CI) | `… \| sh -s -- -y` |
| Uninstall (charts and settings are kept) | `… \| sh -s -- --uninstall` |
| List all options | `… \| sh -s -- --help` |

Prefer not to pipe a script into sh? Download it with `curl -fsSLO https://raw.githubusercontent.com/{{REPO}}/main/install.sh`, read it, then run `sh install.sh`. Or install by hand as described below.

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

**Manual download:** grab one of the desktop packages from **[Releases]({{GH}}/releases/latest)**. On first launch Horosa downloads and installs its local runtime (about 650 MB); after that it works offline.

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
git clone {{GH}}.git && cd Horosa-Linux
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

**The download keeps failing, or this computer has no network?** Download `horosa-runtime-linux-x64.tar.gz` (`arm64` on ARM computers; do not unpack it) from the [{{RT}} release page]({{GH}}/releases/tag/v{{RT}}) with a browser or on another computer, put it in this computer's Downloads folder and open Horosa: it is found and verified automatically. If it is somewhere else, use **Choose Downloaded File** on the page that reports the failed download. If it still does not work, export a diagnostics bundle from the menu; it records why each connection dropped.

**What does an update download?** After you install a newer package, Horosa checks the components already on this computer and downloads only the parts that changed.

**How do I change the interface language?** In Settings (top right), choose Simplified Chinese, Traditional Chinese, English or Japanese. The menu bar and system dialogs follow.

**Want it to open faster?** Tick “Keep Ready in Background After Closing” in the Horosa menu. Closing the window then only hides it, and the next launch returns to the same page at once instead of starting over. The background services keep using memory meanwhile; Horosa quits by itself after two hours unused or once a new version is installed. Ctrl+Q quits straight away.

**Chinese characters show as boxes?** No Chinese font is installed (Horosa tells you once). Install Noto CJK and reopen: `sudo apt install fonts-noto-cjk` (Ubuntu / Debian), `sudo dnf install google-noto-sans-cjk-fonts` (Fedora), `sudo pacman -S noto-fonts-cjk` (Arch), `sudo zypper install google-noto-sans-sc-fonts` (openSUSE).

**Blank window, flicker or rendering glitches?** Most common with some NVIDIA drivers on Wayland. On machines whose only GPU is an NVIDIA card with the proprietary driver, Horosa already applies the first switch below at startup; elsewhere, try:

```bash
WEBKIT_DISABLE_DMABUF_RENDERER=1 ./Horosa-Desktop-linux-x64.AppImage
```

If that does not help, try `WEBKIT_DISABLE_COMPOSITING_MODE=1` (disables hardware compositing; 3D views get slower). Both switches only work around driver problems: on a machine that renders correctly (measured on Intel + NVIDIA hybrid graphics, GNOME Wayland) they are not faster and make window resizing choppier, so they are not on for every machine. Set `HOROSA_GPU_WORKAROUND=0` to turn the automatic switch off. Please [report]({{GH}}/issues) your GPU, distribution, desktop and result.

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
- Upstream macOS edition: [Horosa-MacOS]({{MAC}})
- App source: `app/Horosa-Web/` — frontend `astrostudyui`, backends `astrostudysrv` and `astropy`, vendored engines `vendor`
- Community documents: [CONTRIBUTING.md](app/CONTRIBUTING.md) · [SECURITY.md](app/SECURITY.md) · [SUPPORT.md](app/SUPPORT.md) · [CODE_OF_CONDUCT.md](app/CODE_OF_CONDUCT.md)

---

## Other projects by the author

- **[Horosa for macOS]({{MAC}})**: the upstream of this repository
- **[Horosa for Windows]({{WIN}})**: the same workstation for Windows
- **[Horosa Skill](https://github.com/Horace-Maxwell/horosa-skill)**: the Horosa engines as an agent skill your AI can call (Linux supported)
- **[Horosa for Apple Watch](https://apps.apple.com/app/id6812405168)**: almanac, Bazi, Da Liuren, Qimen and Liuyao computed offline on the watch
- **[Horosa 3D for Meta Quest](https://github.com/Horace-Maxwell/Horosa-3D)**: the planetarium, 3D charts and the primary-directions sphere on a Meta Quest headset, computed on the device and usable offline
- **[FactPack](https://github.com/Horace-Maxwell/factpack)** · **[UI-Studio](https://github.com/Horace-Maxwell/UI-Studio)**

---

{{STAR}}
