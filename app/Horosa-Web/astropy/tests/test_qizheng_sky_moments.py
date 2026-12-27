# -*- coding: utf-8 -*-
"""七政择日页的方位搜索与月出月落:到的是要的那个方位,给的是当天的时刻。"""
import json

import cherrypy
import pytest
import swisseph

from websrv import webqizhengelectionsrv as srv


class _Request(object):
    json = None


@pytest.fixture
def ask(monkeypatch):
    monkeypatch.setattr(srv, 'enable_crossdomain', lambda *a, **k: None)
    monkeypatch.setattr(cherrypy.serving, 'request', _Request(), raising=False)
    host = object.__new__(srv.QiZhengElectionSrv)

    def call(name, **body):
        cherrypy.serving.request.json = dict(zone='+08:00', gpsLat=39.9, gpsLon=116.4, **body)
        rsp = json.loads(getattr(host, name)())
        assert rsp['ResultCode'] == 0
        return rsp['Result']
    return call


@pytest.mark.parametrize('body,target,count', [('日', 180, 3), ('日', 135, 3), ('日', 90, 3), ('日', 0, 3), ('月', 180, 2)])
def test_the_opposite_direction_is_not_an_arrival(ask, body, target, count):
    rows = ask('azimuthsearch', date='2026/12/24', time='01:00:00', days=3, body=body, targetAz=target)
    assert len(rows) == count
    for r in rows:
        assert abs((r['azimuth'] - target + 180) % 360 - 180) < 0.01


def moon_events(day):
    """这一天(北京时间)里月出、月落的时刻(没有 → None):逐个事件往后找,落在当天的才算。"""
    y, m, d = 2027, 1, day
    jd = swisseph.julday(y, m, d, 0.0) - 8 / 24
    out = []
    for which in (swisseph.CALC_RISE, swisseph.CALC_SET):
        res, t = swisseph.rise_trans(jd, swisseph.MOON, which, [116.4, 39.9, 0.0], 0.0, 0.0, swisseph.FLG_SWIEPH)
        sec = round((t[0] - jd) * 86400)
        out.append('{:02d}:{:02d}:{:02d}'.format(sec // 3600, sec % 3600 // 60, sec % 60) if t[0] < jd + 1 else None)
    return out


def test_a_day_without_moonset_says_so(ask):
    seen = {}
    for day in range(1, 32):
        rise = ask('pan', date='2027/01/{:02d}'.format(day), time='12:00:00')['rise']
        seen[day] = [rise['moonrise'], rise['moonset']]
        assert seen[day] == moon_events(day), day
    # 整月里没有月落的是 15 日(下一次在 16 日零点后)、没有月出的是 28 日
    assert [d for d, (rise, _) in seen.items() if rise is None] == [28]
    assert [d for d, (_, gone) in seen.items() if gone is None] == [15]
