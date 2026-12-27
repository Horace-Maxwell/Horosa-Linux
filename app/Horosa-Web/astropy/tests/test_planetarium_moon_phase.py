# -*- coding: utf-8 -*-
"""月相叫什么:后端与天文馆页面同一条规则,同一夜里不变。"""
import os
import re
import sys

import pytest

_ASTRO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
if _ASTRO not in sys.path:
    sys.path.insert(0, _ASTRO)

from flatlib import const  # noqa: E402
from websrv.webplanetariumsrv import MOON_PHASES, _moon_phase_info, moon_phase_name, night_middle  # noqa: E402

PAGE = os.path.join(_ASTRO, '..', 'astrostudyui', 'src', 'components', 'planetarium', 'sky', 'tonight.js')


def test_names_and_width_match_the_page():
    src = open(PAGE, encoding='utf-8').read()
    names = re.search(r"PHASES = \[([^\]]+)\]", src).group(1)
    assert tuple(x.strip().strip("'") for x in names.split(',')) == MOON_PHASES
    assert re.search(r"near \* 90\) < 6\.2 \?", src)


@pytest.mark.parametrize('age,name', [(0, '新月'), (6.1, '新月'), (6.3, '蛾眉月'), (90, '上弦月'), (100, '盈凸月'), (173.7, '盈凸月'), (173.9, '满月'), (186.3, '亏凸月'),
                                      (270, '下弦月'), (353.7, '残月'), (353.9, '新月'), (-3, '新月')])
def test_four_quarters_are_narrow(age, name):
    assert moon_phase_name(age) == name


def test_name_is_the_same_all_night():
    # 2026-12-24 01:28 世界时望:东八区 12-23 正午到 12-24 正午这一夜整夜叫满月,瞬时黄经差却从 173° 走到 185°
    zone, noon = 8 / 24.0, 2461397.5 + 4 / 24.0
    assert abs(night_middle(noon + 0.001, zone) - (noon + 0.5)) < 1e-9
    assert abs(night_middle(noon + 0.999, zone) - (noon + 0.5)) < 1e-9

    def at(lon, jd):
        return _moon_phase_info([{'id': const.SUN, 'lon': 0.0}, {'id': const.MOON, 'lon': lon}], jd, zone)
    first, last = at(173.0, noon + 0.01), at(186.5, noon + 0.99)
    assert first['phaseName'] == last['phaseName'] == '满月'
    assert first['phaseAngle'] == 173.0 and abs(last['ageDays'] - 186.5 / 360 * 29.530588853) < 1e-9
    assert _moon_phase_info([]) is None
