# -*- coding: utf-8 -*-
"""天星择日·各细步长条件的成片判定(表、取值与求区间在 election_scan_grid)。

每个函数返回「一批时刻 → 布尔 / 残差数组」的判定,与 election_scan / election_scan_ext 里逐刻的那一份逐项对应;
比较一律走 View.under / negative / sign / house,离界线太近的时刻由它们记下,交回逐刻判定。
新增或改动逐刻判定时,这里同步改;tests/test_election_scan_grid.py 随机口径逐点对拍。
"""

import numpy as np

from flatlib import aspects as faspects
from flatlib import const as fconst
from flatlib import props as fprops
from flatlib.dignities import essential
from flatlib.object import House

from astrostudy import election_scan_cores as cores
from astrostudy.election_scan_grid import IDX, SEVEN, SPEED_MARGIN, STRONG, WEAK, dignities, near

_DOMICILE = np.array([IDX[p] for p in cores._DOMICILE_BY_SIGN])


def _house_scores():
    from astrostudy.election_scan_ext import _HOUSE_SCORES_N
    return np.array([0] + [_HOUSE_SCORES_N[h] for h in range(1, 13)])


def _in(values, size):
    mask = np.zeros(size, dtype=bool)
    mask[list(values)] = True
    return mask


# ---------------------------------------------------------------------------
# 各条件的成片判定:v(View) → 布尔数组;与逐刻判定一一对应
# ---------------------------------------------------------------------------

def _prefetch(v, *extra):
    names = ['lon:' + p for p in SEVEN] + ['eps', 'sid', 'lat:Sun'] + list(extra)
    if v.ctx.zodiacal:
        names.append('off')
    v.f.need(*names)


def almuten_totals(v):
    """_almuten_winner:五要点尊贵分 + 七政宫位分 (n, 7)。"""
    def build(v):
        ctx = v.ctx
        sect_only = ctx.eff.get('almutenTripMode') == 'sectRulerOnly'
        tab = dignities(ctx)
        total = np.zeros((v.f.n, 7), dtype=np.int64)
        day = v.is_day(ctx.eff.get('sectBuffer') or 'geo') if sect_only else None
        for name, lon in v.five_points():
            cell = v.cell(name, lon)
            if sect_only:
                total += np.where(day[:, None], tab.scores(('nightTrip', 'partTrip'))[cell],
                                  tab.scores(('dayTrip', 'partTrip'))[cell])
            else:
                total += tab.scores()[cell]
        points = _house_scores()
        for i, p in enumerate(SEVEN):
            total[:, i] += points[v.planet_house(p)]
        return total
    return v._cached('almuten', build)


def almuten_chart(planet):
    def run(v):
        _prefetch(v)
        return almuten_totals(v).argmax(axis=1) == IDX[planet]   # 平分取七政序在前者
    return run


def almuten_topic(planet, house):
    def run(v):
        scores = dignities(v.ctx).scores()[v.cusp_cell(house - 1)]
        return scores.any(axis=1) & (scores.argmax(axis=1) == IDX[planet])
    return run


def _pick(table, col):
    return np.take_along_axis(table, col[:, None], axis=1)[:, 0]


