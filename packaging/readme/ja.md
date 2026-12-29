<div align="center">

[简体中文](README.md) · [繁體中文](README_ZH_HANT.md) · [English](README_EN.md) · **日本語**

# 星闕 Horosa · Linux 版

### 東洋と西洋の占術をひとつにまとめたデスクトップ・ワークステーション

26 の技法、オフラインのチャート作成、推運、AI 解析。*地表最强全能玄学术数 Linux 工作站*

{{BADGES}}

**[⬇️ ダウンロード](#ja-4)** · **[🖼 スクリーンショット](#screenshots)** · **[📚 機能一覧](#ja-3)** · [🐧 Linux 版と macOS 版の違い](#ja-5) · [🤖 AI から使う](#mcp) · [📜 すべてのリリース]({{GH}}/releases)

</div>

---

## 目次

1. [Horosa とは](#ja-1)
2. [技術スタック](#ja-2)
3. [機能一覧（命・卜・ツール）](#ja-3)
4. [ダウンロードとインストール](#ja-4)
5. [Linux 版について（違い・データの場所・既知の制限）](#ja-5)
6. [ソースからビルドする](#ja-6)
7. [リポジトリの構成と macOS 版への追従](#ja-7)
8. [ヘッドレス・MCP・REST](#mcp)
9. [よくある質問とトラブルシューティング](#ja-9)
10. [ライセンスとサードパーティ](#ja-10)
11. [謝辞](#ja-11)
12. [ドキュメントと入口](#ja-12)

---

<a id="ja-1"></a>

## 1. Horosa とは

Horosa（星闕）は、伝統的な占術のほとんどをひとつのアプリに収めた、占術のためのデスクトップ・ワークステーションです。西洋占星術（ネイタルチャート、推運の全系統、相性チャート）と、中国の術数（四柱推命、紫微斗数、奇門遁甲、六壬、太乙、六爻、風水、七政四余）、インド占星術、ヘレニズム占星術、ハンブルク学派の定量チャート、タロット、ジオマンシーなどをひとつのアプリで扱い、その上に複数の LLM による AI 解析を組み込んでいます。

目指しているのは、**用途ごとに別々の占術 Web サイトを行き来しなくてよいこと、そして下で動く Python / Java / 天体暦のランタイムを自分で組み立てなくてよいこと**です。パッケージをひとつダウンロードすれば、完成したアプリがそのまま開き、チャート作成はオフラインで動きます。

**このリポジトリは星闕の Linux 版です。** 機能は [macOS 版]({{MAC}}) と同じソース、同じバージョン番号で、その上に Linux 向けの調整（システムのパス、ポートの確認、通知、ファイルマネージャー、メニューバーとショートカット、画面の中のシステムの呼び方、ランタイムの配置など）を重ね、AppImage / deb / rpm と Linux 用ランタイムを作っています。

- **現在のバージョン**：{{VER}}（ランタイム `{{RT}}`）、macOS 版のリリースに追従
- **対応環境**：Linux x86_64 と arm64（aarch64）、glibc 2.35 以降（Ubuntu 22.04 / Debian 12 / Fedora 37 以降）、WebKitGTK 4.1 が必要
- **パッケージ**：AppImage（どのディストリビューションでも）· deb（Ubuntu / Debian / Mint）· rpm（Fedora / openSUSE）
- **表示言語**：日本語 · 簡体字中国語 · 繁体字中国語 · 英語
- **ライセンス**：AGPL-3.0-only

### 表示言語

Horosa の画面は日本語・簡体字中国語・繁体字中国語・英語から選べます。ページ上部の **設定** で切り替えると、すぐに反映され、次回以降も記憶されます。

- **インストール時にも選べます**：一行コマンドのインストーラーは、最初に言語を質問します。パッケージを直接開いた場合、初回起動はシステムの言語に従い、その画面の右上でいつでも切り替えられます。
- **アプリ全体が切り替わります**：ボタン、説明文、チャートのラベル、右側のタブ、ヘルプマニュアルに加え、ウィンドウのメニューバー、システムダイアログ、起動・環境設定・診断の各ウィンドウも対象です。
- **字形も言語に合わせます**：同じ漢字でも中国大陸・台湾・日本で形が異なります。対応するフォントが入っていれば、日本語の画面では日本の字形で表示します。
- **用語は英語圏の文献に合わせています**：英語の画面では、各技法の英語の書籍や研究で使われる名称を採用し（例：奇門・太乙の八門は Gate、六壬の四課は Four Prognostications）、ひとつの技法の中では一つの概念に一つの用語を当てています。ヘルプマニュアルには中英対照の用語集があります。
- **出典は原文のまま**：古典からの引用、歴史上の記録、人名は原文どおりに表示し、名家の印章も漢字のままです。

<a id="screenshots"></a>

{{SHOTS}}

<sub>スクリーンショットは macOS 版で撮影したものです。Linux 版も同じ画面で、ウィンドウの枠はお使いのデスクトップ環境（GNOME / KDE など）に従います。</sub>

---

<a id="ja-2"></a>

## 2. 技術スタック

| 層 | 技術 | 補足 |
| --- | --- | --- |
| デスクトップシェル | **Tauri 2（Rust）+ WebKitGTK 4.1** | ネイティブシェル：ライフサイクル / ウィンドウ / ランタイム起動 / 更新の確認 / ズームの保存。Linux では画面が WebKitGTK の中で動く |
| フロントエンド | **React 17 + UMI 3 + TypeScript / JS**、Ant Design | D3 によるチャート描画、Three.js の 3D、ECharts の地図 |
| バックエンド（業務） | **Java 17 / Spring Boot 2.7**（マルチモジュール Maven） | 占星術と中国術数の中核サービス。ランタイムに jlink で絞った JRE 17（CDS アーカイブ付き）を同梱 |
| バックエンド（計算） | **Python 3.12**（python-build-standalone） | Swiss Ephemeris（`pyswisseph`）+ flatlib（改修版）+ 同梱の伝統術数エンジン。CherryPy REST |

**お使いのコンピュータの中で**：シェルがランタイムの Java バックエンドと Python 計算エンジンを起動し（ポートは動的に割り当てるので、複数起動しても、ほかのソフトウェアとも衝突しません）、画面はシェルの WebView で動きます。天体暦や古典ライブラリなどのデータはランタイムに含まれているので、チャート作成も推運もネットワークを必要としません。AI 解析は、設定したモデルのインターフェース（Anthropic / OpenAI / Gemini / Ollama など）へバックエンド経由で送ります。

**ランタイムパッケージ**（`horosa-runtime-linux-x64.tar.gz`、約 650 MB、展開後は約 1.5 GB）：フロントエンドの成果物 + Java バックエンド + 絞り込んだ JRE + 独立した Python とすべての依存関係。初回起動時にシェルがダウンロードして検証し、ユーザーのディレクトリに入れます。その後はオフラインで使えます。

---

<a id="ja-3"></a>

{{FEATURES}}

---

<a id="ja-4"></a>

## 4. ダウンロードとインストール

### 一行コマンドでインストール（おすすめ）

```bash
curl -fsSL https://raw.githubusercontent.com/{{REPO}}/main/install.sh | sh
```

スクリプトがこのコンピュータの CPU とディストリビューションを判定し、[Releases]({{GH}}/releases/latest) から合うパッケージ（Debian / Ubuntu 系は deb、Fedora / openSUSE は rpm、それ以外は AppImage）をダウンロードし、SHA-256 を確認してからインストールします。

**最初に言語を選びます。** スクリプトはまず、どの言語を使うかを質問します（English / 简体中文 / 繁體中文 / 日本語。既定はシステムの言語なので、Enter を押すだけでかまいません）。その後のメッセージはすべて選んだ言語になり、星闕を初めて開いたとき（ランタイムをダウンロードする画面とメイン画面）も同じ言語です。

{{PROMPT:4}}

| したいこと | コマンド |
| --- | --- |
| 現在のユーザーだけに入れる。管理者パスワードは不要（AppImage） | `curl -fsSL https://raw.githubusercontent.com/{{REPO}}/main/install.sh \| sh -s -- --user` |
| 何をするかだけを見る。何も変更しない | `… \| sh -s -- --dry-run` |
| バージョンを指定する | `… \| sh -s -- --version {{VER}}` |
| 質問なしで言語を指定する | `… \| sh -s -- --lang ja`（または `zh-CN`、`zh-TW`、`en`） |
| 何も質問せず、システムの言語に従う（スクリプトや CI で） | `… \| sh -s -- -y` |
| アンインストール（出生図と設定は残る） | `… \| sh -s -- --uninstall` |
| すべてのオプション | `… \| sh -s -- --help` |

ネット上のスクリプトをそのまま sh に渡したくない場合は、`curl -fsSLO https://raw.githubusercontent.com/{{REPO}}/main/install.sh` でダウンロードし、内容を確認してから `sh install.sh` を実行してください。以下の手順で手動インストールもできます。

### インストール中の言語

- **一行コマンドの場合**：最初に選んだ言語が、インストールのメッセージ、初回起動の画面、メイン画面のすべてに使われます。すでに星闕を使っているアカウントで入れ直すときは、今の言語が既定になり、別の言語を選ぶとそれに切り替わります。
- **deb / rpm / AppImage を直接開いた場合**（スクリプトを使わない場合）：**初回起動**（ランタイムをダウンロードする画面）はシステムの言語に従います。日本語のシステムは日本語、簡体字のシステムは簡体字、台湾 / 香港 / マカオの繁体字のシステムは繁体字、それ以外は英語です。判定の順序は多くの Linux アプリと同じ `LANGUAGE` → `LC_ALL` → `LC_MESSAGES` → `LANG` です。
- その画面の右上に **简体中文 / 繁體中文 / English / 日本語** の四つのボタンがあり、途中でも切り替えられます。選んだ言語はメイン画面に引き継がれ、後から「設定」でも変えられます。
- すでに使っている方の言語は、更新しても変わりません。
- アプリメニューの名前もシステムの言語に従います（中国語と日本語では「星阙」「星闕」、それ以外では Horosa）。GNOME の「ソフトウェア」と KDE Discover の説明文も四つの言語があります。
- 言語を指定して起動する（パッケージの確認など）：`HOROSA_LANG=ja`（または `zh_CN`、`zh_TW`、`en`）。

<table>
<tr>
<td width="50%"><img src="docs/screenshots/ja/setup.png" alt="初回起動（日本語のシステム）" /><br/><sub>日本語のシステムでの初回起動。右上でいつでも切り替え可能</sub></td>
<td width="50%"><img src="docs/screenshots/en/setup.png" alt="初回起動（英語のシステム）" /><br/><sub>英語のシステムでの初回起動</sub></td>
</tr>
</table>

### 手動でダウンロード

**[Releases]({{GH}}/releases/latest)** から、下のどれかひとつをダウンロードしてください。初回起動時にランタイム（約 650 MB）を自動でダウンロードして入れ、その後はオフラインで使えます。

ファイル名の `x64` は Intel / AMD の 64 ビット機（ほとんどのデスクトップとノート）です。ARM 機（Raspberry Pi 4 / 5、ARM ノート、ARM のクラウド）では、下のコマンドの `x64` を `arm64` に置き換えてください。わからないときは `uname -m` を実行します。`x86_64` なら x64、`aarch64` なら arm64 です。

#### AppImage（どのディストリビューションでも、インストール不要）

```bash
chmod +x Horosa-Desktop-linux-x64.AppImage
./Horosa-Desktop-linux-x64.AppImage
```

AppImage は依存関係を宣言しないので、システムに WebKitGTK 4.1 と GTK 3 が必要です（デスクトップ版にはたいてい入っています。ない場合、Ubuntu / Debian：`sudo apt install libwebkit2gtk-4.1-0`、Fedora：`sudo dnf install webkit2gtk4.1`、Arch：`sudo pacman -S webkit2gtk-4.1`、openSUSE：`sudo zypper install libwebkit2gtk-4_1-0`）。libfuse2 は不要です。コンテナなど FUSE のない環境では `--appimage-extract-and-run` を付けて実行します。

#### deb（Ubuntu / Debian / Linux Mint）

```bash
sudo apt install ./Horosa-Desktop-linux-x64.deb
```

依存関係（`libwebkit2gtk-4.1-0`、`libgtk-3-0`）は apt が自動で入れます。アンインストール：`sudo apt remove horosa`。

#### rpm（Fedora / openSUSE）

```bash
sudo dnf install ./Horosa-Desktop-linux-x64.rpm                             # Fedora
sudo zypper install --allow-unsigned-rpm ./Horosa-Desktop-linux-x64.rpm     # openSUSE
```

依存関係はライブラリ名（`libwebkit2gtk-4.1.so.0`、`libgtk-3.so.0`）で宣言しているので、どちらのパッケージマネージャーでも自動で入ります。アンインストール：`sudo dnf remove horosa` / `sudo zypper remove horosa`。

インストール後は、アプリメニューの「星闕」（日本語・中国語以外のシステムでは Horosa）から開きます。アンインストールしてもデータは消えません。次の節の「データの場所」を参照してください。

### 動作環境

| 項目 | 要件 |
| --- | --- |
| CPU | x86_64 または arm64（aarch64） |
| システム | glibc 2.35 以降：Ubuntu 22.04、Debian 12、Fedora 37、Linux Mint 21、openSUSE Tumbleweed、Arch / Manjaro 以降 |
| フォント | Noto CJK など、日本語と簡体字中国語を含むフォント（盤面と古典の引用に中国語の漢字を使います） |
| グラフィックス | WebKitGTK 4.1。X11 と Wayland の両方に対応 |
| ディスク | 約 2 GB（ランタイム 1.5 GB + ダウンロードのキャッシュ） |
| メモリ | 4 GB 以上を推奨 |

リリースのたびに、自動ビルドが下のディストリビューションのまっさらな環境でパッケージを入れて実際に起動し、最初のチャートが描かれること、終了時にバックグラウンドのサービスがすべて止まることを確認しています：

| ディストリビューション | deb | rpm | AppImage |
| --- | :-: | :-: | :-: |
| Ubuntu 22.04 | ✓ | | ✓ |
| Ubuntu 24.04 | ✓（x64 · arm64） | | ✓ |
| Debian 12 | ✓ | | ✓（arm64） |
| Debian 13 | ✓ | | |
| Fedora（最新版） | | ✓（x64 · arm64） | ✓ |
| openSUSE Tumbleweed | | ✓ | |
| Arch Linux | | | ✓ |

表にないディストリビューション（Mint、Pop!_OS、Manjaro、EndeavourOS、Zorin、Kali など）でも、上の要件を満たしていれば、AppImage か、元になったディストリビューションのパッケージが使えます。

---

<a id="ja-5"></a>

## 5. Linux 版について

### macOS 版との違い

| | macOS 版 | Linux 版 |
| --- | --- | --- |
| パッケージ | 署名・公証済みの `.pkg`（すべて同梱） | AppImage / deb / rpm（シェル）+ 初回起動時にランタイムをダウンロード |
| ランタイムの場所 | `/Users/Shared/Horosa` またはユーザーのディレクトリ | `~/.local/share/com.horacedong.horosa/runtime/current` |
| アプリの更新 | アプリ内でダウンロードして置き換え | 新しいバージョンを通知。Releases から新しいパッケージを入れる |
| ランタイムの更新 | 部品ごとの差分更新 | 新しいパッケージを入れた後の初回起動時に手元のコンポーネントを確認し、変わった部分だけをダウンロード |
| リンク / ファイルを開く | `open` | `xdg-open`（システムの既定のアプリに従う） |
| 通知 | 通知センター | `notify-send`（libnotify） |
| API キーの保存先 | キーチェーン | システムのキーリング（GNOME Keyring / KWallet）。キーリングのサービスがない場合は暗号化せず、アプリのデータディレクトリに保存 |
| ショートカット | ⌘ 系 | Ctrl 系：コマンドパレット Ctrl+K、新規 Ctrl+N、保存 Ctrl+S、ショートカット一覧 Ctrl+/。画面とヘルプの表記も Ctrl に合わせています |
| メニューバー | 画面上部のシステムメニュー | ウィンドウ内のメニューバー。終了 Ctrl+Q、ウィンドウを閉じる Ctrl+W、全画面 F11。タイトルは表示言語に従う |
| 閉じたあとの待機 | — | メニュー「星闕 → 閉じたあともバックグラウンドで待機」。初期状態はオフ。オンにすると、閉じてもウィンドウを隠すだけで、次の起動ですぐに戻る |
| 画面の中のシステムの呼び方 | Finder、この Mac、システム設定 | ファイルマネージャー、このコンピュータ。権限やパスの説明も Linux の実際に合わせています（四つの言語すべて） |
| 古典の図版 / 影印のキャッシュ | `~/Library/Application Support/Horosa`、`~/Library/Caches/Horosa` | `~/.local/share/HorosaData`、`~/.cache/Horosa`（以前のバージョンが `~/Library` に書いたものは自動で移動） |
| 漢字のフォント | PingFang / Songti などのシステムフォント | 入っているフォント（Noto CJK → 源ノ角ゴシック / 源ノ明朝 → IPA など）に自動で割り当て。日本語・簡体字・繁体字それぞれの字形を使う |
| 報告書の PDF 書き出し | システムの Web エンジンで組版 | WebKitGTK で組版。文字はベクターで、選択も検索もできる |
| 終了 / ログアウト | アプリの終了とともにサービスも停止 | 同じ。ログアウト、シャットダウン、`kill` の SIGTERM も通常の終了として扱う |

機能、チャートの結果、読み込み / 書き出しの形式は macOS 版と同じで、データは相互に移せます。

### データの場所

| 内容 | パス |
| --- | --- |
| アプリのデータ（出生図、設定、ログ） | `~/.local/share/com.horacedong.horosa/` |
| ランタイム | `~/.local/share/com.horacedong.horosa/runtime/current/` |
| ログ | `~/.local/share/com.horacedong.horosa/logs/` |
| 古典の図版パック（任意） | `~/.local/share/HorosaData/dianji_figures/` |
| 影印本のページキャッシュ | `~/.cache/Horosa/dianji_scans/` |
| 自動バックアップ | 「ドキュメント」フォルダーの `Horosa Backups/` |

`XDG_DATA_HOME` / `XDG_CACHE_HOME` を設定している場合はそちらに従います。星闕を完全に消すには、パッケージをアンインストールしてから上のディレクトリを削除してください。

### 既知の制限

- アプリ本体は自動では置き換わりません。新しいバージョンは手動でパッケージを入れてください。ランタイムは対応するものが自動で入ります。
- API キーは暗号化して保存し、マスターキーをシステムのキーリング（GNOME Keyring / KWallet）に置きます。キーリングのサービスがないシステムでは暗号化されず、アプリのデータディレクトリに保存されます。
- 一部のグラフィックスドライバーと Wayland の組み合わせで、白い画面や表示の乱れが起きることがあります。[トラブルシューティング](#ja-9)を参照してください。
- arm64 のパッケージは、自動ビルドが ARM 機で作成して起動まで確認していますが、実機で長く使った報告はまだありません。問題があれば [Issue]({{GH}}/issues) でお知らせください。
- 文字の幅はシステムのフォントによるため、英語や日本語の画面では一部のボタンが二行になることがあります。

---

<a id="ja-6"></a>

## 6. ソースからビルドする

```bash
# 1. システムの依存関係（Ubuntu / Debian）
sudo apt install libwebkit2gtk-4.1-dev libxdo-dev libayatana-appindicator3-dev \
  librsvg2-dev patchelf file curl rsync patch rpm build-essential

# 2. Node 18 以降と Rust（rustup）が必要。JDK 17 と Maven は、決まったバージョンをスクリプトがダウンロードする
git clone {{GH}}.git && cd Horosa-Linux
bash packaging/build_linux.sh
```

成果物は `dist/` に入ります：

| ファイル | 内容 |
| --- | --- |
| `Horosa-Desktop-linux-x64.AppImage` | デスクトップシェル（AppImage） |
| `Horosa-Desktop-linux-x64.deb` | デスクトップシェル（deb） |
| `Horosa-Desktop-linux-x64.rpm` | デスクトップシェル（rpm） |
| `horosa-runtime-linux-x64.tar.gz` + `.sha256` | ランタイムパッケージ |
| `SHA256SUMS-desktop.txt` | デスクトップパッケージのチェックサム |

arm64 機でビルドするとファイル名が `arm64` になります（チェックサムは `SHA256SUMS-desktop-arm64.txt`）。ネイティブビルドのみで、クロスコンパイルには対応しません。シェルだけを変えたときは `bash packaging/build_linux.sh --skip-runtime` でランタイムを省略できます。正式なパッケージは、glibc 2.35 のシステムでも動くように、すべて GitHub Actions の Ubuntu 22.04 でビルドしています。新しいシステムで作ったランタイムは、そのコンピュータでの利用に限ってください。

---

<a id="ja-7"></a>

## 7. リポジトリの構成と macOS 版への追従

```
app/                   macOS 版のあるリリースの完全なソース + 適用済みの Linux 向け調整（そのままビルドできる）
linux-adaptations/
  files/               Linux で追加したファイル（platform/、tauri.linux.conf.json、release_config.linux.json）
  wording.py           文言の層：Mac でしか成り立たない表現を規則で Linux 向けに書き換える（四つの言語と対照表をまとめて）
  patches/             既存ファイルへの Linux 向け変更（一ファイルに一パッチ）
  apply.sh             調整層の適用 / 確認（何度実行しても同じ。--check は確認のみ）
  sync_from_mac.sh     macOS の新しいバージョンへの追従：app/ を丸ごと置き換え → 調整層を適用 → UPSTREAM.json を書く
  regen_patch.py       app/ のファイルを直した後、対応するパッチを作り直す
packaging/             ビルドとパッケージングのスクリプト、ディストリビューションごとの起動テスト smoke_test.sh
UPSTREAM.json          現在の app/ に対応する macOS のタグとコミット
```

- **macOS 版への追従**：`bash linux-adaptations/sync_from_mac.sh v{{VER}}`。パッチが当たらない（上流が同じ場所を変えた）場合は止まり、どのパッチかを示します。対処は [linux-adaptations/README.md](linux-adaptations/README.md) を参照してください。
- **Linux 向けの動作を変える**：`app/` を直したら、必ず `regen_patch.py` で調整層に反映し、`apply.sh --check` が通ることを確認します。そうしないと次の追従で失われます。
- **判定の方法**：パッチが当たっているかどうかは、目印の文字列ではなく、きれいに逆適用できるかどうかで判断します。半分だけ取り込まれた、半分だけ当たったという状態は、見過ごされずにその場でエラーになります。
- 人と AI エージェントのための保守の決まり：[AGENTS.md](AGENTS.md)。

---

<a id="mcp"></a>

## 8. ヘッドレス・MCP・REST

星闕の AI ツール（記録、チャート作成、相性データ、流派別の択日、著名人データベース、玄学史など）は、すべて外部の AI から呼び出せます：

- **デスクトップ版に内蔵**：「AI 解析」で外部エージェントの接続をオンにすると、Claude、Cursor、Codex などがシェルの MCP / REST インターフェースから星闕のツールを呼び出せます（既定はオフ）。
- **ターミナルの `./horosa`**（`app/` の中）：`./horosa doctor` / `./horosa tools` / `./horosa call <ツール> k=v …`。Linux では `runtime/linux/` の Java と Python を自動で見つけます。一括準備の `./horosa setup` は今のところ macOS のみなので、Linux では先に上の節の手順でビルドしてください。
- **デスクトップの画面は不要で、術数エンジンだけがほしい場合**：[Horosa Skill](https://github.com/Horace-Maxwell/horosa-skill) を使ってください。公式の linux-x64 ランタイムがあり、`uvx` の一行で AI につながります。
- 使い方の全体と各 AI クライアントの設定は [app/docs/HEADLESS.md](app/docs/HEADLESS.md) にあります。

---

<a id="ja-9"></a>

## 9. よくある質問とトラブルシューティング

**Python や Java を自分でインストールする必要はありますか？**
いいえ。初回起動時にダウンロードするランタイムに、独立した Python 3.12 と絞り込んだ JRE 17 が入っています。

**初回起動の準備の画面から進みません。**
約 650 MB のランタイムをダウンロードしています。進み具合はパーセントで表示されます。回線が切れても自動でつなぎ直し、ダウンロード済みの分は残ります。星闕を終了したりパソコンを再起動したりしても、続きから再開します。環境変数やデスクトップの設定にあるプロキシは自動で使われます。3 分間データを受信できないときは止まり、「ダウンロードを続ける」「ブラウザでダウンロード」「ダウンロード済みのファイルを選択」の三つから選べます。

**ダウンロードが何度も失敗する、またはこのパソコンがネットワークにつながっていない？**
ブラウザや別のパソコンで [{{RT}} のリリースページ]({{GH}}/releases/tag/v{{RT}}) から `horosa-runtime-linux-x64.tar.gz`（ARM のパソコンは `arm64` のほう。展開は不要）をダウンロードし、このパソコンの「ダウンロード」フォルダに置いて星闕を開くと、自動で見つけて検証します。別の場所に置いた場合は、失敗を知らせる画面で「ダウンロード済みのファイルを選択」を押してください。それでもうまくいかないときは、メニューの「診断」から診断パッケージを書き出せます。接続が切れた理由も記録されています。

**画面が白い、ちらつく、表示が乱れる場合は？**
一部の NVIDIA ドライバーと Wayland の組み合わせでよく起こります。グラフィックスが NVIDIA（プロプライエタリドライバー）だけのコンピュータでは、星闕が起動時に下の一つ目の設定を自動で使います。それ以外では、まずこの方法で起動して改善するか試してください：

```bash
WEBKIT_DISABLE_DMABUF_RENDERER=1 ./Horosa-Desktop-linux-x64.AppImage
```

直らない場合は `WEBKIT_DISABLE_COMPOSITING_MODE=1` を試してください（ハードウェア合成を切るので、3D の天球などは遅くなります）。どちらもドライバーの問題を避けるためのもので、正常に表示できるコンピュータ（Intel + NVIDIA の構成、GNOME Wayland で測定）では速くならず、ウィンドウの大きさを変えるときはかえって重くなるため、すべての環境の既定にはしていません。自動の設定が合わないときは `HOROSA_GPU_WORKAROUND=0` で切れます。グラフィックス、ディストリビューション、デスクトップ環境と結果を [Issues]({{GH}}/issues) で教えてください。

**表示言語を切り替えるには？**
右上の「設定」で、简体・繁體・English・日本語 から選びます。メニューバーとシステムダイアログも一緒に切り替わります。

**盤面の漢字が四角（□）になります。**
漢字のフォントが入っていません（星闕が一度だけお知らせします）。Noto CJK を入れてから開き直してください。コマンドは次の項目にあります。

**もっと速く開くには？**
メニュー「星闕」の「閉じたあともバックグラウンドで待機」をオンにします。以後、閉じてもウィンドウは隠れるだけで、次に起動すると同じページがすぐに戻ります。待機中もバックグラウンドのサービスはメモリを使います。2 時間使わなかったとき、または新しい版を入れたときは自動的に終了します。すぐに終了するには Ctrl+Q を使います。

**漢字が中国の字形で表示される、タブの切り替えが遅い場合は？**
星闕は、画面で使うフォントを、入っているフォントに自動で割り当てます。日本語のフォントが一つもないと中国の字形になり、漢字のフォント自体がないと WebKit が一字ずつ代わりを探すため遅くなります。Noto CJK を入れると解決します（Ubuntu / Debian：`sudo apt install fonts-noto-cjk`、Fedora：`sudo dnf install google-noto-sans-cjk-fonts google-noto-serif-cjk-fonts`、Arch：`sudo pacman -S noto-fonts-cjk`、openSUSE：`sudo zypper install google-noto-sans-jp-fonts`）。

**更新でデータが消えることはありますか？**
いいえ。更新が置き換えるのはプログラムとランタイムだけで、出生図、占断の記録、設定はアプリのデータディレクトリに残ります。

**macOS / Windows 版とデータをやり取りできますか？**
できます。「完全バックアップ」で書き出し、もう一方のコンピュータで読み込んでください。

**Linux 版と macOS 版の機能は同じですか？**
同じです。ソースもバージョン番号も同じで、違いはシステムとの連携の部分だけです。[第 5 節](#ja-5)を参照してください。

---

<a id="ja-10"></a>

## 10. ライセンスとサードパーティ

- **このプロジェクト**：[AGPL-3.0-only](LICENSE)。
- **法務とプライバシー**：利用規約 / プライバシーポリシー / セキュリティ / ネットワーク / オープンソース表示は [app/docs/legal](app/docs/legal/) を参照（中国語と英語）。
- **サードパーティ**：ライセンス本文を含む完全な一覧は [THIRD_PARTY_NOTICES.md](app/THIRD_PARTY_NOTICES.md) にあります。
  - 同梱の伝統術数エンジン：MIT を宣言している上流もあります（ライセンス本文は対応する `app/Horosa-Web/vendor/*/LICENSE` に保存）。ライセンスを宣言していない上流は別に記載し、オープンソースライセンスを仮定していません。
  - d3-celestial の天球参照データ（BSD 3-Clause。星座線 / IAU の境界 / 中国の三垣の派生データ）。
  - flatlib（改修版）。
  - Swiss Ephemeris（`pyswisseph`）。
  - Linux のランタイムには、ほかに [python-build-standalone](https://github.com/astral-sh/python-build-standalone)（Python ソフトウェア財団ライセンスなど）と [Eclipse Temurin](https://adoptium.net/) の JRE 17（GPLv2 + Classpath Exception）が入っています。

---

<a id="ja-11"></a>

## 11. 謝辞

系譜は大切です。Horosa はもともと **郑大哥** が作り、**荀爽-Herakleios** が設計に加わりました。二人は関連する App 版と Web 版を公開し、ほかの人が学び、参考にし、発展させられるようにしました。この Linux 版は、二人が築いた Horosa の体系、占術のワークフロー、公開して分かち合う精神の上に、そして macOS 版のすべての仕事の上に成り立っています。

中国の伝統的な占術について、長年にわたり Python のプロジェクトを公開し続けている [kentang2017](https://github.com/kentang2017) に特に感謝します。星闕はその計算エンジンのいくつかを統合または改変しています。MIT を宣言している上流は [`THIRD_PARTY_NOTICES.md`](app/THIRD_PARTY_NOTICES.md) と対応する同梱ディレクトリにライセンスを保存し、明示的な宣言のないプロジェクトは別に記載しています。Horosa Skill の Issue で Linux への対応を求め、Linux 版ビルドの土台を提供してくれた方々、そしてテストし、報告し、修正し続けてくれるすべての方に感謝します。

---

<a id="ja-12"></a>

## 12. ドキュメントと入口

- Linux 向け調整層の仕組み：[linux-adaptations/README.md](linux-adaptations/README.md)
- 保守の決まり（人と AI エージェント）：[AGENTS.md](AGENTS.md)
- 上流の macOS 版：[Horosa-MacOS]({{MAC}})
- アプリのソース：`app/Horosa-Web/` —— フロントエンドは `astrostudyui`、バックエンドは `astrostudysrv` と `astropy`、同梱エンジンは `vendor`
- コミュニティ文書：[CONTRIBUTING.md](app/CONTRIBUTING.md) · [SECURITY.md](app/SECURITY.md) · [SUPPORT.md](app/SUPPORT.md) · [CODE_OF_CONDUCT.md](app/CODE_OF_CONDUCT.md)

---

## 作者のほかのプロジェクト

- **[Horosa for macOS]({{MAC}})**：このリポジトリの上流。署名・公証済みの Apple Silicon 版
- **[Horosa for Windows]({{WIN}})**：同じワークステーションの Windows 版
- **[Horosa Skill](https://github.com/Horace-Maxwell/horosa-skill)**：Horosa のエンジンを、AI から呼べるエージェントスキルとして（Linux 対応）
- **[Horosa for Apple Watch](https://apps.apple.com/app/id6812405168)**：暦、四柱推命、大六壬、奇門遁甲、六爻をすべてウォッチ上でオフライン計算し、iPhone は不要。App Store で無料（中国本土では未配信）
- **[Horosa 3D for Meta Quest](https://github.com/Horace-Maxwell/Horosa-3D)**：天文館、3D チャート、プライマリー・ディレクションの天球を Meta Quest ヘッドセットで。すべてヘッドセット上で計算し、オフラインで動きます。Meta Horizon Store で配信中
- **[Horosa モバイルアプリの Mac 版](https://github.com/Horace-Maxwell/Horosa-PhoneAPP-Mac)**：荀爽が公開した Horosa のスマートフォンアプリを Mac に移植したもの。功績は彼と元のチームにあります
- **[FactPack](https://github.com/Horace-Maxwell/factpack)**：個人向けのデイリーニュース・ブリーフィング・エージェント
- **[UI-Studio](https://github.com/Horace-Maxwell/UI-Studio)**：コーディングエージェントのための UI / UX の全工程を、検証できるチェックつきで

---

{{STAR}}
