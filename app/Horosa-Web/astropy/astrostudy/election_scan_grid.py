# -*- coding: utf-8 -*-
"""天星择日·细步长条件的成片求值。

涉及上升、宫位、昼夜、希腊点的条件每两分钟就要看一次,一个月两万多个时刻。逐刻起算时,绝大部分时间花在重算
几乎没动的行星位置上。这里先把这段时间的行星位置、黄赤交角、恒星时、岁差取成等距的表,整段时刻一次插值、整片判定。

结果与逐刻判定逐位相同,靠四条:
  · 插值只用来判「离界线还远」的时刻:任何一次比较离界线不到 MARGIN,那一刻就交回原来的判定函数重算;
  · 表上不够光滑的地方(行星贴着日面走时的光线偏折、历算式换段)不插值,那几个小时逐刻取星历原值;
  · 开工前抽几个时刻与逐刻起算的数对一遍;对不上、极圈内、星历范围之外,整段退回逐刻判定;
  · 取哪些时刻(步长、二分、何时收住)与逐刻判定是同一套,区间边界因此一位不差,统计里的取样数也相同。

判定函数本身仍以 election_scan / election_scan_ext 里逐刻的那一份为准;这里的写法与它一一对应,
tests/test_election_scan_grid.py 用随机口径逐点对拍。
"""

import numpy as np
import swisseph

import flatlib.ephem.swe as fswe
from flatlib import const as fconst
from flatlib.dignities import essential

from astrostudy import election_scan_cores as cores

# 星历数据本身按约千分之一角秒取整、分段拼接,段与段之间有 3e-7 度以内的小台阶,插值跟不出台阶;
# 八阶差分的千分之一不超过 TABLE_TOL 时,连台阶在内的误差不超过 7e-7 度;六十度以上的高纬,上升对恒星时更敏感,
# 实测不超过 1e-6 度。MARGIN 取它的三倍。
MARGIN = 3e-6          # 离界线不到这么多度的时刻交回逐刻判定
SPEED_MARGIN = 1e-5    # 日速(度/日)的同一条线:台阶在速度上更明显
TABLE_TOL = 5e-8       # 表上某一格的差分超过它,这一格不插值
SPEED_TOL = 2.5e-7
CHECK_TOL = 1e-6       # 抽查时刻与逐刻起算的差的上限
NODE_DAYS = 0.25       # 位置表的节点间距
NODE_ARMC = 0.5        # 宫头表的节点间距(赤经度)
MIN_POINTS = 240       # 时刻太少不值得建表
SIDEREAL_RATE = 360.98564736629   # 恒星时日速(只用来把恒星时压成缓变量,取值不影响结果)

SEVEN = cores.SEVEN
IDX = {pid: i for i, pid in enumerate(SEVEN)}

# 第一宫头就是上升(同一个数,不是各算各的)的分宫制。子午线制在赤道上、Krusinski 与 APC 在任何纬度也落在上升上,
# 但那是另算出来的,末位时等时不等,不在此列。
ASC_IS_FIRST_CUSP = frozenset((b'A', b'B', b'C', b'F', b'J', b'K', b'L', b'O', b'P', b'Q', b'R', b'T'))

# 用了几个时刻、其中几个交回逐刻判定、几次整段退回(测试据此看住「成片」没有失效)
STATS = {'grid': 0, 'exact': 0, 'refused': 0}


class Refused(Exception):
    """这一段不适合成片求值,退回逐刻判定。"""


# ---------------------------------------------------------------------------
# 等距表 + 八点插值
# ---------------------------------------------------------------------------

_OFFSETS = np.arange(-3, 5)
_DENOM = np.array([np.prod([float(j - k) for k in _OFFSETS if k != j]) for j in _OFFSETS])


def _weights(s):
    """s ∈ [0,1):相对左节点的小数位置 → 八个节点(-3..4)的拉格朗日权重,形状 (8, n)。"""
    d = [s - float(k) for k in _OFFSETS]
    left = [np.ones_like(s)]
    for x in d[:-1]:
        left.append(left[-1] * x)
    right = [np.ones_like(s)]
    for x in d[:0:-1]:
        right.append(right[-1] * x)
    right.reverse()
    return [a * b / c for a, b, c in zip(left, right, _DENOM)]


def _interp(table, base, weights):
    """table: (节点, 列);base: 左节点下标。返回 (n, 列)。"""
    out = weights[0][:, None] * table.take(base - 3, axis=0)
    for k in range(1, 8):
        out += weights[k][:, None] * table.take(base + k - 3, axis=0)
    return out


