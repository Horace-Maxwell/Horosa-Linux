#!/usr/bin/env python3
"""天文馆的周期彗星数据生成器:公布的轨道要素 → 可以直接查位置的密切要素表。

读一份本机安装的 Stellarium 里收录的彗星轨道要素(各组要素的历元与出处原样写进结果),
用太阳、八大行星(瑞士星历表)与广义相对论一阶项作数值积分,把相邻两组公布要素接起来;
彗星喷气的横向推力(Marsden 模型的 A2)逐段由「接得上下一组公布要素的近日点时刻」定出。
写出 src/components/planetarium/sky/comets.json:

  sets      用到的每一组公布要素:历元、q、e、i、ω、Ω、T、春分点、出处
  joins     相邻两组之间:不加推力时近日点时刻差几天、加了以后接口处位置差多少天文单位
  segments  密切要素表 [儒略日(力学时), q, e, i, ω, Ω, T](J2000 黄道),两行之间线性插值再解开普勒方程

用法:python3 scripts/planetarium/build-comets.py [--src <Stellarium 的 Resources 目录>] [--ephe <瑞士星历文件目录>]
需要 numpy、scipy、pyswisseph。
"""
import argparse
import json
import math
import os
import re
import sys

import numpy as np
import swisseph as swe
from scipy.integrate import solve_ivp

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'src', 'components', 'planetarium', 'sky', 'comets.json'))
SRC = '/Applications/Stellarium.app/Contents/Resources'
EPHE = os.path.normpath(os.path.join(HERE, '..', '..', '..', 'flatlib-ctrad2', 'flatlib', 'resources', 'swefiles'))
OLD, NEW = 'ssystem_1000comets.ini', 'ssystem_minor.ini'         # 前者以 B1950 春分点为准,后者 J2000

# (代号, 旧表里的名字, 新表里的名字, 起, 止, 之后的近日点(公布的预报;只借它定最后一段的推力), 最早用哪一年的要素)
COMETS = [
    ('1P', r'P/Halley \((-?\d+)\)', r'1P/Halley \(1986\)', None, 2488070.5, 2474034.633, -240),
    ('10P', r'P/Tempel 2 \((\d+)\)', r'10P/Tempel \(2026\)', None, 2469807.5, None, 1940),
    ('24P', r'P/Schaumasse \((\d+)\)', r'24P/Schaumasse \(2026\)', None, 2469807.5, None, 1940),
    ('88P', r'P/Howell \((\d+)\)', r'88P/Howell \(2026\)', None, 2469807.5, None, 1940),
    ('109P', r'P/Swift-Tuttle \((\d+)\)', None, None, 2499000.5, None, 1800),
]
SKIP = {'1P': (1986, 2061)}                                       # 1986 用新表里位数更足的那组;2061 那组没写春分点,只借近日点时刻

GAUSS, LIGHT = 0.01720209895, 173.144632674
MU, D = GAUSS ** 2, math.pi / 180
PLANETS = [(swe.MERCURY, 6023600.0), (swe.VENUS, 408523.71), (swe.EARTH, 328900.5614), (swe.MARS, 3098708.0),
           (swe.JUPITER, 1047.3486), (swe.SATURN, 3497.898), (swe.URANUS, 22902.98), (swe.NEPTUNE, 19412.24)]
IDS, GM = [p[0] for p in PLANETS], np.array([MU / p[1] for p in PLANETS])
HELIO = swe.FLG_SWIEPH | swe.FLG_HELCTR | swe.FLG_J2000 | swe.FLG_XYZ | swe.FLG_TRUEPOS | swe.FLG_NONUT


def turn(a, axis):
    c, s = math.cos(a * D), math.sin(a * D)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]]) if axis == 'x' else np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


# B1950 黄道 → J2000 黄道(FK4 → FK5 的标准矩阵,两头各乘黄赤交角)
FK5 = np.array([[0.9999256782, -0.0111820611, -0.0048579477], [0.0111820610, 0.9999374784, -0.0000271765], [0.0048579479, -0.0000271474, 0.9999881997]])
B1950 = turn(-23.4392911, 'x') @ FK5 @ turn(23.4457889, 'x')


def state(t, s):
    """密切要素 → 日心位置与速度(J2000 黄道)。"""
    a = s['q'] / (1 - s['e'])
    e, m = s['e'], math.sqrt(MU / a ** 3) * (t - s['T'])
    m = (m + math.pi) % (2 * math.pi) - math.pi
    x = m + 0.85 * e * math.copysign(1, math.sin(m)) if m else 0.0
    for _ in range(300):
        dx = (x - e * math.sin(x) - m) / (1 - e * math.cos(x))
        x -= dx
        if abs(dx) < 1e-15:
            break
    r = a * (1 - e * math.cos(x))
    p = np.array([a * (math.cos(x) - e), a * math.sqrt(1 - e * e) * math.sin(x), 0])
    v = np.array([-math.sqrt(MU * a) / r * math.sin(x), math.sqrt(MU * a * (1 - e * e)) / r * math.cos(x), 0])
    o = turn(s['node'], 'z') @ turn(s['i'], 'x') @ turn(s['w'], 'z')
    if s['equinox'] == 'B1950':
        o = B1950 @ o
    return np.concatenate([o @ p, o @ v])


