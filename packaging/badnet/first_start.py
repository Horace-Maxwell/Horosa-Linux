#!/usr/bin/env python3
"""坏网络下的首次启动:真的起一份星阙(打包出来的程序,换成能指到测试地址的那份可执行文件),看它能不能把运行环境下完、装好、打开。

    python3 packaging/badnet/first_start.py --app <可执行文件> --runtime <horosa-runtime-linux-*.tar.gz> [--only 场景,场景] [--report 结果.json]

需要 Xvfb、dbus-run-session;代理一项还要 gsettings 与 GNOME 的代理设置模块(glib-networking)。每个场景用全新的家目录。
判据写在每个场景里;任一不过就退出 1。--expect-old:只记录表现,不判(拿旧版本做对照用)。
"""
import argparse
import collections
import json
import re
import os
import pathlib
import shutil
import signal
import subprocess
import sys
import tempfile
import time

from harness import App, Net, Watch

MB = 1_000_000
SCENARIOS = {}


def scenario(name, title):
    def add(run):
        SCENARIOS[name] = (title, run)
        return run
    return add


class Case:
    def __init__(self, options, name):
        self.options, self.name = options, name
        self.home = pathlib.Path(tempfile.mkdtemp(prefix=f"hb-{name}-", dir=options.work))
        self.net = options.net
        self.total = options.runtime.stat().st_size
        self.apps = []
        self.facts = {}
        self.problems = []

    def app(self, base=None, **more):
        env = {"HOROSA_UPDATE_BASE_OVERRIDE": base or self.net.base, "XDG_CURRENT_DESKTOP": "GNOME", **more.pop("env", {})}
        app = App(self.options.app, self.home, env=env, **more)
        self.apps.append(app)
        return app

    def need(self, ok, problem):
        if not ok:
            self.problems.append(problem)
        return ok

    def finish(self, app, watch, timeout):
        """等装好并打开;记下多传了多少、有没有倒退。"""
        done = app.wait(app.painted, timeout, watch)
        sent = self.net.stats()["body_bytes"]
        self.facts.update({"下完并打开": done, "用时秒": round(time.time() - app.started), "服务器发出": f"{sent / self.total:.2f} 倍",
                           "倒退过": f"{watch.dropped // MB} MB"})
        reasons = collections.Counter(re.findall(r"连接 \d+ 出错:([^(;:]+)", app.download_log()))
        if reasons:
            self.facts["重连的原因"] = dict(reasons)
        # 测试机自己的磁盘卡住,也会让连接「没有数据」
        if self.net.stats()["slowest_read"] > 3:
            self.facts["服务器读盘最久"] = f"{self.net.stats()['slowest_read']:.0f} 秒"
        for gap in app.idle_gaps():
            self.facts.setdefault("启动时空等", []).append(gap)
        return done

    def close(self):
        for app in self.apps:
            if app.process:
                app.kill()
        shutil.rmtree(self.home, ignore_errors=True)


@scenario("normal", "网络正常")
def normal(case):
    app = case.app().start()
    case.need(case.finish(app, Watch(app), 240), "没有打开")


@scenario("cut20", "每条连接传 20 MB 就断(全程断 34 次)")
def cut20(case):
    case.net.faults(cut_after=20 * MB)
    app = case.app().start()
    watch = Watch(app)
    case.need(case.finish(app, watch, 300), "没有下完")
    case.facts["断线次数"] = case.net.stats()["cuts"]
    case.need(case.net.stats()["body_bytes"] <= case.total * 1.05, "多传超过 5%")
    case.need(watch.dropped == 0, "已下载的倒退过")


@scenario("cut8", "每条连接传 8 MB 就断(全程断 80 多次)")
def cut8(case):
    case.net.faults(cut_after=8 * MB)
    app = case.app().start()
    watch = Watch(app)
    case.need(case.finish(app, watch, 420), "没有下完")
    case.facts["断线次数"] = case.net.stats()["cuts"]
    case.need(case.net.stats()["cuts"] >= 30, "断线不到 30 次,场景没跑成")
    case.need(watch.dropped == 0, "已下载的倒退过")