def eminence_totals(v):
    """eminence_total:五指标各 0-2 分,逐项同式。"""
    from astrostudy import election_scan as es
    from astrostudy import election_scan_ext as ext

    def build(v):
        _prefetch(v)
        f, ctx = v.f, v.ctx
        lons = f.lons()
        houses = np.stack([v.planet_house(p) for p in SEVEN], axis=1)
        own = v.self_dignities()
        angular = _in(ext._ANGULAR_HOUSES, 13)
        useful = _in(ext._USEFUL_HOUSES, 13)
        day = v.is_day(ctx.eff.get('sectBuffer') or 'geo')
        rows = np.arange(f.n)

        s1 = np.zeros(f.n)
        for light in ('Sun', 'Moon'):
            i = IDX[light]
            h = houses[:, i]
            pt = np.where(angular[h], 1.0, np.where(useful[h], 0.5, 0.0))
            mars, saturn = IDX['Mars'], IDX['Saturn']
            lower_m, lower_s = v.under(lons[:, mars], lons[:, i]), v.under(lons[:, saturn], lons[:, i])
            pinned = (houses[:, mars] == h) & (houses[:, saturn] == h) & (lower_m != lower_s)
            s1 += np.where(pinned, 0.0, pt)

        fortune = v.lot('fortuna')
        s2 = angular[v.house('fortuna', fortune)].astype(float)
        lord = _DOMICILE[v.sign(fortune - f.off())]
        lord_lon = lons[rows, lord]
        aspected = np.zeros(f.n, dtype=bool)
        moiety = np.array([es._MOIETY.get(p, 5.0) for p in SEVEN])
        for b in ('Venus', 'Jupiter'):
            d = np.abs((lord_lon - lons[:, IDX[b]]) % 360.0)
            d = np.minimum(d, 360.0 - d)
            limit = 0.5 * (moiety[lord] + es._MOIETY.get(b, 5.0))
            for asp in (0.0, 60.0, 90.0, 120.0, 180.0):
                aspected |= v.under(np.abs(d - asp), limit)
        s2 += ((_pick(own, lord) & ~WEAK) != 0) | aspected

        lh = np.where(day, houses[:, IDX['Sun']], houses[:, IDX['Moon']])
        guards = np.zeros(f.n, dtype=np.int64)
        merc = v.negative(cores._wrap180(lons[:, IDX['Mercury']] - lons[:, IDX['Sun']])) == day
        for g in ('Venus', 'Jupiter', 'Mercury', 'Mars', 'Saturn'):
            i = IDX[g]
            sect = day if g in ('Jupiter', 'Saturn') else (merc if g == 'Mercury' else ~day)
            gap = np.abs(houses[:, i] - lh)
            guards += (sect | ((own[:, i] & STRONG) != 0)) & (np.minimum(gap, 12 - gap) <= 1)
        s3 = np.minimum(guards, 2).astype(float)

        winner = almuten_totals(v).argmax(axis=1)
        s4 = angular[_pick(houses, winner)].astype(float) + ((_pick(own, winner) & STRONG) != 0)

        s5 = np.zeros(f.n)
        for key in ('fortuna', 'spirit', 'basis', 'exaltation'):
            lon = v.lot(key)
            ruler = _DOMICILE[v.sign(lon - f.off())]
            s5 += 0.5 * (useful[v.house(key, lon)] & ((_pick(own, ruler) & WEAK) == 0))
        return s1 + s2 + s3 + s4 + s5
    return v._cached('eminence', build)


def eminence(test):
    return lambda v: test(eminence_totals(v))


_ASPECT_GAPS = _in((0, 2, 3, 4, 6), 7)
_HARD_GAPS = _in((0, 3, 6), 7)
_LIFE_POINTS = ('Sun', 'Moon', 'asc', 'fortuna', 'syzygy')


def _sign_gap(a, b):
    d = np.abs(a - b)
    return np.minimum(d, 12 - d)


def _life_lords(v):
    """五点各自的五尊贵主星(三分只取当值一主):{点: {尊贵: 七政序 / -1}}。"""
    tab = dignities(v.ctx)
    day = v.is_day(v.ctx.eff.get('sectBuffer') or 'geo')
    out = {}
    for name, lon in v.five_points():
        cell = v.cell(name, lon)
        out[name] = {k: tab.owner[k][cell] for k in ('ruler', 'exalt', 'term', 'face')}
        out[name]['trip'] = np.where(day, tab.owner['dayTrip'][cell], tab.owner['nightTrip'][cell])
    return out


def life_kurios(v):
    """寿命法盘主:五点五尊贵加权 + 七政宫位分,平分取七政序在前者。"""
    _prefetch(v)
    total = np.zeros((v.f.n, 7), dtype=np.int64)
    rows = np.arange(v.f.n)
    for lords in _life_lords(v).values():
        for k, weight in (('ruler', 5), ('exalt', 4), ('trip', 3), ('term', 2), ('face', 1)):
            has = lords[k] >= 0
            total[rows[has], lords[k][has]] += weight
    points = _house_scores()
    for i, p in enumerate(SEVEN):
        total[:, i] += points[v.planet_house(p)]
    return total.argmax(axis=1)


