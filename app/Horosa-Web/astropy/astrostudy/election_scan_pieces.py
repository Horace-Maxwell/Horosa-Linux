# -*- coding: utf-8 -*-
"""天星择日·粗步长条件的取样点:每两个「可能变结果的时刻」之间都看一眼。

相位、接纳、月空、围攻、格局这类条件每小时看一次就够 —— 除非两件事挨得很近:月亮刚走出一颗星的容许度、
几分钟后又进了另一颗星的,中间那一小段每小时一次就跨过去了。把步长调细只是把漏掉的时段变窄,而且处处变慢。

这里换个办法:条件的结果只在它所依赖的连续量越过某条界线时才会变(两星距离到了容许度、星过了座界或度界、
宫头扫过一颗星 …)。连续量按小时(宫头按两分钟)成片取值,一次找出全部越界时刻,再在相邻两个越界时刻的正中各取一点。
这些点只决定「去哪里看」:看到的结果、区间的端点仍由原来的判定函数逐刻给出,所以界线多列几条无妨,漏列才会漏。
"""

import math

import numpy as np
import swisseph

from flatlib import aspects as _faspects

from astrostudy import election_scan_cores as cores, election_scan_grid as grid

HOUR = 1.0 / 24.0
PTOLEMAIC = (0.0, 60.0, 90.0, 120.0, 180.0)
_NODE = 0.25            # 星位表的节点间距(天)
_FINE = 2.0 / 1440.0    # 宫头、地平这类一天转一圈的量
_CHUNK = 6000           # 宫头那一批一次算多少个时刻


# ---------------------------------------------------------------------------
# 越界时刻
# ---------------------------------------------------------------------------

