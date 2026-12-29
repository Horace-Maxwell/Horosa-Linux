#!/bin/sh
# Horosa (星阙) for Linux — installer / 安装脚本 / 安裝腳本
#
#   curl -fsSL https://raw.githubusercontent.com/Horace-Maxwell/Horosa-Linux/main/install.sh | sh
#
# What it does: detects CPU architecture and distribution, downloads the matching package from
# GitHub Releases (deb / rpm / AppImage), verifies its SHA-256 against the release checksum file,
# and installs it. In a terminal it first asks which language to use (English / 简体中文 / 繁體中文 / 日本語);
# that choice is used for the rest of the installation and for Horosa itself when it first opens.
# Without a terminal (CI, scripts) or with -y it does not ask and follows the system language.
#
#   sh install.sh --help          all options, in your language
#   sh install.sh --uninstall     remove the program (your charts and settings stay)
#
# 写法约定(给维护者):
#   · POSIX sh,不用 bash 专有语法(Debian / Ubuntu 的 sh 是 dash);shellcheck -s sh 通过。
#   · 全部逻辑包在函数里、最后一行才调用:curl | sh 只下到一半时什么都不会执行。
#   · 四种语言的文案各一个函数(msg_en / msg_zh_hans / msg_zh_hant / msg_ja),键名相同;加文案四处都要加
#     (CI 的 install-script 任务核对四处键名一致)。
#   · 语言判定与桌面壳首启同一套规则(gettext 次序:LANGUAGE → LC_ALL → LC_MESSAGES → LANG)。
#   · 选定的语言写进共享目录的 installer-ui-language.txt,桌面壳下次启动时采用一次(见 shell_text.rs 的 apply_installer_ui_choice)。
#   · 只依赖 coreutils 与下载器:不用 awk / sed / grep(openSUSE、Fedora 的最小容器里没有 awk)。

set -eu

REPO_SLUG="Horace-Maxwell/Horosa-Linux"
DEFAULT_BASE="https://github.com/${REPO_SLUG}/releases"
APP_ID="com.horacedong.horosa"
PKG_NAME="horosa"
MIN_GLIBC_MINOR=35 # glibc 2.35+

# ───────────────────────────── messages ─────────────────────────────

msg_en() {
  M_TITLE="Horosa installer"
  M_HELP='Usage: sh install.sh [options]

Installs Horosa for Linux from GitHub Releases. With no options it picks the
right package for this computer: deb (Debian / Ubuntu / Mint), rpm (Fedora /
openSUSE), or AppImage (everything else, including Arch).

Options:
  --format deb|rpm|appimage   Choose the package type instead of detecting it
  --user                      Install the AppImage for the current user only
                              (no administrator password; same as --format appimage)
  --version X.Y.Z             Install a specific release (default: latest)
  --lang zh-CN|zh-TW|en|ja    Language for this installation and for Horosa when it
                              first opens (default: you are asked; without a
                              terminal, the system language)
  -y, --yes                   Do not ask anything; follow the system language
  --from DIR                  Use packages already downloaded to DIR (offline install)
  --base URL                  Download from a mirror of the Releases page
  --dry-run                   Show what would be done; change nothing
  --uninstall                 Remove Horosa (your charts and settings are kept)
  -h, --help                  Show this help

Environment: HOROSA_LANG, HOROSA_VERSION, HOROSA_FORMAT, HOROSA_RELEASE_BASE,
NO_COLOR.'
  M_ERR="error"
  M_UNKNOWN_OPT="Unknown option: %s (try --help)"
  M_OPT_NEEDS_VALUE="Option %s needs a value"
  M_BAD_FORMAT="Unknown package type: %s (use deb, rpm or appimage)"
  M_BAD_LANG="Unknown language: %s (use zh-CN, zh-TW, en or ja)"
  M_USER_NOT_ROOT="The AppImage is installed into your own account, not the administrator's. Run this again without sudo."
  M_NOT_LINUX="This installer is for Linux. For macOS see https://github.com/Horace-Maxwell/Horosa-MacOS"
  M_BAD_ARCH="Unsupported CPU architecture: %s (Horosa ships for x86_64 and arm64)"
  M_MUSL="This system uses musl libc (for example Alpine). Horosa needs glibc 2.%s or newer."
  M_OLD_GLIBC="This system has glibc %s. Horosa needs glibc 2.%s or newer (Ubuntu 22.04, Debian 12, Fedora 37 or later)."
  M_NEED_DOWNLOADER="Neither curl nor wget is installed. Install one of them and run this again."
  M_NEED_SHA="sha256sum is not installed (package: coreutils). Cannot verify the download."
  M_NEED_ROOT="Installing a %s package needs administrator rights, but neither sudo nor doas is available. Run this as root, or use --user to install the AppImage for your account only."
  M_SYSTEM="System: %s · %s · glibc %s"
  M_PLAN="Will install: Horosa %s (%s)"
  M_LATEST="latest release"
  M_DOWNLOADING="Downloading %s"
  M_DOWNLOAD_FAILED="Download failed: %s"
  M_RECONNECT_KEPT="Connection lost. Reconnecting; the %s MB already downloaded is kept."
  M_RECONNECT="Connection lost. Reconnecting…"
  M_OFFLINE="No data arrived for 3 minutes, so the download stopped: %s"
  M_OFFLINE_HINT="Check the network or proxy settings and run this again. Or download %s and %s with a browser, put both in one folder, and run: sh install.sh --from FOLDER"
  M_SUM_AGAIN="The file does not match the published checksum. Downloading it once more."
  M_NOT_IN_DIR="%s is not in %s"
  M_VERIFYING="Verifying checksum"
  M_SUM_MISSING="The checksum file has no entry for %s"
  M_SUM_BAD="Checksum mismatch for %s. The file is damaged or was tampered with; nothing was installed."
  M_SUM_OK="Checksum OK"
  M_INSTALLING_PKG="Installing with %s (you may be asked for your password)"
  M_INSTALLING_APPIMAGE="Installing the AppImage to %s"
  M_NO_PKG_TOOL="No supported package manager for %s packages was found on this system."
  M_DONE="Horosa is installed."
  M_LAUNCH_MENU="Open it from the application menu (search for \"Horosa\"), or run: %s"
  M_FIRST_RUN="On first launch Horosa downloads its chart engine (about 700 MB) and follows your system language. You can switch language on that screen."
  M_FIRST_RUN_LANG="On first launch Horosa downloads its chart engine (about 700 MB). It will open in %s; you can switch language on that screen or later in the app."
  M_LANG_SET="Language: %s"
  M_NAME_EN="English"
  M_NAME_HANS="Simplified Chinese"
  M_NAME_HANT="Traditional Chinese"
  M_NAME_JA="Japanese"
  M_PATH_HINT="Note: %s is not on your PATH. Add it, or use the application menu."
  M_FONT_HINT="No Chinese font was found. Chart glyphs need one, for example: %s"
  M_DRY="[dry run] %s"
  M_DRY_DONE="Dry run finished. Nothing was downloaded or changed."
  M_UNINSTALLING="Removing Horosa (%s)"
  M_UNINSTALL_NONE="Horosa does not appear to be installed (no package, no AppImage installed by this script)."
  M_UNINSTALL_DONE="Horosa has been removed."
  M_DATA_KEPT="Your charts, settings and the downloaded chart engine were kept. To delete them as well, remove:"
}