def elements(t, y):
    r, v = y[:3], y[3:]
    h, d = np.cross(r, v), math.sqrt(r @ r)
    ev = np.cross(v, h) / MU - r / d
    e, H = math.sqrt(ev @ ev), math.sqrt(h @ h)
    q = H * H / MU / (1 + e)
    node = math.atan2(h[0], -h[1])
    n = np.array([math.cos(node), math.sin(node), 0])
    a = q / (1 - e)
    x = math.atan2((r @ v) / math.sqrt(MU * a), 1 - d / a)
    return [q, e, math.acos(h[2] / H) / D, math.atan2(np.cross(n, ev) @ h / H, n @ ev) / D % 360, node / D % 360, t - (x - e * math.sin(x)) / math.sqrt(MU / a ** 3)]


def pull(a2):
    def f(t, y):
        r, v = y[:3], y[3:]
        d, p = math.sqrt(r @ r), np.array([swe.calc(t, i, HELIO)[0][:3] for i in IDS])
        q = r - p
        a = -MU * r / d ** 3 - (GM / ((q * q).sum(1)) ** 1.5) @ q - (GM / ((p * p).sum(1)) ** 1.5) @ p
        a = a + MU / (LIGHT ** 2 * d ** 3) * ((4 * MU / d - v @ v) * r + 4 * (r @ v) * v)
        if a2:
            g = 0.111262 * (d / 2.808) ** -2.15 * (1 + (d / 2.808) ** 5.093) ** -4.6142
            th = np.cross(np.cross(r, v), r)
            a = a + a2 * g * th / math.sqrt(th @ th)
        return np.concatenate([v, a])
    return f


def run(t0, y0, t1, a2, dense=False):
    return solve_ivp(pull(a2), (t0, t1), y0, method='DOP853', rtol=1e-11, atol=1e-13, dense_output=dense)


def fit(a, t, want):
    """从要素 a 走到 t,近日点时刻要落在 want:解出横向推力;顺带回报不加推力时差几天。"""
    def miss(a2):
        r = run(a['epoch'], state(a['epoch'], a), t, a2)
        return elements(t, r.y[:, -1])[5] - want
    x0, x1 = 0.0, 1e-10
    y0, y1 = miss(x0), miss(x1)
    bare = y0
    for _ in range(4):
        x0, y0, x1 = x1, y1, x1 - y1 * (x1 - x0) / (y1 - y0)
        y1 = miss(x1)
        if abs(y1) < 1e-4:
            break
    return x1, bare


def table(sol, t0, t1):
    """一段积分 → 尽量少的密切要素行。插值误差从地球上看:离太阳 5 天文单位以内不到 5 角秒,更远(暗得看不见)不到 1 角分。"""
    lo, hi = min(t0, t1), max(t0, t1)
    rows = {}

    def row(t):
        if t not in rows:
            e = elements(t, sol(t))
            rows[t] = [round(t, 3), round(e[0], 7), round(e[1], 8), round(e[2], 5), round(e[3], 5), round(e[4], 5), round(e[5], 4)]
        return rows[t]

    def follow(b, a):
        """b 的两个角与过近日点时刻接着 a 往下数(角不跳 360 度,时刻不因过了远日点就换到下一圈)。"""
        turn_days = 2 * math.pi / math.sqrt(MU / (b[1] / (1 - b[2])) ** 3)
        return b[:4] + [round(b[j] + 360 * round((a[j] - b[j]) / 360), 5) for j in (4, 5)] + [round(b[6] + turn_days * round((a[6] - b[6]) / turn_days), 4)]

    def fits(a, b):
        b = follow(b, a)
        for k in (0.15, 0.35, 0.5, 0.65, 0.85):
            t = a[0] + (b[0] - a[0]) * k
            m = [a[j] + (b[j] - a[j]) * k for j in range(1, 7)]
            y, z = sol(t), state(t, dict(zip(('q', 'e', 'i', 'w', 'node', 'T'), m), equinox='J2000'))
            d = math.sqrt(y[:3] @ y[:3])
            if np.linalg.norm(y[:3] - z[:3]) / max(0.25, abs(d - 1)) > (2.4e-5 if d < 5 else 2.9e-4):
                return False
        return True

    def split(a, b, out):
        if b - a > 4000 or not (b - a < 2 or fits(row(a), row(b))):
            m = (a + b) / 2
            split(a, m, out)
            split(m, b, out)
        else:
            out.append(b)
    ts = [lo]
    split(lo, hi, ts)
    out = [row(ts[0])]
    for t in ts[1:]:
        out.append(follow(row(t), out[-1]))
    return out


