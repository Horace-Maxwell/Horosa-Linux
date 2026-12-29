#!/usr/bin/env bash
# 星阙 Linux 全量构建:适配层校验 → 前端 → 后端 jar → 运行时包 → 桌面安装包(deb + rpm + AppImage)。按本机架构出 x64 或 arm64。
# 产物都在 dist/:
#   horosa-runtime-linux-<架构>.tar.gz(+ .sha256)        运行时(首启下载,装到 ~/.local/share/com.horacedong.horosa/runtime/current)
#   horosa-runtime-linux-<架构>.json                      上面那份的大小、sha256、文件清单的位置;打进安装包,发布时也用来写更新清单
#   Horosa-Desktop-linux-<架构>.deb / .rpm / .AppImage   桌面壳(<架构> = x64 或 arm64)
#
#   bash packaging/build_linux.sh                  全量
#   bash packaging/build_linux.sh --skip-runtime   只重打桌面壳(运行时没变时,dist/ 里要有它的 .json)
#
# 需要:Node 18+ / npm、Rust(cargo)、gcc、curl、rsync、patch,以及 Tauri 的系统开发包:
#   sudo apt install libwebkit2gtk-4.1-dev libxdo-dev libayatana-appindicator3-dev librsvg2-dev patchelf file ibus-gtk3 fcitx5-frontend-gtk3
# JDK 17 与 Maven 不用装:缺了就下载到 build/toolchain(钉版本 + 校验和)。
set -euo pipefail

PACKAGING_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "${PACKAGING_DIR}/.." && pwd)"
APP="${REPO}/app"
UI="${APP}/Horosa-Web/astrostudyui"
INSTALLER="${APP}/Horosa_Desktop_Installer"
TOOLCHAIN="${REPO}/build/toolchain"
DIST="${REPO}/dist"
SKIP_RUNTIME=0
for a in "$@"; do [ "${a}" = "--skip-runtime" ] && SKIP_RUNTIME=1; done

say(){ echo; echo "══ $* ══"; }
die(){ echo "ERROR: $*" >&2; exit 1; }

# 架构短名(x64 / arm64)与 JDK 的 URL、sha256
# shellcheck source=packaging/arch.sh
. "${PACKAGING_DIR}/arch.sh"
MAVEN_URL="https://archive.apache.org/dist/maven/maven-3/3.9.9/binaries/apache-maven-3.9.9-bin.tar.gz"
MAVEN_SHA512="a555254d6b53d267965a3404ecb14e53c3827c09c3b94b5678835887ab404556bfaf78dcfe03ba76fa2508649dca8531c74bca4d5846513522404d48e8c4ac8b"

say "1/5 Linux 适配层"
bash "${REPO}/linux-adaptations/apply.sh"

say "2/5 前端(dist-file)"
(cd "${UI}" && npm ci --no-audit --no-fund && npm run build:file)
# 壳自带三页(启动 / 偏好 / 诊断)的繁体字表与英文表是生成物(web/shell_hant_table.js、shell_en_table.js),
# 由这条 jest 从源码重新生成并逐字比对。文案层改过源码里的话(「这台 Mac」→「这台电脑」)而字表没跟着重生成时,
# 繁体界面会出现半句没转的字 —— 在这里拦下。红了:UPDATE_SHELL_PAGE_STRINGS=1 重跑这条命令,再把两张表拷进 linux-adaptations/files/。
(cd "${UI}" && npx umi-test src/utils/__tests__/shellPageScript.test.js)

