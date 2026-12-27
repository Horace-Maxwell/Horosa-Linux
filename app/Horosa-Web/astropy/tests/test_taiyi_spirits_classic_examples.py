# 太乙诸神落宫:用古籍与史书里写明「某年在某宫」的实例核对。
# 此前这一组推法各自少起一位、漏一宫或提前换宫(君基恒差一宫,五风永远排不到八宫,飞符永远排不到卯),
# 每条都只在书里写明年份与宫位的地方取数;推法出处见 kintaiyi config「太乙十精」与各函数说明。
import itertools
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'vendor' / 'kintaiyi' / 'src'))

from kintaiyi import config as cfg
from kintaiyi.kintaiyi import Taiyi

EPOCH = 10153917


def _year(y):
    return Taiyi(y, 7, 1, 12, 0)


def test_junji_dated_examples():
    # 《太乙祕書》「君基……嘉靖甲申入酉,甲寅入戌,万历甲申入亥」;「甲寅岁起午,至甲申入未」
    want = {1524: "酉", 1554: "戌", 1584: "亥", 1434: "午", 1464: "未"}
    for y, z in want.items():
        assert _year(y).kingbase(0, 0) == z, y
        assert _year(y - 1).kingbase(0, 0) != z, y - 1        # 入宫之年才换
        assert _year(y + 29).kingbase(0, 0) == z, y + 29      # 住满三十年
    seen = {_year(y).kingbase(0, 0) for y in range(1434, 1794, 30)}
    assert seen == set("子丑寅卯辰巳午未申酉戌亥")


