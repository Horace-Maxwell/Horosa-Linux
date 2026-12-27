# -*- coding: utf-8 -*-
"""五兆正文的用字：农历同用汉字且写出闰月；病占一条是「祟在何处」；两套六神写明各依什么起。"""
import os
import sys

_HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.abspath(os.path.join(_HERE, "..")))

from websrv import webwuzhaosrv as S  # noqa: E402
from websrv import wuzhao_leizhan as L  # noqa: E402


def _text(y, m, d):
    return S._lunar_text(S._json_safe(S.wuzhao_config.lunar_date_d(y, m, d)))


def test_lunar_text_all_chinese_and_leap():
    assert _text(1990, 5, 18) == "一九九〇年四月廿四"
    assert _text(1990, 6, 24) == "一九九〇年闰五月初二"
    assert _text(2003, 11, 27) == "二〇〇三年冬月初四"
    assert [S._lunar_day_name(d) for d in (1, 10, 11, 19, 20, 21, 29, 30)] == [
        "初一", "初十", "十一", "十九", "二十", "廿一", "廿九", "三十"]
    assert S._lunar_text(None) == "—"


def test_illness_curse_uses_the_right_character():
    texts = "".join(L.BING_CHONG.values())
    assert "崇" not in texts
    assert texts.count("祟在") == 3


def test_two_beast_sets_are_named_with_the_pillar_really_used():
    """六兽依哪一柱起，按各起法真排出来的首兽核对；行里写的柱必须就是那一柱。"""
    from test_wuzhao_adapter import _pan
    first = S.wuzhao_core.SixBeastsArranger.DAY_GAN_TO_BEAST
    for mode in S.MODE_LABELS:
        for hour in (1, 7, 10, 16, 22):
            p = _pan(mode=mode, hour=hour, day=17, minute=17)
            pillar = p["classic"]["beastPillar"]
            gz = p["lowerGanzhi"] if pillar == "下柱" else p["upperGanzhi"]
            assert first[gz[0]] == p["positions"][0]["beast"], (mode, hour, pillar)
            assert "六神游宫起首：日干\n各位六兽起首：%s之干" % pillar in p["snapshot"]
