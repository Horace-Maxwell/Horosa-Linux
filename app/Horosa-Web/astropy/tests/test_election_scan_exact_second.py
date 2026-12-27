# -*- coding: utf-8 -*-
"""择日结果精确到秒:起止就是条件成立的头一秒与不再成立的头一秒,与排盘主引擎同一刻逐秒对得上;读数写到秒、入出相位按角距的变化判。"""
from datetime import datetime, timedelta

import pytest

from astrostudy import election_scan as es
from astrostudy import india_election_scan as ind
from astrostudy import qizheng_election_scan as qz

BASE = dict(startDate='2026/12/22', startTime='00:00:00', endDate='2027/01/21', endTime='23:59:59', zone='+08:00',
            gpsLat=26.0833, gpsLon=119.3167, hsys=0, zodiacal=0, ad=1, precision='second')


def tree(kind, **params):
    return {'type': 'all', 'conditions': [{'type': kind, 'params': params}]}


def shift(text, sec):
    return (datetime.strptime(text, '%Y-%m-%d %H:%M:%S') + timedelta(seconds=sec)).strftime('%Y-%m-%d %H:%M:%S')


def moon(text):
    from astrostudy.perchart import PerChart
    d, h = text.split(' ')
    p = PerChart(dict(date=d.replace('-', '/'), time=h, zone='+08:00', lat='26n05', lon='119e19', gpsLat=26.0833, gpsLon=119.3167,
                      hsys=0, zodiacal=0, tradition=False, predictive=False, ad=1))
    return p.chart.get('Moon').lon


def test_sign_ingress_matches_main_chart_to_the_second():
    row = es.scan(dict(BASE, conditions=tree('in_sign', planet='Moon', signs=[0])))['intervals'][0]
    assert (row['start'], row['end']) == ('2027-01-14 05:13:36', '2027-01-16 12:43:48')
    assert row['durationSec'] == 199812
    assert (row['pick'], row['pickEnd']) == (row['start'], shift(row['end'], -1))
    assert 0 <= moon(row['start']) < 0.001 and moon(shift(row['start'], -1)) > 359.999
    assert 29.999 < moon(row['pickEnd']) < 30 and moon(row['end']) >= 30


CASES = [
    (es, 'in_sign', dict(planet='Moon', signs=[0, 5])), (es, 'aspect', dict(planetA='Moon', planetB='Sun', angle=120, orb=1)),
    (es, 'aspect', dict(planetA='Moon', planetB='Mars', angle=90, orb=3, motion='applying')), (es, 'in_house', dict(planet='Moon', houses=[1, 10])),
    (qz, 'body_in_xiu', dict(body='月', values=['角', '亢'])), (qz, 'body_in_gong', dict(body='月', values=['卯'])),
    (ind, 'nakshatra', dict(body='Moon', values=[1, 5])), (ind, 'tithi', dict(values=[3])), (ind, 'lagna', dict(values=[4])),
]


@pytest.mark.parametrize('engine,kind,params', CASES)
def test_first_and_last_second_hold_and_neighbours_do_not(engine, kind, params):
    data = dict(BASE, conditions=tree(kind, **params))
    rows = engine.scan(data)['intervals']
    assert rows
    judge = es.explain if engine is es else engine.explain_at

    def ok(text):
        return judge(dict(data, t=text))['tree']['pass']
    for row in rows[:6]:
        assert ok(row['pick']) and ok(row['pickEnd']), row
        if row['start'] > '2026-12-22 00:00:00':
            assert not ok(shift(row['start'], -1)), row
        if row['end'] < '2027-01-21 23:59:59':
            assert not ok(row['end']), row
        assert row['durationSec'] == (datetime.strptime(row['end'], '%Y-%m-%d %H:%M:%S') - datetime.strptime(row['start'], '%Y-%m-%d %H:%M:%S')).total_seconds()


def reading(t, kind, **params):
    return es.explain(dict(BASE, conditions=tree(kind, **params), t=t))['tree']['children'][0]['actual']


