"""皇极心易「體用五行」:引擎给的是繁体,克制一律写「剋」。繁体与日文界面对繁体原文不再转换,写成「克」会原样露出来。"""
import os
import re
import sys

HERE = os.path.dirname(__file__)
for p in ('..', '../../vendor', '../../vendor/kinwangji', '../../flatlib-ctrad2'):
    sys.path.insert(0, os.path.abspath(os.path.join(HERE, p)))

from kinwangji.xinyi import number_qigua  # noqa: E402

LINE = re.compile(r'^體[乾兌離震巽坎艮坤]\([木火土金水]\) (比和|用生體|體生用|用剋體|體剋用) 用[乾兌離震巽坎艮坤]\([木火土金水]\)$')


def test_every_pair_of_trigrams_writes_the_traditional_form():
    seen = set()
    for upper in range(1, 9):
        for lower in range(1, 25):
            text = number_qigua(upper, lower)['體用五行']
            m = LINE.match(text)
            assert m, text
            seen.add(m.group(1))
    assert seen == {'比和', '用生體', '體生用', '用剋體', '體剋用'}
