#!/usr/bin/env bash
# 星阙 Linux 冒烟测试:在一个干净的发行版(CI 里是容器)里装上安装包、真启动一次,等到第一张盘画出来。
#
#   bash packaging/smoke_test.sh <deb|rpm|appimage> <桌面包路径> <运行时包 tar.gz 路径>
#
# 以 root 运行(要装包);应用本身用临时建的普通用户 horosa-smoke 跑,显示器是 Xvfb。
# 判据(都得成立,否则退出 1 并把日志打出来):
#   ① 启动账本里出现 web.first_chart_paint —— 桌面壳、网页视图、Java 与 Python 两个后端、前端全都真跑通了;
#   ② 发 SIGTERM 后,这个用户名下不再有任何进程 —— 退出时后端跟着回收。
#   ③ 首启语言:全新账户第一次启动,壳按系统界面语言定档(HOROSA_SMOKE_LANG,缺省 C.UTF-8 → 英文;zh_CN.UTF-8 → 简体;
#      zh_TW.UTF-8 / zh_HK.UTF-8 → 繁体),记在配置目录的 shell_script 里;deb / rpm 还要带上本地化的桌面入口与 AppStream 元数据。
# HOROSA_SMOKE_VIA_INSTALLER=1:不直接调包管理器,改用仓库根的 install.sh 装(--from 指向这次构建的产物),测完再用它卸载。
# HOROSA_SMOKE_PICK_LANG(zh-CN / zh-TW / en,要配 VIA_INSTALLER=1):安装时选的语言(install.sh --lang,等同于在它开头的
#   提问里选了这一项),故意与系统语言不同:首启要按选的来,不按系统语言;deb / rpm 以「sudo sh install.sh」的身份装
#   (root + SUDO_USER),交接文件要落在那个普通用户的配置目录里并归他所有。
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
# HOROSA_SMOKE_GDB=1:在 gdb 里跑桌面壳,进程被信号打死时打出各线程的调用栈(排查「某个发行版上启动即崩」用;此时不做退出回收那一步)
USE_GDB="${HOROSA_SMOKE_GDB:-0}"
# 排查用的两个对照(平时不开):
#   HOROSA_SMOKE_COMPOSITING=1  不关 WebKit 的硬件合成(缺省关掉,走纯软件绘制)
#   HOROSA_SMOKE_CONTROL=1      不跑星阙,改跑一个几行的 WebKitGTK 小窗口(同一个 Xvfb、同样的环境变量)——它也活不了就是环境的问题
#   HOROSA_SMOKE_STRACE=1        在 strace 下跑(信号、关闭描述符、连接、退出),桌面壳死掉后打出相关的几段
USE_STRACE="${HOROSA_SMOKE_STRACE:-0}"
USE_COMPOSITING="${HOROSA_SMOKE_COMPOSITING:-0}"
USE_CONTROL="${HOROSA_SMOKE_CONTROL:-0}"
SMOKE_LANG="${HOROSA_SMOKE_LANG:-C.UTF-8}"
VIA_INSTALLER="${HOROSA_SMOKE_VIA_INSTALLER:-0}"
PICK_LANG="${HOROSA_SMOKE_PICK_LANG:-}"
INSTALL_SH="$(cd "$(dirname "$0")/.." && pwd)/install.sh"
SMOKE_USER="horosa-smoke"
if [ -n "${PICK_LANG}" ] && [ "${VIA_INSTALLER}" != "1" ]; then echo "HOROSA_SMOKE_PICK_LANG 要配 HOROSA_SMOKE_VIA_INSTALLER=1" >&2; exit 2; fi
case "${PICK_LANG:-${SMOKE_LANG}}" in
  zh_TW*|zh_HK*|zh_MO*|zh-TW*|zh-HK*|zh-MO*) WANT_SCRIPT=hant ;;
  zh*) WANT_SCRIPT=hans ;;
  *) WANT_SCRIPT=en ;;
