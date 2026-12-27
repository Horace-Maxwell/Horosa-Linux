# -*- coding: utf-8 -*-
"""窄窗不漏、走向不判反:引擎给的区间,逐刻用裸 swisseph 直算核对,每一个取样时刻都要一致。

核对不经引擎的谓词:只取两星黄经与日速,按条件的定义直接判。取样点离区间端点不足两秒的不比(端点两侧的归属没有意义)。
"""
import bisect

import pytest
import swisseph

from astrostudy import election_scan as es

BODY = {'Sun': swisseph.SUN, 'Moon': swisseph.MOON, 'Mercury': swisseph.MERCURY, 'Venus': swisseph.VENUS, 'Mars': swisseph.MARS,
        'Jupiter': swisseph.JUPITER, 'Saturn': swisseph.SATURN}
FLAGS = swisseph.FLG_SWIEPH | swisseph.FLG_SPEED


def pos(jd, body):
    v = swisseph.calc_ut(jd, BODY[body], FLAGS)[0]
    return v[0], v[3]


def wrap(x):
    return (x + 180.0) % 360.0 - 180.0


def scan(cond, start, end, **over):
    data = dict(startDate=start, startTime='00:00:00', endDate=end, endTime='00:00:00', zone='+00:00', gpsLat=39.9042, gpsLon=116.4074,
                hsys=0, zodiacal=0, ad=1, precision='minute', conditions=cond)
    data.update(over)
    rsp = es.scan(data)
    assert 'err' not in rsp, rsp
    y, m, d = (int(x) for x in start.split('/'))
    y2, m2, d2 = (int(x) for x in end.split('/'))
    return [(r['startJd'], r['endJd']) for r in rsp['intervals']], swisseph.julday(y, m, d, 0.0), swisseph.julday(y2, m2, d2, 0.0)


def check(cond, truth, start, end, step=0.004, **over):
    ivs, jd0, jd1 = scan(cond, start, end, **over)
    edges = sorted(x for iv in ivs for x in iv)
    starts = [iv[0] for iv in ivs]
    wrong, hit = [], 0
    n = int((jd1 - jd0) / step)
    for i in range(1, n):
        jd = jd0 + i * step
        k = bisect.bisect_left(edges, jd)
        if any(abs(jd - edges[j]) < 2.0 / 86400 for j in (k - 1, k) if 0 <= j < len(edges)):
            continue
        j = bisect.bisect_right(starts, jd) - 1
        inside = j >= 0 and jd < ivs[j][1]
        want = bool(truth(jd))
        hit += want
        if inside != want:
            wrong.append(jd)
    assert not wrong, '{0} 个时刻不一致,头一个 {1}'.format(len(wrong), swisseph.revjul(wrong[0]))
    assert hit, '这个窗口里应当有命中'
    return ivs


def leaf(t, **p):
    return {'type': t, 'params': p}


@pytest.mark.parametrize('a,b,angle,orb,start,end', [
    ('Sun', 'Mars', 0, 8, '2026/01/01', '2026/02/01'),
    ('Sun', 'Venus', 0, 8, '2024/06/01', '2024/07/01'),
    ('Venus', 'Mars', 0, 8, '2026/01/01', '2026/02/01'),
    ('Mercury', 'Jupiter', 60, 6, '2025/08/01', '2025/10/30'),
    ('Moon', 'Saturn', 90, 5, '2026/03/01', '2026/03/20'),
])
def test_same_degree_never_skips_a_window(a, b, angle, orb, start, end):
    def truth(jd):
        la, lb = pos(jd, a)[0], pos(jd, b)[0]
        return abs(abs(wrap(la - lb)) - angle) < orb and int(la % 30) == int(lb % 30)
    check(leaf('aspect', planetA=a, planetB=b, angle=angle, orb=orb, partile='same_degree'), truth, start, end)


def test_same_degree_uses_the_degrees_of_the_zodiac_in_use():
    """恒星黄道的盘按恒星度数比(跟相位表的「正」同一判据)。"""
    swisseph.set_sid_mode(swisseph.SIDM_LAHIRI)

    def truth(jd):
        ay = swisseph.get_ayanamsa_ex_ut(jd, swisseph.FLG_SWIEPH)[1]
        la, lb = pos(jd, 'Sun')[0], pos(jd, 'Mars')[0]
        return abs(wrap(la - lb)) < 8 and int((la - ay) % 30) == int((lb - ay) % 30)
    check(leaf('aspect', planetA='Sun', planetB='Mars', angle=0, orb=8, partile='same_degree'), truth, '2026/01/01', '2026/01/20',
          zodiacal=1, siderealAyanamsa='lahiri')