msg_zh_hans() {
  M_TITLE="星阙安装程序"
  M_HELP='用法：sh install.sh [选项]

从 GitHub Releases 安装星阙 Linux 版。不带选项时自动为这台电脑挑合适的包：
deb（Debian / Ubuntu / Mint）、rpm（Fedora / openSUSE），其余发行版（含 Arch）用 AppImage。

选项：
  --format deb|rpm|appimage   指定包的类型，不自动判断
  --user                      只为当前用户安装 AppImage
                              （不需要管理员密码；等同于 --format appimage）
  --version X.Y.Z             安装指定版本（默认：最新版）
  --lang zh-CN|zh-TW|en|ja    安装过程和星阙首次打开时用哪种语言
                              （默认：开头会问你；没有终端时跟随系统语言）
  -y, --yes                   什么都不问，跟随系统语言
  --from 目录                 用已经下载到该目录的安装包（离线安装）
  --base 网址                 从 Releases 页面的镜像下载
  --dry-run                   只显示会做什么，不改动任何东西
  --uninstall                 卸载星阙（命盘和设置会保留）
  -h, --help                  显示这段说明

环境变量：HOROSA_LANG、HOROSA_VERSION、HOROSA_FORMAT、HOROSA_RELEASE_BASE、NO_COLOR。'
  M_ERR="出错"
  M_UNKNOWN_OPT="不认识的选项：%s（用 --help 查看说明）"
  M_OPT_NEEDS_VALUE="选项 %s 后面要跟一个值"
  M_BAD_FORMAT="不认识的包类型：%s（可选 deb、rpm、appimage）"
  M_BAD_LANG="不认识的语言：%s（可选 zh-CN、zh-TW、en、ja）"
  M_USER_NOT_ROOT="AppImage 装在你自己的账户里，不是管理员的账户。请去掉 sudo 再运行一次。"
  M_NOT_LINUX="这个脚本只用于 Linux。macOS 版见 https://github.com/Horace-Maxwell/Horosa-MacOS"
  M_BAD_ARCH="不支持的处理器架构：%s（星阙提供 x86_64 和 arm64 两种）"
  M_MUSL="这个系统用的是 musl libc（例如 Alpine）。星阙需要 glibc 2.%s 或更新。"
  M_OLD_GLIBC="这个系统的 glibc 是 %s。星阙需要 glibc 2.%s 或更新（Ubuntu 22.04、Debian 12、Fedora 37 及之后的版本）。"
  M_NEED_DOWNLOADER="没有找到 curl 或 wget。请先装上其中一个再运行。"
  M_NEED_SHA="没有找到 sha256sum（在 coreutils 包里），无法校验下载的文件。"
  M_NEED_ROOT="安装 %s 包需要管理员权限，但没有找到 sudo 或 doas。请以 root 身份运行，或加 --user 只为当前用户安装 AppImage。"
  M_SYSTEM="系统：%s · %s · glibc %s"
  M_PLAN="将要安装：星阙 %s（%s）"
  M_LATEST="最新版"
  M_DOWNLOADING="正在下载 %s"
  M_DOWNLOAD_FAILED="下载失败：%s"
  M_RECONNECT_KEPT="连接断开，正在重新连接；已下载的 %s MB 会保留。"
  M_RECONNECT="连接断开，正在重新连接…"
  M_OFFLINE="连续 3 分钟收不到数据，下载停在这里：%s"
  M_OFFLINE_HINT="检查网络或代理设置后再运行一次；也可以用浏览器下好 %s 和 %s，放进同一个文件夹，运行：sh install.sh --from 文件夹"
  M_SUM_AGAIN="文件和发布的校验和对不上，重新下载一次。"
  M_NOT_IN_DIR="%s 不在 %s 里"
  M_VERIFYING="正在校验文件"
  M_SUM_MISSING="校验和文件里没有 %s 这一项"
  M_SUM_BAD="%s 的校验和对不上。文件损坏或被改动过，没有安装任何东西。"
  M_SUM_OK="校验通过"
  M_INSTALLING_PKG="正在用 %s 安装（可能会请你输入密码）"
  M_INSTALLING_APPIMAGE="正在把 AppImage 安装到 %s"
  M_NO_PKG_TOOL="这个系统上没有找到能安装 %s 包的包管理器。"
  M_DONE="星阙已安装。"
  M_LAUNCH_MENU="在应用菜单里搜索「星阙」打开，或运行：%s"
  M_FIRST_RUN="第一次启动会下载排盘引擎（约 700 MB），界面跟随系统语言；在那一页就可以切换语言。"
  M_FIRST_RUN_LANG="第一次启动会下载排盘引擎（约 700 MB）。界面会是%s；在那一页或者之后在应用里都可以再换。"
  M_LANG_SET="语言：%s"
  M_NAME_EN="英文"
  M_NAME_HANS="简体中文"
  M_NAME_HANT="繁体中文"
  M_NAME_JA="日文"
  M_PATH_HINT="提示：%s 不在 PATH 里。把它加进 PATH，或从应用菜单打开。"
  M_FONT_HINT="没有找到中文字体。盘面上的汉字需要中文字体，例如：%s"
  M_DRY="[演练] %s"
  M_DRY_DONE="演练结束，没有下载或改动任何东西。"
  M_UNINSTALLING="正在卸载星阙（%s）"
  M_UNINSTALL_NONE="没有发现已安装的星阙（既没有安装包，也没有本脚本装的 AppImage）。"
  M_UNINSTALL_DONE="星阙已卸载。"
  M_DATA_KEPT="命盘、设置和已下载的排盘引擎都保留着。要一并删除，请手动删掉："
}

msg_zh_hant() {
  M_TITLE="星闕安裝程式"
  M_HELP='用法：sh install.sh [選項]

從 GitHub Releases 安裝星闕 Linux 版。不帶選項時自動為這台電腦挑合適的套件：
deb（Debian / Ubuntu / Mint）、rpm（Fedora / openSUSE），其餘發行版（含 Arch）用 AppImage。

選項：
  --format deb|rpm|appimage   指定套件類型，不自動判斷
  --user                      只為目前使用者安裝 AppImage
                              （不需要管理員密碼；等同於 --format appimage）
  --version X.Y.Z             安裝指定版本（預設：最新版）
  --lang zh-CN|zh-TW|en|ja    安裝過程和星闕首次開啟時用哪種語言
                              （預設：開頭會問你；沒有終端機時跟隨系統語言）
  -y, --yes                   什麼都不問，跟隨系統語言
  --from 目錄                 使用已經下載到該目錄的安裝檔（離線安裝）
  --base 網址                 從 Releases 頁面的鏡像下載
  --dry-run                   只顯示會做什麼，不變更任何東西
  --uninstall                 移除星闕（命盤和設定會保留）
  -h, --help                  顯示這段說明

環境變數：HOROSA_LANG、HOROSA_VERSION、HOROSA_FORMAT、HOROSA_RELEASE_BASE、NO_COLOR。'
  M_ERR="錯誤"
  M_UNKNOWN_OPT="不認得的選項：%s（用 --help 查看說明）"
  M_OPT_NEEDS_VALUE="選項 %s 後面要接一個值"
  M_BAD_FORMAT="不認得的套件類型：%s（可選 deb、rpm、appimage）"
  M_BAD_LANG="不認得的語言：%s（可選 zh-CN、zh-TW、en、ja）"
  M_USER_NOT_ROOT="AppImage 裝在你自己的帳戶裡，不是管理員的帳戶。請去掉 sudo 再執行一次。"
  M_NOT_LINUX="這個腳本只用於 Linux。macOS 版見 https://github.com/Horace-Maxwell/Horosa-MacOS"
  M_BAD_ARCH="不支援的處理器架構：%s（星闕提供 x86_64 和 arm64 兩種）"
  M_MUSL="這個系統用的是 musl libc（例如 Alpine）。星闕需要 glibc 2.%s 或更新。"
  M_OLD_GLIBC="這個系統的 glibc 是 %s。星闕需要 glibc 2.%s 或更新（Ubuntu 22.04、Debian 12、Fedora 37 及之後的版本）。"
  M_NEED_DOWNLOADER="找不到 curl 或 wget。請先裝上其中一個再執行。"
  M_NEED_SHA="找不到 sha256sum（在 coreutils 套件裡），無法驗證下載的檔案。"
  M_NEED_ROOT="安裝 %s 套件需要管理員權限，但找不到 sudo 或 doas。請以 root 身分執行，或加 --user 只為目前使用者安裝 AppImage。"
  M_SYSTEM="系統：%s · %s · glibc %s"
  M_PLAN="將要安裝：星闕 %s（%s）"
  M_LATEST="最新版"
  M_DOWNLOADING="正在下載 %s"
  M_DOWNLOAD_FAILED="下載失敗：%s"
  M_RECONNECT_KEPT="連線中斷，正在重新連線；已下載的 %s MB 會保留。"
  M_RECONNECT="連線中斷，正在重新連線…"
  M_OFFLINE="連續 3 分鐘收不到資料，下載停在這裡：%s"
  M_OFFLINE_HINT="檢查網路或代理設定後再執行一次；也可以用瀏覽器下載好 %s 和 %s，放進同一個資料夾，執行：sh install.sh --from 資料夾"
  M_SUM_AGAIN="檔案和發布的校驗碼不符，重新下載一次。"
  M_NOT_IN_DIR="%s 不在 %s 裡"
  M_VERIFYING="正在驗證檔案"
  M_SUM_MISSING="校驗碼檔案裡沒有 %s 這一項"
  M_SUM_BAD="%s 的校驗碼不符。檔案損壞或被改動過，沒有安裝任何東西。"
  M_SUM_OK="驗證通過"
  M_INSTALLING_PKG="正在用 %s 安裝（可能會請你輸入密碼）"
  M_INSTALLING_APPIMAGE="正在把 AppImage 安裝到 %s"
  M_NO_PKG_TOOL="這個系統上找不到能安裝 %s 套件的套件管理程式。"
  M_DONE="星闕已安裝。"
  M_LAUNCH_MENU="在應用程式選單裡搜尋「星闕」開啟，或執行：%s"
  M_FIRST_RUN="第一次啟動會下載排盤引擎（約 700 MB），介面跟隨系統語言；在那一頁就可以切換語言。"
  M_FIRST_RUN_LANG="第一次啟動會下載排盤引擎（約 700 MB）。介面會是%s；在那一頁或者之後在應用程式裡都可以再換。"
  M_LANG_SET="語言：%s"
  M_NAME_EN="英文"
  M_NAME_HANS="簡體中文"
  M_NAME_HANT="繁體中文"
  M_NAME_JA="日文"
  M_PATH_HINT="提示：%s 不在 PATH 裡。把它加進 PATH，或從應用程式選單開啟。"
  M_FONT_HINT="找不到中文字型。盤面上的漢字需要中文字型，例如：%s"
  M_DRY="[演練] %s"
  M_DRY_DONE="演練結束，沒有下載或變更任何東西。"
  M_UNINSTALLING="正在移除星闕（%s）"
  M_UNINSTALL_NONE="沒有發現已安裝的星闕（既沒有套件，也沒有本腳本裝的 AppImage）。"
  M_UNINSTALL_DONE="星闕已移除。"
  M_DATA_KEPT="命盤、設定和已下載的排盤引擎都保留著。要一併刪除，請手動刪掉："
}