esac
LANG_ARGS=(); [ -z "${PICK_LANG}" ] || LANG_ARGS=(--lang "${PICK_LANG}")
say(){ echo "[smoke] $*"; }
# 装桌面包:缺省直接调包管理器;VIA_INSTALLER=1 时走 install.sh(它自己认发行版、校验 sha256、调同一个包管理器)
install_pkg(){  # $@ = 直接安装时的命令
  if [ "${VIA_INSTALLER}" = "1" ]; then
    # 不指定 --format:顺带验它自己认得出这个发行版该用哪种包(随后查 horosa-desktop-installer 在不在 PATH 里)
    if [ -n "${PICK_LANG}" ]; then
      say "用 install.sh 安装(${KIND},系统语言 ${SMOKE_LANG},安装时选 ${PICK_LANG};以 sudo 的身份:root + SUDO_USER)"
      id "${SMOKE_USER}" >/dev/null 2>&1 || useradd -m -s /bin/bash "${SMOKE_USER}"
      LANG="${SMOKE_LANG}" LANGUAGE= LC_ALL= SUDO_USER="${SMOKE_USER}" sh "${INSTALL_SH}" --from "$(dirname "${PKG}")" "${LANG_ARGS[@]}"
      local handoff; handoff="$(getent passwd "${SMOKE_USER}" | cut -d: -f6)/.config/com.horacedong.horosa/language_handoff"
      [ "$(cat "${handoff}" 2>/dev/null)" = "${WANT_SCRIPT}" ] || { echo "install.sh 没有把选的语言(${WANT_SCRIPT})写进 ${handoff}" >&2; exit 1; }
      [ "$(stat -c %U "${handoff}")" = "${SMOKE_USER}" ] && [ "$(stat -c %U "$(dirname "${handoff}")")" = "${SMOKE_USER}" ] \
        || { echo "语言交接文件或它的目录不归 ${SMOKE_USER} 所有" >&2; ls -la "$(dirname "${handoff}")" >&2; exit 1; }
    else
      say "用 install.sh 安装(${KIND},提示语言跟随 ${SMOKE_LANG})"
      LANG="${SMOKE_LANG}" LANGUAGE= LC_ALL= sh "${INSTALL_SH}" --from "$(dirname "${PKG}")"
    fi
  else
    "$@" >/dev/null
  fi
}

. /etc/os-release 2>/dev/null || true
say "发行版:${PRETTY_NAME:-未知} · $(uname -m) · glibc $(ldd --version 2>/dev/null | head -1 | grep -oE '[0-9]+\.[0-9]+$' || echo '?')"

# ── 装依赖与安装包(各家包名不同;AppImage 不带依赖声明,WebKitGTK 4.1 / GTK 3 要自己装)
if command -v apt-get >/dev/null 2>&1; then
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq
  apt-get install -y -qq --no-install-recommends xvfb dbus dbus-x11 procps ca-certificates fonts-noto-cjk libgl1-mesa-dri libegl1 file >/dev/null
  case "${KIND}" in
    deb) install_pkg apt-get install -y -qq "${PKG}" ;;
    appimage) apt-get install -y -qq libwebkit2gtk-4.1-0 libgtk-3-0 >/dev/null ;;
    *) echo "apt 系发行版测 deb 或 appimage" >&2; exit 2 ;;
  esac
elif command -v dnf >/dev/null 2>&1; then
  dnf install -y -q xorg-x11-server-Xvfb dbus-daemon procps-ng google-noto-sans-cjk-vf-fonts mesa-dri-drivers mesa-libEGL file util-linux shadow-utils >/dev/null \
    || dnf install -y -q xorg-x11-server-Xvfb dbus-daemon procps-ng google-noto-sans-cjk-fonts mesa-dri-drivers mesa-libEGL file util-linux shadow-utils >/dev/null
  case "${KIND}" in
    rpm) install_pkg dnf install -y -q "${PKG}" ;;
    appimage) dnf install -y -q webkit2gtk4.1 gtk3 >/dev/null ;;
    *) echo "dnf 系发行版测 rpm 或 appimage" >&2; exit 2 ;;
  esac
elif command -v zypper >/dev/null 2>&1; then
  zypper --non-interactive --quiet install xorg-x11-server-Xvfb dbus-1-daemon procps google-noto-sans-sc-fonts Mesa-dri Mesa-libEGL1 file util-linux shadow >/dev/null
  case "${KIND}" in
    rpm) install_pkg zypper --non-interactive --quiet --no-gpg-checks install --allow-unsigned-rpm "${PKG}" ;;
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

