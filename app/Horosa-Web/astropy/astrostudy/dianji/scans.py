"""影印本页图:只认库里登记过的维基共享资源(Wikimedia Commons)文件;按页取缩略图,缓存在本机。

- 库里每本书的 ``scans`` 列着它的影印文件(文件名 + 页数 + 用途:primary = 只有影印本的书的正文,collation = 有文字的书的对校本)。
  只认登记过的文件名与页码范围,别的一律拒(不做任意网址的转发)。
- 维基共享资源对多页 PDF / DjVu 提供逐页缩略图;正式地址经 imageinfo 接口取(``iiurlparam=page{页}-{宽}px``)。
  同一份文件各页的地址只差页码:一份文件一种宽度只问一次接口,别的页照那个地址换页码(换出来的取不到才再问)。
  不自己从头拼主机名与参数(``thumb_url`` 那种拼法会被限流,只留作离线测试)。
- 两条道:读者点的那一页走一条,提前取的(``ahead``)走另一条,互不挡;每条道一次一个请求、连接开着接着用(省掉每页一次握手)。
  合起来至多两个并行请求,守维基媒体的取用规矩。同一页同时被两边要,只取一次。
  宽只取 960 / 1280 / 1920 三档(维基媒体的标准缩略图宽,非标准宽会被拒;也好让缓存复用)。
- 缓存在 ``~/Library/Caches/Horosa/dianji_scans``(``HOROSA_DATA_DIR`` 给出时放它下面);第二次翻同一页不联网。
"""

from __future__ import annotations

import hashlib
import http.client
import json
import os
import ssl
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Optional

from . import db

WIDTHS = (960, 1280, 1920)   # 维基媒体只认标准缩略图宽(非标准宽直接拒)
IDLE_MAX = 30.0   # 连接闲置过这么多秒就换新的:睡眠、换网络以后旧连接已经断了却没人告诉,拿来用要等到超时才知道
UA = "HorosaDianji/1.0 (desktop classics reader; facsimile page viewer)"
_LOCK = threading.Lock()
_ALLOWED: Optional[dict[str, int]] = None
_ALLOWED_PATH: Optional[str] = None


def _ssl_context():
    """桌面运行时自带的 Python 没有系统证书目录,裸 urlopen 打 https 必报 CERTIFICATE_VERIFY_FAILED(桌面运行时的通病):
    优先用运行时自带 certifi 的 CA 包,取不到再退回系统默认。"""
    try:
        import certifi
        return ssl.create_default_context(cafile=certifi.where())
    except Exception:  # noqa: BLE001
        try:
            return ssl.create_default_context()
        except Exception:  # noqa: BLE001
            return None


_SSL_CTX = _ssl_context()


class ScanError(Exception):
    """code:dianji.scan.unknown_file / dianji.scan.bad_page / dianji.scan.offline / dianji.scan.upstream / dianji.scan.busy(来源限速)"""


def cache_root() -> str:
    base = os.environ.get("HOROSA_DATA_DIR")
    linux = None
    if not base:
        # Linux:缓存放 $XDG_CACHE_HOME(缺省 ~/.cache)/Horosa,不照 macOS 写 ~/Library/Caches(见 figures._linux_home_dir)
        from .figures import _linux_home_dir

        linux = _linux_home_dir("XDG_CACHE_HOME", ".cache", ("Library", "Caches"), "dianji_scans")
        home = os.path.expanduser("~")
        base = os.path.join(home, "Library", "Caches", "Horosa") if home and home != "~" else "/tmp"
    p = linux or os.path.join(base, "dianji_scans")
    try:
        os.makedirs(p, exist_ok=True)
    except Exception:  # noqa: BLE001
        p = "/tmp"
    return p


def allowed_files() -> dict[str, int]:
    """库里登记过的影印文件 → 页数(库换了就重读)。"""
    global _ALLOWED, _ALLOWED_PATH
    path = db.db_path()
    if _ALLOWED is not None and _ALLOWED_PATH == path:
        return _ALLOWED
    with _LOCK:
        out: dict[str, int] = {}
        for r in db.conn().execute("SELECT scans FROM book WHERE scans != '[]'"):
            for s in json.loads(r["scans"] or "[]"):
                if s.get("file"):
                    out[s["file"]] = int(s.get("pages") or 1)
        _ALLOWED, _ALLOWED_PATH = out, path
        return out


def reset_for_tests() -> None:
    global _ALLOWED, _ALLOWED_PATH
    with _LOCK:
        _ALLOWED, _ALLOWED_PATH = None, None
    _TEMPLATES.clear()


def snap_width(w) -> int:
    try:
        w = int(w)
    except (TypeError, ValueError):
        return WIDTHS[1]
    return min(WIDTHS, key=lambda x: abs(x - w))


