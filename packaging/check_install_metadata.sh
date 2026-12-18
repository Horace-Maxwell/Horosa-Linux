#!/usr/bin/env bash
# 安装环节的静态检查(CI 的 install-metadata 任务跑;本机也能跑,缺的工具会跳过并说明):
#   ① install.sh:POSIX sh 语法(dash)、shellcheck、三种语言的文案键名一致、每种语言的帮助都能打出来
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

echo "② 桌面入口"
TMP="$(mktemp -d)"; trap 'rm -rf "${TMP}"' EXIT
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
