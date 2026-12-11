# 星阙 Horosa · Linux 版

星阙桌面版的 Linux(x86_64)发行仓。产品源码跟随 Mac 仓发版
([Horosa-Web-App-comprehensively-improved-MacOS](https://github.com/Horace-Maxwell/Horosa-Web-App-comprehensively-improved-MacOS)),
本仓在其上加一层 Linux 适配并负责打包。当前基线见 [UPSTREAM.json](./UPSTREAM.json)。

## 安装

两种桌面包任选其一(首次启动会自动下载并安装约 650 MB 的本机组件,之后离线可用):

- **AppImage**(任意发行版):`chmod +x Horosa-Desktop-linux-x64.AppImage && ./Horosa-Desktop-linux-x64.AppImage`
  (系统缺 FUSE 2 时加 `--appimage-extract-and-run`,或 `sudo apt install libfuse2t64`)
- **deb**(Ubuntu / Debian):`sudo apt install ./Horosa-Desktop-linux-x64.deb`

最低系统:glibc 2.35 + WebKitGTK 4.1(Ubuntu 22.04、Debian 12、Fedora 37 及更新)。

数据位置:应用数据 `~/.local/share/com.horacedong.horosa/`,本机组件在其下 `runtime/current/`。

## 开发

| 路径 | 内容 |
| --- | --- |
| `app/` | Mac 源码快照 + 已施加的 Linux 适配(可直接构建) |
| `linux-adaptations/` | Linux 专属改动与同步脚本 —— 改 app/ 前先读 [它的 README](./linux-adaptations/README.md) |
| `packaging/` | `build_linux.sh` 全量构建;`package_runtime_payload_linux.sh` 运行时包 |

```bash
sudo apt install libwebkit2gtk-4.1-dev libxdo-dev libayatana-appindicator3-dev librsvg2-dev patchelf file
bash packaging/build_linux.sh                         # 产物在 dist/
bash linux-adaptations/sync_from_mac.sh v3.17.0       # 跟 Mac 新版本
```

维护规则(给人和 AI 代理):[AGENTS.md](./AGENTS.md)。
