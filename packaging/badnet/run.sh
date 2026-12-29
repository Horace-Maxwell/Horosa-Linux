#!/usr/bin/env bash
# 坏网络自检:用打出来的安装包跑首次启动、升级与 install.sh 的全部坏网络场景(发布前必须全过,CI 的 badnet 任务跑的就是它)。
#
#   bash packaging/badnet/run.sh <dist 目录> <测试外壳> [上一版的运行时归档]
#
# dist 目录:build_linux.sh 的产物。测试外壳:同一份源码多开一个 update-url-override 开关编出来的可执行文件(下载地址能指到本机的
# 坏网络服务器),替换掉安装包里的那一个,其余文件原样:
#   cargo build --release --features update-url-override,tauri/custom-protocol
# 要有 Xvfb、xdotool、dbus-run-session、gsettings、glib-networking、bsdtar、cc、openssl、curl、wget,以及 WebKitGTK 4.1。
# HOROSA_BADNET_SHOTS=<目录>:把界面截图留在那里。
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
DIST="$(readlink -f "$1")"; SHELL_BIN="$(readlink -f "$2")"; OLD="${3:+$(readlink -f "$3")}"
# shellcheck source=packaging/arch.sh
. "${HERE}/../arch.sh"
BASE="${DIST}/Horosa-Desktop-linux-${HOROSA_ARCH_TAG}"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/horosa-badnet.XXXXXX")"
trap 'rm -rf "${WORK}"' EXIT
mkdir -p "${WORK}/www" "${WORK}/homes"
ln -s "${DIST}/horosa-runtime-linux-${HOROSA_ARCH_TAG}.tar.gz" "${WORK}/www/"
ln -s "${DIST}/horosa-runtime-linux-${HOROSA_ARCH_TAG}.json" "${WORK}/www/runtime_asset.json"

echo "── 拆开安装包"
mkdir "${WORK}/deb" "${WORK}/rpm" "${WORK}/ai"
dpkg-deb --fsys-tarfile "${BASE}.deb" | tar -x -C "${WORK}/deb"
bsdtar -xf "${BASE}.rpm" -C "${WORK}/rpm"
# 两个包里的程序只差 Tauri 写进去的包类型标记
LC_ALL=C sed 's/__TAURI_BUNDLE_TYPE_VAR_RPM/__TAURI_BUNDLE_TYPE_VAR_DEB/' "${WORK}/rpm/usr/bin/horosa-desktop-installer" \
  | cmp - "${WORK}/deb/usr/bin/horosa-desktop-installer"
diff -r "${WORK}/deb/usr/lib/horosa" "${WORK}/rpm/usr/lib/horosa"
echo "deb 与 rpm 里的程序和校验信息相同"
cp "${BASE}.AppImage" "${WORK}/ai/app"; chmod +x "${WORK}/ai/app"
(cd "${WORK}/ai" && ./app --appimage-extract >/dev/null && rm app)
for root in "${WORK}/deb" "${WORK}/ai/squashfs-root"; do
  cmp "${root}/usr/lib/horosa/config/runtime_asset.json" "${WORK}/www/runtime_asset.json"
  install -m755 "${SHELL_BIN}" "${root}/usr/bin/horosa-desktop-installer"
done

start(){  # <程序> <余下的参数>
  local app="$1"; shift
  python3 "${HERE}/first_start.py" --app "${app}" --runtime "${WORK}/www/horosa-runtime-linux-${HOROSA_ARCH_TAG}.tar.gz" \
    --work "${WORK}/homes" ${HOROSA_BADNET_SHOTS:+--shots "${HOROSA_BADNET_SHOTS}"} "$@"
}
failed=0
echo "── install.sh"
python3 "${HERE}/install_script.py" || failed=1
echo "── 首次启动与升级:deb / rpm 里的程序"
start "${WORK}/deb/usr/bin/horosa-desktop-installer" ${OLD:+--old-runtime "${OLD}"} || failed=1
echo "── 首次启动:AppImage(缺 GIO 的代理模块,自带一套库)"
start "${WORK}/ai/squashfs-root/AppRun" --only normal,cut20,offline,proxy,proxysocks,handmade || failed=1
exit "${failed}"
