import math

from astrostudy.helper import convertLonStrToDegree
from astrostudy.jieqi.sun_series import DELTA_T, LON, SCALE


# 真太阳时偏移(秒)= 经度时差 + 均时差。均时差与 Java RealSunTimeOffset、前端 baziLunarLocal 同一式、同一张级数表
# (sun_series.py 由前端 scripts/gen-sun-series.js 生成),全软件只此一个算法。与星历表逐点比:1700–2050 年差不到 0.06 秒,
# 公元前 500 – 公元 2500 年差不到 0.4 秒,公元前 4000 – 公元 3000 年差不到 1.3 秒,可排的最远两头(前 12998 / 16798 年)差一分钟上下。


def _delta_t_days(d):
    """历书时 − 世界时(日);d = 自 2000 年正午起的日数。"""
    y = d / 365.2425 + 2000.0
    y0, t0 = DELTA_T[-2], DELTA_T[-1]

    def ext(year):
        return -20.0 + 31.0 * ((year - 1820.0) / 100.0) ** 2
    if y >= y0:
        sec = ext(y) if y > y0 + 100 else ext(y) - (ext(y0) - t0) * (y0 + 100 - y) / 100.0
        return sec / 86400.0
    i = 0
    while y >= DELTA_T[i + 5]:
        i += 5
    t1 = (y - DELTA_T[i]) / (DELTA_T[i + 5] - DELTA_T[i]) * 10.0
    return (DELTA_T[i + 1] + DELTA_T[i + 2] * t1 + DELTA_T[i + 3] * t1 * t1 + DELTA_T[i + 4] * t1 * t1 * t1) / 86400.0


def _earth_lon(tc):
    """地球日心黄经(弧度);tc = 历书时儒略世纪。"""
    t = tc / 10.0
    v, tn = 0.0, 1.0
    for row in LON:
        c = 0.0
        for j in range(0, len(row), 3):
            c += row[j] * math.cos(row[j + 1] + t * row[j + 2])
        v += c * tn
        tn *= t
    return v / SCALE + (-0.0728 - 2.7702 * t - 1.1019 * t * t - 0.0996 * t * t * t) / _SEC_PER_RAD


_SEC_PER_RAD = 180.0 * 3600.0 / math.pi
_RAD = math.pi / 180.0
_FROM = -54786.5   # 1850 年
_TO = 18262.5      # 2050 年


def _mean_sun_near(ut):
    return 280.46061837 + 36000.770053608 * ut + 0.000387933 * ut * ut - ut * ut * ut / 38710000.0


def _mean_sun_far(t):
    return 280.46073853 + 36000.76982779 * t + 0.0003032028 * t * t + t * t * t / 49931000.0 \
        - t ** 4 / 153000000.0 - t ** 5 / 200000000000.0


def _seam(d):
    return _mean_sun_near(d / 36525.0) - _mean_sun_far((d + _delta_t_days(d)) / 36525.0)


_SEAM_FROM = _seam(_FROM)
_SEAM_TO = _seam(_TO)


def equationOfTimeMinutes(jd):
    """均时差(分钟,视减平,正 = 真太阳快);jd = UT 儒略日。
    平太阳近两百年按世界时走(恒星时的定义式),更早更晚按历书时走:平太阳时要一直跟着太阳,不能把地球自转变慢的那几小时算进去。"""
    d = jd - 2451545.0
    t = (d + _delta_t_days(d)) / 36525.0
    node = (125.04452 - 1934.136261 * t) * _RAD
    sun = (280.4665 + 36000.7698 * t) * _RAD
    moon = (218.3165 + 481267.8813 * t) * _RAD
    d_psi = (-17.20 * math.sin(node) - 1.32 * math.sin(2 * sun) - 0.23 * math.sin(2 * moon) + 0.21 * math.sin(2 * node)) / 3600.0
    d_eps = (9.20 * math.cos(node) + 0.57 * math.cos(2 * sun) + 0.10 * math.cos(2 * moon) - 0.09 * math.cos(2 * node)) / 3600.0
    eps = (23.4392911 - (46.8150 * t + 0.00059 * t * t - 0.001813 * t * t * t) / 3600.0 + d_eps) * _RAD
    e = 0.016708634 - 0.000042037 * t - 0.0000001267 * t * t
    aberration = -20.49552 * (1.0 + e * math.cos(-0.043126 + 628.301955 * t - 0.000002732 * t * t)) / _SEC_PER_RAD
    lon = _earth_lon(t) + math.pi + d_psi * _RAD + aberration
    ra = math.atan2(math.cos(eps) * math.sin(lon), math.cos(lon)) / _RAD
    mean = _mean_sun_near(d / 36525.0) if _FROM < d < _TO else _mean_sun_far(t) + (_SEAM_FROM if d < 0 else _SEAM_TO)
    deg = mean + d_psi * math.cos(eps) - ra
    return ((deg + 180.0) % 360.0 - 180.0) * 4.0


def getOffset(jdUt, gpsLon, baseLon, mode='true'):
    # mode: 'true'=真太阳时(经度时差+均时差,默认) / 'mean'=平太阳时(仅经度时差) / 'off'=钟表(不校正)
    lonTmDelta = (gpsLon - baseLon) * 240
    if mode == 'off':
        return 0
    if mode == 'mean':
        return math.floor(lonTmDelta + 0.5)
    return math.floor(lonTmDelta + equationOfTimeMinutes(jdUt) * 60.0 + 0.5)   # 与 Java / 前端同一种四舍五入


def getOffsetBylonstr(jdUt, lonstr, baseLon, mode='true'):
    londeg = convertLonStrToDegree(lonstr)
    return getOffset(jdUt, londeg, baseLon, mode)


def getBaseLonByZone(zone):
    # 数值时区(小时偏移,如 8 / -5 / 5.5)直接换算基准经度;纯数值字符串亦容错。
    # 否则 zone[0:1] 索引会对 int/float 时区崩溃(「'int' object is not subscriptable」)。
    if isinstance(zone, (int, float)):
        return zone * 15
    if zone[0:1] not in ('+', '-') and (':' not in str(zone)):
        try:
            return float(zone) * 15
        except (TypeError, ValueError):
            return 0
    sym = zone[0:1]
    rest = zone[1:]
    # 解析「±HH:MM」的分钟段:原实现只取小时,印度 +05:30 被当 +05:00 → 真太阳时差半小时。
    hm = rest.split(':')
    try:
        h = int(hm[0])
    except (TypeError, ValueError):
        h = 0
    m = 0
    if len(hm) > 1 and hm[1]:
        try:
            m = int(hm[1])
        except (TypeError, ValueError):
            m = 0
    lon = (h + m / 60.0) * 15
    if sym == '+':
        return lon
    return -lon

def getOffsetByJd(jdUt, zone, lon, mode='true'):
    return getOffsetBylonstr(jdUt, lon, getBaseLonByZone(zone), mode)