def load(src):
    out = []
    for name, equinox in ((OLD, 'B1950'), (NEW, 'J2000')):
        text = open(os.path.join(src, 'data', name), encoding='latin-1').read()
        for part in re.split(r'^\[', text, flags=re.M)[1:]:
            f = dict(re.findall(r'^(\w+)\s*=\s*(.*?)\s*$', part, flags=re.M))
            if 'orbit_PericenterDistance' not in f or 'orbit_Epoch' not in f:
                continue
            out.append({'name': f['name'], 'epoch': float(f['orbit_Epoch']), 'q': float(f['orbit_PericenterDistance']), 'e': float(f['orbit_Eccentricity']), 'i': float(f['orbit_Inclination']),
                        'w': float(f['orbit_ArgOfPericenter']), 'node': float(f['orbit_AscendingNode']), 'T': float(f['orbit_TimeAtPericenter']), 'equinox': equinox,
                        'ref': f.get('ref', '') or f'{name}(未注出处)', 'h': float(f.get('absolute_magnitude', 'nan')), 'g': float(f.get('slope_parameter', 'nan')), 'file': name})
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', default=SRC)
    ap.add_argument('--ephe', default=EPHE)
    a = ap.parse_args()
    if not os.path.isfile(os.path.join(a.src, 'data', OLD)):
        sys.exit(f'找不到 {a.src}/data/{OLD}:先装 Stellarium,或用 --src 指到它的 Resources 目录')
    swe.set_ephe_path(a.ephe)
    every, out = load(a.src), []
    for cid, old, new, lo, hi, later, since in COMETS:
        sets = []
        for s in every:
            m = re.fullmatch(old, s['name']) if s['file'] == OLD else None
            if m and s['e'] < 1 and int(m.group(1)) >= since and int(m.group(1)) not in SKIP.get(cid, ()):
                sets.append(s)
            elif new and s['file'] == NEW and re.fullmatch(new, s['name']):
                sets.append(s)
        sets.sort(key=lambda s: s['epoch'])
        segments, joins, last = [], [], 0.0
        for b, c in zip(sets[:-1], sets[1:]):
            a2, bare = fit(c, b['epoch'], b['T'] if b['equinox'] == 'J2000' else elements(b['epoch'], state(b['epoch'], b))[5])
            r = run(c['epoch'], state(c['epoch'], c), b['epoch'], a2, True)
            gap = float(np.linalg.norm(r.y[:3, -1] - state(b['epoch'], b)[:3]))
            joins.append({'from': c['epoch'], 'to': b['epoch'], 'days': round(bare, 4), 'a2': float(f'{a2:.3e}'), 'au': float(f'{gap:.2e}')})
            segments.append(table(r.sol, c['epoch'], b['epoch']))
            last = a2
        c = sets[-1]
        if later:
            last, bare = fit(c, later, later)
            joins.append({'from': c['epoch'], 'to': later, 'days': round(bare, 4), 'a2': float(f'{last:.3e}'), 'au': None})
        r = run(c['epoch'], state(c['epoch'], c), hi, last, True)
        segments.append(table(r.sol, c['epoch'], hi))
        back = sets[0]
        r = run(back['epoch'], state(back['epoch'], back), back['epoch'] - 400, joins[0]['a2'], True)
        segments.insert(0, table(r.sol, back['epoch'], back['epoch'] - 400))
        out.append({'id': cid, 'h': c['h'], 'g': c['g'], 'sets': [{k: s[k] for k in ('name', 'epoch', 'q', 'e', 'i', 'w', 'node', 'T', 'equinox', 'ref')} for s in sets], 'joins': joins, 'segments': segments})
        print(cid, len(sets), '组要素,', sum(len(s) for s in segments), '行;接口处最多差', max([j['au'] for j in joins if j['au'] is not None] or [0]), '天文单位;不加推力近日点最多差', max(abs(j['days']) for j in joins), '天', flush=True)
    note = ('周期彗星的密切轨道要素表,由 scripts/planetarium/build-comets.py 生成。sets = 公布的要素(历元、出处原样抄录);segments 每行 [儒略日(力学时), 近日距, 离心率, 倾角, 近日点幅角, 升交点黄经, 过近日点时刻],'
            'J2000 黄道,长度天文单位、角度度;h、g = 公布的彗星总星等参数,m = h + 5 lg(离地球) + 2.5 g lg(离太阳)')
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump({'note': note, 'source': 'Stellarium 26.2 data/ssystem_1000comets.ini, data/ssystem_minor.ini', 'comets': out}, f, ensure_ascii=False, separators=(',', ':'))
    print(f'{OUT} {os.path.getsize(OUT) / 1024:.0f} KB')


if __name__ == '__main__':
    main()