msg_ja() {
  M_TITLE="星闕（Horosa）インストーラー"
  M_HELP='使い方：sh install.sh [オプション]

GitHub Releases から Linux 版の星闕（Horosa）をインストールします。オプションを付けなければ、
このコンピュータに合うパッケージを自動で選びます。deb（Debian / Ubuntu / Mint）、
rpm（Fedora / openSUSE）、それ以外（Arch を含む）は AppImage です。

オプション：
  --format deb|rpm|appimage   パッケージの種類を指定する（自動判定しない）
  --user                      現在のユーザーだけに AppImage をインストールする
                              （管理者パスワードは不要。--format appimage と同じ）
  --version X.Y.Z             指定したバージョンを入れる（既定：最新版）
  --lang zh-CN|zh-TW|en|ja    インストール中と、星闕を初めて開くときの言語
                              （既定：最初に質問する。端末がなければシステムの言語）
  -y, --yes                   何も質問せず、システムの言語に従う
  --from フォルダー           ダウンロード済みのファイルを使う（オフライン）
  --base URL                  Releases ページのミラーからダウンロードする
  --dry-run                   何をするかだけを表示し、何も変更しない
  --uninstall                 星闕を削除する（出生図と設定は残る）
  -h, --help                  この説明を表示する

環境変数：HOROSA_LANG、HOROSA_VERSION、HOROSA_FORMAT、HOROSA_RELEASE_BASE、NO_COLOR。'
  M_ERR="エラー"
  M_UNKNOWN_OPT="不明なオプションです：%s（--help で説明を表示）"
  M_OPT_NEEDS_VALUE="オプション %s には値が必要です"
  M_BAD_FORMAT="不明なパッケージの種類です：%s（deb、rpm、appimage のいずれか）"
  M_BAD_LANG="不明な言語です：%s（zh-CN、zh-TW、en、ja のいずれか）"
  M_USER_NOT_ROOT="AppImage は管理者ではなく、ご自身のアカウントに入れます。sudo を付けずにもう一度実行してください。"
  M_NOT_LINUX="このスクリプトは Linux 専用です。macOS 版は https://github.com/Horace-Maxwell/Horosa-MacOS をご覧ください"
  M_BAD_ARCH="対応していない CPU アーキテクチャです：%s（x86_64 と arm64 に対応）"
  M_MUSL="このシステムは musl libc を使っています（Alpine など）。星闕には glibc 2.%s 以降が必要です。"
  M_OLD_GLIBC="このシステムの glibc は %s です。星闕には glibc 2.%s 以降が必要です（Ubuntu 22.04、Debian 12、Fedora 37 以降）。"
  M_NEED_DOWNLOADER="curl も wget も見つかりません。どちらかをインストールしてから、もう一度実行してください。"
  M_NEED_SHA="sha256sum が見つからないため（coreutils パッケージに含まれます）、ダウンロードしたファイルを検証できません。"
  M_NEED_ROOT="%s パッケージのインストールには管理者権限が必要ですが、sudo も doas も見つかりません。root で実行するか、--user を付けて AppImage を自分のアカウントだけに入れてください。"
  M_SYSTEM="システム：%s · %s · glibc %s"
  M_PLAN="インストールするもの：星闕 %s（%s）"
  M_LATEST="最新版"
  M_DOWNLOADING="%s をダウンロードしています"
  M_DOWNLOAD_FAILED="ダウンロードに失敗しました：%s"
  M_RECONNECT_KEPT="接続が切れました。再接続しています。ダウンロード済みの %s MB はそのまま残ります。"
  M_RECONNECT="接続が切れました。再接続しています…"
  M_OFFLINE="3 分間データを受信できなかったため、ダウンロードを中止しました：%s"
  M_OFFLINE_HINT="ネットワークやプロキシの設定を確認して、もう一度実行してください。ブラウザで %s と %s をダウンロードして同じフォルダに置き、sh install.sh --from フォルダ を実行することもできます。"
  M_SUM_AGAIN="公開されているチェックサムと一致しません。もう一度ダウンロードします。"
  M_NOT_IN_DIR="%s が %s にありません"
  M_VERIFYING="ファイルを検証しています"
  M_SUM_MISSING="チェックサムのファイルに %s がありません"
  M_SUM_BAD="%s のチェックサムが一致しません。ファイルが壊れているか、改変されています。何もインストールしていません。"
  M_SUM_OK="検証に成功しました"
  M_INSTALLING_PKG="%s でインストールしています（パスワードを求められることがあります）"
  M_INSTALLING_APPIMAGE="AppImage を %s にインストールしています"
  M_NO_PKG_TOOL="%s パッケージを扱えるパッケージマネージャーが見つかりません。"
  M_DONE="星闕をインストールしました。"
  M_LAUNCH_MENU="アプリケーションメニューで「Horosa」を検索して開くか、次を実行してください：%s"
  M_FIRST_RUN="初回起動時に計算エンジン（約 700 MB）をダウンロードします。表示言語はシステムに従い、その画面で切り替えられます。"
  M_FIRST_RUN_LANG="初回起動時に計算エンジン（約 700 MB）をダウンロードします。表示言語は%sです。その画面でも、後からアプリの中でも変更できます。"
  M_LANG_SET="言語：%s"
  M_NAME_EN="英語"
  M_NAME_HANS="簡体字中国語"
  M_NAME_HANT="繁体字中国語"
  M_NAME_JA="日本語"
  M_PATH_HINT="ヒント：%s が PATH にありません。PATH に追加するか、アプリケーションメニューから開いてください。"
  M_FONT_HINT="中国語フォントが見つかりません。盤面の漢字の表示に必要です。例：%s"
  M_DRY="[予行] %s"
  M_DRY_DONE="予行を終わりました。ダウンロードも変更もしていません。"
  M_UNINSTALLING="星闕を削除しています（%s）"
  M_UNINSTALL_NONE="インストール済みの星闕が見つかりません（パッケージも、このスクリプトで入れた AppImage もありません）。"
  M_UNINSTALL_DONE="星闕を削除しました。"
  M_DATA_KEPT="出生図、設定、ダウンロード済みの計算エンジンは残してあります。まとめて消すときは、次を手動で削除してください："
}

