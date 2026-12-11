# linux-adaptations/ — Linux 专属改动(适配层)

`app/` 是 Mac 仓某个发版 tag 的**整份源码快照**(当前基线见仓根 `UPSTREAM.json`),每次跟 Mac 发版都会被整份替换。
Linux 专属的改动不在 Mac 仓里,替换会把它们冲掉 —— 所以它们存在这里,替换后由 `apply.sh` 原样施回。

```
linux-adaptations/
  patches/NN-名字.patch   对 app/ 里已有文件的改动(统一 diff,路径相对 app/,-p1)
  files/<app 内路径>       Linux 新增的整文件(app/ 里原本没有)
  apply.sh                 施加 + 复核(幂等);--check 只复核不改文件
  sync_from_mac.sh <tag>   跟 Mac 发版:整份替换 app/ → apply.sh → 写 UPSTREAM.json
```

## 规矩(改 app/ 必读)

1. **app/ 里的任何 Linux 改动,必须同时落进 `patches/` 或 `files/`。** 只改 app/ 不进适配层 = 下次同步就丢。
   改完跑 `bash linux-adaptations/apply.sh --check`,必须 OK。
2. **「在不在」靠反向施加判定,不靠 marker 字符串。** 补丁能干净地反向施加 = 每一行都在场;上游收编了一半、或只施上一半,
   反向都过不了,`--check` 当场报错。(Windows 仓吃过 marker 被上游收编、整个补丁被静默跳过的亏 —— gotcha #94。)
3. **一个补丁只管一个文件**,文件名前缀分组:`10-` 启动/停止脚本 · `20-` 无头命令行 · `30-tauri-` 桌面壳 Rust。
4. **平台差异尽量收进 `files/.../src-tauri/src/platform.rs`**(新文件,上游没有,永不冲突);补丁里只留「调用 platform.rs」这一行,
   补丁越小,跟 Mac 同步时越不容易冲突。
5. 构建与打包脚本在仓根 `packaging/`,不在 app/ 里 —— 它们不跟 Mac 同步,随便改。

## 改一个已有补丁 / 新增补丁

`python3 linux-adaptations/regen_patch.py <app 内路径>` —— 拿 `UPSTREAM.json` 记的 Mac commit 里
这个文件的原样做底,和 app/ 里的现状做 diff,写回 `patches/` 里对应的补丁(没有就新建 `30-tauri-<名字>.patch` 之类)。

## 补丁冲突(跟 Mac 同步时)

`sync_from_mac.sh` 报 `[冲突] patches/XX.patch 施不上`:上游改了补丁碰的同一处。处理:

1. 看 `apply.sh` 在冲突处打出的 dry-run 输出(哪几个 hunk 失败),理解上游改了什么、我们的改动本来要做什么;
2. 在 app/ 里手工把 Linux 改动重新做到新上游上(多数情况是调用点挪了位置);
3. `python3 linux-adaptations/regen_patch.py <那个文件>` 重生补丁;
4. `bash linux-adaptations/apply.sh --check` 必须 OK,再 `bash packaging/build_linux.sh` 全量构建自检。

上游如果已经自己实现了同样的 Linux 支持(补丁变成多余),直接删掉那个补丁文件,并在提交说明里写清楚是上游收编。
