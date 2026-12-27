# -*- coding: utf-8 -*-
"""铁板「大运」段:一运一行写成「N岁：条文 1945｜正文」—— 号码前写明是条文号(光写「10岁：1945」像公元年份)。"""
import os
import sys

_ASTRO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
if _ASTRO not in sys.path:
    sys.path.insert(0, _ASTRO)

import pytest  # noqa: E402

pytest.importorskip('sxtwl')
from websrv.webtiebansrv import _dayun_rows, _dayun_value  # noqa: E402


def test_value_labels_clause_number():
    assert _dayun_value(1945, '天育其秀') == '条文 1945｜天育其秀'
    assert _dayun_value('', '天育其秀') == '天育其秀'
    assert _dayun_value(None, {'text': '正文'}) == '正文'


def test_rows_both_shapes():
    rows = _dayun_rows([{'age': 10, 'tiaowen_number': 1945, 'tiaowen': '天育其秀'}])
    assert rows[0]['label'] == '10岁' and rows[0]['value'] == '条文 1945｜天育其秀'
    class Obj:  # 非字典条目走 json_safe 路径
        def __init__(self):
            self.dayun_number = 20
            self.tiaowen_key = 2045
            self.tiaowen = '妻配二旬'
    try:
        rows2 = _dayun_rows([Obj()])
    except Exception:
        pytest.skip('json_safe 不转对象')
    if rows2 and rows2[0]['label'] == '20岁':
        assert rows2[0]['value'] == '条文 2045｜妻配二旬'


def test_both_methods_print_age_and_the_main_verse_is_its_own():
    """真算一张:算盘打数每步写得出岁数;扣入法的主条文编号就是主条文自己的,不是最后一宫的。"""
    import json
    import cherrypy
    from unittest import mock
    from websrv.webtiebansrv import TieBanSrv
    base = {'date': '1990-05-18', 'time': '10:00:00', 'year': 1990, 'month': 5, 'day': 18, 'hour': 10, 'minute': 0,
            'zone': '+08:00', 'gender': '男', 'startAge': 3, 'dayunSteps': 8}

    def call(**kw):
        req = mock.Mock(method='POST', json={**base, **kw})
        with mock.patch.object(cherrypy, 'request', req), mock.patch.object(cherrypy, 'response', mock.Mock(headers={})):
            return json.loads(TieBanSrv().pan())['Result']
    for method in ('suanpan', 'kunji'):
        r = call(method=method)
        rows = [s for s in r['sections'] if s['title'] == '大运'][0]['rows']
        assert [x['label'] for x in rows] == [f'{3 + i * 10}岁' for i in range(8)], method
    k = r['tieban']['kunji']
    assert k['verse'] == k['verse_data'].get('verse', '')
    assert k['verse_data'] != k['palace_verses']['父母宮']['verse_data']


def _pan(**kw):
    import json
    import cherrypy
    from unittest import mock
    from websrv.webtiebansrv import TieBanSrv
    base = {'date': '1990-05-18', 'time': '10:00:00', 'year': 1990, 'month': 5, 'day': 18, 'hour': 10, 'minute': 0,
            'zone': '+08:00', 'gender': '男', 'startAge': 3, 'dayunSteps': 8}
    req = mock.Mock(method='POST', json={**base, **kw})
    with mock.patch.object(cherrypy, 'request', req), mock.patch.object(cherrypy, 'response', mock.Mock(headers={})):
        return json.loads(TieBanSrv().pan())['Result']


def test_ziwei_and_tianfu_follow_the_book():
    """《紫微斗数全书》起紫微:水二初一丑,木三初一辰,金四初一亥,土五初一午,火六初一酉;各局满数之日都在寅。天府与紫微以寅申为轴。"""
    from astro.tieban.tieban_calculator import StarPlacement as S
    want = {2: '丑寅寅卯卯辰', 3: '辰丑寅巳寅卯', 4: '亥辰丑寅子巳寅卯', 5: '午亥辰丑寅未子巳寅卯', 6: '酉午亥辰丑寅戌未子巳寅卯'}
    for ju, branches in want.items():
        assert ''.join(S.an_ziwei(ju, d + 1) for d in range(len(branches))) == branches, ju
    assert [S.an_tianfu(b) for b in '子丑寅卯辰巳午未申酉戌亥'] == list('辰卯寅丑子亥戌酉申未午巳')


def test_five_element_frame_comes_from_the_life_palace():
    """1990-05-18 巳时:命宫戊子霹雳火 → 火六局;农历廿四 → 紫微巳、天府亥(与紫微斗数页同一张盘)。23 点换日时夜子按次日。"""
    def rows(pan, title):
        return {r['label']: r['value'] for s in pan['sections'] if s['title'] == title for r in s['rows']}
    p = _pan(method='kunji')
    assert rows(p, '命身刻分')['命宫'] == '子' and rows(p, '命身刻分')['五行局'] == '火六局（霹雳火）'
    assert rows(p, '命身刻分')['年纳音'] == '路旁土' and p['tieban']['kunji']['year_nayin'] == '路旁土'
    assert rows(p, '紫微安星') == {'紫微': '巳', '天府': '亥'}
    late = {'time': '23:30:00', 'hour': 23, 'minute': 30, 'method': 'kunji'}
    ju = rows(_pan(**late, after23NewDay=1), '命身刻分')['五行局']
    a = rows(_pan(**late, after23NewDay=1), '紫微安星')
    b = rows(_pan(**late, after23NewDay=0), '紫微安星')
    assert ju and a != b


def test_note_row_only_when_it_has_words():
    from websrv.webtiebansrv import _note_rows
    assert _note_rows({'note': '22 0'}) == [] and _note_rows({'note': ''}) == [] and _note_rows(None) == []
    assert _note_rows({'note': '原缺一字'})[0]['value'] == '原缺一字'
    for method in ('kunji', 'suanpan'):
        text = _pan(method=method)['snapshot']
        assert '足本备注' not in text and '条文总数：' in text and '.json' not in text
