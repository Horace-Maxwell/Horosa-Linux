# -*- coding: utf-8 -*-
"""天星扫描的两条快路:细步长条件成片求值(election_scan_grid)、判定盘只排用得到的天体。

一、快路与逐刻判定的整份响应逐位相同(区间端点、时刻文字、取样数),口径随机:地点含高纬、年代含公元前、
   黄道含恒星制、宫制 / 界 / 三分 / 希腊点 / 昼夜缓冲 / 宫头前移都抽。
二、快路真的在起作用:交回逐刻判定的时刻只占少数,星历调用次数是逐刻的零头。数的是次数,不量时间。
三、不适合成片的场合(极圈内、日光宫制)整段退回逐刻判定,结果照样相同。
"""
import copy
import os
import random
import subprocess
import sys

import pytest
import swisseph

from flatlib.ephem import ephem

from astrostudy import election_scan as es
from astrostudy import election_scan_grid as grid

SEVEN = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn']


def _leaf(name, /, **params):
    return {'type': name, 'params': params}


def _angle(name):
    return {'kind': 'angle', 'id': name}


def _lot(name):
    return {'kind': 'lot', 'id': name}


FAST_LEAVES = [
    _leaf('almuten_is', scope='chart', planet='Mars'),
    _leaf('almuten_is', scope='chart', planet='Venus'),
    _leaf('almuten_is', scope='topic', planet='Saturn', house=10),
    _leaf('eminence_level', op='band', band='notable'),
    _leaf('eminence_level', op='gte', value=6.5),
    _leaf('lifespan_state', item='hyleg_is', method='ptolemy', point='moon'),
    _leaf('lifespan_state', item='alcocoden_is', method='dorotheus', planet='Venus'),
    _leaf('lifespan_state', item='oikodespotes_is', method='alcabitius', planet='Saturn'),
    _leaf('lifespan_state', item='medical_crisis', method='ptolemy'),
    _leaf('lifespan_state', item='kurios_is', planet='Jupiter'),
    _leaf('accidental_score', planet='Mercury', op='gte', value=5),
    _leaf('accidental_score', planet='Saturn', op='top1'),
    _leaf('in_house', planet='Moon', houses=[2, 5, 8, 11]),
    _leaf('in_house', planet='North Node', houses=[1, 10]),
    _leaf('point_relation', planet='Jupiter', point=_angle('ASC'), relation='any', orb=3),
    _leaf('point_relation', planet='Mars', point=_angle('MC'), relation='parallel', orb=1),
    _leaf('point_relation', planet='Venus', point=_lot('fortuna'), relation='hard', orb=2),
    _leaf('point_relation', planet='Moon', point=_lot('exaltation'), relation='any', orb=5),
    _leaf('antiscia', planet='Mars', kind='contra', target=_angle('ASC'), orb=1),
    _leaf('fixed_star', star='Spica', target=_lot('spirit'), orb=0.5),
    _leaf('midpoint', a='Sun', b='Moon', target=_angle('ASC'), modulus=90, orb=1),
    _leaf('numeric', planet='Venus', field='Altitude', op='between', value=-5, value2=5),
    _leaf('numeric', planet='Moon', field='Azimuth', op='between', value=80, value2=100),
    _leaf('cusp_state', house=8, mode='in_sign', signs=[0, 3, 7]),
    _leaf('cusp_state', house=4, mode='near_boundary', orb=2),
    _leaf('distribution_state', axis='hemisphere', key='above', op='max', includeOuter=True),
    _leaf('sect_joy', item='diurnal', planet='Sun'),
    _leaf('sect_joy', item='of_sect', planet='Mercury'),
    _leaf('sect_joy', item='hayyiz', planet='Mars', hayyizLevels=['Hayyiz', 'None']),
    _leaf('sect_joy', item='hayyiz', planet='Mercury', hayyizLevels=['None']),
    _leaf('sect_joy', item='house_joy', planet='Venus'),
    _leaf('decan_state', mode='talisman', planet='Jupiter', decans=[1, 7, 20]),
    _leaf('classical_pattern', pattern='doryphory', planet='any'),
    _leaf('considerations', item='asc_near_boundary'),
]
LIGHT_LEAVES = [
    _leaf('considerations', item='moon_voc', vocMode='classic'),
    _leaf('considerations', item='moon_voc', vocMode='by_sign_orb', vocIncludeOuter=True),
    _leaf('reception', planetA='Moon', planetB='Jupiter', requireAspect=False),
    _leaf('reception', planetA='Asc', planetB='Moon'),
    _leaf('mutual_reception', planetA='Mercury', planetB='Venus', requireAspect=False),
    _leaf('besieged', target='Moon', besiegerA='Mars', besiegerB='Saturn', mode='ray', orbLeft=20, orbRight=20),
]

