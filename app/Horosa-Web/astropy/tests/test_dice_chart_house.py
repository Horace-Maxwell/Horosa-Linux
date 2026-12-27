# -*- coding: utf-8 -*-
"""占星骰子盘:掷出的星、座、宫三样都要在盘上对得上。此前各宫大小不一的宫制只按 30° 的倍数转盘,星常落到隔壁一宫。"""
import os
import sys

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))

from flatlib import const
from astrostudy.perchart import PerChart
from astrostudy.perchart_parts.classical_request import pop_request_house_offset, push_request_house_offset

BASE = [
    {'date': '1990/06/15', 'time': '10:30:00', 'zone': '+08:00', 'lat': '39n54', 'lon': '116e28'},
    {'date': '2026/12/25', 'time': '03:10:00', 'zone': '-05:00', 'lat': '40n43', 'lon': '74w00'},
    {'date': '2003/01/02', 'time': '22:45:00', 'zone': '+00:00', 'lat': '59n20', 'lon': '18e03'},
]
PLANETS = (const.SUN, const.MOON, const.SATURN, const.NEPTUNE)


@pytest.mark.parametrize('hsys', [0, 1, 2, 3, 4, 5, 6, 7, 24])   # 24 = 福点整宫制:宫头不许按没转过的福点再铺一遍
@pytest.mark.parametrize('advance', [0, 5])
def test_thrown_body_sits_in_the_thrown_sign_and_house(hsys, advance):
    # advance = 「宫头前移」:星距下一宫头几度以内就算下一宫
    token = push_request_house_offset(advance)
    try:
        for n, base in enumerate(BASE):
            predict = PerChart(dict(base, ad=1, hsys=hsys, zodiacal=0, tradition=0)).getPredict()
            for house in range(12):
                planet = PLANETS[(house + n) % len(PLANETS)]
                sign = const.LIST_SIGNS[(house * 5 + n) % 12]
                dice = predict.getDiceChart(planet, sign, house)
                body = dice.chart.getObject(planet)
                assert body.sign == sign
                assert body.house == 'House{0}'.format(house + 1), (hsys, base['date'], planet, sign, house + 1, body.house)
                assert abs(sum(h.size for h in dice.chart.houses) - 360) < 1e-6
    finally:
        pop_request_house_offset(token)


def test_equal_sized_houses_still_turn_by_whole_signs():
    data = dict(BASE[0], ad=1, hsys=0, zodiacal=0, tradition=0)
    chart = PerChart(dict(data))
    asc = chart.chart.getAngle(const.ASC).lon
    for house in range(12):
        dice = chart.getPredict().getDiceChart(const.MARS, const.LEO, house)
        turn = (dice.chart.getAngle(const.ASC).lon - asc) % 30
        assert min(turn, 30 - turn) < 1e-9
