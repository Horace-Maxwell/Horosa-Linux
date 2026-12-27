# -*- coding: utf-8 -*-
"""合盘里「星不是这张盘自己的」两种情形:

  影响盘:对方的星放进自己的宫位 → 黄经之外的速度、黄纬、赤经赤纬、高度也都换成对方的;
  组合盘:中点不是某一时刻的天体 → 没有速度,也没有黄纬、赤经赤纬与高度,不留任何一方的数。
"""

BODY_FACTS = ('lat', 'lonspeed', 'latspeed', 'ra', 'raspeed', 'decl', 'declspeed', 'altitudeTrue', 'altitudeAppa', 'azimuth')
# 要有真实时刻、真实速度才说得出的几项(出界、偕日、远近、留驻、月亮空亡)
MOMENT_FACTS = ('meanSpeed', 'movedir', 'outOfBounds', 'oobDelta', 'oobMode', 'apogeeDir', 'numberTrend', 'stationState', 'phasisEvent', 'isVOC', 'vocModes')


def carry_body(dst, src):
    """dst 改放 src 这颗星:黄经与随星走的各项一起换。"""
    dst.relocate(src.lon)
    for key in BODY_FACTS:
        if hasattr(src, key):
            setattr(dst, key, getattr(src, key))
        elif hasattr(dst, key):
            delattr(dst, key)


def still_point(obj):
    """中点:不动、在黄道上(昼夜与地平上下只按黄经判)。"""
    for key in ('lat', 'lonspeed', 'latspeed'):
        setattr(obj, key, 0.0)


def drop_body_facts(obj):
    for key in BODY_FACTS + MOMENT_FACTS:
        if key in getattr(obj, '__dict__', {}):
            delattr(obj, key)