if [ "${USE_STRACE}" = "1" ] && command -v apt-get >/dev/null 2>&1; then apt-get install -y -qq strace >/dev/null; fi
if [ "${USE_GDB}" = "1" ]; then
  if command -v apt-get >/dev/null 2>&1; then apt-get install -y -qq gdb >/dev/null
  elif command -v dnf >/dev/null 2>&1; then dnf install -y -q gdb >/dev/null
  elif command -v zypper >/dev/null 2>&1; then zypper --non-interactive --quiet install gdb >/dev/null
  elif command -v pacman >/dev/null 2>&1; then pacman -S --noconfirm --needed --quiet gdb >/dev/null
  fi
fi

case "${KIND}" in
  appimage) chmod +x "${PKG}"; LAUNCH=("${PKG}" --appimage-extract-and-run) ;;
  *) command -v horosa-desktop-installer >/dev/null 2>&1 || { echo "装完包后 PATH 里没有 horosa-desktop-installer" >&2; exit 1; }
     LAUNCH=(horosa-desktop-installer)
     # 桌面入口与图标装到位(deb / rpm 都该带);入口带中文各地区的名称,软件中心读的 AppStream 元数据也在
     ls /usr/share/applications/ | grep -qi horosa || { echo "没有装上 .desktop 入口" >&2; exit 1; }
     for loc in zh_CN zh_TW zh_HK; do
       grep -q "^Name\[${loc}\]=" /usr/share/applications/horosa.desktop || { echo "桌面入口缺 Name[${loc}]" >&2; exit 1; }
     done
     grep -q '^Name=Horosa$' /usr/share/applications/horosa.desktop || { echo "桌面入口的英文名不对" >&2; exit 1; }
     [ -s /usr/share/metainfo/com.horacedong.horosa.metainfo.xml ] || { echo "没有装上 AppStream 元数据" >&2; exit 1; }
     say "桌面入口(中英名称)与 AppStream 元数据已装到位" ;;
esac

# Xvfb 以普通用户起,自己建不了 /tmp/.X11-unix(要 root):先建好,不然它只能听抽象套接字
mkdir -p /tmp/.X11-unix && chmod 1777 /tmp/.X11-unix