def thumb_url(file: str, page: int, width: int) -> str:
    name = file.replace(" ", "_")
    h = hashlib.md5(name.encode("utf-8")).hexdigest()
    q = urllib.parse.quote(name)
    if name.lower().endswith((".pdf", ".djvu", ".tif", ".tiff")):
        return f"https://upload.wikimedia.org/wikipedia/commons/thumb/{h[0]}/{h[:2]}/{q}/page{page}-{width}px-{q}.jpg"
    return f"https://upload.wikimedia.org/wikipedia/commons/thumb/{h[0]}/{h[:2]}/{q}/{width}px-{q}"


def page_image(file: str, page, width=1280, fetch=None, ahead: bool = False) -> tuple[bytes, str]:
    """一页影印图(JPEG 字节, MIME)。fetch(url) -> bytes 可替换(测试用);ahead = 提前取(还没翻到)。"""
    files = allowed_files()
    if file not in files:
        raise ScanError("dianji.scan.unknown_file")
    try:
        page = int(page)
    except (TypeError, ValueError):
        raise ScanError("dianji.scan.bad_page")
    if page < 1 or page > files[file]:
        raise ScanError("dianji.scan.bad_page")
    width = snap_width(width)
    key = hashlib.sha1(file.encode("utf-8")).hexdigest()[:20]
    cached = os.path.join(cache_root(), f"{key}-{page}-{width}.jpg")
    got = _read_cached(cached)
    if got:
        return got
    if fetch:
        return _store(cached, _fetch_page(file, page, width, fetch, ahead))
    if ahead:
        # 提前取的先在这里排队,轮到了才登记「正在取」:还没轮到的不登记,读者翻到那一页就直接取,不必跟着排
        with _AHEAD_TURN:
            return _read_cached(cached) or _fetch_once(cached, file, page, width, True)
    return _fetch_once(cached, file, page, width, False)


def _fetch_once(cached: str, file: str, page: int, width: int, ahead: bool) -> tuple[bytes, str]:
    """同一页正在取着(另一条道上):等它,不再取一遍;它没取成就自己取。"""
    with _FLY_LOCK:
        other = _FLYING.get(cached)
        mine = None
        if other is None:
            mine = _FLYING[cached] = threading.Event()
    if other is not None:
        other.wait(20)
        got = _read_cached(cached)
        if got:
            return got
        return _store(cached, _fetch_page(file, page, width, None, ahead))
    try:
        return _store(cached, _fetch_page(file, page, width, None, ahead))
    finally:
        with _FLY_LOCK:
            _FLYING.pop(cached, None)
        mine.set()


_FLYING: dict[str, threading.Event] = {}
_FLY_LOCK = threading.Lock()
_AHEAD_TURN = threading.Lock()


def _read_cached(cached: str):
    if not (os.path.exists(cached) and os.path.getsize(cached) > 0):
        return None
    with open(cached, "rb") as f:
        got = f.read()
    mime = _image_mime(got)
    if mime:
        return got, mime
    try:
        os.remove(cached)   # 坏缓存(不是图)丢掉重取
    except OSError:
        pass
    return None


def _fetch_page(file: str, page: int, width: int, fetch, ahead: bool) -> bytes:
    try:
        if fetch:
            return fetch(thumb_url(file, page, width))
        lane = _AHEAD if ahead else _FRONT
        url, known = _page_url(file, page, width, lane)
        try:
            return lane.get(url)
        except urllib.error.HTTPError:
            if not known:
                raise
            # 照模板换页码的地址不对(来源改了地址写法):忘掉模板,问一次这一页的正式地址
            _TEMPLATES.pop((file, width), None)
            return lane.get(_page_url(file, page, width, lane)[0])
    except urllib.error.HTTPError as e:
        raise ScanError("dianji.scan.upstream") from e
    except (urllib.error.URLError, http.client.HTTPException, OSError, TimeoutError) as e:
        raise ScanError("dianji.scan.offline") from e
    except (ValueError, UnicodeDecodeError) as e:   # 接口回的不是合法 JSON(维护页 / 网关错误页)
        raise ScanError("dianji.scan.upstream") from e


def _store(cached: str, data: bytes) -> tuple[bytes, str]:
    mime = _image_mime(data)
    if not mime:   # 回来的不是图(错误页 / 空):不缓存
        raise ScanError("dianji.scan.upstream")
    tmp = f"{cached}.{threading.get_ident()}.part"
    try:
        with open(tmp, "wb") as f:
            f.write(data)
        os.replace(tmp, cached)
    except OSError:
        pass
    return data, mime