def life_state(v, method):
    """_life_state 的生命主一支:返回 {hyleg: 0-4 / -1, alcocoden / oikodespotes: 七政序 / -1, afflicted}。"""
    from astrostudy import election_scan_ext as ext

    def build(v):
        _prefetch(v)
        f, ctx = v.f, v.ctx
        rule = ext._APHETIC_RULES[method]
        day = v.is_day(ctx.eff.get('sectBuffer') or 'geo')
        rows = np.arange(f.n)
        cusps = v.cusps()
        planet_signs = np.stack([v.planet_sign(p) for p in SEVEN], axis=1)
        allowed = _in(rule['houses'], 13)
        by_gender = _in(rule['gender_houses'], 13)
        tropical = {'Sun': f.lon('Sun'), 'Moon': f.lon('Moon'), 'asc': f.asc(),
                    'fortuna': v.lot('fortuna'), 'syzygy': f.syzygy()}
        every_lord = _life_lords(v)
        sign, valid, giver = {}, {}, {}
        for name, lon_sid in v.five_points():
            sign[name] = v.sign(lon_sid)
            lords = every_lord[name]
            # 寿主:按尊贵序第一个与该点整座成相的主星
            first = np.full(f.n, -1, dtype=np.int64)
            for k in ext._LIFE_DIG_ORDER:
                pid = lords[k]
                hit = (first < 0) & (pid >= 0) & _ASPECT_GAPS[_sign_gap(planet_signs[rows, pid], sign[name])]
                first = np.where(hit, pid, first)
            giver[name] = first
            h = v.asc_house() if name == 'asc' else v.house(name, tropical[name])
            if rule['five_degree']:
                nxt = h % 12 + 1
                d = cores._wrap180(cusps[rows, nxt - 1] - tropical[name] % 360.0)
                h = np.where((d > 0.0) & v.under(d, 5.0), nxt, h)
            ok = allowed[h]
            if name in ('Sun', 'Moon'):
                fits = (sign[name] % 2 == 0) == (name == 'Sun')
                if rule['use_gender']:
                    ok = ok & fits
                ok = ok & (fits | ~by_gender[h])
            valid[name] = ok & (first >= 0) if rule['downgrade'] else ok
        ok = np.stack([valid[n] for n in _LIFE_POINTS], axis=1)
        # 夜盘月在日前
        ranked = np.where(day[:, None], ok, ok[:, [1, 0, 2, 3, 4]])
        first = ranked.argmax(axis=1)
        first = np.where(day | (first > 1), first, 1 - first)
        found = ok.any(axis=1)
        signs = np.stack([sign[n] for n in _LIFE_POINTS], axis=1)[rows, first]
        hurt = np.zeros(f.n, dtype=bool)
        for p in ('Mars', 'Saturn'):
            hurt |= _HARD_GAPS[_sign_gap(planet_signs[:, IDX[p]], signs)]
        return {
            'hyleg': np.where(found, first, -1),
            'alcocoden': np.where(found, np.stack([giver[n] for n in _LIFE_POINTS], axis=1)[rows, first], -1),
            'oikodespotes': np.where(found, _DOMICILE[signs], -1),
            'afflicted': found & hurt,
        }
    return v._cached('life:' + method, build)


def lifespan(item, method, point, planet):
    order = ('sun', 'moon', 'asc', 'fortune', 'syzygy')

    def run(v):
        if item == 'kurios_is':
            return life_kurios(v) == IDX.get(planet, -1)
        st = life_state(v, method)
        if item in ('hyleg_is', 'epikratetor_is'):
            return st['hyleg'] == (order.index(point) if point in order else -1)
        if item == 'medical_crisis':
            return st['afflicted']
        return st['alcocoden' if item == 'alcocoden_is' else 'oikodespotes'] == IDX.get(planet, -1)
    return run