# ───────────────────────────── language ─────────────────────────────

# One locale name → hans / hant / en / ja / "" (not recognised). Accepts POSIX (zh_TW.UTF-8) and BCP 47 (zh-Hant-HK).
lang_of() {
  lo_tag=$(printf '%s' "$1" | tr '[:upper:]' '[:lower:]')
  lo_tag=${lo_tag%%.*}
  case "$lo_tag" in
    hans) echo hans ;;
    hant) echo hant ;;
    zh*hant* | yue* | zh[_-]tw* | zh[_-]hk* | zh[_-]mo*)
      case "$lo_tag" in *hans*) echo hans ;; *) echo hant ;; esac ;;
    zh | zh[_@-]* | cmn*) echo hans ;;
    en | en[_@-]*) echo en ;;
    ja | ja[_@-]*) echo ja ;;
    *) echo "" ;;
  esac
}

# System message language, gettext order. C / POSIX / unset → en; set but not recognised → en.
detect_lang() {
  dl_locale=${LC_ALL:-}
  [ -n "$dl_locale" ] || dl_locale=${LC_MESSAGES:-}
  [ -n "$dl_locale" ] || dl_locale=${LANG:-}
  dl_base=$(printf '%s' "$dl_locale" | tr '[:upper:]' '[:lower:]')
  dl_base=${dl_base%%.*}
  dl_base=${dl_base%%@*}
  case "$dl_base" in "" | c | posix) echo en; return ;; esac
  # Chinese and Japanese text needs a UTF-8 terminal; in any other charset fall back to English
  case "$(printf '%s' "$dl_locale" | tr '[:upper:]' '[:lower:]')" in
    *.utf8* | *.utf-8*) ;;
    *.*) echo en; return ;;
  esac
  dl_list="${LANGUAGE:-}:${dl_locale}"
  dl_old_ifs=$IFS
  IFS=:
  for dl_item in $dl_list; do
    [ -n "$dl_item" ] || continue
    dl_hit=$(lang_of "$dl_item")
    if [ -n "$dl_hit" ]; then
      IFS=$dl_old_ifs
      echo "$dl_hit"
      return
    fi
  done
  IFS=$dl_old_ifs
  echo en
}

load_messages() {
  case "$1" in
    hans) msg_zh_hans ;;
    hant) msg_zh_hant ;;
    ja) msg_ja ;;
    *) msg_en ;;
  esac
}

# Can this terminal show Chinese and Japanese? Yes unless the locale names a charset other than UTF-8, or is plain C / POSIX.
term_utf8() {
  tu_locale=${LC_ALL:-}
  [ -n "$tu_locale" ] || tu_locale=${LC_CTYPE:-}
  [ -n "$tu_locale" ] || tu_locale=${LANG:-}
  case "$(printf '%s' "$tu_locale" | tr '[:upper:]' '[:lower:]')" in
    *.utf8* | *.utf-8*) return 0 ;;
    "" | c | posix | *.*) return 1 ;;
    *) return 0 ;;
  esac
}

# The name of language $1 (hans / hant / en / ja) in the language currently loaded
lang_name() {
  case "$1" in
    hans) printf '%s' "$M_NAME_HANS" ;;
    hant) printf '%s' "$M_NAME_HANT" ;;
    ja) printf '%s' "$M_NAME_JA" ;;
    *) printf '%s' "$M_NAME_EN" ;;
  esac
}

# Where the desktop app keeps its settings, for the person who will use it. When the whole script runs under
# sudo that person is $SUDO_USER, not root; CONFIG_OWNER is then set so files written there are handed back.
app_config_dir() {
  CONFIG_OWNER=""
  CONFIG_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/$APP_ID"
  SHARED_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/Horosa"
  if [ "$(id -u)" -eq 0 ] && [ -n "${SUDO_USER:-}" ] && [ "$SUDO_USER" != root ] && have getent; then
    ac_entry=$(getent passwd "$SUDO_USER" 2>/dev/null) || ac_entry=""
    ac_home=""
    if [ -n "$ac_entry" ]; then
      # name:password:uid:gid:gecos:home:shell
      IFS=: read -r ac_f1 ac_f2 ac_f3 ac_f4 ac_f5 ac_home ac_f7 <<EOF
$ac_entry
EOF
    fi
    : "${ac_f1:-}${ac_f2:-}${ac_f3:-}${ac_f4:-}${ac_f5:-}${ac_f7:-}" # 只要第 6 段
    if [ -n "$ac_home" ] && [ -d "$ac_home" ]; then
      CONFIG_DIR="$ac_home/.config/$APP_ID"
      SHARED_DIR="$ac_home/.local/share/Horosa"
      CONFIG_OWNER=$SUDO_USER
      OWNER_HOME=$ac_home
    fi
  fi
}

# The language Horosa is already using on this account: hans / hant / en / ja, or "" if it has never been opened.
existing_app_lang() {
  ea_lang=""
  if [ -f "$CONFIG_DIR/shell_script" ]; then
    IFS= read -r ea_lang <"$CONFIG_DIR/shell_script" || true
    ea_lang=$(lang_of "$ea_lang")
  fi
  if [ -z "$ea_lang" ]; then
    # opened before, language never changed → the app's built-in default
    if [ -f "$CONFIG_DIR/preferences.json" ] || [ -f "$CONFIG_DIR/window-state.json" ]; then ea_lang=hans; fi
  fi
  printf '%s' "$ea_lang"
}

# Is there a person to ask? (curl … | sh has the script on stdin, so the answer is read from /dev/tty.)
can_ask() {
  [ "$ASSUME_YES" = 0 ] || return 1
  [ -t 1 ] || return 1
  [ -t 0 ] && return 0
  (: </dev/tty) 2>/dev/null
}

read_answer() {
  ra_line=""
  if [ -t 0 ]; then
    IFS= read -r ra_line || true
  else
    IFS= read -r ra_line </dev/tty || true
  fi
  printf '%s' "$ra_line"
}

# ask_language DEFAULT → sets CHOSEN_LANG (hans / hant / en / ja). The question is shown in all four languages,
# because the answer is what decides which one to speak. Enter keeps the default.
ask_language() {
  al_default=$1
  case "$al_default" in hans) al_num=2 ;; hant) al_num=3 ;; ja) al_num=4 ;; *) al_default=en al_num=1 ;; esac
  al_try=0
  while :; do
    echo
    if term_utf8; then
      printf '%s\n' "${C_BOLD}Language · 语言 · 語言 · 言語${C_OFF}"
      printf '%s\n' "  1) English" "  2) 简体中文" "  3) 繁體中文" "  4) 日本語"
      printf '%s' "Enter 1-4 · 输入 1-4 · 輸入 1-4 · 1-4 を入力 [$al_num]: "
    else
      printf '%s\n' "${C_BOLD}Language${C_OFF}"
      printf '%s\n' "  1) English" "  2) Chinese (Simplified)" "  3) Chinese (Traditional)" "  4) Japanese"
      printf '%s' "Enter 1-4 [$al_num]: "
    fi
    al_reply=$(read_answer | tr -d ' \t\r' | tr '[:upper:]' '[:lower:]')
    case "$al_reply" in
      "") CHOSEN_LANG=$al_default ;;
      1 | e | english) CHOSEN_LANG=en ;;
      2 | s | cn | simplified | 简* | 簡*) CHOSEN_LANG=hans ;;
      3 | t | tw | hk | traditional | 繁*) CHOSEN_LANG=hant ;;
      4 | j | jp | japanese | 日*) CHOSEN_LANG=ja ;;
      *) CHOSEN_LANG=$(lang_of "$al_reply") ;;
    esac
    [ -z "$CHOSEN_LANG" ] || break
    al_try=$((al_try + 1))
    if [ "$al_try" -ge 3 ]; then
      CHOSEN_LANG=$al_default
      break
    fi
  done
  echo
}