def _roughness(arr):
    """八点插值的误差约为八阶差分的千分之一;遇到台阶、折角时差分立刻变大。"""
    if not np.all(np.isfinite(arr)):
        raise Refused('table has holes')
    return 0.0011 * np.abs(np.diff(arr, n=8, axis=0))


def _unwrap(arr):
    return np.unwrap(arr, period=360.0, axis=0)


def _south(kind, v):
    """南交点 = 北交点的对点(与逐刻起算同式):黄经加 180 度,黄纬、赤纬取反,速度相同。星历没有南交点这一条。"""
    if kind == 'lon':
        return v + 180.0
    return -v if kind in ('lat', 'decl') else v


class Sky(object):
    """一段时间内的缓变量表(节点每 NODE_DAYS 天一个),按需逐列建。"""

    def __init__(self, ctx, jd0, jd1):
        if abs(ctx.lat) >= fswe.POLAR_MC_LAT:
            raise Refused('polar')
        if ctx.hsys_code in (b'I', b'i'):
            raise Refused('houses need the sun')
        self.ctx = ctx
        self.lo = jd0 - 4.0 * NODE_DAYS
        count = int(np.ceil((jd1 - self.lo) / NODE_DAYS)) + 6
        self.nodes = [float(self.lo + k * NODE_DAYS) for k in range(count)]
        self._raw = {}
        self._cols = {}
        self._houses = None
        self.asc_is_first = ctx.hsys_code in ASC_IS_FIRST_CUSP

    # -- 各列的取值:与逐刻起算同一个出口 --
    def _planet(self, key):
        rec = self._raw.get(key)
        if rec is None:
            sid = self.ctx.swe_id(key)
            flag = swisseph.FLG_SWIEPH | swisseph.FLG_SPEED
            rec = self._raw[key] = np.array([swisseph.calc_ut(jd, sid, flag)[0][:4] for jd in self.nodes])
        return rec

    def value(self, name, jd):
        """某一刻的原值(表上不够光滑处直接取它)。"""
        kind, _, key = name.partition(':')
        if key == 'South Node':
            return _south(kind, self.value(kind + ':North Node', jd))
        if kind in ('lon', 'lat', 'speed'):
            res = swisseph.calc_ut(jd, self.ctx.swe_id(key), swisseph.FLG_SWIEPH | swisseph.FLG_SPEED)[0]
            return res[{'lon': 0, 'lat': 1, 'speed': 3}[kind]]
        if kind == 'decl':
            return swisseph.calc_ut(jd, self.ctx.swe_id(key),
                                    swisseph.FLG_SWIEPH | swisseph.FLG_SPEED | swisseph.FLG_EQUATORIAL)[0][1]
        if kind == 'eps':
            return fswe.trueObliquity(jd)
        if kind == 'sid':
            return (swisseph.sidtime(jd) * 15.0 - SIDEREAL_RATE * (jd - self.lo)) % 360.0
        if kind == 'off':
            return self.ctx.ayanamsa_deg(jd)
        if kind == 'chartoff':
            return _chart_offset(self.ctx, jd)
        raise KeyError(name)

    def column(self, name):
        """→ (节点值, 各左节点那一格是否不够光滑)。"""
        col = self._cols.get(name)
        if col is None:
            kind, _, key = name.partition(':')
            if key == 'South Node':
                arr, rough = self.column(kind + ':North Node')
                col = self._cols[name] = (_south(kind, arr), rough)
                return col
            try:
                if kind in ('lon', 'lat', 'speed'):
                    arr = self._planet(key)[:, {'lon': 0, 'lat': 1, 'speed': 3}[kind]]
                else:
                    arr = np.array([self.value(name, jd) for jd in self.nodes])
            except swisseph.Error:
                raise Refused('outside the ephemeris')
            if kind in ('lon', 'sid', 'off', 'chartoff'):
                arr = _unwrap(arr)
            # 左节点 i 的那一格用到节点 i-3..i+4,盖住它的八阶差分有两段
            steep = _roughness(arr) > (SPEED_TOL if kind == 'speed' else TABLE_TOL)
            rough = np.zeros(len(arr), dtype=bool)
            rough[3:-5] |= steep
            rough[4:-4] |= steep
            if key == 'North Node' and self.ctx.node_swe == swisseph.TRUE_NODE:
                rough[:] = True   # 真交点自带 1e-5 度的抖动,一律取原值
            self._spot_check(name, arr, rough)
            col = self._cols[name] = (arr, rough)
        return col

    def _spot_check(self, name, arr, rough):
        """抽三个时刻与星历原值对一遍;对不上的列整列取原值。"""
        at = np.array([4.37, 0.5 * len(arr) + 0.21, len(arr) - 5.43])
        base = np.floor(at).astype(np.int64)
        got = _interp(arr[:, None], base, _weights(at - base))[:, 0]
        for i, u in enumerate(at):
            if not rough[base[i]]:
                want = self.value(name, float(self.lo + u * NODE_DAYS))
                if abs(cores._wrap180(got[i] - want)) > (SPEED_MARGIN / 3.0 if name.startswith('speed') else CHECK_TOL):
                    rough[:] = True
                    return

    def houses(self):
        if self._houses is None:
            self._houses = HouseTable(self.ctx, self.column('eps')[0])
        return self._houses


