#!/usr/bin/env bash
# 星阙 Linux 冒烟测试:在一个干净的发行版(CI 里是容器)里装上安装包、真启动一次,等到第一张盘画出来。
#
#   bash packaging/smoke_test.sh <deb|rpm|appimage> <桌面包路径> <运行时包 tar.gz 路径>
#
# 以 root 运行(要装包);应用本身用临时建的普通用户 horosa-smoke 跑,显示器是 Xvfb。
# 判据(都得成立,否则退出 1 并把日志打出来):
#   ① 启动账本里出现 web.first_chart_paint —— 桌面壳、网页视图、Java 与 Python 两个后端、前端全都真跑通了;
#   ② 发 SIGTERM 后,这个用户名下不再有任何进程 —— 退出时后端跟着回收;启动到一半就退出也一样。
#   ③ 首启语言:全新账户第一次启动,壳按系统界面语言定档(HOROSA_SMOKE_LANG,缺省 C.UTF-8 → 英文;zh_CN.UTF-8 → 简体;
#      zh_TW.UTF-8 / zh_HK.UTF-8 → 繁体;ja_JP.UTF-8 → 日文),记在配置目录的 shell_script 里;deb / rpm 还要带上本地化的桌面入口与 AppStream 元数据。
# HOROSA_SMOKE_VIA_INSTALLER=1:不直接调包管理器,改用仓库根的 install.sh 装(--from 指向这次构建的产物),测完再用它卸载。
# HOROSA_SMOKE_PICK_LANG(zh-CN / zh-TW / en / ja,要配 VIA_INSTALLER=1):安装时选的语言(install.sh --lang,等同于在它开头的
#   提问里选了这一项),故意与系统语言不同:首启要按选的来,不按系统语言;deb / rpm 以「sudo sh install.sh」的身份装
#   (root + SUDO_USER),语言选择文件要落在那个普通用户的数据目录里并归他所有(不归他的话壳不认)。
# 运行时包还没发布,下载不到:放进应用数据目录的 downloads/,走「用自己下好的文件」那条路(没有网络也能装)——
# 安装包里带的校验信息要认得它,解开与摆放都由壳自己来。
#
# 这个脚本给 CI 用(.github/workflows/build-linux.yml 的 smoke 任务,发行版矩阵见那里);
# 也可以在本机容器里手跑:docker run --rm -v "$PWD":/w -w /w fedora:latest bash packaging/smoke_test.sh rpm dist/…rpm dist/…tar.gz
set -euo pipefail

KIND="${1:-}"; PKG="${2:-}"; RUNTIME="${3:-}"
[ -n "${KIND}" ] && [ -f "${PKG}" ] && [ -f "${RUNTIME}" ] || { echo "用法: smoke_test.sh <deb|rpm|appimage> <桌面包> <运行时包>" >&2; exit 2; }
[ "$(id -u)" = "0" ] || { echo "要以 root 运行(装包)" >&2; exit 2; }
PKG="$(readlink -f "${PKG}")"; RUNTIME="$(readlink -f "${RUNTIME}")"
TIMEOUT="${HOROSA_SMOKE_TIMEOUT:-300}"
SMOKE_LANG="${HOROSA_SMOKE_LANG:-C.UTF-8}"
VIA_INSTALLER="${HOROSA_SMOKE_VIA_INSTALLER:-0}"
PICK_LANG="${HOROSA_SMOKE_PICK_LANG:-}"
INSTALL_SH="$(cd "$(dirname "$0")/.." && pwd)/install.sh"
SMOKE_USER="horosa-smoke"
if [ -n "${PICK_LANG}" ] && [ "${VIA_INSTALLER}" != "1" ]; then echo "HOROSA_SMOKE_PICK_LANG 要配 HOROSA_SMOKE_VIA_INSTALLER=1" >&2; exit 2; fi
case "${PICK_LANG:-${SMOKE_LANG}}" in
  zh_TW*|zh_HK*|zh_MO*|zh-TW*|zh-HK*|zh-MO*) WANT_SCRIPT=hant ;;
  zh*) WANT_SCRIPT=hans ;;
  ja*) WANT_SCRIPT=ja ;;
  *) WANT_SCRIPT=en ;;
