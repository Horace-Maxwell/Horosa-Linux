"""天文馆的星历与天象表。

``ephem_block``:一段时间里日月行星与四颗大小行星的取样点(J2000 赤道直角坐标 + 速度),
外加「J2000 → 当日真赤道」的旋转矩阵、恒星时余项与星等。网页端在取样点之间做三次插值,
每一帧都落在真实星历上,不必反复请求;播放再快也不用外推。

``sky_events``:从某一刻起的天象:日月食(按观测地)、月相、行星的合 / 冲 / 大距 / 留、
两星相近、二至二分、流星雨极大。只回时刻与数值,文字由网页端按语言写。
"""
import base64
import math

import numpy as np
import swisseph as swe
from flatlib.ephem import swe as _fswe

BODIES = (
    ('Sun', swe.SUN), ('Moon', swe.MOON), ('Mercury', swe.MERCURY), ('Venus', swe.VENUS), ('Mars', swe.MARS),
    ('Jupiter', swe.JUPITER), ('Saturn', swe.SATURN), ('Uranus', swe.URANUS), ('Neptune', swe.NEPTUNE), ('Pluto', swe.PLUTO),
    ('Ceres', swe.CERES), ('Pallas', swe.PALLAS), ('Juno', swe.JUNO), ('Vesta', swe.VESTA), ('Node', swe.MEAN_NODE),
)
_J2000_XYZ = swe.FLG_SWIEPH | swe.FLG_SPEED | swe.FLG_EQUATORIAL | swe.FLG_XYZ | swe.FLG_J2000 | swe.FLG_NONUT
_DATE_XYZ = swe.FLG_SWIEPH | swe.FLG_EQUATORIAL | swe.FLG_XYZ
_ECL = swe.FLG_SWIEPH | swe.FLG_SPEED
MAX_SAMPLES = 1500
# 恒星时 = 这条直线 + 余项(岁差的二次项与章动);余项变化极慢,网页端线性插值
ERA_AT_J2000, ERA_RATE = 280.46061837, 360.98564736629

# 国际流星组织(IMO)2026 年历表 5「目视流星雨工作列表」:代号、辐射点赤经 / 赤纬(度)、极大时的太阳黄经(J2000)、
# 速度(km/s)、天顶时数(0 = 年年不同)、活动期起讫(按极大日前后天数)
METEOR_SHOWERS = (
    ('QUA', 230, 49, 283.15, 41, 80, 6, 9), ('GUM', 228, 67, 298.0, 31, 3, 8, 4), ('ACE', 211, -58, 319.4, 58, 6, 8, 12), ('LYR', 271, 34, 32.32, 49, 18, 8, 8),
    ('PPU', 110, -45, 33.5, 18, 0, 9, 4), ('ETA', 338, -1, 45.5, 66, 50, 17, 22), ('ELY', 291, 43, 50.0, 43, 3, 8, 3), ('ARI', 43, 24, 76.7, 38, 30, 24, 17),
    ('JBO', 221, 48, 90.3, 18, 0, 0, 10), ('JPE', 347, 11, 108.0, 63, 3, 9, 10), ('GDR', 280, 51, 125.13, 27, 5, 3, 3), ('SDA', 340, -16, 128.0, 41, 25, 19, 23),
    ('CAP', 307, -10, 128.0, 23, 5, 28, 15), ('ERI', 41, -11, 135.0, 64, 3, 7, 12), ('PER', 48, 58, 140.0, 59, 100, 27, 11), ('KCG', 286, 59, 144.0, 23, 3, 14, 11),
    ('AUR', 91, 39, 158.6, 66, 6, 4, 4), ('SPE', 48, 40, 166.7, 64, 8, 4, 12), ('SLY', 113, 56, 170.0, 60, 3, 3, 25), ('DSX', 156, -2, 188.0, 32, 5, 11, 5),
    ('OCT', 164, 79, 192.58, 47, 5, 1, 0), ('DRA', 262, 54, 195.4, 20, 5, 3, 1), ('EGE', 102, 27, 205.0, 70, 3, 4, 9), ('ORI', 95, 16, 208.0, 66, 20, 19, 17),
    ('LMI', 162, 37, 211.0, 62, 2, 5, 3), ('STA', 52, 15, 223.0, 27, 7, 46, 15), ('NTA', 58, 22, 230.0, 29, 5, 23, 28), ('LEO', 152, 22, 235.27, 71, 15, 11, 13),
    ('AMO', 117, 1, 239.32, 65, 0, 7, 3), ('NOO', 91, 16, 246.0, 44, 3, 15, 8), ('PHO', 8, -27, 249.5, 15, 0, 1, 3), ('PUP', 123, -45, 255.0, 44, 10, 6, 8),
    ('MON', 100, 8, 257.0, 41, 3, 8, 10), ('HYD', 125, 2, 257.0, 58, 7, 6, 11), ('GEM', 112, 33, 262.2, 35, 150, 10, 6), ('COM', 164, 29, 271.0, 65, 3, 19, 38),
    ('URS', 217, 76, 270.7, 33, 10, 5, 4),
)


