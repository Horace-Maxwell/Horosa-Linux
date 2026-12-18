#!/usr/bin/env bash
# 跟 Mac 发版:把 app/ 整份替换成 Mac 仓某个 tag 的源码,再施回 Linux 适配层。
#
#   bash linux-adaptations/sync_from_mac.sh v3.17.0
#
# 步骤:① 浅克隆 Mac 仓该 tag(缓存在 build/mac-src,已在就 fetch)→ ② git archive 导出到临时目录
#       → ③ 用 rsync --delete 整份替换 app/(删除也同步)→ ④ apply.sh 施回适配层 → ⑤ 写 UPSTREAM.json。
# 任一补丁施不上(上游改了同一处)就停在第 ④ 步并指出是哪个补丁,app/ 保持「新上游 + 已施上的部分」,
# 照 linux-adaptations/README.md「补丁冲突」一节处理后再跑 apply.sh。本脚本不 commit,改动留给人看。
set -euo pipefail

TAG="${1:-}"
[ -n "${TAG}" ] || { echo "用法: bash linux-adaptations/sync_from_mac.sh <Mac 的 tag,如 v3.17.0>" >&2; exit 2; }
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "${HERE}/.." && pwd)"
MAC_URL="${HOROSA_MAC_REPO_URL:-https://github.com/Horace-Maxwell/Horosa-MacOS.git}"
CACHE="${REPO}/build/mac-src"

if [ ! -d "${CACHE}/.git" ]; then
  git clone --quiet --depth 1 --branch "${TAG}" "${MAC_URL}" "${CACHE}"
else
  git -C "${CACHE}" fetch --quiet --depth 1 origin "refs/tags/${TAG}:refs/tags/${TAG}"
fi
COMMIT="$(git -C "${CACHE}" rev-list -n 1 "${TAG}")"
echo "Mac ${TAG} = ${COMMIT}"

TMP="$(mktemp -d)"
trap 'rm -rf "${TMP}"' EXIT
git -C "${CACHE}" archive "${COMMIT}" | tar -x -C "${TMP}"
rsync -a --delete "${TMP}/" "${REPO}/app/"
echo "app/ 已整份替换为 Mac ${TAG}"

bash "${HERE}/apply.sh"

python3 - "${REPO}/UPSTREAM.json" "${MAC_URL}" "${TAG}" "${COMMIT}" <<'PY'
import json, sys, datetime
path, url, tag, commit = sys.argv[1:5]
data = {"repo": url, "tag": tag, "commit": commit,
        "synced_at": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")}
open(path, "w", encoding="utf-8").write(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
PY
python3 "${REPO}/packaging/gen_readme.py" "${REPO}"   # README 的版本号、截图、功能清单跟上游走
echo "完成:UPSTREAM.json 与 README 已更新。下一步:"
echo "  1. python3 linux-adaptations/wording.py --left        看有没有新冒出来的 Mac 说法"
echo "  2. 重生成壳自带三页的字表(见 AGENTS.md 铁律 10),拷进 linux-adaptations/files/Horosa_Desktop_Installer/web/"
echo "  3. src-tauri/linux/com.horacedong.horosa.metainfo.xml 的 <releases> 最前面加这一版"
echo "  4. bash packaging/build_linux.sh                      全量构建并自检"
