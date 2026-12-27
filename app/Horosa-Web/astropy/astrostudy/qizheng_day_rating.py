"""坚七政「逐日打分」:一段日子逐日取神煞,按用途记分。

神煞起例按《协纪辨方书》月表(月建取节气月,交节当天整日算新月):
天德 / 月德 / 天喜 / 驿马 / 天财 / 五鬼 / 天刑 / 白虎 / 往亡 / 归忌 / 三煞(劫煞、灾煞、月煞)/ 月破 / 岁破;
禄神取本命年干之禄(甲寅 乙卯 丙戊巳 丁己午 庚申 辛酉 壬亥 癸子)。
记分:50 起;遇本用途的吉神每个 +10、凶神每个 −10;月破诸事不宜,−15。满 60 分且没有凶神 = 宜;有凶神或月破 = 忌。
"""
import math

import swisseph as swe

from .civil_calendar import civil_julday, civil_revjul, format_civil_date

STEMS = '甲乙丙丁戊己庚辛壬癸'
BRANCHES = '子丑寅卯辰巳午未申酉戌亥'
WEEKDAYS = '日一二三四五六'
MAX_DAYS = 60

ACTIVITY_TYPES = {
    'marriage': {'cn': '嫁娶', 'good': ('天德', '月德', '天喜'), 'bad': ('天刑', '白虎')},
    'travel': {'cn': '出行', 'good': ('天德', '驿马'), 'bad': ('五鬼', '往亡')},
    'business': {'cn': '开市', 'good': ('天财', '禄神'), 'bad': ('劫煞', '岁破')},
    'moving': {'cn': '搬迁', 'good': ('天德', '月德'), 'bad': ('归忌', '三煞')},
    'general': {'cn': '通用', 'good': ('天德', '月德', '天喜', '禄神'), 'bad': ('天刑', '白虎', '五鬼')},
}

# 下标 = 月建(子月 0 … 亥月 11);值 = 当日的干或支
MONTH_STARS = {
    '天德': '巳庚丁申壬辛亥甲癸寅丙乙',
    '月德': '壬庚丙甲壬庚丙甲壬庚丙甲',
    '天喜': '申酉戌亥子丑寅卯辰巳午未',
    '驿马': '寅亥申巳寅亥申巳寅亥申巳',
    '天财': '子寅辰午申戌子寅辰午申戌',
    '五鬼': '未戌午寅辰酉卯申丑巳子亥',
    '天刑': '戌子寅辰午申戌子寅辰午申',
    '白虎': '寅辰午申戌子寅辰午申戌子',
    '往亡': '戌丑寅巳申亥卯午酉子辰未',
    '归忌': '寅子丑寅子丑寅子丑寅子丑',
    '劫煞': '巳寅亥申巳寅亥申巳寅亥申',
    '灾煞': '午卯子酉午卯子酉午卯子酉',
    '月煞': '未辰丑戌未辰丑戌未辰丑戌',
}
LU = dict(zip(STEMS, '寅卯巳午巳午申酉亥子'))


def day_stars(stem, branch, month, year_branch, natal_stem=None):
    """当日(干、支)在某月建(0=子月)、某岁支(0=子)下所值的神煞。"""
    hit = {name for name, row in MONTH_STARS.items() if row[month] in (stem, branch)}
    if hit & {'劫煞', '灾煞', '月煞'}:
        hit.add('三煞')
    day = BRANCHES.index(branch)
    if day == (month + 6) % 12:
        hit.add('月破')
    if day == (year_branch + 6) % 12:
        hit.add('岁破')
    if natal_stem and LU.get(natal_stem) == branch:
        hit.add('禄神')
    return hit


def rate_day(stars, criteria):
    act = ACTIVITY_TYPES[criteria]
    good = [s for s in act['good'] if s in stars]
    bad = [s for s in act['bad'] if s in stars]
    broken = '月破' in stars
    score = 50 + 10 * len(good) - 10 * len(bad) - (15 if broken else 0)
    if broken:
        bad.append('月破')
    return {
        'score': max(0, min(100, score)), 'auspicious_stars': good, 'inauspicious_stars': bad,
        'suitable_for': [act['cn']] if score >= 60 and not bad else [], 'avoid': [act['cn']] if bad else [],
    }


def rate_dates(start, days, timezone=8.0, criteria='general', natal_stem=None):
    """start = 民用日期 (天文年, 月, 日);从那天起逐日打分,最多 60 天,分高在前、同分按日期。日期串 = 民用历。"""
    if criteria not in ACTIVITY_TYPES:
        criteria = 'general'
    noon = civil_julday(start[0], start[1], start[2], 12.0)          # 当地正午的钟面儒略日
    rated = []
    for k in range(max(1, min(MAX_DAYS, days))):
        jd = noon + k
        n = math.floor(jd + 0.5)                                     # 公元前 4713 年以前儒略日是负的,取整要往下取
        stem, branch = STEMS[(n - 1) % 10], BRANCHES[(n + 1) % 12]
        y, m, d, _ = civil_revjul(jd)
        lon = swe.calc_ut(jd + 0.5 - 1.0 / 86400.0 - timezone / 24.0, swe.SUN)[0][0]   # 当日末了那一刻的太阳
        month = (int(((lon + 45.0) % 360.0) // 30) + 2) % 12       # 立春(315°)起寅月
        year = y - 1 if m <= 3 and month in (0, 1) else y           # 立春换年(儒略历远年立春可到三月初)
        stars = day_stars(stem, branch, month, (year - 4) % 12, natal_stem)
        rated.append(dict(rate_day(stars, criteria), date=format_civil_date(y, m, d), weekday='周' + WEEKDAYS[math.floor(jd + 1.5) % 7], stem_branch=stem + branch))
    order = sorted(rated, key=lambda r: -r['score'])
    return {'start_date': rated[0]['date'], 'end_date': rated[-1]['date'], 'criteria': criteria, 'rated_dates': order, 'best_date': order[0]['date']}