def _conjoined(v, a, b, sep):
    """cores._chart_in_orb(相位 0) 的成片写法。"""
    policy = faspects._orbPolicy if isinstance(faspects._orbPolicy, dict) else {}
    mode = policy.get('mode', 'perObject')
    if mode == 'byAspect':
        return v.under(sep, faspects._BY_ASPECT_ORBS.get(0, faspects.MAX_MINOR_ASP_ORB))
    if mode in ('wholeSign', 'wholeSignMoiety'):
        same = v.planet_sign(a) == v.planet_sign(b)
        if mode == 'wholeSign':
            return same
        return same & v.under(sep, (cores._eff_orb(a) + cores._eff_orb(b)) / 2.0)
    return v.under(sep, cores._chart_orb(a, b))


def accidental_scores(v, pid):
    """_accidental_score_at 逐项同式。"""
    from astrostudy import election_scan_ext as ext
    from astrostudy.perchart import ARCUS_VISIONIS

    def build(v):
        f, eff = v.f, v.ctx.eff
        lon, sun = f.lon(pid), f.lon('Sun')
        h = v.planet_house(pid)
        score = np.where(_in((1, 4, 7, 10), 13)[h], 5, np.where(_in((2, 5, 8, 11), 13)[h], 3, -2))
        if pid not in ('Sun', 'Moon'):
            mean = abs(fprops.object.meanMotion.get(pid, 1.0))
            score = score + np.where(v.under(np.abs(f.need('speed:' + pid)[0]), mean, SPEED_MARGIN), -2, 2)
        if pid != 'Sun':
            el = cores._wrap180(lon - sun)
            if pid in ext._ACC_OUTER:
                score = score + 2 * v.negative(el)
            elif pid in ext._ACC_INNER:
                score = score + 2 * ~v.negative(el)
            arcus = ARCUS_VISIONIS.get(pid)
            if arcus is not None:
                d = np.abs(el)
                heart = v.under(d, eff['cazimiOrb'])
                burnt = v.under(d, eff['combustOrb'])
                free = ~v.under(d, arcus)
                score = score + np.where(heart, 5, np.where(burnt, -5, np.where(free, 5, 0)))
        if pid == 'Moon':
            score = score + np.where(v.negative(cores._wrap180(lon - sun)), -2, 2)
        for bid, w in (('Jupiter', 5), ('Venus', 4), ('Saturn', -5), ('Mars', -4)):
            if bid != pid:
                sep = np.abs(cores._wrap180(lon - f.lon(bid)))
                score = score + w * _conjoined(v, pid, bid, sep)
        score = score + 5 * (v.whole_house(pid) == ext._JOY_HOUSE.get(pid))
        if pid not in ext._ACC_MALEFICS:
            left = right = False
            for mid in ext._ACC_MALEFICS:
                el = cores._wrap180(f.lon(mid) - lon)
                close, before = v.under(np.abs(el), 7.0), v.negative(el)
                left = left | (close & before)
                right = right | (close & ~before)
            score = score - 5 * (left & right)
        return score
    return v._cached('accidental:' + pid, build)


def accidental(planet, op, value):
    def run(v):
        _prefetch(v)
        n = accidental_scores(v, planet)
        if op == 'gte':
            return n >= value
        if op == 'lte':
            return n <= value
        best = np.ones(v.f.n, dtype=bool)
        for p in SEVEN:
            if p != planet:
                best &= n > accidental_scores(v, p)
        return best
    return run


def in_house(planet, houses, whole_sidereal):
    want = _in(houses, 13)
    return lambda v: want[v.whole_house(planet) if whole_sidereal else v.planet_house(planet)]


def cusp_in_sign(index, signs):
    return lambda v: _in([s for s in signs if 0 <= s < 12], 12)[v.cusp_sign(index)]


def boundary_gap(which, center, half):
    """上升('asc')/ 某宫头离「座界附近那一段」正中多远,减去半宽。"""
    def run(v):
        lon = v.f.asc() if which == 'asc' else v.cusps()[:, which]
        d = (lon - v.f.off() - center) % 30.0
        return np.minimum(d, 30.0 - d) - half
    return run


