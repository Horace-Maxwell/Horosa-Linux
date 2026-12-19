#!/usr/bin/env bash
# 安装环节的静态检查(CI 的 install-metadata 任务跑;本机也能跑,缺的工具会跳过并说明):
#   ① install.sh:POSIX sh 语法(dash)、shellcheck、三种语言的文案键名一致、每种语言的帮助都能打出来;
#      不依赖 awk / sed / grep;开头的语言提问(伪终端里实跑)与语言交接文件
#   ② 桌面入口模板:渲染后过 desktop-file-validate;中文各地区(zh / zh_CN / zh_TW / zh_HK / zh_MO)的名称齐全
#   ③ AppStream 元数据:appstreamcli validate;<releases> 最新一条 = 当前版本;简繁英三种名称都在
#   ④ 壳层 Linux 文案表 linux_strings.json:每个 id 三种写法都有
#
#   bash packaging/check_install_metadata.sh
set -euo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)"
LINUX_DIR="${REPO}/linux-adaptations/files/Horosa_Desktop_Installer/src-tauri"
fail=0
ok(){ echo "  ✓ $*"; }
bad(){ echo "  ✗ $*" >&2; fail=1; }
skip(){ echo "  - 跳过:$*"; }

echo "① install.sh"
sh -n "${REPO}/install.sh" && ok "sh -n"
if command -v dash >/dev/null 2>&1; then dash -n "${REPO}/install.sh" && ok "dash -n"; else skip "没有 dash"; fi
if command -v shellcheck >/dev/null 2>&1; then
  if shellcheck -s sh "${REPO}/install.sh"; then ok "shellcheck"; else bad "shellcheck 有告警"; fi
else skip "没有 shellcheck"; fi
python3 - "${REPO}/install.sh" <<'PY' || fail=1
import re, sys
src = open(sys.argv[1], encoding="utf-8").read()
packs = {}
for name in ("msg_en", "msg_zh_hans", "msg_zh_hant"):
    body = re.search(r"^%s\(\) \{\n(.*?)^\}" % name, src, re.S | re.M).group(1)
    packs[name] = set(re.findall(r"^  (M_[A-Z_]+)=", body, re.M))
used = set(re.findall(r"\$\{?(M_[A-Z_]+)", src))
rc = 0
base = packs["msg_en"]
for name, keys in packs.items():
    if keys != base:
        print(f"  ✗ {name} 与 msg_en 的键不一致:多 {sorted(keys - base)} 少 {sorted(base - keys)}", file=sys.stderr); rc = 1
if used - base:
    print(f"  ✗ 用到了没定义的文案:{sorted(used - base)}", file=sys.stderr); rc = 1
if base - used:
    print(f"  ✗ 定义了没用到的文案:{sorted(base - used)}", file=sys.stderr); rc = 1
# 英文包里不留汉字;中文包里每条都有汉字(纯格式串除外)
en = re.search(r"^msg_en\(\) \{\n(.*?)^\}", src, re.S | re.M).group(1)
if re.search(r"[㐀-鿿]", en):
    print("  ✗ msg_en 里有汉字", file=sys.stderr); rc = 1
if rc == 0:
    print(f"  ✓ 三种语言各 {len(base)} 条文案,键名一致、全部用到")
sys.exit(rc)
PY
for lang in en zh-CN zh-TW; do
  out="$(sh "${REPO}/install.sh" --lang "${lang}" --help)" || { bad "--lang ${lang} --help 失败"; continue; }
  case "${lang}:${out}" in
    en:Usage*|zh-CN:用法*选项*|zh-TW:用法*選項*) ok "--help(${lang})" ;;
    *) bad "--help(${lang})的语言不对:$(echo "${out}" | head -1)" ;;
  esac
done
# 只依赖 coreutils:最小容器(openSUSE、Fedora)里没有 awk,sed / grep 也不保证有
if grep -nE '(^|[^_[:alnum:]-])(awk|sed|grep)([[:space:]]|$)' "${REPO}/install.sh" | grep -vE '^[0-9]+:[[:space:]]*#'; then
  bad "install.sh 调用了 awk / sed / grep(见上面几行)"
