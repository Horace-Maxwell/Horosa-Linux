# AGENTS.md — 星阙 Linux 仓(给 AI 代理与维护者)

本仓 = **星阙 Horosa 桌面版的 Linux 发行仓**。产品源码来自 Mac 仓
(`Horace-Maxwell/Horosa-MacOS`),Linux 只在上面加一层适配。
模式与 Windows 仓相同(上游快照 + 适配层),但机制更简单。

## 目录

| 路径 | 是什么 | 能不能直接改 |
| --- | --- | --- |
| `app/` | Mac 仓某个 tag 的整份源码快照 **+ 已施加的 Linux 适配层**(能直接构建) | 能,但 Linux 改动**必须同步进 `linux-adaptations/`**,见下 |
| `linux-adaptations/` | Linux 专属改动:`files/`(新增文件)+ `wording.py`(文案层:Mac 说法 → Linux 说法)+ `patches/`(改已有文件)+ 施加 / 同步脚本 | 能 |
| `packaging/` | 构建与打包:`build_linux.sh`(全量)、`package_runtime_payload_linux.sh`(运行时包)、`arch.sh`(x64 / arm64 的资产名与钉死的工具链)、`smoke_test.sh`(发行版冒烟) | 能(不跟 Mac 同步) |
| `UPSTREAM.json` | 当前 `app/` 对应的 Mac tag 与 commit | 只由 `sync_from_mac.sh` 写 |

## 铁律

1. **app/ 的 Linux 改动必须进适配层。** 改完 `python3 linux-adaptations/regen_patch.py <app 内路径>` 重生补丁
   (新文件放 `linux-adaptations/files/<同路径>`),再 `bash linux-adaptations/apply.sh --check` 必须 OK。
   只改 app/ = 下次跟 Mac 同步时被整份替换冲掉。
2. **跟 Mac 发版只走 `bash linux-adaptations/sync_from_mac.sh <tag>`**,不手工拷文件。冲突按
   `linux-adaptations/README.md`「补丁冲突」处理。同步方向永远是 Mac → Linux,本仓的改动不回写 Mac 仓。
3. **平台差异收进 `app/Horosa_Desktop_Installer/src-tauri/src/platform.rs`**(本仓新增文件)。补丁只保留调用点,越小越好。
4. **macOS 专属的东西在 app/ 里原样保留、不删**(签名 / 公证 / .pkg / `scripts/mac/` 等):删了会让每次同步都多出冲突。Linux 构建不用它们就行。
5. **用户桌面上的星阙用 9999 / 8899 端口**:测试别占这两个端口;后端测试用 `HOROSA_SERVER_PORT` / `HOROSA_CHART_PORT` 换端口。
6. **界面文字里的 Mac 说法走文案层,不做补丁。** ⌘ 快捷键、Finder、「这台 Mac」、钥匙串、`.pkg` 一类,规则加进
   `linux-adaptations/wording_rules.json`(简 / 繁 / 英与对照表的键一起改),见 `linux-adaptations/README.md`「文案层」。
   跟 Mac 同步后跑 `python3 linux-adaptations/wording.py --left` 看有没有新冒出来的。
7. **改了打包 / 启动 / 菜单,看 CI 的 smoke 任务。** 它把这次打出来的 deb / rpm / AppImage 放进 Ubuntu、Debian、Fedora、openSUSE、Arch 的干净容器里
   真启动到第一张盘(x64 与 arm64),本机一台机器测不出发行版差异。
8. **运行时包的 glibc 底线 = 打包机的 glibc。** 正式包只在 CI 的 ubuntu-22.04 上打(glibc 2.35,与 WebKitGTK 4.1 的最低系统一致);
   本机打的包只用于本机测试。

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

## 构建

```bash
sudo apt install libwebkit2gtk-4.1-dev libxdo-dev libayatana-appindicator3-dev librsvg2-dev patchelf file rpm
bash packaging/build_linux.sh        # 产物在 dist/:运行时 tar.gz + deb + rpm + AppImage(按本机架构出 x64 或 arm64)
```

## 已知缺口

- 应用自更新:只提示去发布页下载(Mac 的 .app 替换流程不适用);运行时更新走原流程。
- API 密钥:Linux 没接系统密钥环(secret-service),退回明文兼容路径;界面与帮助里的说法已按这个事实写(文案层)。
- arm64 只在 CI 的原生 runner 上构建与冒烟,没有真机长期使用的反馈。
