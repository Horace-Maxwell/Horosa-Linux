#!/usr/bin/env python3
"""让后端的类都能进 AppCDS 归档:给 boot-exploded 生成平铺类路径,再预训练一份归档随包发。

    python3 packaging/java_fast_start.py <boot-exploded 目录> <java> [--no-train]

Spring 的 JarLauncher 用自己的类加载器,经它加载的类进不了归档。平铺启动由 start_horosa_local.sh 在
java.args 存在时启用。归档校验的是相对类路径与各 jar 的大小、修改时间,所以换目录解开仍然有效。
"""
import json
import os
import pathlib
import re
import signal
import socket
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
import zipfile

CLASSES_JAR = "BOOT-INF/app-classes.jar"
ARCHIVE = ".app-cds.jsa"
WARM_PATHS = ("/chart", "/common/time", "/bazi/direct", "/liureng/gods", "/ziwei/birth", "/jieqi/year", "/rules/ziwei")
OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def write_flat_classpath(boot: pathlib.Path) -> None:
    manifest = (boot / "META-INF/MANIFEST.MF").read_text(encoding="utf-8")
    main_class = re.search(r"^Start-Class: (\S+)", manifest, re.M).group(1)
    version = re.search(r"^Implementation-Version: (\S+)", manifest, re.M).group(1)
    root = boot / "BOOT-INF/classes"
    with zipfile.ZipFile(boot / CLASSES_JAR, "w", zipfile.ZIP_STORED) as jar:
        # 归档后的时间固定,同一份输入打出同一个 jar
        jar.writestr(zipfile.ZipInfo("META-INF/MANIFEST.MF"),
                     f"Manifest-Version: 1.0\r\nImplementation-Version: {version}\r\n\r\n")
        for path in sorted(root.rglob("*")):
            name = path.relative_to(root).as_posix()
            if name == "META-INF/MANIFEST.MF":
                continue
            if path.is_dir():
                jar.writestr(zipfile.ZipInfo(name + "/"), b"")
            else:
                jar.writestr(zipfile.ZipInfo(name), path.read_bytes())
    listed = re.findall(r'"(BOOT-INF/lib/[^"]+)"', (boot / "BOOT-INF/classpath.idx").read_text(encoding="utf-8"))
    present = {p.relative_to(boot).as_posix() for p in (boot / "BOOT-INF/lib").glob("*.jar")}
    if present - set(listed):
        sys.exit(f"classpath.idx 里没有这些 jar:{sorted(present - set(listed))}")
    classpath = ":".join([CLASSES_JAR, *(name for name in listed if name in present)])
    (boot / "java.args").write_text(f"-cp {classpath}\n{main_class}\n", encoding="utf-8")


def request(url: str, body: dict | None = None) -> bool:
    data = None if body is None else json.dumps(body).encode()
    try:
        OPENER.open(urllib.request.Request(url, data, {"Content-Type": "application/json"}), timeout=5).read()
    except urllib.error.HTTPError:
        pass
    except OSError:
        return False
    return True


def train(boot: pathlib.Path, java: str) -> None:
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        port = probe.getsockname()[1]
    target = boot / ARCHIVE
    fresh = boot / f"{ARCHIVE}.new"
    with tempfile.TemporaryDirectory() as home, open(os.path.join(home, "java.log"), "w+b") as log:
        env = dict(os.environ, HOME=home, SPRING_MAIN_LAZY_INITIALIZATION="true", HOROSA_DESKTOP_MONGO_OPTIONAL="1",
                   HOROSA_DESKTOP_MONGO_SKIP_PING="1", HOROSA_MONGO_FALLBACK_DIR=os.path.join(home, "mongo"))
        env.pop("JAVA_TOOL_OPTIONS", None)
        process = subprocess.Popen(
            [java, f"-XX:ArchiveClassesAtExit={fresh.name}", "-Djava.awt.headless=true", f"-Duser.home={home}",
             f"-Dhorosa.root={home}", "-Dhorosa.runtime.owner=horosa-cds-preseed", "-Dparamhash.cache.redis.enable=false",
             "-Dcachehelper.needcache=false", "-Dspring.mvc.servlet.load-on-startup=1", "@java.args",
             f"--server.port={port}", "--server.address=127.0.0.1", "--astrosrv=http://127.0.0.1:9",
             "--mongodb.ip=127.0.0.1", "--redis.ip=127.0.0.1"],
            cwd=boot, env=env, stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT)
        try:
            deadline = time.monotonic() + 120
            while not request(f"http://127.0.0.1:{port}/heartbeat"):
                if process.poll() is not None or time.monotonic() > deadline:
                    raise RuntimeError("后端没有起来")
                time.sleep(0.2)
            for path in WARM_PATHS:
                request(f"http://127.0.0.1:{port}{path}", {})
            time.sleep(5)  # 就绪后的自热身线程还在加载类
            process.send_signal(signal.SIGTERM)
            process.wait(120)
            if not fresh.is_file() or fresh.stat().st_size == 0:
                raise RuntimeError("没有产出归档")
        except (RuntimeError, subprocess.TimeoutExpired) as error:
            process.kill()
            log.seek(0)
            sys.stderr.write(log.read()[-4000:].decode("utf-8", "replace"))
            sys.exit(f"AppCDS 预训练失败:{error}")
    os.replace(fresh, target)
    # 归档真能用才算数:-Xshare:on 下加载不了会直接退出
    classpath = (boot / "java.args").read_text(encoding="utf-8").splitlines()[0].split()
    check = subprocess.run([java, "-Xshare:on", f"-XX:SharedArchiveFile={ARCHIVE}", *classpath, "-version"],
                           cwd=boot, capture_output=True, text=True)
    if check.returncode != 0:
        sys.exit(f"AppCDS 归档加载不了:{check.stdout}{check.stderr}")
    print(f"AppCDS 归档 {target.stat().st_size // 1048576} MB")


def main() -> None:
    boot = pathlib.Path(sys.argv[1]).resolve()
    java = str(pathlib.Path(sys.argv[2]).resolve())
    write_flat_classpath(boot)
    if "--no-train" not in sys.argv:
        train(boot, java)


if __name__ == "__main__":
    main()
