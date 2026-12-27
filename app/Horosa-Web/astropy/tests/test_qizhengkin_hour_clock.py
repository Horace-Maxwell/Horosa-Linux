"""七政(kin)的时辰、年柱与主盘同一口径:缺省按真太阳时,「直接时间」按钟表;星曜位置不受影响。"""
import pytest

from websrv.webqizhengkinsrv import compute_qizheng_kin_pan

BASE = {"date": "2026/12/22", "zone": "+08:00", "lat": "26n04", "lon": "119e19", "gpsLat": 26.0667, "gpsLon": 119.3167, "gender": 1}


def _pan(**kw):
    return compute_qizheng_kin_pan({**BASE, **kw})


def test_hour_pillar_follows_true_solar_time():
    # 福州 21:00(钟表亥时),真太阳时 20:58 余 = 戌时
    solar = _pan(time="21:00:30")
    clock = _pan(time="21:00:30", timeAlg=1)
    assert solar["qizheng"]["bazi"]["hour_pillar"][-1] == "戌"
    assert clock["qizheng"]["bazi"]["hour_pillar"][-1] == "亥"
    assert solar["qizheng"]["bazi"]["day_pillar"] == clock["qizheng"]["bazi"]["day_pillar"]


def test_day_turns_with_true_solar_time():
    # 乌鲁木齐用北京时间 00:30:真太阳时还在前一天 22 点多 → 日柱是前一天的、时柱亥
    west = {"lat": "43n48", "lon": "87e35", "gpsLat": 43.8, "gpsLon": 87.5833}
    solar = _pan(time="00:30:00", **west)
    clock = _pan(time="00:30:00", timeAlg=1, **west)
    assert solar["qizheng"]["bazi"]["hour_pillar"][-1] == "亥"
    assert clock["qizheng"]["bazi"]["hour_pillar"][-1] == "子"
    assert solar["qizheng"]["bazi"]["day_pillar"] != clock["qizheng"]["bazi"]["day_pillar"]


def test_planets_do_not_move():
    a = _pan(time="21:00:30")
    b = _pan(time="21:00:30", timeAlg=1)
    assert a["qizheng"]["planets"] == b["qizheng"]["planets"]


@pytest.mark.parametrize("date,ad,year,month", [
    ("1984/01/05", 1, "癸亥", "甲子"),   # 小寒前:子月,仍是癸亥年
    ("1984/02/03", 1, "癸亥", "乙丑"),   # 立春前一天
    ("1984/02/06", 1, "甲子", "丙寅"),   # 立春后
    ("1983/12/25", 1, "癸亥", "甲子"),
    ("2026/12/22", 1, "丙午", "庚子"),
])
def test_year_turns_at_lichun(date, ad, year, month):
    bazi = compute_qizheng_kin_pan({**BASE, "date": date, "ad": ad, "time": "12:00:00"})["qizheng"]["bazi"]
    assert (bazi["year_pillar"], bazi["month_pillar"]) == (year, month)