say "3/5 后端 jar"
mkdir -p "${TOOLCHAIN}"
# 只认 JDK 17(后端 pom 的 target=17;CI 镜像缺省 JAVA_HOME 是 11,不能沿用)
is_jdk17(){ [ -x "${1}/bin/javac" ] && grep -q '^JAVA_VERSION="17\.' "${1}/release" 2>/dev/null; }
if [ -z "${JAVA_HOME:-}" ] || ! is_jdk17 "${JAVA_HOME}"; then
  if [ ! -x "${TOOLCHAIN}/jdk/bin/javac" ]; then
    curl -fL --retry 3 -o "${TOOLCHAIN}/jdk.tgz" "${JDK_URL}"
    [ "$(sha256sum "${TOOLCHAIN}/jdk.tgz" | cut -d' ' -f1)" = "${JDK_SHA256}" ] || die "JDK 校验和不符"
    mkdir -p "${TOOLCHAIN}/jdk" && tar -xzf "${TOOLCHAIN}/jdk.tgz" -C "${TOOLCHAIN}/jdk" --strip-components=1 && rm -f "${TOOLCHAIN}/jdk.tgz"
  fi
  export JAVA_HOME="${TOOLCHAIN}/jdk"
fi
export PATH="${JAVA_HOME}/bin:${PATH}"
MVN="$(command -v mvn || true)"
if [ -z "${MVN}" ]; then
  if [ ! -x "${TOOLCHAIN}/maven/bin/mvn" ]; then
    curl -fL --retry 3 -o "${TOOLCHAIN}/maven.tgz" "${MAVEN_URL}"
    [ "$(sha512sum "${TOOLCHAIN}/maven.tgz" | cut -d' ' -f1)" = "${MAVEN_SHA512}" ] || die "Maven 校验和不符"
    mkdir -p "${TOOLCHAIN}/maven" && tar -xzf "${TOOLCHAIN}/maven.tgz" -C "${TOOLCHAIN}/maven" --strip-components=1 && rm -f "${TOOLCHAIN}/maven.tgz"
  fi
  MVN="${TOOLCHAIN}/maven/bin/mvn"
fi
"${MVN}" -q -B -Dmaven.repo.local="${TOOLCHAIN}/m2" -f "${APP}/Horosa-Web/astrostudysrv/pom.xml" -DskipTests clean install

if [ "${SKIP_RUNTIME}" = "0" ]; then
  say "4/5 运行时包"
  # 前端与 jar 刚在第 2、3 步重建过,新鲜度闸(防手工跑时忘了重建)在这里多余;
  # 且 CI 的 checkout 把所有源码 mtime 设成「现在」,会误判。
  HOROSA_SKIP_FRESHNESS_GUARD=1 bash "${PACKAGING_DIR}/package_runtime_payload_linux.sh"
else
  say "4/5 运行时包(跳过)"
fi

say "5/5 桌面安装包(deb + rpm + AppImage)"
bash "${PACKAGING_DIR}/check_install_metadata.sh"
# AppStream 元数据由上面这条自己校验(appstreamcli 在时);不让 appimagetool 用打包机上的旧版 appstreamcli 再验一遍
export NO_APPSTREAM=1 LDAI_NO_APPSTREAM=1
# 安装包里带着运行时的校验信息:首启照它核对下载的内容,也照它认用户自己下好的文件
RUNTIME_FACTS="${DIST}/horosa-runtime-linux-${HOROSA_ARCH_TAG}.json"
python3 - "${RUNTIME_FACTS}" "${INSTALLER}/config/release_config.linux.json" <<'PY' || die "运行时的校验信息缺失或版本不对:${RUNTIME_FACTS}"
import json, sys
facts, config = (json.load(open(path, encoding="utf-8")) for path in sys.argv[1:])
assert facts["version"] == config["runtimeVersion"], f"{facts['version']} != {config['runtimeVersion']}"
PY
(cd "${INSTALLER}" && npm ci --no-audit --no-fund && npx tauri build --bundles deb,rpm,appimage \
  --config "{\"bundle\":{\"resources\":{\"${RUNTIME_FACTS}\":\"config/runtime_asset.json\"}}}")
VERSION="$(python3 -c "import json;print(json.load(open('${INSTALLER}/package.json'))['version'])")"
BUNDLE="${INSTALLER}/src-tauri/target/release/bundle"

