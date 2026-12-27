# -*- coding: utf-8 -*-
"""一串目标时刻的推运点:每一个时刻都要与逐点端点逐位相同(曲线只换了取数方式,分数不许动)。"""
import json
from types import SimpleNamespace

import cherrypy
import pytest

from astrostudy import predict_points as pp
from websrv.webastroextrasrv import AstroExtraSrv
from websrv.webpredictsrv import PredictSrv

PEOPLE = {
    'beijing': {'ad': 1, 'date': '1990-06-15', 'time': '14:30:00', 'zone': '+08:00', 'lat': '39n54', 'lon': '116e23', 'gpsLat': 39.9, 'gpsLon': 116.4},
    'newyork_night': {'ad': 1, 'date': '1975-12-31', 'time': '23:47:20', 'zone': '-05:00', 'lat': '40n43', 'lon': '74w00', 'gpsLat': 40.7167, 'gpsLon': -74.0},
    'sydney_leapday_eve': {'ad': 1, 'date': '2003-02-28', 'time': '04:05:00', 'zone': '+11:00', 'lat': '33s52', 'lon': '151e12', 'gpsLat': -33.8667, 'gpsLon': 151.2},
    'pisa_julian': {'ad': 1, 'date': '1564-02-15', 'time': '15:40:00', 'zone': '+00:44', 'lat': '43n43', 'lon': '10e24', 'gpsLat': 43.7167, 'gpsLon': 10.4},
    'bc': {'ad': -1, 'date': '-0100-07-12', 'time': '05:20:00', 'zone': '+00:50', 'lat': '41n54', 'lon': '12e30', 'gpsLat': 41.9, 'gpsLon': 12.5},
}
SETTINGS = {
    'default': {},
    'sidereal': {'zodiacal': 1, 'siderealAyanamsa': 'fagan_bradley', 'hsys': 3},
    'topocentric': {'topocentricMoon': 1, 'westNodeType': 'true', 'hsys': 1, 'lotReversal': 0},
    'classical': {'termsVariant': 2, 'triplicity': 'Ptolemaic', 'orbScale': 1.5, 'orbs': {'Sun': 12, 'Moon': 11}, 'orbSystem': 'moiety'},
    'south': {'southchart': True, 'hsys': 0},
    'fortuna_houses': {'hsys': 8},
    'returns': {'solarReturnVariant': 'hellenistic', 'returnLatitudeMode': 'withLatitude', 'hsys': 3},
}
PREDICT = {
    'givenyear': {'asporb': 1, 'dirLat': '31n13', 'dirLon': '121e28'},
    'solarreturn': {'asporb': 3},
    'lunarreturn': {'asporb': 2, 'dirLat': '31n13', 'dirLon': '121e28'},
    'profection': {'asporb': 1},
    'solararc': {'asporb': 2},
    'planetaryarc': {'asporb': 2, 'arcSource': 'Sun'},
    'persianchart': {'asporb': 1.5, 'rateKey': 'naibod', 'direction': 'converse', 'persianYear': 'sidereal'},
}
DATES = {
    'pisa_julian': ('1564-10-31', '1582-10-31', '1610-02-28'),
    'bc': ('-0099-10-31', '-0001-02-28', '0030-01-01'),
}


def dates_of(who):
    return list(DATES.get(who, ('1991-02-28', '2026-10-31', '2060-01-01')))


def same(a, b, who):
    """公元前那张:星历库自己的取值就随「上一次算了哪一天」差 2e-8°(单个时刻反复问也一样),按 1e-7° 比;其余逐位比。"""
    if who != 'bc':
        return a == b
    if isinstance(a, dict):
        return isinstance(b, dict) and list(a) == list(b) and all(same(a[k], b[k], who) for k in a)
    if isinstance(a, list):
        return isinstance(b, list) and len(a) == len(b) and all(same(x, y, who) for x, y in zip(a, b))
    if isinstance(a, float) or isinstance(b, float):
        return abs(a - b) < 1e-7
    return a == b


def call(srv, name, body, monkeypatch):
    monkeypatch.setattr(cherrypy, 'request', SimpleNamespace(json=json.loads(json.dumps(body)), headers={}, method='POST'), raising=False)
    monkeypatch.setattr(cherrypy, 'response', SimpleNamespace(headers={}), raising=False)
    return json.loads(getattr(srv, name)())


def base_of(who, setting):
    out = {'hsys': 0, 'zodiacal': 0, 'siderealAyanamsa': '', 'tradition': False, 'predictive': False, 'southchart': False, 'nodeRetrograde': False}
    out.update(PEOPLE[who])
    out['dirZone'] = out['zone']
    out.update(SETTINGS[setting])
    return out


def objects_of(full):
    return [{k: o[k] for k in ('id', 'lon', 'house', 'ruleHouses', 'ofSect') if k in o} for o in full['chart']['objects']]


