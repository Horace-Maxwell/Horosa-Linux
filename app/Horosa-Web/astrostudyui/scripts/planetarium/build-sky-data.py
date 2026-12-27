#!/usr/bin/env python3
"""天文馆的天空数据生成器。

读一份本机安装的 Stellarium(GPL-2.0-or-later;数据与图片各自的作者和授权见 THIRD_PARTY_NOTICES.md),
生成天文馆页面直接加载的静态文件,放在 public/planetarium/sky/:

  stars-1.bin … stars-4.bin   恒星(到 10.5 等,四档;J2000 位置 + 自行 + 星等 + 颜色)
  stars.json                  星名 / 拜耳名 / 中文星名 / 变星 / 双星
  dso.json                    深空天体
  photos.json + photos/       深空天体的真实照片(只收授权写明的;每张带作者与授权)
  bodies/                     日月行星与大卫星的表面图
  milkyway.webp               银河全景
  figures.json + figures/     八十八星座的名字、天区划分、古典图画
  features.json               月面与行星表面的地名

用法:python3 scripts/planetarium/build-sky-data.py [--src <Stellarium 的 Resources 目录>] [--only stars,dso,…]
"""
import argparse
import collections
import gzip
import json
import math
import os
import re
import struct
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'public', 'planetarium', 'sky'))
SRC = '/Applications/Stellarium.app/Contents/Resources'

STAR = np.dtype([('gaia', '<i8'), ('x', '<i4', 3), ('dx', '<i4', 3), ('bv', '<i2'), ('v', '<i2'), ('plx', '<u2'),
                 ('plxe', '<u2'), ('rv', '<i2'), ('sp', '<u2'), ('ot', 'u1'), ('hip', 'u1', 3)])
STAR_FILES = ['stars_0_0v0_21.cat', 'stars_1_0v0_16.cat', 'stars_2_0v0_17.cat', 'stars_3_0v0_10.cat']
TIERS = [(-3.0, 6.5), (6.5, 8.0), (8.0, 9.25), (9.25, 10.5)]
BANDS, SECTORS = 12, 24          # 分格:赤纬按 sin 等分 12 带、赤经 24 等分(每格面积相同)
LANGS = ('zh_CN', 'zh_TW', 'ja')


def src(*p):
    return os.path.join(SRC, *p)


def write_json(name, obj):
    os.makedirs(OUT, exist_ok=True)
    p = os.path.join(OUT, name)
    with open(p, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))
    print(f'{name}: {os.path.getsize(p) / 1024:.0f} KB')


# ---------- 译名(.qm) ----------
def read_qm(path):
    b = open(path, 'rb').read()
    i, msgs = 16, b''
    while i < len(b):
        tag, n = b[i], struct.unpack_from('>I', b, i + 1)[0]
        i += 5
        if tag == 0x69:
            msgs = b[i:i + n]
        i += n
    out, i, source, trans, ctx = {}, 0, '', '', ''
    while i < len(msgs):
        t = msgs[i]
        i += 1
        if t == 1:
            if source:
                out[(source, ctx)] = trans
            source = trans = ctx = ''
            continue
        if t == 5:
            i += 4
            continue
        n = struct.unpack_from('>I', msgs, i)[0]
        i += 4
        if n == 0xffffffff:
            continue
        v = msgs[i:i + n]
        i += n
        if t == 3:
            trans = v.decode('utf-16-be')
        elif t == 6:
            source = v.decode('utf-8', 'replace')
        elif t == 8:
            ctx = v.decode('utf-8', 'replace')
    return out


class Names:
    def __init__(self, domain):
        self.t = {}
        for lang in LANGS:
            q = read_qm(src('translations', domain, lang + '.qm'))
            plain = {}
            for (s, c), v in q.items():
                plain.setdefault(s, v)
            self.t[lang] = (q, plain)

    def get(self, english, ctx=None):
        """英文名 → [简, 繁, 日];没有译名的给空串。译文里跟着的原文(「天狼 Sirius」)去掉。"""
        out = []
        for lang in LANGS:
            q, plain = self.t[lang]
            v = q.get((english, ctx)) if ctx else None
            v = (v or plain.get(english) or '').strip()
            if v == english:
                v = ''
            if v:
                v = re.sub(r'\s*[(（]' + re.escape(english) + r'[)）]\s*|\s*' + re.escape(english) + r'\s*', '', v).strip()
                if lang == 'ja':
                    v = re.sub(r'[(（].*?[)）]', '', v).strip()              # 「北極星(ポラリス)」只留前面的正名
                v = re.sub(r'(?<=[\u2e80-\u9fff])\s+(?=[\u2e80-\u9fff])', '', v).strip()
                if sum(v.count(x) for x in '(（') != sum(v.count(x) for x in ')）'):
                    v = v.strip(' ()（）')                                 # 去掉英文名后剩下的半边括号
            out.append(v)
        return out


