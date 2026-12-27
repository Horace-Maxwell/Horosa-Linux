#!/usr/bin/env python3
"""Linux 文案层:把上游(macOS 版)界面文字里只对 Mac 成立的说法改成 Linux 上成立的说法。

    python3 linux-adaptations/wording.py            改写 app/ 里在范围内的文件
    python3 linux-adaptations/wording.py --check    只查:还有没改到的就退出 1(CI / apply.sh --check 用)
    python3 linux-adaptations/wording.py --left     列出改写后仍带 Mac 字样的行(人工过目用,不影响退出码)

为什么是「规则改写」而不是补丁:这类文字散在几十个源文件和各语言对照表里(繁体 / 英文 / 日文表都以简体原文为键),
一处一个补丁每次跟 Mac 同步都要冲突。规则是纯文本替换:同一条规则同时改源文、对照表的键和四种语言的值,
键和值始终对得上;新上游带来同样的说法时自动跟着改。

规则在 wording_rules.json:
  {"re":   [正则, 替换]}                 与语言无关(快捷键写法:⌘Z → Ctrl+Z)
  {"hans": [原文, 新文], "hant": [...]}   简体;繁体一栏是上游显示层转换器 toHantUi 对同一句的结果(见 README「文案层」),缺省 = 与简体相同
  {"en":   [原文, 新文]}                 英文
  {"ja":   [原文, 新文]}                 日文
每条规则都是「改完就不再命中」的(幂等):--check 就是再跑一遍看有没有文件会变。

施加顺序:整文件 → 文案层 → 补丁(补丁以「上游 + 文案层」为底,regen_patch.py 也是这么取底的)。
"""
import json
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent
REPO = HERE.parent
APP = REPO / "app"

# 范围:前端源码与对照表、桌面壳三页与文案表、桌面壳 Rust 源(含它的单测:断言里的文字跟着一起改)
SCOPE_GLOBS = [
    "Horosa-Web/astrostudyui/src/**/*.js",
    "Horosa-Web/astrostudyui/src/**/*.json",
    "Horosa-Web/astrostudyui/scripts/shell-page-english.json",
    "Horosa-Web/astrostudyui/scripts/shell-page-japanese.json",
    "Horosa-Web/astrostudyui/scripts/shell-source-text.js",
    "Horosa_Desktop_Installer/web/*.js",
    "Horosa_Desktop_Installer/web/*.html",
    "Horosa_Desktop_Installer/src-tauri/shell_strings.json",
    "Horosa_Desktop_Installer/src-tauri/src/*.rs",
]
# 不碰:前端 jest(Linux 构建不跑,留着与上游逐字一致)、构建产物、快捷键模块(它按平台现算写法,里面的 ⌘ 是苹果键盘分支)
SKIP_PARTS = ("/__tests__/", "/.umi/", "/.umi-production/", "/node_modules/")
SKIP_SUFFIXES = (".test.js", "/utils/commands/shortcuts.js")


def load_rules():
    raw = json.loads((HERE / "wording_rules.json").read_text(encoding="utf-8"))
    rules = []
    for item in raw:
        if "re" in item:
            rules.append(("re", re.compile(item["re"][0]), item["re"][1]))
            continue
        for lang in ("hans", "hant", "en", "ja"):
            if lang in item:
                rules.append(("lit", item[lang][0], item[lang][1]))
    return rules


def rewrite(text: str, rules=None) -> str:
    """纯函数:同一份文本改写后的样子。regen_patch.py 用它给上游原文取底。"""
    for kind, a, b in rules or load_rules():
        if kind == "re":
            text = a.sub(b, text)
        elif a in text:
            text = text.replace(a, b)
    return text


def in_scope(rel: str) -> bool:
    """rel:相对 app/ 的路径(正斜杠)。"""
    p = "/" + rel
    if any(part in p for part in SKIP_PARTS) or p.endswith(SKIP_SUFFIXES):
        return False
    return any(pathlib.PurePosixPath(rel).match(g) or _glob_match(rel, g) for g in SCOPE_GLOBS)


def _glob_match(rel: str, pattern: str) -> bool:
    if "**" not in pattern:
        return False
    head, tail = pattern.split("/**/", 1)
    return rel.startswith(head + "/") and pathlib.PurePosixPath(rel).match(tail)


def scoped_files():
    seen = set()
    for g in SCOPE_GLOBS:
        for p in APP.glob(g):
            rel = p.relative_to(APP).as_posix()
            if p.is_file() and rel not in seen and in_scope(rel):
                seen.add(rel)
                yield p, rel


LEFT = re.compile(r"⌘|⌥|macOS|\bMacs?\b|Finder|钥匙串|鑰匙圈|鑰匙串|キーチェーン|[Kk]eychain|\.pkg\b|~/Library|/Users/|系统设置 ›|系統設置 ›|System Settings ›")


def main() -> int:
    mode = sys.argv[1] if len(sys.argv) > 1 else ""
    rules = load_rules()
    changed = []
    for path, rel in scoped_files():
        try:
            old = path.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            continue
        if mode == "--left":
            new = rewrite(old, rules)
            for i, line in enumerate(new.split("\n"), 1):
                s = line.strip()
                if LEFT.search(line) and not s.startswith(("//", "*", "/*", "///", "//!", "{/*", "<!--")):
                    for m in LEFT.finditer(line):
                        print(f"{rel}:{i}: …{line[max(0, m.start() - 50):m.end() + 50]}…")
            continue
        new = rewrite(old, rules)
        if new != old:
            changed.append(rel)
            if mode != "--check":
                path.write_text(new, encoding="utf-8")
    if mode == "--left":
        return 0
    if mode == "--check":
        for rel in changed:
            print(f"[缺] 文案层未施加:app/{rel}", file=sys.stderr)
        return 1 if changed else 0
    print(f"Linux 文案层:改写 {len(changed)} 个文件")
    return 0


if __name__ == "__main__":
    sys.exit(main())