PLACES = [(26.08, 119.32), (51.5, -0.12), (-33.9, 151.2), (0.0, 0.0), (59.9, 10.7), (64.1, -21.9), (40.7, -74.0)]
SPANS = [('2026/01/01', '2026/01/04'), ('1987/03/14', '1987/03/16'), ('1582/10/02', '1582/10/17'),
         ('0044/03/01', '0044/03/03'), ('-0500/07/07', '-0500/07/09'), ('-2000/11/11', '-2000/11/13'),
         ('2400/01/10', '2400/01/12')]
CALIBRES = {
    'westNodeType': ['true', 'mean'], 'lotReversal': [0, 1], 'lotFortuneVariant': ['standard', 'moonAboveNight'],
    'hermeticLotsReversal': [0, 1], 'termsVariant': [0, 1, 2, 3], 'almutenTripMode': ['all', 'sectRulerOnly'],
    'triplicity': ['Dorothean', 'Ptolemaic', 'PtolemaicWaterVariant'], 'sectBuffer': ['geo', 'ptolemy5'],
    'houseCuspAdvance': [0, 3, 5], 'orbSystem': ['perObject', 'byAspect', 'wholeSign'], 'nodeExaltation': [0, 1],
    'vocIncludeOuter': [False, True],
}


def _request(leaf, rnd, **over):
    place = rnd.choice(PLACES)
    start, end = rnd.choice(SPANS)
    data = {'startDate': start, 'startTime': '06:30:17', 'endDate': end, 'endTime': '00:00:00', 'ad': 1,
            'zone': rnd.choice(['+08:00', '+00:00', '-05:30', '+05:45']), 'gpsLat': place[0], 'gpsLon': place[1],
            'hsys': rnd.randrange(25), 'zodiacal': rnd.choice([0, 1]), 'precision': 'second'}
    if data['zodiacal']:
        data['siderealAyanamsa'] = rnd.choice(['lahiri', 'fagan_bradley', 'raman'])
    for key, values in CALIBRES.items():
        if rnd.random() < 0.4:
            data[key] = rnd.choice(values)
    data.update(over)
    data['conditions'] = copy.deepcopy(leaf)
    return data


def _month(leaf, **over):
    return dict({'startDate': '2026/01/01', 'startTime': '00:00:00', 'endDate': '2026/02/01', 'endTime': '00:00:00',
                 'zone': '+08:00', 'gpsLat': 26.08, 'gpsLon': 119.32, 'ad': 1, 'hsys': 0, 'zodiacal': 0,
                 'precision': 'second', 'conditions': copy.deepcopy(leaf)}, **over)


def _settle_ephemeris(data):
    """星历库换到新年代后头几次取值可能还带着上一个年代的潮汐项(差 1e-8 度):先各取一次,两条路从同一状态起跑。"""
    a = es._jd_from(data['startDate'], data['startTime'], data['zone'])
    b = es._jd_from(data['endDate'], data['endTime'], data['zone'])
    for _ in range(2):
        for jd in (a - 40.0, a, 0.5 * (a + b), b):
            for body in range(12):
                swisseph.calc_ut(jd, body, swisseph.FLG_SWIEPH | swisseph.FLG_SPEED)


def _scan(monkeypatch, data, fast, light=None):
    monkeypatch.setattr(es, '_GRID_ON', fast)
    monkeypatch.setattr(es, '_LIGHT_CHART_ON', fast if light is None else light)
    _settle_ephemeris(data)
    before = dict(grid.STATS)
    out = es.scan(copy.deepcopy(data))
    return out, {k: grid.STATS[k] - before[k] for k in before}


@pytest.mark.parametrize('index', range(len(FAST_LEAVES)), ids=lambda i: '{0}-{1}'.format(i, FAST_LEAVES[i]['type']))
def test_bulk_scan_equals_moment_by_moment(index, monkeypatch):
    rnd = random.Random(700 + index)
    for _ in range(2):
        data = _request(FAST_LEAVES[index], rnd)
        old, idle = _scan(monkeypatch, data, False)
        new, _used = _scan(monkeypatch, data, True)
        assert 'err' not in old, old
        assert new == old, data
        assert idle == {'grid': 0, 'exact': 0, 'refused': 0}   # 关掉开关 = 一刻也不成片