# ── 普通用户 + 运行时
id "${SMOKE_USER}" >/dev/null 2>&1 || useradd -m -s /bin/bash "${SMOKE_USER}"
SMOKE_HOME="$(getent passwd "${SMOKE_USER}" | cut -d: -f6)"
APPDATA="${SMOKE_HOME}/.local/share/com.horacedong.horosa"
mkdir -p "${APPDATA}/runtime"
say "解开运行时包 …"
tar -xzf "${RUNTIME}" -C "${APPDATA}/runtime"
mv "${APPDATA}/runtime/runtime-payload" "${APPDATA}/runtime/current"
chown -R "${SMOKE_USER}:" "${SMOKE_HOME}"
chmod a+rx "$(dirname "${PKG}")" 2>/dev/null || true; chmod a+rx "${PKG}" 2>/dev/null || true
chmod a+r "$(dirname "${PKG}")"/* 2>/dev/null || true

# AppImage 走 install.sh:以普通用户身份装到他自己的家目录(~/.local/lib/horosa + 菜单项),从装好的位置启动
if [ "${KIND}" = "appimage" ] && [ "${VIA_INSTALLER}" = "1" ]; then
  say "用 install.sh 安装(AppImage,普通用户,系统语言 ${SMOKE_LANG}${PICK_LANG:+,安装时选 ${PICK_LANG}})"
  cp "${INSTALL_SH}" "${SMOKE_HOME}/install.sh"; chown "${SMOKE_USER}:" "${SMOKE_HOME}/install.sh"
  runuser -u "${SMOKE_USER}" -- env HOME="${SMOKE_HOME}" LANG="${SMOKE_LANG}" sh "${SMOKE_HOME}/install.sh" --user --from "$(dirname "${PKG}")" "${LANG_ARGS[@]}"
  if [ -n "${PICK_LANG}" ]; then
    [ "$(cat "${SMOKE_HOME}/.config/com.horacedong.horosa/language_handoff" 2>/dev/null)" = "${WANT_SCRIPT}" ] \
      || { echo "install.sh --user 没有把选的语言(${WANT_SCRIPT})写进 language_handoff" >&2; exit 1; }
  fi
  [ -x "${SMOKE_HOME}/.local/bin/horosa" ] || { echo "install.sh 没有装出 ~/.local/bin/horosa" >&2; exit 1; }
  ENTRY="${SMOKE_HOME}/.local/share/applications/horosa.desktop"
  grep -q '^Name\[zh_CN\]=' "${ENTRY}" && grep -q '^X-Horosa-Installed-By=install.sh' "${ENTRY}" || { echo "install.sh 写的菜单项不对" >&2; cat "${ENTRY}" >&2; exit 1; }
  [ -s "${SMOKE_HOME}/.local/lib/horosa/horosa.png" ] || { echo "install.sh 没有取出图标" >&2; exit 1; }
  LAUNCH=("${SMOKE_HOME}/.local/bin/horosa" --appimage-extract-and-run)
fi

# ── 启动(Xvfb + 独立会话总线;容器里没有 bubblewrap 可用的命名空间,关掉 WebKit 的沙箱;软件渲染)
RUNLOG="${SMOKE_HOME}/horosa-smoke.log"
cat > "${SMOKE_HOME}/run.sh" <<EOF
#!/usr/bin/env bash
export HOME="${SMOKE_HOME}" LANG="${SMOKE_LANG}" DISPLAY=:99
unset LANGUAGE LC_ALL LC_MESSAGES HOROSA_LANG
export WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS=1 LIBGL_ALWAYS_SOFTWARE=1 GDK_BACKEND=x11
[ "${USE_COMPOSITING}" = "1" ] || export WEBKIT_DISABLE_COMPOSITING_MODE=1
export XDG_RUNTIME_DIR="\$(mktemp -d)"
unset XDG_DATA_HOME XDG_CONFIG_HOME XDG_CACHE_HOME WAYLAND_DISPLAY
cd "${SMOKE_HOME}"
# -noreset:缺省情况下最后一个客户端断开时 Xvfb 会整个复位并掐断连接 —— 启动过程中无障碍总线、桌面门户这些帮手程序连上又退出,
# 赶上复位的那一刻桌面壳的连接就断了(GDK 遇 X 连接断开直接 exit(1);Ubuntu 22.04 上每次必现,gdb 查到的就是这条栈)。
Xvfb :99 -screen 0 1440x900x24 -nolisten tcp -noreset -audit 4 > "${SMOKE_HOME}/xvfb.log" 2>&1 &
for _ in 1 2 3 4 5 6 7 8 9 10; do [ -e /tmp/.X11-unix/X99 ] && break; sleep 0.5; done
if [ "${USE_CONTROL}" = "1" ]; then
  dbus-run-session -- python3 "${SMOKE_HOME}/control.py"
elif [ "${USE_STRACE}" = "1" ]; then
  # -b execve:子进程一 exec 就不再跟(Java / Python / WebKit 帮手各自的系统调用不要),只留桌面壳自己的各线程
  dbus-run-session -- strace -f -b execve -tt -s 64 -e trace=close,shutdown,connect,socket,exit_group,kill,tgkill,recvmsg,recvfrom,read,writev,sendmsg,dup,dup2,dup3,fcntl -e signal=!SIGCHLD -o "${SMOKE_HOME}/strace.log" $(printf '%q ' "${LAUNCH[@]}")
elif [ "${USE_GDB}" = "1" ]; then
  dbus-run-session -- gdb -q -batch -ex "set pagination off" -ex "set confirm off" \\
    -ex "handle SIGPIPE SIGUSR1 SIGUSR2 SIG32 SIG33 SIG34 SIGCHLD nostop noprint pass" \\
    -ex "catch syscall exit_group" -ex run -ex "echo \\n[gdb] ---- backtrace ----\\n" -ex "bt 60" -ex "echo \\n[gdb] ---- all threads ----\\n" -ex "thread apply all bt 14" \\
    --args $(printf '%q ' "${LAUNCH[@]}")
else
  dbus-run-session -- $(printf '%q ' "${LAUNCH[@]}")
fi
echo "[run] 桌面壳退出,状态码 \$?(128+N = 被信号 N 打死:139 段错误、134 abort、143 SIGTERM)"
EOF
if [ "${USE_CONTROL}" = "1" ]; then
  apt-get install -y -qq python3-gi gir1.2-webkit2-4.1 gir1.2-gtk-3.0 >/dev/null
  cat > "${SMOKE_HOME}/control.py" <<'PY'
import gi, sys, time
gi.require_version("Gtk", "3.0"); gi.require_version("WebKit2", "4.1")
from gi.repository import Gtk, WebKit2, GLib
win = Gtk.Window(title="control"); win.set_default_size(1280, 800)
view = WebKit2.WebView(); win.add(view)
t0 = time.time()
def say(msg): print(f"[control] {time.time() - t0:5.1f}s {msg}", flush=True)
view.connect("load-changed", lambda v, e: say(f"load-changed {e.value_nick}"))
view.connect("web-process-terminated", lambda v, r: say(f"web-process-terminated {r.value_nick}"))
html = "<h1 id=t>control</h1><canvas id=c width=600 height=300></canvas><script>let n=0;const x=c.getContext('2d');(function f(){x.fillStyle='hsl('+(n++%360)+',70%,50%)';x.fillRect(0,0,600,300);document.title='frame '+n;requestAnimationFrame(f)})()</script>"
view.load_html(html, "http://127.0.0.1/")
view.connect("notify::title", lambda v, p: (v.get_title() or "").endswith(("frame 1", "frame 60", "frame 600")) and say(f"title {v.get_title()}"))
win.show_all()
GLib.timeout_add_seconds(25, lambda: (say("alive after 25 s: OK"), Gtk.main_quit()))
Gtk.main()
PY
  chown "${SMOKE_USER}:" "${SMOKE_HOME}/control.py"
fi
chmod +x "${SMOKE_HOME}/run.sh"; chown "${SMOKE_USER}:" "${SMOKE_HOME}/run.sh"
say "启动:${LAUNCH[*]}"
runuser -u "${SMOKE_USER}" -- "${SMOKE_HOME}/run.sh" > "${RUNLOG}" 2>&1 &

dump(){
  say "──── 应用输出(末 400 行)"; tail -400 "${RUNLOG}" 2>/dev/null | cut -c1-400 || true
  if [ -f "${SMOKE_HOME}/strace.log" ]; then
    set +e +o pipefail
    T="${SMOKE_HOME}/strace.log"
    cp -f "${T}" "$(dirname "${PKG}")/strace.log" 2>/dev/null
    MP="$(grep -m1 -oE '^[0-9]+' "${T}")"
    say "──── strace($(wc -l < "${T}") 行):主进程 ${MP};连 X 的 connect"; grep -E 'connect\(.*X11-unix' "${T}" | sed -n '1,12p' | cut -c1-220
    say "──── strace:收到的信号"; grep -E -- '--- SIG' "${T}" | sed -n '1,20p' | cut -c1-240
    say "──── strace:shutdown"; grep -E 'shutdown\(' "${T}" | sed -n '1,20p' | cut -c1-200
    for fd in $(grep -E 'connect\(.*X11-unix' "${T}" | grep -oE 'connect\([0-9]+' | grep -oE '[0-9]+$' | sort -u); do
      say "──── strace:描述符 ${fd} 上的 close / dup / fcntl"; grep -E " (close|dup|dup2|dup3|fcntl)\(${fd}[,)]" "${T}" | sed -n '1,14p' | cut -c1-200
      say "──── strace:描述符 ${fd} 上最后 12 次读写"; grep -E " (recvmsg|recvfrom|read|writev|sendmsg)\(${fd}," "${T}" | tail -12 | cut -c1-230
    done
    say "──── strace:exit_group 前 60 行"; EX="$(grep -n 'exit_group(1)' "${T}" | sed -n '1p' | cut -d: -f1)"
    [ -n "${EX}" ] && sed -n "$((EX > 60 ? EX - 60 : 1)),$((EX + 2))p" "${T}" | cut -c1-230
    set -e -o pipefail
  fi
  say "──── Xvfb 输出"; tail -20 "${SMOKE_HOME}/xvfb.log" 2>/dev/null | cut -c1-300 || true
  for f in "${APPDATA}"/logs/r*/horosa-startup-ledger.jsonl; do
    [ -f "${f}" ] || continue
    say "──── 启动账本 ${f}"; cut -c1-220 "${f}" | tail -60
  done
  say "──── 进程"; ps -u "${SMOKE_USER}" -o pid,etime,comm,args 2>/dev/null | cut -c1-200 || true
}

