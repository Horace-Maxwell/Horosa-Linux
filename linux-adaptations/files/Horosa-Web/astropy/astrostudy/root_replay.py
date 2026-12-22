# -*- coding: utf-8 -*-
"""二分求根的快算:结果与逐次取中点的二分相同,求值次数约为三分之一。

先用割线法(伊利诺伊变体)把根夹到 2 × probe 宽,再照原来的中点序列走一遍:落在已知两侧的中点直接判边,
只有落在夹缝里的才真去求值。前提是区间内只有一个变号点,且函数的末位噪声不超出 probe。
"""

JD_PROBE = 3e-8      # 儒略日上的夹缝半宽(日):宽过星历位置的末位噪声


def replay_bisect(func, is_low, lo, hi, f_lo, f_hi, rounds, probe=JD_PROBE):
    """等价于 rounds 次「mid = (lo + hi) / 2;is_low(func(mid)) 则 lo = mid,否则 hi = mid」,返回 (lo, hi)。
    f_lo / f_hi 是两端的函数值,须一正一负。"""
    a, b, fa, fb = lo, hi, f_lo, f_hi
    last = 0
    for _ in range(40):
        if b - a <= 2.0 * probe:
            break
        x = a - fa * (b - a) / (fb - fa) if fb != fa else 0.5 * (a + b)
        x = min(max(x, a + probe), b - probe)
        fx = func(x)
        if is_low(fx):
            a, fa = x, fx
            if last < 0:
                fb *= 0.5
            last = -1
        else:
            b, fb = x, fx
            if last > 0:
                fa *= 0.5
            last = 1
    for _ in range(rounds):
        mid = (lo + hi) / 2.0
        if mid <= a:
            low = True
        elif mid >= b:
            low = False
        else:
            low = is_low(func(mid))
            if low:
                a = mid
            else:
                b = mid
        if low:
            if mid == lo:
                break
            lo = mid
        else:
            if mid == hi:
                break
            hi = mid
    return lo, hi
