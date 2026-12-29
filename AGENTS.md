# AGENTS.md — 星阙 Linux 仓(给 AI 代理与维护者)

本仓 = **星阙 Horosa 桌面版的 Linux 发行仓**。产品源码来自 Mac 仓
(`Horace-Maxwell/Horosa-MacOS`),Linux 只在上面加一层适配。
模式与 Windows 仓相同(上游快照 + 适配层),但机制更简单。

## 目录

| 路径 | 是什么 | 能不能直接改 |
| --- | --- | --- |
| `app/` | Mac 仓某个 tag 的整份源码快照 **+ 已施加的 Linux 适配层**(能直接构建) | 能,但 Linux 改动**必须同步进 `linux-adaptations/`**,见下 |
| `linux-adaptations/` | Linux 专属改动:`files/`(新增文件)+ `wording.py`(文案层:Mac 说法 → Linux 说法)+ `patches/`(改已有文件)+ 施加 / 同步脚本 | 能 |
| `packaging/` | 构建与打包:`build_linux.sh`(全量)、`package_runtime_payload_linux.sh`(运行时包)、`arch.sh`(x64 / arm64 的资产名与钉死的工具链)、`smoke_test.sh`(发行版冒烟)、`badnet/`(坏网络自检:会出错的服务器 + 首次启动 / 升级 / install.sh 场景)、`pack_runtime.py`(运行时归档的格式)、`update_list.py`(发布用的更新清单)、`check_install_metadata.sh`(安装环节静态检查)、`gen_readme.py` + `readme/`(四份 README 的生成器与模板) | 能(不跟 Mac 同步) |
| `install.sh` | 一行命令安装脚本(`curl … \| sh`):认发行版与架构、下载、校验、安装 / 卸载;开头先问语言(简 / 繁 / 英 / 日),选的语言用于整个安装过程并交给应用首次启动 | 能(POSIX sh;四种语言的文案要一起加) |
| `UPSTREAM.json` | 当前 `app/` 对应的 Mac tag 与 commit | 只由 `sync_from_mac.sh` 写 |

## 铁律

1. **app/ 的 Linux 改动必须进适配层。** 改完 `python3 linux-adaptations/regen_patch.py <app 内路径>` 重生补丁
   (新文件放 `linux-adaptations/files/<同路径>`),再 `bash linux-adaptations/apply.sh --check` 必须 OK。
   只改 app/ = 下次跟 Mac 同步时被整份替换冲掉。
2. **跟 Mac 发版只走 `bash linux-adaptations/sync_from_mac.sh <tag>`**,不手工拷文件。冲突按
   `linux-adaptations/README.md`「补丁冲突」处理。同步方向永远是 Mac → Linux,本仓的改动不回写 Mac 仓。
3. **平台差异收进 `app/Horosa_Desktop_Installer/src-tauri/src/platform/`**(本仓新增目录)。补丁只保留调用点,越小越好。
4. **macOS 专属的东西在 app/ 里原样保留、不删**(签名 / 公证 / .pkg / `scripts/mac/` 等):删了会让每次同步都多出冲突。Linux 构建不用它们就行。
5. **用户桌面上的星阙用 9999 / 8899 端口**:测试别占这两个端口;后端测试用 `HOROSA_SERVER_PORT` / `HOROSA_CHART_PORT` 换端口。
6. **界面文字里的 Mac 说法走文案层,不做补丁。** ⌘ 快捷键、Finder、「这台 Mac」、钥匙串、`.pkg` 一类,规则加进
   `linux-adaptations/wording_rules.json`(简 / 繁 / 英 / 日与对照表的键一起改),见 `linux-adaptations/README.md`「文案层」。
   跟 Mac 同步后跑 `python3 linux-adaptations/wording.py --left` 看有没有新冒出来的。
7. **改了打包 / 启动 / 菜单,看 CI 的 smoke 任务。** 它把这次打出来的 deb / rpm / AppImage 放进 Ubuntu、Debian、Fedora、openSUSE、Arch 的干净容器里
   真启动到第一张盘,再分别在使用中与启动途中退出(x64 与 arm64),本机一台机器测不出发行版差异。