def test_junji_agrees_with_jinjing_epoch():
    # 《太乙金鏡式經》自立甲寅元(汉安帝元初甲寅起,至开元十二年甲子积六百一十一)、三基皆起戌:与此同宫
    di = "子丑寅卯辰巳午未申酉戌亥"
    for y in list(range(700, 1100, 7)) + list(range(1900, 2060)):
        n = y - 113
        t = _year(y)
        at = lambda step: di[(10 + ((n - 1) % 360) // step) % 12]
        assert (t.kingbase(0, 0), t.officerbase(0, 0), t.pplbase(0, 0)) == (at(30), at(3), at(1)), y


def test_wufu_dated_in_songshi():
    # 《宋史》卷一百三:五福太一,雍熙元年甲申(984)入东南巽宫,天圣七年己巳(1029)入西南坤位,熙宁七年甲寅(1074)移入中宫
    for y, n in {984: 9, 1029: 7, 1074: 5}.items():
        assert cfg.wufu_year(y) == n
        assert cfg.wufu_year(y - 1) != n
        assert cfg.wufu_year(y + 44) == n
    # 《金鏡》「今开元十二年甲子,在辽东十一年」:艮宫第十一年
    assert cfg.wufu_year(724) == 3 and cfg.wufu_year(714) == 3 and cfg.wufu_year(713) != 3


def test_dayou_xiaoyou_dated_examples():
    # 《太乙祕書》「长兴元年庚寅岁(930)初起七」、天禧四年庚申(1020)积九十一;万历丁亥(1587)大游九宫、小游九宫
    assert cfg.bigyo_year(930) == 7 and cfg.bigyo_year(929) == 6 and cfg.bigyo_year(965) == 7 and cfg.bigyo_year(966) == 8
    assert cfg.bigyo_year(1020) == 9
    assert (cfg.bigyo_year(1587), cfg.smyo_year(1587)) == (9, 9)


def test_xiaoyou_is_the_year_taiyi():
    # 小游就是太乙本身(三年一宫、二十四年一周),年计盘上两者恒同宫
    for y in itertools.chain(range(-60, 0), range(1, 60), range(1980, 2060)):
        assert cfg.smyo_year(y) == _year(y).ty(0, 0), y


def test_sishen_lichengbiao_and_1587():
    # 《金鏡》「四神三元五紀立成」下元甲子行:四神五、天乙绛(巳)、地乙一、直符九;《太乙祕書》万历乙酉(1585)入、丁亥(1587)满
    t = _year(1984)
    assert (t.fgd(0, 0), t.skyyi(0, 0), t.earthyi(0, 0), t.zhifu(0, 0)) == ("中", "巳", "乾", "巽")
    for y in (1585, 1586, 1587):
        t = _year(y)
        assert (t.fgd(0, 0), t.skyyi(0, 0), t.earthyi(0, 0), t.zhifu(0, 0)) == ("卯", "巽", "寅", "子"), y


def test_epoch_and_yuan_dated_examples():
    # 《太乙局》「天启四年甲子……余三百零一筭……入第五壬子元十三局」;《太乙祕書》「万历戊子……余二百六十五算……庚子元四十九局」
    t = _year(1624)
    assert t.accnum(0, 0) == 10155541 and t.kook(0, 0)["數"] == 13
    assert t.jiyuan(0, 0) == "第六紀第五壬子元"
    t = _year(1588)
    assert t.accnum(0, 0) == 10155505 and t.kook(0, 0)["數"] == 49
    assert t.jiyuan(0, 0) == "第五紀第四庚子元"
    # 一紀六十年、一元七十二年:交界那一年仍在本紀本元
    t = _year(1624 + 59)          # 第 360 筭
    assert t.jiyuan(0, 0) == "第六紀第五壬子元"
    assert _year(1624 + 60).jiyuan(0, 0) == "第一紀第一甲子元"


def test_eight_door_dated_example():
    # 《太乙祕書》「杜門直事 嘉靖甲子(1564)入,已二十四年」(书成于万历丁亥 1587)
    door = lambda y: cfg.eight_door(_year(y).accnum(0, 0))
    assert [door(y) for y in (1563, 1564, 1587, 1593, 1594)] == ["傷", "杜", "杜", "杜", "景"]
    assert [cfg.eight_door(n) for n in (1, 30, 31, 210, 211, 240, 241)] == ["開", "開", "休", "死", "驚", "驚", "開"]


def test_flyfu_rule():
    # 《太乙人道命法》「命起辰宫,每宫舍三筭……二十一筭尽,得第七宫」;飞符只行十二支,不落中
    t = _year(1984)
    seen = []
    for y in range(1984 - 12, 1984 + 24):      # 1972 = 第 1 筭(积数除三十六余一)
        seen.append(_year(y).flyfu(0, 0))
    assert (1972 + EPOCH) % 36 == 1
    assert seen == [z for z in "辰巳午未申酉戌亥子丑寅卯" for _ in range(3)]
    assert t.flyfu(0, 0) == "申"


# 《武經總要》後集卷十八原文次序(阳 / 阴),逐条照抄
WUJING = {
    "wuxing": ("乾子艮巽坤", "巽午坤乾艮"),                 # 一八三九七 / 九二七一三
    "eightwind": ([2, 3, 4, 5, 6, 7, 8, 9, 1], [8, 7, 6, 5, 4, 3, 2, 1, 9]),
    "fivewind": ([1, 3, 5, 7, 9, 2, 4, 6, 8], [9, 7, 5, 3, 1, 8, 6, 4, 2]),
    "threewind": ([3, 7, 2, 6, 1, 5, 9, 4, 8], [7, 3, 8, 4, 9, 5, 1, 6, 2]),
    "flybird": ([1, 2, 3, 4, 5, 6, 7, 8, 9], [9, 8, 7, 6, 5, 4, 3, 2, 1]),
    "tian_shi": ("寅卯辰巳午未申酉戌亥子丑", "申酉戌亥子丑寅卯辰巳午未"),
}


@pytest.mark.parametrize("name", sorted(WUJING))
def test_ten_spirits_follow_the_book_order(name):
    yang, yin = WUJING[name]
    fn = getattr(cfg, name)
    for k in (0, 1, 4700):          # 满一周回起宫(除尽不落乱宫)
        base = k * len(yang)
        assert [fn(base + i + 1) for i in range(len(yang))] == list(yang)
        assert [fn(base + i + 1, True) for i in range(len(yin))] == list(yin)


def test_tianhuang_difu_double_stay():
    # 天皇起武德(申)、四维重留;帝符起阴主(戌)、四正重留:二十筭一周
    assert "".join(cfg.tian_wang(n) for n in range(1, 21)) == "申酉戌乾乾亥子丑艮艮寅卯辰巽巽巳午未坤坤"
    assert "".join(cfg.kingfu(n) for n in range(1, 21)) == "戌乾亥子子丑艮寅卯卯辰巽巳午午未坤申酉酉"
    assert cfg.tian_wang(1, True) == "寅" and cfg.kingfu(1, True) == "辰"
    assert cfg.taijun(1) == "子" and cfg.taijun(4) == "酉" and cfg.taijun(1, True) == "午"


def test_yin_dun_board_uses_opposite():
    # 时计夏至后为阴遁:十精取对冲
    t = Taiyi(2026, 8, 10, 12, 0)
    assert t.kook(3, 0)["文"].startswith("陰")
    n = t.accnum(3, 0)
    assert t.jing("fivewind", 3, 0) == 10 - cfg.fivewind(n)
    t = Taiyi(2026, 1, 10, 12, 0)
    assert t.kook(3, 0)["文"].startswith("陽")
    assert t.jing("fivewind", 3, 0) == cfg.fivewind(t.accnum(3, 0))


def test_wind_and_bird_rule_names_real_directions():
    t = _year(2026)
    s = t.flybird_wl(0, 0)
    assert f"太乙所在的{cfg.num2gong(t.ty(0, 0))}方" in s
    assert f"主目{t.skyeyes(0, 0)}方" in s and f"客目{t.sf(0, 0)}方" in s
