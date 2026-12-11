#!/usr/bin/env bash
# 星阙 Linux 全量构建:适配层校验 → 前端 → 后端 jar → 运行时包 → 桌面安装包(deb + AppImage)。
# 产物都在 dist/:
#   horosa-runtime-linux-x64.tar.gz(+ .sha256)  运行时(首启下载解压到 ~/.local/share/Horosa/runtime/current)
#   Horosa-Desktop-linux-x64.deb / .AppImage       桌面壳
#
#   bash packaging/build_linux.sh                  全量
#   bash packaging/build_linux.sh --skip-runtime   只重打桌面壳(运行时没变时)
#
# 需要:Node 18+ / npm、Rust(cargo)、gcc、curl、rsync、patch,以及 Tauri 的系统开发包:
#   sudo apt install libwebkit2gtk-4.1-dev libxdo-dev libayatana-appindicator3-dev librsvg2-dev patchelf file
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

JDK_URL="https://github.com/adoptium/temurin17-binaries/releases/download/jdk-17.0.20.1%2B1/OpenJDK17U-jdk_x64_linux_hotspot_17.0.20.1_1.tar.gz"
JDK_SHA256="3808d1d15e3ec6bd5b84057fb5d84c33d8a1536a258146bcea2e603fc726e08e"
MAVEN_URL="https://archive.apache.org/dist/maven/maven-3/3.9.9/binaries/apache-maven-3.9.9-bin.tar.gz"
MAVEN_SHA512="a555254d6b53d267965a3404ecb14e53c3827c09c3b94b5678835887ab404556bfaf78dcfe03ba76fa2508649dca8531c74bca4d5846513522404d48e8c4ac8b"

say "1/5 Linux 适配层"
bash "${REPO}/linux-adaptations/apply.sh"

say "2/5 前端(dist-file)"
(cd "${UI}" && npm ci --no-audit --no-fund && npm run build:file)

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

say "5/5 桌面安装包(deb + AppImage)"
(cd "${INSTALLER}" && npm ci --no-audit --no-fund && npx tauri build --bundles deb,appimage)
VERSION="$(python3 -c "import json;print(json.load(open('${INSTALLER}/package.json'))['version'])")"
BUNDLE="${INSTALLER}/src-tauri/target/release/bundle"

# AppImage 去掉自带的 libwayland-*,改用系统的:打包机(22.04)的旧 libwayland-client 配上新系统的
# NVIDIA EGL Wayland 驱动(libnvidia-egl-wayland2)会在 WebKit 初始化 EGL 时段错误(实测 Ubuntu 26.04 + RTX)。
# 任何能跑 GTK3 的桌面都自带 libwayland,去掉不影响 X11。改 AppDir 后用 Tauri 缓存里的 appimage 插件重打。
APPDIR="$(ls -d "${BUNDLE}"/appimage/*.AppDir 2>/dev/null | head -1)"
[ -n "${APPDIR}" ] || die "找不到 AppImage 的 AppDir"
rm -f "${APPDIR}"/usr/lib/libwayland-*.so*
[ -z "$(ls "${APPDIR}"/usr/lib/libwayland-* 2>/dev/null)" ] || die "libwayland 没删干净"
PLUGIN="${HOME}/.cache/tauri/linuxdeploy-plugin-appimage.AppImage"
[ -x "${PLUGIN}" ] || die "缺 ${PLUGIN}(tauri build 会下载它)"
rm -f "${BUNDLE}"/appimage/*.AppImage
(cd "${BUNDLE}/appimage" && ARCH=x86_64 APPIMAGE_EXTRACT_AND_RUN=1 OUTPUT="Horosa-Desktop-linux-x64.AppImage" \
  "${PLUGIN}" --appdir "${APPDIR}")
mkdir -p "${DIST}"
deb="$(ls "${BUNDLE}"/deb/*.deb 2>/dev/null | head -1)"
appimage="$(ls "${BUNDLE}"/appimage/*.AppImage 2>/dev/null | head -1)"
[ -n "${deb}" ] || die "没打出 deb"
[ -n "${appimage}" ] || die "没打出 AppImage"
cp -f "${deb}" "${DIST}/Horosa-Desktop-linux-x64.deb"
cp -f "${appimage}" "${DIST}/Horosa-Desktop-linux-x64.AppImage"
chmod +x "${DIST}/Horosa-Desktop-linux-x64.AppImage"
(cd "${DIST}" && sha256sum Horosa-Desktop-linux-x64.deb Horosa-Desktop-linux-x64.AppImage > SHA256SUMS-desktop.txt)

say "完成 v${VERSION}"
ls -la "${DIST}"