# ---------- 恒星 ----------
def fab_rows(path):
    for line in open(path, encoding='utf-8'):
        line = line.strip()
        if not line or line.startswith('#') or '|' not in line:
            continue
        k, v = line.split('|', 1)
        try:
            k = int(k)
        except ValueError:
            continue
        m = re.match(r'_\("(.+?)"\)', v)
        yield k, (m.group(1) if m else v.strip())


def load_stars():
    parts = []
    for f in STAR_FILES:
        b = open(src('stars', 'hip_gaia3', f), 'rb').read()
        magic, _typ, _maj, _min, level, _m = struct.unpack('<IIIIIi', b[:24])
        assert magic == 0x835f040a, f
        zones = 20 * 4 ** level + 1
        a = np.frombuffer(b, STAR, offset=28 + 4 * zones)
        assert np.frombuffer(b, '<u4', zones, 28).sum() == len(a), f
        parts.append(a)
    a = np.concatenate(parts)
    x = a['x'].astype(np.float64) / 2e9
    # 自行是直角坐标的微角秒 / 年;位置历元 J2016.0 → 退回 J2000.0
    dx = a['dx'].astype(np.float64) * 1e-6 / 3600 * math.pi / 180
    x0 = x - 16.0 * dx
    r = np.linalg.norm(x0, axis=1)
    x0 = x0 / r[:, None]
    ra = np.arctan2(x0[:, 1], x0[:, 0]) % (2 * math.pi)
    de = np.arcsin(np.clip(x0[:, 2], -1, 1))
    east = np.stack([-np.sin(ra), np.cos(ra), np.zeros_like(ra)], 1)
    north = np.stack([-np.sin(de) * np.cos(ra), -np.sin(de) * np.sin(ra), np.cos(de)], 1)
    mas = 180 / math.pi * 3600 * 1000
    hip = a['hip'][:, 0].astype(np.int64) | (a['hip'][:, 1].astype(np.int64) << 8) | (a['hip'][:, 2].astype(np.int64) << 16)
    return dict(ra=ra, de=de, pmra=(dx * east).sum(1) * mas, pmde=(dx * north).sum(1) * mas,
                v=a['v'] / 1000.0, bv=a['bv'] / 1000.0, plx=a['plx'] * 0.02, rv=a['rv'] / 10.0,
                sp=a['sp'].astype(np.int64), hip=hip >> 5, comp=hip & 31, gaia=a['gaia'])