def talisman(decans):
    want = _in(decans, 37)

    def decan(v, lon):
        x = lon % 360.0
        v.bad |= near(x, 10.0)
        return np.minimum((x // 10.0).astype(np.int64), 35) + 1
    return lambda v: want[decan(v, v.f.asc() - v.f.off())] | want[decan(v, v.f.lon('Moon') - v.f.off())]


def hemisphere(planets, key, compare):
    """半球计数。compare(该侧颗数) → 布尔;None = 严格多于其余三侧(另一轴两侧恒为零,只要有星就多于它们)。"""
    def run(v):
        f = v.f
        f.need(*['lon:' + p for p in planets])
        axis = f.asc() if key in ('above', 'below') else f.mc()
        first = np.zeros(f.n, dtype=np.int64)
        for p in planets:
            first += v.under((f.lon(p) - axis) % 360.0, 180.0)
            v.bad |= near(f.lon(p) - axis, 360.0)
        rest = len(planets) - first
        mine, other = (first, rest) if key in ('below', 'east') else (rest, first)
        return (mine > other) & (mine > 0) if compare is None else compare(mine)
    return run


def diurnal(buffer):
    return lambda v: v.is_day(buffer)


def of_sect(planet, buffer):
    def run(v):
        day = v.is_day(buffer)
        if planet in ('Sun', 'Jupiter', 'Saturn'):
            return day
        if planet in ('Moon', 'Venus', 'Mars'):
            return ~day
        return v.negative(cores._wrap180(v.f.lon('Mercury') - v.f.lon('Sun'))) == day
    return run


def house_joy(planet, house):
    return lambda v: v.whole_house(planet) == house


def hayyiz(planet, buffer, levels):
    """_hayyiz_level:在地平上(半弧法,与真地平昼夜是两个判据)且宗派、阴阳座相合。"""
    faction = fprops.object.faction.get(planet)

    def run(v):
        decl, ha = v.f.horizon(planet)
        x = np.tan(decl) * np.tan(np.radians(v.ctx.lat))
        v.bad |= np.abs(np.abs(x) - 1.0) < 1e-4   # 恰好擦着地平转一圈的赤纬:半弧对误差极敏感
        arc = 90.0 + np.degrees(np.arcsin(np.clip(x, -1.0, 1.0)))
        up = v.under(np.abs(cores._wrap180(np.degrees(ha))), arc + 0.0003)
        day = v.is_day(buffer)
        male = v.planet_sign(planet) % 2 == 0
        if faction not in (fconst.DIURNAL, fconst.NOCTURNAL):   # 水星不属昼夜两宗:恒无得时
            level = {}
        elif faction == fconst.DIURNAL:
            level = {'Hayyiz': day & male, 'InWrongPos': ~day & ~male}
        elif planet == 'Mars':
            level = {'Hayyiz': ~day & male, 'DemiHayyiz': ~day & ~male, 'InWrongPos': day & male}
        else:
            level = {'Hayyiz': ~day & ~male, 'InWrongPos': day & male}
        named = np.zeros(v.f.n, dtype=bool)
        out = np.zeros(v.f.n, dtype=bool)
        for name, hit in level.items():
            named |= hit & up
            if name in levels:
                out |= hit & up
        return out | ~named if 'None' in levels else out
    return run


def doryphory(planet, buffer):
    """护卫:同宗星距宗派光 −15°..−7°。"""
    def run(v):
        f = v.f
        day = v.is_day(buffer)
        east = v.negative(cores._wrap180(f.lon('Mercury') - f.lon('Sun')))
        out = np.zeros(f.n, dtype=bool)
        for is_day, light, own in ((True, 'Sun', ('Jupiter', 'Saturn')), (False, 'Moon', ('Venus', 'Mars'))):
            for p in own + ('Mercury',):
                if planet not in ('any', p):
                    continue
                el = cores._wrap180(f.lon(p) - f.lon(light))
                hit = (day == is_day) & ~v.under(el, -15.0) & v.under(el, -7.0)
                out |= hit & (east == is_day) if p == 'Mercury' else hit
        return out
    return run


def point_gap(planet, point, branch, orb):
    """星与点成某相位的残差:|角差| − 容许度。"""
    return lambda v: np.abs(cores._wrap180(cores._wrap180(v.f.lon(planet) - v.point_lon(point)) - branch)) - orb


def _point_decl(v, point):
    return np.degrees(np.arcsin(np.sin(np.radians(v.f.eps())) * np.sin(np.radians(v.point_lon(point)))))


def parallel_gap(planet, point, sign, orb):
    """平行(sign=-1)/ 反平行(sign=1)的残差。"""
    return lambda v: np.abs(v.f.need('decl:' + planet)[0] + sign * _point_decl(v, point)) - orb


def mirror_gap(planet, axis, point, orb):
    """映点(axis=180)/ 反映点(axis=360)与点的残差。"""
    return lambda v: np.abs(cores._wrap180((axis - v.f.lon(planet)) - v.point_lon(point))) - orb


def star_gap(star_lon, point, orb):
    return lambda v: np.abs(cores._wrap180(v.point_lon(point) - star_lon)) - orb


def midpoint_gap(a, b, point, modulus, orb):
    def run(v):
        x, y = v.f.lon(a), v.f.lon(b)
        mid = x if a == b else np.where(np.abs(x - y) > 180.0, (x + y) / 2.0 + 180.0, (x + y) / 2.0) % 360.0
        d = (mid - v.point_lon(point)) % modulus
        return np.minimum(d, modulus - d) - orb
    return run


def horizon_gap(planet, kind, op, bounds):
    """方位(swisseph azalt:自南起向西)/ 真高度的残差。"""
    def run(v):
        sine = v.f.sin_altitude(planet)
        v.bad |= np.abs(sine) > 0.9998   # 天顶 / 天底一度以内:方位与高度对误差极敏感
        if kind == 'altitude':
            x = np.degrees(np.arcsin(np.clip(sine, -1.0, 1.0)))
        else:
            decl, ha = v.f.horizon(planet)
            phi = np.radians(v.ctx.lat)
            x = np.degrees(np.arctan2(np.sin(ha), np.cos(ha) * np.sin(phi) - np.tan(decl) * np.cos(phi))) % 360.0
            return np.abs(cores._wrap180(x - bounds[0])) - bounds[1]
        if op in ('gt', 'gte'):
            return bounds[0] - x
        if op in ('lt', 'lte'):
            return x - bounds[0]
        if op == 'eq':
            return np.abs(x - bounds[0]) - bounds[1]
        return np.maximum(bounds[0] - x, x - bounds[1])
    return run


# ---------------------------------------------------------------------------
# 气质:整盘按整秒起,时刻先归到那一秒
# ---------------------------------------------------------------------------

_ELEMENTS = tuple(fprops.base.elements)
_EL = {e: i for i, e in enumerate(_ELEMENTS)}
_SIGN_EL = np.array([_EL[fprops.sign.element[s]] for s in fconst.LIST_SIGNS])
_SEASON_EL = np.array([_EL[fprops.base.sunseasonElement[fprops.sign.sunseason[s]]] for s in fconst.LIST_SIGNS])
_PHASE_EL = np.array([_EL[fprops.base.moonphaseElement[p]] for p in (
    fconst.MOON_FIRST_QUARTER, fconst.MOON_SECOND_QUARTER, fconst.MOON_THIRD_QUARTER, fconst.MOON_LAST_QUARTER)])
_PLANET_EL = np.array([_EL[fprops.object.element[p]] for p in SEVEN])


def _aspecting(v, sep, aspects, orb_a, orb_b, raw_a, sign_a, sign_b):
    """flatlib aspects.isAspecting:相位表里头一个够得着的相位,且偏离小于施方自己的轨。sep = 两点最短角距。"""
    policy = faspects._orbPolicy
    mode = policy['mode']
    taken = np.zeros(v.f.n, dtype=bool)
    hit = np.zeros(v.f.n, dtype=bool)
    for asp in aspects:
        orb = np.abs(sep - asp)
        if mode == 'byAspect':
            ok = v.under(orb, faspects._BY_ASPECT_ORBS.get(asp, faspects.MAX_MINOR_ASP_ORB))
        elif mode in ('wholeSign', 'wholeSignMoiety'):
            ok = _sign_gap(sign_a, sign_b) * 30 == asp
            if mode == 'wholeSignMoiety':
                ok = ok & v.under(orb, (orb_a + orb_b) / 2.0)
        else:
            ok = v.under(orb, max(orb_a, orb_b))
        now = ok & ~taken
        hit |= now & v.under(orb, raw_a)
        taken |= ok
    return hit


def temperament_table(v):
    """protocols.temperament.getFactors → 四元素计数 (n, 4)。"""
    def build(v):
        f = v.f
        names = ['lon:' + p for p in SEVEN] + ['eps', 'sid', 'chartoff']
        f.need(*names)
        shift = f.need('chartoff')[0]
        lon = [(f.lon(p) - shift) % 360.0 for p in SEVEN]
        asc = (f.asc() - shift) % 360.0
        sign = [v.sign(x) for x in lon]
        asc_sign = v.sign(asc)
        signs = np.stack(sign, axis=1)
        rows = np.arange(f.n)
        count = np.zeros((f.n, 4), dtype=np.int64)

        def add(element, when=None):
            if when is None:
                count[rows, element] += 1
            else:
                count[rows[when], element[when]] += 1

        sun, moon = IDX['Sun'], IDX['Moon']
        gap = (lon[moon] - lon[sun]) % 360.0
        v.bad |= near(gap, 90.0)
        phase = _PHASE_EL[np.minimum((gap // 90.0).astype(np.int64), 3)]
        season = _SEASON_EL[sign[sun]]
        # 单独计分的元素:日按季、月按相、余星按本性;参与相位时余星改按所在座
        plain = [season if i == sun else (phase if i == moon else np.full(f.n, _PLANET_EL[i])) for i in range(7)]
        by_sign = [season if i == sun else (phase if i == moon else _SIGN_EL[sign[i]]) for i in range(7)]

        add(_SIGN_EL[asc_sign])
        ruler = np.array([IDX[essential.ruler(s)] for s in fconst.LIST_SIGNS])
        lord = ruler[asc_sign]
        add(np.stack(plain, axis=1)[rows, lord])
        add(_SIGN_EL[signs[rows, lord]])
        add(_SIGN_EL[sign[moon]])
        add(phase)
        add(_SIGN_EL[signs[rows, ruler[sign[moon]]]])
        add(season)

        if f.sky.houses().whole:
            start = asc_sign * 30.0
            size = 30.0
        else:
            cusps = v.cusps()
            start = (cusps[:, 0] - shift) + (House._OFFSET or -House._CUSP_EPS)
            size = (cusps[:, 1] - cusps[:, 0]) % 360.0
        for i, p in enumerate(SEVEN):
            d = (lon[i] - start) % 360.0
            v.bad |= near(d, 360.0)
            inside = v.under(d, size)
            add(plain[i], inside)
            raw = float(fprops.object.orb[p])
            eff = float(cores._eff_orb(p))
            sep = np.abs(cores._wrap180(lon[i] - asc))
            add(plain[i], _aspecting(v, sep, (0,), eff, -1.0, raw, sign[i], asc_sign) & ~inside)
            add(by_sign[i], _aspecting(v, sep, (60, 90, 120, 180), eff, -1.0, raw, sign[i], asc_sign))
            if i != moon:
                sep = np.abs(cores._wrap180(lon[i] - lon[moon]))
                other = float(cores._eff_orb('Moon'))
                add(plain[i], _aspecting(v, sep, (0,), eff, other, raw, sign[i], sign[moon]))
                add(by_sign[i], _aspecting(v, sep, (60, 90, 120, 180), eff, other, raw, sign[i], sign[moon]))
        return count
    return v._cached('temperament', build)


def temperament(kind, value, limit):
    """limit = ('gte' / 'lte', 数) 或 None = 严格最多。"""
    temper = [fprops.base.elementTemperament[e] for e in _ELEMENTS]

    def run(v):
        count = temperament_table(v)
        if kind == 'temperament':
            table = {name: count[:, i] for i, name in enumerate(temper)}
        else:
            table = {}
            for i, name in enumerate(temper):
                for q in fprops.base.temperamentQuality[name]:
                    table[q] = table.get(q, 0) + count[:, i]
        mine = table[value]
        if limit is None:
            best = np.ones(v.f.n, dtype=bool)
            for name, n in table.items():
                if name != value:
                    best &= mine > n
            return best
        return mine >= limit[1] if limit[0] == 'gte' else mine <= limit[1]
    return run