def _crossings(t, y, levels, period):
    """y 沿 t 连续;跨过 level + k·period 的时刻(两点之间按直线内插)。"""
    s = np.unique(np.asarray(levels, dtype=float) % period)
    count = np.floor(y / period) * len(s) + np.searchsorted(s, y % period, side='right')
    c0, c1 = count[:-1].astype(np.int64), count[1:].astype(np.int64)
    n = np.abs(c1 - c0)
    at = np.repeat(np.arange(len(n)), n)
    if not len(at):
        return at.astype(float)
    k = np.minimum(c0, c1)[at] + np.arange(len(at)) - np.repeat(np.cumsum(n) - n, n)
    level = (k // len(s)) * period + s[k % len(s)]
    dy = y[1:][at] - y[:-1][at]
    return t[:-1][at] + np.clip((level - y[:-1][at]) / dy, 0.0, 1.0) * (t[1:][at] - t[:-1][at])


def _flips(t, columns, jump=None):
    """各列变号的时刻。jump:两点之差超过它的是绕圈,不是越界。"""
    a, b = columns[:-1], columns[1:]
    hit = (a < 0.0) != (b < 0.0)
    if jump is not None:
        hit &= np.abs(b - a) < jump
    i, j = np.nonzero(hit)
    u, v = a[i, j], b[i, j]
    return t[i] + np.clip(u / np.where(u == v, 1.0, u - v), 0.0, 1.0) * (t[i + 1] - t[i])


class Track(object):
    """一段时间里各星的黄经(已解缠)与日速,按小时一列;同一棵条件树共用。"""

    def __init__(self, ctx, jd0, jd1):
        self.ctx = ctx
        n = max(2, int(math.ceil((jd1 - jd0) / HOUR)) + 1)
        self.t = np.linspace(jd0, jd1, n)
        self._lo = jd0 - 4.0 * _NODE
        self._nodes = [self._lo + k * _NODE for k in range(int(math.ceil((jd1 - self._lo) / _NODE)) + 6)]
        u = (self.t - self._lo) / _NODE
        self._base = np.floor(u).astype(np.int64)
        self._w = grid._weights(u - self._base)
        self._cols = {}
        off = [ctx.ayanamsa_deg(jd0), ctx.ayanamsa_deg(jd1)] if ctx.zodiacal else [0.0, 0.0]
        self.off = np.interp(self.t, [jd0, jd1], off)

    def col(self, key):
        """→ (黄经, 日速)"""
        if key not in self._cols:
            sid = self.ctx.swe_id(key)
            raw = np.array([swisseph.calc_ut(jd, sid, swisseph.FLG_SWIEPH | swisseph.FLG_SPEED)[0][:4] for jd in self._nodes])
            both = np.stack([np.unwrap(raw[:, 0], period=360.0), raw[:, 3]], axis=1)
            both = grid._interp(both, self._base, self._w)
            self._cols[key] = (both[:, 0], both[:, 1])
        return self._cols[key]

    # -- 各类界线 --
    def degrees(self, keys, cell):
        """星过整 cell 度(座界 30、度界 1;度界里含界与旬的分界)。"""
        return [_crossings(self.t, self.col(k)[0] - self.off, [0.0], cell) for k in keys]

    def distances(self, pairs, levels, lead=0.0):
        """两星黄经差到了 ±level。lead:用「lead 天以后」的差(入相 / 出相是拿前后两刻比出来的)。"""
        both = [x for v in levels for x in (v, -v)]
        out = []
        for a, b in pairs:
            d = self.col(a)[0] - self.col(b)[0]
            if lead:
                d = d + lead * (self.col(a)[1] - self.col(b)[1])
            out.append(_crossings(self.t, d, both, 360.0))
        return out

    def speeds(self, keys, levels):
        """日速过零(掉头)、到了某个快慢界。"""
        return [_flips(self.t, np.stack([self.col(k)[1] - s * v for v in levels.get(k, ()) for s in (1.0, -1.0)]
                                        + [self.col(k)[1]], axis=1)) for k in keys]

    def faster(self, pairs):
        """两星快慢易位。"""
        return [_flips(self.t, np.stack([np.abs(self.col(a)[1]) - np.abs(self.col(b)[1]) for a, b in pairs], axis=1))]

    def gap_to_aspect(self, a, b):
        """离最近的主相位还差几度。"""
        d = np.abs(cores._wrap180(self.col(a)[0] - self.col(b)[0]))
        return np.min(np.abs(d[:, None] - np.array(PTOLEMAIC)), axis=1)


def _track(ctx, jd0, jd1):
    key = ('track', jd0, jd1)
    if key not in ctx._grid:
        ctx._grid[key] = Track(ctx, jd0, jd1)
    return ctx._grid[key]


def pairs_of(keys):
    keys = list(keys)
    return [(a, b) for i, a in enumerate(keys) for b in keys[i + 1:]]


def aspect_orbs(a, b):
    """这一对星的容许度界线:随本次请求的容许度判据(星体轨 = 两颗星各自的轨;按相位名;整星座;整星座 + 半距和)。
    入相 / 出相与「正合」以 MAX_EXACT_ORB 分界,总要列。"""
    ea, eb = cores._eff_orb(a), cores._eff_orb(b)
    policy = _faspects._orbPolicy if isinstance(_faspects._orbPolicy, dict) else {}
    mode = policy.get('mode', 'perObject')
    if mode == 'byAspect':
        own = set(_faspects._BY_ASPECT_ORBS.values()) | {_faspects.MAX_MINOR_ASP_ORB}
    elif mode in ('wholeSign', 'wholeSignMoiety'):
        own = {0.5 * (ea + eb)}
    else:
        own = {ea, eb}
    return sorted(own | {_faspects.MAX_EXACT_ORB})


def around(angles, orbs):
    return sorted({abs(x + s * o) for x in angles for o in orbs for s in (1.0, -1.0)} | {float(x) for x in angles})


def nearer_aspect(track, keys):
    """谁先成相:两对星(共有一颗)各离自己的主相位还差几度,谁大谁小;以及月亮离成相的度数与出座前剩下的度数。
    那边的度数取两位小数再比,界线前后各放一分。"""
    gaps = {p: track.gap_to_aspect(*p) for p in pairs_of(keys)}
    names = list(gaps)
    columns = [gaps[p] - gaps[q] + d for i, p in enumerate(names) for q in names[i + 1:] if set(p) & set(q) for d in (-0.01, 0.0, 0.01)]
    left = 30.0 - (track.col('Moon')[0] - track.off) % 30.0
    columns += [gaps[p] - left for p in names if 'Moon' in p]
    return [_flips(track.t, np.stack(columns, axis=1))]


def moon_ahead(track, keys):
    """月亮往前走到各主相位精确点还要走几度(按两星此刻的速度算),与出座前剩下的度数相比。"""
    lon, speed = track.col('Moon')
    left = 30.0 - (lon - track.off) % 30.0
    columns = []
    for k in keys:
        if k == 'Moon':
            continue
        other, pace = track.col(k)
        rate = speed / np.maximum(speed - pace, 1e-6)
        orbs = [0.0] + aspect_orbs('Moon', k)
        for angle in PTOLEMAIC:
            for point in {angle, -angle}:
                arc = (other + point - lon) % 360.0
                columns.append(arc * rate - 30.0)
                columns += [(arc - o) * rate - left for o in orbs]
    return [_flips(track.t, np.stack(columns, axis=1), 90.0)]


# ---------------------------------------------------------------------------
# 宫头、地平:一天转一圈,两分钟取一次
# ---------------------------------------------------------------------------

def _house_cuts(ctx, jd0, jd1, keys, above=False):
    """宫头扫过星(含宫头前移那条线)、宫头过座界、星升落、昼夜易位。不适合成片求值时返回 None。"""
    sky = grid._sky(ctx, jd0, jd1)
    if sky is None:
        return None
    n = max(2, int(math.ceil((jd1 - jd0) / _FINE)) + 1)
    whole = np.linspace(jd0, jd1, n)
    advance = ctx.house_advance() or 0.0
    cuts = []
    try:
        for i in range(0, n - 1, _CHUNK):
            t = whole[i:i + _CHUNK + 1]
            f = grid.Frame(sky, t)
            asc, cusps, off = f.asc(), f.cusps(), f.off()
            lons = np.stack([f.lon(k) for k in keys], axis=1)
            gap = cores._wrap180(lons[:, :, None] - cusps[:, None, :]).reshape(len(t), -1)
            cuts.append(_flips(t, gap, 90.0))
            if advance > 0:
                cuts.append(_flips(t, gap + advance, 90.0))
            for c in range(12):
                cuts.append(_crossings(t, np.unwrap(cusps[:, c] - off, period=360.0), [0.0], 30.0))
            cuts.append(_crossings(t, np.unwrap(asc, period=360.0), [0.0], 30.0))
            high = ['Sun'] + ([k for k in keys if k != 'Sun'] if above else [])
            cuts.append(_flips(t, np.stack([f.sin_altitude(k) for k in high], axis=1)))
            sun = cores._wrap180(f.lon('Sun') - asc)
            cuts.append(_flips(t, np.stack([sun - 5.0, sun + 5.0], axis=1), 90.0))
    except grid.Refused:
        return None
    return cuts


# ---------------------------------------------------------------------------
# 出口
# ---------------------------------------------------------------------------

def probes(ctx, domain, keys, cell=None, pairs=(), levels=None, leads=(), speeds=None, faster=(), houses=(), above=False, more=None):
    """→ 升序取样时刻;星历取不到、或要看宫头而这一段不能成片求值时返回 None(调用方改用细步长)。
    cell:星过整几度;levels(a, b) → 两星距离的界线;leads:入相 / 出相比较用的提前量;more(track) → 其它界线。"""
    jd0, jd1 = domain
    if not jd1 > jd0:
        return []
    try:
        tr = _track(ctx, jd0, jd1)
        cuts = list(tr.degrees(keys, cell)) if cell else []
        for a, b in pairs:
            cuts += tr.distances([(a, b)], levels(a, b))
        for lead in leads:
            cuts += tr.distances(pairs, PTOLEMAIC, lead)
        if speeds is not None:
            cuts += tr.speeds(keys, speeds)
        if faster:
            cuts += tr.faster(faster)
        if more:
            cuts += more(tr)
    except swisseph.Error:
        return None
    if houses:
        turning = _house_cuts(ctx, jd0, jd1, list(houses), above)
        if turning is None:
            return None
        cuts += turning
    at = np.concatenate([np.asarray(c, dtype=float) for c in cuts] + [np.array([jd0, jd1])])
    at = np.unique(at[(at >= jd0) & (at <= jd1)])
    mid = 0.5 * (at[:-1] + at[1:])
    return [float(x) for x in mid[np.diff(at) > 1e-6]]
