# -*- coding: utf-8 -*-
"""短过取样步长的时段也搜得到(election_scan_pieces):逐条拿真漏过的时段,和「同一判定密密取样」两头核对。

宫头、上升离座界那几条不经引擎,直接用 swisseph 的宫头逐刻核对。"""
import bisect

import pytest
import swisseph

from astrostudy import election_scan as es
from astrostudy import india_election_scan as ies
from astrostudy import qizheng_election_scan as qes

BJ = dict(zone='+08:00', gpsLat=39.9, gpsLon=116.4)
LONDON = dict(zone='+00:00', gpsLat=51.5074, gpsLon=-0.1278)


def leaf(t, **p):
    return {'type': t, 'params': p}


def scan(cond, start, end, engine=es, place=BJ, **over):
    data = dict(startDate=start, startTime='00:00:00', endDate=end, endTime='00:00:00', hsys=1, zodiacal=0, ad=1, precision='second',
                conditions=cond, **place)
    data.update(over)
    rsp = engine.scan(data)
    assert 'err' not in rsp, rsp
    return rsp['intervals']


def jd_of(text, zone=8.0):
    day, _, clock = text.partition(' ')
    y, m, d = (int(x) for x in day.split('-'))
    hh, mm, ss = (int(x) for x in clock.split(':'))
    return swisseph.julday(y, m, d, hh + mm / 60.0 + ss / 3600.0) - zone / 24.0


def covers(rows, start, end):
    """有一行恰好是 start~end(两头各容两秒)。"""
    a, b = jd_of(start), jd_of(end)
    return any(abs(r['startJd'] - a) < 2.5 / 86400 and abs(r['endJd'] - b) < 2.5 / 86400 for r in rows)


def test_moon_between_two_orbs_for_half_an_hour():
    rows = scan(leaf('considerations', item='moon_voc', vocMode='classic'), '2027/01/20', '2027/01/30')
    assert covers(rows, '2027-01-26 02:29:18', '2027-01-26 02:59:24')


@pytest.mark.parametrize('item,start,end,a,b', [
    ('lone_moon', '2026/07/05', '2026/07/10', '2026-07-07 23:27:05', '2026-07-07 23:57:10'),
    ('eight_kill', '2026/12/25', '2026/12/28', '2026-12-26 06:19:54', '2026-12-26 07:39:25'),
])
def test_patterns_that_turn_with_the_houses(item, start, end, a, b):
    assert covers(scan(leaf('pattern_overview', item=item), start, end), a, b)


def near_boundary_truth(index, orb, jd0, jd1, place):
    """swisseph 宫头每十秒看一次:贴着座界的各段(段数与起止)。"""
    out, inside, step = [], False, 10.0 / 86400.0
    for i in range(int((jd1 - jd0) / step)):
        jd = jd0 + i * step
        cusps, axes = swisseph.houses_ex(jd, place['gpsLat'], place['gpsLon'], b'P')
        off = (axes[0] if index == 'asc' else cusps[index]) % 30.0
        now = off <= orb or off >= 30.0 - orb
        if now and not inside:
            out.append([jd, jd])
        if now:
            out[-1][1] = jd
        inside = now
    return out


@pytest.mark.parametrize('cond,index', [
    (leaf('cusp_state', house=1, mode='near_boundary', orb=0.5), 0),
    (leaf('cusp_state', house=11, mode='near_boundary', orb=0.3), 10),
    (leaf('considerations', item='asc_near_boundary', earlyDeg=0.5, lateDeg=29.5), 'asc'),
])
def test_a_degree_passes_in_under_two_minutes_at_london(cond, index):
    rows = scan(cond, '2026/12/24', '2026/12/26', place=LONDON, hsys=3)
    orb = cond['params'].get('orb', 0.5)
    want = near_boundary_truth(index, orb, jd_of('2026-12-24 00:00:00', 0.0), jd_of('2026-12-26 00:00:00', 0.0), LONDON)
    assert len(rows) == len(want) == 24
    for r, (a, b) in zip(rows, want):
        assert abs(r['startJd'] - a) < 12.0 / 86400 and abs(r['endJd'] - b) < 12.0 / 86400


@pytest.mark.parametrize('house,start,end,a,b', [
    (7, '2027/02/01', '2027/02/04', '2027-02-02 11:47:08', '2027-02-02 11:51:46'),
    (8, '2027/02/26', '2027/03/01', '2027-02-27 07:34:33', '2027-02-27 07:44:23'),
    (7, '2027/03/14', '2027/03/17', '2027-03-15 23:16:08', '2027-03-15 23:21:43'),
])
def test_india_house_between_two_sign_changes(house, start, end, a, b):
    rows = scan(leaf('bhava_from_lagna', body='Moon', group='', values=[house]), start, end, engine=ies)
    assert covers(rows, a, b)
    mid = 0.5 * (jd_of(a) + jd_of(b))
    for other in range(1, 13):
        if other != house:
            others = scan(leaf('bhava_from_lagna', body='Moon', group='', values=[other]), start, end, engine=ies)
            assert not any(r['startJd'] < mid < r['endJd'] for r in others)