def test_readings_are_written_to_the_second():
    assert reading('2027-01-14 05:13:36', 'in_sign', planet='Moon', signs=[0]) == '月在白羊 0°00′00″'
    # 29°59′ 多:不进位成 30°,更不会写成 29°00′
    assert reading('2027-01-14 05:13:35', 'in_sign', planet='Moon', signs=[0]) == '月在双鱼 29°59′59″'
    assert reading('2027-01-16 12:43:47', 'in_sign', planet='Moon', signs=[0]) == '月在白羊 29°59′59″'


def test_applying_follows_the_separation_not_the_faster_body():
    trine = dict(planetA='Moon', planetB='Sun', angle=120, orb=1)
    assert reading('2026-12-28 15:38:18', 'aspect', **trine).endswith('入相位')      # 121° 往 120° 走
    assert reading('2026-12-28 19:19:09', 'aspect', **trine).endswith('出相位')      # 过了 120°
    assert reading('2027-01-18 11:09:05', 'aspect', **trine).endswith('入相位')
    # 与「只要入相位的」筛选同一个判法
    for row in es.scan(dict(BASE, conditions=tree('aspect', motion='applying', **trine)))['intervals']:
        assert reading(row['pick'], 'aspect', **trine).endswith('入相位')
        assert reading(row['pickEnd'], 'aspect', **trine).endswith('入相位')


def test_offsets_equal_the_ones_the_main_chart_subtracts():
    import swisseph
    for jd in (2461421.26, 2460000.5, 2458000.5, 2299160.5):
        got = es._sidereal_offset('lahiri', jd)
        trop = swisseph.calc_ut(jd, swisseph.SUN, swisseph.FLG_SWIEPH)[0][0]
        sid = swisseph.calc_ut(jd, swisseph.SUN, swisseph.FLG_SWIEPH | swisseph.FLG_SIDEREAL)[0][0]
        assert abs((trop - sid - got + 180) % 360 - 180) < 1e-8
    a = ind.IndiaScanContext(BASE)
    a.ayan(2461421.1)      # 同一天里先问过别的时刻,不影响这一刻
    assert a.ayan(2461421.9) == ind.IndiaScanContext(BASE).ayan(2461421.9)


def test_user_ayanamsa_matches_main_chart():
    import swisseph
    ctx = es.ScanContext(dict(BASE, zodiacal=1, siderealAyanamsa='user', userAyanT0=2415020.0, userAyanDeg=22.5))
    got = ctx.ayanamsa_deg(2461421.26)
    swisseph.set_sid_mode(swisseph.SIDM_USER, 2415020.0, 22.5)
    trop = swisseph.calc_ut(2461421.26, swisseph.MOON, swisseph.FLG_SWIEPH)[0][0]
    sid = swisseph.calc_ut(2461421.26, swisseph.MOON, swisseph.FLG_SWIEPH | swisseph.FLG_SIDEREAL)[0][0]
    assert abs((trop - sid - got + 180) % 360 - 180) < 1e-8


def test_india_sunrise_is_the_main_chart_sunrise():
    from flatlib.ephem import eph
    ctx = ind.IndiaScanContext(BASE)
    rise, sett, nxt = ctx.sunrise_bounds(es._jd_from('2027/01/14', '12:00:00', '+08:00'))
    day = es._jd_from('2027/01/14', '00:00:00', '+08:00')
    assert rise == eph.nextSunrise(day, BASE['gpsLat'], BASE['gpsLon'])
    assert sett == eph.nextSunset(rise, BASE['gpsLat'], BASE['gpsLon'])
    assert nxt == eph.nextSunrise(day + 1.0, BASE['gpsLat'], BASE['gpsLon'])
    # 极圈冬天没有日出:照常给出一天,不报错
    polar = ind.IndiaScanContext(dict(BASE, gpsLat=78.2, gpsLon=15.6, zone='+01:00'))
    r, s, n = polar.sunrise_bounds(es._jd_from('2027/01/14', '12:00:00', '+01:00'))
    assert r < s < n
