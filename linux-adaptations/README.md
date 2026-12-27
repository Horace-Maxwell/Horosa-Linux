# linux-adaptations/ — Linux 专属改动(适配层)

`app/` 是 Mac 仓某个发版 tag 的**整份源码快照**(当前基线见仓根 `UPSTREAM.json`),每次跟 Mac 发版都会被整份替换。
Linux 专属的改动不在 Mac 仓里,替换会把它们冲掉 —— 所以它们存在这里,替换后由 `apply.sh` 原样施回。

```
linux-adaptations/
  files/<app 内路径>       Linux 新增的整文件(app/ 里原本没有)
  wording.py               文案层:把只对 Mac 成立的说法改成 Linux 的(规则在 wording_rules.json)
  patches/NN-名字.patch   对 app/ 里已有文件的改动(统一 diff,路径相对 app/,-p1;以「上游 + 文案层」为底)
  apply.sh                 施加 + 复核(幂等):整文件 → 文案层 → 补丁;--check 只复核不改文件
  sync_from_mac.sh <tag>   跟 Mac 发版:整份替换 app/ → apply.sh → 写 UPSTREAM.json
```

## 规矩(改 app/ 必读)

1. **app/ 里的任何 Linux 改动,必须同时落进 `patches/` 或 `files/`。** 只改 app/ 不进适配层 = 下次同步就丢。
   改完跑 `bash linux-adaptations/apply.sh --check`,必须 OK。
2. **「在不在」靠反向施加判定,不靠 marker 字符串。** 补丁能干净地反向施加 = 每一行都在场;上游收编了一半、或只施上一半,
   反向都过不了,`--check` 当场报错。(Windows 仓吃过 marker 被上游收编、整个补丁被静默跳过的亏 —— gotcha #94。)
3. **一个补丁只管一个文件**,文件名前缀分组:`10-` 启动/停止脚本 · `20-` 无头命令行 · `30-tauri-` 桌面壳 Rust · `31-` / `32-` 壳自带页面与它的英文对照 · `40-py-` Python 后端 · `41-` 前端单测 · `42-java-` Java 后端 · `43-ui-` 前端源码 · `44-vendor-` 随附的排盘引擎。
4. **平台差异尽量收进 `files/.../src-tauri/src/platform/`**(新目录,上游没有,永不冲突);补丁里只留「调用 platform」这一行,
   补丁越小,跟 Mac 同步时越不容易冲突。
5. 构建与打包脚本在仓根 `packaging/`,不在 app/ 里 —— 它们不跟 Mac 同步,随便改。

## files/ 里的两类特殊文件

- **上游的生成物,Linux 重新生成过的**:`files/Horosa_Desktop_Installer/web/shell_hant_table.js`、`shell_en_table.js`、`shell_ja_table.js`
  (壳自带三页的繁体字表与英文表)。它们在上游也有,但内容是从源码里的中文生成的;文案层改了源码,字表就得按改后的源码重生成
  (命令见仓根 `AGENTS.md` 铁律 10)。放在 files/ 里 = 同步后先用上一版的顶着,构建时 jest 核对不过就提醒重生成。
- **安装环节的本地化资源**:`src-tauri/linux/horosa.desktop.hbs`(桌面入口,中英名称)、
  `src-tauri/linux/com.horacedong.horosa.metainfo.xml`(软件中心读的 AppStream 元数据)、
  `src-tauri/linux_strings.json`(壳层 Linux 专属原生文案,简 / 繁 / 英 / 日)、`web/lang_switch.js`(启动页的语言切换)。
  `bash packaging/check_install_metadata.sh` 核对它们。

## 文案层(wording.py)

上游界面里有一批只对 Mac 成立的说法:快捷键写 ⌘Z、「在 Finder 中显示」、「这台 Mac」、「系统钥匙串」、`.pkg`、`~/Library/…`。
它们散在几十个前端源文件、桌面壳三页和三张对照表里(英文界面的对照表以简体原文为键),一处一个补丁每次同步都会冲突。
所以这类改动不做成补丁,而是一张规则表:`wording.py` 对范围内的文件做纯文本替换,**同一条规则同时改源文、对照表的键和简 / 繁 / 英 / 日四种语言的值**,
键值始终对得上;新上游带来同样的说法时自动跟着改。

- 规则在 `wording_rules.json`:`{"re": [正则, 替换]}`(快捷键写法,与语言无关)、`{"hans": [原文, 新文], "hant": [...]}`、`{"en": [原文, 新文]}`。
  繁体一栏必须是上游显示层转换器(`scriptConvert/hantConverter.js` 的 `toHant`)对同一句的结果,不要手写:用 esbuild 把它打成 node 脚本算出来。
- 每条规则都要「改完就不再命中」(幂等):`wording.py --check` 就是再跑一遍看有没有文件会变,`apply.sh --check` 会调它。
- `wording.py --left` 列出改写后仍带 Mac 字样的行。跟 Mac 同步后过一遍:新冒出来的说法补进规则表;留着的应当只剩不会在 Linux 上显示的
  (「移入『应用程序』文件夹」一族、测试夹具里的 `/Users/…`)和功能代码(`osFlag === 'Mac'`)。
- 不在范围内:前端 jest(Linux 构建不跑)、`utils/commands/shortcuts.js`(它按平台现算快捷键写法)。
- 说法牵涉事实的要按 Linux 的事实写,不是只换词:例如系统可能没有密钥环服务,帮助里就要写明那时密钥不加密,而不是只把「钥匙串」换个名字。

## 改一个已有补丁 / 新增补丁

`python3 linux-adaptations/regen_patch.py <app 内路径>` —— 拿 `UPSTREAM.json` 记的 Mac commit 里
这个文件(过一遍文案层)做底,和 app/ 里的现状做 diff,写回 `patches/` 里对应的补丁(没有就新建 `30-tauri-<名字>.patch` 之类)。

## 补丁冲突(跟 Mac 同步时)

`sync_from_mac.sh` 报 `[冲突] patches/XX.patch 施不上`:上游改了补丁碰的同一处。处理:

1. 看 `apply.sh` 在冲突处打出的 dry-run 输出(哪几个 hunk 失败),理解上游改了什么、我们的改动本来要做什么;
2. 在 app/ 里手工把 Linux 改动重新做到新上游上(多数情况是调用点挪了位置);
3. `python3 linux-adaptations/regen_patch.py <那个文件>` 重生补丁;
4. `bash linux-adaptations/apply.sh --check` 必须 OK,再 `bash packaging/build_linux.sh` 全量构建自检。

上游如果已经自己实现了同样的 Linux 支持(补丁变成多余),直接删掉那个补丁文件,并在提交说明里写清楚是上游收编。