# 这个用户名下还活着(不是僵尸)的进程里,进程名匹配给定正则的 pid。容器里没有 init 收尸,退出了的进程会一直以 <defunct> 留在表里,不能算。
# 直接读 /proc(不靠 ps / awk 的输出格式,各发行版不一样)。
alive_scan(){  # $1 = comm|cmd, $2 = 正则(bash ERE)
  local d st text
  for d in /proc/[0-9]*; do
    [ "$(stat -c %U "${d}" 2>/dev/null)" = "${SMOKE_USER}" ] || continue
    st="$(sed -n 's/^State:[[:space:]]*\([A-Za-z]\).*/\1/p' "${d}/status" 2>/dev/null)"
    [ -n "${st}" ] && [ "${st}" != "Z" ] && [ "${st}" != "X" ] || continue
    if [ "$1" = "comm" ]; then text="$(cat "${d}/comm" 2>/dev/null)"; else text="$(tr '\0' ' ' < "${d}/cmdline" 2>/dev/null)"; fi
    [[ "${text}" =~ $2 ]] && echo "${d#/proc/}"
  done
  return 0
}
alive(){ alive_scan comm "$1"; }
alive_cmd(){ alive_scan cmd "$1"; }

# 桌面壳本体的 pid:进程名(comm,内核截到 15 个字符)正好是 horosa-desktop-;包着它的 dbus-run-session / AppRun / gdb 不算
main_pid(){ alive '^horosa-desktop-' | head -1 | grep .; }