own() { [ -z "$CONFIG_OWNER" ] || chown -h "$CONFIG_OWNER:" "$1" 2>/dev/null || true; }

# make_dir DIR — like mkdir -p, but every directory created under sudo belongs to the person, not to root
make_dir() {
  [ ! -d "$1" ] || return 0
  make_dir "${1%/*}" && mkdir "$1" 2>/dev/null && own "$1"
}

# Hand the chosen language to the desktop app: line 1 is the language, line 2 an id. The app adopts each id once,
# so a language changed later inside the app stays. Never fatal: the app then follows the system language.
write_language_choice() {
  [ -n "$APP_LANG" ] || return 0
  wl_file="$SHARED_DIR/installer-ui-language.txt"
  wl_current=""
  if [ -f "$CONFIG_DIR/shell_script" ]; then
    IFS= read -r wl_current <"$CONFIG_DIR/shell_script" || true
  fi
  if [ "$wl_current" = "$APP_LANG" ]; then
    # Already the app's language: drop an older, different choice that was never picked up
    [ ! -f "$wl_file" ] || run rm -f "$wl_file"
    return 0
  fi
  if [ "$DRY_RUN" = 1 ]; then
    say "$M_DRY" "$wl_file ← $APP_LANG"
    return 0
  fi
  make_dir "$SHARED_DIR" || return 0
  # a fresh file, never written through an existing link
  rm -f "$wl_file" 2>/dev/null || return 0
  (set -C && printf '%s\n%s-%s\n' "$APP_LANG" "$(date +%s)" "$$" >"$wl_file") 2>/dev/null || return 0
  own "$wl_file"
}

# ───────────────────────────── output ─────────────────────────────

setup_colors() {
  C_BOLD="" C_RED="" C_GREEN="" C_YELLOW="" C_OFF=""
  if [ -t 1 ] && [ -z "${NO_COLOR:-}" ] && [ "${TERM:-dumb}" != "dumb" ]; then
    C_BOLD=$(printf '\033[1m') C_RED=$(printf '\033[31m')
    C_GREEN=$(printf '\033[32m') C_YELLOW=$(printf '\033[33m') C_OFF=$(printf '\033[0m')
  fi
}

# say FORMAT [ARGS…] — the format always comes from the message tables above
# shellcheck disable=SC2059
say() { say_fmt=$1; shift; printf "  ${say_fmt}\n" "$@"; }
# shellcheck disable=SC2059
step() { step_fmt=$1; shift; printf "${C_BOLD}==>${C_OFF} ${step_fmt}\n" "$@"; }
# shellcheck disable=SC2059
ok() { ok_fmt=$1; shift; printf "${C_GREEN}✓${C_OFF} ${ok_fmt}\n" "$@"; }
# shellcheck disable=SC2059
warn() { warn_fmt=$1; shift; printf "${C_YELLOW}!${C_OFF} ${warn_fmt}\n" "$@" >&2; }
# shellcheck disable=SC2059
die() { die_fmt=$1; shift; printf "${C_RED}${M_ERR}:${C_OFF} ${die_fmt}\n" "$@" >&2; exit 1; }

have() { command -v "$1" >/dev/null 2>&1; }

# file_has_line FILE LINE — true if FILE contains exactly that line
file_has_line() {
  while IFS= read -r fl_line || [ -n "$fl_line" ]; do
    [ "$fl_line" != "$2" ] || return 0
  done <"$1"
  return 1
}

# run CMD… — honours --dry-run
run() {
  if [ "$DRY_RUN" = 1 ]; then
    say "$M_DRY" "$*"
    return 0
  fi
  "$@"
}

# ───────────────────────────── detection ─────────────────────────────

detect_arch() {
  case "$(uname -m)" in
    x86_64 | amd64) ARCH_TAG=x64 ;;
    aarch64 | arm64) ARCH_TAG=arm64 ;;
    *) die "$M_BAD_ARCH" "$(uname -m)" ;;
  esac
}

detect_glibc() {
  GLIBC=""
  if have getconf; then
    GLIBC=$(getconf GNU_LIBC_VERSION 2>/dev/null) || GLIBC=""
    GLIBC=${GLIBC##* } # "glibc 2.39" → "2.39"
  fi
  if [ -z "$GLIBC" ] && have ldd; then
    dg_first=$(ldd --version 2>&1 | head -n 1) || dg_first=""
    case "$dg_first" in
      *musl*) die "$M_MUSL" "$MIN_GLIBC_MINOR" ;;
      *) GLIBC=${dg_first##* } ;; # last word of "ldd (GNU libc) 2.39"
    esac
  fi
  case "$GLIBC" in
    2.[0-9]*)
      dg_minor=${GLIBC#2.}
      dg_minor=${dg_minor%%[!0-9]*}
      [ "$dg_minor" -ge "$MIN_GLIBC_MINOR" ] || die "$M_OLD_GLIBC" "$GLIBC" "$MIN_GLIBC_MINOR"
      ;;
    [3-9].* | [1-9][0-9].*) ;;
    *)
      if [ -e /lib/ld-musl-x86_64.so.1 ] || [ -e /lib/ld-musl-aarch64.so.1 ]; then
        die "$M_MUSL" "$MIN_GLIBC_MINOR"
      fi
      GLIBC="?"
      ;;
  esac
}

detect_distro() {
  DISTRO_NAME="Linux" DISTRO_ID="" DISTRO_LIKE=""
  if [ -r /etc/os-release ]; then
    # shellcheck disable=SC1091
    DISTRO_NAME=$(. /etc/os-release && printf '%s' "${PRETTY_NAME:-${NAME:-Linux}}")
    # shellcheck disable=SC1091
    DISTRO_ID=$(. /etc/os-release && printf '%s' "${ID:-}")
    # shellcheck disable=SC1091
    DISTRO_LIKE=$(. /etc/os-release && printf '%s' "${ID_LIKE:-}")
  fi
}

# Package type for this system: by the tools that are really there, then by os-release.
# Image-based systems (Fedora Silverblue / Kinoite, openSUSE MicroOS…) keep /usr read-only: AppImage.
detect_format() {
  if [ -e /run/ostree-booted ] || have transactional-update; then
    echo appimage
    return
  fi
  if have dpkg && have apt-get; then
    echo deb
    return
  fi
  if have rpm && { have dnf || have zypper || have yum; }; then
    echo rpm
    return
  fi
  case " $DISTRO_ID $DISTRO_LIKE " in
    *" debian "* | *" ubuntu "*) have dpkg && { echo deb; return; } ;;
    *" fedora "* | *" rhel "* | *" suse "* | *" opensuse "*) have rpm && { echo rpm; return; } ;;
  esac
  echo appimage
}

setup_sudo() {
  SUDO=""
  [ "$(id -u)" -eq 0 ] && return 0
  if have sudo; then
    SUDO=sudo
  elif have doas; then
    SUDO=doas
  else
    die "$M_NEED_ROOT" "$1"
  fi
}

# ───────────────────────────── download + verify ─────────────────────────────

# fetch NAME DEST — from --from DIR, else from the release
fetch() {
  if [ -n "$FROM_DIR" ]; then
    [ -f "$FROM_DIR/$1" ] || die "$M_NOT_IN_DIR" "$1" "$FROM_DIR"
    cp "$FROM_DIR/$1" "$2"
    return
  fi
  if [ -n "$VERSION" ]; then
    f_url="$BASE/download/v$VERSION/$1"
  else
    f_url="$BASE/latest/download/$1"
  fi
  step "$M_DOWNLOADING" "$1"
  if [ "$DRY_RUN" = 1 ]; then
    say "$M_DRY" "$f_url"
    return
  fi
  download "$f_url" "$2"
}

