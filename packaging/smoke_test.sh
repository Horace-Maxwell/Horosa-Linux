#!/usr/bin/env bash
# 星阙 Linux 冒烟测试:在一个干净的发行版(CI 里是容器)里装上安装包、真启动一次,等到第一张盘画出来。
#
#   bash packaging/smoke_test.sh <deb|rpm|appimage> <桌面包路径> <运行时包 tar.gz 路径>
#
# 以 root 运行(要装包);应用本身用临时建的普通用户 horosa-smoke 跑,显示器是 Xvfb。
# 判据(都得成立,否则退出 1 并把日志打出来):
#   ① 启动账本里出现 web.first_chart_paint —— 桌面壳、网页视图、Java 与 Python 两个后端、前端全都真跑通了;
#   ② 发 SIGTERM 后,这个用户名下不再有任何进程 —— 退出时后端跟着回收。
# 运行时包不走首启下载(测的是这次构建的产物,它还没发布):预先解到应用数据目录,与首启下载完的布局相同。
#
# 这个脚本给 CI 用(.github/workflows/build-linux.yml 的 smoke 任务,发行版矩阵见那里);
# 也可以在本机容器里手跑:docker run --rm -v "$PWD":/w -w /w fedora:latest bash packaging/smoke_test.sh rpm dist/…rpm dist/…tar.gz
set -euo pipefail

KIND="${1:-}"; PKG="${2:-}"; RUNTIME="${3:-}"
[ -n "${KIND}" ] && [ -f "${PKG}" ] && [ -f "${RUNTIME}" ] || { echo "用法: smoke_test.sh <deb|rpm|appimage> <桌面包> <运行时包>" >&2; exit 2; }
[ "$(id -u)" = "0" ] || { echo "要以 root 运行(装包)" >&2; exit 2; }
PKG="$(readlink -f "${PKG}")"; RUNTIME="$(readlink -f "${RUNTIME}")"
TIMEOUT="${HOROSA_SMOKE_TIMEOUT:-300}"
say(){ echo "[smoke] $*"; }

. /etc/os-release 2>/dev/null || true
say "发行版:${PRETTY_NAME:-未知} · $(uname -m) · glibc $(ldd --version 2>/dev/null | head -1 | grep -oE '[0-9]+\.[0-9]+$' || echo '?')"

# ── 装依赖与安装包(各家包名不同;AppImage 不带依赖声明,WebKitGTK 4.1 / GTK 3 要自己装)
if command -v apt-get >/dev/null 2>&1; then
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq
  apt-get install -y -qq --no-install-recommends xvfb dbus dbus-x11 procps ca-certificates fonts-noto-cjk libgl1-mesa-dri libegl1 file >/dev/null
  case "${KIND}" in
    deb) apt-get install -y -qq "${PKG}" >/dev/null ;;
    appimage) apt-get install -y -qq libwebkit2gtk-4.1-0 libgtk-3-0 >/dev/null ;;
    *) echo "apt 系发行版测 deb 或 appimage" >&2; exit 2 ;;
  esac
elif command -v dnf >/dev/null 2>&1; then
  dnf install -y -q xorg-x11-server-Xvfb dbus-daemon procps-ng google-noto-sans-cjk-vf-fonts mesa-dri-drivers mesa-libEGL file util-linux shadow-utils >/dev/null \
    || dnf install -y -q xorg-x11-server-Xvfb dbus-daemon procps-ng google-noto-sans-cjk-fonts mesa-dri-drivers mesa-libEGL file util-linux shadow-utils >/dev/null
  case "${KIND}" in
    rpm) dnf install -y -q "${PKG}" >/dev/null ;;
    appimage) dnf install -y -q webkit2gtk4.1 gtk3 >/dev/null ;;
    *) echo "dnf 系发行版测 rpm 或 appimage" >&2; exit 2 ;;
  esac
elif command -v zypper >/dev/null 2>&1; then
  zypper --non-interactive --quiet install xorg-x11-server-Xvfb dbus-1-daemon procps google-noto-sans-sc-fonts Mesa-dri Mesa-libEGL1 file util-linux shadow >/dev/null
  case "${KIND}" in
    rpm) zypper --non-interactive --quiet --no-gpg-checks install --allow-unsigned-rpm "${PKG}" >/dev/null ;;
    appimage) zypper --non-interactive --quiet install libwebkit2gtk-4_1-0 libgtk-3-0 >/dev/null ;;
    *) echo "zypper 系发行版测 rpm 或 appimage" >&2; exit 2 ;;
  esac
elif command -v pacman >/dev/null 2>&1; then
  pacman -Syu --noconfirm --needed --quiet xorg-server-xvfb dbus procps-ng noto-fonts-cjk mesa file util-linux >/dev/null
  case "${KIND}" in
    appimage) pacman -S --noconfirm --needed --quiet webkit2gtk-4.1 gtk3 >/dev/null ;;
    *) echo "pacman 系发行版测 appimage" >&2; exit 2 ;;
  esac
else
  echo "认不出这个发行版的包管理器" >&2; exit 2
fi

case "${KIND}" in
  appimage) chmod +x "${PKG}"; LAUNCH=("${PKG}" --appimage-extract-and-run) ;;
  *) command -v horosa-desktop-installer >/dev/null 2>&1 || { echo "装完包后 PATH 里没有 horosa-desktop-installer" >&2; exit 1; }
     LAUNCH=(horosa-desktop-installer)
     # 桌面入口与图标装到位(deb / rpm 都该带)
     ls /usr/share/applications/ | grep -qi horosa || { echo "没有装上 .desktop 入口" >&2; exit 1; } ;;
