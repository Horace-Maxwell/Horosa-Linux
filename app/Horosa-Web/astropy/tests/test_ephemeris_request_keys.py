# -*- coding: utf-8 -*-
"""星历接口认的每个可选键,网关都得放行:漏登记的键会被静默丢掉,页面点名「只要这几张表」就成了空话,每次照样算全套。"""
import os
import re

ROOT = os.path.join(os.path.dirname(__file__), '..')
JAVA = os.path.join(ROOT, '..', 'astrostudysrv', 'astrostudy', 'src', 'main', 'java', 'spacex', 'astrostudy', 'controller', 'AstroExtraController.java')


def _read(path):
    with open(path, encoding='utf-8') as f:
        return f.read()


def test_gateway_passes_every_key_the_ephemeris_reads():
    src = _read(os.path.join(ROOT, 'astrostudy', 'astroextra.py'))
    body = src[src.index('def build_ephemeris('):][4:].split('\ndef ')[0]
    keys = set(re.findall(r"data\.get\('(\w+)'", body))
    assert {'tables', 'includeDaily', 'includeTransits', 'planets'} <= keys
    java = _read(JAVA)
    allowed = set(re.findall(r'"(\w+)"', java[java.index('OPTIONAL_KEYS'):java.index('};', java.index('OPTIONAL_KEYS'))])) | {'date', 'time', 'zone', 'lat', 'lon', 'hsys'}
    assert sorted(keys - allowed) == []
