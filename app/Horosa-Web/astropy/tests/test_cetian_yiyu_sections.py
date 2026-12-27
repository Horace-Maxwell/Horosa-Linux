# -*- coding: utf-8 -*-
"""策天飞星·移语本服务层段组装冒烟(离线直调 _build_sections 管线,不起 CherryPy)。

覆盖:书法新段全集/开关过滤/僧道宫名显示层替换/kentang 零触碰。
"""

import json

import pytest

from astrostudy.cetian_ziwei import compute_cetian_ziwei_chart
from astrostudy.cetian_yiyu import (
    collect_xingge_verses, compute_bianyao, compute_huizhao, compute_liunian,
    compute_nayin, compute_shensha, compute_xiu, compute_yinyang_gong,
    compute_yunxian, compute_zayao, match_duanjue, ruyuan_month_row,
)
from astrostudy.cetian_ziwei import CETIAN_STAR_LORE
from websrv.webcetiansrv import MONK_PALACE_NAMES, _build_sections, _build_yiyu_sections


def _mk_pan(method="book", **kw):
    chart_obj = compute_cetian_ziwei_chart(
        1975, 12, 29, 20, 0, 8.0, 26.0667, 119.3167, "x", "男", method=method, **kw)
    chart = json.loads(json.dumps(chart_obj, default=lambda o: o.__dict__))
    pan = {"cetian": chart, "lunar": {"text": "乙卯冬月廿七"}, "hourBranch": "戌時",
           "mingGong": "未宫", "shenGong": "卯宫", "ziwei": "戌宫",
           "dateStr": "1975-12-29", "timeStr": "20:00:00", "timezone": 8.0,
           "longitude": 119.3167, "latitude": 26.0667, "location": "x"}
    return pan, chart


def _mk_yiyu(chart, liunian_year=2026, qisha_mode="shengshi", tianluo_mode="benshu"):
    palaces = chart["palaces"]
    ming_b, shen_b = chart["ming_gong_branch"], chart["shen_gong_branch"]
    year_b, year_s, hour_b = chart["lunar_year_branch"], chart["lunar_year_stem"], chart["hour_branch"]
    zayao, notes = compute_zayao(year_b, year_s, chart["lunar_month"], chart["lunar_day"],
                                 hour_b, shen_b, tianluo_mode=tianluo_mode)
    liunian = compute_liunian(liunian_year, chart["lunar_year"], hour_b, qisha_mode=qisha_mode)
    shensha = compute_shensha(liunian["branch"], liunian["stem"], year_s, chart["lunar_month"])
    huizhao = compute_huizhao(ming_b, shen_b)
    xiu = compute_xiu(chart["julian_day"], ming_b, shen_b)
    yunxian = compute_yunxian(palaces, ming_b, shen_b, year_b, False, shen_b)
    bianyao = compute_bianyao(year_s, liunian["stem"])
    duanjue = match_duanjue(palaces, ming_b, shen_b, zayao)
    return {"zayao": zayao, "zayao_notes": notes, "liunian": liunian, "shensha": shensha,
            "huizhao": huizhao, "xiu": xiu, "yunxian": yunxian, "bianyao": bianyao,
            "duanjue": duanjue, "ruyuan_month": ruyuan_month_row(chart["lunar_month"]),
            "yinyang_gong": compute_yinyang_gong(palaces, CETIAN_STAR_LORE),
            "nayin": compute_nayin(year_s, year_b),
            "xingge_verses": collect_xingge_verses(palaces)}


ALL_ON = {"liunian": True, "shensha": True, "zayao": True, "duanjue": True, "xiu": True, "bianyao": True}


