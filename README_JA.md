<div align="center">

[简体中文](README.md) · [繁體中文](README_ZH_HANT.md) · [English](README_EN.md) · **日本語**

# 星闕 Horosa · Linux 版

### 東洋と西洋の占術をひとつにまとめたデスクトップ・ワークステーション

26 の技法、オフラインのチャート作成、推運、AI 解析。*地表最强全能玄学术数 Linux 工作站*

[![License](https://img.shields.io/github/license/Horace-Maxwell/Horosa-Linux?style=for-the-badge&color=9a7536)](LICENSE)
[![Release](https://img.shields.io/github/v/release/Horace-Maxwell/Horosa-Linux?style=for-the-badge&label=release&color=15130f)](https://github.com/Horace-Maxwell/Horosa-Linux/releases/latest)
[![Platform](https://img.shields.io/badge/Linux-x86__64%20%C2%B7%20arm64%20%C2%B7%20glibc%202.35%2B-15130f?style=for-the-badge&logo=linux&logoColor=white)](https://github.com/Horace-Maxwell/Horosa-Linux/releases/latest)
[![Build](https://img.shields.io/github/actions/workflow/status/Horace-Maxwell/Horosa-Linux/build-linux.yml?branch=main&style=for-the-badge&label=build)](https://github.com/Horace-Maxwell/Horosa-Linux/actions/workflows/build-linux.yml)

[![AppImage · deb · rpm](https://img.shields.io/badge/package-AppImage%20%C2%B7%20deb%20%C2%B7%20rpm-1f6feb?style=flat-square)](https://github.com/Horace-Maxwell/Horosa-Linux/releases/latest)
[![Upstream](https://img.shields.io/badge/upstream-macOS%20v3.18.0-8a8270?style=flat-square)](UPSTREAM.json)
[![MCP](https://img.shields.io/badge/AI-MCP%20%C2%B7%20CLI%20%C2%B7%20REST-8a8270?style=flat-square)](#mcp)
[![Stars](https://img.shields.io/github/stars/Horace-Maxwell/Horosa-Linux?style=flat-square)](https://github.com/Horace-Maxwell/Horosa-Linux/stargazers)

**[⬇️ ダウンロード](#ja-4)** · **[🖼 スクリーンショット](#screenshots)** · **[📚 機能一覧](#ja-3)** · [🐧 Linux 版と macOS 版の違い](#ja-5) · [🤖 AI から使う](#mcp) · [📜 すべてのリリース](https://github.com/Horace-Maxwell/Horosa-Linux/releases)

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

**このリポジトリは星闕の Linux 版です。** 機能は [macOS 版](https://github.com/Horace-Maxwell/Horosa-MacOS) と同じソース、同じバージョン番号で、その上に Linux 向けの調整（システムのパス、ポートの確認、通知、ファイルマネージャー、メニューバーとショートカット、画面の中のシステムの呼び方、ランタイムの配置など）を重ね、AppImage / deb / rpm と Linux 用ランタイムを作っています。

- **現在のバージョン**：3.18.0（ランタイム `3.18.0-runtime2`）、macOS 版のリリースに追従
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

### スクリーンショット

<p align="center"><img src="app/docs/assets/tour.gif" alt="Horosa の六つの画面を巡るツアー:西洋占星術、四柱推命、紫微斗数、奇門遁甲、大六壬、三式合一(サンプルチャート)" width="900" /></p>

<table>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/ja/astrology-dark.webp"><img src="app/docs/assets/screenshots/ja/astrology-light.webp" alt="西洋占星術（ネイタルチャート）" /></picture><br/><sub><b>西洋占星術（ネイタルチャート）</b> — 左に日時・場所と流派プリセット、中央にホロスコープ、右に情報・アスペクト・天体・古典のタブ(ほかは「⋯」の中)。チャートルーラー、ミューチュアル・レセプション、レセプションを一覧表示。</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/ja/bazi-dark.webp"><img src="app/docs/assets/screenshots/ja/bazi-light.webp" alt="四柱推命（八字）" /></picture><br/><sub><b>四柱推命（八字）</b> — 簡易・詳細・古法の三つの命式。通変星と蔵干、五行の強弱、格局と用神。大運・流年・流月・流日が層ごとに連動。</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/ja/ziwei-dark.webp"><img src="app/docs/assets/screenshots/ja/ziwei-light.webp" alt="紫微斗数" /></picture><br/><sub><b>紫微斗数</b> — 十二宮の命盤と四化の飛星線。右に基本情報・四柱・大限、さらに運限・格局・資料参照のタブ。</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/ja/vedic-dark.webp"><img src="app/docs/assets/screenshots/ja/vedic-light.webp" alt="インド占星術（ジョーティシュ）" /></picture><br/><sub><b>インド占星術（ジョーティシュ）</b> — 南インド式のチャート(北インド式・東インド式、D1〜D60 の分割図も選べます)、ヴィムショッタリなどのダシャーを階層ごとに展開。分割図・パンチャーンガ・ダシャー・天体のタブ(ほかは「⋯」の中)。</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/ja/directions-dark.webp"><img src="app/docs/assets/screenshots/ja/directions-light.webp" alt="推運 · プライマリー・ディレクション" /></picture><br/><sub><b>推運 · プライマリー・ディレクション</b> — 方式、弧の算法、ハウス、タイムキー、順行・逆行を一列で設定。各ディレクションを年齢と日付で一覧し、右の列から 30 以上のほかの推運法へ移動。</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/ja/planetarium-dark.webp"><img src="app/docs/assets/screenshots/ja/planetarium-light.webp" alt="天文館" /></picture><br/><sub><b>天文館</b> — 地上観測と天球外観の二つのモード。リアルタイムの空、黄道傾斜角、恒星時、高度と方位つきの天体リスト。天体をクリックすると座標と出没・南中の時刻を表示。</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/ja/sanshi-dark.webp"><img src="app/docs/assets/screenshots/ja/sanshi-light.webp" alt="三式合一" /></picture><br/><sub><b>三式合一</b> — 太乙・六壬・奇門を一画面に。九宮盤の中に四課三伝を組み込み、概要・太乙・六壬・奇門・紫微四化のタブ。</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/ja/qimen-dark.webp"><img src="app/docs/assets/screenshots/ja/qimen-light.webp" alt="奇門遁甲" /></picture><br/><sub><b>奇門遁甲</b> — 時家・転盤・置閏。九宮に九星・八門・八神・干を配置。右に概要・神殺・八宮のタブ(ほかは「⋯」の中)。</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/ja/liuren-dark.webp"><img src="app/docs/assets/screenshots/ja/liuren-light.webp" alt="大六壬" /></picture><br/><sub><b>大六壬</b> — 天地盤、四課三伝、十二天将。右に格局・情報・畢法・参照のタブ(ほかは「⋯」の中)。</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/ja/liuyao-dark.webp"><img src="app/docs/assets/screenshots/ja/liuyao-light.webp" alt="六爻（納甲）" /></picture><br/><sub><b>六爻（納甲）</b> — 時間・筮竹・ランダム・手入力など複数の方法で立卦。本卦・之卦・伏神に世応・六親・六獣を爻ごとに配置。概要・装卦・断訣のタブ(ほかは「⋯」の中)。</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/ja/classics-dark.webp"><img src="app/docs/assets/screenshots/ja/classics-light.webp" alt="典籍" /></picture><br/><sub><b>典籍</b> — 術数の古典 186 種を収めたオフライン書庫。分野別に閲覧でき、各書に時代・著者・完全度・底本を明記し、表紙一覧と目録で表示。書名でも本文でも検索できます。</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/ja/almanac-dark.webp"><img src="app/docs/assets/screenshots/ja/almanac-light.webp" alt="暦（黄暦）" /></picture><br/><sub><b>暦（黄暦）</b> — 月表に旧暦・二十四節気・日干支を表示し、旧暦・老黄暦・通書択日・日取りスタジオのタブを備えます。</sub></td>
</tr>
</table>

<div align="center">
<picture><source media="(prefers-color-scheme: dark)" srcset="app/docs/assets/screenshots/ja/navigation-dark.webp"><img src="app/docs/assets/screenshots/ja/navigation-light.webp" alt="ナビゲーション" width="900" /></picture>
<p><em>ナビゲーション — チャートと推運・易と三式・ツールの三つにまとめ、検索と最近使ったページに対応。</em></p>
</div>

---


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

## 3. 機能一覧

ナビゲーションはすべてのモジュールを三つの見出しにまとめています。**命**(チャートと推運)、**卜**(易と三式)、**ツール(工具)**です。モジュール名はアプリ内のタブと一対一で対応しています。

### 命 · チャートと推運

この層の強みは連続性です。ネイタルチャートを読み、時間に沿って推運し、さらにもう一人を重ねる——すべて同じ画面で行えます。

#### 西洋占星術(ネイタルチャート)
- トロピカル / サイデリアルのネイタルチャート。左に作成パラメータ、中央に D3 のホイール、右に複数タブの詳細。
- **流派プリセットをワンクリックで**(カスタムも可):Brennan / Valens / Ptolemy / Dykes / Houlding / Zoller。各プリセットが獣帯、ハウスシステム、ターム、トリプリシティをまとめて設定します。既定の Brennan プリセットは、従来の計算結果を一切変えない基準です。
- **獣帯**:トロピカルに加え、多数のサイデリアル・アヤナムシャ(インド主流系 / 恒星実測基準 / 西洋サイデリアル / 銀河基準 / 歴史的バビロニア + 元期)。
- **ハウスシステム**:ホールサイン、アルカビティウス、コッホ、ポーフィリー、イコール、メリディアン、サンシャイン、Pullen SD/SR、APC、パート・オブ・フォーチュンからのホールサインなど。
- **ターム**:エジプト式(既定)/ プトレマイオス式 / リリー式。**トリプリシティ**:ドロテウス式(既定)/ プトレマイオス式 / プトレマイオス式の水のサイン異説。
- **古典パラメータ**(「古典」タブ):セクト、アウト・オブ・バウンズ、プラネタリー・ジョイ、ハイズ、フェラル、月宿、テーマ・ムンディ、派生ハウス、エミネンス、クリマタ。
- **右側のタブ**:情報 / アスペクト / 天体(+ ヘレニズムのロッツ)/ 古典 / 可能性 / パターン / エジプト。
- **3D チャート**(Three.js、2D ホイールと同じデータ)、地図上で地点を選べる**占星地図 / アストロカートグラフィー(ACG)**。
- **AI と保存**:下部のクイックドックから各推運法へ移動。複数種類のスナップショット、チャート記録として保存、メモの追加。

#### 推運(ディレクションのハブ)
- **プライマリー・ディレクション**:
  - **方式(弧の算法)**:プトレマイオス(半弧比例、既定)/ アルカビティウス / メリディアン / ポーフィリー / イコール(黄道)/ イコール(時圏)/ プラシーダス / レギオモンタヌス / キャンパヌス / トポセントリック / モリヌス / ホリゾンタル / コッホ / 黄道沿い / エドマンド・ジョーンズなど。いずれも幾何学的な定義から実装しています。二つの読み方が実際に食い違う方式は、「(改良)」(厳密な球面幾何、既定)と「(古典)」(伝統的なプログラムの慣行)の両方を用意しています。
  - **ディレクションの種類**:イン・ゾディアコ(既定)/ イン・ムンド(各方式固有の天球上の位置。ムンデン・パラレル(子午線・地平線)とラプト・パラレルを含む)/ フィールド・プレーン。
  - **ポイントとディレクションの設定**:アスペクトの側、シグニフィケーター / プロミッサーの黄緯を無視、伝統的なコンバース、月の視差、真位置、アスペクト点の黄緯(5 モード)、日付計算の年の長さ、恒星をプロミッサーにする。現在の組み合わせで効果のない設定は、理由つきでグレー表示になります。
  - **運動**:順行 / 逆行(コンバース)/ 両方。**プロミッサー**:アンティシア / ターム。
  - **タイムキー(38 種)**:プトレマイオス(既定)、ナイボッド、カルダーノ、ウマル、ヴェルナー、プランティコ、真の太陽弧、シモナイト、ケプラー、ブラーエ、上昇弧・垂直弧による時間換算など。いずれも定義から実装し、伝統的な「(古典)」変種 7 種も備えます。
- **その他の推運法**(それぞれ独立したサブページまたはタブ):ソーラーアーク、フィルダリア、プロフェクション、ソーラーリターン、ルナーリターン、デケニアル、デケニアルの分割、ゾディアカル・リリーシング、惑星年齢、インド式推運、ジェインズの二次進行、惑星弧、ペルシアのディレクション、129 年体系、バルビルス、トリプリシティ・ロード、キーポイント、月相推運、その他のリターン、出生前のシジジー、二次進行のハブ、リターンのタイムライン、ディストリビューション、エイジポイント、天体暦、エヴォリューティヴ・ディレクション(ネロマン、対数時間尺度)、ディレクションの図(ベッザ、真の太陽弧のもとでの天球上の運動と接触)、日周プロフェクション(ジェイ、RAMC を年 30° ずつ進める)、二重獣帯(ミション、トロピカル / サイデリアルの重ね合わせを五つの調和系で)。

#### 四柱推命(八字)
- 四柱の作成はフロントエンドのローカルエンジンで行います。通変星、五行の強弱、天干と地支の読みを二層で表示。
- **解釈の流派選択**:古典総合(既定)/ 扶抑 / 格局 / 調候 / 病薬 / 盲派 / 納音古法。
- **読みの層**:命宮の数理、五行の旺衰、格局(正格 / 変格 / 雑格)、用神の三系統(扶抑 / 格局 / 調候 + 病薬 / 通関)、月令司令、神殺の全一覧、数え年 / 満年齢、盲派の構造、納音古法の命式。
- **推運**:大運 / 流年 / 流月 / 流日 / 流時 / 小運(複数の運の組み合わせ)。神殺パネルは選んだ運に連動します。
- **流儀の選択肢**:命宮の立て方(身宮を酉に置く星命法を含む)、節気(計算どおり、または緯度で補正)、出生時刻と節気の境目の比べ方(補正後の出生時刻か、出生の絶対時刻か)、建禄格・羊刃格の取り方、八卦と天干の配当。

#### 紫微斗数
- 十二宮の命盤(既定の出力はバイト単位で安定。異説スイッチを入れるとフロントエンドのローカルエンジンが第二経路として動きます)。
- **四化の流派**:一般的な飛星(既定の基本表)/ 全書系 / 中州派 / 北派・一般飛星 / 飛星派 / 透派。
- **異説スイッチ**:大限の区切り方、天馬の基準、星の範囲、三盤、天傷・天使(固定 / 陰陽で入れ替え)、閏月、晩子時、年の境目、火星・鈴星(三合 / 南派)、空劫の呼び方。
- 天盤・地盤・人盤、ローカルで判定する格局(判断・出典・破格条件つき)、長生十二神の層。
- 地盤と人盤では、命主を天盤のまま(既定)にするか、その盤の命宮から立て直すかを選べます。
- **推運(運限)**:大限 / 流年(小限を含む)/ 流月 / 流日 / 流時。四化カードを最大 3 層まで重ねて表示(運を選んでいないときは自化のみ)。

#### 七政四余(果老星宗)
- 二十八宿の宿度体系 + 七政(太陽、月、水星、金星、火星、木星、土星)+ 四余(羅睺 / 計都 / 紫気 / 月孛)。
- **二つのエンジン**:Horosa 独自 / Kinastro(七政)。**宿度の体系**:恒星実測 / 古法の立成表 / 赤道回帰。
- 廟旺、化曜、真 / 平均の交点、月孛の真 / 平均遠地点、擢升度数(エグザルテーションの度数)、時を告げる星(報時星。真太陽時 / 平均太陽時 / 時計の時刻から選択)。
- **大限**:洞微(同時回転)/ 羽毛(古法の順行)。本命と流年の神殺。三種類の盤面(環状の大限盤 / 精選盤 / 七政図)。

#### インド占星術(ジョーティシュ)
- 北インド / 南インド / 東インド式のチャート、時計回り / 反時計回りの反転。多数のハウスシステムと、西洋モジュールと同じアヤナムシャ群。
- **ヴァルガ(分割図)**:D1 ラーシ … D60(主要な分割図 + 分割図の一覧表)。
- **ダシャー**:ヴィムショッタリ(既定、120 年)+ ヨーギニー(36)/ アシュトッタリ(108)/ KP(180)。マハーダシャー / アンタルダシャー / 第三層のサブ期間。ナイサルギカ(自然)ダシャー。
- ヨーガの自動判定、27 ナクシャトラ、シャドバラ、アシュタカヴァルガ、ヴィムショパカ、KP(補正つきの真のプラシーダス体系)、タージカ / アルガラ / ゴーチャラ、ムフールタ / チョウガディアの択日、オクタント、六座の推運、多流派のツール群。

#### 補助チャート
- **定量 / ハンブルク学派**:四つの流派 = 古典 / 純粋 / ウラニアン(アメリカ式対称)/ コスモバイオロジー。90°(または 45°)ダイヤル(22 種の基準)、ミッドポイント・ツリー、ミッドポイントのアスペクト、赤経 / 赤緯のミッドポイント、焦点因子つきの公式ソルバー、六ハウスの枠組み、グラフィック・エフェメリス、トランス・ネプチュニアン・ポイント(TNP)、二次進行の層、出生時刻の修正、コスモグラム。
- **ヘレニズム**:十三分割チャート(第 13 ハーモニック。ターム / アラビック・パーツ)。
- **十二分割、アストロカートグラフィー / リロケーション・チャート、ハーモニック・チャート(N 倍)、ドラコニック・チャート、ホラリー・チャート(五流派)、イレクショナル・チャート、マンデン・チャート。**

#### 相性チャート
- 比較(双方向のアスペクト / ミッドポイント / アンティシア)/ コンポジット(ミッドポイントから作る第三のチャート)/ シナストリー(内外二重円)/ 時空ミッドポイント / マークス・チャート、さらに定量的な相性スコア。

#### 数算
- 邵子神数 / 鉄板神数(「鉤」の法 + 大運)/ 鬼谷分定経(双頭の鉗)/ 北極神数 / 南極神数 / 蠢子数 / 邵子参評数(金鎖銀匙)/ 河洛理数(先天・後天の卦と爻辞)。

#### その他(命)
- 演禽 / 万化仙禽(三宮 / 星禽 / 吞啖)。策天飛星(18 星、書法と原法の二流派)。

### 卜 · 易と三式

易と三式は単に独立したタブが並んでいるのではなく、三式合一が実際に動く統合画面になっています。

#### 三式合一(三式をひとつに)
- 奇門 + 太乙 + 六壬をひとつの画面に表示し、**入力も結果も豊かな表示も**単独ページとまったく同じです。
- クイックタブ:概要 / 太乙 / 六壬 / 奇門(右側の詳細表示は単独ページと揃えています)。流派の選択肢もすべて単独ページと一致します(各系統のローカル奇門の起局法、月家の起局、太乙の時刻基準)。

#### 奇門遁甲
- 起局法(置閏 / 拆補 / 茅山 / 無閏 / 数による陰盤);盤式(転盤 / 飛盤 / 混合);時家 / 日家 / 月家 / 年家;空亡と駅馬(日 / 時);値使。
- 用神の選定(基本 + 検索 + 生剋類);八宮パネル。

#### 大六壬
- 四課・三伝 + 六十四課経(課体)。
- 貴人の五方式、月将の三流派、昼夜の三区分、渉害の取り方(境界の取り決めを含む)、大格、小局、畢法(64 課の照合ライブラリ)、七政四余のサブページ。
- **AI と保存**:流派を反映したスナップショット(エクスポート補足つき)。

#### 六爻(納甲)
- 全層を備えたエンジン。**流派プリセット + カスタム**:一般 / 増刪卜易・野鶴 / 卜筮正宗 / 易隠 / 邵偉華の新派 / 盲派 / カスタム。
- 立卦法:コイン / 筮竹 / 時間(梅花)/ 数 / 手入力。判断の設定(占的 / 月破 / 土の長生 / 動爻の範囲 / 卦身 / 飛伏 / 変卦の装卦 / 神殺 / 六獣 / 年の境目)。本卦 / 互卦 / 之卦 / 錯卦 / 綜卦。

#### 太乙(太乙神数)
- 計神の積年(古典の定数を複数);盤式(時・年・月・日・分の各計 + 命法の配置);主客の算の幾何(既定 / 一宮加算 / なし);格局の勝敗;分野;諸神の算(数の類型を複数)。
- **流派の重ね合わせ層**(多軸のスイッチ、フロントエンドだけで導出);命法の特化;大限と小限。宮のハイライト + 格局の線 + クリックで開く詳細パネル。

#### 分至(節気図)
- 二十四節気の図 + トロピカル / サイデリアルの惑星位置 + 節気の時刻。

#### 風水
- **二系統・八流派**:間取り図による住宅風水(納気盤法 / 八卦陽宅法);羅盤による理気(八宅・大遊年 / 玄空飛星 / 三合・十二長生水法 / 金鎖玉関 / 乾坤国宝 / 紫白飛星)。
- 玄空の上級機能(兼向の替卦 / 城門 / 七星打劫 / 月の飛星);元運 / 坐向 / 年月 / 水口 / 坐卦 / 命。

#### その他(卜)
- **宿占**(28 / 27 宿 + 宿主 + 納音)、**統摂法**(四象を八卦に配当)、**皇極経世 / 皇極軌策**(四つの起卦法 + 時空盤)、**五兆**(五つの盤法 + 五つの分法)、**太玄**(『太玄経』81 首と筮法 + 読みの深さ)、**荊訣**、**神易数**。
- **飛宮**(飛宮による盤作り)、**小成図**(大衍筮法、二分 / 三分の変種)、**小六壬**(掌上の六神法)。
- **金口訣**(複数流派):貴人の体系 / 月将の交替 / 盤式;五動・三動 / 格局 / 四位の生剋 / 用神 / 神殺 / 応期 / 地分 / 空亡 / 納音。
- **ジオマンシー(占星術的ジオマンシー)**:シールド・チャートの十六図形(四母、四娘、四姪 + 判事 + 和解者 + 二人の証人)/ ハウスの図形 / 占星術的なハウス配当 / パーフェクションとコンパニオンシップ。**複数の流派**(古典的なハウス配当 / 惑星の共鳴 / 近代の総合 / アラビアの砂占い / インドのサイコロ占い / シキディ / ハカタ);範囲 L0–L4 / 獣帯(古典 / 惑星)/ 立卦(ランダム / 再現できる時刻シード / 手入力のシード);図形ごとの意味。
- **タロット**:**多数のデッキ**(主要 4 種 + BOTA / ヴィルト / エジプト / エテイヤ / ルノルマン 36 / グラン・タブロー / キッパー 36 / シビラ 52 / トランプ 52 / ヴィスコンティ / ミンキアーテ 97);**多数のスプレッド**;読み方(イエス・ノー / クインテッセンス / ライフカード / イヤーカード / カウンティング / 総合的な物語);変種 A/B/C / 逆位置 / 同じシードなら流派をまたいで同じ結果。

### ツール(工具)· ワークベンチ

#### AI 解析
- **複数の LLM に対応**:OpenAI / DeepSeek / Anthropic / Gemini / OpenRouter / Ollama(ローカル)/ Moonshot(Kimi)/ Zhipu / SiliconFlow / Groq / xAI / 任意の OpenAI 互換エンドポイント。
- **思考 / 推論レベル**(オフ / 低 / 中 / 高 / 超高 / 最大)をプロトコル系統ごとに対応づけ(Anthropic の thinking budget / OpenAI の reasoning effort / Gemini の thinking config)。画像を扱えるモデルは自動で判別します。
- ストリーミング対話(SSE、途中停止可)+ 会話履歴 + 資料ライブラリ(RAG:分割 / ベクトル埋め込み / 検索 / キーワードとベクトルの再ランク)。
- **技法のマウント**:出生チャート型・占事(ケース)型のすべての技法と、起卦時刻から作れる技法を、ワンクリックでまとめて取り込めます。
- **構造化エクスポート**:技法 / タブごとに節を選んで md / html / json / csv / pdf / docx に出力。

#### 天文館
- Three.js によるリアルタイムの 3D の空。**純粋な天文**:借りるのはハウスの枠組みだけで、サイデリアル(歳差)のずれは加えません。
- 太陽・月・惑星 + 月の交点 + 惑星の軌跡;中国の星官(四象の二十八宿 / 三垣 / 北斗 / 星官 / 天の川。いずれも実在の星の上に)、西洋の 88 星座 + IAU の境界 + 星名;四つの座標グリッド(地平 / 赤道 / 黄道 / 宿度);目盛りの重ね表示;天の極と歳差円 / アナレンマ;等級フィルタ(1.0〜6.5、既定 4.0);クリックで座標を読む / 角距離の測定 / 出・南中・入の時刻(ベネットの大気差)。

#### 暦(黄暦)
- 旧暦の日付 / 二十四節気 / 択日 / 宜忌。

#### データベース
- 信頼度の高い著名人の出生データ(A / AA 評価の出生記録が数万件)を内蔵。完全オフラインで 1 秒未満の検索:キーワード / サイン / 性別 / 生年 / 評価 / 分類で絞り込み、並べ替え。
- 各項目に獣帯のホイール(反時計回り、黄経の増える向き)、人生の出来事、分類タグを表示。**ワンクリックでチャート管理に追加**でき、取り込んだ人物はそのまま占星術 / 四柱推命 / 紫微斗数のページでチャートを作れます。

#### 玄学史(中国の術数史)
- パブリックドメインの古典(二十四史、『太平広記』など)をもとに、人物、逸話、術数の系譜、天象の記録(数千件の出来事と数万件の観測)を編纂。
- オフラインの中国歴史地図 + 力学モデルの関係図 + 年表。王朝 / 分野 / 人物で検索でき、歴史上のどの時点もそのままチャートに送れます。照合用に古典の原文も読めます。

#### 典籍
- 術数の古典 186 種(約 1,700 巻、660 万字)のオフライン書庫。各書に著者と時代、どこまで残っているか、底本、電子テキストの出所を記載。書棚または目録として閲覧でき、開いた本は「続きを読む」に並びます。
- リーダーは巻 → 節の目次を表示し、割注や韻文を原書どおりに組み、各ページ番号を底本のスキャン画像に結びつけます。人名・書名・術語に印をつけ、マーカー・注釈・メモを残せます。書庫全体または一冊を検索できます。
- どの一節も、段落番号と出典(略記、GB/T 7714、学術的な脚注)つきで AI 解析に参照として送れます。読んだ判断をそのまま「検証」に送ることもできます。

#### 検証
- 古典の判断でも自分の判断でも、それを「チャートの条件」と「人生の結果」からなる命題に置き換え、内蔵の著名人データベースで検証します。まず 60 人で基準を確かめ、それから全件を実行します。
- 結果は平易な言葉で示し、リスク比とその 95% 区間、固定した閾値に対する正確検定の p 値、データ評価・性別・生年代別のフォレストプロット、そしてチャート作成から判定までを一段ずつ再計算できる証拠の連鎖を添えます。
- 命題は最初の全件実行の前に固定されるので、結果を見る前に基準が決まります。後からの変更は新しい版として保存され、記録に残ります。変更は元に戻せ、削除した命題はごみ箱に入ります。

#### 補助(参照)
- 八卦の象意 / 十二宮の連珠 / 四柱推命の早見表;真太陽時の計算機。

### 技法をまたぐ機能

- **ローカル保存**:出生チャートの記録と占事(ケース)の記録はローカルに保存され(タグ、スナップショット、バックエンドの生の構造化データ)、JSON で読み込み / 書き出しでき、開き直すと状態が完全に戻ります。
- **チャートメモ**、チャート設定のドロワー(アスペクトの選択 / オーブ / 表示する天体 / チャートの構成要素 / チャートの配置)、小ツールのドロワー。
- **コマンドパレットとショートカット**:Ctrl+K でコマンドパレットを開き、すべてのページ・サブページ・主要な操作に移動できます。Ctrl+/ でキーボードショートカットの一覧。ウィンドウのメニューも同じコマンド一覧を使います。
- **今のページを操作する AI**(AI 解析で「エージェント操作」をオンにした場合):頼めばアシスタントがページを切り替え、設定を変え、チャートを作ります。今見ているものを置き換える操作は、あなたが設定した承認レベルに従って先に確認します。削除、復元、キー、権限、読み込み / 書き出し、更新のインストールはあなたに任されます。
- **読みやすく、届きやすく**:アイコンだけのボタンにはラベルがあり、チャートやキャンバスには文章による説明があり、天文館には天体リストがあり、キーボードだけでもページを操作できます。

---


---

<a id="ja-4"></a>

## 4. ダウンロードとインストール

### 一行コマンドでインストール（おすすめ）

```bash
curl -fsSL https://raw.githubusercontent.com/Horace-Maxwell/Horosa-Linux/main/install.sh | sh
```

スクリプトがこのコンピュータの CPU とディストリビューションを判定し、[Releases](https://github.com/Horace-Maxwell/Horosa-Linux/releases/latest) から合うパッケージ（Debian / Ubuntu 系は deb、Fedora / openSUSE は rpm、それ以外は AppImage）をダウンロードし、SHA-256 を確認してからインストールします。

**最初に言語を選びます。** スクリプトはまず、どの言語を使うかを質問します（English / 简体中文 / 繁體中文 / 日本語。既定はシステムの言語なので、Enter を押すだけでかまいません）。その後のメッセージはすべて選んだ言語になり、星闕を初めて開いたとき（ランタイムをダウンロードする画面とメイン画面）も同じ言語です。

```text
Language · 语言 · 語言 · 言語
  1) English
  2) 简体中文
  3) 繁體中文
  4) 日本語
Enter 1-4 · 输入 1-4 · 輸入 1-4 · 1-4 を入力 [4]:
```

| したいこと | コマンド |
| --- | --- |
| 現在のユーザーだけに入れる。管理者パスワードは不要（AppImage） | `curl -fsSL https://raw.githubusercontent.com/Horace-Maxwell/Horosa-Linux/main/install.sh \| sh -s -- --user` |
| 何をするかだけを見る。何も変更しない | `… \| sh -s -- --dry-run` |
| バージョンを指定する | `… \| sh -s -- --version 3.18.0` |
| 質問なしで言語を指定する | `… \| sh -s -- --lang ja`（または `zh-CN`、`zh-TW`、`en`） |
| 何も質問せず、システムの言語に従う（スクリプトや CI で） | `… \| sh -s -- -y` |
| アンインストール（出生図と設定は残る） | `… \| sh -s -- --uninstall` |
| すべてのオプション | `… \| sh -s -- --help` |

ネット上のスクリプトをそのまま sh に渡したくない場合は、`curl -fsSLO https://raw.githubusercontent.com/Horace-Maxwell/Horosa-Linux/main/install.sh` でダウンロードし、内容を確認してから `sh install.sh` を実行してください。以下の手順で手動インストールもできます。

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

**[Releases](https://github.com/Horace-Maxwell/Horosa-Linux/releases/latest)** から、下のどれかひとつをダウンロードしてください。初回起動時にランタイム（約 650 MB）を自動でダウンロードして入れ、その後はオフラインで使えます。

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
- arm64 のパッケージは、自動ビルドが ARM 機で作成して起動まで確認していますが、実機で長く使った報告はまだありません。問題があれば [Issue](https://github.com/Horace-Maxwell/Horosa-Linux/issues) でお知らせください。
- 文字の幅はシステムのフォントによるため、英語や日本語の画面では一部のボタンが二行になることがあります。

---

<a id="ja-6"></a>

## 6. ソースからビルドする

```bash
# 1. システムの依存関係（Ubuntu / Debian）
sudo apt install libwebkit2gtk-4.1-dev libxdo-dev libayatana-appindicator3-dev \
  librsvg2-dev patchelf file curl rsync patch rpm build-essential

# 2. Node 18 以降と Rust（rustup）が必要。JDK 17 と Maven は、決まったバージョンをスクリプトがダウンロードする
git clone https://github.com/Horace-Maxwell/Horosa-Linux.git && cd Horosa-Linux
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

- **macOS 版への追従**：`bash linux-adaptations/sync_from_mac.sh v3.18.0`。パッチが当たらない（上流が同じ場所を変えた）場合は止まり、どのパッチかを示します。対処は [linux-adaptations/README.md](linux-adaptations/README.md) を参照してください。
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
ブラウザや別のパソコンで [3.18.0-runtime2 のリリースページ](https://github.com/Horace-Maxwell/Horosa-Linux/releases/tag/v3.18.0-runtime2) から `horosa-runtime-linux-x64.tar.gz`（ARM のパソコンは `arm64` のほう。展開は不要）をダウンロードし、このパソコンの「ダウンロード」フォルダに置いて星闕を開くと、自動で見つけて検証します。別の場所に置いた場合は、失敗を知らせる画面で「ダウンロード済みのファイルを選択」を押してください。それでもうまくいかないときは、メニューの「診断」から診断パッケージを書き出せます。接続が切れた理由も記録されています。

**画面が白い、ちらつく、表示が乱れる場合は？**
一部の NVIDIA ドライバーと Wayland の組み合わせでよく起こります。グラフィックスが NVIDIA（プロプライエタリドライバー）だけのコンピュータでは、星闕が起動時に下の一つ目の設定を自動で使います。それ以外では、まずこの方法で起動して改善するか試してください：

```bash
WEBKIT_DISABLE_DMABUF_RENDERER=1 ./Horosa-Desktop-linux-x64.AppImage
```

直らない場合は `WEBKIT_DISABLE_COMPOSITING_MODE=1` を試してください（ハードウェア合成を切るので、3D の天球などは遅くなります）。どちらもドライバーの問題を避けるためのもので、正常に表示できるコンピュータ（Intel + NVIDIA の構成、GNOME Wayland で測定）では速くならず、ウィンドウの大きさを変えるときはかえって重くなるため、すべての環境の既定にはしていません。自動の設定が合わないときは `HOROSA_GPU_WORKAROUND=0` で切れます。グラフィックス、ディストリビューション、デスクトップ環境と結果を [Issues](https://github.com/Horace-Maxwell/Horosa-Linux/issues) で教えてください。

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
- 上流の macOS 版：[Horosa-MacOS](https://github.com/Horace-Maxwell/Horosa-MacOS)
- アプリのソース：`app/Horosa-Web/` —— フロントエンドは `astrostudyui`、バックエンドは `astrostudysrv` と `astropy`、同梱エンジンは `vendor`
- コミュニティ文書：[CONTRIBUTING.md](app/CONTRIBUTING.md) · [SECURITY.md](app/SECURITY.md) · [SUPPORT.md](app/SUPPORT.md) · [CODE_OF_CONDUCT.md](app/CODE_OF_CONDUCT.md)

---

## 作者のほかのプロジェクト

- **[Horosa for macOS](https://github.com/Horace-Maxwell/Horosa-MacOS)**：このリポジトリの上流。署名・公証済みの Apple Silicon 版
- **[Horosa for Windows](https://github.com/Horace-Maxwell/Horosa-Windows)**：同じワークステーションの Windows 版
- **[Horosa Skill](https://github.com/Horace-Maxwell/horosa-skill)**：Horosa のエンジンを、AI から呼べるエージェントスキルとして（Linux 対応）
- **[Horosa for Apple Watch](https://apps.apple.com/app/id6812405168)**：暦、四柱推命、大六壬、奇門遁甲、六爻をすべてウォッチ上でオフライン計算し、iPhone は不要。App Store で無料（中国本土では未配信）
- **[Horosa 3D for Meta Quest](https://github.com/Horace-Maxwell/Horosa-3D)**：天文館、3D チャート、プライマリー・ディレクションの天球を Meta Quest ヘッドセットで。すべてヘッドセット上で計算し、オフラインで動きます。Meta Horizon Store で配信中
- **[Horosa モバイルアプリの Mac 版](https://github.com/Horace-Maxwell/Horosa-PhoneAPP-Mac)**：荀爽が公開した Horosa のスマートフォンアプリを Mac に移植したもの。功績は彼と元のチームにあります
- **[FactPack](https://github.com/Horace-Maxwell/factpack)**：個人向けのデイリーニュース・ブリーフィング・エージェント
- **[UI-Studio](https://github.com/Horace-Maxwell/UI-Studio)**：コーディングエージェントのための UI / UX の全工程を、検証できるチェックつきで

---

## Star History

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=horace-maxwell/horosa-linux&type=Date&theme=dark" />
  <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=horace-maxwell/horosa-linux&type=Date" width="100%" />
</picture>

<sub>[star-history.com](https://star-history.com/#Horace-Maxwell/Horosa-Linux&Date)</sub>