# download URL FILE — picks up where it stopped after a dropped or dead connection. It gives up only on an
# error that retrying cannot fix, or after 3 minutes in which no attempt got further than the best one so far.
download() {
  DL_BAR=""
  if have curl; then
    DL_TOOL=curl
    DL_BAR="-sS"
    [ -t 2 ] && DL_BAR="--progress-bar"
  elif have wget; then
    DL_TOOL=wget
    d_help=$(wget --help 2>&1) || true
    # GNU wget and wget2 can stay on https; the BusyBox one cannot
    case "$d_help" in *--https-only*) ;; *) die "$M_NEED_DOWNLOADER" ;; esac
    DL_BAR="-q"
    case "$d_help" in *--show-progress*) [ -t 2 ] && DL_BAR="-q --show-progress" ;; esac
  else
    die "$M_NEED_DOWNLOADER"
  fi
  d_best=0 d_quiet=0 d_wait=1
  while :; do
    d_start=$(date +%s)
    d_result=0
    "try_$DL_TOOL" "$1" "$2" || d_result=$?
    [ "$d_result" -ne 0 ] || return 0
    [ "$d_result" -ne 2 ] || die "$M_DOWNLOAD_FAILED" "$1"
    d_size=0
    [ ! -f "$2" ] || d_size=$(wc -c <"$2")
    if [ "$d_size" -gt "$d_best" ]; then
      d_best=$d_size d_quiet=0 d_wait=1
    else
      # one attempt cannot be silent for longer than this; more means the computer was asleep
      d_took=$(($(date +%s) - d_start))
      [ "$d_took" -le 50 ] || d_took=50
      d_quiet=$((d_quiet + d_took + d_wait))
    fi
    if [ "$d_quiet" -ge 180 ]; then
      warn "$M_OFFLINE" "$1"
      die "$M_OFFLINE_HINT" "$PKG_FILE" "$SUMS_FILE"
    fi
    if [ "$d_size" -ge 1000000 ]; then
      warn "$M_RECONNECT_KEPT" "$((d_size / 1000000))"
    else
      warn "$M_RECONNECT"
    fi
    sleep "$d_wait"
    [ "$d_wait" -ge 8 ] || d_wait=$((d_wait * 2))
  done
}

# One attempt: 0 = complete, 1 = try again, 2 = trying again will not help.
try_curl() {
  t_code=$(curl -fL --proto '=https' --tlsv1.2 --connect-timeout 20 --speed-limit 1 --speed-time 20 \
    -C - -w '%{http_code}' "$DL_BAR" -o "$2" "$1") && return 0
  case "$?:$t_code" in
    22:416) return 0 ;; # nothing left to send; the checksum decides
    22:404 | 22:410 | [123]:* | 23:* | 60:* | 77:*) return 2 ;;
    33:*) rm -f "$2" ;; # the server cannot resume
  esac
  return 1
}

try_wget() {
  t_code=0
  # shellcheck disable=SC2086
  wget --https-only --tries=1 --dns-timeout=20 --connect-timeout=20 --read-timeout=20 -c $DL_BAR -O "$2" "$1" || t_code=$?
  case "$t_code" in
    0) return 0 ;;
    3 | 5) return 2 ;;
    8)
      t_reply=$(wget --https-only --tries=1 --timeout=20 --spider --server-response "$1" 2>&1) && return 1
      case "$t_reply" in *" 404 "* | *" 410 "*) return 2 ;; esac
      ;;
  esac
  return 1
}

# verify first|again
verify() {
  step "$M_VERIFYING"
  if [ "$DRY_RUN" = 1 ] && [ -z "$FROM_DIR" ]; then
    return
  fi
  have sha256sum || die "$M_NEED_SHA"
  # lines look like "<hash>  <name>" (or "<hash> *<name>" in binary mode)
  v_want=""
  while read -r v_hash v_name || [ -n "$v_hash" ]; do
    if [ "${v_name#\*}" = "$PKG_FILE" ]; then
      v_want=$v_hash
      break
    fi
  done <"$TMP/$SUMS_FILE"
  [ -n "$v_want" ] || die "$M_SUM_MISSING" "$PKG_FILE"
  v_got=$(sha256sum "$TMP/$PKG_FILE")
  v_got=${v_got%% *}
  if [ "$v_want" != "$v_got" ]; then
    { [ -z "$FROM_DIR" ] && [ "$1" = first ]; } || die "$M_SUM_BAD" "$PKG_FILE"
    warn "$M_SUM_AGAIN"
    rm -f "$TMP/$PKG_FILE" "$TMP/$SUMS_FILE"
    fetch "$SUMS_FILE" "$TMP/$SUMS_FILE"
    fetch "$PKG_FILE" "$TMP/$PKG_FILE"
    verify again
    return
  fi
  ok "$M_SUM_OK"
}

# ───────────────────────────── install ─────────────────────────────

# 版本号不变、内容更新过的包,包管理器会说「已安装」而什么都不换,所以各家都要明说重装
install_deb() {
  setup_sudo deb
  have apt-get || die "$M_NO_PKG_TOOL" deb
  step "$M_INSTALLING_PKG" "apt"
  # apt 以 _apt 身份读本地包:目录与文件要对它可读,否则会多一句「未沙箱下载」的提示
  chmod 755 "$TMP"
  [ "$DRY_RUN" = 1 ] || chmod 644 "$TMP/$PKG_FILE"
  # shellcheck disable=SC2086
  run $SUDO env DEBIAN_FRONTEND=noninteractive apt-get install --reinstall -y "$TMP/$PKG_FILE"
  LAUNCH_CMD="horosa-desktop-installer"
}

install_rpm() {
  setup_sudo rpm
  ir_verb=install
  if ir_pkg=$(rpm -qp --nosignature --qf '%{NAME}-%{VERSION}-%{RELEASE}.%{ARCH}' "$TMP/$PKG_FILE" 2>/dev/null) \
    && rpm -q "$ir_pkg" >/dev/null 2>&1; then ir_verb=reinstall; fi
  if have dnf; then
    step "$M_INSTALLING_PKG" "dnf"
    # shellcheck disable=SC2086
    run $SUDO dnf "$ir_verb" -y "$TMP/$PKG_FILE"
  elif have zypper; then
    step "$M_INSTALLING_PKG" "zypper"
    # shellcheck disable=SC2086
    run $SUDO zypper --non-interactive install --force --allow-unsigned-rpm "$TMP/$PKG_FILE"
  elif have yum; then
    step "$M_INSTALLING_PKG" "yum"
    # shellcheck disable=SC2086
    run $SUDO yum "$ir_verb" -y "$TMP/$PKG_FILE"
  else
    die "$M_NO_PKG_TOOL" rpm
  fi
  LAUNCH_CMD="horosa-desktop-installer"
}

appimage_paths() {
  DATA_HOME=${XDG_DATA_HOME:-$HOME/.local/share}
  AI_DIR="$HOME/.local/lib/horosa"
  AI_FILE="$AI_DIR/Horosa.AppImage"
  AI_ICON="$AI_DIR/horosa.png"
  AI_BIN="$HOME/.local/bin/horosa" # 也是应用内「终端命令」写的位置
  AI_DESKTOP="$DATA_HOME/applications/horosa.desktop"
  AI_METAINFO="$DATA_HOME/metainfo/$APP_ID.metainfo.xml"
}

# The program that the command written by the app itself ("Terminal command" in its settings) starts, or ""
app_command_target() {
  [ -f "$AI_BIN" ] && [ ! -L "$AI_BIN" ] && [ -r "$AI_BIN" ] || return 0
  ct_ours=0
  while IFS= read -r ct_line || [ -n "$ct_line" ]; do
    case "$ct_line" in
      "# horosa-cli-shim "*) ct_ours=1 ;;
      "exec '"*"' --horosa-cli "*)
        [ "$ct_ours" = 1 ] || return 0
        ct_line=${ct_line#"exec '"}
        printf '%s' "${ct_line%%"'"*}"
        return 0
        ;;
    esac
  done <"$AI_BIN"
}