def build_stars():
    s = load_stars()
    names = Names('stellarium-sky')
    spectra = [l.strip() for l in open(src('stars', 'hip_gaia3', 'stars_hip_sp_0v0_6.cat'), encoding='utf-8')]
    xid = np.frombuffer(open(src('stars', 'hip_gaia3', 'cross-id.cat'), 'rb').read(),
                        np.dtype([('hip', '<i8'), ('c', 'u1'), ('sao', '<u4'), ('hd', '<u4'), ('hr', '<u4')]))
    cross = {}
    for row in xid:
        cross.setdefault(int(row['hip']), (int(row['hd']), int(row['hr']), int(row['sao'])))

    os.makedirs(OUT, exist_ok=True)
    key_of = {}                    # hip → 档内序(只取主星)
    meta = {'epoch': 'J2000.0', 'bands': BANDS, 'sectors': SECTORS, 'tiers': []}
    used_sp = {}
    band = np.minimum(BANDS - 1, ((np.sin(s['de']) + 1) / 2 * BANDS).astype(int))
    sector = np.minimum(SECTORS - 1, (s['ra'] / (2 * math.pi) * SECTORS).astype(int))
    cell = band * SECTORS + sector
    for t, (lo, hi) in enumerate(TIERS):
        idx = np.where((s['v'] > lo) & (s['v'] <= hi))[0]
        if t == 0:
            idx = idx[np.argsort(s['v'][idx], kind='stable')]        # 第一档按亮度排:画多少颗 = 取前几颗
            offsets = None
        else:
            idx = idx[np.lexsort((s['v'][idx], cell[idx]))]          # 其余按天区分格排,放大时只画看得见的格子
            offsets = np.searchsorted(cell[idx], np.arange(BANDS * SECTORS + 1)).tolist()
        n = len(idx)
        big = t < 3
        rec = np.zeros(n, np.dtype([('ra', '<u4'), ('de', '<i4'), ('pr', '<i2'), ('pd', '<i2'), ('v', '<i2'), ('bv', 'i1'), ('f', 'u1')]
                                   + ([('hip', '<u4'), ('plx', '<u2'), ('rv', '<i2'), ('sp', '<u2'), ('hr', '<u2'), ('hd', '<u4')] if big else [])))
        rec['ra'] = np.round(s['ra'][idx] / (2 * math.pi) * 2 ** 32).astype(np.int64) % (2 ** 32)
        rec['de'] = np.round(s['de'][idx] / math.pi * 2 ** 32 * 0.999999999).astype(np.int64).clip(-2 ** 31, 2 ** 31 - 1)
        for k, f in (('pr', 'pmra'), ('pd', 'pmde')):
            rec[k] = np.round(s[f][idx]).clip(-32767, 32767)
        rec['v'] = np.round(s['v'][idx] * 1000)
        rec['bv'] = np.round(s['bv'][idx].clip(-0.6, 2.5) * 50)
        if big:
            rec['hip'] = s['hip'][idx]
            rec['plx'] = np.round(s['plx'][idx] / 0.02).clip(0, 65535)
            rec['rv'] = np.round(s['rv'][idx] * 10).clip(-32767, 32767)
            for j, i in enumerate(idx):
                sp = int(s['sp'][i])
                txt = spectra[sp] if 0 < sp < len(spectra) else ''
                if txt:
                    rec['sp'][j] = used_sp.setdefault(txt, len(used_sp) + 1)
                h = int(s['hip'][i])
                if h:
                    hd, hr, _sao = cross.get(h, (0, 0, 0))
                    rec['hd'][j], rec['hr'][j] = hd, hr
                    if s['comp'][i] <= 1 or h not in key_of:
                        key_of.setdefault(h, (t, j))
        p = os.path.join(OUT, f'stars-{t + 1}.bin')
        rec.tofile(p)
        meta['tiers'].append({'file': f'stars-{t + 1}.bin', 'count': n, 'from': lo, 'to': hi, 'stride': rec.dtype.itemsize, 'cells': offsets})
        print(f'stars-{t + 1}.bin: {n} 颗, {os.path.getsize(p) / 1024:.0f} KB')

    info = collections.defaultdict(dict)
    greek_rank = lambda b: (0 if re.match(r'^[α-ω]', b) else 1, len(b))
    for h, b in fab_rows(src('stars', 'hip_gaia3', 'name.fab')):
        if h in key_of:
            info[h].setdefault('b', []).append(b.replace('_', ' '))
    for h in info:
        info[h]['b'] = sorted(set(info[h]['b']), key=greek_rank)[:3]
    proper = collections.defaultdict(list)
    for h, n in fab_rows(src('skycultures', 'common_star_names.fab')):
        proper[h].append(n)
    modern = json.load(open(src('skycultures', 'modern', 'index.json'), encoding='utf-8'))
    for k, v in modern.get('common_names', {}).items():
        if k.startswith('HIP '):
            for n in v:
                if n.get('english') and n['english'] not in proper[int(k[4:])]:
                    proper[int(k[4:])].append(n['english'])
    for h, ns in proper.items():
        if h in key_of and ns:
            info[h]['n'] = ns[:4]
            tr = names.get(ns[0])
            if tr[2]:
                info[h]['ja'] = tr[2]
            info[h]['_zh'] = tr[0]
    zh = collections.defaultdict(list)
    for h, n in fab_rows(src('skycultures', 'chinese', 'star_names.zh_CN.fab')):
        n = n.rstrip('?')
        if n not in zh[h]:
            zh[h].append(n)
    for h, ns in zh.items():
        if h in key_of:
            info[h]['z'] = sorted(ns, key=lambda n: (n in ('北极星',), '增' in n))[:4]
    for h in list(info):
        x = info[h].pop('_zh', '')
        if x and 'z' not in info[h]:
            info[h]['z'] = [x]
    for line in gzip.open(src('stars', 'hip_gaia3', 'gcvs.cat'), 'rt', encoding='utf-8'):
        if line.startswith('#'):
            continue
        c = line.rstrip('\n').split('\t')
        try:
            h = int(c[0])
        except ValueError:
            continue
        if h in key_of and key_of[h][0] < 2 and len(c) >= 8:
            info[h]['var'] = c[1:11]
    for line in open(src('stars', 'hip_gaia3', 'wds_hip_part.dat'), encoding='utf-8'):
        c = line.split()
        if line.startswith('#') or len(c) < 5:
            continue
        h = int(c[0])
        if h in key_of and key_of[h][0] < 2:
            info[h]['w'] = [int(c[2]), int(c[3]), float(c[4])]
    stars = []
    for h, v in sorted(info.items()):
        stars.append([h, v.get('n') or 0, v.get('z') or 0, v.get('ja') or 0, v.get('b') or 0, v.get('var') or 0, v.get('w') or 0])
    meta['spectra'] = [''] + [k for k, _ in sorted(used_sp.items(), key=lambda kv: kv[1])]
    meta['fields'] = ['hip', 'names', 'zh', 'ja', 'bayer', 'variable', 'double']
    meta['stars'] = stars
    write_json('stars.json', meta)


