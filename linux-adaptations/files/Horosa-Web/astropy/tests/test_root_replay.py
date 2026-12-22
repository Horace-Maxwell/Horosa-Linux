# -*- coding: utf-8 -*-
"""二分求根的快算与逐次取中点的二分逐位相同,且求值次数明显更少。"""
import math
import random

import pytest

from astrostudy.root_replay import JD_PROBE, replay_bisect


def _plain(func, is_low, lo, hi, rounds):
    for _ in range(rounds):
        mid = (lo + hi) / 2.0
        if is_low(func(mid)):
            lo = mid
        else:
            hi = mid
    return lo, hi


@pytest.mark.parametrize("rounds", [20, 40, 60])
@pytest.mark.parametrize("rising", [True, False])
def test_same_bits_as_plain_bisection(rounds, rising):
    rng = random.Random(rounds)
    sign = 1.0 if rising else -1.0
    is_low = (lambda v: v < 0) if rising else (lambda v: v > 0)
    calls = [0]
    for _ in range(300):
        root, amp, bend = 2450000 + rng.uniform(-9e4, 9e4), rng.uniform(0.01, 14), rng.uniform(-0.3, 0.3)

        def func(x):
            calls[0] += 1
            t = x - root
            return sign * (amp * t + bend * amp * math.sin(t))

        lo, hi = root - rng.uniform(1e-3, 3), root + rng.uniform(1e-3, 3)
        want = _plain(func, is_low, lo, hi, rounds)
        calls[0] = 0
        assert replay_bisect(func, is_low, lo, hi, func(lo), func(hi), rounds) == want
        if rounds >= 40:
            assert calls[0] <= 34


def test_root_next_to_an_end():
    for gap in (0.0, JD_PROBE / 3, JD_PROBE * 5):
        lo, hi = 2451545.0 - gap, 2451546.0
        func = lambda x: x - 2451545.0 - 1e-12  # noqa: E731
        is_low = lambda v: v < 0  # noqa: E731
        assert replay_bisect(func, is_low, lo, hi, func(lo), func(hi), 50) == _plain(func, is_low, lo, hi, 50)
