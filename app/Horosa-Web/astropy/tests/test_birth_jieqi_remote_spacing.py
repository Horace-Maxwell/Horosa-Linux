# -*- coding: utf-8 -*-
"""公元前的节气窗口:一节接一节都隔半个月上下,不许重复同一节或跳过一节。
   远古年份的历日与太阳黄经对不上现代的估法,此前从估出来的日子起逼近会落到隔壁那一节 → 起运岁数出现负数或二十几岁。"""
import os
import sys

_ASTRO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
if _ASTRO not in sys.path:
    sys.path.insert(0, _ASTRO)

import pytest  # noqa: E402

from astrostudy.jieqi.BirthJieQi import BirthJieQi  # noqa: E402


@pytest.mark.parametrize('date', ['-1500/12/28', '-3000/12/28', '-1300/12/29', '-5857/12/21', '-1200/12/28', '-7040/06/01', '2026/12/28', '2026/01/03'])
def test_terms_are_evenly_spaced(date):
    ad = -1 if date[0] == '-' else 1
    window = BirthJieQi({'date': date, 'time': '10:23', 'zone': '+08:00', 'lat': '30n00', 'lon': '120e00', 'gpsLat': 30, 'gpsLon': 120, 'ad': ad}).compute()['jieqi']
    terms = window['jieqi24'] if isinstance(window, dict) else window
    gaps = [b['jdn'] - a['jdn'] for a, b in zip(terms, terms[1:])]
    assert len(gaps) > 3 and min(gaps) > 14 and max(gaps) < 16.5