# ---------- 深空天体 ----------
class Stream:
    def __init__(self, b):
        self.b, self.i = b, 0

    def i32(self):
        v = struct.unpack_from('>i', self.b, self.i)[0]
        self.i += 4
        return v

    def f(self):
        v = struct.unpack_from('>d', self.b, self.i)[0]
        self.i += 8
        return v

    def s(self):
        n = struct.unpack_from('>I', self.b, self.i)[0]
        self.i += 4
        if n == 0xffffffff:
            return ''
        v = self.b[self.i:self.i + n].decode('utf-16-be')
        self.i += n
        return v


def load_dso():
    s = Stream(gzip.open(src('nebulae', 'default', 'catalog.dat')).read())
    s.s(), s.s()
    out = []
    while s.i < len(s.b):
        o = {'id': s.i32(), 'ra': math.degrees(s.f()) % 360, 'de': math.degrees(s.f()), 'b': s.f(), 'v': s.f(), 't': s.i32(), 'mt': s.s(),
             'maj': s.f() * 60, 'min': s.f() * 60, 'pa': s.i32(), 'z': s.f()}
        s.f()
        o['plx'] = s.f()
        s.f()
        o['dist'] = s.f()
        s.f()
        for k in ('NGC', 'IC', 'M', 'C', 'B', 'SH2', 'VDB', 'RCW', 'LDN', 'LBN', 'CR', 'MEL', 'PGC', 'UGC'):
            o[k] = s.i32()
        o['CED'] = s.s()
        for k in ('ARP', 'VV'):
            o[k] = s.i32()
        for k in ('PK', 'PNG', 'SNRG', 'ACO', 'HCG', 'ESO', 'VDBH'):
            o[k] = s.s()
        for k in ('DWB', 'TR', 'ST', 'RU', 'VDBHA'):
            o[k] = s.i32()
        out.append(o)
    return out


DSO_LABELS = [('M', 'M {}'), ('NGC', 'NGC {}'), ('IC', 'IC {}'), ('C', 'C {}'), ('SH2', 'Sh2-{}'), ('B', 'B {}'), ('MEL', 'Mel {}'), ('CR', 'Cr {}'),
              ('VDB', 'vdB {}'), ('RCW', 'RCW {}'), ('LDN', 'LDN {}'), ('LBN', 'LBN {}'), ('UGC', 'UGC {}'), ('PGC', 'PGC {}'), ('CED', 'Ced {}'),
              ('ARP', 'Arp {}'), ('ACO', 'Abell {}'), ('HCG', 'HCG {}'), ('SNRG', 'SNR G{}'), ('PK', 'PK {}'), ('DWB', 'DWB {}'), ('TR', 'Tr {}'), ('ST', 'St {}'), ('RU', 'Ru {}')]