if [ "${USE_CONTROL}" = "1" ]; then
  sleep 40
  say "──── 对照窗口的输出"; cut -c1-300 "${RUNLOG}" | grep -v "dbus-daemon" || true
  say "──── Xvfb 输出"; tail -30 "${SMOKE_HOME}/xvfb.log" | cut -c1-300 || true
  pkill -KILL -u "${SMOKE_USER}" 2>/dev/null || true
  grep -q "alive after 25 s: OK" "${RUNLOG}" && { say "对照窗口正常"; exit 0; }
  say "对照窗口也没活下来:是这个环境(WebKitGTK + Xvfb)的问题,不是星阙的"; exit 1
fi

ok=0
seen=0
for i in $(seq 1 "${TIMEOUT}"); do
  if grep -qs '"web.first_chart_paint"' "${APPDATA}"/logs/r*/horosa-startup-ledger.jsonl 2>/dev/null; then ok=1; break; fi
  # 桌面壳起来过之后又没了 = 它死了;一直没起来过的,给 30 秒(run.sh 要先等 Xvfb)
  if main_pid >/dev/null; then
    seen=1
  elif [ "${seen}" = "1" ] || [ "${i}" -gt 30 ]; then
    sleep 2
    main_pid >/dev/null || { say "桌面壳进程没了(起来过:${seen})"; break; }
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
say "第一张盘已画出(启动后 ${PAINT_MS:-?} ms);后端进程:$(alive '^java$' | wc -l) 个 java、$(alive '^python3' | wc -l) 个 python3"
[ -n "$(alive '^java$')" ] || { say "失败:没有 Java 后端进程"; dump; exit 1; }
[ -n "$(alive '^python3')" ] || { say "失败:没有 Python 后端进程"; dump; exit 1; }

# ── 首启语言:全新账户,壳按系统界面语言定的档;安装时选了语言的,按选的来。
#    主界面开机会把它自己的档报回给壳,所以到这一步 shell_script 还对,说明主界面也接过去了;交接文件此时应已取走。
GOT_SCRIPT="$(cat "${SMOKE_HOME}/.config/com.horacedong.horosa/shell_script" 2>/dev/null || true)"
if [ "${GOT_SCRIPT}" != "${WANT_SCRIPT}" ]; then
  say "失败:系统语言 ${SMOKE_LANG}${PICK_LANG:+、安装时选 ${PICK_LANG}} 下首启应定为 ${WANT_SCRIPT},实际是「${GOT_SCRIPT}」"; dump; pkill -KILL -u "${SMOKE_USER}" 2>/dev/null || true; exit 1