8. **运行时包的 glibc 底线 = 打包机的 glibc。** 正式包只在 CI 的 ubuntu-22.04 上打(glibc 2.35,与 WebKitGTK 4.1 的最低系统一致);
   本机打的包只用于本机测试。

9. **安装过程有四种语言(简 / 繁 / 英 / 日),这几处要一起维护**(`bash packaging/check_install_metadata.sh` 会核对,CI 的 install-metadata 任务也跑它):
   - 首启语言:用上游的机制(`shell_text.rs`:全新安装按系统语言定档,老用户不动),Linux 只在 `platform/language.rs` 里告诉它系统语言是什么(gettext 次序)、怎样算老用户。
     启动页右上角可切换(`web/lang_switch.js`),壳定的档经地址参数带进主界面。老用户不动。
   - 桌面入口 `src-tauri/linux/horosa.desktop.hbs`:名称 / 说明 / 关键词有 `zh`、`zh_CN`、`zh_TW`、`zh_HK`、`zh_MO`、`ja`(桌面入口规范里 zh_HK 不会回退到 zh_TW,要各写一份)。
   - AppStream 元数据 `src-tauri/linux/com.horacedong.horosa.metainfo.xml`(软件中心读):**发版时在 `<releases>` 最前面加一条**,版本号对不上构建会失败。
     截图在 `docs/screenshots/`。
   - `install.sh` 的三个文案函数 `msg_en` / `msg_zh_hans` / `msg_zh_hant` / `msg_ja` 键名必须一致。
   - **安装时选的语言要管到底。** `install.sh` 开头会问用哪种语言(有终端才问;`--lang` / `HOROSA_LANG` 等于直接答了,`-y` 或没有终端则不问、跟随系统语言)。选定的档(hans / hant / en / ja)写进共享根的 `installer-ui-language.txt`(第一行是档,第二行是这次选择的编号),与 Mac 安装器写的是同一个文件,由上游 `shell_text.rs` 读取;每个编号只采纳一次。文件名与格式改一边必须改另一边:`tests.rs` 的 `installer_and_shell_agree_on_the_language_choice_file` 和冒烟的 `pick` 组合各守一头。
   - `install.sh` 只依赖 coreutils 和下载器,不要用 awk / sed / grep(openSUSE、Fedora 的最小容器里没有 awk;检查脚本会拦)。
   Linux 版壳层自己加的原生文案(通知等)放 `src-tauri/linux_strings.json`(简 / 繁 / 英 / 日),不要写成 `src/*.rs` 里的中文字面量。
10. **跟 Mac 同步、或改了壳自带三页(启动 / 偏好 / 诊断)会显示的文案后,重生成这三页的字表。** 繁体、英文、日文三张字表
    (`web/shell_hant_table.js`、`shell_en_table.js`、`shell_ja_table.js`)是上游 jest 从源码生成的;文案层改了源码里的话,字表不跟着重生成,
    繁体界面就会出现半句没转的字(v3.17.0 首发时的「這臺电脑」)。做法:
    `cd app/Horosa-Web/astrostudyui && UPDATE_SHELL_PAGE_STRINGS=1 npx umi-test src/utils/__tests__/shellPageScript.test.js`,
    再把三张表拷进 `linux-adaptations/files/Horosa_Desktop_Installer/web/`。构建第 2 步会跑同一条 jest 核对,没做会红。