def _b64(a, kind='<f8'):
    return base64.b64encode(np.asarray(a, dtype=kind).tobytes()).decode('ascii')


def _unit(v):
    return v / np.linalg.norm(v)


def rotation_to_date(jd):
    """J2000 平赤道 → 当日真赤道的旋转矩阵(行优先)。用星历库自己给出的同一颗星在两套坐标里的方向反推,
    岁差与章动因此和各星位置完全同一口径。"""
    pairs = []
    for body in (swe.SUN, swe.JUPITER, swe.SATURN, swe.MARS):
        a = np.array(swe.calc_ut(jd, body, _J2000_XYZ)[0][:3])
        b = np.array(swe.calc_ut(jd, body, _DATE_XYZ)[0][:3])
        pairs.append((_unit(a), _unit(b)))
    best = max(((i, j) for i in range(4) for j in range(i + 1, 4)), key=lambda p: np.linalg.norm(np.cross(pairs[p[0]][0], pairs[p[1]][0])))

    def frame(u, v):
        n = _unit(np.cross(u, v))
        return np.stack([u, np.cross(n, u), n], 1)
    (a1, b1), (a2, b2) = pairs[best[0]], pairs[best[1]]
    return frame(b1, b2) @ frame(a1, a2).T


def sidereal_residual(jd):
    """恒星时(视恒星时,度)减去直线项的余数,-180..180。"""
    r = swe.sidtime(jd) * 15.0 - (ERA_AT_J2000 + ERA_RATE * (jd - 2451545.0))
    return (r + 180.0) % 360.0 - 180.0


# 星历文件覆盖的年代(约公元前 13000 年至公元 17000 年)
JD_MIN, JD_MAX = -3100000.0, 7950000.0


def _number(value, low, high, err):
    """请求里的一个数:不是有限数、或出了范围就拒掉。NaN 进到星历库的日月食搜索里会一直转下去,整个服务都停。"""
    try:
        v = float(value)
    except (TypeError, ValueError):
        raise ValueError(err)
    if not math.isfinite(v) or not low <= v <= high:
        raise ValueError(err)
    return v


