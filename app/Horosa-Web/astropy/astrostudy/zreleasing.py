import swisseph
from flatlib.datetime import Datetime, Time
from flatlib import const

ZRYEARDAYS = 360
ZRMONTHDAYS = 30
ZRWEEKDAYS = 2.5
ZRDAYDAYS = 2.5/12

ZRLevels = [ZRYEARDAYS, ZRMONTHDAYS, ZRWEEKDAYS, ZRDAYDAYS]

ZodiacalReleasing = {}

ZodiacalReleasing[const.ARIES] = 15
ZodiacalReleasing[const.TAURUS] = 8
ZodiacalReleasing[const.GEMINI] = 20
ZodiacalReleasing[const.CANCER] = 25
ZodiacalReleasing[const.LEO] = 19
ZodiacalReleasing[const.VIRGO] = 20
ZodiacalReleasing[const.LIBRA] = 8
ZodiacalReleasing[const.SCORPIO] = 15
ZodiacalReleasing[const.SAGITTARIUS] = 12
ZodiacalReleasing[const.CAPRICORN] = 27
ZodiacalReleasing[const.AQUARIUS] = 30
ZodiacalReleasing[const.PISCES] = 12

_SIGN_YEARS = [ZodiacalReleasing[s] for s in const.LIST_SIGNS]


# 一百年四层共一万五千多个节点:每个节点都构造 Datetime、再格式化整串时刻,只为取日期 —— 这里只做同一串算术(逐位相同),
# 日期换算仍走同一个 swisseph 函数。对拍:tests/test_zreleasing_fast_dates.py。
class _Clock:
    """时区固定时的「儒略日 → 民用日期串」与「fromJD 再取 jd」。"""

    def __init__(self, zone):
        self.offset = zone if isinstance(zone, Time) else Time(zone)
        self.off = self.offset.value
        self.gregJd = Datetime('1582/10/15', '00:00', self.offset).jd

    def settle(self, jd):
        """= Datetime.fromJD(jd, zone).jd(日与时拆开再合,末位会动,须照做)。"""
        local = jd + self.off / 24.0
        jdn = int(round(local))
        return jdn + (local + 0.5 - jdn) * 24 / 24.0 - self.off / 24.0 - 0.5

    def dateStr(self, jd):
        """= Datetime.fromJD(jd, zone).toCNString() 的日期部分。"""
        try:
            d = swisseph.jdut1_to_utc(jd + self.off / 24.0, 1 if jd >= self.gregJd else 0)
        except Exception:   # 换算函数的年代域之外:走原来那条(内有兜底)
            return Datetime.fromJD(jd, self.offset).toCNString().split(' ')[0]
        year = d[0]
        if year <= 0:
            year = year - 1
        return '%02d-%02d-%02d' % (year, d[1], d[2])


def _truncateLevel(node, maxDays):
    """把子期(含其下级列表)截到父期剩余天数:days 取 min(原, 剩余),越界下级整段剔除、跨界下级递归同截;
    被截的节点打 truncated=True(前端树节点与快照据此标「截」)。"""
    if not node or maxDays is None:
        return
    if node.get('days', 0) > maxDays:
        node['days'] = maxDays
        node['truncated'] = True
    subs = node.get('sublevel')
    if not subs:
        return
    kept = []
    offset = 0
    for child in subs:
        if offset >= maxDays:
            break
        cdays = child.get('days', 0)
        if offset + cdays > maxDays:
            _truncateLevel(child, maxDays - offset)
            cdays = child.get('days', 0)
        kept.append(child)
        offset += cdays
    node['sublevel'] = kept


def computeLevel(startSign, startDate: Datetime, levelIdx, stopLevelIdx, zone):
    if levelIdx > stopLevelIdx or stopLevelIdx > 3 or stopLevelIdx < 0 or levelIdx < 0:
        return None
    clock = _Clock(zone)
    return _level(const.LIST_SIGNS.index(startSign), startDate.jd, startDate.toCNString().split(' ')[0], levelIdx, stopLevelIdx, clock)


def _level(signidx, startJd, startText, levelIdx, stopLevelIdx, clock):
    totaldays = ZRLevels[levelIdx] * _SIGN_YEARS[signidx]
    levelInfo = {
        'sign': const.LIST_SIGNS[signidx],
        'level': levelIdx + 1,
        'date': startText,
        'days': totaldays
    }
    if levelIdx >= stopLevelIdx:
        return levelInfo

    cnt = 0
    idx = signidx
    nextJd = startJd
    nextText = startText
    sublevel = []
    # 解结(Loosing of the Bond)每一级只做一次:子期转满十二座、下一座本该回到起始座时跳到其对座;
    # 之后照序续行,再回到起始座就照常进起始座,不再跳(只有摩羯 / 水瓶这类长期的子级、以及长期下的第三级会走到这一步)。
    # 依据:黄道释放通行讲法 —— 解结只在子期第一次转满时发生,之后回到起始座照常重复。此前每回到起始座都再跳一次。
    loosed = False
    while cnt < totaldays:
        sublevelObj = _level(idx, nextJd, nextText, levelIdx + 1, stopLevelIdx, clock)

        days = sublevelObj['days']
        daydelta = days if cnt + days < totaldays else totaldays - cnt + 1
        # 末段子期溢出父期时此前只让游标少走,子项 days 仍是全长、其下级也按全长铺开 →
        # 每个 L1 的最后一个 L2 讫日超出所属 L1 90-390 天(前端「当前所处」末期讫日 = date + days 同错)。
        # 改为按父期剩余天数截断(下级同截)并打 truncated 标。
        if cnt + days >= totaldays:
            _truncateLevel(sublevelObj, max(totaldays - cnt, 0))
        cnt = cnt + daydelta
        sublevel.append(sublevelObj)
        if cnt < totaldays:
            nextJd = clock.settle(nextJd + daydelta)
            nextText = clock.dateStr(nextJd)
        idx = (idx + 1) % 12
        if idx == signidx and not loosed:
            idx = (idx + 6) % 12
            loosed = True

    levelInfo['sublevel'] = sublevel
    return levelInfo

def compute(perchart, startSign, stopLevelIdx=3):
    totaldays = 36524.21904
    signidx = const.LIST_SIGNS.index(startSign)
    cnt = 0
    idx = signidx
    nextDate = perchart.chart.date
    zr = []
    while(cnt < totaldays):
        sign = const.LIST_SIGNS[idx]
        level = computeLevel(sign, nextDate, 0, stopLevelIdx, perchart.zone)
        zr.append(level)
        days = level['days']
        cnt = cnt + days
        nextDate = Datetime.fromJD(nextDate.jd + days, perchart.zone)
        idx = (idx + 1) % 12

    return zr
