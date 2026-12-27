# -*- coding: utf-8 -*-
"""逆行退回上一座的时刻按真正跨过的那条界求;天文馆两个接口拒收非有限数与过长的跨度。"""
import math

import pytest

from astrostudy import astroextra
from astrostudy.astroextra_parts import ephemeris as E
from astrostudy.sky_ephemeris import ephem_block, sky_events
import swisseph as swe


@pytest.mark.parametrize('body,day,sign,shown', [
    ('Venus', (2026, 10, 20), 'Libra', '2026-10-25'),
    ('Mercury', (2027, 2, 15), 'Aquarius', '2027-02-18'),
    ('Mars', (2027, 2, 18), 'Leo', '2027-02-21'),
])
def test_retrograde_ingress_is_the_real_crossing(body, day, sign, shown):
    s = swe.julday(*day, 0.0) - 8 / 24
    hits = [e for e in astroextra.calc_ingresses(s, s + 10, '+08:00', [body]) if e['toSign'] == sign]
    assert len(hits) == 1
    hit = hits[0]
    assert hit['speed'] < 0 and hit['date'].replace('/', '-') == shown
    edge = (list(E.const.LIST_SIGNS).index(sign) + 1) * 30.0
    assert abs((hit['lon'] - edge + 180) % 360 - 180) < 1e-4


@pytest.mark.parametrize('bad', [
    dict(lat=math.nan), dict(lon=math.inf), dict(height=math.nan), dict(lat=95), dict(jd=math.nan), dict(jd=1e9), dict(lat=None),
])
def test_sky_events_refuses_bad_numbers_at_once(bad):
    args = dict(jd=2461000.5, lat=39.9, lon=116.4, height=0.0)
    args.update(bad)
    with pytest.raises(ValueError, match='planetarium.events.bad_input'):
        sky_events(**args)


@pytest.mark.parametrize('args,err', [
    ((0, 1000000000, 1000000), 'bad_range'), ((2300000, 2550000, 250), 'too_long'), ((math.nan, 2461000, 1), 'bad_range'), ((2461000, 2461001, math.nan), 'bad_range'),
])
def test_ephem_block_refuses_long_or_broken_spans(args, err):
    with pytest.raises(ValueError, match=err):
        ephem_block(*args)


def test_longest_block_the_page_asks_for_still_works():
    d = ephem_block(2461000, 2461000 + 2 * 1400, 2)
    assert d['n'] == 1401 and d['nodes']['n'] <= 1500
