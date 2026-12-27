# -*- coding: utf-8 -*-
"""交给页面的表一条都不能少:服务端不许悄悄只取前 N 条。

界面上能选到 60 天、右栏却只列 12 天;朔望一年约 25 次却只给 24 次 —— 这类截断页面自己看不出来。
确实只该取前几个的(固定六爻 / 十二宫、输入上限、另给总数的),登记在 ALLOW 里并写明理由。
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PATTERN = re.compile(r'(?:for\s+[\w, ()]+\s+in\s+[^\n]*?|\)|\b(?:items|rows|pictures|solunar|lunations|events|matches|results|out|kept))\[:(\d+)\]')
ALLOW = {
    'websrv/webbeijisrv.py': {4: '条文号四位', 20: '按词查条文:另给命中总数与 truncated'},
    'websrv/webgeomancysrv.py': {200: '盘上的问题文字,只为出图时排得下'},
    'websrv/webindiasrv.py': {12: '校时事件输入上限;十二宫头'},
    'websrv/webqizhengelectionsrv.py': {12: '十二宫头'},
    'websrv/webtaiyisrv.py': {4: '四柱'},
    'websrv/webwuzhaosrv.py': {6: '六次布算'},
    'astrostudy/babylon_tables.py': {3: '时分秒'},
    'astrostudy/acg/ACGraph.py': {12: '十二宫头'},
    'astrostudy/cetian_ziwei.py': {12: '固定名单的前十二颗'},
    'astrostudy/chart_details.py': {12: '十二宫头'},
    'astrostudy/directed_figures.py': {12: '十二宫头'},
    'astrostudy/election_scan.py': {3: '时分秒'},
    'astrostudy/election_scan_ext.py': {4: '一条记录的头四项就是全部(谁、从谁、到谁、何时)'},
    'astrostudy/guolao_const.py': {28: '二十八宿'},
    'astrostudy/helper.py': {3: '时分秒'},
    'astrostudy/india/jyotish_parts/jaimini_kp.py': {12: '十二宫头'},
    'astrostudy/india/rasi_dasha.py': {12: '十二宫一轮'},
    'astrostudy/transform_charts.py': {12: '十二宫头'},
    'astrostudy/dianji/build_db.py': {4: '建库时只在开头四块里认书名'},
    'astrostudy/dianji/prep/flow.py': {4: '认四柱'},
    'astrostudy/dianji/scans.py': {20: '文件名用的指纹'},
    'astrostudy/dianji/queries.py': {8: '字典释义的候选'},
    'astrostudy/xuanshi/celestial.py': {40: '去重用的键'},
    'astrostudy/xuanshi/queries.py': {4: '一次搜索最多认四个词'},
}


def _hits():
    out = []
    for folder in ('websrv', 'astrostudy'):
        for path in sorted((ROOT / folder).rglob('*.py')):
            rel = path.relative_to(ROOT).as_posix()
            if path.name.startswith('validate_'):
                continue          # 开发时手跑的核对脚本,不进软件
            for no, line in enumerate(path.read_text(encoding='utf-8').splitlines(), 1):
                for m in PATTERN.finditer(line.split('#', 1)[0]):
                    n = int(m.group(1))
                    if n >= 3:
                        out.append((rel, no, n, line.strip()[:110]))
    return out


def test_no_silent_first_n():
    bad = ['%s:%d [:%d] %s' % h for h in _hits() if h[2] not in ALLOW.get(h[0], {})]
    assert bad == []


def test_allow_list_is_still_used():
    seen = {(h[0], h[2]) for h in _hits()}
    stale = [(f, n) for f, m in ALLOW.items() for n in m if (f, n) not in seen]
    assert stale == []


def test_qizheng_day_list_covers_every_day_asked_for():
    from astrostudy.qizheng_day_rating import rate_dates
    from websrv.webqizhengkinsrv import _electional_to_dict
    res = rate_dates((2026, 12, 23), 60)
    assert len(_electional_to_dict(res)['ratedDates']) == 60