def dso_key(prefix, num):
    return f"{prefix.upper().replace(' ', '')}{str(num).upper().lstrip('0')}"


def build_dso(photo_keys):
    objs = load_dso()
    names = Names('stellarium-sky')
    common = collections.defaultdict(list)
    for line in open(src('nebulae', 'default', 'names.dat'), encoding='utf-8'):
        if line.startswith('#') or not line.strip():
            continue
        m = re.search(r'_\("(.+?)"\)', line)
        if m:
            common[dso_key(line[:5].strip(), line[5:20].strip())].append(m.group(1))
    zh_old = {}
    for line in open(src('skycultures', 'chinese', 'dso_names.zh_CN.fab'), encoding='utf-8'):
        m = re.match(r'(NGC) (\d+)\s*\|_\("(.+?)"\)', line)
        if m:
            zh_old[dso_key(m.group(1), m.group(2))] = m.group(3)
    found = {}
    for line in open(src('nebulae', 'default', 'discovery.dat'), encoding='utf-8'):
        c = line.rstrip('\n').split('\t')
        if not line.startswith('#') and len(c) >= 3:
            p = c[0].split()
            if len(p) == 2:
                found[dso_key(p[0], p[1])] = [c[1].strip(), c[2].strip()]
    out = []
    for o in objs:
        ids = [(k, f.format(o[k])) for k, f in DSO_LABELS if o.get(k)]
        keys = [dso_key(k, o[k]) for k, _ in ids]
        nm = next((common[k] for k in keys if common.get(k)), [])
        mag = o['v'] if o['v'] < 90 else (o['b'] if o['b'] < 90 else None)
        photo = any(k in photo_keys for k in keys)
        main = o['M'] or o['C'] or o['NGC'] or o['IC']
        size = max(o['maj'], o['min'])
        keep = o['M'] or o['C'] or nm or photo or (main and mag is not None and mag <= 11.5) or (main and size >= 12 and o['t'] not in (36,))
        if not keep or not ids or o['t'] == 28 and not (o['M'] or nm):
            continue
        tr = names.get(nm[0]) if nm else ['', '', '']
        disc = next((found[k] for k in keys if k in found), 0)
        old = next((zh_old[k] for k in keys if k in zh_old), 0)
        dist = o['dist'] if o['dist'] and o['dist'] > 0 else (1 / o['plx'] if o['plx'] and o['plx'] > 0 else 0)      # 千秒差距
        out.append([[lab for _, lab in ids[:7]], round(o['ra'], 5), round(o['de'], 5), None if mag is None else round(mag, 2), o['t'],
                    round(o['maj'], 2), round(o['min'], 2), o['pa'], float(f'{dist:.4g}'), nm[:3] or 0,
                    tr if any(tr) else 0, disc, old, o['mt'] or 0])
    out.sort(key=lambda r: (r[3] is None, r[3] if r[3] is not None else 99))
    write_json('dso.json', {'fields': ['ids', 'ra', 'dec', 'mag', 'type', 'maj', 'min', 'pa', 'distKpc', 'names', 'tr', 'found', 'zhOld', 'morph'], 'objects': out})
    print('深空天体', len(out), '有名字', sum(1 for r in out if r[9]))


# ---------- 照片 ----------
def norm(s):
    s = s.lower().replace('messier', 'm').replace('ngc', 'n').replace('barnard', 'b').replace('ugc', 'u').replace('pgc', 'p')
    return re.sub(r'[^a-z0-9]', '', s)


SPECIAL = {'lmc': 'lmc', 'rho': 'rhooph', 'smc-ha': 'smchalpha', 'barnard_loop': 'bloop', 'velasnr': 'velasupernovaremnant', 'necklace': 'necklacenebula',
           'calabash': 'calabashnebula', 'frosty_leo': 'frostyleonebula', 'wilds': 'wildstriplet'}
STOP = {'post', 'processing', 'sun', 'shuwei', 'the', 'and', 'image', 'images', 'nasa', 'observatory', 'credit'}


def tokens(s):
    return {t for t in re.findall(r'[a-z0-9]{3,}', s.lower()) if t not in STOP}


