#!/usr/bin/env bash
# 把 Linux 适配层(files/ + 文案层 wording.py + patches/)施加到 app/(Mac 产品源快照)上。幂等:已施加的跳过。
#
# 为什么有它:app/ 每次跟 Mac 发版整份替换(sync_from_mac.sh),替换会冲掉 Linux 专属改动;
# 改动就存在这里,替换后由本脚本原样施回。
#
#   bash linux-adaptations/apply.sh            施加 + 校验
#   bash linux-adaptations/apply.sh --check    只校验(不改文件;CI 用)
#
# 「在不在」的判据(吸取 Windows 仓 gotcha #94 的教训,不用 marker 字符串):
#   · 补丁:能干净地「反向」施加 = 补丁的每一行都完整在场。被上游收编一半 / 只施上一半,反向都过不了,当场报错。
#   · 整文件:files/ 下的文件与 app/ 同路径文件逐字节相同。
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "${HERE}/.." && pwd)"
APP="${REPO}/app"
CHECK_ONLY=0
[ "${1:-}" = "--check" ] && CHECK_ONLY=1

command -v patch >/dev/null 2>&1 || { echo "缺少 patch 命令(apt install patch)" >&2; exit 2; }
command -v python3 >/dev/null 2>&1 || { echo "缺少 python3(文案层要用)" >&2; exit 2; }
[ -d "${APP}" ] || { echo "没有 app/ 目录" >&2; exit 2; }

fail=0
applied=0
present=0

# 1) 整文件
while IFS= read -r -d '' src; do
  rel="${src#"${HERE}/files/"}"
  dst="${APP}/${rel}"
  if [ -f "${dst}" ] && cmp -s "${src}" "${dst}"; then
    present=$((present + 1))
    continue
  fi
  if [ "${CHECK_ONLY}" = "1" ]; then
    echo "[缺] files/${rel} 与 app/ 不一致" >&2
    fail=1
    continue
  fi
  mkdir -p "$(dirname "${dst}")"
  cp -p "${src}" "${dst}"
  echo "[施] files/${rel}"
  applied=$((applied + 1))
done < <(find "${HERE}/files" -type f -print0 | sort -z)

# 2) 文案层(wording.py:Mac 专属说法 → Linux 说法;纯文本规则,幂等。补丁以它改写后的样子为底,所以排在补丁前)
if [ "${CHECK_ONLY}" = "1" ]; then
  python3 "${HERE}/wording.py" --check || fail=1
else
  python3 "${HERE}/wording.py"
fi

# 3) 补丁(按文件名顺序)
for p in "${HERE}"/patches/*.patch; do
  [ -f "${p}" ] || continue
  name="$(basename "${p}")"
  if patch -d "${APP}" -p1 -R --dry-run --silent -f < "${p}" >/dev/null 2>&1; then
    present=$((present + 1))
    continue
  fi
  if [ "${CHECK_ONLY}" = "1" ]; then
    echo "[缺] patches/${name} 未完整施加" >&2
    fail=1
    continue
  fi
  if patch -d "${APP}" -p1 --forward --dry-run --silent -f < "${p}" >/dev/null 2>&1; then
    patch -d "${APP}" -p1 --forward --silent -f --no-backup-if-mismatch < "${p}"
    echo "[施] patches/${name}"
    applied=$((applied + 1))
  else
    echo "[冲突] patches/${name} 施不上:上游改了同一处。按 linux-adaptations/README.md「补丁冲突」一节重做这个补丁。" >&2
    patch -d "${APP}" -p1 --forward --dry-run -f < "${p}" >&2 || true
    fail=1
  fi
done

# 4) 施后复核:全部补丁都能反向施加(防局部施加),文案层没有被补丁带回 Mac 说法
if [ "${fail}" = "0" ]; then
  for p in "${HERE}"/patches/*.patch; do
    [ -f "${p}" ] || continue
    if ! patch -d "${APP}" -p1 -R --dry-run --silent -f < "${p}" >/dev/null 2>&1; then
      echo "[缺] patches/$(basename "${p}") 施后复核失败" >&2
      fail=1
    fi
  done
fi

if [ "${fail}" = "0" ] && ! python3 "${HERE}/wording.py" --check; then
  fail=1
fi

if [ "${fail}" != "0" ]; then
  echo "Linux 适配层:失败" >&2
  exit 1
fi
echo "Linux 适配层:OK(本次施加 ${applied} 项,已在场 ${present} 项)"