11. **启动速度靠这几处,改动后要重测:**
    - 网页视图的字体(`platform/fonts.rs`):前端字体栈里的 Mac / Windows 字体名要同时在别名表和专用 fontconfig 配置里;漏掉的名字每次查找多花约 8 ms。
      前端用了新的字体名就加进去。配置只给网页视图用,起宿主程序时由 `platform/environment.rs` 还原。
      别名按界面语言分三套(简英 / 繁 / 日),同一个汉字各用当地的字形。
    - Java 后端(`packaging/java_fast_start.py`):打包时生成平铺类路径 `java.args` 并预训练 `.app-cds.jsa` 随包发。归档认 jar 的大小与修改时间,
      之后的打包步骤不能再动它们;失效时后端照常起、只是慢,所以由冒烟核对它真的被加载。
    - 主窗口直接开在主界面上(`platform/direct_start.rs`):WebKitGTK 跨来源跳转要换网页进程,先开启动页再跳等于多付一次。
      只有「已装好、版本对得上、上次正常」才走这条;其余情况照上游的次序。
    - 界面语言(繁 / 英 / 日)在第一次渲染之前换好(`scriptMode.js` 的 `prebootScriptMode` → `layouts/index.js` 等它):先画简体再换,整页要多画一遍、慢 0.3~0.6 秒。
      英、日对照表和简繁词典由 `scripts/packed-table-loader.js` 在编译时排成二进制,按需查、不整张解析;改表或转换器后由 `packedTable.test.js` 与原表逐条比对。
      这几张表要用 `packedTable.js` 的 `tableGet` / `tableEach` 读,不能当普通对象用;上游新加的调用处同步时照改。
    - 前端按现代内核编译、不带 core-js(`.umirc.js` 的 `targets` / `polyfill`):同步后若上游用了比 WebKitGTK 2.36 还新的内置方法,要么改写,要么把补丁单独加进 `polyfill.imports`。
12. **界面卡顿多半是「逼着当场排版」。** 在一帧里改了页面再读 `clientWidth` / `offsetParent` / `getBoundingClientRect`,WebKitGTK 会把整页重排一遍(一次 4~50 ms)。
    盘面尺寸一律用 `utils/svgBox.js`,别直接读;要量多个元素就先读完再改。组件库里的两处由 `scripts/patch-antd-layout-reads.js` 在构建时改掉,
    `*::before, *::after` 那条全局规则由 `scripts/postcss-lean-pseudo.js` 改写(否则每个元素都要多算两份样式)。
    前一个脚本找不到要改的原文会让构建失败(升级组件库后按新原文改脚本);后一个找不到就什么也不改,同步后看一眼产物里那条规则还在不在。
    - 报告排版引擎(`aiExport/report/layoutEngine.js`)把一档字号下的全部候选一次摆进量尺区、一起量;别改回逐个摆、逐个量。拼版搜索里每块只许排一次,测试用随机样本守着。
13. **后台待命(`platform/standby.rs`,菜单开关,缺省关)**:关窗只藏起来,下次启动经 `$XDG_RUNTIME_DIR` 里的套接字叫回。程序文件被换成新版、或藏满两小时就真退出。
    新加「关主窗口时要做的事」要想到这条路径上窗口并没有关。
14. **退出要在任何时刻都收得干净。** 会话在引导做完后才登记,之前由 `platform/launch.rs` 记着启动脚本与它拉起的后端;起后端只走 `run_start_script`。被退出打断的启动(`app_is_exiting()`)不算故障,不能清掉快速启动标记。
    程序自己来不及收的(崩溃、`kill -9`、桌面没了)由 `platform/guard.rs` 的看守进程收:它靠管子断开得知星阙没了。`run_start_script` 每次换一个看守,正常退出时先让它走。
15. **版本号不变、覆盖发布时,这三处要加一**,否则已经装过的人拿不到新内容:
    - 运行时内容变了:`release_config.linux.json` 的 `runtimeVersion` 与后端 `RuntimeWire.RUNTIME_VERSION`(`…-runtime2`、`3`…),运行时发到同名的新 tag;旧 tag 留着,旧安装包还要从那里下载。
    - 桌面壳重新打包:`tauri.linux.conf.json` 的 `rpm.release`(dnf / zypper 按它判断有没有更新)。升了版本号就改回 `1`。
    - 跟 Mac 同步到新版本后,`patches/42-java-runtime-wire.patch` 不再需要,删掉;`runtimeVersion` 改成新版本的 `-runtime1`。