def photo_licence(tile, table):
    """一张照片 → (作者, 授权);授权没写明的返回 None(不收)。"""
    fn = tile['imageUrl'].lower().replace('.png', '')
    ic = tile.get('imageCredits') or {}
    credit = str(ic.get('short') or ic.get('Short') or '')
    url = str(ic.get('infoUrl') or ic.get('url') or '').split(',')[0].strip()
    if 'vasey' in fn or 'madpc' in url or 'Dumont' in credit or 'sky-map.org' in url:
        return None
    if 'Grasslands' in credit:
        return ('Tim Hunter & James McGaha, Grasslands Observatory', 'free use with credit', url)
    if 'Sloan' in credit or credit == 'SDSS':
        return ('Sloan Digital Sky Survey', 'CC BY 4.0', 'https://www.sdss.org/')
    base = next((v for k, v in SPECIAL.items() if fn.startswith(k)), None)
    if base is None:
        m = re.match(r'(messier|m|ngc|n|ic|u|p|sh2-|rcw|ldn|lbn|vdb|b(?:arnard)?|dwb|abell|ced|c)(\d+)', fn)
        base = norm(m.group(1) + m.group(2)) if m else norm(re.sub(r'[-_]\d+$', '', fn))
    rows = table.get(base) or []
    stated = [r for r in rows if 'not stated' not in r[1]]
    if not stated:
        return None
    best = max(stated, key=lambda r: len(tokens(r[0]) & tokens(credit + ' ' + url)))
    if len(tokens(best[0]) & tokens(credit + ' ' + url)) == 0 and credit and credit != 'None':
        return None
    return (best[0], best[1].split(' (')[0], url)


def build_photos(max_px=512, quality=74):
    table = collections.defaultdict(list)
    for line in open(os.path.join(HERE, 'photo-licences.txt'), encoding='utf-8'):
        p = [x.strip() for x in line.rstrip('\n').split(' | ')]
        for o in re.split(r',| and ', p[1]):
            o = re.sub(r'\((?!H-alpha).*?\)', '', o).strip()
            if o:
                table[norm(o)].append((p[2], ' | '.join(p[3:])))
    tiles = json.loads(open(src('nebulae', 'default', 'textures.json'), encoding='utf-8').read(), strict=False)['subTiles']
    os.makedirs(os.path.join(OUT, 'photos'), exist_ok=True)
    credits, out, keys, skipped, size = [], [], set(), [], 0
    for t in tiles:
        lic = photo_licence(t, table)
        if not lic:
            skipped.append(t['imageUrl'])
            continue
        fn = t['imageUrl']
        name = re.sub(r'[^a-z0-9_-]', '', fn.lower().replace('.png', '')) + '.webp'
        im = Image.open(src('nebulae', 'default', fn))
        if im.mode in ('RGBA', 'LA', 'P'):
            im = im.convert('RGBA')
            bg = Image.new('RGBA', im.size, (0, 0, 0, 255))
            im = Image.alpha_composite(bg, im)
        im = im.convert('RGB')
        k = min(1, max_px / max(im.size))
        if k < 1:
            im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
        p = os.path.join(OUT, 'photos', name)
        im.save(p, 'WEBP', quality=quality, method=6)
        size += os.path.getsize(p)
        if lic not in credits:
            credits.append(lic)
        m = re.match(r'(m|ngc|n|ic|u|p|sh2-|b(?:arnard)?|rcw|ldn|lbn|vdb)(\d+)', fn.lower())
        if m:
            pre = {'n': 'NGC', 'ngc': 'NGC', 'u': 'UGC', 'p': 'PGC', 'sh2-': 'SH2', 'b': 'B', 'barnard': 'B'}.get(m.group(1), m.group(1).upper())
            keys.add(dso_key(pre, m.group(2)))
        out.append([name, [round(c, 5) for corner in t['worldCoords'][0] for c in corner], [c for uv in t['textureCoords'][0] for c in uv],
                    t.get('maxBrightness', 0), credits.index(lic)])
    write_json('photos.json', {'fields': ['file', 'corners', 'uv', 'brightness', 'credit'], 'credits': credits, 'photos': out})
    print(f'照片 {len(out)} 张, {size / 1e6:.1f} MB;授权未写明而不收 {len(skipped)} 张')
    return keys