esac

# ── 普通用户 + 运行时
SMOKE_USER="horosa-smoke"
id "${SMOKE_USER}" >/dev/null 2>&1 || useradd -m -s /bin/bash "${SMOKE_USER}"
SMOKE_HOME="$(getent passwd "${SMOKE_USER}" | cut -d: -f6)"
APPDATA="${SMOKE_HOME}/.local/share/com.horacedong.horosa"
mkdir -p "${APPDATA}/runtime"
say "解开运行时包 …"
tar -xzf "${RUNTIME}" -C "${APPDATA}/runtime"
mv "${APPDATA}/runtime/runtime-payload" "${APPDATA}/runtime/current"
chown -R "${SMOKE_USER}:" "${SMOKE_HOME}"
chmod a+rx "$(dirname "${PKG}")" 2>/dev/null || true; chmod a+rx "${PKG}" 2>/dev/null || true

# ── 启动(Xvfb + 独立会话总线;容器里没有 bubblewrap 可用的命名空间,关掉 WebKit 的沙箱;软件渲染)
RUNLOG="${SMOKE_HOME}/horosa-smoke.log"
cat > "${SMOKE_HOME}/run.sh" <<EOF
#!/usr/bin/env bash
export HOME="${SMOKE_HOME}" LANG=C.UTF-8 DISPLAY=:99
export WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS=1 WEBKIT_DISABLE_COMPOSITING_MODE=1 LIBGL_ALWAYS_SOFTWARE=1 GDK_BACKEND=x11
export XDG_RUNTIME_DIR="\$(mktemp -d)"
unset XDG_DATA_HOME XDG_CONFIG_HOME XDG_CACHE_HOME WAYLAND_DISPLAY
cd "${SMOKE_HOME}"
Xvfb :99 -screen 0 1440x900x24 -nolisten tcp >/dev/null 2>&1 &
sleep 2
exec dbus-run-session -- $(printf '%q ' "${LAUNCH[@]}")
EOF
chmod +x "${SMOKE_HOME}/run.sh"; chown "${SMOKE_USER}:" "${SMOKE_HOME}/run.sh"
say "启动:${LAUNCH[*]}"
runuser -u "${SMOKE_USER}" -- "${SMOKE_HOME}/run.sh" > "${RUNLOG}" 2>&1 &

dump(){
  say "──── 应用输出(末 60 行)"; tail -60 "${RUNLOG}" 2>/dev/null || true
  for f in "${APPDATA}"/logs/r*/horosa-startup-ledger.jsonl; do
    [ -f "${f}" ] || continue
    say "──── 启动账本 ${f}"; cut -c1-220 "${f}" | tail -60
  done
  say "──── 进程"; ps -u "${SMOKE_USER}" -o pid,etime,comm,args 2>/dev/null | cut -c1-200 || true
}

ok=0
for _ in $(seq 1 "${TIMEOUT}"); do
  if grep -qs '"web.first_chart_paint"' "${APPDATA}"/logs/r*/horosa-startup-ledger.jsonl 2>/dev/null; then ok=1; break; fi
  if ! pgrep -u "${SMOKE_USER}" -f "horosa-desktop-installer|AppRun|Horosa-Desktop" >/dev/null 2>&1; then
    sleep 3
    pgrep -u "${SMOKE_USER}" -f "horosa-desktop-installer|AppRun|Horosa-Desktop" >/dev/null 2>&1 || { say "应用进程没了"; break; }
  fi
  sleep 1
done
if [ "${ok}" != "1" ]; then
  say "失败:${TIMEOUT} 秒内没有画出第一张盘"
  dump
  pkill -KILL -u "${SMOKE_USER}" 2>/dev/null || true
  exit 1
fi
PAINT_MS="$(grep -hs '"web.first_chart_paint"' "${APPDATA}"/logs/r*/horosa-startup-ledger.jsonl | head -1 | grep -oE '"t_ms": ?[0-9.]+' | grep -oE '[0-9.]+$' || true)"
say "第一张盘已画出(启动后 ${PAINT_MS:-?} ms);后端进程:$(pgrep -u "${SMOKE_USER}" -c java 2>/dev/null || echo 0) 个 java、$(pgrep -u "${SMOKE_USER}" -c python3 2>/dev/null || echo 0) 个 python3"
pgrep -u "${SMOKE_USER}" java >/dev/null 2>&1 || { say "失败:没有 Java 后端进程"; dump; exit 1; }
pgrep -u "${SMOKE_USER}" python3 >/dev/null 2>&1 || { say "失败:没有 Python 后端进程"; dump; exit 1; }

# ── 退出:SIGTERM 给桌面壳,后端应当跟着走
MAIN_PID="$(pgrep -u "${SMOKE_USER}" -f "horosa-desktop-installer" | head -1)"
kill -TERM "${MAIN_PID}"
gone=0
for _ in $(seq 1 30); do
  if ! pgrep -u "${SMOKE_USER}" -f "java|python3|horosa-desktop-installer" >/dev/null 2>&1; then gone=1; break; fi
  sleep 1
done
pkill -KILL -u "${SMOKE_USER}" Xvfb 2>/dev/null || true
if [ "${gone}" != "1" ]; then
  say "失败:SIGTERM 后 30 秒还有残留进程"
  dump
  pkill -KILL -u "${SMOKE_USER}" 2>/dev/null || true
  exit 1
fi
say "退出干净:后端全部回收"
say "通过:${PRETTY_NAME:-未知} · ${KIND}"
