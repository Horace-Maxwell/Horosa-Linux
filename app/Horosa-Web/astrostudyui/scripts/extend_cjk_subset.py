#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""给矢量 PDF 内嵌的中文子集字体补字:public/fonts/HorosaCJK-subset.ttf 与 HorosaCJK-Bold-subset.ttf。

为什么要它:内嵌子集收的是通行字。古籍原文、兆辞、梵语音译、历代人名地名里的罕见字它没有,
也没有通行写法可换(src/data/pdfGlyphFallback.json 接不住)时,PDF 里印成方框,而 Word / TXT 用系统字体显示正常。
本脚本把「全库语料里出现、字体与对照表都接不住」的字从 Noto Sans CJK SC 源字体里取出来,追加进两份子集。

做法(与 build_cjk_bold_subset.py 的三条铁律一致):
  ① 产物仍是 TrueType(glyf):源字体是 CFF 轮廓,取出来的字形做 cubic → quadratic 转换后再并入;
  ② 只追加,不重排:原有字形、字形次序、度量一个字节不动(已出过的 PDF 版式不变),新字接在末尾;
  ③ 两份子集码位集合必须完全相同:末尾硬校验,不等就失败,不产出半成品。
只补基本平面的字(子集的 cmap 是 16 位那一种);扩展区的罕见字仍走 src/utils/rareChars.js 的拆字回退。

用法:
    python3 scripts/extend_cjk_subset.py --regular <NotoSansCJKsc-Regular.otf> --bold <NotoSansCJKsc-Bold.otf>
    python3 scripts/extend_cjk_subset.py --list            只列出要补的字(不要源字体,不改文件)
    python3 scripts/extend_cjk_subset.py --japanese <NotoSansJP-Regular.ttf> <NotoSansJP 可变字体或 Bold.ttf>
        补日本用字(JIS X 0208 两级汉字 + 常用汉字 + 日文对照表里出现的字;日本字形取 Noto Sans JP,同为 OFL-1.1、度量相同):
        导出的 PDF 可以是日文,「働・込・扱・枠」这类日本才用的字缺了,日文 PDF 里就是方框
