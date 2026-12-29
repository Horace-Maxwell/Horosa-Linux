#!/usr/bin/env bash
# 星阙 Linux 运行时包:dist/horosa-runtime-linux-<x64|arm64>.tar.gz(按本机架构,见 arch.sh)
#
# 与 macOS 的 scripts/package_runtime_payload.sh 同一布局(包内顶层 runtime-payload/,内置运行时在 runtime/linux/),
# 桌面壳首启下载解压后按 platform/mod.rs 的 RUNTIME_PLATFORM_DIR 找 Python / Java。差别只在来源与工具:
#   · Python:python-build-standalone 3.12(可搬移的完整解释器,不是 venv),依赖按 scripts/requirements/linux-python.txt 装进去;
#     个别包(pyswisseph / sxtwl)没有 manylinux 轮子会现编 —— 产物要求的 glibc = 构建机的 glibc,所以正式包在 CI 的
#     ubuntu-22.04 上打(glibc 2.35;Tauri 要的 WebKitGTK 4.1 本来就只有 22.04 起才有,两条底线一致)。
#   · Java:Temurin 17 JDK → jlink 精简(模块表与 macOS 同一份)+ base CDS。
#   · 没有签名 / 公证、没有部件化增量包(Linux 首版只出全量包;自动更新目前只提示去发布页)。
# 前置:前端已 `npm run build:file`、后端已 `mvn … install`(与 macOS 同一组新鲜度闸)。需要 curl / rsync / tar / gcc(现编用)。
#
#   bash packaging/package_runtime_payload_linux.sh(先 bash linux-adaptations/apply.sh)
#   环境变量:HOROSA_SKIP_FRESHNESS_GUARD=1(跳过新鲜度闸)· HOROSA_LINUX_MAX_GLIBC=2.35(ELF 要求的 glibc 超过它就失败)
set -euo pipefail

PACKAGING_DIR="$(cd "$(dirname "$0")" && pwd)"
LINUX_REPO="$(cd "${PACKAGING_DIR}/.." && pwd)"
REPO_ROOT="${LINUX_REPO}/app"                       # Mac 产品源快照(已施加 Linux 适配层)
INSTALLER_ROOT="${REPO_ROOT}/Horosa_Desktop_Installer"
BUILD_ROOT="${HOROSA_LINUX_BUILD_ROOT:-${LINUX_REPO}/build/linux}"
DOWNLOADS="${BUILD_ROOT}/downloads"
STAGE_ROOT="${BUILD_ROOT}/runtime-payload"
DIST_ROOT="${LINUX_REPO}/dist"
PLAT_DIR="${STAGE_ROOT}/runtime/linux"
BOOT_JAR_SOURCE="${REPO_ROOT}/Horosa-Web/astrostudysrv/astrostudyboot/target/astrostudyboot.jar"
# 与 macOS 打包脚本同一份模块表(改一边要改另一边)
JAVA_JLINK_MODULES="java.base,java.desktop,java.instrument,java.logging,java.management,java.naming,java.net.http,java.prefs,java.scripting,java.security.jgss,java.sql,java.xml,jdk.charsets,jdk.crypto.ec,jdk.management,jdk.unsupported,jdk.zipfs"

# ── 架构与钉死的工具链(arch.sh:x86_64 / aarch64 各一组 URL 与 sha256)
# shellcheck source=packaging/arch.sh
. "$(cd "$(dirname "$0")" && pwd)/arch.sh"

say(){ echo "[linux-payload] $*"; }
die(){ echo "[linux-payload] ERROR: $*" >&2; exit 1; }

[ "$(uname -s)" = "Linux" ] || die "只能在 Linux 上打(要现编 Linux 原生扩展)"
for tool in curl rsync tar sha256sum readelf unzip zip gzip; do
  command -v "${tool}" >/dev/null 2>&1 || die "缺少 ${tool}"
done

# 下载并核对 sha256(已缓存且核对通过就复用)
fetch(){
  local url="$1" sha="$2" dest="$3"
  if [ -f "${dest}" ] && [ "$(sha256sum "${dest}" | cut -d' ' -f1)" = "${sha}" ]; then
    return 0
  fi
  mkdir -p "$(dirname "${dest}")"
  say "下载 $(basename "${dest}") …"
  curl -fL --retry 3 --retry-delay 2 -o "${dest}.part" "${url}"
  local got
  got="$(sha256sum "${dest}.part" | cut -d' ' -f1)"
  [ "${got}" = "${sha}" ] || { rm -f "${dest}.part"; die "$(basename "${dest}") sha256 不符:${got} ≠ ${sha}"; }
  mv -f "${dest}.part" "${dest}"
}