def ephem_block(jd_from, jd_to, step):
    _fswe.ensureEphePath()
    bad = 'planetarium.ephem.bad_range'
    jd_from, jd_to = _number(jd_from, JD_MIN, JD_MAX, bad), _number(jd_to, JD_MIN, JD_MAX, bad)
    step = abs(_number(step, -1e4, 1e4, bad)) or 0.25
    if jd_to < jd_from:
        raise ValueError(bad)
    n = max(2, int(math.ceil((jd_to - jd_from) / step - 1e-9)) + 1)
    span = (n - 1) * step
    m = max(2, int(math.ceil(span / 5.0)) + 1) if span > 3 else max(2, int(math.ceil(span)) + 1)
    if n > MAX_SAMPLES or m > MAX_SAMPLES:      # 两张取样表都要封顶:步长放得很大时,前一张点数不多,后一张照样按跨度长
        raise ValueError('planetarium.ephem.too_long')
    pos = np.full((n, len(BODIES), 6), np.nan)
    for j, (_name, ipl) in enumerate(BODIES):
        for i in range(n):
            try:
                pos[i, j] = swe.calc_ut(jd_from + i * step, ipl, _J2000_XYZ)[0]
            except Exception:       # 小行星星历只覆盖一段年代:出界的留空,网页端不画
                break
    nstep = span / (m - 1)
    rot, gst, mag, dt, eps = np.empty((m, 9)), np.empty(m), np.full((m, len(BODIES)), np.nan), np.empty(m), np.empty(m)
    for i in range(m):
        jd = jd_from + i * nstep
        rot[i] = rotation_to_date(jd).reshape(9)
        gst[i] = sidereal_residual(jd)
        dt[i] = swe.deltat(jd) * 86400.0
        eps[i] = swe.calc_ut(jd, swe.ECL_NUT, swe.FLG_SWIEPH)[0][0]          # 真黄赤交角
        for j, (name, ipl) in enumerate(BODIES):
            if name != 'Node' and np.isfinite(pos[0, j, 0]):
                try:
                    mag[i, j] = swe.pheno_ut(jd, ipl, swe.FLG_SWIEPH)[4]
                except Exception:
                    pass
    gst = np.degrees(np.unwrap(np.radians(gst)))
    return {
        'jd0': jd_from, 'step': step, 'n': n, 'order': [b[0] for b in BODIES], 'pos': _b64(pos),
        'nodes': {'jd0': jd_from, 'step': nstep, 'n': m, 'rot': _b64(rot), 'gst': _b64(gst), 'dt': _b64(dt), 'eps': _b64(eps), 'mag': _b64(mag)},
        'sidereal': [ERA_AT_J2000, ERA_RATE],
    }


# ---------- 天象 ----------
def _wrap(d):
    return (d + 180.0) % 360.0 - 180.0


def _lon(jd, ipl):
    return swe.calc_ut(jd, ipl, _ECL)[0]


def moon_elongation(jd):
    """日月黄经差(0..360;0 = 朔,180 = 望)。"""
    _fswe.ensureEphePath()
    return (_lon(jd, swe.MOON)[0] - _lon(jd, swe.SUN)[0]) % 360.0


def _root(f, a, b, fa=None):
    fa = f(a) if fa is None else fa
    for _ in range(40):
        c = (a + b) / 2
        fc = f(c)
        if (fa <= 0) == (fc <= 0):
            a, fa = c, fc
        else:
            b = c
        if b - a < 1e-6:
            break
    return (a + b) / 2


def _extremum(f, a, b, sign):
    """[a,b] 内的极值(sign=1 取极大,-1 取极小),黄金分割。"""
    g = (math.sqrt(5) - 1) / 2
    c, d = b - g * (b - a), a + g * (b - a)
    fc, fd = sign * f(c), sign * f(d)
    while b - a > 1e-4:
        if fc > fd:
            b, d, fd = d, c, fc
            c = b - g * (b - a)
            fc = sign * f(c)
        else:
            a, c, fc = c, d, fd
            d = a + g * (b - a)
            fd = sign * f(d)
    return (a + b) / 2


def _sep(jd, p, q):
    a = np.array(swe.calc_ut(jd, p, _DATE_XYZ)[0][:3])
    b = np.array(swe.calc_ut(jd, q, _DATE_XYZ)[0][:3])
    return math.degrees(math.atan2(np.linalg.norm(np.cross(a, b)), float(np.dot(a, b))))


def _eclipses(jd, geopos, count=3):
    out = []
    t = jd
    for _ in range(count):
        try:
            flag, tret, attr = swe.sol_eclipse_when_loc(t, geopos, swe.FLG_SWIEPH, False)
        except Exception:
            break
        out.append({'kind': 'solarEclipse', 'jd': tret[0], 'begin': tret[1] or None, 'end': tret[4] or None, 'total': [tret[2] or None, tret[3] or None],
                    'type': 'total' if flag & swe.ECL_TOTAL else 'annular' if flag & swe.ECL_ANNULAR else 'partial',
                    'magnitude': attr[0], 'obscuration': attr[2], 'altitude': attr[5]})
        t = tret[0] + 20
    t = jd
    for _ in range(count):
        try:
            flag, tret, attr = swe.lun_eclipse_when_loc(t, geopos, swe.FLG_SWIEPH, False)
        except Exception:
            break
        out.append({'kind': 'lunarEclipse', 'jd': tret[0], 'begin': tret[2] or tret[6] or None, 'end': tret[3] or tret[7] or None, 'total': [tret[4] or None, tret[5] or None],
                    'type': 'total' if flag & swe.ECL_TOTAL else 'partial' if flag & swe.ECL_PARTIAL else 'penumbral',
                    'magnitude': attr[0] if not flag & swe.ECL_PENUMBRAL else attr[1], 'altitude': attr[5]})
        t = tret[0] + 20
    return out


