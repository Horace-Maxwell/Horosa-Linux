#!/usr/bin/env python3
"""写更新清单 horosa-linux-latest.json(随发布一起上传;壳先读它,读不到才去问有次数限制的 GitHub API)。

    python3 packaging/update_list.py <dist 目录> [--notes 发布说明.md]

dist 里要有两个架构的安装包、SHA256SUMS-desktop*.txt 与 horosa-runtime-linux-*.json。
名字不能是 horosa-latest.json:已经装出去的旧版只认那个名字,读到了会按 macOS 的办法去下载并替换程序。
"""
import argparse
import json
import pathlib

REPO = pathlib.Path(__file__).resolve().parents[1]
INSTALLER = REPO / "app/Horosa_Desktop_Installer"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("dist", type=pathlib.Path)
    parser.add_argument("--notes", type=pathlib.Path)
    options = parser.parse_args()
    config = json.loads((INSTALLER / "config/release_config.linux.json").read_text(encoding="utf-8"))
    version = json.loads((INSTALLER / "package.json").read_text(encoding="utf-8"))["version"]
    base = f"https://github.com/{config['repoOwner']}/{config['repoName']}/releases/download"
    tag = config["releaseTagPrefix"] + version
    platforms = {}
    for key, arch in (("linux-x86_64", "x64"), ("linux-aarch64", "arm64")):
        app = options.dist / f"Horosa-Desktop-linux-{arch}.AppImage"
        sums = options.dist / ("SHA256SUMS-desktop.txt" if arch == "x64" else f"SHA256SUMS-desktop-{arch}.txt")
        listed = dict(reversed(line.split(maxsplit=1)) for line in sums.read_text().splitlines())
        runtime = json.loads((options.dist / f"horosa-runtime-linux-{arch}.json").read_text())
        assert runtime["version"] == config["runtimeVersion"], (runtime["version"], config["runtimeVersion"])
        platforms[key] = {
            "appUrl": f"{base}/{tag}/{app.name}", "appSha256": listed[app.name], "appSizeBytes": app.stat().st_size,
            "runtimeUrl": f"{base}/{config['releaseTagPrefix']}{runtime['version']}/{runtime['name']}",
            "runtimeVersion": runtime["version"], "runtimeSha256": runtime["sha256"], "runtimeSizeBytes": runtime["size"],
        }
    listing = {"version": version, "tag": tag, "platforms": platforms}
    if options.notes:
        listing["notes"] = options.notes.read_text(encoding="utf-8").strip()
    target = options.dist / config["updateManifestName"]
    target.write_text(json.dumps(listing, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(target)


if __name__ == "__main__":
    main()