# 版本 / 资产名 / 应用名:与桌面壳读的同一份 config/release_config.linux.json
IFS=$'\t' read -r VERSION ARCHIVE_NAME PAYLOAD_APP_NAME <<EOF
$(INSTALLER_ROOT_ENV="${INSTALLER_ROOT}" python3 - <<'PY'
import json, os, pathlib
root = pathlib.Path(os.environ['INSTALLER_ROOT_ENV'])
config = json.loads((root / 'config/release_config.linux.json').read_text())
version = json.loads((root / 'package.json').read_text())['version']
runtime_version = str(config.get('runtimeVersion') or '').strip()
if runtime_version.lower() in ('', 'auto', 'same-as-app'):
    runtime_version = version
print(runtime_version, config['runtimeAssetName'], config['appName'], sep='\t')
PY
)
EOF
ARCHIVE_NAME="$(horosa_arch_name "${ARCHIVE_NAME}")"
ARCHIVE_PATH="${DIST_ROOT}/${ARCHIVE_NAME}"
BUILT_AT="$(date '+%Y-%m-%d %H:%M:%S')"
say "版本 ${VERSION} → ${ARCHIVE_PATH}"

# ── 新鲜度闸(与 macOS 同口径):产物比源码旧 = 忘了重建
DIST_INDEX="${REPO_ROOT}/Horosa-Web/astrostudyui/dist-file/index.html"
[ -f "${DIST_INDEX}" ] || die "缺前端包:cd Horosa-Web/astrostudyui && npm ci && npm run build:file"
[ -f "${BOOT_JAR_SOURCE}" ] || die "缺后端 jar:mvn -f Horosa-Web/astrostudysrv/pom.xml clean install -DskipTests"
if [ "${HOROSA_SKIP_FRESHNESS_GUARD:-0}" != "1" ]; then
  stale="$(find "${REPO_ROOT}/Horosa-Web/astrostudyui/src" -type f -not -path "*/src/.umi*" -newer "${DIST_INDEX}" -print -quit 2>/dev/null || true)"
  if [ -n "${stale}" ]; then
    die "dist-file 比前端源码旧(例:${stale}),先 npm run build:file(确认无需重建可设 HOROSA_SKIP_FRESHNESS_GUARD=1)"
  fi
  stale="$(find "${REPO_ROOT}"/Horosa-Web/astrostudysrv/*/src/main -type f -newer "${BOOT_JAR_SOURCE}" -print -quit 2>/dev/null || true)"
  if [ -n "${stale}" ]; then
    die "astrostudyboot.jar 比后端源码旧(例:${stale}),先重建 jar(确认无需重建可设 HOROSA_SKIP_FRESHNESS_GUARD=1)"
  fi
fi

fetch "${PY_STANDALONE_URL}" "${PY_STANDALONE_SHA256}" "${DOWNLOADS}/python-standalone.tar.gz"
fetch "${JDK_URL}" "${JDK_SHA256}" "${DOWNLOADS}/temurin-jdk17.tar.gz"

RSYNC_FILTERS=(
  "--exclude=.DS_Store" "--exclude=._*" "--exclude=.git" "--exclude=*/.git"
  "--exclude=__pycache__" "--exclude=*.pyc" "--exclude=*.pyo" "--exclude=*.map"
  "--exclude=*.tmp" "--exclude=*.temp" "--exclude=*.pid"
  "--exclude=.horosa-logs" "--exclude=.horosa-local-logs" "--exclude=.horosa-cache"
  "--exclude=.pytest_cache" "--exclude=.cache"
)

rm -rf "${STAGE_ROOT}"
mkdir -p "${STAGE_ROOT}/Horosa-Web/astrostudyui" "${STAGE_ROOT}/Horosa-Web/scripts" "${STAGE_ROOT}/Horosa-Web/astropy" \
         "${STAGE_ROOT}/Horosa-Web/flatlib-ctrad2" "${STAGE_ROOT}/Horosa-Web/vendor" "${PLAT_DIR}/bundle" "${DIST_ROOT}"