esac
LANG_ARGS=(); [ -z "${PICK_LANG}" ] || LANG_ARGS=(--lang "${PICK_LANG}")
say(){ echo "[smoke] $*"; }
CHOICE_FILE=".local/share/Horosa/installer-ui-language.txt"
check_choice(){  # $1 = 家目录:安装时选的语言写到位了没有
  [ "$(head -1 "$1/${CHOICE_FILE}" 2>/dev/null)" = "${WANT_SCRIPT}" ] || { echo "install.sh 没有把选的语言(${WANT_SCRIPT})写进 $1/${CHOICE_FILE}" >&2; exit 1; }
}
# 装桌面包:缺省直接调包管理器;VIA_INSTALLER=1 时走 install.sh(它自己认发行版、校验 sha256、调同一个包管理器)
install_pkg(){  # $@ = 直接安装时的命令
  if [ "${VIA_INSTALLER}" = "1" ]; then
    # 不指定 --format:顺带验它自己认得出这个发行版该用哪种包(随后查 horosa-desktop-installer 在不在 PATH 里)
    if [ -n "${PICK_LANG}" ]; then
      say "用 install.sh 安装(${KIND},系统语言 ${SMOKE_LANG},安装时选 ${PICK_LANG};以 sudo 的身份:root + SUDO_USER)"
      id "${SMOKE_USER}" >/dev/null 2>&1 || useradd -m -s /bin/bash "${SMOKE_USER}"
      LANG="${SMOKE_LANG}" LANGUAGE= LC_ALL= SUDO_USER="${SMOKE_USER}" sh "${INSTALL_SH}" --from "$(dirname "${PKG}")" "${LANG_ARGS[@]}"
      local home at; home="$(getent passwd "${SMOKE_USER}" | cut -d: -f6)"
      check_choice "${home}"
      for at in "${home}/.local" "${home}/.local/share" "${home}/.local/share/Horosa" "${home}/${CHOICE_FILE}"; do
        [ "$(stat -c %U "${at}")" = "${SMOKE_USER}" ] || { echo "${at} 不归 ${SMOKE_USER} 所有" >&2; exit 1; }
      done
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

case "${KIND}" in
  appimage) chmod +x "${PKG}"; LAUNCH=("${PKG}" --appimage-extract-and-run) ;;
  *) command -v horosa-desktop-installer >/dev/null 2>&1 || { echo "装完包后 PATH 里没有 horosa-desktop-installer" >&2; exit 1; }
     LAUNCH=(horosa-desktop-installer)
     # 桌面入口与图标装到位(deb / rpm 都该带);入口带中文各地区的名称,软件中心读的 AppStream 元数据也在
     ls /usr/share/applications/ | grep -qi horosa || { echo "没有装上 .desktop 入口" >&2; exit 1; }
     for loc in zh_CN zh_TW zh_HK ja; do
       grep -q "^Name\[${loc}\]=" /usr/share/applications/horosa.desktop || { echo "桌面入口缺 Name[${loc}]" >&2; exit 1; }
     done
     grep -q '^Name=Horosa$' /usr/share/applications/horosa.desktop || { echo "桌面入口的英文名不对" >&2; exit 1; }
     [ -s /usr/share/metainfo/com.horacedong.horosa.metainfo.xml ] || { echo "没有装上 AppStream 元数据" >&2; exit 1; }
     for size in 32 48 64 128 256 512; do
       [ -s "/usr/share/icons/hicolor/${size}x${size}/apps/horosa-desktop-installer.png" ] || { echo "没有装上 ${size}×${size} 图标" >&2; exit 1; }
     done
     say "桌面入口(中英日名称)、图标与 AppStream 元数据已装到位"
     if [ "${VIA_INSTALLER}" = "1" ]; then
       # 覆盖发布时版本号不变:再跑一次安装命令,旧程序必须真的被换掉
       BIN="$(readlink -f "$(command -v horosa-desktop-installer)")"; SUM="$(sha256sum < "${BIN}")"
       echo stale >> "${BIN}"
       install_pkg
       [ "$(sha256sum < "${BIN}")" = "${SUM}" ] || { echo "同一版本号再装一次,旧程序没有被换掉" >&2; exit 1; }
       say "同一版本号再装一次:旧程序换成了新的"
     fi ;;
