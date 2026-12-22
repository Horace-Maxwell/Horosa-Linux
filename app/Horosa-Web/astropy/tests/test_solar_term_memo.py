# -*- coding: utf-8 -*-
"""节气三问按日记住之后,与历法库直接算的逐日相同(首次问与再问、三问的先后都不影响)。"""
import random

import pytest

sxtwl = pytest.importorskip("sxtwl")
import kin_year_domain  # noqa: E402,F401  副作用:装上按日缓存

NAMES = ("hasJieQi", "getJieQi", "getJieQiJD")


def test_same_answers_as_the_library():
    rng = random.Random(7)
    assert all(getattr(getattr(sxtwl.Day, n), "memoized", False) for n in NAMES)
    found = 0
    for _ in range(60):
        start = (rng.choice([rng.randint(1, 1581), rng.randint(1582, 2200), rng.randint(2200, 9990)]), rng.randint(1, 12), rng.randint(1, 28))
        for k in range(20):
            want = [getattr(sxtwl._sxtwl, "Day_" + n)(sxtwl.fromSolar(*start).after(k)) for n in NAMES]
            for order in (NAMES, NAMES[::-1]):
                got = {n: getattr(sxtwl.fromSolar(*start).after(k), n)() for n in order}
                assert [got[n] for n in NAMES] == want, (start, k)
            found += bool(want[0])
    assert found > 50
