"""坚七政逐日打分:神煞按历书月表、星期与干支正确、换用途分数跟着变。"""
import datetime as dt

import pytest

from astrostudy.qizheng_day_rating import ACTIVITY_TYPES, BRANCHES, day_stars, rate_dates


@pytest.mark.parametrize('start', [(2026, 1, 1), (2026, 3, 2), (2026, 7, 1), (2026, 11, 1)])
def test_stars_pillars_and_weekday_match_the_almanac(start):
    cnlunar = pytest.importorskip('cnlunar')
    names = ('天德', '月德', '天喜', '驿马', '天财', '五鬼', '白虎', '往亡', '归忌', '劫煞', '灾煞', '月煞', '月破', '岁破')
    for row in rate_dates(start, 60)['rated_dates']:
        y, m, d = (int(x) for x in row['date'].split('-'))
        book = cnlunar.Lunar(dt.datetime(y, m, d, 22, 0), godType='8char')
        assert row['stem_branch'] == book.day8Char
        assert row['weekday'][-1] == book.weekDayCn[-1]
        gods = set(book.goodGodName) | set(book.badGodName)
        ours = day_stars(row['stem_branch'][0], row['stem_branch'][1], BRANCHES.index(book.month8Char[1]), BRANCHES.index(book.year8Char[1]))
        assert {n for n in names if n in ours} == {n for n in names if n in gods}, row


def test_black_way_tianxing_two_steps_after_qinglong():
    # 青龙:寅申月起子、卯酉起寅、辰戌起辰、巳亥起午、子午起申、丑未起戌;天刑在其后第二位
    qinglong = {'寅': '子', '申': '子', '卯': '寅', '酉': '寅', '辰': '辰', '戌': '辰', '巳': '午', '亥': '午', '子': '申', '午': '申', '丑': '戌', '未': '戌'}
    for month, start in qinglong.items():
        want = BRANCHES[(BRANCHES.index(start) + 2) % 12]
        assert '天刑' in day_stars('甲', want, BRANCHES.index(month), 0)


def test_purpose_changes_the_ranking():
    tables = {k: [(r['date'], r['score']) for r in rate_dates((2026, 2, 5), 60, criteria=k, natal_stem='甲')['rated_dates']] for k in ACTIVITY_TYPES}
    assert len({tuple(v) for v in tables.values()}) == len(ACTIVITY_TYPES)


def test_a_day_with_a_bad_star_is_never_marked_suitable():
    for k in ACTIVITY_TYPES:
        for r in rate_dates((2026, 2, 5), 60, criteria=k)['rated_dates']:
            assert not (r['suitable_for'] and r['avoid'])
            assert bool(r['inauspicious_stars']) == bool(r['avoid'])


def test_page_day_rating_counts_the_birth_year_lu():
    """页面走的那条路:本命年干要真的传到逐日打分里(甲年生人寅日得禄神)。"""
    from websrv.webqizhengkinsrv import compute_qizheng_kin_pan
    pan = compute_qizheng_kin_pan({
        'date': '1984/06/15', 'time': '10:00:00', 'zone': '+08:00', 'lat': '39n54', 'lon': '116e24', 'gpsLat': 39.9, 'gpsLon': 116.4, 'gender': 1,
        'qizhengKinElectionalStartDate': '2026-03-01', 'qizhengKinElectionalDays': 30, 'qizhengKinElectionalCriteria': 'business',
    })
    days = pan['qizheng']['electional']['ratedDates']
    lu = [d for d in days if '禄神' in d['auspiciousStars']]
    assert lu and all(d['stemBranch'][1] == '寅' for d in lu)
    assert len(lu) == len([d for d in days if d['stemBranch'][1] == '寅'])


def test_days_before_4713_bc_keep_the_right_pillar_and_weekday():
    """儒略日为负的年代,取整往下取:日柱与相邻日子连得上,不少一天。"""
    a = {d['date']: d for d in rate_dates((-4712, 1, 1), 10)['rated_dates']}
    b = {d['date']: d for d in rate_dates((-4713, 12, 28), 10)['rated_dates']}
    both = sorted(set(a) & set(b))
    assert len(both) >= 5
    for k in both:
        assert (a[k]['stem_branch'], a[k]['weekday']) == (b[k]['stem_branch'], b[k]['weekday']), k
    assert len({d['stem_branch'] for d in rate_dates((-4713, 12, 20), 20)['rated_dates']}) == 20      # 连着二十天,干支不重复