esac

# Xvfb 以普通用户起,自己建不了 /tmp/.X11-unix(要 root):先建好,不然它只能听抽象套接字
mkdir -p /tmp/.X11-unix && chmod 1777 /tmp/.X11-unix

# ── 普通用户 + 运行时
id "${SMOKE_USER}" >/dev/null 2>&1 || useradd -m -s /bin/bash "${SMOKE_USER}"
SMOKE_HOME="$(getent passwd "${SMOKE_USER}" | cut -d: -f6)"
APPDATA="${SMOKE_HOME}/.local/share/com.horacedong.horosa"
mkdir -p "${APPDATA}/downloads"
cp "${RUNTIME}" "${APPDATA}/downloads/"
chown -R "${SMOKE_USER}:" "${SMOKE_HOME}"
chmod a+rx "$(dirname "${PKG}")" 2>/dev/null || true; chmod a+rx "${PKG}" 2>/dev/null || true
chmod a+r "$(dirname "${PKG}")"/* 2>/dev/null || true

# AppImage 走 install.sh:以普通用户身份装到他自己的家目录(~/.local/lib/horosa + 菜单项),从装好的位置启动
if [ "${KIND}" = "appimage" ] && [ "${VIA_INSTALLER}" = "1" ]; then
  say "用 install.sh 安装(AppImage,普通用户,系统语言 ${SMOKE_LANG}${PICK_LANG:+,安装时选 ${PICK_LANG}})"
  cp "${INSTALL_SH}" "${SMOKE_HOME}/install.sh"; chown "${SMOKE_USER}:" "${SMOKE_HOME}/install.sh"
  runuser -u "${SMOKE_USER}" -- env HOME="${SMOKE_HOME}" LANG="${SMOKE_LANG}" sh "${SMOKE_HOME}/install.sh" --user --from "$(dirname "${PKG}")" "${LANG_ARGS[@]}"
  [ -z "${PICK_LANG}" ] || check_choice "${SMOKE_HOME}"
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
export WEBKIT_DISABLE_COMPOSITING_MODE=1
[ "${KIND}" != "appimage" ] || export GTK_IM_MODULE=ibus
export XDG_RUNTIME_DIR="\$(mktemp -d)"
unset XDG_DATA_HOME XDG_CONFIG_HOME XDG_CACHE_HOME WAYLAND_DISPLAY
cd "${SMOKE_HOME}"
# -noreset:缺省情况下最后一个客户端断开时 Xvfb 会整个复位并掐断连接 —— 启动过程中无障碍总线、桌面门户这些帮手程序连上又退出,
# 赶上复位的那一刻桌面壳的连接就断了(GDK 遇 X 连接断开直接 exit(1);Ubuntu 22.04 上每次必现)。
Xvfb :99 -screen 0 1440x900x24 -nolisten tcp -noreset -audit 4 > "${SMOKE_HOME}/xvfb.log" 2>&1 &
for _ in 1 2 3 4 5 6 7 8 9 10; do [ -e /tmp/.X11-unix/X99 ] && break; sleep 0.5; done
dbus-run-session -- $(printf '%q ' "${LAUNCH[@]}")
echo "[run] 桌面壳退出,状态码 \$?(128+N = 被信号 N 打死:139 段错误、134 abort、143 SIGTERM)"
EOF
chmod +x "${SMOKE_HOME}/run.sh"; chown "${SMOKE_USER}:" "${SMOKE_HOME}/run.sh"
say "启动:${LAUNCH[*]}"
runuser -u "${SMOKE_USER}" -- "${SMOKE_HOME}/run.sh" > "${RUNLOG}" 2>&1 &

dump(){
  say "──── 应用输出(末 400 行)"; tail -400 "${RUNLOG}" 2>/dev/null | cut -c1-400 || true
  say "──── Xvfb 输出"; tail -20 "${SMOKE_HOME}/xvfb.log" 2>/dev/null | cut -c1-300 || true
  for f in "${APPDATA}"/logs/r*/horosa-startup-ledger.jsonl; do
    [ -f "${f}" ] || continue
    say "──── 启动账本 ${f}"; cut -c1-220 "${f}" | tail -60
  done
  say "──── 进程"; ps -u "${SMOKE_USER}" -o pid,etime,comm,args 2>/dev/null | cut -c1-200 || true
}

