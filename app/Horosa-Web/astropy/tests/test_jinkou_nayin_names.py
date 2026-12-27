# -*- coding: utf-8 -*-
"""金口诀四位的纳音:六十甲子逐个对通行的三十纳音,一字不差。"""
import os
import sys

_ASTRO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
for _p in (_ASTRO, os.path.join(_ASTRO, '..', 'vendor'), os.path.join(_ASTRO, '..', 'vendor', 'kinjinkou')):
    if _p not in sys.path:
        sys.path.insert(0, _p)

import pytest  # noqa: E402

pytest.importorskip('pendulum')
from kinjinkou.utils import Db  # noqa: E402
from websrv.webjinkousrv import _nayin  # noqa: E402

USUAL = ('海中金 炉中火 大林木 路旁土 剑锋金 山头火 涧下水 城头土 白蜡金 杨柳木 泉中水 屋上土 霹雳火 松柏木 长流水 '
         '沙中金 山下火 平地木 壁上土 金箔金 覆灯火 天河水 大驿土 钗钏金 桑柘木 大溪水 沙中土 天上火 石榴木 大海水').split()
GAN, ZHI = '甲乙丙丁戊己庚辛壬癸', '子丑寅卯辰巳午未申酉戌亥'


def test_all_sixty_use_the_usual_name():
    table = Db().get_tabledict_dict('[基础表-六十甲子]')
    got = [_nayin('纳音' + table[GAN[i % 10] + ZHI[i % 12]]['纳音五行']) for i in range(60)]
    assert got == [USUAL[i // 2] for i in range(60)]