# ── 应用树(与 macOS 包同一组子树)
rsync -a "${RSYNC_FILTERS[@]}" "${REPO_ROOT}/Horosa-Web/start_horosa_local.sh" "${REPO_ROOT}/Horosa-Web/stop_horosa_local.sh" "${STAGE_ROOT}/Horosa-Web/"
rsync -a "${RSYNC_FILTERS[@]}" "${REPO_ROOT}/Horosa-Web/astropy/astrostudy" "${REPO_ROOT}/Horosa-Web/astropy/websrv" "${STAGE_ROOT}/Horosa-Web/astropy/"
rsync -a "${RSYNC_FILTERS[@]}" "${REPO_ROOT}/Horosa-Web/vendor/" "${STAGE_ROOT}/Horosa-Web/vendor/"
rsync -a "${RSYNC_FILTERS[@]}" "${REPO_ROOT}/Horosa-Web/flatlib-ctrad2/flatlib" "${STAGE_ROOT}/Horosa-Web/flatlib-ctrad2/"
[ -f "${REPO_ROOT}/Horosa-Web/flatlib-ctrad2/LICENSE" ] && cp -f "${REPO_ROOT}/Horosa-Web/flatlib-ctrad2/LICENSE" "${STAGE_ROOT}/Horosa-Web/flatlib-ctrad2/"
[ -f "${REPO_ROOT}/THIRD_PARTY_NOTICES.md" ] && cp -f "${REPO_ROOT}/THIRD_PARTY_NOTICES.md" "${STAGE_ROOT}/"
rsync -a "${RSYNC_FILTERS[@]}" "${REPO_ROOT}/Horosa-Web/astrostudyui/dist-file" "${STAGE_ROOT}/Horosa-Web/astrostudyui/"
rsync -a "${RSYNC_FILTERS[@]}" "${REPO_ROOT}/Horosa-Web/scripts/repairEmbeddedPythonRuntime.py" "${STAGE_ROOT}/Horosa-Web/scripts/"
chmod +x "${STAGE_ROOT}/Horosa-Web/start_horosa_local.sh" "${STAGE_ROOT}/Horosa-Web/stop_horosa_local.sh"
# 静态服务器优先发 .gz 旁件(与 macOS 包同一规则)
find "${STAGE_ROOT}/Horosa-Web/astrostudyui/dist-file" -type f \
  \( -name '*.js' -o -name '*.css' -o -name '*.html' -o -name '*.json' -o -name '*.svg' \) -size +4k -print0 \
  | while IFS= read -r -d '' f; do gzip -k -9 -f -n "${f}"; done
say "前端预压缩旁件:$(find "${STAGE_ROOT}/Horosa-Web/astrostudyui/dist-file" -name '*.gz' | wc -l) 个"

# ── Python:解开 standalone → 装依赖 → 瘦身
say "Python:解开 python-build-standalone 3.12"
tar -xzf "${DOWNLOADS}/python-standalone.tar.gz" -C "${PLAT_DIR}"   # 解出 python/
PY="${PLAT_DIR}/python/bin/python3"
[ -x "${PY}" ] || die "standalone 解开后没有 ${PY}"
say "Python:安装依赖(linux-python.txt;个别包现编,首次要几分钟)"
# standalone 的 sysconfig 记的编译器是 clang(它自己的构建机);用户机 / CI 一般只有 gcc —— 现编前显式指定
PIP_CACHE_DIR="${BUILD_ROOT}/pip-cache" PYTHONNOUSERSITE=1 CC="${CC:-gcc}" CXX="${CXX:-g++}" \
  "${PY}" -m pip install --disable-pip-version-check --no-warn-script-location \
  -r "${REPO_ROOT}/scripts/requirements/linux-python.txt"
PYLIB="${PLAT_DIR}/python/lib/python3.12"
rm -rf "${PLAT_DIR}/python/include" "${PLAT_DIR}/python/share" "${PYLIB}/ensurepip" \
       "${PYLIB}/config-3.12-${HOROSA_ARCH}-linux-gnu" "${PYLIB}/idlelib" "${PYLIB}/turtledemo" "${PYLIB}/tkinter" \
       "${PLAT_DIR}/python/lib/tcl"* "${PLAT_DIR}/python/lib/tk"* "${PLAT_DIR}/python/lib/itcl"* "${PLAT_DIR}/python/lib/thread"*
