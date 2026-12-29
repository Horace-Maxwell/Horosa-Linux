#!/usr/bin/env python3
"""坏网络服务器:按场景出错的 HTTP 服务器,和一个同样会出错的代理(HTTP CONNECT / 普通 HTTP / SOCKS5)。只用标准库,只听 127.0.0.1。

    python3 packaging/badnet/server.py --root <目录> [--port 0] [--proxy-port 0] [--cert <PEM>]

起来后往标准输出写一行 JSON:{"http": 端口, "proxy": 端口}。运行中用 HTTP 改场景、看统计:
    POST /__faults  {"cut_after": 20000000, …}   换成这一组(没写的恢复成不出错)
    GET  /__stats                                 {"requests": …, "body_bytes": …, "log": [...]}
两个端口共用一组场景;针对连接的几项(cut_after / stall / rate / down / down_after)对代理转发的 TCP 流同样生效,
所以不用改证书就能让真正的 https 下载断线。
"""
import argparse
import json
import os
import select
import socket
import ssl
import struct
import sys
import threading
import time
import urllib.parse

DEFAULTS = {
    "cut_after": 0,        # 每条连接传这么多正文就掐断
    "stall": 0,            # 接下来这么多条连接接上后一声不吭(请求照收,什么都不回)
    "stall_body": 0,       # 接下来这么多个响应发完头和 64 KB 就不再发
    "rate": 0,             # 全部连接合计每秒多少字节
    "down": "",            # refuse = 整个断网(接上就断);blackhole = 整个断网(接上不理)
    "down_after": 0,       # 正文总量到这么多就变成 down=refuse
    "range_status": [],    # 接下来的 Range 请求(起点 > 0)依次回这些状态码
    "status": [],          # 接下来的请求依次回这些状态码
    "ignore_range": False,  # 不认 Range,永远回 200 整个文件
    "corrupt": [],         # 这些位置的字节是坏的(一直坏)
    "corrupt_once": [],    # 这些位置的字节第一次发出去是坏的
    "wrong_total": False,  # Content-Range 的总长是错的
    "wrong_start": 0,      # 接下来这么多个 206 给的是别的位置的内容
    "redirect": False,     # 先 302 到带签名的临时地址
    "redirect_ttl": 0,     # 临时地址几秒后过期(回 403)
    "proxy_auth": "",      # 代理要求这个 user:password
}
CHUNK = 256 * 1024