# 这个用户名下还活着(不是僵尸)的进程里,进程名匹配给定正则的 pid。容器里没有 init 收尸,退出了的进程会一直以 <defunct> 留在表里,不能算。
# 直接读 /proc(不靠 ps / awk 的输出格式,各发行版不一样)。
alive(){  # $1 = 正则(bash ERE)
  local d st
  for d in /proc/[0-9]*; do
    [ "$(stat -c %U "${d}" 2>/dev/null)" = "${SMOKE_USER}" ] || continue
    st="$(sed -n 's/^State:[[:space:]]*\([A-Za-z]\).*/\1/p' "${d}/status" 2>/dev/null)"
    [ -n "${st}" ] && [ "${st}" != "Z" ] && [ "${st}" != "X" ] || continue
    [[ "$(cat "${d}/comm" 2>/dev/null)" =~ $1 ]] && echo "${d#/proc/}"
  done
  return 0
}

# 桌面壳本体的 pid:进程名(comm,内核截到 15 个字符)正好是 horosa-desktop-;包着它的 dbus-run-session / AppRun 不算
main_pid(){ alive '^horosa-desktop-' | head -1 | grep .; }

# 进程 $1 有没有映射文件名匹配 $2 的文件。要用同一个用户去读:容器里的 root 没有 ptrace 权限,读别人的 maps 会被拒
mapped(){ runuser -u "${SMOKE_USER}" -- grep -q "$2" "/proc/$1/maps"; }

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
grep -q '"version"' "${APPDATA}/runtime/current/runtime-manifest.json" && [ -f "${APPDATA}/runtime/current/.files.json" ] \
  || { say "失败:运行环境不是壳自己装上的"; dump; exit 1; }
say "第一张盘已画出(启动后 ${PAINT_MS:-?} ms);后端进程:$(alive '^java$' | wc -l) 个 java、$(alive '^python3' | wc -l) 个 python3"
[ -n "$(alive '^java$')" ] || { say "失败:没有 Java 后端进程"; dump; exit 1; }
[ -n "$(alive '^python3')" ] || { say "失败:没有 Python 后端进程"; dump; exit 1; }

# ── 首启语言:全新账户,壳按系统界面语言定的档;安装时选了语言的,按选的来。
#    主界面开机会把它自己的档报回给壳,所以到这一步 shell_script 还对,说明主界面也接过去了。安装时的选择要记下编号,不然每次开机都会盖掉之后在应用里换的语言。
GOT_SCRIPT="$(cat "${SMOKE_HOME}/.config/com.horacedong.horosa/shell_script" 2>/dev/null || true)"
if [ "${GOT_SCRIPT}" != "${WANT_SCRIPT}" ]; then
  say "失败:系统语言 ${SMOKE_LANG}${PICK_LANG:+、安装时选 ${PICK_LANG}} 下首启应定为 ${WANT_SCRIPT},实际是「${GOT_SCRIPT}」"; dump; pkill -KILL -u "${SMOKE_USER}" 2>/dev/null || true; exit 1