find "${PYLIB}" -path "${PYLIB}/site-packages" -prune -o -type d \( -name test -o -name tests \) -prune -exec rm -rf {} + 2>/dev/null || true
find "${PLAT_DIR}/python/lib" -type f \( -name '*.a' -o -name '*.o' \) -delete 2>/dev/null || true
SITE_PKGS="${PYLIB}/site-packages"
find "${SITE_PKGS}" \( -name 'direct_url.json' -o -name '__editable__*' \) -exec rm -f {} + 2>/dev/null || true
# bin/ 里 pip 等入口脚本的 shebang 是构建机绝对路径:搬到用户机就失效,删掉(要用 pip 就 python3 -m pip)
for f in "${PLAT_DIR}/python/bin/"*; do
  [ -f "${f}" ] && [ ! -L "${f}" ] || continue
  head -c 2 "${f}" | grep -q '#!' || continue
  head -1 "${f}" | grep -q "${BUILD_ROOT}" && rm -f "${f}"
done
if grep -rlsF "${BUILD_ROOT}" "${SITE_PKGS}"/*.pth >/dev/null 2>&1; then
  die "site-packages 的 .pth 含构建机绝对路径,不可搬移"
fi
say "site-packages:$(du -sh "${SITE_PKGS}" | cut -f1)"

# 内置第三方引擎逐个能 import(与 macOS 打包同一张表)
PYTHONNOUSERSITE=1 PYTHONPATH="${STAGE_ROOT}/Horosa-Web/astropy" "${PY}" - <<'PY'
import importlib
modules = ["websrv.webtaiyisrv", "websrv.webjinkousrv", "websrv.webqimensrv", "websrv.webwangjisrv",
           "websrv.webwuzhaosrv", "websrv.webtaixuansrv", "websrv.webjingjuesrv", "websrv.webshenyishusrv",
           "websrv.webshaozisrv", "websrv.webtiebansrv", "websrv.webfendjingsrv", "websrv.webbeijisrv",
           "websrv.webnanjisrv", "websrv.webchunzisrv", "websrv.webxianqinsrv", "websrv.webcetiansrv",
           "websrv.webqizhengkinsrv"]
missing = []
for name in modules:
    try:
        importlib.import_module(name)
    except Exception as exc:
        missing.append(f"{name}: {exc!r}")
if missing:
    raise SystemExit("kentang runtime import check failed:\n" + "\n".join(missing))
print(f"[linux-payload] kentang runtime import check OK: {len(modules)} adapters")
PY

# ── Java:jlink 精简 JRE + base CDS
say "Java:jlink 精简 JRE 17"
JDK_TMP="${BUILD_ROOT}/jdk"
rm -rf "${JDK_TMP}" && mkdir -p "${JDK_TMP}"
tar -xzf "${DOWNLOADS}/temurin-jdk17.tar.gz" -C "${JDK_TMP}" --strip-components=1
"${JDK_TMP}/bin/jlink" --module-path "${JDK_TMP}/jmods" --add-modules "${JAVA_JLINK_MODULES}" \
  --strip-debug --no-header-files --no-man-pages --output "${PLAT_DIR}/java"
# 这四个安全提供者的模块不在精简 JRE 里;留在表上的话,启动时会为了找它们扫遍类路径(约 0.17 秒)
JAVA_SECURITY="${PLAT_DIR}/java/conf/security/java.security"
awk '/^security\.provider\.[0-9]+=(XMLDSig|SunPCSC|JdkSASL|SunPKCS11)$/ { next }
     /^security\.provider\.[0-9]+=/ { sub(/[0-9]+/, ++n) } { print }' "${JAVA_SECURITY}" > "${JAVA_SECURITY}.new"
mv "${JAVA_SECURITY}.new" "${JAVA_SECURITY}"
"${PLAT_DIR}/java/bin/java" -Xshare:dump >/dev/null 2>&1 || say "WARN: base CDS dump 失败(只是少一点启动加速)"

# ── 后端:fat jar 解开成 boot-exploded(启动脚本按这个布局走快启路径)
say "后端:解开 astrostudyboot.jar → bundle/boot-exploded"
STAGE_BOOT_JAR="${PLAT_DIR}/bundle/astrostudyboot.jar"
STAGE_BOOT_EXPLODED="${PLAT_DIR}/bundle/boot-exploded"
cp -f "${BOOT_JAR_SOURCE}" "${STAGE_BOOT_JAR}"
# macOS 专用的 netty 原生件在 Linux 上用不到
zip -q -d "${STAGE_BOOT_JAR}" 'BOOT-INF/lib/netty-transport-native-kqueue-*' 'BOOT-INF/lib/netty-resolver-dns-native-macos-*' >/dev/null 2>&1 || true
mkdir -p "${STAGE_BOOT_EXPLODED}"
unzip -q "${STAGE_BOOT_JAR}" -d "${STAGE_BOOT_EXPLODED}"
[ -f "${STAGE_BOOT_EXPLODED}/org/springframework/boot/loader/JarLauncher.class" ] || die "boot-exploded 缺 JarLauncher"
say "后端:平铺类路径 + 预训练 AppCDS(首次启动就用得上)"
python3 "${PACKAGING_DIR}/java_fast_start.py" "${STAGE_BOOT_EXPLODED}" "${PLAT_DIR}/java/bin/java"
sha256sum "${STAGE_BOOT_JAR}" | cut -d' ' -f1 > "${STAGE_BOOT_EXPLODED}/.source-jar.sha256"
rm -f "${STAGE_BOOT_JAR}"

# ── 预编译 pyc(与 macOS 同参数:可复现、unchecked-hash)
find "${STAGE_ROOT}" -type d -name '__pycache__' -prune -exec rm -rf {} + 2>/dev/null || true
PYTHONHASHSEED=0 "${PY}" -m compileall -q -j0 -f --invalidation-mode unchecked-hash -s "${STAGE_ROOT}" -p "horosa-runtime" \
  "${PYLIB}" "${STAGE_ROOT}/Horosa-Web/astropy" "${STAGE_ROOT}/Horosa-Web/flatlib-ctrad2" "${STAGE_ROOT}/Horosa-Web/vendor" >/dev/null 2>&1 || true

# ── glibc 审计:所有 ELF 要求的最高 GLIBC_ 版本 = 本包能跑的最低系统
GLIBC_MAX="$(find "${PLAT_DIR}" -type f \( -name '*.so*' -o -perm -u+x \) -print0 \
  | xargs -0 readelf -V 2>/dev/null | grep -oE 'GLIBC_[0-9]+\.[0-9]+(\.[0-9]+)?' | sed 's/GLIBC_//' | sort -uV | tail -1 || true)"
say "ELF 要求的最高 glibc:${GLIBC_MAX:-无}"
if [ -n "${HOROSA_LINUX_MAX_GLIBC:-}" ] && [ -n "${GLIBC_MAX}" ]; then
  if [ "$(printf '%s\n%s\n' "${GLIBC_MAX}" "${HOROSA_LINUX_MAX_GLIBC}" | sort -V | tail -1)" != "${HOROSA_LINUX_MAX_GLIBC}" ]; then
    die "glibc ${GLIBC_MAX} 超过上限 ${HOROSA_LINUX_MAX_GLIBC}(要在更老的系统上打包)"
  fi
fi

# ── 清单 + 打包
python3 - "${STAGE_ROOT}/runtime-manifest.json" "${VERSION}" "${BUILT_AT}" "${PAYLOAD_APP_NAME}" "${GLIBC_MAX}" "linux-${HOROSA_ARCH_TAG}" <<'PY'
import json, sys
path, version, built_at, app_name, glibc, platform = sys.argv[1:7]
manifest = {"version": version, "built_at": built_at, "appName": app_name,
            "platform": platform, "minGlibc": glibc or None}
open(path, "w", encoding="utf-8").write(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
PY
say "打包 tar.gz …"
# 旁边的 .json(大小、sha256、文件清单的位置)由 build_linux.sh 放进安装包,壳照它核对下载的每一段
python3 "${PACKAGING_DIR}/pack_runtime.py" "${STAGE_ROOT}" "${ARCHIVE_PATH}" "${ARCHIVE_PATH%.tar.gz}.json"
(cd "${DIST_ROOT}" && sha256sum "${ARCHIVE_NAME}" > "${ARCHIVE_NAME}.sha256")
tar -xOzf "${ARCHIVE_PATH}" runtime-payload/runtime-manifest.json >/dev/null || die "包里读不到 runtime-manifest.json"
say "完成:${ARCHIVE_PATH}($(du -h "${ARCHIVE_PATH}" | cut -f1);解开 $(du -sh "${STAGE_ROOT}" | cut -f1))"