def _chart_offset(ctx, jd):
    """整盘(flatlib Chart)恒星制所减的岁差:与该盘同一个岁差语境。"""
    if not ctx.zodiacal:
        return 0.0
    from flatlib.chart import _SiderealContext
    with _SiderealContext(ctx.sid_mode):
        return fswe.tropicalOffset(jd, swisseph.FLG_SWIEPH | swisseph.FLG_SIDEREAL)


class HouseTable(object):
    """宫头 / 上升 / 天顶只随赤经中天、纬度、黄赤交角变:赤经转一圈取成等距表,交角在本段的小范围内取三档二次插值。"""

    def __init__(self, ctx, eps):
        self.whole = ctx.hsys_code == b'W'
        self.lo, self.hi = float(eps.min()), float(eps.max())
        self.half = 0.5 * (self.hi - self.lo)
        self.mid = self.lo + self.half
        spacing = NODE_ARMC
        while True:
            try:
                self._fill(ctx, spacing)
                return
            except Refused:
                spacing *= 0.5
                if spacing < 0.12:
                    raise

    def _sample(self, ctx, spacing, eps):
        n = int(round(360.0 / spacing))
        rows = []
        try:
            for k in range(-3, n + 5):
                cusps, ascmc = swisseph.houses_armc((k * spacing) % 360.0, ctx.lat, eps, ctx.hsys_code)
                rows.append(ascmc[:2] if self.whole else tuple(ascmc[:2]) + tuple(cusps[:12]))
        except swisseph.Error:
            raise Refused('houses undefined')
        arr = _unwrap(np.array(rows))
        if _roughness(arr).max() > TABLE_TOL:
            raise Refused('houses not smooth')
        return arr

    def _fill(self, ctx, spacing):
        self.spacing = spacing
        self.a = self._sample(ctx, spacing, self.mid)
        self.b = self.c = None
        if self.half > 1e-10:
            low, high = (self._sample(ctx, spacing, e) for e in (self.lo, self.hi))
            for arr in (low, high):
                arr -= 360.0 * np.round((arr[:1] - self.a[:1]) / 360.0)
            self.b = 0.5 * (high - low)
            c = 0.5 * (high + low) - self.a
            if np.abs(self.b).max() > 1.0:
                raise Refused('houses jump with the obliquity')
            if np.abs(c).max() > 1e-10:
                self.c = c

    def at(self, armc, eps):
        """→ (n, 2 或 14):上升、天顶、十二宫头,已归到 0..360。"""
        u = armc / self.spacing + 3.0
        base = np.floor(u).astype(np.int64)
        w = _weights(u - base)
        out = _interp(self.a, base, w)
        if self.b is not None:
            x = ((eps - self.mid) / self.half)[:, None]
            out += x * _interp(self.b, base, w)
            if self.c is not None:
                out += x * x * _interp(self.c, base, w)
        return out % 360.0


# ---------------------------------------------------------------------------
# 一批时刻
# ---------------------------------------------------------------------------