fi
if [ -n "${PICK_LANG}" ] && ! [ -s "${SMOKE_HOME}/.config/com.horacedong.horosa/installer_ui_language_applied" ]; then
  say "失败:安装时选的语言没有记下编号"; dump; pkill -KILL -u "${SMOKE_USER}" 2>/dev/null || true; exit 1
fi
say "首启语言:系统 ${SMOKE_LANG}${PICK_LANG:+,安装时选 ${PICK_LANG}} → ${GOT_SCRIPT}"

# ── AppImage 自带的输入法模块:加载不了的话,中文输入法在界面里一个字都打不出来(GTK 只是悄悄换成不带输入法的那种)
if [ "${KIND}" = "appimage" ]; then
  mapped "$(main_pid)" '/im-ibus[.]so$' || { say "失败:AppImage 没有加载 ibus 输入法模块"; dump; pkill -KILL -u "${SMOKE_USER}" 2>/dev/null || true; exit 1; }
  say "ibus 输入法模块已加载"
fi

# ── 随包的 AppCDS 归档:归档认 jar 的大小与修改时间,打包或解压动了哪一样它都会悄悄失效(后端照常起,只是慢)
JAVA_PID="$(alive '^java$' | head -1)"
if ! mapped "${JAVA_PID}" '/[.]app-cds[.]jsa$'; then
  say "失败:Java 后端没有用上随包的 AppCDS 归档"; dump; pkill -KILL -u "${SMOKE_USER}" 2>/dev/null || true; exit 1
fi
say "Java 后端用上了随包的 AppCDS 归档"

# ── 退出:SIGTERM 给桌面壳本体(注销 / 关机 / kill 就是这样),后端应当跟着走;KILL = 崩溃,由看守进程收
quit_app(){  # $1 = 什么时候退的 $2 = 信号
  local pid; pid="$(main_pid)" || { say "失败:找不到桌面壳进程($1)"; dump; exit 1; }
  kill "-${2:-TERM}" "${pid}"
  for _ in $(seq 1 30); do
    if [ -z "$(alive '^(java|python3|python3[.][0-9]+|horosa-desktop-)$')" ]; then say "$1:后端全部回收"; return 0; fi
    sleep 1
  done
  say "失败:$1,30 秒后还有残留进程"; dump; pkill -KILL -u "${SMOKE_USER}" 2>/dev/null || true; exit 1
}
quit_app "正常使用中退出"
# 启动到一半就没了:那时会话还没登记,启动脚本还在往起拉后端
relaunch_until_java(){
  pkill -KILL -u "${SMOKE_USER}" Xvfb 2>/dev/null || true; rm -f /tmp/.X11-unix/X99 /tmp/.X99-lock
  runuser -u "${SMOKE_USER}" -- "${SMOKE_HOME}/run.sh" >> "${RUNLOG}" 2>&1 &
  for _ in $(seq 1 150); do [ -n "$(alive '^java$')" ] && return 0; sleep 0.2; done
  say "失败:再次启动没有拉起 Java"; dump; exit 1
}
relaunch_until_java
quit_app "启动途中被强杀" KILL
relaunch_until_java
quit_app "启动途中退出"
sleep 3
[ -z "$(alive '^(java|python3|python3[.][0-9]+)$')" ] || { say "失败:启动途中退出后,启动脚本又拉起了后端"; dump; exit 1; }
if grep -qs '"rust.fast_path_fallback"' "${APPDATA}"/logs/r*/horosa-startup-ledger.jsonl; then
  say "失败:启动途中退出被当成了启动失败,下次启动会变慢"; dump; exit 1
fi
pkill -KILL -u "${SMOKE_USER}" Xvfb 2>/dev/null || true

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
