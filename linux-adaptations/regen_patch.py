#!/usr/bin/env python3
"""重生某个 app/ 内文件的 Linux 补丁:以 UPSTREAM.json 记的 Mac commit 里该文件(过一遍文案层 wording.py)为底,diff app/ 现状。

    python3 linux-adaptations/regen_patch.py <app 内路径> [--name 30-tauri-xxx]

已有补丁碰这个文件 → 覆写那个补丁;没有 → 用 --name 新建(缺省按目录推一个名字)。
app/ 与上游已无差异 → 删除该补丁(说明 Linux 改动已不需要 / 被上游收编)。
Mac 源码缓存在 build/mac-src(没有就按 UPSTREAM.json 的 tag 浅克隆)。
"""
import json
import pathlib
import re
import subprocess
import sys

HERE = pathlib.Path(__file__).resolve().parent
REPO = HERE.parent
PATCHES = HERE / "patches"


def main() -> int:
    args = [a for a in sys.argv[1:] if not a.startswith("--name")]
    name = next((a.split("=", 1)[1] for a in sys.argv[1:] if a.startswith("--name=")), None)
    if "--name" in sys.argv:
        name = sys.argv[sys.argv.index("--name") + 1]
        args = [a for a in args if a != name]
    if len(args) != 1:
        print(__doc__)
        return 2
    rel = args[0].removeprefix("app/")
    upstream = json.loads((REPO / "UPSTREAM.json").read_text())
    cache = REPO / "build" / "mac-src"
    if not (cache / ".git").exists():
        subprocess.run(["git", "clone", "--quiet", "--depth", "1", "--branch", upstream["tag"], upstream["repo"], str(cache)], check=True)
    base = subprocess.run(["git", "-C", str(cache), "show", f"{upstream['commit']}:{rel}"], capture_output=True)
    if base.returncode != 0:
        print(f"上游 {upstream['tag']} 里没有 {rel}:新文件请放进 linux-adaptations/files/{rel},不要做成补丁")
        return 1
    tmp = REPO / "build" / "regen-base"
    tmp.parent.mkdir(parents=True, exist_ok=True)
    base_bytes = base.stdout
    # 补丁以「上游 + 文案层」为底(apply.sh 的顺序:整文件 → 文案层 → 补丁),文案层改的字不进补丁
    sys.path.insert(0, str(HERE))
    import wording

    if wording.in_scope(rel):
        try:
            base_bytes = wording.rewrite(base_bytes.decode("utf-8")).encode("utf-8")
        except UnicodeDecodeError:
            pass
    tmp.write_bytes(base_bytes)
    diff = subprocess.run(["diff", "-u", "--label", f"a/{rel}", "--label", f"b/{rel}", str(tmp), str(REPO / "app" / rel)],
                          capture_output=True)
    tmp.unlink()
    existing = [p for p in PATCHES.glob("*.patch") if re.search(rf"^--- a/{re.escape(rel)}$", p.read_text(), re.M)]
    if diff.returncode == 0:
        for p in existing:
            p.unlink()
            print(f"app/{rel} 与上游一致:删除 {p.name}")
        return 0
    body = f"diff --git a/{rel} b/{rel}\n".encode() + diff.stdout
    target = existing[0] if existing else PATCHES / f"{name or '30-' + pathlib.Path(rel).stem.replace('_', '-')}.patch"
    target.write_bytes(body)
    print(f"写入 {target.relative_to(REPO)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