def _image_mime(data) -> str:
    """按文件头认图:JPEG / PNG;别的(HTML 错误页等)回空。"""
    if not data:
        return ""
    if data[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    return ""


class _Lane:
    """往维基媒体的一条道:一次一个请求;直连时连接开着重复用,系统设了代理就照旧走 urllib(它认系统代理)。"""

    def __init__(self) -> None:
        self.lock = threading.Lock()
        self.conns: dict[str, http.client.HTTPSConnection] = {}
        self.used: dict[str, float] = {}   # 每条连接上回用完的时刻

    def get(self, url: str) -> bytes:
        """遇 429 / 503 按 Retry-After(至多 5 秒)等一次再试。"""
        for attempt in range(2):
            with self.lock:
                status, headers, body = self._once(url)
            if status == 200:
                return body
            if status in (429, 503):
                if attempt == 0:
                    ra = headers.get("retry-after") or ""
                    time.sleep(min(5.0, float(ra)) if ra.replace(".", "", 1).isdigit() else 2.0)
                    continue
                raise ScanError("dianji.scan.busy")
            raise urllib.error.HTTPError(url, status, "upstream", None, None)
        raise ScanError("dianji.scan.busy")

    def _once(self, url: str) -> tuple[int, dict, bytes]:
        parts = urllib.parse.urlsplit(url)
        if parts.scheme != "https" or _proxied(parts.hostname or ""):
            return _urllib_get(url)
        path = parts.path + (f"?{parts.query}" if parts.query else "")
        for fresh in (False, True):
            conn = self.conns.get(parts.netloc)
            if conn is not None and _steady_seconds() - self.used.get(parts.netloc, 0.0) > IDLE_MAX:
                conn.close()
                conn = None
            if conn is None:
                conn = self.conns[parts.netloc] = http.client.HTTPSConnection(parts.netloc, timeout=30, context=_SSL_CTX)
                fresh = True
            try:
                conn.request("GET", path, headers={"User-Agent": UA})
                rsp = conn.getresponse()
                body = rsp.read()
                headers = {k.lower(): v for k, v in rsp.getheaders()}
                self.used[parts.netloc] = _steady_seconds()
                if rsp.status in (301, 302, 303, 307, 308):
                    return _urllib_get(url)   # 改了地方:交给会跟跳转的
                return rsp.status, headers, body
            except (http.client.HTTPException, OSError):
                conn.close()
                self.conns.pop(parts.netloc, None)
                if fresh:   # 新开的连接也不通 = 真连不上;旧连接被对方关了就换一条再试
                    raise
        raise OSError("unreachable")


def _steady_seconds() -> float:
    """只往前走的秒数,机器睡着的那段也算(time.monotonic 在 macOS 上睡着时不走)。"""
    return time.clock_gettime(time.CLOCK_MONOTONIC)


def _proxied(host: str) -> bool:
    try:
        return bool(urllib.request.getproxies().get("https")) and not urllib.request.proxy_bypass(host)
    except Exception:  # noqa: BLE001
        return True


def _urllib_get(url: str) -> tuple[int, dict, bytes]:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=30, context=_SSL_CTX) as r:
            return r.status, {k.lower(): v for k, v in r.headers.items()}, r.read()
    except urllib.error.HTTPError as e:
        return e.code, {k.lower(): v for k, v in (e.headers.items() if e.headers else [])}, b""


_FRONT = _Lane()   # 读者点的那一页
_AHEAD = _Lane()   # 提前取的
_TEMPLATES: dict[tuple[str, int], tuple[str, int]] = {}   # (文件, 宽) → (某一页的正式地址, 那是第几页)


def _page_url(file: str, page: int, width: int, lane: _Lane) -> tuple[str, bool]:
    """这一页的地址 + 是不是照同一份文件别的页换页码来的。"""
    known = _TEMPLATES.get((file, width))
    if known:
        url, at = known
        if at == page:
            return url, True
        head = f"/page{at}-{width}px-"
        if url.count(head) == 1:
            return url.replace(head, f"/page{page}-{width}px-"), True
    q = urllib.parse.urlencode({"action": "query", "format": "json", "titles": "File:" + file, "prop": "imageinfo",
                                "iiprop": "url", "iiurlwidth": width, "iiurlparam": f"page{page}-{width}px"})
    data = json.loads(lane.get("https://commons.wikimedia.org/w/api.php?" + q).decode("utf-8"))
    for pg in ((data.get("query") or {}).get("pages") or {}).values():
        ii = (pg.get("imageinfo") or [{}])[0]
        if ii.get("thumburl"):
            _TEMPLATES[(file, width)] = (ii["thumburl"], page)
            return ii["thumburl"], False
    raise urllib.error.HTTPError("", 404, "no thumb", None, None)