# The menu entry comes from the AppImage itself (same localized names as the deb / rpm), with Exec / Icon
# pointed at the installed file. If it cannot be extracted (no FUSE and extraction refused), a minimal one is written.
write_appimage_desktop() {
  wd_src=$1
  if [ -n "$wd_src" ] && [ -f "$wd_src" ]; then
    while IFS= read -r wd_line || [ -n "$wd_line" ]; do
      case "$wd_line" in
        Exec=* | TryExec=* | Icon=* | X-Horosa-*) ;;
        *) printf '%s\n' "$wd_line" ;;
      esac
    done <"$wd_src" >"$AI_DESKTOP"
  else
    cat >"$AI_DESKTOP" <<'DESKTOP'
[Desktop Entry]
Type=Application
Categories=Utility;
Name=Horosa
Name[zh]=星阙
Name[zh_CN]=星阙
Name[zh_TW]=星闕
Name[zh_HK]=星闕
Name[zh_MO]=星闕
Name[ja]=星闕
Comment=Astrology and divination workstation
Comment[zh]=中西术数排盘工作站
Comment[zh_CN]=中西术数排盘工作站
Comment[zh_TW]=中西術數排盤工作站
Comment[zh_HK]=中西術數排盤工作站
Comment[zh_MO]=中西術數排盤工作站
Comment[ja]=占星術・東洋占術ワークステーション
StartupWMClass=horosa-desktop-installer
Terminal=false
DESKTOP
  fi
  {
    printf 'Exec="%s"\n' "$AI_FILE"
    printf 'TryExec=%s\n' "$AI_FILE"
    if [ -f "$AI_ICON" ]; then printf 'Icon=%s\n' "$AI_ICON"; else printf 'Icon=horosa\n'; fi
    # 卸载时凭这一行认出是本脚本写的菜单项
    printf 'X-Horosa-Installed-By=install.sh\n'
  } >>"$AI_DESKTOP"
}

