# -*- coding: utf-8 -*-
"""直接上屏的星名、种姓名一律写简体(繁体界面由显示层转);从前恒星表里混着「參宿二」「太陽奔赴点」。

繁 → 简对照取前端那份逐字表(显示层查表用的同一份),不另抄。"""
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(HERE, '..', '..')


def _pairs():
    with open(os.path.join(WEB, 'astrostudyui', 'src', 'utils', 'scriptConvert', 'enT2s.js'), encoding='utf-8') as f:
        body = re.search(r"const PAIRS = ([\s\S]*?);\n", f.read()).group(1)
    s = ''.join(re.findall(r"'([^']*)'", body))
    assert len(s) > 4000 and len(s) % 2 == 0
    return {s[i] for i in range(0, len(s), 2)}


def _traditional_strings(path):
    trad, out = _pairs(), []
    with open(path, encoding='utf-8') as f:
        for n, line in enumerate(f, 1):
            for a, b in re.findall(r"'([^']*)'|\"([^\"]*)\"", line.split('#')[0]):
                if any(c in trad for c in (a or b)):
                    out.append('%s:%d %s' % (os.path.basename(path), n, a or b))
    return out


def test_star_names_are_simplified():
    assert _traditional_strings(os.path.join(WEB, 'flatlib-ctrad2', 'flatlib', 'const.py')) == []


def test_nakshatra_words_are_simplified():
    assert _traditional_strings(os.path.join(WEB, 'astropy', 'astrostudy', 'india', 'nakshatra_data.py')) == []