else ok "不依赖 awk / sed / grep"; fi

TMP="$(mktemp -d)"; trap 'rm -rf "${TMP}"' EXIT
# 语言交接:明说了语言(--lang)才把它交给应用;没人选(无终端、没给 --lang)就不写,应用首启自己看系统语言
mkdir -p "${TMP}/home"
out="$(HOME="${TMP}/home" XDG_CONFIG_HOME= LANG=en_US.UTF-8 LANGUAGE= LC_ALL= sh "${REPO}/install.sh" --dry-run --user --lang zh-TW </dev/null)"
case "${out}" in *"language_handoff ← hant"*) ok "--lang 选的语言会交给应用(language_handoff)" ;; *) bad "--lang zh-TW 的演练里没有写 language_handoff ← hant" ;; esac
out="$(HOME="${TMP}/home" XDG_CONFIG_HOME= LANG=zh_CN.UTF-8 LANGUAGE= LC_ALL= sh "${REPO}/install.sh" --dry-run --user </dev/null)"
case "${out}" in *language_handoff*) bad "没人选语言时不该写 language_handoff" ;; *"星阙安装程序"*) ok "无终端时不提问,跟随系统语言" ;; *) bad "无终端 + zh_CN 的演练输出不对" ;; esac
# 开头的语言提问要在真终端里才出现:开一个伪终端,分别从终端直接跑、和 curl … | sh 那样从管道喂脚本
python3 - "${REPO}/install.sh" "${TMP}/home" <<'PY' || fail=1
import os, pty, select, sys, time
script, home = sys.argv[1], sys.argv[2]
def run(argv, answer, lang):
    env = {"PATH": os.environ["PATH"], "HOME": home, "LANG": lang, "TERM": "dumb"}
    pid, fd = pty.fork()
    if pid == 0:
        os.execvpe(argv[0], argv, env)
    out, sent, t0 = b"", False, time.time()
    while time.time() - t0 < 60:
        r, _, _ = select.select([fd], [], [], 0.5)
        if r:
            try:
                d = os.read(fd, 4096)
            except OSError:
                break
            if not d:
                break
            out += d
        if not sent and b"]: " in out:
            os.write(fd, answer.encode()); sent = True
    os.waitpid(pid, 0)
    return out.decode("utf-8", "replace")
cases = [
    ("终端里直接跑,英文系统选 3", ["sh", script, "--dry-run", "--user"], "3\n", "en_US.UTF-8",
     ["Language · 语言 · 語言", "[1]: ", "星闕安裝程式", "language_handoff ← hant"]),
    ("curl | sh 的方式(脚本走管道,答案读 /dev/tty),中文系统选 1", ["sh", "-c", f"cat '{script}' | sh -s -- --dry-run --user"], "1\n", "zh_CN.UTF-8",
     ["[2]: ", "Horosa installer", "Language: English", "language_handoff ← en"]),
    ("直接回车 = 默认项(系统语言)", ["sh", script, "--dry-run", "--user"], "\n", "zh_TW.UTF-8",
     ["[3]: ", "星闕安裝程式", "language_handoff ← hant"]),
    ("终端不是 UTF-8:选项用英文写,提示保持英文,选的语言照样交给应用", ["sh", script, "--dry-run", "--user"], "2\n", "C",
     ["2) Chinese (Simplified)", "Horosa installer", "Language: Simplified Chinese", "language_handoff ← hans"]),
]
rc = 0
for name, argv, answer, lang, wants in cases:
    out = run(argv, answer, lang)
    missing = [w for w in wants if w not in out]
    if missing:
        print(f"  ✗ 语言提问({name}):输出里缺 {missing}\n{out}", file=sys.stderr); rc = 1
    else:
        print(f"  ✓ 语言提问:{name}")
out = run(["sh", script, "--dry-run", "--user", "-y"], "", "en_US.UTF-8")
if "]: " in out or "language_handoff" in out:
    print(f"  ✗ -y 不该提问\n{out}", file=sys.stderr); rc = 1