class Frame(object):
    """一批时刻的行星 / 四轴 / 宫头数组,算过的留着给同一棵条件树的别的条件用。"""

    def __init__(self, sky, t):
        self.sky = sky
        self.ctx = sky.ctx
        self.t = t
        self.n = len(t)
        self._col = {}
        self._memo = {}
        u = (t - sky.lo) / NODE_DAYS
        self._base = np.floor(u).astype(np.int64)
        self._w = _weights(u - self._base)

    def need(self, *names):
        """一次把几列都插出来。"""
        miss = [n for n in names if n not in self._col]
        if miss:
            cols = [self.sky.column(n) for n in miss]
            out = _interp(np.stack([c[0] for c in cols], axis=1), self._base, self._w)
            for i, n in enumerate(miss):
                v = out[:, i]
                for k in np.nonzero(cols[i][1][self._base])[0]:
                    v[k] = self.sky.value(n, float(self.t[k]))
                self._col[n] = v % 360.0 if n.startswith('lon') else v
        return [self._col[n] for n in names]

    def memo(self, key, fn):
        v = self._memo.get(key)
        if v is None:
            v = self._memo[key] = fn()
        return v

    def lon(self, key):
        if key == 'South Node':
            return self.memo('south', lambda: (self.lon('North Node') + 180.0) % 360.0)
        return self.need('lon:' + key)[0]

    def lons(self):
        """七政黄经 (n, 7)。"""
        return self.memo('lons', lambda: np.stack(self.need(*['lon:' + p for p in SEVEN]), axis=1))

    def off(self):
        return self.need('off')[0] if self.ctx.zodiacal else 0.0

    def eps(self):
        return self.need('eps')[0]

    def armc(self):
        return self.memo('armc', lambda: (self.need('sid')[0] + SIDEREAL_RATE * (self.t - self.sky.lo)
                                          + self.ctx.lon) % 360.0)

    def axes(self):
        return self.memo('axes', lambda: self.sky.houses().at(self.armc(), self.eps()))

    def asc(self):
        return self.axes()[:, 0]

    def mc(self):
        return self.axes()[:, 1]

    def cusps(self):
        """十二宫头 (n, 12)。整宫制 = 上升所在座起逐座。"""
        def build():
            if not self.sky.houses().whole:
                return self.axes()[:, 2:]
            first = np.floor(self.asc() / 30.0) % 12.0
            return ((first[:, None] + np.arange(12.0)) % 12.0) * 30.0
        return self.memo('cusps', build)

    def horizon(self, key):
        """地平坐标所需的 (赤纬, 时角)(弧度)。黄纬照算。"""
        def build():
            lon, lat, eps = self.need('lon:' + key, 'lat:' + key, 'eps')
            l, b, e = np.radians(lon), np.radians(lat), np.radians(eps)
            decl = np.arcsin(np.sin(b) * np.cos(e) + np.cos(b) * np.sin(e) * np.sin(l))
            ra = np.arctan2(np.sin(l) * np.cos(b) * np.cos(e) - np.sin(b) * np.sin(e), np.cos(b) * np.cos(l))
            return decl, np.radians(self.armc()) - ra
        return self.memo('hor:' + key, build)

    def sin_altitude(self, key):
        def build():
            decl, ha = self.horizon(key)
            phi = np.radians(self.ctx.lat)
            return np.sin(phi) * np.sin(decl) + np.cos(phi) * np.cos(decl) * np.cos(ha)
        return self.memo('alt:' + key, build)

    def syzygy(self):
        """≤ 此刻最近一次朔 / 望的月黄经:逐刻判定用的同一张事件表。"""
        def build():
            self.ctx.syzygy_before(float(self.t[0]))
            events = self.ctx._syzygies
            at = np.searchsorted(np.array([e[0] for e in events]), self.t, side='right') - 1
            return np.array([e[1] for e in events])[np.maximum(at, 0)]
        return self.memo('syzygy', build)


def near(x, cell):
    r = x % cell
    return (r < MARGIN) | (r > cell - MARGIN)