@scenario("silent", "4 条连接接上后一声不吭")
def silent(case):
    case.net.faults(stall=4)
    app = case.app().start()
    watch = Watch(app)
    app.wait(lambda: app.progress() > 0 or app.installed(), case.options.patience, watch)
    first = round(time.time() - app.started)
    case.facts["多久开始有数据"] = f"{first} 秒" if app.progress() or app.installed() else f"{first} 秒还没有"
    case.need(first <= 45, "没有及时换掉装死的连接")
    if app.progress() or app.installed():
        case.need(case.finish(app, watch, 240), "没有下完")


@scenario("offline", "下到 30% 整个断网 → 看到提示 → 退出 → 重开 → 恢复网络")
def offline(case):
    case.net.faults(down_after=int(case.total * 0.3))
    app = case.app().start()
    watch = Watch(app)
    app.wait(lambda: case.net.stats()["faults"]["down"] == "refuse", 60, watch)
    app.wait(lambda: app.gave_up(), case.options.give_up, watch)
    kept = app.progress()
    case.facts["断网后留下"] = f"{kept / case.total:.0%}"
    if case.options.shots:
        app.shot(case.options.shots / f"offline-{'old' if case.options.expect_old else 'new'}.png")
    app.kill(signal.SIGTERM)
    before = app.progress()
    case.net.reset()
    app = case.app().start()
    watch = Watch(app)
    ok = case.finish(app, watch, 240)
    sent = case.net.stats()["body_bytes"]
    case.facts["重开后又下了"] = f"{sent / case.total:.0%}"
    case.need(ok, "重开后没有下完")
    case.need(before >= case.total * 0.25, "断网后没有留下已下载的")
    case.need(sent <= case.total - before + 0.05 * case.total, "重开后没有从原处继续")


@scenario("screens", "断网时四种语言的画面(重新连接、没下完)")
def screens(case):
    case.net.faults(down_after=60 * MB)
    apps = {}
    for lang in ("zh_CN", "zh_TW", "en_US", "ja_JP"):
        home = case.home / lang
        apps[lang] = App(case.options.app, home, lang=f"{lang}.UTF-8", env={"HOROSA_UPDATE_BASE_OVERRIDE": case.net.base}).start()
        case.apps.append(apps[lang])
    time.sleep(15)
    for state in ("reconnect", "failed"):
        for lang, app in apps.items():
            if state == "failed":
                case.need(app.wait(app.gave_up, case.options.give_up), f"{lang} 没有报出来")
                time.sleep(1)
            if case.options.shots:
                app.shot(case.options.shots / f"{state}-{lang}.png")


@scenario("kill9", "下载中 kill -9,重开")
def kill9(case):
    case.net.faults(rate=60 * MB)
    app = case.app().start()
    watch = Watch(app)
    app.wait(lambda: case.net.stats()["body_bytes"] > case.total * 0.6, 120, watch)
    app.kill()
    kept = app.progress()
    case.facts["被杀时留下"] = f"{kept / case.total:.0%}"
    case.net.reset()
    app = case.app().start()
    ok = case.finish(app, Watch(app), 240)
    sent = case.net.stats()["body_bytes"]
    case.facts["重开后又下了"] = f"{sent / case.total:.0%}"
    case.need(ok, "重开后没有下完")
    case.need(kept > 0 and sent <= case.total - kept + 0.05 * case.total, "重开后没有从原处继续")


@scenario("resume503", "续传时回一次 503、一次 403(同时连接会断)")
def resume503(case):
    case.net.faults(cut_after=150 * MB, range_status=[503, 403])
    app = case.app().start()
    watch = Watch(app)
    ok = case.finish(app, watch, 240)
    case.need(ok, "没有下完")
    case.need(watch.dropped == 0, "已下载的丢了")
    case.need(case.net.stats()["body_bytes"] <= case.total * 1.05, "多传超过 5%")