else:
    print("  ✓ -y 不提问")
sys.exit(rc)
PY

echo "② 桌面入口"
sed -e 's/{{categories}}/Utility;/' -e 's/{{exec}}/horosa-desktop-installer/g' -e 's/{{icon}}/horosa-desktop-installer/' \
  "${LINUX_DIR}/linux/horosa.desktop.hbs" > "${TMP}/horosa.desktop"
if command -v desktop-file-validate >/dev/null 2>&1; then
  if desktop-file-validate "${TMP}/horosa.desktop"; then ok "desktop-file-validate"; else bad "桌面入口不合规范"; fi
else skip "没有 desktop-file-validate(desktop-file-utils)"; fi
for key in Name GenericName Comment Keywords; do
  for loc in zh zh_CN zh_TW zh_HK zh_MO; do
    grep -q "^${key}\[${loc}\]=" "${TMP}/horosa.desktop" || bad "桌面入口缺 ${key}[${loc}]"
  done
  grep -q "^${key}=" "${TMP}/horosa.desktop" || bad "桌面入口缺不带语言的 ${key}"
done
[ "${fail}" = 1 ] || ok "名称 / 类别名 / 说明 / 关键词:英文 + zh、zh_CN、zh_TW、zh_HK、zh_MO 齐全"

echo "③ AppStream 元数据"
META="${LINUX_DIR}/linux/com.horacedong.horosa.metainfo.xml"
if command -v appstreamcli >/dev/null 2>&1; then
  if appstreamcli validate --no-net "${META}"; then ok "appstreamcli validate"; else bad "元数据不合规范"; fi
else skip "没有 appstreamcli(appstream)"; fi
python3 - "${META}" "${REPO}/app/Horosa_Desktop_Installer/src-tauri/tauri.conf.json" <<'PY' || fail=1
import json, sys
import xml.etree.ElementTree as ET
XML = "{http://www.w3.org/XML/1998/namespace}lang"
root = ET.parse(sys.argv[1]).getroot()
version = json.load(open(sys.argv[2], encoding="utf-8"))["version"]
rc = 0
top = root.find("releases/release")
if top is None or top.get("version") != version:
    print(f"  ✗ <releases> 最新一条是 {None if top is None else top.get('version')},当前版本是 {version}:发版时要加一条", file=sys.stderr); rc = 1
for tag in ("name", "summary"):
    langs = {e.get(XML) for e in root.findall(tag)}
    need = {None, "zh-CN", "zh-TW", "zh-HK", "zh_CN", "zh_TW", "zh_HK"}
    if not need <= langs:
        print(f"  ✗ <{tag}> 缺语言:{sorted(str(x) for x in need - langs)}", file=sys.stderr); rc = 1
plangs = {e.get(XML) for e in root.findall("description/p")}
if not {None, "zh-CN", "zh-TW", "zh-HK"} <= plangs or any(l and "_" in l for l in plangs):
    print(f"  ✗ <description> 要有英文 + zh-CN / zh-TW / zh-HK,且只用 BCP 47 写法:{plangs}", file=sys.stderr); rc = 1
if rc == 0:
    print(f"  ✓ 最新发布条目 = {version};名称、简介、描述三种语言齐全")
sys.exit(rc)
PY

echo "④ 壳层 Linux 文案表"
python3 - "${LINUX_DIR}/linux_strings.json" <<'PY' || fail=1
import json, sys
table = json.load(open(sys.argv[1], encoding="utf-8"))
rc = 0; n = 0
for key, entry in table.items():
    if key.startswith("_"): continue
    n += 1
    for col in ("hans", "hant", "en"):
        if not str(entry.get(col, "")).strip():
            print(f"  ✗ {key} 缺 {col}", file=sys.stderr); rc = 1
if rc == 0: print(f"  ✓ {n} 条,简 / 繁 / 英齐全")
sys.exit(rc)
PY

[ "${fail}" = 0 ] && echo "安装环节静态检查:OK" || { echo "安装环节静态检查:有问题" >&2; exit 1; }
