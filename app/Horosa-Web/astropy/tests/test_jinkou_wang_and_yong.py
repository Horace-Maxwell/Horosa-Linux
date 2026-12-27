# -*- coding: utf-8 -*-
"""金口诀四位旺衰与用爻:旺者不能同时被课内别的五行所克;用爻的依据写规则本身。"""
import os
import sys
from itertools import permutations

_ASTRO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
for _p in (_ASTRO, os.path.join(_ASTRO, '..', 'vendor'), os.path.join(_ASTRO, '..', 'vendor', 'kinjinkou')):
    if _p not in sys.path:
        sys.path.insert(0, _p)

import pytest  # noqa: E402

pytest.importorskip('pendulum')
from kinjinkou.jinkoujue import _paipan  # noqa: E402
from kinjinkou.utils import Db  # noqa: E402
from websrv.webjinkousrv import _yong_reason  # noqa: E402

KE = {'木': '土', '土': '水', '水': '火', '火': '金', '金': '木'}
PAN = next(v for v in vars(_paipan).values() if isinstance(v, type) and hasattr(v, '_qike_wangshuai'))


def wang_of(elements):
    p = PAN.__new__(PAN)
    p.db2cdata = _paipan.Db2Cdata() if hasattr(_paipan, 'Db2Cdata') else Db()
    p.Wuxing = {e: {} for e in '木火土金水'}
    p.Ke = {k: {'五行': e} for k, e in zip(('人元', '贵神', '将神', '地分'), elements)}
    p._qike_wangshuai()
    return next(v['五行'] for v in p.Ke.values() if v['旺衰'] == '旺')


def test_four_elements_the_unhurt_one_is_wang():
    for four in permutations('木火土金水', 4):
        won = wang_of(four)
        assert [e for e in four if KE[e] == won] == [], four


def test_reason_names_the_rule():
    rows = [{'sign': s} for s in '----']
    assert _yong_reason(rows) == '纯阴反阳，以将为用'
    assert _yong_reason([{'sign': s} for s in '++++']) == '纯阳反阴，以神为用'
    assert _yong_reason([{'sign': s} for s in '+-+-']) == '二阴二阳，以将为用'