install_appimage() {
  appimage_paths
  step "$M_INSTALLING_APPIMAGE" "$AI_DIR"
  # 已经有同名命令(应用内写的终端命令,或用户自己的)就留着,不占用这个名字
  LAUNCH_CMD="$AI_BIN"
  if [ -e "$AI_BIN" ] || [ -L "$AI_BIN" ]; then
    [ -L "$AI_BIN" ] && [ "$(readlink "$AI_BIN")" = "$AI_FILE" ] || LAUNCH_CMD="$AI_FILE"
  fi
  if [ "$DRY_RUN" = 1 ]; then
    say "$M_DRY" "$AI_FILE"
    [ "$LAUNCH_CMD" = "$AI_FILE" ] || say "$M_DRY" "$AI_BIN -> $AI_FILE"
    say "$M_DRY" "$AI_DESKTOP"
    return
  fi
  mkdir -p "$AI_DIR" "$HOME/.local/bin" "$DATA_HOME/applications"
  # 先落到同目录的临时名再改名:正在运行的旧版不会读到写了一半的文件
  cp "$TMP/$PKG_FILE" "$AI_FILE.new"
  chmod 755 "$AI_FILE.new"
  mv -f "$AI_FILE.new" "$AI_FILE"
  [ "$LAUNCH_CMD" = "$AI_FILE" ] || ln -sf "$AI_FILE" "$AI_BIN"

  # 菜单项、图标、软件中心元数据都从 AppImage 里取(--appimage-extract 不需要 FUSE)
  ia_x="$TMP/extract"
  mkdir -p "$ia_x"
  (
    cd "$ia_x"
    "$AI_FILE" --appimage-extract 'usr/share/applications/*.desktop' >/dev/null 2>&1 || true
    "$AI_FILE" --appimage-extract 'usr/share/icons/hicolor/*/apps/*.png' >/dev/null 2>&1 || true
    "$AI_FILE" --appimage-extract 'usr/share/metainfo/*.xml' >/dev/null 2>&1 || true
  )
  ia_root="$ia_x/squashfs-root"
  ia_icon=""
  for ia_size in 512x512 256x256@2 256x256 1024x1024 128x128; do
    for ia_png in "$ia_root/usr/share/icons/hicolor/$ia_size/apps"/*.png; do
      [ -f "$ia_png" ] && { ia_icon=$ia_png; break 2; }
    done
  done
  if [ -n "$ia_icon" ]; then cp "$ia_icon" "$AI_ICON"; fi
  ia_desktop=""
  for ia_entry in "$ia_root/usr/share/applications"/*.desktop; do
    [ -f "$ia_entry" ] && { ia_desktop=$ia_entry; break; }
  done
  write_appimage_desktop "$ia_desktop"
  for ia_meta in "$ia_root/usr/share/metainfo"/*.xml; do
    [ -f "$ia_meta" ] || continue
    mkdir -p "$DATA_HOME/metainfo"
    cp "$ia_meta" "$AI_METAINFO"
    break
  done
  if have update-desktop-database; then
    update-desktop-database "$DATA_HOME/applications" >/dev/null 2>&1 || true
  fi
  case ":${PATH}:" in
    *":$HOME/.local/bin:"*) ;;
    *) PATH_HINT="$HOME/.local/bin" ;;
  esac
}

font_hint() {
  have fc-list || return 0
  [ -z "$(fc-list :lang=zh family 2>/dev/null)" ] || return 0
  case "$FORMAT" in
    deb) fh_cmd="sudo apt install fonts-noto-cjk" ;;
    rpm)
      if have zypper; then fh_cmd="sudo zypper install google-noto-sans-cjk-fonts"; else fh_cmd="sudo dnf install google-noto-sans-cjk-fonts"; fi
      ;;
    *)
      if have pacman; then fh_cmd="sudo pacman -S noto-fonts-cjk"; else fh_cmd="Noto Sans CJK"; fi
      ;;
  esac
  warn "$M_FONT_HINT" "$fh_cmd"
}

do_install() {
  [ "$(uname -s)" = "Linux" ] || die "$M_NOT_LINUX"
  detect_arch
  detect_glibc
  detect_distro
  if [ -z "$FORMAT" ]; then FORMAT=$(detect_format); fi
  case "$FORMAT" in
    deb) PKG_EXT=deb ;;
    rpm) PKG_EXT=rpm ;;
    appimage) PKG_EXT=AppImage ;;
    *) die "$M_BAD_FORMAT" "$FORMAT" ;;
  esac
  [ "$FORMAT" != appimage ] || [ -z "$CONFIG_OWNER" ] || die "$M_USER_NOT_ROOT"
  PKG_FILE="Horosa-Desktop-linux-${ARCH_TAG}.${PKG_EXT}"
  SUMS_FILE="SHA256SUMS-desktop.txt"
  [ "$ARCH_TAG" = "x64" ] || SUMS_FILE="SHA256SUMS-desktop-${ARCH_TAG}.txt"

  say "$M_SYSTEM" "$DISTRO_NAME" "$(uname -m)" "$GLIBC"
  say "$M_PLAN" "${VERSION:-$M_LATEST}" "$PKG_FILE"

  TMP=$(mktemp -d "${TMPDIR:-/tmp}/horosa-install.XXXXXX")
  # shellcheck disable=SC2064
  trap "rm -rf '$TMP'" EXIT
  trap 'exit 130' INT
  trap 'exit 143' TERM

  fetch "$SUMS_FILE" "$TMP/$SUMS_FILE"
  fetch "$PKG_FILE" "$TMP/$PKG_FILE"
  verify first

  LAUNCH_CMD="" PATH_HINT=""
  case "$FORMAT" in
    deb) install_deb ;;
    rpm) install_rpm ;;
    appimage) install_appimage ;;
  esac
  write_language_choice

  echo
  if [ "$DRY_RUN" = 1 ]; then
    say "$M_DRY_DONE"
    return 0
  fi
  ok "$M_DONE"
  say "$M_LAUNCH_MENU" "$LAUNCH_CMD"
  if [ -n "$APP_LANG" ]; then
    say "$M_FIRST_RUN_LANG" "$(lang_name "$APP_LANG")"
  else
    say "$M_FIRST_RUN"
  fi
  [ -z "$PATH_HINT" ] || warn "$M_PATH_HINT" "$PATH_HINT"
  font_hint
}

# ───────────────────────────── uninstall ─────────────────────────────

do_uninstall() {
  du_found=0
  [ -z "$CONFIG_OWNER" ] || HOME=$OWNER_HOME # sudo 下要找的是那个人装的,不是 root 的
  appimage_paths
  du_status=""
  if have dpkg-query; then du_status=$(dpkg-query -W -f='${Status}' "$PKG_NAME" 2>/dev/null) || du_status=""; fi
  if [ "$du_status" = "install ok installed" ]; then
    du_found=1
    setup_sudo deb
    step "$M_UNINSTALLING" "apt"
    # shellcheck disable=SC2086
    run $SUDO env DEBIAN_FRONTEND=noninteractive apt-get remove -y "$PKG_NAME"
  elif have rpm && rpm -q "$PKG_NAME" >/dev/null 2>&1; then
    du_found=1
    setup_sudo rpm
    if have dnf; then
      step "$M_UNINSTALLING" "dnf"
      # shellcheck disable=SC2086
      run $SUDO dnf remove -y "$PKG_NAME"
    elif have zypper; then
      step "$M_UNINSTALLING" "zypper"
      # shellcheck disable=SC2086
      run $SUDO zypper --non-interactive remove "$PKG_NAME"
    else
      step "$M_UNINSTALLING" "rpm"
      # shellcheck disable=SC2086
      run $SUDO rpm -e "$PKG_NAME"
    fi
  fi
  if [ -f "$AI_FILE" ]; then
    du_found=1
    step "$M_UNINSTALLING" "AppImage"
    # 只删本脚本装的东西:固定路径的 AppImage 与图标;软链接指向它才删;菜单项带本脚本的标记才删
    if [ -L "$AI_BIN" ] && [ "$(readlink "$AI_BIN")" = "$AI_FILE" ]; then run rm -f "$AI_BIN"; fi
    if [ -f "$AI_DESKTOP" ] && file_has_line "$AI_DESKTOP" 'X-Horosa-Installed-By=install.sh'; then
      run rm -f "$AI_DESKTOP"
      [ ! -f "$AI_METAINFO" ] || run rm -f "$AI_METAINFO"
    fi
    run rm -f "$AI_FILE" "$AI_ICON"
    [ "$DRY_RUN" = 1 ] || rmdir "$AI_DIR" 2>/dev/null || true
    if have update-desktop-database; then
      update-desktop-database "$DATA_HOME/applications" >/dev/null 2>&1 || true
    fi
  fi
  if [ "$du_found" = 0 ]; then
    say "$M_UNINSTALL_NONE"
    return 0
  fi
  case "$(app_command_target)" in
    "$AI_FILE" | /usr/bin/horosa-desktop-installer) run rm -f "$AI_BIN" ;;
  esac
  # 安装时留给应用的语言选择是本脚本的东西,一并收走
  [ ! -f "$SHARED_DIR/installer-ui-language.txt" ] || run rm -f "$SHARED_DIR/installer-ui-language.txt"
  echo
  if [ "$DRY_RUN" = 1 ]; then
    say "$M_DRY_DONE"
    return 0
  fi
  ok "$M_UNINSTALL_DONE"
  say "$M_DATA_KEPT"
  for du_dir in \
    "$DATA_HOME/$APP_ID" \
    "$DATA_HOME/Horosa" \
    "$DATA_HOME/HorosaData" \
    "${XDG_CONFIG_HOME:-$HOME/.config}/$APP_ID" \
    "${XDG_CACHE_HOME:-$HOME/.cache}/$APP_ID" \
    "${XDG_CACHE_HOME:-$HOME/.cache}/Horosa"; do
    [ -e "$du_dir" ] && say "  %s" "$du_dir"
  done
  return 0
}

# ───────────────────────────── main ─────────────────────────────

main() {
  FORMAT=${HOROSA_FORMAT:-}
  VERSION=${HOROSA_VERSION:-}
  BASE=${HOROSA_RELEASE_BASE:-$DEFAULT_BASE}
  LANG_OPT=${HOROSA_LANG:-}
  FROM_DIR="" DRY_RUN=0 ACTION=install ASSUME_YES=0

  # 先定语言(--lang 可能排在后面;报错也要用对语言)
  m_prev=""
  for m_arg in "$@"; do
    case "$m_prev" in --lang) LANG_OPT=$m_arg ;; esac
    case "$m_arg" in --lang=*) LANG_OPT=${m_arg#--lang=} ;; esac
    m_prev=$m_arg
  done
  # APP_LANG = a language somebody actually chose (--lang, HOROSA_LANG, or the question below); it is handed
  # to the desktop app. Empty = nobody chose: messages follow the system, and so does the app on first launch.
  UI_LANG="" APP_LANG=""
  [ -z "$LANG_OPT" ] || APP_LANG=$(lang_of "$LANG_OPT")
  UI_LANG=$APP_LANG
  [ -n "$UI_LANG" ] || UI_LANG=$(detect_lang)
  load_messages "$UI_LANG"
  setup_colors
  [ -z "$LANG_OPT" ] || [ -n "$APP_LANG" ] || die "$M_BAD_LANG" "$LANG_OPT"

  while [ $# -gt 0 ]; do
    case "$1" in
      -h | --help)
        printf '%s\n' "$M_HELP"
        exit 0
        ;;
      --uninstall) ACTION=uninstall ;;
      --dry-run) DRY_RUN=1 ;;
      --user) FORMAT=appimage ;;
      --format | --version | --lang | --from | --base)
        [ $# -ge 2 ] || die "$M_OPT_NEEDS_VALUE" "$1"
        case "$1" in
          --format) FORMAT=$2 ;;
          --version) VERSION=$2 ;;
          --from) FROM_DIR=$2 ;;
          --base) BASE=$2 ;;
        esac
        shift
        ;;
      --format=*) FORMAT=${1#*=} ;;
      --version=*) VERSION=${1#*=} ;;
      --from=*) FROM_DIR=${1#*=} ;;
      --base=*) BASE=${1#*=} ;;
      --lang=*) ;;
      -y | --yes) ASSUME_YES=1 ;;
      *) die "$M_UNKNOWN_OPT" "$1" ;;
    esac
    shift
  done
  FORMAT=$(printf '%s' "$FORMAT" | tr '[:upper:]' '[:lower:]')
  VERSION=${VERSION#v}
  BASE=${BASE%/}

  app_config_dir
  m_existing=$(existing_app_lang)
  if [ -z "$APP_LANG" ]; then
    if [ "$ACTION" = install ] && can_ask; then
      # 默认项:这个账户上星阙已经在用的语言;没用过就是系统语言
      ask_language "${m_existing:-$UI_LANG}"
      APP_LANG=$CHOSEN_LANG
      # 终端显示不了中文时,提示仍用英文,选的语言照样交给应用
      if [ "$APP_LANG" = en ] || term_utf8; then UI_LANG=$APP_LANG; fi
      load_messages "$UI_LANG"
    elif [ "$ACTION" = uninstall ] && [ -n "$m_existing" ]; then
      # 卸载不提问:用星阙自己正在用的语言说话
      if [ "$m_existing" = en ] || term_utf8; then UI_LANG=$m_existing; fi
      load_messages "$UI_LANG"
    fi
  fi

  printf '%s\n' "${C_BOLD}${M_TITLE}${C_OFF}"
  [ -z "$APP_LANG" ] || say "$M_LANG_SET" "$(lang_name "$APP_LANG")"
  if [ "$ACTION" = uninstall ]; then
    do_uninstall
  else
    do_install
  fi
}

main "$@"
