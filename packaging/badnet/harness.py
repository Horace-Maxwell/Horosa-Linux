"""坏网络检查共用的零件:起停 server.py、在隔离环境(自己的家目录 / 显示器 / 会话总线)里起真正打包出来的星阙。"""
import json
import os
import pathlib
import shutil
import signal
import subprocess
import sys
import tempfile
import time
import urllib.request

HERE = pathlib.Path(__file__).resolve().parent
APP_ID = "com.horacedong.horosa"
DIRECT = urllib.request.build_opener(urllib.request.ProxyHandler({}))


class Net:
    """一台坏网络服务器(见 server.py)。"""

    def __init__(self, root, cert=None):
        command = [sys.executable, str(HERE / "server.py"), "--root", str(root), *(["--cert", str(cert)] if cert else [])]
        self.process = subprocess.Popen(command, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        ports = json.loads(self.process.stdout.readline())
        self.http, self.proxy, self.https = ports["http"], ports["proxy"], ports.get("https")
        self.base = f"http://127.0.0.1:{self.http}"
        # 直连解析不了、只有经代理才到得了的地址(server.py 的代理把 .test 都接到本机)
        self.behind_proxy = f"http://horosa-badnet.test:{self.http}"

    def call(self, path, data=None):
        body = None if data is None else json.dumps(data).encode()
        with DIRECT.open(urllib.request.Request(self.base + path, body), timeout=10) as reply:
            return json.loads(reply.read())

    def faults(self, **faults):
        self.call("/__faults", faults)

    def reset(self, **faults):
        self.call("/__reset", {})
        self.faults(**faults)

    def stats(self):
        return self.call("/__stats")

    def close(self):
        self.process.stdin.close()
        try:
            self.process.wait(5)
        except subprocess.TimeoutExpired:
            self.process.kill()


def progress_bytes(downloads):
    """下载目录里已经落盘、下次能接着用的字节数。"""
    best = 0
    for path in downloads.glob("*"):
        try:
            if path.name.endswith(".part.json"):
                state = json.loads(path.read_text())
                best += sum(end - start for start, end in state["done"])
            elif path.name.endswith(".part") and not path.with_name(path.name + ".json").exists():
                best += path.stat().st_size if path.with_name(path.name + ".meta").exists() else 0
            elif path.name.endswith(".tar.gz"):
                best += path.stat().st_size
        except (OSError, ValueError, KeyError):
            pass
    return best


class App:
    """一份装好的星阙,跑在自己的家目录、Xvfb 与会话总线里;进程都在同一个进程组,收得干净。"""

    display = 100 + os.getpid() % 500 * 20

    def __init__(self, binary, home, lang="zh_CN.UTF-8", env=None, before="", args=()):
        App.display += 1
        self.binary, self.home, self.lang = str(binary), pathlib.Path(home), lang
        self.env, self.before, self.args = dict(env or {}), before, list(args)
        self.number = App.display
        self.data = self.home / ".local/share" / APP_ID
        self.downloads = self.data / "downloads"
        self.current = self.data / "runtime/current"
        self.process = None

    def start(self):
        self.home.mkdir(parents=True, exist_ok=True)
        self.runtime_dir = tempfile.mkdtemp(prefix="hrs-run-")
        os.chmod(self.runtime_dir, 0o700)
        env = {"PATH": os.environ["PATH"], "HOME": str(self.home), "USER": "horosa", "LOGNAME": "horosa", "LANG": self.lang,
               "DISPLAY": f":{self.number}", "XDG_RUNTIME_DIR": self.runtime_dir, "GDK_BACKEND": "x11",
               "LIBGL_ALWAYS_SOFTWARE": "1", "WEBKIT_DISABLE_COMPOSITING_MODE": "1",
               "WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS": "1", **self.env}
        # 只给星阙本身用、不给 Xvfb 与会话总线
        only = f'export LD_PRELOAD={env.pop("HOROSA_BADNET_PRELOAD")}\n' if "HOROSA_BADNET_PRELOAD" in env else ""
        script = (f'Xvfb :{self.number} -screen 0 1440x900x24 -nolisten tcp -noreset >"$HOME/xvfb.log" 2>&1 & '
                  f'for i in $(seq 1 100); do [ -e /tmp/.X11-unix/X{self.number} ] && break; sleep 0.05; done; '
                  f'exec dbus-run-session -- bash -c \'{self.before}\n{only}exec "$0" "$@"\' "$@"')
        self.log = open(self.home / "app.log", "ab")
        self.started = time.time()
        self.process = subprocess.Popen(["bash", "-c", script, "app", self.binary, *self.args], env=env, cwd=self.home,
                                        stdin=subprocess.DEVNULL, stdout=self.log, stderr=subprocess.STDOUT, start_new_session=True)
        return self

    def pids(self):
        """家目录归这份测试所有的进程(后端脚本自己开了会话,不在同一个进程组里)。"""
        found, want = [], f"HOME={self.home}".encode()
        for proc in pathlib.Path("/proc").iterdir():
            if proc.name.isdigit():
                try:
                    if want in (proc / "environ").read_bytes().split(b"\0"):
                        found.append(int(proc.name))
                except OSError:
                    pass
        return found

    def shell_pid(self):
        for pid in self.pids():
            try:
                if pathlib.Path(f"/proc/{pid}/comm").read_text().startswith("horosa-desktop-"):
                    return pid
            except OSError:
                pass
        return None

    def kill(self, sig=signal.SIGKILL):
        """kill -9 桌面壳(像断电一样没有机会收尾),或 SIGTERM 正常退出;剩下的测试进程随后收走。"""
        pid = self.shell_pid()
        if pid:
            os.kill(pid, sig)
        if sig != signal.SIGKILL:
            deadline = time.time() + 20
            while self.shell_pid() and time.time() < deadline:
                time.sleep(0.1)
        time.sleep(0.3)
        for left in self.pids():
            try:
                os.kill(left, signal.SIGKILL)
            except OSError:
                pass
        if self.process:
            self.process.wait(20)
            self.process = None
        pathlib.Path(f"/tmp/.X11-unix/X{self.number}").unlink(missing_ok=True)
        pathlib.Path(f"/tmp/.X{self.number}-lock").unlink(missing_ok=True)
        shutil.rmtree(self.runtime_dir, ignore_errors=True)

    def progress(self):
        return progress_bytes(self.downloads)

    def installed(self):
        return (self.current / "runtime-manifest.json").exists()

    def marks(self):
        names = []
        for ledger in sorted(self.data.glob("logs/r*/horosa-startup-ledger.jsonl")):
            if ledger.stat().st_mtime + 1 < self.started:
                continue
            for line in ledger.read_text(errors="replace").splitlines():
                try:
                    names.append(json.loads(line).get("mark") or json.loads(line).get("name") or "")
                except ValueError:
                    pass
        return names

    def painted(self):
        return any("web.first_chart_paint" in path.read_text(errors="replace")
                   for path in self.data.glob("logs/r*/horosa-startup-ledger.jsonl")
                   if path.stat().st_mtime + 1 >= self.started)

    def idle_gaps(self, limit=10_000):
        """从界面服务起来到画出第一张盘,相邻两步空等超过 limit 毫秒的(并打出账本和后端日志)。"""
        gaps = []
        for path in self.data.glob("logs/r*/horosa-startup-ledger.jsonl"):
            steps = [json.loads(line) for line in path.read_text(errors="replace").splitlines() if line.startswith("{")]
            steps = sorted((s for s in steps if "t_ms" in s), key=lambda s: s["t_ms"])
            names = [s["seg"] for s in steps]
            if "rust.static_server_up" not in names or "web.first_chart_paint" not in names:
                continue
            steps = steps[names.index("rust.static_server_up"):names.index("web.first_chart_paint") + 1]
            for one, two in zip(steps, steps[1:]):
                if two["t_ms"] - one["t_ms"] > limit:
                    gaps.append(f"{one['seg']} → {two['seg']} {(two['t_ms'] - one['t_ms']) / 1000:.0f} 秒")
            if gaps:
                print("\n".join(json.dumps(s, ensure_ascii=False)[:400] for s in steps))
                for log in sorted(path.parent.rglob("*.log")):
                    print(f"── {log.relative_to(self.data)}\n" + "\n".join(log.read_text(errors="replace").splitlines()[-60:]), flush=True)
        return gaps

    def download_log(self):
        path = self.data / "logs/download.log"
        return path.read_text(errors="replace") if path.exists() else ""

    def press(self, *keys):
        """给星阙最前面的窗口发按键(没有窗口管理器,先把焦点给它)。"""
        found = self.xdotool("search", "--onlyvisible", "--class", "horosa").split()
        for window in found[-1:]:
            self.xdotool("windowfocus", "--sync", window, "key", *keys)

    def xdotool(self, *args):
        env = {**os.environ, "DISPLAY": f":{self.number}"}
        return subprocess.run(["xdotool", *args], env=env, capture_output=True, text=True).stdout

    def gave_up(self):
        """运行环境的下载停下来报错了(更新清单那几次小下载不算)。"""
        return any("give-up" in line and "horosa-runtime-" in line for line in self.download_log().splitlines())

    def shot(self, target):
        """整屏截图(PNG)。"""
        code = ("import gi,sys; gi.require_version('Gdk','3.0'); from gi.repository import Gdk; w=Gdk.get_default_root_window(); "
                "Gdk.pixbuf_get_from_window(w,0,0,w.get_width(),w.get_height()).savev(sys.argv[1],'png',[],[])")
        env = {**os.environ, "DISPLAY": f":{self.number}", "GDK_BACKEND": "x11"}
        env.pop("WAYLAND_DISPLAY", None)
        subprocess.run(["python3", "-c", code, str(target)], env=env, check=False)

    def wait(self, done, timeout, tick=None, every=0.25):
        deadline = time.time() + timeout
        while time.time() < deadline:
            if tick:
                tick()
            if done():
                return True
            time.sleep(every)
        return False


class Watch:
    """盯着落盘的进度:有没有倒退过。"""

    def __init__(self, app):
        self.app, self.peak, self.dropped, self.samples = app, 0, 0, []

    def __call__(self):
        if self.app.installed():
            return
        now = self.app.progress()
        self.samples.append((round(time.time() - self.app.started, 1), now))
        if now < self.peak:
            self.dropped = max(self.dropped, self.peak - now)
        self.peak = max(self.peak, now)