CASES = [
    leaf('considerations', item='moon_voc', vocMode='by_sign_orb'),
    leaf('light_dynamics', item='prohibition'),
    leaf('light_dynamics', item='void'),
    leaf('light_dynamics', item='translation'),
    leaf('besieged', target='Moon', besiegerA='Mars', besiegerB='Saturn', mode='ray', orbLeft=4, orbRight=4),
    leaf('dignity_state', planet='Moon', states=['peregrine', 'feral'], require='all'),
    leaf('pattern_overview', item='sentient_link'),
    leaf('pattern_overview', item='eight_kill'),
    leaf('pattern_overview', item='apriori_power'),
    leaf('reception', planetA='Moon', planetB='Venus', requireAspect=True),
    leaf('aspect_pattern', pattern='t_square', orb=3),
]


def disagreements(pred, jd0, jd1, ivs):
    """判定函数自己每两分钟看一次,与区间不一致的时刻(端点两侧三秒不比)。"""
    starts, edges = [a for a, _ in ivs], sorted(x for iv in ivs for x in iv)
    wrong = []
    for i in range(1, int((jd1 - jd0) * 720)):
        jd = jd0 + i / 720.0
        k = bisect.bisect_left(edges, jd)
        if any(abs(jd - edges[j]) < 3.0 / 86400 for j in (k - 1, k) if 0 <= j < len(edges)):
            continue
        j = bisect.bisect_right(starts, jd) - 1
        if bool(pred(jd)) != (j >= 0 and jd < ivs[j][1]):
            wrong.append(swisseph.revjul(jd + 8 / 24))
    return wrong


@pytest.mark.parametrize('cond', CASES, ids=lambda c: '-'.join(str(v) for v in list(c['params'].values())[:3]))
def test_no_window_is_skipped_for_the_moon(cond, monkeypatch):
    held, plain = [], es.true_intervals

    def spy(pred, jd0, jd1, step, *args, **kw):
        out = plain(pred, jd0, jd1, step, *args, **kw)
        held.append((pred, jd0, jd1, out))
        return out
    monkeypatch.setattr(es, 'true_intervals', spy)
    scan(cond, '2027/01/18', '2027/01/30')
    assert disagreements(*held[0]) == []


def test_no_window_is_skipped_for_two_bodies_in_one_palace(monkeypatch):
    held, plain = [], qes.cut_intervals

    def spy(pred, jd0, jd1, cuts):
        out = plain(pred, jd0, jd1, cuts)
        held.append((pred, jd0, jd1, out))
        return out
    monkeypatch.setattr(qes, 'cut_intervals', spy)
    rows = scan(leaf('body_rel', bodyA='月', bodyB='水', rel='same'), '2027/01/01', '2027/03/01', engine=qes)
    assert len(rows) >= 2
    assert disagreements(*held[0]) == []


@pytest.mark.parametrize('cond,want', [
    (leaf('in_house', planet='Sun', houses=[10]), '日在 10 宫'),
    (leaf('numeric', planet='Sun', field='Long', op='between', value=270, value2=271), '日 Long = 270°'),
])
def test_explained_value_agrees_with_the_verdict_in_the_sidereal_zodiac(cond, want):
    over = dict(zodiacal=1, hsys=0, siderealMode='lahiri')
    rows = scan(cond, '2026/12/24', '2027/01/20', **over)
    data = dict(t=rows[0]['pick'], hsys=0, zodiacal=1, siderealMode='lahiri', ad=1, conditions=cond, **BJ)
    rsp = es.explain(data)
    text = str(rsp)
    assert want in text, text


@pytest.mark.parametrize('angle', [150.0, 30.0])
@pytest.mark.parametrize('want', [dict(motion='applying'), dict(motion='separating'), dict(side='dexter'), dict(side='sinister')])
def test_wide_orb_joins_both_sides(angle, want):
    """容许度放到 30° 时,30° / 150° 的左右两边连成一片:入相 / 出相、左右相位要在 0° / 180° 处换边,不能整片算成一边。"""
    rows = scan(leaf('aspect', planetA='Moon', planetB='Sun', angle=angle, orb=30.0, partile='off', **{'motion': 'any', 'side': 'any', **want}), '2026-01-01', '2026-01-24')
    spans = [(jd_of(r['start']), jd_of(r['end'])) for r in rows]

    def gap(jd):
        moon, sun = (swisseph.calc_ut(jd, b, swisseph.FLG_MOSEPH)[0][0] for b in (swisseph.MOON, swisseph.SUN))
        return (moon - sun + 180.0) % 360.0 - 180.0

    def off(jd):
        return min(abs((gap(jd) - b + 180.0) % 360.0 - 180.0) for b in (angle, -angle))

    wrong, jd, end = [], jd_of('2026-01-01 00:10:00'), jd_of('2026-01-23 23:50:00')
    while jd < end:
        inside = off(jd) < 30.0
        if inside and 'motion' in want:
            inside = (off(jd + 1e-4) < off(jd - 1e-4)) == (want['motion'] == 'applying')
        elif inside:
            inside = (gap(jd) > 0) == (want['side'] == 'dexter')   # 甲月乙日:日在月的逆黄道序方向 = 右
        near = any(abs(jd - x) < 0.01 for s in spans for x in s)
        if not near and inside != any(s <= jd <= e for s, e in spans):
            wrong.append(jd)
        jd += 0.02
    assert spans and not wrong, wrong[:5]