def _body_leaves(body):
    return [_leaf('numeric', planet=body, field='Altitude', op='gt', value=30),
            _leaf('numeric', planet=body, field='Azimuth', op='between', value=60, value2=120),
            _leaf('point_relation', planet=body, point=_angle('ASC'), relation='parallel', orb=1),
            _leaf('point_relation', planet=body, point=_angle('MC'), relation='contraparallel', orb=1),
            _leaf('point_relation', planet=body, point=_lot('fortuna'), relation='any', orb=3),
            _leaf('antiscia', planet=body, kind='antiscia', target=_angle('MC'), orb=2),
            _leaf('in_house', planet=body, houses=[1, 7])]


@pytest.mark.parametrize('body', sorted(es._SWE_BODY) + ['North Node', 'South Node'])
def test_every_body_in_every_bulk_formula(body, monkeypatch):
    """成片那条路对每个可选天体都要与逐刻起算一致(南交点没有自己的星历,由北交点推出:高度、方位、赤纬都要跟着反过来)。"""
    rnd = random.Random(body)
    found = bulk = 0
    for leaf in _body_leaves(body):
        data = _request(leaf, rnd)
        if body == 'Chiron':   # 凯龙星的星历从公元 675 年起
            data['startDate'], data['endDate'] = rnd.choice([x for x in SPANS if x[0] > '1'])
        old = _scan(monkeypatch, data, False)[0]
        new, used = _scan(monkeypatch, data, True)
        assert 'err' not in old, old
        assert new == old, data
        found += len(old['intervals'])
        bulk += used['grid'] > 0
    assert found and bulk >= 4, (body, found, bulk)   # 有的分宫制 / 步长按设计走逐刻


def test_first_cusp_is_the_ascendant_only_where_claimed():
    """哪些分宫制的第一宫头逐位就是上升:表里列的一个不差,没列的不许当成是(赤道上的子午线制、Krusinski、APC 末位会差)。"""
    rnd = random.Random(3)
    codes = {es._hsys_code({'hsys': i})[1] for i in range(25)} - {b'I', b'i'}
    for code in sorted(codes):
        exact = True
        for _ in range(300):
            lat = rnd.choice([0.0, 23.44, rnd.uniform(-64.9, 64.9)])
            cusps, ascmc = swisseph.houses_ex(rnd.uniform(1.0e6, 3.0e6), lat, rnd.uniform(-180.0, 180.0), code)
            exact = exact and cusps[0] == ascmc[0]
        assert exact == (code in grid.ASC_IS_FIRST_CUSP), code


@pytest.mark.parametrize('hsys,latitude', [(13, 0.0), (19, 40.7), (22, 40.7)])
def test_ascendant_recomputed_onto_the_first_cusp_stays_with_the_moment_rule(hsys, latitude, monkeypatch):
    data = _month(_leaf('lifespan_state', item='oikodespotes_is', method='ptolemy', planet='Saturn'),
                  startDate='-0500/07/07', endDate='-0500/07/09', gpsLat=latitude, gpsLon=0.0, hsys=hsys,
                  zone='+00:00', sectBuffer='ptolemy5')
    assert _scan(monkeypatch, data, True)[0] == _scan(monkeypatch, data, False)[0]


@pytest.mark.parametrize('zodiacal', [0, 1])
def test_temperament_equals_moment_by_moment(zodiacal, monkeypatch):
    for op, extra in (('dominant', {}), ('gte', {'count': 4})):
        data = _month(_leaf('temperament', kind='temperament', value='Melancholic', op=op, **extra),
                      endDate='2026/01/02', zodiacal=zodiacal)
        assert _scan(monkeypatch, data, True)[0] == _scan(monkeypatch, data, False)[0]


@pytest.mark.parametrize('index', range(len(LIGHT_LEAVES)))
def test_light_chart_equals_full_chart(index, monkeypatch):
    rnd = random.Random(900 + index)
    for _ in range(3):
        data = _request(LIGHT_LEAVES[index], rnd)
        old, _idle = _scan(monkeypatch, data, True, light=False)
        new, _used = _scan(monkeypatch, data, True, light=True)
        assert 'err' not in old, old
        assert new == old, data