INNER = (('Mercury', swe.MERCURY), ('Venus', swe.VENUS))
OUTER = (('Mars', swe.MARS), ('Jupiter', swe.JUPITER), ('Saturn', swe.SATURN), ('Uranus', swe.URANUS), ('Neptune', swe.NEPTUNE))
NAKED = INNER + OUTER[:3]


def sky_events(jd, lat, lon, height=0.0, days=370, moon_days=35):
    _fswe.ensureEphePath()
    bad = 'planetarium.events.bad_input'
    jd, days = _number(jd, JD_MIN, JD_MAX, bad), int(max(30, min(800, _number(days, -1e6, 1e6, bad))))
    lat, lon, height = _number(lat, -90, 90, bad), _number(lon, -360, 360, bad), _number(height, -1000, 100000, bad)
    out = [e for e in _eclipses(jd, [lon, lat, height]) if e['jd'] - jd <= 366 * 12]
    grid = [jd + i for i in range(days + 1)]
    sun = [_lon(t, swe.SUN) for t in grid]
    track = {name: [_lon(t, ipl) for t in grid] for name, ipl in INNER + OUTER}

    def crossings(values, f, kind, extra):
        for i in range(len(values) - 1):
            a, b = values[i], values[i + 1]
            if (a <= 0) != (b <= 0) and abs(a - b) < 90:
                t = _root(f, grid[i], grid[i + 1], a)
                out.append({'kind': kind, 'jd': t, **(extra(t) if callable(extra) else extra)})

    for name, ipl in INNER + OUTER:
        lonp = track[name]
        diff = [_wrap(p[0] - s[0]) for p, s in zip(lonp, sun)]

        def conj(t, _n=name, _i=ipl):
            if _n in ('Mercury', 'Venus'):
                near = swe.calc_ut(t, _i, _ECL)[0][2] < swe.calc_ut(t, swe.SUN, _ECL)[0][2]
                return {'body': _n, 'side': 'inferior' if near else 'superior'}
            return {'body': _n}
        crossings(diff, lambda t, _i=ipl: _wrap(_lon(t, _i)[0] - _lon(t, swe.SUN)[0]), 'conjunction', conj)
        if (name, ipl) in OUTER:
            crossings([_wrap(d - 180) for d in diff], lambda t, _i=ipl: _wrap(_lon(t, _i)[0] - _lon(t, swe.SUN)[0] - 180), 'opposition',
                      lambda t, _n=name, _i=ipl: {'body': _n, 'mag': swe.pheno_ut(t, _i, swe.FLG_SWIEPH)[4], 'dist': swe.calc_ut(t, _i, _ECL)[0][2]})
        crossings([p[3] for p in lonp], lambda t, _i=ipl: _lon(t, _i)[3], 'station',
                  lambda t, _n=name, _i=ipl: {'body': _n, 'turn': 'direct' if _lon(t + 1, _i)[3] > 0 else 'retrograde'})
    for name, ipl in INNER:
        e = [swe.pheno_ut(t, ipl, swe.FLG_SWIEPH)[2] for t in grid]
        for i in range(1, len(e) - 1):
            if e[i] >= e[i - 1] and e[i] > e[i + 1] and e[i] > 12:
                t = _extremum(lambda x, _i=ipl: swe.pheno_ut(x, _i, swe.FLG_SWIEPH)[2], grid[i - 1], grid[i + 1], 1)
                east = _wrap(_lon(t, ipl)[0] - _lon(t, swe.SUN)[0]) > 0
                out.append({'kind': 'elongation', 'jd': t, 'body': name, 'side': 'east' if east else 'west', 'angle': swe.pheno_ut(t, ipl, swe.FLG_SWIEPH)[2]})
    # 两颗肉眼行星相距 3 度以内的最近时刻(离太阳太近、看不见的不报)
    for i, (a, ia) in enumerate(NAKED):
        for b, ib in NAKED[i + 1:]:
            s = [_sep(t, ia, ib) for t in grid[::2]]
            for k in range(1, len(s) - 1):
                if s[k] <= s[k - 1] and s[k] < s[k + 1] and s[k] < 6:
                    t = _extremum(lambda x, _a=ia, _b=ib: _sep(x, _a, _b), grid[2 * k - 2], grid[2 * k + 2], -1)
                    sep, elong = _sep(t, ia, ib), _sep(t, ia, swe.SUN)
                    if sep < 3 and elong > 12:
                        out.append({'kind': 'approach', 'jd': t, 'body': a, 'other': b, 'angle': sep, 'elongation': elong})
    # 月亮:月相、近地远地、掠过亮行星(只列近一个月)
    mgrid = [jd + i * 0.5 for i in range(int(moon_days * 2) + 1)]
    ph = [_wrap(_lon(t, swe.MOON)[0] - _lon(t, swe.SUN)[0]) for t in mgrid]
    for q, target in (('new', 0), ('first', 90), ('full', 180), ('last', -90)):
        f = lambda t, _q=target: _wrap(_lon(t, swe.MOON)[0] - _lon(t, swe.SUN)[0] - _q)
        v = [_wrap(x - target) for x in ph]
        for i in range(len(v) - 1):
            if v[i] <= 0 < v[i + 1] and v[i + 1] - v[i] < 90:
                out.append({'kind': 'moonPhase', 'phase': q, 'jd': _root(f, mgrid[i], mgrid[i + 1], v[i])})
    dist = [_lon(t, swe.MOON)[2] for t in mgrid]
    for i in range(1, len(dist) - 1):
        for sign, side in ((-1, 'perigee'), (1, 'apogee')):
            if sign * dist[i] >= sign * dist[i - 1] and sign * dist[i] > sign * dist[i + 1]:
                t = _extremum(lambda x: _lon(x, swe.MOON)[2], mgrid[i - 1], mgrid[i + 1], sign)
                out.append({'kind': 'moonDistance', 'jd': t, 'side': side, 'km': _lon(t, swe.MOON)[2] * 149597870.7})
    for b, ib in NAKED:
        s = [_sep(t, swe.MOON, ib) for t in mgrid]
        for k in range(1, len(s) - 1):
            if s[k] <= s[k - 1] and s[k] < s[k + 1] and s[k] < 9:
                t = _extremum(lambda x, _b=ib: _sep(x, swe.MOON, _b), mgrid[k - 1], mgrid[k + 1], -1)
                if _sep(t, ib, swe.SUN) > 12:
                    out.append({'kind': 'approach', 'jd': t, 'body': 'Moon', 'other': b, 'angle': _sep(t, swe.MOON, ib), 'elongation': _sep(t, ib, swe.SUN)})
    # 二至二分
    for i in range(len(sun) - 1):
        qa, qb = int(sun[i][0] // 90), int(sun[i + 1][0] // 90)
        if qa != qb:
            t = _root(lambda x, _q=qb * 90: _wrap(_lon(x, swe.SUN)[0] - _q), grid[i], grid[i + 1])
            out.append({'kind': 'season', 'jd': t, 'season': ('march', 'june', 'september', 'december')[qb % 4]})
    # 流星雨:太阳的 J2000 黄经到了那一度
    sj = lambda t: swe.calc_ut(t, swe.SUN, swe.FLG_SWIEPH | swe.FLG_J2000 | swe.FLG_NONUT)[0][0]
    s0 = sj(jd)
    for code, ra, dec, sol, v, zhr, before, after in METEOR_SHOWERS:
        t = jd + ((sol - s0) % 360) / 0.98565
        for _ in range(6):
            t -= _wrap(sj(t) - sol) / 0.98565
        if t < jd:
            t += 365.2564
        if t - jd <= days:
            out.append({'kind': 'meteors', 'jd': t, 'code': code, 'ra': ra, 'dec': dec, 'speed': v, 'zhr': zhr, 'from': t - before, 'to': t + after,
                        'moon': swe.pheno_ut(t, swe.MOON, swe.FLG_SWIEPH)[1]})
    out = [e for e in out if e['jd'] >= jd - 1e-6]
    out.sort(key=lambda e: e['jd'])
    return out