不给源字体时从 Noto 官方仓库下载到临时目录(OFL-1.1,允许再分发与嵌入;见 THIRD_PARTY_NOTICES.md)。
补完后重跑 `npm run build:pdf-glyph-fallback`(对照表按字体重算),再跑 aiExportPdfVector 一组测试。
"""

import argparse
import json
import os
import re
import sys
import tempfile
import unicodedata
import urllib.request

from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import Glyph

HERE = os.path.dirname(os.path.abspath(__file__))
UI_ROOT = os.path.dirname(HERE)
WEB_ROOT = os.path.dirname(UI_ROOT)
REGULAR = os.path.join(UI_ROOT, "public", "fonts", "HorosaCJK-subset.ttf")
BOLD = os.path.join(UI_ROOT, "public", "fonts", "HorosaCJK-Bold-subset.ttf")
FALLBACK = os.path.join(UI_ROOT, "src", "data", "pdfGlyphFallback.json")
SRC_URL = ("https://raw.githubusercontent.com/notofonts/noto-cjk/main/"
           "Sans/OTF/SimplifiedChinese/NotoSansCJKsc-%s.otf")

# 语料:前端源码与无头入口、Python 计算引擎、内置引擎的源码与数据、Java 后端源码与资源(都可能把字送进导出正文)
CORPUS_ROOTS = [
    os.path.join(UI_ROOT, "src"),
    os.path.join(UI_ROOT, "headless"),
    os.path.join(WEB_ROOT, "astropy"),
    os.path.join(WEB_ROOT, "vendor"),
    os.path.join(WEB_ROOT, "flatlib-ctrad2"),
    os.path.join(WEB_ROOT, "astrostudysrv"),
]
TEXT_EXT = (".js", ".jsx", ".json", ".py", ".txt", ".csv", ".tsv", ".md", ".java", ".properties", ".xml", ".yml", ".yaml", ".html")
SKIP_DIR = {"node_modules", "__tests__", "__pycache__", "dist", "dist-file", ".umi", ".umi-production", "target",
            "tests", "test", ".git", "swefiles", "fonts", "build", ".horosa-cache"}
MAX_FILE_BYTES = 60 * 1024 * 1024
# 与语料守卫 pdfFontCorpusCoverage.test.js 同口径:英文 / 日文对照表与繁 → 简逐字表只管界面显示、不进导出,
# 只作正则区间端点出现的码位不是正文用字 —— 两类都不补
# 拼音对照表(字 → 读音)只供按拼音搜,同样不印
EN_TABLES = re.compile(r"(?:scriptConvert[\\/](?:(?:en|ja)[\\/][^\\/]+\.json|enT2s\.js)|data[\\/]pinyinChars\.json)$")
RANGE_SENTINELS = {0x4DBF, 0x9FFF}
# 姓名学的康熙笔画表按用户输入的字查,印出来的是用户自己的姓名;拆字说明会写出部首字,所以这个文件只取部首字那一行
STROKE_TABLE = re.compile(r"components[\\/]xingming[\\/]data[\\/]kangxiStrokes\.js$")
RADICAL_LINE = re.compile(r"^export const RADICAL_CHARS = .*$", re.M)
JA_TABLES = os.path.join(UI_ROOT, "src", "utils", "scriptConvert", "ja")
# 2010 年新增的常用汉字(塡・剝・頰 几个不在 JIS X 0208,单列)
JOYO_2010 = ("挨曖宛嵐畏萎椅彙茨咽淫唄鬱怨媛艶旺岡臆俺苛牙瓦楷潰諧崖蓋骸柿顎葛釜鎌韓玩伎亀毀畿臼嗅巾僅錦惧串窟熊詣憬稽隙桁拳鍵舷股虎錮"
             "勾梗喉乞傲駒頃痕沙挫采塞埼柵刹拶斬恣摯餌鹿叱嫉腫呪袖羞蹴憧拭尻芯腎須裾凄醒脊戚煎羨腺詮箋膳狙遡曽爽痩踪捉遜汰唾堆戴誰旦綻緻酎貼嘲捗椎爪鶴諦"
             "溺塡妬賭藤瞳栃頓貪丼那奈梨謎鍋匂虹捻罵剝箸氾汎阪斑眉膝肘阜訃蔽餅璧蔑哺蜂貌頰睦勃昧枕蜜冥麺冶弥闇喩湧妖瘍沃拉辣藍璃慄侶瞭瑠呂賂弄籠麓脇")
MAX_ERR = 1.0          # cu2qu 允许误差(与 Bold 子集同)


def is_bmp_han(cp):
    # 统一汉字与扩展 A(不含 4DC0–4DFF 的六十四卦符号,那一段不是汉字)
    return 0x3400 <= cp <= 0x4DBF or 0x4E00 <= cp <= 0x9FFF


def codepoints_of(path):
    f = TTFont(path, lazy=True)
    cps = set(f.getBestCmap().keys())
    f.close()
    return cps


def scan_missing(have, fallback):
    """语料里出现、字体没有、对照表没有、兼容分解后也没有的基本平面汉字 → {字: [出现的文件(至多 3 个)]}"""
    found = {}
    for root in CORPUS_ROOTS:
        if not os.path.isdir(root):
            continue
        for dp, dns, fns in os.walk(root):
            dns[:] = sorted(d for d in dns if d not in SKIP_DIR)
            for fn in sorted(fns):
                if not fn.lower().endswith(TEXT_EXT):
                    continue
                p = os.path.join(dp, fn)
                if EN_TABLES.search(p):
                    continue
                try:
                    if os.path.getsize(p) > MAX_FILE_BYTES:
                        continue
                    text = open(p, encoding="utf-8", errors="ignore").read()
                except OSError:
                    continue
                if STROKE_TABLE.search(p):
                    m = RADICAL_LINE.search(text)
                    text = m.group(0) if m else ""
                for ch in set(text):
                    cp = ord(ch)
                    if not is_bmp_han(cp) or cp in RANGE_SENTINELS or cp in have or ch in fallback:
                        continue
                    nk = unicodedata.normalize("NFKC", ch)
                    if nk != ch and all(ord(c) in have for c in nk):
                        continue
                    files = found.setdefault(ch, [])
                    if len(files) < 3:
                        files.append(os.path.relpath(p, WEB_ROOT))
    return found


def japanese_codepoints():
    """日本用字:JIS X 0208 两级汉字 + 2010 年新增常用汉字 + 日文对照表里出现的、日本写得出的基本平面汉字"""
    want = {ord(c) for c in JOYO_2010}
    for row in range(16, 85):          # 第 16 ~ 47 区 = 第一水准,48 ~ 84 区 = 第二水准(辻褄、躊躇、贅沢 这类常用词的字在第二水准)
        for cell in range(1, 95):
            try:
                want.add(ord(bytes([0xA0 + row, 0xA0 + cell]).decode("euc_jp")))
            except UnicodeDecodeError:
                continue
    for fn in sorted(os.listdir(JA_TABLES)):
        if fn.endswith(".json") and fn != "kanji.json":
            for ch in set(open(os.path.join(JA_TABLES, fn), encoding="utf-8").read()):
                try:
                    ch.encode("cp932")
                except UnicodeEncodeError:
                    continue
                if is_bmp_han(ord(ch)):
                    want.add(ord(ch))
    return want


def weight_instance(path, wght, tmp):
    """可变字体取一档字重,存成静态字体;本来就是静态的原样返回"""
    font = TTFont(path)
    if "fvar" not in font:
        font.close()
        return path
    from fontTools.varLib import instancer
    dst = os.path.join(tmp, "wght-%d.ttf" % wght)
    instancer.instantiateVariableFont(font, {"wght": wght}).save(dst)
    return dst


def quadratic_glyphs(src_path, cps):
    """从源字体取这些码位的字形,转成 glyf 轮廓。返回 {码位: (字形的 glyf 二进制, 进宽, 左边距, yMax)}"""
    from fontTools import subset
    from fontTools.pens.cu2quPen import Cu2QuPen
    from fontTools.pens.ttGlyphPen import TTGlyphPen
    font = TTFont(src_path, lazy=False)
    opts = subset.Options()
    opts.glyph_names = True
    opts.layout_features = []
    opts.notdef_outline = True
    opts.drop_tables += ["BASE", "JSTF", "DSIG", "EBDT", "EBLC", "GDEF", "GPOS", "GSUB", "vhea", "vmtx", "VORG"]
    sub = subset.Subsetter(options=opts)
    sub.populate(unicodes=cps)
    sub.subset(font)
    cmap = font.getBestCmap()
    glyph_set = font.getGlyphSet()
    from_cff = "CFF " in font          # CFF 与 glyf 的轮廓方向相反;源字体已是 glyf 的不倒
    hmtx = font["hmtx"]
    out = {}
    for cp in sorted(cps):
        name = cmap.get(cp)
        if not name:
            continue
        pen = TTGlyphPen(glyph_set)
        glyph_set[name].draw(Cu2QuPen(pen, MAX_ERR, reverse_direction=from_cff))
        g = pen.glyph()
        g.recalcBounds(None)
        data = g.compile(None)
        out[cp] = (data, hmtx[name][0], getattr(g, "xMin", 0), getattr(g, "yMax", 0))
    font.close()
    return out


def append_glyphs(target, glyphs):
    """把字形追加进一份子集(原有字形与次序不动)。"""
    font = TTFont(target, lazy=False)
    order = list(font.getGlyphOrder())
    existing = set(order)
    glyf = font["glyf"]
    hmtx = font["hmtx"]
    vmtx = font["vmtx"] if "vmtx" in font else None
    ascent = font["hhea"].ascent
    added = []
    for cp in sorted(glyphs):
        data, adv, lsb, ymax = glyphs[cp]
        name = "uni%04X" % cp
        while name in existing:
            name += ".x"
        g = Glyph(data)
        glyf.glyphs[name] = g
        hmtx.metrics[name] = (adv, lsb)
        if vmtx is not None:
            vmtx.metrics[name] = (font["head"].unitsPerEm, max(0, ascent - ymax))
        order.append(name)
        existing.add(name)
        added.append((cp, name))
    font.setGlyphOrder(order)
    glyf.glyphOrder = order
    for table in font["cmap"].tables:
        if table.format in (4, 12) and table.isUnicode():
            for cp, name in added:
                table.cmap[cp] = name
    post = font["post"]
    if getattr(post, "formatType", 3.0) == 2.0:
        post.extraNames = []
        post.mapping = {}
        post.glyphOrder = order
    font.save(target)
    font.close()
    return len(added)


def source_font(given, weight, tmp):
    if given:
        return given
    dst = os.path.join(tmp, "NotoSansCJKsc-%s.otf" % weight)
    print("下载 %s 源字体 …" % weight)
    urllib.request.urlretrieve(SRC_URL % weight, dst)
    return dst


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--regular", default="", help="NotoSansCJKsc-Regular.otf 的路径(Noto Sans SC 可变字体也行)")
    ap.add_argument("--bold", default="", help="NotoSansCJKsc-Bold.otf 的路径(Noto Sans SC 可变字体也行)")
    ap.add_argument("--list", action="store_true", help="只列出要补的字,不改文件")
    ap.add_argument("--japanese", nargs=2, metavar=("REGULAR", "BOLD"), default=None, help="补日本用字:Noto Sans JP 的常规体与粗体(可变字体也行)")
    args = ap.parse_args()

    have = codepoints_of(REGULAR)
    if have != codepoints_of(BOLD):
        sys.exit("❌ 两份子集的码位集合已经不一致,先用 build_cjk_bold_subset.py 重出 Bold")
    fallback = json.load(open(FALLBACK, encoding="utf-8"))
    missing = scan_missing(have, fallback)
    if args.japanese:
        missing = {chr(cp): ["(日本用字)"] for cp in japanese_codepoints() - have}
    print("字体码位 %d;要补的基本平面汉字 %d 个" % (len(have), len(missing)))
    if args.list or not missing:
        for ch in sorted(missing):
            print("  U+%04X %s  %s" % (ord(ch), ch, missing[ch][0]))
        if not missing:
            print("✅ 没有要补的字")
        return

    with tempfile.TemporaryDirectory(prefix="horosa-cjk-src-") as tmp:
        if args.japanese:
            src_r, src_b = weight_instance(args.japanese[0], 400, tmp), weight_instance(args.japanese[1], 700, tmp)
        else:
            src_r = weight_instance(source_font(args.regular, "Regular", tmp), 400, tmp)
            src_b = weight_instance(source_font(args.bold, "Bold", tmp), 700, tmp)
        want = {ord(ch) for ch in missing}
        gr = quadratic_glyphs(src_r, want)
        gb = quadratic_glyphs(src_b, want)
    both = set(gr) & set(gb)
    absent = sorted(want - both)
    if absent:
        print("源字体里也没有(仍会印方框)%d 个:%s" % (len(absent), "".join(chr(c) for c in absent)))
    if not both:
        print("没有可补的字")
        return
    before = {p: os.path.getsize(p) for p in (REGULAR, BOLD)}
    n1 = append_glyphs(REGULAR, {cp: gr[cp] for cp in both})
    n2 = append_glyphs(BOLD, {cp: gb[cp] for cp in both})

    # 硬校验:纯 glyf、两份码位相同、要补的都补上了、原有码位一个不少
    for p in (REGULAR, BOLD):
        chk = TTFont(p, lazy=True)
        ok = "glyf" in chk and "CFF " not in chk
        chk.close()
        if not ok:
            sys.exit("❌ %s 不是纯 TrueType(glyf)" % p)
    cr, cb = codepoints_of(REGULAR), codepoints_of(BOLD)
    if cr != cb:
        sys.exit("❌ 两份子集码位不一致(粗体段会出空白)")
    if not have <= cr or not both <= cr:
        sys.exit("❌ 码位有丢失")
    for p in (REGULAR, BOLD):
        print("%s:%d → %d 字节(+%.0f KB)" % (os.path.basename(p), before[p], os.path.getsize(p), (os.path.getsize(p) - before[p]) / 1024.0))
    print("✅ 两份子集各补 %d / %d 个字,码位 %d → %d;接着跑 npm run build:pdf-glyph-fallback" % (n1, n2, len(have), len(cr)))


if __name__ == "__main__":
    main()
