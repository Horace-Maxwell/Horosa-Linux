# -*- coding: utf-8 -*-
"""均时差:与星历表逐点比,并与前端 / Java 逐位相同(三处的测试读同一份表)。"""
import json
import os

import swisseph

from astrostudy.jieqi.realsuntime import equationOfTimeMinutes, getOffset

TABLE = os.path.join(os.path.dirname(__file__), '..', '..', 'astrostudyui', 'src', 'utils', '__tests__', 'fixtures', 'equationOfTimeCases.json')


def test_table_values():
    with open(TABLE, encoding='utf-8') as f:
        rows = json.load(f)['rows']
    assert len(rows) >= 20
    for _y, jd, _sec, ours in rows:
        assert abs(equationOfTimeMinutes(jd) - ours) < 1e-7


def test_modern_values_match_ephemeris_live():
    for k in range(0, 73000, 37):          # 1900–2100 年
        jd = 2415020.5 + k + (k % 24) / 24.0
        r = swisseph.time_equ(jd)
        r = r if isinstance(r, float) else r[-1]
        assert abs(equationOfTimeMinutes(jd) * 60.0 - r * 86400.0) < 0.45, jd


def test_remote_years_match_ephemeris_live():
    # 平太阳少了高次项时:公元前 12990 年差 11 分半,公元 16700 年差 14 分
    for year, limit in ((-12990, 25), (-10000, 8), (-5000, 2), (-3000, 1), (3000, 1), (5000, 2.5), (10000, 13), (16700, 85)):
        for k in range(0, 365, 30):
            jd = swisseph.julday(year, 1, 1, 12.0, swisseph.JUL_CAL if year < 1582 else swisseph.GREG_CAL) + k
            r = swisseph.time_equ(jd)
            r = r if isinstance(r, float) else r[-1]
            off = (equationOfTimeMinutes(jd) * 60.0 - r * 86400.0 + 43200.0) % 86400.0 - 43200.0
            assert abs(off) < limit, (year, k, off)


def test_rounding_is_the_same_for_mean_and_true():
    assert getOffset(2461283.9, 118.034, 120.0, 'mean') == -472    # -471.84 秒:四舍五入,不是截断
    assert getOffset(2461283.9, 118.034, 120.0, 'off') == 0