# 打包机的旧 libwayland-client 配新系统的 NVIDIA EGL Wayland 驱动会段错误;跑 GTK3 的桌面都自带它,用系统的
APPDIR="$(ls -d "${BUNDLE}"/appimage/*.AppDir 2>/dev/null | head -1)"
[ -n "${APPDIR}" ] || die "找不到 AppImage 的 AppDir"
cmp -s "${RUNTIME_FACTS}" "${APPDIR}/usr/lib/horosa/config/runtime_asset.json" || die "安装包里没有运行时的校验信息"
# 打包机的旧 libwayland-client 配新系统的 NVIDIA EGL Wayland 驱动会段错误;跑 GTK3 的桌面都自带它,用系统的
rm -f "${APPDIR}"/usr/lib/libwayland-*.so*
[ -z "$(ls "${APPDIR}"/usr/lib/libwayland-* 2>/dev/null)" ] || die "libwayland 没删干净"
# AppImage 只加载包里的输入法模块(宿主的多半要更新的 GLib):缺了就打不出中文
need_im_module(){  # <模块> [它依赖的库]
  grep -q "\"im-$1.so\"" "${APPDIR}/usr/lib/gtk-3.0/3.0.0/immodules.cache" && [ -e "${APPDIR}/usr/lib/im-$1.so" ] \
    && { [ -z "${2:-}" ] || [ -e "${APPDIR}/usr/lib/$2" ]; } \
    || die "AppImage 里没有完整的输入法模块 im-$1.so(打包机要装 ibus-gtk3 与 fcitx5-frontend-gtk3)"
}
need_im_module ibus libibus-1.0.so.5
need_im_module fcitx5 libFcitx5GClient.so.2
need_im_module xim
PLUGIN="${HOME}/.cache/tauri/linuxdeploy-plugin-appimage.AppImage"
[ -x "${PLUGIN}" ] || die "缺 ${PLUGIN}(tauri build 会下载它)"
rm -f "${BUNDLE}"/appimage/*.AppImage
OUT_BASE="Horosa-Desktop-linux-${HOROSA_ARCH_TAG}"
(cd "${BUNDLE}/appimage" && ARCH="${HOROSA_ARCH}" APPIMAGE_EXTRACT_AND_RUN=1 OUTPUT="${OUT_BASE}.AppImage" \
  "${PLUGIN}" --appdir "${APPDIR}")
mkdir -p "${DIST}"
deb="$(ls "${BUNDLE}"/deb/*.deb 2>/dev/null | head -1)"
rpm="$(ls "${BUNDLE}"/rpm/*.rpm 2>/dev/null | head -1)"
appimage="$(ls "${BUNDLE}"/appimage/*.AppImage 2>/dev/null | head -1)"
[ -n "${deb}" ] || die "没打出 deb"
[ -n "${rpm}" ] || die "没打出 rpm"
[ -n "${appimage}" ] || die "没打出 AppImage"
cp -f "${deb}" "${DIST}/${OUT_BASE}.deb"
cp -f "${rpm}" "${DIST}/${OUT_BASE}.rpm"
cp -f "${appimage}" "${DIST}/${OUT_BASE}.AppImage"
chmod +x "${DIST}/${OUT_BASE}.AppImage"
# 校验和文件:x64 沿用首版的名字 SHA256SUMS-desktop.txt,其余架构带后缀
SUMS="SHA256SUMS-desktop.txt"
[ "${HOROSA_ARCH_TAG}" = "x64" ] || SUMS="SHA256SUMS-desktop-${HOROSA_ARCH_TAG}.txt"
(cd "${DIST}" && sha256sum "${OUT_BASE}.deb" "${OUT_BASE}.rpm" "${OUT_BASE}.AppImage" > "${SUMS}")

say "完成 v${VERSION}"
ls -la "${DIST}"