class State:
    def __init__(self):
        self.lock = threading.Lock()
        self.faults = dict(DEFAULTS)
        self.live = set()
        self.reset_stats()
        self.rate_clock = [time.monotonic(), 0.0]

    def reset_stats(self):
        self.stats = {"requests": 0, "connections": 0, "body_bytes": 0, "cuts": 0, "slowest_read": 0.0, "proxy_connections": 0, "max_parallel": 0, "log": []}
        self.parallel = 0

    def set(self, faults):
        unknown = set(faults) - set(DEFAULTS)
        if unknown:
            raise ValueError(f"没有这些场景开关:{sorted(unknown)}")
        with self.lock:
            self.faults = {**DEFAULTS, **faults}
            down = self.faults["down"]
            live = list(self.live) if down == "refuse" else []
        for sock in live:
            hard_close(sock)

    def take(self, name):
        """计数型开关减一,列表型开关取第一个;用完了回 0 / None。"""
        with self.lock:
            value = self.faults[name]
            if isinstance(value, list):
                return value.pop(0) if value else None
            if value > 0:
                self.faults[name] = value - 1
            return value

    def note(self, entry):
        with self.lock:
            self.stats["log"].append(entry)
            del self.stats["log"][:-4000]

    def sent(self, count):
        with self.lock:
            self.stats["body_bytes"] += count
            limit = self.faults["down_after"]
            hit = limit and self.stats["body_bytes"] >= limit
            if hit:
                self.faults["down_after"] = 0
                self.faults["down"] = "refuse"
                live = list(self.live)
        if hit:
            for sock in live:
                hard_close(sock)

    def throttle(self, count):
        with self.lock:
            rate = self.faults["rate"]
            if not rate:
                return
            now = time.monotonic()
            start = max(self.rate_clock[0], now)
            self.rate_clock[0] = start + count / rate
            wait = self.rate_clock[0] - now
        time.sleep(max(0.0, wait))

    def chunk(self):
        rate = self.faults["rate"]
        return max(1024, min(CHUNK, rate // 20)) if rate else CHUNK


STATE = State()


def hard_close(sock):
    try:
        sock.shutdown(socket.SHUT_RDWR)
    except OSError:
        pass


def wait_until_up(sock):
    """整个断网、或这条连接轮到装死:占着不回,直到对方走人或场景变了。"""
    while True:
        readable, _, _ = select.select([sock], [], [], 0.5)
        if readable:
            try:
                if not sock.recv(65536):
                    return
            except OSError:
                return


class Handler:
    def __init__(self, sock, root):
        self.sock = sock
        self.root = root
        self.sent_here = 0
        self.buffer = b""

    def read_head(self):
        while b"\r\n\r\n" not in self.buffer:
            data = self.sock.recv(65536)
            if not data:
                return None
            self.buffer += data
        head, self.buffer = self.buffer.split(b"\r\n\r\n", 1)
        lines = head.decode("latin-1").split("\r\n")
        headers = {}
        for line in lines[1:]:
            key, _, value = line.partition(":")
            headers[key.strip().lower()] = value.strip()
        return lines[0].split(" "), headers

    def reply(self, status, headers=(), body=b""):
        lines = [f"HTTP/1.1 {status} X", f"Content-Length: {len(body)}", *headers, "", ""]
        self.sock.sendall("\r\n".join(lines).encode("latin-1") + body)

    def serve(self):
        while True:
            head = self.read_head()
            if head is None:
                return
            (method, target, *_), headers = head
            if target.startswith("/__"):
                with STATE.lock:
                    STATE.live.discard(self.sock)  # 发命令的这条不参与断网
                self.control(method, target, headers)
                continue
            down = STATE.faults["down"]
            if down == "refuse":
                return
            if down == "blackhole" or STATE.take("stall"):
                STATE.note({"t": time.time(), "silent": target})
                wait_until_up(self.sock)
                return
            if not self.file(method, target, headers):
                return

    def control(self, method, target, headers):
        length = int(headers.get("content-length") or 0)
        while len(self.buffer) < length:
            self.buffer += self.sock.recv(65536)
        body, self.buffer = self.buffer[:length], self.buffer[length:]
        if target == "/__faults" and method == "POST":
            STATE.set(json.loads(body or b"{}"))
            self.reply(200, body=b"{}")
        elif target == "/__reset":
            with STATE.lock:
                STATE.reset_stats()
            self.reply(200, body=b"{}")
        else:
            with STATE.lock:
                body = json.dumps({**STATE.stats, "faults": STATE.faults}).encode()
            self.reply(200, ["Content-Type: application/json"], body)

    def file(self, method, target, headers):
        faults = STATE.faults
        with STATE.lock:
            STATE.stats["requests"] += 1
        parts = urllib.parse.urlsplit(target)
        query = urllib.parse.parse_qs(parts.query)
        name = urllib.parse.unquote(parts.path).lstrip("/")
        entry = {"t": time.time(), "path": parts.path, "range": headers.get("range", "")}
        STATE.note(entry)
        if faults["redirect"] and not name.startswith("cdn/"):
            entry["status"] = 302
            host = headers.get("host", "127.0.0.1")
            self.reply(302, [f"Location: http://{host}/cdn/{urllib.parse.quote(name)}?at={time.time():.3f}"])
            return True
        if name.startswith("cdn/"):
            name = name[4:]
            ttl = faults["redirect_ttl"]
            if ttl and time.time() - float(query.get("at", ["0"])[0]) > ttl:
                entry["status"] = 403
                self.reply(403, body=b"expired")
                return True
        path = os.path.normpath(os.path.join(self.root, name))
        if not path.startswith(os.path.normpath(self.root) + os.sep) or not os.path.isfile(path):
            entry["status"] = 404
            self.reply(404, body=b"not found")
            return True
        total = os.path.getsize(path)
        start, end, status = 0, total - 1, 200
        asked = headers.get("range", "")
        if asked.startswith("bytes=") and not faults["ignore_range"]:
            first, _, last = asked[6:].partition("-")
            start = int(first)
            end = min(int(last) if last else total - 1, total - 1)
            status = 206
            if start >= total:
                entry["status"] = 416
                self.reply(416, [f"Content-Range: bytes */{total}"])
                return True
        forced = STATE.take("status") or (STATE.take("range_status") if start > 0 else None)
        if forced:
            entry["status"] = forced
            self.reply(forced, body=b"bad network")
            return True
        entry["status"] = status
        read_from = start
        if status == 206 and faults["wrong_start"] and STATE.take("wrong_start"):
            read_from = max(0, start - 4096) if start else min(4096, total - 1)
            end = read_from + (end - start)
            start = read_from
        stat = os.stat(path)
        lines = [f"HTTP/1.1 {status} X", f"Content-Length: {end - start + 1}", "Accept-Ranges: bytes",
                 f'ETag: "{stat.st_mtime_ns:x}-{total:x}"', "Content-Type: application/octet-stream"]
        if status == 206:
            lines.append(f"Content-Range: bytes {start}-{end}/{total + 7 if faults['wrong_total'] else total}")
        self.sock.sendall(("\r\n".join(lines) + "\r\n\r\n").encode())
        if method == "HEAD":
            return True
        stall_body = bool(faults["stall_body"]) and bool(STATE.take("stall_body"))
        with STATE.lock:
            STATE.parallel += 1
            STATE.stats["max_parallel"] = max(STATE.stats["max_parallel"], STATE.parallel)
        try:
            return self.body(path, read_from, end - start + 1, stall_body, entry)
        finally:
            with STATE.lock:
                STATE.parallel -= 1

    def body(self, path, offset, left, stall_body, entry):
        entry["sent"] = 0
        with open(path, "rb") as source:
            source.seek(offset)
            while left > 0:
                size = min(left, STATE.chunk())
                limit = STATE.faults["cut_after"]
                if limit:
                    size = min(size, limit - self.sent_here)
                    if size <= 0:
                        with STATE.lock:
                            STATE.stats["cuts"] += 1
                        return False
                if stall_body:
                    if entry["sent"] >= 65536:
                        wait_until_up(self.sock)
                        return False
                    size = min(size, 65536)
                began = time.monotonic()
                data = self.damage(source.read(size), offset)
                STATE.stats["slowest_read"] = max(STATE.stats["slowest_read"], time.monotonic() - began)
                STATE.throttle(len(data))
                self.sock.sendall(data)
                offset += len(data)
                left -= len(data)
                self.sent_here += len(data)
                entry["sent"] += len(data)
                STATE.sent(len(data))
        return True

    @staticmethod
    def damage(data, offset):
        faults = STATE.faults
        if not faults["corrupt"] and not faults["corrupt_once"]:
            return data
        data = bytearray(data)
        with STATE.lock:
            for name in ("corrupt", "corrupt_once"):
                for at in list(faults[name]):
                    if offset <= at < offset + len(data):
                        data[at - offset] ^= 0xFF
                        if name == "corrupt_once":
                            faults[name].remove(at)
        return bytes(data)


def reach(host, port):
    """代理去连目标;.test 结尾的名字(直连解析不了)都算本机。"""
    return socket.create_connection(("127.0.0.1" if host.endswith(".test") else host, port), 15)


def pump(client, upstream, counted):
    """两头转发;下行按场景限速、掐断。"""
    sent = 0
    while True:
        readable, _, _ = select.select([client, upstream], [], [], 30)
        if STATE.faults["down"] == "refuse":
            return
        if STATE.faults["down"] == "blackhole":
            time.sleep(0.2)
            continue
        for sock in readable:
            data = sock.recv(STATE.chunk())
            if not data:
                return
            if sock is client:
                upstream.sendall(data)
                continue
            limit = STATE.faults["cut_after"]
            if limit and sent >= limit:
                with STATE.lock:
                    STATE.stats["cuts"] += 1
                return
            STATE.throttle(len(data))
            client.sendall(data)
            sent += len(data)
            if counted:
                STATE.sent(len(data))


def serve_proxy(sock):
    down = STATE.faults["down"]
    if down == "refuse":
        return
    if down == "blackhole" or STATE.take("stall"):
        wait_until_up(sock)
        return
    with STATE.lock:
        STATE.stats["proxy_connections"] += 1
    first = sock.recv(1, socket.MSG_PEEK)
    if first == b"\x05":
        serve_socks5(sock)
        return
    handler = Handler(sock, "/nonexistent")
    head = handler.read_head()
    if head is None:
        return
    (method, target, *_), headers = head
    need = STATE.faults["proxy_auth"]
    if need:
        import base64
        want = "Basic " + base64.b64encode(need.encode()).decode()
        if headers.get("proxy-authorization") != want:
            STATE.note({"t": time.time(), "proxy": target, "status": 407})
            handler.reply(407, ['Proxy-Authenticate: Basic realm="badnet"'])
            return
    STATE.note({"t": time.time(), "proxy": target, "method": method})
    if method == "CONNECT":
        host, _, port = target.rpartition(":")
        with reach(host.strip("[]"), int(port)) as upstream:
            sock.sendall(b"HTTP/1.1 200 OK\r\n\r\n")
            pump(sock, upstream, not host.endswith(".test"))  # 到本机的那些,上面的服务器自己会数
        return
    # 普通 HTTP:改成对源站的请求原样转过去
    parts = urllib.parse.urlsplit(target)
    if not parts.hostname:
        handler.reply(400)
        return
    path = urllib.parse.urlunsplit(("", "", parts.path or "/", parts.query, ""))
    lines = [f"{method} {path} HTTP/1.1"]
    lines += [f"{k}: {v}" for k, v in headers.items() if not k.startswith("proxy-") and k != "connection"]
    lines += ["Connection: close", "", ""]
    with reach(parts.hostname, parts.port or 80) as upstream:
        upstream.sendall("\r\n".join(lines).encode("latin-1") + handler.buffer)
        pump(sock, upstream, False)


def serve_socks5(sock):
    def exactly(count):
        data = b""
        while len(data) < count:
            more = sock.recv(count - len(data))
            if not more:
                raise OSError("closed")
            data += more
        return data

    _, count = exactly(2)
    exactly(count)
    sock.sendall(b"\x05\x00")
    _, command, _, kind = exactly(4)
    if kind == 1:
        host = socket.inet_ntoa(exactly(4))
    elif kind == 3:
        host = exactly(exactly(1)[0]).decode()
    else:
        host = socket.inet_ntop(socket.AF_INET6, exactly(16))
    port = struct.unpack("!H", exactly(2))[0]
    STATE.note({"t": time.time(), "proxy": f"{host}:{port}", "method": "SOCKS5"})
    if command != 1:
        return
    with reach(host, port) as upstream:
        sock.sendall(b"\x05\x00\x00\x01" + b"\x00" * 6)
        pump(sock, upstream, not host.endswith(".test"))


def listen(port, serve, tls=None):
    server = socket.socket()
    server.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    # 发送缓冲开小些:「服务器发了多少」才接近「对方收了多少」
    server.setsockopt(socket.SOL_SOCKET, socket.SO_SNDBUF, 128 * 1024)
    server.bind(("127.0.0.1", port))
    server.listen(128)

    def run(sock):
        with STATE.lock:
            STATE.live.add(sock)
            STATE.stats["connections"] += 1
        try:
            if tls:
                with STATE.lock:
                    STATE.live.discard(sock)
                sock = tls.wrap_socket(sock, server_side=True)
                with STATE.lock:
                    STATE.live.add(sock)
            serve(sock)
        except (OSError, ValueError):
            pass
        finally:
            with STATE.lock:
                STATE.live.discard(sock)
            hard_close(sock)
            sock.close()

    def loop():
        while True:
            sock, _ = server.accept()
            threading.Thread(target=run, args=(sock,), daemon=True).start()

    threading.Thread(target=loop, daemon=True).start()
    return server.getsockname()[1]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", required=True)
    parser.add_argument("--port", type=int, default=0)
    parser.add_argument("--proxy-port", type=int, default=0)
    parser.add_argument("--cert", help="PEM(证书加私钥);给了就多开一个 https 端口")
    args = parser.parse_args()
    http = listen(args.port, lambda sock: Handler(sock, args.root).serve())
    proxy = listen(args.proxy_port, serve_proxy)
    ports = {"http": http, "proxy": proxy}
    if args.cert:
        tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        tls.load_cert_chain(args.cert)
        ports["https"] = listen(0, lambda sock: Handler(sock, args.root).serve(), tls)
    print(json.dumps(ports), flush=True)
    try:
        sys.stdin.read()  # 父进程没了就跟着退
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
