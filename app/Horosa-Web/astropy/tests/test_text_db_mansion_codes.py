# -*- coding: utf-8 -*-
"""蠢子数、南极两份条文库的排印错:宿名误字与错格的密码都换回来,查得到、原文不改。"""
import os
import re
import sys

_ASTRO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
for _p in (_ASTRO, os.path.join(_ASTRO, '..', 'vendor'), os.path.join(_ASTRO, '..', 'vendor', 'kinastro')):
    if _p not in sys.path:
        sys.path.insert(0, _p)

import pytest  # noqa: E402

pytest.importorskip('pandas')

MANSIONS = '角亢氐房心尾箕斗牛女虛危室壁奎婁胃昴畢觜參井鬼柳星張翼軫'


def test_chunzi_every_mansion_has_verses():
    from astro.chunzi.chunzi import ChunZiShu
    db = ChunZiShu()
    counts = {m: len(db.get_verses_by_mansion(m)) for m in MANSIONS}
    assert min(counts.values()) > 100, counts
    for old, new in (('昂土5卯', '昴土5卯'), ('嘴紫7丑', '觜紫7丑')):
        assert db.get_verse(old) == db.get_verse(new)
        assert db.get_verse(new)['code'] == new
    assert '氣軒昂' in db.get_verse('尾巨6寅')['verse']   # 正文里本来的「昂」不动


def test_nanji_every_code_is_jianchu_plus_mansion():
    from astro.nanji.calculator import TiaowenDatabase
    db = TiaowenDatabase()
    entries = db.all_entries()
    assert len(entries) == 246
    shape = re.compile('^[建除滿平定執破危成收開閉][\u4e00-\u9fff]$')
    assert [e.code for e in entries if not shape.match(e.code)] == []
    assert not [e for e in entries if e.code == '開元']
    hit = [e for e in entries if e.comment.startswith('定父母宮。')]
    assert len(hit) == 1 and hit[0].code == '危氏' and hit[0].verse.startswith('童造')