def test_book_sections_full():
    pan, chart = _mk_pan()
    yiyu = _mk_yiyu(chart)
    sections = _build_sections(pan, yiyu=yiyu, show_yiyu=ALL_ON)
    titles = [s["title"] for s in sections]
    for need in ["起盘", "农历与命身", "运限", "童限", "凶限提示", "会照", "流年飞星", "流年七煞",
                 "十七飞星", "神煞·岁前", "神煞·岁后", "神煞·年干", "神煞·月煞", "三日宫",
                 "廿八宿分野", "十干变曜", "杂曜", "断诀", "星曜别名", "命宮", "三合组",
                 "阴阳宫", "星解与运限歌"]:
        assert need in titles, f"缺段:{need}"
    # 运限段 12 限行+步位诀。
    yx = next(s for s in sections if s["title"] == "运限")
    assert len(yx["rows"]) == 13
    assert any("禄限" in str(r.get("value")) for r in yx["rows"])  # row() 层繁→简归一


def test_book_sections_switch_filter():
    pan, chart = _mk_pan()
    yiyu = _mk_yiyu(chart)
    off = dict(ALL_ON, liunian=False, shensha=False, bianyao=False, xiu=False, zayao=False, duanjue=False)
    sections = _build_sections(pan, yiyu=yiyu, show_yiyu=off)
    titles = [s["title"] for s in sections]
    for gone in ["流年飞星", "流年七煞", "十七飞星", "神煞·岁前", "神煞·月煞", "三日宫",
                 "廿八宿分野", "十干变曜", "杂曜", "断诀"]:
        assert gone not in titles, f"开关未生效:{gone}"
    # 恒出段不受影响。
    for keep in ["运限", "童限", "会照", "星曜别名"]:
        assert keep in titles


def test_palace_rows_carry_yiyu_extra():
    pan, chart = _mk_pan()
    yiyu = _mk_yiyu(chart)
    zayao_by_branch = {}
    for name, b in yiyu["zayao"].items():
        zayao_by_branch.setdefault(b, []).append(name)
    liunian_by_branch = {}
    for name, b in list(yiyu["liunian"]["zhuxu"].items()) + list(yiyu["liunian"]["qisha"].items()):
        liunian_by_branch.setdefault(b, []).append(name)
    extra = {"zayao_by_branch": zayao_by_branch, "liunian_by_branch": liunian_by_branch,
             "huizhao_per_palace": yiyu["huizhao"]["per_palace"],
             "xian_by_branch": {d["branch"]: d for d in yiyu["yunxian"]["daxian"]}}
    sections = _build_sections(pan, yiyu=yiyu, palace_extra=extra, show_yiyu=ALL_ON)
    ming = next(s for s in sections if s["title"] == "命宮")
    labels = [r.get("label") for r in ming["rows"]]
    assert "杂曜" in labels and "流年" in labels and "会照" in labels
    daxian_row = next(r for r in ming["rows"] if r.get("label") == "大限")
    assert "限" in str(daxian_row.get("value")) and "步位" in str(daxian_row.get("value"))


def test_kentang_untouched():
    pan, chart = _mk_pan(method="kentang")
    sections = _build_sections(pan, yiyu=None, palace_extra=None, show_yiyu=None)
    titles = [s["title"] for s in sections]
    assert "四化" in titles and "飞星" in titles
    for absent in ["运限", "杂曜", "断诀", "流年飞星", "星曜别名"]:
        assert absent not in titles
    ming = next(s for s in sections if s["title"] == "命宮")
    assert not any(r.get("label") in ("杂曜", "流年", "会照") for r in ming["rows"])


def test_monk_palace_names_mapping():
    assert MONK_PALACE_NAMES[0] == "命宮" and MONK_PALACE_NAMES[1] == "衣鉢宮"
    assert MONK_PALACE_NAMES[7] == "疾厄宮" and MONK_PALACE_NAMES[11] == "相品宮"
    assert len(MONK_PALACE_NAMES) == 12


def test_yiyu_sections_duanjue_texts_present():
    pan, chart = _mk_pan()
    yiyu = _mk_yiyu(chart)
    secs = _build_yiyu_sections(chart, yiyu, ALL_ON)
    dj = next(s for s in secs if s["title"] == "断诀")
    assert len(dj["rows"]) >= 20
    lore = next(s for s in secs if s["title"] == "星曜别名")
    assert len(lore["rows"]) == 19