@scenario("norange", "服务器忽略 Range")
def norange(case):
    case.net.faults(ignore_range=True)
    app = case.app().start()
    watch = Watch(app)
    case.need(case.finish(app, watch, 240), "没有下完")


@scenario("corrupt", "文件内容被改了一个字节")
def corrupt(case):
    case.net.faults(corrupt=[case.total // 2])
    app = case.app().start()
    app.wait(lambda: app.installed() or app.gave_up(), 150)
    case.facts["装上了被改过的文件"] = app.installed()
    case.need(not app.installed(), "解压前没有识别出来")
    case.facts["服务器发出"] = f"{case.net.stats()['body_bytes'] / case.total:.2f} 倍"
    if case.options.shots:
        app.shot(case.options.shots / f"corrupt-{'old' if case.options.expect_old else 'new'}.png")


def through_proxy(case, settings="", patience=None, **more):
    """测试地址直连解析不了,只有走了代理才下得到。"""
    app = case.app(base=case.net.behind_proxy, before=settings, **more).start()
    ok = case.finish(app, Watch(app), patience or case.options.patience)
    case.facts["经过代理的连接"] = case.net.stats()["proxy_connections"]
    case.need(ok, "没有下完")
    local = [e for e in case.net.stats()["log"] if e.get("proxy", "").startswith(("127.", "localhost", "[::1", "::1"))]
    case.need(not local, f"本机请求进了代理:{local[:2]}")
    return app


def gnome_proxy(port, *kinds, ignore=""):
    lines = ["gsettings set org.gnome.system.proxy mode manual"]
    for kind in kinds:
        lines += [f"gsettings set org.gnome.system.proxy.{kind} host 127.0.0.1", f"gsettings set org.gnome.system.proxy.{kind} port {port}"]
    if ignore:
        lines.append(f'gsettings set org.gnome.system.proxy ignore-hosts "{ignore}"')
    return "; ".join(lines)


@scenario("proxy", "代理只配在桌面设置里(GNOME),直连不通")
def proxy(case):
    through_proxy(case, gnome_proxy(case.net.proxy, "http", "https"))


@scenario("proxyall", "同上,而且没有把本机排除在外")
def proxyall(case):
    through_proxy(case, gnome_proxy(case.net.proxy, "http", "https", ignore="[]"))


@scenario("proxysocks", "桌面设置里只配了 SOCKS 代理")
def proxysocks(case):
    through_proxy(case, gnome_proxy(case.net.proxy, "socks"))


@scenario("proxykde", "代理配在 KDE 的设置里")
def proxykde(case):
    config = case.home / ".config/kioslaverc"
    config.parent.mkdir(parents=True)
    config.write_text(f"[Proxy Settings]\nProxyType=1\nhttpProxy=http://127.0.0.1 {case.net.proxy}\nhttpsProxy=http://127.0.0.1 {case.net.proxy}\n")
    through_proxy(case, env={"XDG_CURRENT_DESKTOP": "KDE"})


@scenario("proxyenv", "代理配在环境变量里")
def proxyenv(case):
    through_proxy(case, env={"http_proxy": f"http://127.0.0.1:{case.net.proxy}"})


@scenario("slow", "限速到 100 KB/s 三分半钟(超过判定断网的三分钟),再放开")
def slow(case):
    case.net.faults(rate=100_000)
    app = case.app().start()
    watch = Watch(app)
    app.wait(lambda: app.gave_up(), 210, watch)
    case.facts["慢速期间下了"] = f"{case.net.stats()['body_bytes'] / MB:.0f} MB"
    case.need(not app.gave_up(), "因为慢就放弃了")
    case.net.faults()
    case.need(case.finish(app, watch, 240), "没有下完")
    case.need(watch.dropped == 0, "已下载的倒退过")


@scenario("disk", "磁盘不够")
def disk(case):
    shim = case.home / "small_disk.so"
    source = """#define _GNU_SOURCE
#include <dlfcn.h>
#include <sys/statvfs.h>
int statvfs64(const char *p, struct statvfs64 *out) {
  int r = ((int (*)(const char *, struct statvfs64 *))dlsym(RTLD_NEXT, "statvfs64"))(p, out);
  out->f_bavail = 900000000ULL / out->f_frsize; return r; }
int statvfs(const char *p, struct statvfs *out) { return statvfs64(p, (struct statvfs64 *)out); }
"""
    subprocess.run(["cc", "-shared", "-fPIC", "-D_LARGEFILE64_SOURCE", "-xc", "-", "-o", str(shim), "-ldl"], input=source, text=True, check=True)
    app = case.app(env={"HOROSA_BADNET_PRELOAD": str(shim)}).start()
    told = app.wait(lambda: "DiskFull" in app.download_log(), 40)
    case.facts["服务器发出"] = f"{case.net.stats()['body_bytes'] / MB:.1f} MB"
    case.need(told, "没有说磁盘不够")
    case.need(case.net.stats()["body_bytes"] < 2 * MB, "先下了才说")
    if case.options.shots:
        time.sleep(1)
        app.shot(case.options.shots / "disk.png")


def install_old(case):
    """放好上一版的运行环境(发布页上原来的归档)。"""
    target = case.home / ".local/share/com.horacedong.horosa/runtime"
    target.mkdir(parents=True)
    subprocess.run(["tar", "-xzf", str(case.options.old_runtime), "-C", str(target)], check=True)
    (target / "runtime-payload").rename(target / "current")


def confirm(case, app):
    """「替换前确认」停在那里等人:按回车(焦点在「替换并继续」上),直到服务器又开始发数据。"""
    before = case.net.stats()["body_bytes"]
    going = lambda: app.painted() or case.net.stats()["body_bytes"] > before + MB
    app.wait(going, 60, lambda: app.press("Return"), every=1.5)


def upgraded(case, app):
    wanted = case.options.asset["version"]
    got = json.loads((app.current / "runtime-manifest.json").read_text())["version"]
    case.need(got == wanted, f"装的是 {got},不是 {wanted}")


@scenario("upgrade", "已有上一版的运行环境,换新版")
def upgrade(case):
    install_old(case)
    app = case.app().start()
    confirm(case, app)
    case.need(app.wait(app.painted, 240), "没有打开")
    if case.options.shots:
        app.shot(case.options.shots / "upgrade.png")
    sent = case.net.stats()["body_bytes"]
    case.facts.update({"下了": f"{sent / MB:.0f} MB", "整包": f"{case.total / MB:.0f} MB", "用时秒": round(time.time() - app.started)})
    upgraded(case, app)
    case.need(sent < case.total * 0.4, "没有少下")


def pieces_kept(app):
    """变了的那些段,记在断点文件里或重开时接着用的有多少。"""
    state = next(app.downloads.glob("*.pieces.part.json"), None)
    if state:
        return sum(end - start for start, end in json.loads(state.read_text())["done"])
    return max((int(n) for n in re.findall(r"\.pieces;.*?已有 (\d+)", app.download_log())), default=0)


@scenario("upgradebad", "换新版时每 8 MB 断一次,中途 kill -9 一次")
def upgradebad(case):
    install_old(case)
    case.net.faults(cut_after=8 * MB, rate=2 * MB)
    app = case.app().start()
    confirm(case, app)
    app.wait(lambda: pieces_kept(app) > 0, 60)
    app.kill()
    case.net.faults(cut_after=8 * MB)
    app = case.app().start()
    confirm(case, app)
    case.need(app.wait(app.painted, 240), "没有打开")
    sent = case.net.stats()["body_bytes"]
    kept = pieces_kept(app)
    case.facts.update({"下了": f"{sent / MB:.0f} MB", "断线次数": case.net.stats()["cuts"], "重开时留着": f"{kept / MB:.0f} MB"})
    case.need(kept > 0, "被杀以后从头来了")
    upgraded(case, app)
    case.need(sent < case.total * 0.4, "改下整包了")


@scenario("handmade", "完全没有网络,放好自己下好的文件")
def handmade(case):
    case.net.faults(down="refuse")
    app = case.app()
    app.downloads.mkdir(parents=True)
    shutil.copyfile(case.options.runtime, app.downloads / case.options.runtime.name)
    app.start()
    case.need(case.finish(app, Watch(app), case.options.patience), "没有装好")
    case.need(not (app.downloads / case.options.runtime.name).exists(), "装好以后,数据目录里还留着整包")


@scenario("choose", "完全没有网络,在失败的画面上选别处已下好的文件")
def choose(case):
    case.net.faults(status=[404] * 50)
    app = case.app().start()
    case.need(app.wait(app.gave_up, 60), "没有报出来")
    file = case.home / "elsewhere/我下好的 runtime.tar.gz"
    file.parent.mkdir()
    shutil.copyfile(case.options.runtime, file)
    time.sleep(1)
    app.press("Tab", "Tab", "space")
    time.sleep(3)
    app.press("slash")  # 焦点给对话框,开出输入路径的那一栏
    time.sleep(1)
    app.xdotool("type", "--delay", "30", str(file)[1:])
    time.sleep(1)
    if case.options.shots:
        app.shot(case.options.shots / "choose.png")
    app.xdotool("key", "Return")
    case.need(app.wait(app.painted, 60), "没有装好")
    case.need(file.exists(), "把用户自己的文件删了")
    case.facts["服务器发出"] = f"{case.net.stats()['body_bytes'] / MB:.1f} MB"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--app", required=True, type=pathlib.Path)
    parser.add_argument("--runtime", required=True, type=pathlib.Path)
    parser.add_argument("--old-runtime", type=pathlib.Path, help="上一版发布的运行环境归档;给了才跑升级的场景")
    parser.add_argument("--only", default="")
    parser.add_argument("--skip", default="")
    parser.add_argument("--work", type=pathlib.Path, default=pathlib.Path(tempfile.gettempdir()))
    parser.add_argument("--shots", type=pathlib.Path)
    parser.add_argument("--report", type=pathlib.Path)
    parser.add_argument("--expect-old", action="store_true")
    parser.add_argument("--patience", type=int, default=120, help="有些场景在旧版本上永远等不到,最多等这么久")
    parser.add_argument("--give-up", type=int, default=240)
    options = parser.parse_args()
    options.app, options.runtime = options.app.absolute(), options.runtime.absolute()
    if options.shots:
        options.shots.mkdir(parents=True, exist_ok=True)
    asset = options.runtime.with_name("runtime_asset.json")
    options.asset = json.loads(asset.read_text()) if asset.exists() else {}
    skip = set(options.skip.split(",")) | (set() if options.old_runtime else {"upgrade", "upgradebad"})
    names = [n for n in options.only.split(",") if n] or [n for n in SCENARIOS if n not in skip]
    options.net = Net(options.runtime.parent)
    report, failed = {}, []
    for name in names:
        title, run = SCENARIOS[name]
        options.net.reset()
        case = Case(options, name)
        try:
            run(case)
        finally:
            if case.problems and os.environ.get("HOROSA_BADNET_KEEP"):
                print("留着:", case.home, flush=True)
                case.apps, _ = [], [app.kill() for app in case.apps if app.process]
            else:
                case.close()
        passed = not case.problems
        report[name] = {"title": title, "ok": passed, "problems": case.problems, "facts": case.facts}
        print(f"[{'过' if passed else '不过'}] {title}:{json.dumps(case.facts, ensure_ascii=False)}"
              + (f"  ← {';'.join(case.problems)}" if case.problems else ""), flush=True)
        if not passed:
            failed.append(name)
    options.net.close()
    if options.report:
        options.report.write_text(json.dumps(report, ensure_ascii=False, indent=1))
    sys.exit(1 if failed and not options.expect_old else 0)


if __name__ == "__main__":
    main()