def test_tree_shares_one_table(monkeypatch):
    """同一棵树里的几个条件共用一张表、一套整段数组,组合结果与逐刻相同。"""
    tree = {'type': 'all', 'conditions': [
        _leaf('sect_joy', item='of_sect', planet='Venus'),
        {'type': 'not', 'conditions': [_leaf('in_house', planet='Saturn', houses=[6, 8, 12])]},
        {'type': 'any', 'conditions': [_leaf('almuten_is', scope='chart', planet='Venus'),
                                       _leaf('point_relation', planet='Venus', point=_angle('MC'), relation='any', orb=4)]},
    ]}
    data = _month(tree, endDate='2026/01/06', hsys=3)
    built = []
    real = grid.Sky.__init__

    def counted(self, *args):
        built.append(1)
        real(self, *args)
    monkeypatch.setattr(grid.Sky, '__init__', counted)
    new, used = _scan(monkeypatch, data, True)
    assert len(built) == 1
    assert used['refused'] == 0
    assert new == _scan(monkeypatch, data, False)[0]


@pytest.mark.parametrize('leaf,share', [
    (_leaf('temperament', kind='temperament', value='Choleric', op='dominant'), 0.05),
    (_leaf('eminence_level', op='band', band='notable'), 0.15),
    (_leaf('lifespan_state', item='kurios_is', planet='Venus'), 0.15),
    (_leaf('accidental_score', planet='Saturn', op='gte', value=5), 0.05),
    (_leaf('in_house', planet='Moon', houses=[1, 10]), 0.1),
], ids=lambda v: v['type'] if isinstance(v, dict) else '')
def test_a_month_barely_touches_the_ephemeris(leaf, share, monkeypatch):
    """一个月两万多个时刻:交回逐刻判定的不过几个百分点,星历调用是逐刻起算(每刻至少七颗星)的零头。"""
    calls = []
    real = swisseph.calc_ut

    def counted(*args):
        calls.append(1)
        return real(*args)
    monkeypatch.setattr(swisseph, 'calc_ut', counted)
    out, used = _scan(monkeypatch, _month(leaf), True)
    assert out['intervals']
    assert used['refused'] == 0
    assert used['grid'] > 20000
    assert used['exact'] < share * used['grid'], used
    assert len(calls) < 0.7 * used['grid'], len(calls)     # 逐刻起算时最省的一种也要每刻一次


@pytest.mark.parametrize('over', [{'gpsLat': 69.65, 'gpsLon': 18.96, 'hsys': 0}, {'hsys': None}], ids=['polar', 'sunshine'])
def test_unsuitable_spans_go_back_to_moment_by_moment(over, monkeypatch):
    over = dict(over)
    if over.get('hsys', 0) is None:
        over['hsys'] = next(i for i in range(60) if es._hsys_code({'hsys': i})[1] in (b'I', b'i'))
    data = _month(_leaf('in_house', planet='Sun', houses=[7, 8, 9]), endDate='2026/01/03', **over)
    new, used = _scan(monkeypatch, data, True)
    assert used['refused'] == 1 and used['grid'] == 0
    assert new == _scan(monkeypatch, data, False)[0]


@pytest.mark.parametrize('leaf,allowed', [
    (_leaf('mutual_reception', planetA='Mercury', planetB='Venus', requireAspect=False), {'Mercury', 'Venus'}),
    (_leaf('reception', planetA='Moon', planetB='Jupiter', requireAspect=False), {'Moon', 'Jupiter'}),
    (_leaf('considerations', item='moon_voc', vocMode='classic'), set(SEVEN)),
], ids=['mutual_reception', 'reception', 'moon_voc'])
def test_light_chart_only_asks_for_the_bodies_it_reads(leaf, allowed, monkeypatch):
    asked = []
    real = ephem.getObject

    def counted(oid, *args, **kwargs):
        asked.append(oid)
        return real(oid, *args, **kwargs)
    monkeypatch.setattr(ephem, 'getObject', counted)
    data = _month(leaf)
    _scan(monkeypatch, data, True)
    light = len(asked)
    assert light and set(asked) <= allowed
    del asked[:]
    _scan(monkeypatch, data, False)
    assert len(asked) > 2 * light


def test_switches_are_read_from_the_environment():
    code = 'from astrostudy import election_scan as es; print(es._GRID_ON, es._LIGHT_CHART_ON)'
    here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    for grid_value, light_value, want in (('0', '1', 'False True'), ('1', 'off', 'True False')):
        env = dict(os.environ, HOROSA_ELECTION_GRID=grid_value, HOROSA_ELECTION_LIGHT_CHART=light_value,
                   PYTHONPATH=os.pathsep.join(p for p in sys.path if p))
        done = subprocess.run([sys.executable, '-c', code], cwd=here, env=env, capture_output=True, text=True, timeout=120)
        assert done.stdout.strip().splitlines()[-1] == want, done.stderr[-400:]