class View(object):
    """一次判定:取值走 Frame,离界线太近的时刻记进 bad(由调用方交回逐刻判定)。"""

    def __init__(self, frame):
        self.f = frame
        self.ctx = frame.ctx
        self.bad = np.zeros(frame.n, dtype=bool)

    # -- 比较:不到 MARGIN 的一律记下 --
    def under(self, x, limit, margin=MARGIN):
        d = x - limit
        self.bad |= np.abs(d) < margin
        return d < 0.0

    def negative(self, wrapped):
        """wrap180 结果是否为负:0 与 ±180 两头都是界线。"""
        a = np.abs(wrapped)
        self.bad |= (a < MARGIN) | (a > 180.0 - MARGIN)
        return wrapped < 0.0

    def _cached(self, key, fn):
        """fn(子视图) → 数组;界线标记随结果一起留在 Frame 上,别的条件再用时照样带着。"""
        def build():
            sub = View(self.f)
            value = fn(sub)
            return value, sub.bad
        value, bad = self.f.memo(key, build)
        self.bad |= bad
        return value

    # -- 星座 / 落宫 --
    def sign(self, lon_sid):
        x = lon_sid % 360.0
        self.bad |= near(x, 30.0)
        return np.minimum((x // 30.0).astype(np.int64), 11)

    def planet_sign(self, key):
        return self._cached('sign:' + key, lambda v: v.sign(v.f.lon(key) - v.f.off()))

    def cusps(self):
        """十二宫头。整宫制的宫头恰是整座(逐位为 30 的倍数),只有上升贴着座界的时刻要重算。"""
        if self.f.sky.houses().whole:
            self.bad |= near(self.f.asc(), 30.0)
        return self.f.cusps()

    def cusp_cell(self, index):
        """某宫头落在尊贵表的哪一格。"""
        lon = self.cusps()[:, index]
        if self.f.sky.houses().whole and not self.ctx.zodiacal:
            return np.searchsorted(dignities(self.ctx).cuts, lon, side='right') - 1   # 恰在座首,不是界线不清
        return self.cell('cusp{0}'.format(index), lon - self.f.off())

    def cusp_sign(self, index):
        lon = self.cusps()[:, index]
        if self.f.sky.houses().whole and not self.ctx.zodiacal:
            return (lon // 30.0).astype(np.int64)
        return self._cached('sign:cusp{0}'.format(index), lambda v: v.sign(lon - v.f.off()))

    def house(self, name, lon):
        """election_scan._house_index 的成片写法;name 只作缓存键。"""
        return self._cached('house:' + name, lambda v: v._house(lon % 360.0))

    def _house(self, lon):
        cusps = self.cusps()

        def spans():
            s = (np.roll(cusps, -1, axis=1) - cusps) % 360.0
            return np.where(s <= 0.0, 360.0, s), np.any(s < MARGIN, axis=1) | np.any(s > 360.0 - MARGIN, axis=1)
        width, broken = self.f.memo('spans', spans)
        d = lon[:, None] - cusps
        d += 360.0 * (d < 0.0)
        self.bad |= broken | np.any((d < MARGIN) | (d > 360.0 - MARGIN), axis=1)
        inside = d < width
        h = np.where(inside.any(axis=1), inside.argmax(axis=1) + 1, 12)
        advance = self.ctx.house_advance()
        if advance and advance > 0:
            nxt = h % 12 + 1
            gap = (np.take_along_axis(cusps, (nxt - 1)[:, None], axis=1)[:, 0] - lon) % 360.0
            h = np.where((gap > 0.0) & self.under(gap, advance), nxt, h)
        return h

    def planet_house(self, key):
        return self.house(key, self.f.lon(key))

    def asc_house(self):
        """上升点自己落在哪一宫。回归黄道下第一宫头就是上升(逐位相等)的分宫制:恒在一宫,只看宫头前移。
        恒星黄道先减后加岁差,末位可能差一丝,落一宫还是十二宫由那一丝定 —— 全部时刻都会记进 bad,整段退回逐刻判定。"""
        def on_cusp(v):
            h = np.ones(v.f.n, dtype=np.int64)
            advance = v.ctx.house_advance()
            if advance and advance > 0:
                gap = (v.cusps()[:, 1] - v.f.asc()) % 360.0
                h = np.where((gap > 0.0) & v.under(gap, advance), 2, h)
            return h
        if self.f.sky.asc_is_first and not self.ctx.zodiacal:
            return self._cached('house:asc', on_cusp)
        return self.house('asc', self.f.asc())

    def whole_house(self, key):
        """整宫宫位:星座差(恒星制两边同减岁差)。"""
        asc = self._cached('sign:asc', lambda v: v.sign(v.f.asc() - v.f.off()))
        return (self.planet_sign(key) - asc) % 12 + 1

    # -- 昼夜 / 希腊点 --
    def above(self, key):
        s = self.f.sin_altitude(key)
        self.bad |= np.abs(s) < np.radians(MARGIN) * 2.0
        return s > 0.0

    def is_day(self, buffer='geo'):
        base = self.above('Sun')
        if buffer != 'ptolemy5':
            return base
        gap = np.abs(cores._wrap180(self.f.lon('Sun') - self.f.asc()))
        return base | self.under(gap, 5.0)

    def lot(self, key):
        """LightMoment.lot_lon 的成片写法(昼夜一律真地平)。"""
        return self._cached('lot:' + key, lambda v: v._lot(key))

    def _lot(self, key):
        f, ctx = self.f, self.ctx
        sun, moon, asc = f.lon('Sun'), f.lon('Moon'), f.asc()
        if key == 'basis':
            arc = (self.lot('spirit') - self.lot('fortuna')) % 360.0
            return (asc + np.minimum(arc, 360.0 - arc)) % 360.0
        day = self.is_day('geo')
        by_day, by_night = asc + moon - sun, asc + sun - moon
        if key == 'fortuna':
            if not ctx.lot_rev_on:
                return by_day % 360.0
            if ctx.lot_fortune_variant == 'moonAboveNight':
                day = day & ~self.above('Moon')
            return np.where(day, by_day, by_night) % 360.0
        if key == 'spirit':
            if not ctx.hermetic_rev_on:
                return by_night % 360.0
            return np.where(day, by_night, by_day) % 360.0
        return np.where(day, asc + 19.0 - sun, asc + 33.0 - moon) % 360.0

    def point_lon(self, point):
        """election_scan._resolve_point 里四轴与希腊点的黄经。"""
        if point['kind'] == 'lot':
            return self.lot(str(point.get('id') or 'fortuna').lower())
        axis = str(point.get('id') or 'ASC').upper()
        lon = self.f.asc() if axis in ('ASC', 'DESC') else self.f.mc()
        return lon if axis in ('ASC', 'MC') else (lon + 180.0) % 360.0

    # -- 必然尊贵 --
    def cell(self, name, lon_sid):
        """黄经落在尊贵表的哪一格。"""
        def look(v):
            x = lon_sid % 360.0
            cuts = dignities(v.ctx).cuts
            c = np.minimum(np.searchsorted(cuts, x, side='right') - 1, len(cuts) - 2)
            v.bad |= (x - cuts[c] < MARGIN) | (cuts[c + 1] - x < MARGIN)
            return c
        return self._cached('cell:' + name, look)

    def planet_cell(self, key):
        return self.cell(key, self.f.lon(key) - self.f.off())

    def self_dignities(self):
        """七政各在自己所处位置的尊贵(按位)(n, 7)。"""
        def build(v):
            own = dignities(v.ctx).own
            return np.stack([own[v.planet_cell(p), i] for i, p in enumerate(SEVEN)], axis=1)
        return self._cached('own', build)

    def five_points(self):
        """日、月、上升、福点、朔望:恒星化黄经(未归一)。"""
        f = self.f
        off = f.off()
        return (('Sun', f.lon('Sun') - off), ('Moon', f.lon('Moon') - off), ('asc', f.asc() - off),
                ('fortuna', self.lot('fortuna') - off), ('syzygy', f.syzygy() - off))


# ---------------------------------------------------------------------------
# 尊贵表:按界、旬、座的分界切成格,每格直接问一次原来的查表函数
# ---------------------------------------------------------------------------

_KEYS = ('ruler', 'exalt', 'dayTrip', 'nightTrip', 'partTrip', 'term', 'face', 'exile', 'fall')
_BIT = {k: 1 << i for i, k in enumerate(_KEYS)}
STRONG = _BIT['ruler'] | _BIT['exalt']
WEAK = _BIT['exile'] | _BIT['fall']


class Dignities(object):
    def __init__(self):
        cuts = {360.0}
        for i, sign in enumerate(fconst.LIST_SIGNS):
            inner = {0.0, 10.0, 20.0}
            for _owner, a, b in essential.TERMS[sign]:
                inner.update((float(a), float(b)))
            cuts.update(i * 30.0 + x for x in inner if 0.0 <= x < 30.0)
        self.cuts = np.array(sorted(cuts))
        self.mids = 0.5 * (self.cuts[1:] + self.cuts[:-1])
        info = [essential.getInfo(fconst.LIST_SIGNS[int(x // 30.0)], x % 30.0) for x in self.mids]
        # owner[尊贵][格] = 主星序号(不是七政 = -1);own[格][星] = 该星在此格的尊贵(按位)
        self.owner = {k: np.array([IDX.get(r.get(k), -1) for r in info]) for k in _KEYS}
        self.own = np.array([[sum(_BIT[k] for k in _KEYS if r.get(k) == p) for p in SEVEN] for r in info])
        self._scores = {}

    def scores(self, skip=()):
        """election_scan_ext._dig_scores_at 的整表 (格, 7)。"""
        tab = self._scores.get(skip)
        if tab is None:
            from astrostudy import election_scan_ext as ext
            rows = [ext._dig_scores_at(float(x), skip) for x in self.mids]
            tab = self._scores[skip] = np.array([[r.get(p, 0) for p in SEVEN] for r in rows])
        return tab


def dignities(ctx):
    """界系 / 三分口径整个请求不变,一次扫描一张表。"""
    tab = ctx._grid.get('dignities')
    if tab is None or tab[0] is not essential.TERMS or tab[1] is not essential.TABLE:
        tab = ctx._grid['dignities'] = (essential.TERMS, essential.TABLE, Dignities())
    return tab[2]


def whole_seconds(ctx, t):
    """时刻 → 逐刻起盘实际用的那一刻(当地民用时四舍五入到秒)。恰在半秒上的交给原来的换算。"""
    from flatlib.datetime import Datetime
    from astrostudy.astroextra import date_time_from_jd, zone_value
    zone = zone_value(ctx.zone) / 24.0
    x = (t + zone) * 86400.0
    sec = np.round(x)
    out = sec / 86400.0 - zone
    for i in np.nonzero(np.abs(np.abs(x - sec) - 0.5) < 1e-3)[0]:
        rec = date_time_from_jd(float(t[i]), ctx.zone)
        out[i] = Datetime(rec['date'], rec['time'], ctx.zone).jd
    return out


# ---------------------------------------------------------------------------
# 求区间:取点与 election_scan 的逐刻写法同一套
# ---------------------------------------------------------------------------

def _sky(ctx, jd0, jd1):
    """这一段的表(同一棵树的条件共用);不适合成片求值时返回 None。"""
    key = ('sky', jd0, jd1)
    if key not in ctx._grid:
        try:
            sky = Sky(ctx, jd0, jd1)
            _verify(sky, jd0, jd1)
        except Refused:
            sky = None
            STATS['refused'] += 1
        ctx._grid[key] = sky
    return ctx._grid[key]


def _verify(sky, jd0, jd1):
    """抽几个时刻,把四轴、宫头、太阳高度与逐刻起算的数对一遍(行星各列建表时已各自对过)。"""
    from astrostudy.election_scan import LightMoment
    t = np.array([jd0 + (jd1 - jd0) * x for x in (0.0131, 0.2377, 0.4909, 0.7443, 0.9871)])
    f = Frame(sky, t)
    alt = np.degrees(f.sin_altitude('Sun'))
    for i, jd in enumerate(t):
        m = LightMoment(float(jd), sky.ctx)
        pairs = [(f.asc()[i], m.asc()), (f.mc()[i], m.mc()), (alt[i], float(np.degrees(np.sin(np.radians(m.horizontal('Sun')['altitudeTrue'])))))]
        if not sky.houses().whole:
            pairs += list(zip(f.cusps()[i], m.houses()))
            if sky.asc_is_first and m.houses()[0] != m.asc():
                raise Refused('the first cusp is not the ascendant')
        if max(abs(cores._wrap180(a - b)) for a, b in pairs) > CHECK_TOL:
            raise Refused('table disagrees with the moment')


def _frame(ctx, sky, t, key=None, to_seconds=False):
    if key is not None and key in ctx._grid:
        return ctx._grid[key]
    frame = Frame(sky, whole_seconds(ctx, t) if to_seconds else t)
    if key is not None:
        ctx._grid[key] = frame
    return frame


def _usable(ctx, jd0, jd1, step):
    if (jd1 - jd0) / step < MIN_POINTS:
        return None
    return _sky(ctx, jd0, jd1)


def true_intervals(ctx, pred, cond, jd0, jd1, step, iters=40, to_seconds=False):
    """election_scan.true_intervals 的成片版。cond(View) → 布尔数组;pred = 逐刻判定。
    返回区间表;这一段不适合成片求值时返回 None。to_seconds:判定读的是整秒盘。"""
    from astrostudy import election_scan as es
    sky = _usable(ctx, jd0, jd1, step)
    if sky is None:
        return None

    def evaluate(t, key=None):
        v = View(_frame(ctx, sky, t, key, to_seconds))
        value = np.array(cond(v), dtype=bool)
        redo = np.nonzero(v.bad)[0]
        if key is not None and 2 * len(redo) > len(t):
            raise Refused('too many moments on a boundary')
        for i in redo:
            value[i] = bool(pred(float(t[i])))
        ctx.seen(t)
        STATS['grid'] += len(t)
        STATS['exact'] += len(redo)
        return value

    try:
        n = max(1, int((jd1 - jd0) / step))
        t = np.minimum(jd0 + np.arange(n + 2) * step, jd1)
        t = t[:int(np.argmax(t >= jd1)) + 1] if t[-1] >= jd1 else t
        value = evaluate(t, ('bool', jd0, jd1, step, to_seconds))
        at = np.nonzero(value[1:] != value[:-1])[0]
        a, b, before = t[at], t[at + 1], value[at]
        live = np.ones(len(at), dtype=bool)
        for _ in range(iters):
            live &= ~(b - a < es.FLIP_TOL)
            k = np.nonzero(live)[0]
            if not len(k):
                break
            mid = 0.5 * (a[k] + b[k])
            same = evaluate(mid) == before[k]
            a[k[same]] = mid[same]
            b[k[~same]] = mid[~same]
        pts = np.concatenate(([jd0], 0.5 * (a + b), [jd1]))
        s, e = pts[:-1], pts[1:]
        keep = e > s
        s, e = s[keep], e[keep]
        inside = evaluate(0.5 * (s + e))
    except Refused:
        STATS['refused'] += 1
        return None
    return es.norm_intervals([(float(x), float(y)) for x, y, ok in zip(s, e, inside) if ok])


def negative_intervals(ctx, g, residual, jd0, jd1, step):
    """election_scan.negative_intervals 的成片版。residual(View) → g 的近似值;g = 逐刻残差。"""
    from astrostudy import election_scan as es
    sky = _usable(ctx, jd0, jd1, step)
    if sky is None:
        return None

    def evaluate(t, key=None):
        """→ (值, 是否已是逐刻值);离零太近或离间断太近的直接取逐刻值。"""
        v = View(_frame(ctx, sky, t, key))
        value = np.array(residual(v), dtype=float)
        exact = v.bad | (np.abs(value) < MARGIN)
        for i in np.nonzero(exact)[0]:
            value[i] = g(float(t[i]))
        ctx.seen(t)
        STATS['grid'] += len(t)
        STATS['exact'] += int(exact.sum())
        return value, exact

    def settle(value, exact, t, which):
        for i in np.nonzero(which & ~exact)[0]:
            value[i] = g(float(t[i]))
            exact[i] = True
            STATS['exact'] += 1

    try:
        n = max(1, int((jd1 - jd0) / step))
        xs = jd0 + np.arange(n + 1) * step
        if xs[-1] < jd1:
            xs = np.append(xs, jd1)
        else:
            xs[-1] = jd1
        gs, exact = evaluate(xs, ('cont', jd0, jd1, step))
        # 相邻两点几乎一样高、或变号跨度恰在 90 上下时,高低也交给逐刻值定
        diff = np.abs(np.diff(gs))
        tie = (diff < 2.0 * MARGIN) | (np.abs(diff - 90.0) < 2.0 * MARGIN)
        settle(gs, exact, xs, np.append(tie, False) | np.insert(tie, 0, False))

        roots = [float(x) for x in xs[:-1][gs[:-1] == 0.0]]
        at = np.nonzero((gs[:-1] * gs[1:] < 0.0) & (np.abs(np.diff(gs)) < 90.0))[0]
        a, b, rising = xs[at], xs[at + 1], gs[at] < 0.0
        live = np.ones(len(at), dtype=bool)
        for _ in range(60):
            k = np.nonzero(live)[0]
            if not len(k):
                break
            mid = 0.5 * (a[k] + b[k])
            fm, _exact = evaluate(mid)
            left = np.where(rising[k], fm < 0.0, fm > 0.0)   # 与左端同号 → 左端右移
            moved = np.where(left, mid != a[k], mid != b[k])
            a[k[left]] = mid[left]
            b[k[~left]] = mid[~left]
            live[k[~moved]] = False   # 再二分也不会动了
        roots.extend(float(x) for x in 0.5 * (a + b))

        for i in np.nonzero((gs[:-2] > gs[1:-1]) & (gs[1:-1] <= gs[2:]) & (gs[1:-1] > 0.0))[0] + 1:
            roots.extend(es.valley_roots(g, float(xs[i - 1]), float(xs[i + 1])))
        roots.extend(es.edge_valley_roots(g, [float(x) for x in (xs[0], xs[1], xs[-2], xs[-1])], [float(x) for x in (gs[0], gs[1], gs[-2], gs[-1])]))
        roots.sort()
        pts = [jd0] + [r for r in roots if jd0 < r < jd1] + [jd1]
        spans = [(s, e) for s, e in zip(pts, pts[1:]) if e > s]
        mids, _exact = evaluate(np.array([0.5 * (s + e) for s, e in spans]))
    except Refused:
        STATS['refused'] += 1
        return None
    return es.norm_intervals([iv for iv, value in zip(spans, mids) if value < 0.0])
