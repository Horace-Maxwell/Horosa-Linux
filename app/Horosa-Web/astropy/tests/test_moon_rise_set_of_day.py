"""星盘带上当天的月出 / 月落:月面上缘触到(含折射的)地平线;这一天里没有就给空串,组合盘不给。"""
import swisseph

from flatlib.datetime import Datetime

from astrostudy.modern.chartcomposite import ChartComposite
from astrostudy.perchart import PerChart

BASE = {'time': '12:00:00', 'zone': '+08:00', 'lon': '119e19', 'lat': '26n04', 'hsys': 0, 'zodiacal': 0, 'tradition': False}
KEYS = ('moonRiseTime', 'moonSetTime')


def _chart(date, **kw):
    return PerChart({**BASE, **kw, 'date': date})


def _upper_limb_altitude(p, date, text):
    """那一刻月面上缘的视高度(度)。"""
    jd = Datetime(date, text, p.zone).jd
    geo = (float(p.pos.lon), float(p.pos.lat), 0.0)
    swisseph.set_topo(*geo)
    flags = swisseph.FLG_SWIEPH | swisseph.FLG_TOPOCTR | swisseph.FLG_EQUATORIAL
    pos = swisseph.calc_ut(jd, swisseph.MOON, flags)[0]
    true_alt = swisseph.azalt(jd, swisseph.EQU2HOR, geo, 0, 0, tuple(pos[:3]))[1]
    radius = swisseph.pheno_ut(jd, swisseph.MOON, swisseph.FLG_SWIEPH | swisseph.FLG_TOPOCTR)[3] / 2
    return true_alt + radius + 34 / 60.0      # 地平线上的折射约 34 角分


def test_times_are_when_the_upper_limb_touches_the_horizon():
    for date, kw in (('2026/12/25', {}), ('1990/05/18', {'lon': '118e27', 'lat': '31n38'}),
                     ('2003/11/27', {'zone': '-05:00', 'lon': '74w00', 'lat': '40n43'})):
        p = _chart(date, **kw)
        got = p.getMoonRiseSetTimes()
        for key in KEYS:
            assert got[key], (date, key)
            assert abs(_upper_limb_altitude(p, date, got[key])) < 0.05, (date, key, got[key])


def test_a_day_without_moonrise_gives_an_empty_text():
    gaps = 0
    last = _chart('2026/11/30').getMoonRiseSetTimes()['moonRiseTime']
    for day in range(1, 32):
        text = _chart('2026/12/%02d' % day).getMoonRiseSetTimes()['moonRiseTime']
        if text == '':
            gaps += 1
            assert last > '22:30:00'          # 前一天很晚才升,这一天就轮空
        elif last == '':
            assert text < '01:30:00'
        last = text
    assert gaps in (1, 2)                     # 每个朔望月轮空一次;一个公历月里至多碰上两次


def test_chart_response_carries_both():
    chart = _chart('2026/12/25').getChartObj()
    assert chart['moonRiseTime'] == '18:40:19' and chart['moonSetTime'] == '07:54:53'
    assert set(KEYS) <= set(chart) and 'positionsOnly' not in chart


def test_composite_chart_has_neither():
    res = ChartComposite(dict(BASE, date='1990/05/18'), dict(BASE, date='1991/03/02')).compute()
    assert res['chart']['moonRiseTime'] is None and res['chart']['moonSetTime'] is None
