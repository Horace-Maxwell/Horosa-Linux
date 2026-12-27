#!/usr/bin/env python3
"""天文馆网页端计算的标准答案:用星历库直接算站心位置、地平坐标、恒星位置,供 jest 对照。
用法(在 Horosa-Web/astropy 下):PYTHONPATH=.:../flatlib-ctrad2 python3 ../astrostudyui/scripts/planetarium/make-golden.py"""
import json
import os

import swisseph as swe

from astrostudy import sky_ephemeris as E

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'components', 'planetarium', 'sky', '__tests__', 'fixtures', 'skyGolden.json')
CASES = [(2461396.9371, 39.9042, 116.4074, 44.0), (2451545.0, -33.8688, 151.2093, 58.0), (2415020.713, 64.1466, -21.9426, 30.0), (1721425.31, 31.7683, 35.2137, 754.0)]
STARS = ['Sirius', 'Polaris', "Barnard's star", 'Vega', 'Acrux']


def main():
    E._fswe.ensureEphePath()
    out = []
    for jd, lat, lon, h in CASES:
        block = E.ephem_block(jd - 0.4, jd + 0.35, 0.25)
        swe.set_topo(lon, lat, h)
        bodies = {}
        for name, ipl in E.BODIES[:10]:
            p = swe.calc_ut(jd, ipl, swe.FLG_SWIEPH | swe.FLG_EQUATORIAL | swe.FLG_TOPOCTR)[0]
            az, true, app = swe.azalt(jd, swe.EQU2HOR, [lon, lat, h], 1010.0, 15.0, (p[0], p[1], p[2]))
            ph = swe.pheno_ut(jd, ipl, swe.FLG_SWIEPH | swe.FLG_TOPOCTR)
            bodies[name] = {'ra': p[0], 'dec': p[1], 'dist': p[2], 'az': (az + 180) % 360, 'alt': true, 'seen': app, 'phase': ph[1], 'diameter': ph[3], 'mag': ph[4]}
        stars = {}
        for s in STARS:
            p, _name = swe.fixstar2_ut(s, jd, swe.FLG_SWIEPH | swe.FLG_EQUATORIAL)[:2]
            j = swe.fixstar2_ut(s, 2451545.0, swe.FLG_SWIEPH | swe.FLG_EQUATORIAL | swe.FLG_J2000 | swe.FLG_NONUT | swe.FLG_NOABERR | swe.FLG_NOGDEFL | swe.FLG_TRUEPOS)[0]
            stars[s] = {'ra': p[0], 'dec': p[1], 'j': [j[0], j[1]]}
        out.append({'jd': jd, 'lat': lat, 'lon': lon, 'h': h, 'block': block, 'bodies': bodies, 'stars': stars, 'eclLon': {n: swe.calc_ut(jd, i, swe.FLG_SWIEPH)[0][0] for n, i in E.BODIES[:10]}})
    # 食:2035-09-02 北京日全食食甚、2025-09-07 月全食食甚
    ecl = {'solar': {'jd': 2464572.5233, 'lat': 39.9042, 'lon': 116.4074, 'block': E.ephem_block(2464572.3, 2464572.7, 0.25)},
           'lunar': {'jd': 2460926.2578, 'lat': 39.9042, 'lon': 116.4074, 'block': E.ephem_block(2460926.0, 2460926.5, 0.25)}}
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump({'cases': out, 'eclipses': ecl}, f, separators=(',', ':'))
    print(os.path.getsize(OUT) // 1024, 'KB')


main()