@pytest.mark.parametrize('motion', ['applying', 'separating'])
@pytest.mark.parametrize('a,b,angle,orb,start,end', [
    ('Mercury', 'Mars', 0, 6, '2028/06/01', '2028/07/01'),
    ('Mercury', 'Mars', 60, 6, '2025/07/20', '2025/09/01'),
    ('Venus', 'Mars', 0, 6, '2026/01/01', '2026/02/01'),
    ('Mercury', 'Venus', 0, 7, '2024/07/15', '2024/09/01'),
])
def test_motion_turns_at_exact_and_at_the_turning_point(motion, a, b, angle, orb, start, end):
    def truth(jd):
        (la, va), (lb, vb) = pos(jd, a), pos(jd, b)
        d = wrap(la - lb)
        r = min((wrap(d - x) for x in ({0, 180} & {angle} or {angle, -angle})), key=abs)
        return abs(r) < orb and (r * (va - vb) < 0) == (motion == 'applying')
    check(leaf('aspect', planetA=a, planetB=b, angle=angle, orb=orb, motion=motion), truth, start, end)


@pytest.mark.parametrize('a,b,t,modulus,orb,start,end', [
    ('Sun', 'Moon', 'Saturn', 360, 2, '2027/07/01', '2027/08/01'),
    ('Sun', 'Moon', 'Saturn', 360, 2, '2028/01/01', '2028/02/01'),
    ('Sun', 'Moon', 'Mars', 120, 2, '2026/05/01', '2026/06/01'),
    ('Sun', 'Moon', 'Mars', 90, 1, '2026/05/01', '2026/05/20'),
])
def test_midpoint_jump_across_opposition(a, b, t, modulus, orb, start, end):
    def truth(jd):
        la, lb, lt = (pos(jd, x)[0] for x in (a, b, t))
        mid = la + wrap(lb - la) / 2.0
        d = (mid - lt) % modulus
        return min(d, modulus - d) < orb
    check(leaf('midpoint', a=a, b=b, target={'kind': 'planet', 'id': t}, modulus=modulus, orb=orb), truth, start, end)


@pytest.mark.parametrize('start,end', [('2025/04/01', '2025/05/20'), ('2020/10/01', '2020/11/01')])
@pytest.mark.parametrize('state', ['cazimi', 'combust'])
def test_moon_in_the_heart_of_the_sun(state, start, end):
    cz, cb = 17.0 / 60.0, 8.5

    def truth(jd):
        d = abs(wrap(pos(jd, 'Moon')[0] - pos(jd, 'Sun')[0]))
        return d < cz if state == 'cazimi' else cz <= d < cb
    check(leaf('dignity_state', planet='Moon', states=[state]), truth, start, end)


@pytest.mark.parametrize('orb', [0.05, 0.01])
def test_station_with_a_tight_threshold(orb):
    check(leaf('dignity_state', planet='Mercury', states=['station'], stationOrb=orb), lambda jd: abs(pos(jd, 'Mercury')[1]) < orb,
          '2025/07/01', '2025/08/31', step=0.01)


@pytest.mark.parametrize('item,over,lo,hi', [('moon_late_sign', {'lateDeg': 29.5}, 29.5, 30), ('moon_late_sign', {}, 27, 30), ('moon_early_sign', {'earlyDeg': 0.4}, 0, 0.4)])
def test_moon_at_the_very_edge_of_a_sign(item, over, lo, hi):
    check(leaf('considerations', item=item, **over), lambda jd: lo <= pos(jd, 'Moon')[0] % 30 < hi, '2026/01/01', '2026/03/01')


def test_window_that_opens_right_at_the_start_of_the_range():
    """谷底落在搜索范围头一格、末一格里也找得到。"""
    ivs, _a, _b = scan(leaf('dignity_state', planet='Moon', states=['cazimi']), '2025/04/01', '2025/05/20')
    mid = 0.5 * (ivs[0][0] + ivs[0][1])
    for shift in (-0.03, 0.03):
        g = lambda jd: abs(wrap(pos(jd, 'Moon')[0] - pos(jd, 'Sun')[0])) - 17.0 / 60.0  # noqa: E731
        a = mid - 0.025 if shift < 0 else mid - 3.0
        b = mid + 3.0 if shift < 0 else mid + 0.025
        assert es.negative_intervals(g, a, b, 1.0 / 24.0), shift
