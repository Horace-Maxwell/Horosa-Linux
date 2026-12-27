# 占星地图的线与独立球面几何对照:升落线上每一点离星下点恰好 90°(折射地平 90°34′);两端恰好擦到地平;纬线逐点同纬。
import math
import pathlib
import sys

import pytest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from astrostudy.acg.ACGraph import ACGraph  # noqa: E402

DATA = {'date': '1990/06/22', 'time': '13:00:00', 'zone': '+01:00', 'lat': '51n30', 'lon': '0w08', 'hsys': 1, 'zodiacal': 0}


def unit(lat, lon):
    p, l = math.radians(lat), math.radians(lon)
    return math.cos(p) * math.cos(l), math.cos(p) * math.sin(l), math.sin(p)


def apart(a, b):
    c = (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
    return math.degrees(math.atan2(math.sqrt(sum(x * x for x in c)), sum(x * y for x, y in zip(a, b))))


@pytest.fixture(scope='module')
def charts():
    return {h: ACGraph(dict(DATA, horizon=h)).compute() for h in ('geometric', 'apparent')}


@pytest.mark.parametrize('horizon,radius', [('geometric', 90.0), ('apparent', 90.0 + 34.0 / 60.0)])
def test_rise_and_set_lines_keep_one_distance_from_the_zenith_point(charts, horizon, radius):
    worst = 0.0
    for p in charts[horizon]['planets'].values():
        z = unit(p['zenith']['lat'], p['zenith']['lon'])
        for f in ('asc', 'desc'):
            for q in p['lines'][f]:
                worst = max(worst, abs(apart(unit(q['lat'], q['lon']), z) - radius))
    assert worst < 1e-6


@pytest.mark.parametrize('horizon', ['geometric', 'apparent'])
def test_both_ends_touch_the_meridian_of_the_zenith_point(charts, horizon):
    # 恰好擦到地平的那一处,时角是 0 或 180:两端都落在过星下点的子午圈上(升与落在那里接上)
    for name, p in charts[horizon]['planets'].items():
        a, d = p['lines']['asc'], p['lines']['desc']
        if abs(a[0]['lat']) >= 89.5 or abs(a[-1]['lat']) >= 89.5:
            continue
        for i in (0, -1):
            off = abs((a[i]['lon'] - p['zenith']['lon'] + 90) % 180 - 90)
            assert off < 1e-3, (name, i, off)
            assert abs((a[i]['lon'] - d[i]['lon'] + 180) % 360 - 180) < 2e-3, (name, i)


def test_parallels_are_sampled_every_two_degrees_all_the_way_round(charts):
    geo = charts['geometric']['geo']
    for key in ('equator', 'tropicN', 'tropicS'):
        pts = geo[key]
        assert (pts[0]['lon'], pts[-1]['lon']) == (-180.0, 180.0)
        assert len({q['lat'] for q in pts}) == 1
        assert max(b['lon'] - a['lon'] for a, b in zip(pts, pts[1:])) == 2.0