def aspects_of(full):
    return [r for r in full['chart']['aspects'] if r['objects']]


@pytest.mark.parametrize('setting', sorted(SETTINGS))
@pytest.mark.parametrize('kind', sorted(PREDICT))
def test_every_moment_equals_the_single_endpoint(kind, setting, monkeypatch):
    srv = PredictSrv()
    for who in PEOPLE:
        body = {**base_of(who, setting), **PREDICT[kind]}
        dates = ['%s 12:00' % d for d in dates_of(who)]
        if kind == 'solarreturn' and setting == 'returns':
            body.update({'dirLat': '31n13', 'dirLon': '121e28'})
        got = call(srv, kind, {**body, 'datetime': dates}, monkeypatch)['points']
        assert len(got) == len(dates)
        for at, slim in zip(dates, got):
            full = call(srv, kind, {**body, 'datetime': at}, monkeypatch)
            if 'err' in full:   # 整张派生盘建不成的时刻(恒星黄道 + 不等宫制时天底偶尔落进宫头前的缝):两条路都没有这一点
                assert slim is None, (who, at)
                continue
            if 'objects' in slim['chart']:
                assert same(slim['chart']['objects'], objects_of(full), who), (who, at)
            if 'aspects' in slim['chart']:
                assert same(slim['chart']['aspects'], aspects_of(full), who), (who, at)
            assert slim['chart'], (who, at)


@pytest.mark.parametrize('kind', ['solarreturn', 'lunarreturn'])
def test_return_houses_on_request(kind, monkeypatch):
    srv = PredictSrv()
    for setting in ('default', 'returns'):
        body = {**base_of('newyork_night', setting), **PREDICT[kind]}
        dates = ['%s 12:00' % d for d in dates_of('newyork_night')]
        got = call(srv, kind, {**body, 'datetime': {'at': dates, 'houses': True}}, monkeypatch)['points']
        for at, slim in zip(dates, got):
            full = call(srv, kind, {**body, 'datetime': at}, monkeypatch)
            want = {o['id']: o.get('house') for o in full['dirChart']['chart']['objects']}
            rows = slim['dirChart']['chart']['objects']
            assert rows and all(want[r['id']] == r['house'] for r in rows)
            assert {r['id'] for r in rows if str(r['house']).startswith('House')} == {k for k, h in want.items() if str(h).startswith('House') and k not in ('Asc', 'MC', 'Desc', 'IC')}


@pytest.mark.parametrize('setting', sorted(SETTINGS))
def test_progressions_equal_the_single_endpoint(setting, monkeypatch):
    srv = AstroExtraSrv()
    keep = set(pp.DEFAULT_EVENT_PLANETS) | {'Asc', 'MC'}
    for who in PEOPLE:
        for extra in ({'orb': 1.5, 'zodiacal': 1}, {'orb': 3, 'minorVariant': 'sidereal'}):
            body = {**base_of(who, setting), **extra, 'targetTime': '12:00:00'}
            dates = dates_of(who)
            got = call(srv, 'progressions', {**body, 'targetDate': dates}, monkeypatch)['points']
            one = call(srv, 'progressions', {**body, 'targetDate': dates, 'method': 'tertiary'}, monkeypatch)['points']
            decl = call(srv, 'jaynesprog', {**body, 'targetDate': dates}, monkeypatch)['points']
            for i, at in enumerate(dates):
                full = call(srv, 'progressions', {**body, 'targetDate': at}, monkeypatch)
                if 'err' in full:
                    assert got[i] is None and one[i] is None, (who, at)
                    continue
                want = [{'method': m['method'], 'aspectsToNatal': m['aspectsToNatal']} for m in full['methods']]
                assert same(got[i]['methods'], want, who), (who, at)
                assert all(r['a'] in keep and r['b'] in keep for m in want for r in m['aspectsToNatal'])
                assert same(one[i]['methods'], [want[1]], who), (who, at)
                full = call(srv, 'jaynesprog', {**body, 'targetDate': at}, monkeypatch)
                assert same(decl[i]['methods'], [{'method': m['method'], 'parallels': m['parallels']} for m in full['methods']], who), (who, at)


def test_one_bad_moment_does_not_spoil_the_rest(monkeypatch):
    srv = PredictSrv()
    body = {**base_of('beijing', 'default'), **PREDICT['profection']}
    got = call(srv, 'profection', {**body, 'datetime': ['2026-01-01 12:00', 'not a date', '2027-01-01 12:00']}, monkeypatch)['points']
    assert got[0] and got[1] is None and got[2]
    assert 'err' in call(srv, 'profection', {**body, 'datetime': ['nope']}, monkeypatch)
    assert 'err' in call(srv, 'profection', {**body, 'datetime': {'houses': True}}, monkeypatch)
    assert 'err' in call(srv, 'givenyear', {**body, 'lat': 'abc', 'datetime': ['2026-01-01 12:00']}, monkeypatch)
