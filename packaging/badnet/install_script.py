#!/usr/bin/env python3
"""坏网络下的 install.sh:curl 与 wget 两支各跑一遍。包是随机内容,sudo / apt-get 是假的(只把包抄走),不碰这台电脑。

    python3 packaging/badnet/install_script.py [--script install.sh] [--only 场景,场景] [--tools curl,wget] [--expect-old]

证书现做一张只给这次用的,经 CURL_CA_BUNDLE / WGETRC 告诉下载器;脚本自己的 https 与证书检查照常。
"""
import argparse
import concurrent.futures
import hashlib
import os
import pathlib
import platform
import random
import shutil
import subprocess
import sys
import tempfile
import threading
import time

from harness import HERE, Net

MB = 1_000_000
SIZE = 30 * MB
ARCH, SUMS = ("x64", "SHA256SUMS-desktop.txt") if platform.machine() == "x86_64" else ("arm64", "SHA256SUMS-desktop-arm64.txt")
NAME = f"Horosa-Desktop-linux-{ARCH}.deb"
# 场景:(名称, 开头的毛病, 几秒后换成, 该不该装上, 最多多传多少)
SCENARIOS = {
    "normal": ("网络正常", {}, None, True, 0.01),
    "cut": ("每 2 MB 断一次(14 次)", {"cut_after": 2 * MB}, None, True, 0.05),
    "dead": ("接上后一声不吭两次", {"stall": 2}, None, True, 0.01),
    "deadhalf": ("传到一半不再有数据两次", {"stall_body": 2}, None, True, 0.05),
    "refused": ("断线后续传又回 503、403", {"cut_after": 12 * MB, "range_status": [503, 403]}, None, True, 0.05),
    "norange": ("不认 Range,断一次", {"ignore_range": True, "cut_after": 12 * MB}, (3, {"ignore_range": True}), True, 1.5),
    "outage": ("下到三分之一断网 40 秒", {"down_after": SIZE // 3}, (40, {}), True, 0.05),
    "once": ("传坏了一次", {"corrupt_once": [SIZE // 2]}, None, True, 1.05),
    "corrupt": ("内容被改过", {"corrupt": [SIZE // 2]}, None, False, 1.05),
    "missing": ("没有这个文件", {"status": [404] * 9}, None, False, 0),
    "offline": ("一直没有网络", {"down": "refuse"}, None, False, 0),
}


def make_tools(root, hide):
    """一个只给测试用的 PATH:/usr/bin 去掉 hide 里的,提权与装包的换成假的。"""
    root.mkdir()
    fake = {"sudo", "doas", "pkexec", "apt-get", "dpkg", "rpm", "dnf", "yum", "zypper", *hide}
    for source in pathlib.Path("/usr/bin").iterdir():
        if source.name not in fake:
            (root / source.name).symlink_to(source)
    for name, body in {
        "sudo": 'exec "$@"',
        "dpkg": "exit 0",
        "apt-get": 'for last in "$@"; do :; done; cp "$last" "$HOME/installed"',
    }.items():
        (root / name).write_text(f"#!/bin/sh\n{body}\n")
        (root / name).chmod(0o755)


def run(work, script, cert, tool, name):
    title, faults, later, should, extra = SCENARIOS[name]
    here = work / f"{tool}-{name}"
    (here / "home").mkdir(parents=True)
    make_tools(here / "bin", {"curl", "wget"} - {tool})
    (here / "wgetrc").write_text(f"ca_certificate={cert}\n")
    net = Net(work / "www", cert)
    net.faults(**faults)
    if later:
        threading.Timer(later[0], lambda: net.faults(**later[1])).start()
    env = {"PATH": str(here / "bin"), "HOME": str(here / "home"), "LANG": "zh_CN.UTF-8", "NO_COLOR": "1",
           "HOROSA_RELEASE_BASE": f"https://127.0.0.1:{net.https}", "CURL_CA_BUNDLE": str(cert), "WGETRC": str(here / "wgetrc")}
    started = time.time()
    try:
        done = subprocess.run(["sh", str(script), "--format", "deb", "-y"], env=env, capture_output=True, text=True, timeout=400, stdin=subprocess.DEVNULL)
        code, said = done.returncode, done.stdout + done.stderr
    except subprocess.TimeoutExpired as late:
        code, said = "超时", ((late.stdout or b"") + (late.stderr or b"")).decode(errors="replace")
    took, stats = time.time() - started, net.stats()
    net.close()
    got = here / "home/installed"
    same = got.exists() and hashlib.sha256(got.read_bytes()).digest() == hashlib.sha256((work / "www/latest/download" / NAME).read_bytes()).digest()
    problems = []
    if should and not (code == 0 and same):
        problems.append(f"没有装上(退出码 {code})")
    if not should and (code == 0 or got.exists()):
        problems.append("不该装上")
    if stats["body_bytes"] > SIZE * (1 + extra) + 65536 + MB * 0.5:
        problems.append("多传了")
    if name == "offline" and "--from" not in said:
        problems.append("没有说怎么自己下")
    line = f"[{'不过' if problems else '过'}] {tool} · {title}:{took:.0f} 秒,传了 {stats['body_bytes'] / SIZE:.2f} 倍,断 {stats['cuts']} 次"
    return line + (f"  ← {';'.join(problems)}\n{said}" if problems else ""), bool(problems)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--script", type=pathlib.Path, default=HERE.parents[1] / "install.sh")
    parser.add_argument("--only", default="")
    parser.add_argument("--tools", default="curl,wget")
    parser.add_argument("--expect-old", action="store_true")
    options = parser.parse_args()
    tools = [tool for tool in options.tools.split(",") if shutil.which(tool)]
    names = [n for n in options.only.split(",") if n] or list(SCENARIOS)
    with tempfile.TemporaryDirectory(prefix="hb-install-") as work:
        work = pathlib.Path(work)
        www = work / "www/latest/download"
        www.mkdir(parents=True)
        data = random.Random(7).randbytes(SIZE)
        (www / NAME).write_bytes(data)
        (www / SUMS).write_text(f"{hashlib.sha256(data).hexdigest()}  {NAME}\n")
        cert = work / "cert.pem"
        subprocess.run(["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "2", "-subj", "/CN=badnet", "-addext",
                        "subjectAltName=IP:127.0.0.1", "-keyout", work / "key.pem", "-out", cert], check=True, capture_output=True)
        cert.write_text(cert.read_text() + (work / "key.pem").read_text())
        jobs = [(tool, name) for tool in tools for name in names]
        with concurrent.futures.ThreadPoolExecutor(8) as pool:
            results = list(pool.map(lambda job: run(work, options.script.resolve(), cert, *job), jobs))
    for line, _ in results:
        print(line)
    sys.exit(1 if any(bad for _, bad in results) and not options.expect_old else 0)


if __name__ == "__main__":
    main()
