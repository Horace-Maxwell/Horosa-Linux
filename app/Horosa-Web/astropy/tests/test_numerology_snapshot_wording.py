# -*- coding: utf-8 -*-
"""北极 / 南极 / 邵子快照的字面:名目用简体、写明起法、占位字不当条文、女命专用的条文不列给男命。"""
import json
import os
import sys
from unittest import mock

import cherrypy
import pytest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
pytest.importorskip('sxtwl')

from websrv.webbeijisrv import BeiJiSrv  # noqa: E402
from websrv.webnanjisrv import NanJiSrv  # noqa: E402
from websrv.webshaozisrv import ShaoZiSrv  # noqa: E402

BASE = {'date': '1990-05-18', 'time': '10:00:00', 'zone': '+08:00', 'gender': '男'}


def _pan(cls, **kw):
    req = mock.Mock(method='POST', json={**BASE, **kw})
    with mock.patch.object(cherrypy, 'request', req), mock.patch.object(cherrypy, 'response', mock.Mock(headers={})):
        return json.loads(cls().pan())['Result']


def test_beiji_names_the_luck_rule():
    p = _pan(BeiJiSrv, beijiLookupCode='1212')
    assert '大运起法：年柱起，每步十年' in p['snapshot']
    assert p['snapshot'].count('辛未 · 顺行') == 1
    assert '代码 1212：' in p['snapshot'] and '代碼' not in p['snapshot']


def test_nanji_female_only_verses_are_not_listed_for_men():
    man, woman = _pan(NanJiSrv), _pan(NanJiSrv, gender='女')
    assert '坤造' not in ''.join(x['comment'] for x in man['nanji']['palaceEntries'])
    assert '未列的坤造条文：1' in man['snapshot'] and '条文数：5' in man['snapshot']
    assert len(woman['nanji']['palaceEntries']) == 6 and '未列的坤造条文' not in woman['snapshot']
    assert '夫小六岁为婚配' in woman['snapshot'] and '夫小六岁为婚配' not in man['snapshot']
    # 评语没写「坤造」、正文却以「女命」起头的那几条,一样不给男命
    mao = _pan(NanJiSrv, date='1987-02-15', time='12:30:00')
    assert not [x for x in mao['nanji']['palaceEntries'] if x['verse'].startswith('女命') or '坤' in x['comment']]
    assert '未列的坤造条文：7' in mao['snapshot']


def test_shaozi_has_no_placeholder_verse():
    text = _pan(ShaoZiSrv)['snapshot']
    assert '待补充' not in text and '完整条文' not in text and '条文编号：1057' in text
    assert '分段依据：出生年所在的世与运，不按年龄' in text


def test_shenyishu_text_is_simplified_throughout():
    """十二长生、吉凶理由等引擎给的繁体名目,快照里全转简体。"""
    from websrv import webshenyishusrv as W
    cls = [v for v in vars(W).values() if isinstance(v, type) and hasattr(v, 'pan') and v.__module__ == W.__name__][0]
    text = ''.join(_pan(cls, year=1984 + i, month=1 + i, day=11 + i, hour=2 * i, after23NewDay=1, lateZiHourUseNextDay=1)['snapshot'] for i in range(12))
    assert '长生' in text and '绝' in text
    assert not set('長絕養災飲臨帶') & set(text)