fi
if [ -e "${SMOKE_HOME}/.config/com.horacedong.horosa/language_handoff" ]; then
  say "失败:进了主界面,语言交接文件还在(内容「$(cat "${SMOKE_HOME}/.config/com.horacedong.horosa/language_handoff")」)"; dump; pkill -KILL -u "${SMOKE_USER}" 2>/dev/null || true; exit 1
fi
say "首启语言:系统 ${SMOKE_LANG}${PICK_LANG:+,安装时选 ${PICK_LANG}} → ${GOT_SCRIPT}"

if [ "${USE_GDB}" = "1" ]; then
  say "gdb 模式:启动通过,不做退出回收检查"
  pkill -KILL -u "${SMOKE_USER}" 2>/dev/null || true
  exit 0
fi

# ── 首启的 AppCDS 自训练:启动脚本在后端就绪后另起一个 JVM(带 -XX:ArchiveClassesAtExit)训练类归档,训练完自己退出。
#    它本来就不随桌面壳退出(下次启动要用它的产物),等它跑完再测退出,免得把它当成残留;顺带验这一步在各发行版都能跑完。
#    训练由启动脚本留下的一个后台子 shell 发起(稍等片刻才起 JVM):等到这个子 shell 和训练 JVM 都不在了为止。
training(){ [ -n "$(alive_cmd 'start_horosa_local[.]sh|ArchiveClassesAtExit')" ]; }
for _ in $(seq 1 300); do
  training || break
  sleep 1
done
if training; then
  say "失败:AppCDS 自训练 300 秒还没结束"; dump; pkill -KILL -u "${SMOKE_USER}" 2>/dev/null || true; exit 1
fi
if ls "${APPDATA}"/runtime/current/runtime/linux/bundle/boot-exploded/.app-cds.jsa >/dev/null 2>&1; then
  say "AppCDS 类归档已生成(下次启动更快)"
else
  say "注意:没有生成 AppCDS 类归档(不影响功能,只是下次启动少一点加速)"
fi

# ── 退出:SIGTERM 给桌面壳本体(注销 / 关机 / kill 就是这样),后端应当跟着走
MAIN_PID="$(main_pid)" || { say "失败:找不到桌面壳进程"; dump; exit 1; }
kill -TERM "${MAIN_PID}"
gone=0
for _ in $(seq 1 30); do
  if [ -z "$(alive '^(java|python3|python3[.][0-9]+|horosa-desktop-)$')" ]; then gone=1; break; fi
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

# ── 走 install.sh 装的,再用它卸载:程序与菜单项要没了,用户数据要还在
if [ "${VIA_INSTALLER}" = "1" ]; then
  if [ "${KIND}" = "appimage" ]; then
    runuser -u "${SMOKE_USER}" -- env HOME="${SMOKE_HOME}" LANG="${SMOKE_LANG}" sh "${SMOKE_HOME}/install.sh" --uninstall
    [ ! -e "${SMOKE_HOME}/.local/lib/horosa/Horosa.AppImage" ] && [ ! -e "${SMOKE_HOME}/.local/bin/horosa" ] \
      && [ ! -e "${SMOKE_HOME}/.local/share/applications/horosa.desktop" ] || { say "失败:install.sh --uninstall 后还有残留"; exit 1; }
  else
    LANG="${SMOKE_LANG}" sh "${INSTALL_SH}" --uninstall
    if command -v horosa-desktop-installer >/dev/null 2>&1 || [ -e /usr/share/applications/horosa.desktop ]; then
      say "失败:install.sh --uninstall 后程序还在"; exit 1
    fi
  fi
  [ -d "${APPDATA}" ] || { say "失败:卸载把用户数据也删了"; exit 1; }
  say "install.sh 卸载干净,用户数据保留"
fi
say "通过:${PRETTY_NAME:-未知} · ${KIND}"