# ---------- 日月行星、银河 ----------
# 行星与卫星的原图只有 512×256:放大看时压缩的毛刺比缺的细节更显眼,所以几乎不丢画质地存
BODIES = [('sun', 'sun.webp', 1024, 80), ('moon', 'moon_4k.jpg', 1024, 84), ('mercury', 'mercury.png', 1024, 94),
          ('venus', 'venus.png', 1024, 94), ('mars', 'mars.png', 1024, 94), ('jupiter', 'jupiter.png', 1024, 94), ('saturn', 'saturn.png', 1024, 94),
          ('uranus', 'uranus.png', 512, 94), ('neptune', 'neptune.png', 1024, 94), ('pluto', 'pluto.png', 1024, 94), ('io', 'io.png', 512, 94), ('europa', 'europa.png', 512, 94),
          ('ganymede', 'ganymede.png', 512, 94), ('callisto', 'callisto.png', 512, 94), ('titan', 'titan.png', 512, 94)]


# 高清表面图:(名字, 原图, 宽, 质量),切成 1024 见方的小块,圆面放大时页面才取
FINE = [('sun', 'sun.webp', 4096, 78), ('moon', 'moon_4k.jpg', 4096, 82), ('moon-normal', 'moon_normals.png', 2048, 88)]


def build_fine():
    os.makedirs(os.path.join(OUT, 'bodies', 'fine'), exist_ok=True)
    Image.MAX_IMAGE_PIXELS = None
    for name, fn, width, q in FINE:
        im = Image.open(src('textures', fn)).convert('RGB')
        if im.size != (width, width // 2):
            im = im.resize((width, width // 2), Image.LANCZOS)
        size = 0
        for y in range(width // 2048):
            for x in range(width // 1024):
                p = os.path.join(OUT, 'bodies', 'fine', f'{name}-{x}-{y}.webp')
                im.crop((x * 1024, y * 1024, x * 1024 + 1024, y * 1024 + 1024)).save(p, 'WEBP', quality=q, method=6)
                size += os.path.getsize(p)
        print('fine', name, im.size, f'{size / 1024:.0f} KB')


def build_bodies():
    os.makedirs(os.path.join(OUT, 'bodies'), exist_ok=True)
    Image.MAX_IMAGE_PIXELS = None
    for name, fn, width, q in BODIES:
        im = Image.open(src('textures', fn)).convert('RGB')
        w = min(width, im.width)
        if im.width != w or im.height != w // 2:
            im = im.resize((w, w // 2), Image.LANCZOS)
        p = os.path.join(OUT, 'bodies', name + '.webp')
        im.save(p, 'WEBP', quality=q, method=6)
        print(name, im.size, f'{os.path.getsize(p) / 1024:.0f} KB')
    ring = Image.open(src('textures', 'saturn_rings_radial.png')).convert('RGBA')
    ring.save(os.path.join(OUT, 'bodies', 'saturn-ring.png'))
    print('saturn-ring', ring.size)
    im = Image.open(src('textures', 'milkyway.png')).convert('RGB')
    print('milkyway', im.size)
    im.save(os.path.join(OUT, 'milkyway.webp'), 'WEBP', quality=82, method=6)


# ---------- 星座:名字、天区划分、古典图画 ----------
def build_figures():
    names = Names('stellarium-skycultures')
    modern = json.load(open(src('skycultures', 'modern', 'index.json'), encoding='utf-8'))
    def sexa(v):
        sign = -1 if v.startswith('-') else 1
        p = [float(x) for x in v.lstrip('+-').split(':')]
        return round(sign * sum(x / 60 ** i for i, x in enumerate(p)), 5)
    # 天区划分(B1875 赤道坐标):赤经起 / 止(时)、赤纬下限(度)、星座;按赤纬从北到南,第一条命中的就是
    spans = []
    for line in open(src('data', 'constellations_spans.dat'), encoding='utf-8'):
        c = line.split()
        if len(c) == 4 and not line.startswith('#'):
            spans.append([sexa(c[0]), sexa(c[1]), sexa(c[2]), c[3]])
    s = load_stars()
    pos = {int(h): (math.degrees(r), math.degrees(d)) for h, r, d in zip(s['hip'], s['ra'], s['de']) if h}
    os.makedirs(os.path.join(OUT, 'figures'), exist_ok=True)
    out, size = [], 0
    for c in modern['constellations']:
        abbr = c['id'].split()[-1]
        cn = c.get('common_name', {})
        tr = names.get(cn['native'], 'IAU constellation name')
        # 译名表里缺的三座
        tr = {'Ara': ['天坛座', '天壇座', 'さいだん'], 'Car': ['船底座', '船底座', 'りゅうこつ'], 'Nor': ['矩尺座', '矩尺座', 'じょうぎ']}.get(abbr, tr)
        tr = [x.replace('魔羯', '摩羯') for x in tr]                    # 通行写法
        row = {'k': abbr, 'la': cn['native'], 'en': cn.get('english', ''), 'tr': tr}
        img = c.get('image')
        if img and os.path.exists(src('skycultures', 'modern', img['file'])):
            im = Image.open(src('skycultures', 'modern', img['file']))
            w, h = im.size
            g = im.convert('RGBA')
            bg = Image.new('RGBA', g.size, (0, 0, 0, 255))
            g = Image.alpha_composite(bg, g).convert('L')
            name = os.path.basename(img['file']).rsplit('.', 1)[0] + '.webp'
            p = os.path.join(OUT, 'figures', name)
            g.save(p, 'WEBP', quality=62, method=6)
            size += os.path.getsize(p)
            row['img'] = name
            iw, ih = img.get('size', [w, h])
            row['at'] = [[a['pos'][0] / iw, a['pos'][1] / ih, round(pos[a['hip']][0], 4), round(pos[a['hip']][1], 4)] for a in img['anchors'] if a['hip'] in pos]
        out.append(row)
    write_json('figures.json', {'constellations': out, 'spans': spans})
    print('星座', len(out), '图画', sum(1 for r in out if r.get('img')), f'{size / 1e6:.1f} MB')


# ---------- 月面与行星地名 ----------
def build_features():
    names = Names('stellarium-planetary-features')
    keep = {'Moon': 40, 'Mars': 350, 'Mercury': 300, 'Venus': 1200}
    kinds = {'AA': 'crater', 'ME': 'mare', 'MO': 'mons', 'PA': 'patera', 'VA': 'vallis', 'PL': 'planum', 'PN': 'planitia', 'OC': 'oceanus', 'SI': 'sinus', 'LC': 'lacus', 'PA2': 'palus',
             'MN': 'mons', 'TA': 'terra', 'CM': 'chasma', 'PM': 'promontorium', 'RI': 'rima', 'RU': 'rupes', 'TT': 'terra'}
    out = collections.defaultdict(list)
    seen = collections.Counter()
    for line in gzip.open(src('data', 'nomenclature.dat'), 'rt', encoding='utf-8'):
        if line.startswith('#'):
            continue
        c = line.rstrip('\n').split('\t')
        if len(c) < 7 or c[0] not in keep:
            continue
        m = re.match(r'_\("(.+?)"(?:,\s*"(.+?)")?\)', c[2])
        if not m:
            continue
        code, lat, lon, km = c[3], float(c[4]), float(c[5]), float(c[6])
        seen[code] += 1
        if km < keep[c[0]] or code in ('AL', 'SF', 'LF', 'RI', 'DO', 'CA', 'FO', 'LI', 'LN'):
            if not (c[0] == 'Moon' and code == 'LF' and km == 0):
                continue
        tr = names.get(m.group(1), m.group(2))
        out[c[0].lower()].append([m.group(1), tr if any(tr) else 0, kinds.get(code, 'other'), round(lat, 2), round(lon, 2), round(km)])
    for k in out:
        out[k].sort(key=lambda r: -r[5])
    write_json('features.json', dict(out))
    print({k: len(v) for k, v in out.items()}, seen.most_common(12))


def main():
    global SRC
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', default=SRC)
    ap.add_argument('--only', default='')
    a = ap.parse_args()
    SRC = a.src
    if not os.path.isdir(SRC):
        sys.exit(f'找不到 {SRC}:先装 Stellarium,或用 --src 指到它的 Resources 目录')
    want = set(filter(None, a.only.split(','))) or {'stars', 'photos', 'dso', 'bodies', 'figures', 'features'}
    if 'stars' in want:
        build_stars()
    if want & {'photos', 'dso'}:
        keys = build_photos()
        build_dso(keys)
    if 'bodies' in want:
        build_bodies()
        build_fine()
    if 'figures' in want:
        build_figures()
    if 'features' in want:
        build_features()


if __name__ == '__main__':
    main()