16. **所有下载只走 `src-tauri/src/download/`(与平台无关,macOS 可直接拿去),`install.sh` 用自己的 `download`。** 规矩:有进展就不算失败,
    20 秒没数据换连接,连续 3 分钟一个字节都没收到才停;已下载的不清零;内容按哈希核对;代理每次重连重新读(`platform/proxy.rs`),本机地址永远直连。
    - 改了下载、代理、安装流程或 `install.sh`:`bash packaging/badnet/run.sh <dist> <测试外壳> <上一版运行时>` 必须全过(CI 的 badnet 任务;本机单跑一项用 `--only`)。
    - 运行时归档由 `pack_runtime.py` 打成一段段独立的 gzip,末尾是文件清单;升级时壳按内容复用本机已有的文件,只取变了的段。
      大小、sha256、清单位置随安装包走(`config/runtime_asset.json`,`build_linux.sh` 放进去),所以运行时与安装包必须来自同一次构建。
    - 发布时运行 `python3 packaging/update_list.py <dist> --notes <发布说明>`,把 `horosa-linux-latest.json` 一起上传。**不能叫 `horosa-latest.json`**:3.18.0 首发及更早的外壳读到那个名字会按 macOS 的办法去替换程序。
    - 换运行时版本号时,把 CI 里的 `PREVIOUS_RUNTIME` 改成换之前那一版(必须已发布、且不是正在打的这一版)。
    - 旧外壳只读得懂旧格式的归档,也只会去下它自己那个 tag:**已发布的运行时 tag 不能删,也不能换内容**。

## Linux 上的布局(与 macOS 的对应)

| | macOS | Linux |
| --- | --- | --- |
| 内置运行时子目录 | `runtime/mac/` | `runtime/linux/` |
| 共享运行时根 | `/Users/Shared/Horosa` | `$XDG_DATA_HOME/Horosa`(缺省 `~/.local/share/Horosa`) |
| 应用数据 | `~/Library/Application Support/com.horacedong.horosa` | `~/.local/share/com.horacedong.horosa` |
| 发行配置 | `config/release_config.json` | `config/release_config.linux.json` |
| 端口探测 | `netstat -anv` | `/proc/net/tcp{,6}` + `ss` |
| 打开链接 / 文件 | `open` | `xdg-open` |
| 通知 | `osascript` | `notify-send` |
| 目录原子互换 | `renamex_np(RENAME_SWAP)` | `renameat2(RENAME_EXCHANGE)` |
| 首启界面语言 | 简体(在设置里换) | 跟随系统界面语言(`LANGUAGE` → `LC_ALL` → `LC_MESSAGES` → `LANG`),启动页可换;`HOROSA_LANG` 可强制 |
| 软件中心 / 菜单里的名称 | `.app` 的本地化名 | 桌面入口的 `Name[zh_CN]` 等 + AppStream 元数据 |

## 构建

```bash
sudo apt install libwebkit2gtk-4.1-dev libxdo-dev libayatana-appindicator3-dev librsvg2-dev patchelf file rpm
bash packaging/build_linux.sh        # 产物在 dist/:运行时 tar.gz + deb + rpm + AppImage(按本机架构出 x64 或 arm64)
```

## 已知缺口

- 应用自更新:只提示去发布页下载(Mac 的 .app 替换流程不适用);运行时在换上新安装包后的首次启动更新,只下变了的部分。
- API 密钥:主密钥在系统密钥环(Secret Service:GNOME Keyring / KWallet,`platform/secret_service.rs`);没有密钥环服务的系统退回明文兼容路径。界面与帮助按这个事实写(文案层)。
- 报告导出 PDF:`platform/report_pdf.rs` 用离屏的 WebKitGTK 视图排版,经 GTK「打印到文件」输出;系统缺这个打印后端时自动退回页面内导出。
- arm64 只在 CI 的原生 runner 上构建与冒烟,没有真机长期使用的反馈。