def test_yiyu_gap_closure_yinyang_nayin_verses():
    """计划 gap A8/A9/C7 补齐:阴阳宫判定 / 生年纳音 / 诸星格星解与运限歌。"""
    pan, chart = _mk_pan()
    yiyu = _mk_yiyu(chart)
    sections = _build_sections(pan, yiyu=yiyu, show_yiyu=ALL_ON)
    titles = [s["title"] for s in sections]
    assert "阴阳宫" in titles and "星解与运限歌" in titles
    # A8:十九星逐星判定,同阴阳=福重灾轻
    yy = yiyu["yinyang_gong"]
    assert len(yy["items"]) == 19
    for it in yy["items"]:
        same = it["yinyang"] == it["gong_yinyang"]
        assert it["verdict"] == ("福重災輕" if same else "福輕災重")
    # A9:乙卯年纳音=水(原书 p11)
    assert yiyu["nayin"] == {"ganzhi": "乙卯", "wuxing": "水"}
    ms = next(s for s in sections if s["title"] == "农历与命身")
    assert any(r.get("label") == "纳音" for r in ms["rows"])
    # C7:诸星格 19 格的星解/运限歌按落宫取出
    assert len(yiyu["xingge_verses"]) == 19
    assert all(v["jie"] for v in yiyu["xingge_verses"])


def test_calibre_rows_name_the_choice_really_used():
    """起盘段写明庙旺 / 身宫 / 大限 / 罗网(原法写农历 / 正曜)各用哪一种取法。"""
    def head(method, tianluo=None, **kw):
        pan, _ = _mk_pan(method, **kw)
        if tianluo:
            pan["tianluoMode"] = tianluo
        return {r["label"]: r["value"] for r in _build_sections(pan)[0]["rows"]}

    d = head("book", tianluo="benshu")
    assert (d["庙旺取法"], d["身宫取法"], d["大限取法"], d["罗网取法"]) == (
        "移语本·诸星格", "引证图口径", "阳年从命·阴年从身", "本书·月日法")
    d = head("book", tianluo="zhongtian", brightness_school="quanji", shen_gong_mode="literal", daxian_mode="legacy")
    assert (d["庙旺取法"], d["身宫取法"], d["大限取法"], d["罗网取法"]) == (
        "全集本·诗诀", "正文直读", "顺从命·逆从身(旧)", "中天太极·月时法")
    d = head("kentang")
    assert (d["农历取法"], d["正曜布法"]) == ("天文历算(修正)", "逆布(书)")
    assert "庙旺取法" not in d


def test_rules_are_written_in_words_not_field_names():
    pan, _ = _mk_pan("kentang")
    text = json.dumps(_build_sections(pan), ensure_ascii=False)
    for bad in ("fly_to_offset", "nature", "meaning_en", "condition", "['"):
        assert bad not in text


def test_fortune_note_keeps_both_passages():
    """福分诀:各宫所标(四正十分、三合七分、对照三分)与口诀同一套;另一说照录全句,不再出现两种三合。"""
    hz = compute_huizhao(0, 2)
    assert "四正拱照十分福，三合夾照七分福，對照三分福" in hz["note"]
    assert "凡人身命三合，又有善星照臨運限，十分福，對照七分福，三合半福" in hz["note"]
    assert "三合夾照命宮(七分福)" in hz["per_palace"][4]
    assert "對照命宮(三分福)" in hz["per_palace"][6]


def test_coordinates_have_at_most_four_decimals():
    pan, _ = _mk_pan("book")
    pan["latitude"], pan["longitude"] = 31.0 + 37 / 60.0, 118.45
    d = {r["label"]: r["value"] for r in _build_sections(pan)[0]["rows"]}
    assert (d["纬度"], d["经度"]) == ("31.6167", "118.45")
