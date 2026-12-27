"""恒星黄道只换星座标签,天上的位置没动:主限弧、界推运的上升时间、主限法盘的赤经赤纬必须与回归黄道逐条相同,
黄经读数恰好差一个岁差(含章动,与恒星盘起盘减掉的同一个数)。界点按标签星座取,只有它们可以不同。"""
import pytest

from flatlib.ephem import swe
from astrostudy.perchart import PerChart
from astrostudy.perpredict import PerPredict

BASE = {'date': '1988/03/03', 'time': '05:20:00', 'zone': '+08:00', 'lat': '31n14', 'lon': '121e28', 'hsys': 1,
        'tradition': False, 'predictive': False}
AYANAMSAS = ['lahiri', 'fagan_bradley', 'raman']


def _pp(zodiacal, **extra):
    return PerPredict(PerChart(dict(BASE, zodiacal=zodiacal, **extra)))


def _ayan(pp):
    chart = pp.perchart.chart
    with chart._siderealContext():
        return swe.tropicalOffset(chart.date.jd, chart.flags)


def _gap(a, b):
    return abs((a - b + 180.0) % 360.0 - 180.0)


@pytest.mark.parametrize('ayan', AYANAMSAS)
@pytest.mark.parametrize('extra', [
    {'pdMethod': 'core_alchabitius'}, {'pdMethod': 'placidus'}, {'pdMethod': 'regiomontanus'}, {'pdMethod': 'horosa_legacy'},
    {'pdMethod': 'core_alchabitius', 'pdAntiscia': True, 'pdParallel': True}, {'pdMethod': 'placidus', 'pdtype': 1},
], ids=lambda e: '-'.join(str(v) for v in e.values()))
def test_table_arcs_do_not_depend_on_zodiac(ayan, extra):
    trop = [r for r in _pp(0, **extra).getPrimaryDirection() if not r[1].startswith('T_')]
    sid = [r for r in _pp(1, siderealAyanamsa=ayan, **extra).getPrimaryDirection() if not r[1].startswith('T_')]
    assert len(trop) > 100
    assert [(r[1], r[2], r[0]) for r in trop] == [(r[1], r[2], r[0]) for r in sid]


def test_bounds_follow_the_sidereal_signs():
    """界点按恒星星座取:落在真黄经 = 恒星黄经 + 岁差。"""
    pp = _pp(1, siderealAyanamsa='lahiri')
    a = _ayan(pp)
    plain = {(r, sg): lon for r, sg, lon in _pp(0)._pdTermBoundaries()}
    moved = {(r, sg): lon for r, sg, lon in pp._pdTrue()._pdTermBoundaries()}
    assert set(plain) == set(moved)
    assert all(_gap(moved[k], plain[k] + a) < 1e-9 for k in plain)


@pytest.mark.parametrize('ayan', AYANAMSAS)
def test_directed_chart_is_the_tropical_one_minus_ayanamsa(ayan):
    trop = _pp(0).getPrimaryDirectionChartByDate('2020/03/03 05:20:00')['chart']
    pp = _pp(1, siderealAyanamsa=ayan)
    sid = pp.getPrimaryDirectionChartByDate('2020/03/03 05:20:00')['chart']
    a = _ayan(pp)
    assert 20.0 < a < 26.0
    for group in ('objects', 'houses'):
        x = {o['id']: o for o in trop[group]}
        y = {o['id']: o for o in sid[group]}
        both = [k for k in x if k in y]
        assert len(both) >= 12
        for k in both:
            assert _gap(x[k]['lon'] - a, y[k]['lon']) < 1e-7, (k, x[k]['lon'], y[k]['lon'])
            assert _gap(x[k]['ra'], y[k]['ra']) < 1e-7 and abs(x[k]['decl'] - y[k]['decl']) < 1e-7, k
            assert y[k]['sign'] == ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius',
                                    'Capricorn', 'Aquarius', 'Pisces'][int(y[k]['lon'] // 30)]
    angle = {o['id']: o['lon'] for o in sid['objects']}
    house1 = [h['lon'] for h in sid['houses'] if h['id'] == 'House1'][0]
    if 'Asc' in angle:
        assert _gap(angle['Asc'], house1) < 1e-7


def test_sidereal_distributions_use_real_rising_times():
    """界推运:第一段从上升点走到它所在界的末尾,上升时间按真黄经;界主与星座按恒星标签。"""
    pp = _pp(1, siderealAyanamsa='lahiri')
    rows = pp.getDistributions()
    asc = pp.perchart.chart.get('Asc')
    assert rows and rows[0]['sign'] == asc.sign


def test_sphere_reports_how_far_the_signs_are_turned():
    pp = _pp(1, siderealAyanamsa='lahiri', pdMethod='core_alchabitius')
    res = pp.getPrimaryDirection3D()
    assert _gap(res['labelTurn'], -_ayan(pp)) < 1e-9


def test_sidereal_and_southern_reading_together():
    """南半球读法只在南纬生效。"""
    south = {'lat': '33s52', 'lon': '151e13', 'zone': '+10:00'}
    pp = _pp(1, siderealAyanamsa='lahiri', southchart=True, **south)
    assert _gap(pp._pdTrue()._pdLabelTurn(), 180.0 - _ayan(pp)) < 1e-9
    trop = [(r[1], r[2], r[0]) for r in _pp(0, **south).getPrimaryDirection() if not r[1].startswith('T_')]
    assert [(r[1], r[2], r[0]) for r in pp.getPrimaryDirection() if not r[1].startswith('T_')] == trop
