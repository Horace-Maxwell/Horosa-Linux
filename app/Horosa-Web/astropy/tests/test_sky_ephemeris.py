"""天文馆的星历取样与天象表:插值回来要落在星历上;旋转矩阵与星历库同口径;天象对得上已知的历史事实。"""
import base64
import math

import numpy as np
import pytest
import swisseph as swe

from astrostudy import sky_ephemeris as E

JD = 2461396.5          # 2026-12-22 0h UT


def _hermite(a, b, h, s):
    return ((1 + 2 * s) * (1 - s) ** 2 * a[:3] + s * (1 - s) ** 2 * h * a[3:]
            + s * s * (3 - 2 * s) * b[:3] + s * s * (s - 1) * h * b[3:])


def _pos(block):
    return np.frombuffer(base64.b64decode(block['pos'])).reshape(block['n'], len(block['order']), 6)


@pytest.mark.parametrize('step,limit', [(0.25, 0.05), (1.0, 8.0)])
def test_interpolated_positions_match_ephemeris(step, limit):
    b = E.ephem_block(JD, JD + 40 * step, step)
    p = _pos(b)
    for j, (_name, ipl) in enumerate(E.BODIES):
        for i in range(0, 40, 3):
            got = _hermite(p[i, j], p[i + 1, j], step, 0.37)
            want = np.array(swe.calc_ut(JD + (i + 0.37) * step, ipl, E._J2000_XYZ)[0][:3])
            assert np.linalg.norm(got - want) / np.linalg.norm(want) * 206265 < limit


@pytest.mark.parametrize('jd', [JD, 990558.0, 2451545.0, 2816788.0])
def test_rotation_reproduces_true_equator_of_date(jd):
    E._fswe.ensureEphePath()
    r = E.rotation_to_date(jd)
    assert np.allclose(r @ r.T, np.eye(3), atol=1e-12)
    for ipl in (swe.MOON, swe.VENUS, swe.PLUTO):
        a = np.array(swe.calc_ut(jd, ipl, E._J2000_XYZ)[0][:3])
        d = np.array(swe.calc_ut(jd, ipl, E._DATE_XYZ)[0][:3])
        assert np.linalg.norm(r @ a - d) / np.linalg.norm(d) * 206265 < 1e-3


def test_sidereal_time_from_line_plus_residual():
    b = E.ephem_block(JD, JD + 10, 0.25)
    g = np.frombuffer(base64.b64decode(b['nodes']['gst']))
    a0, rate = b['sidereal']
    for i, r in enumerate(g):
        jd = b['nodes']['jd0'] + i * b['nodes']['step']
        d = (a0 + rate * (jd - 2451545.0) + r - swe.sidtime(jd) * 15) % 360
        assert min(d, 360 - d) < 1e-6


def test_bad_ranges_are_refused():
    for args in ((JD, JD - 1, 1), (JD, JD + 1e5, 0.25), (float('nan'), JD, 1)):
        with pytest.raises(ValueError):
            E.ephem_block(*args)


def test_minor_planets_outside_their_ephemeris_are_blank_not_wrong():
    b = E.ephem_block(990558.0, 990560.0, 1)
    p = _pos(b)
    assert np.isfinite(p[:, :10]).all()                       # 日月行星仍在
    for j in range(10, 14):
        assert np.isfinite(p[:, j]).all() or np.isnan(p[:, j]).all()


def _day(jd):
    y, m, d, _h = swe.revjul(jd)
    return (y, m, d)


def test_known_events():
    ev = E.sky_events(JD, 39.9042, 116.4074)
    assert all(a['jd'] <= b['jd'] for a, b in zip(ev, ev[1:])) and all(e['jd'] >= JD - 1e-6 for e in ev)
    pick = lambda **kw: [e for e in ev if all(e.get(k) == v for k, v in kw.items())]
    assert _day(pick(kind='moonPhase', phase='full')[0]['jd']) == (2026, 12, 24)
    total = pick(kind='solarEclipse', type='total')
    assert total and _day(total[0]['jd']) == (2035, 9, 2)      # 2035-09-02 北京日全食
    assert _day(pick(kind='season', season='march')[0]['jd']) == (2027, 3, 20)
    assert _day(pick(kind='opposition', body='Mars')[0]['jd']) == (2027, 2, 19)
    gem = pick(kind='meteors', code='GEM')[0]
    assert _day(gem['jd'])[1:] in ((12, 14), (12, 13)) and gem['zhr'] == 150


def test_rise_set_is_for_that_day_only():
    """月亮每个朔望月总有一天不升、一天不落:那天报「没有」,不报第二天的时刻。"""
    from websrv import webplanetariumsrv as W
    E._fswe.ensureEphePath()
    missing = 0
    for d in range(30):
        start = JD - 8 / 24 + d
        r = W._rise_set_for_body(start, swe.MOON, [116.4, 39.9, 50.0], 1013.25, 15.0, 8 / 24)
        for k in ('rise', 'transit', 'set'):
            if r[k] is None:
                missing += 1
            else:
                assert start <= r[k]['jd'] < start + 1
    assert missing >= 2
