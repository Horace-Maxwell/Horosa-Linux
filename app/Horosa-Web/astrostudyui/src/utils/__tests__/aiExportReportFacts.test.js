// 导出文档里的事实与快照一致:这些是几门版式各自换算、合并、去重时容易走样的地方。
import { buildReportDoc, localizeDoc, renderMarkdown } from '../aiExport/report';
import { cleanDoc } from '../aiExport/report/deliver';
import { sharpLon } from '../aiExport/report/natalExtra';
import { firdariaNow } from '../aiExport/report/westernNow';
import { HORARY_PATTERNS } from '../aiExport/report/profiles/horaryTerms';
import { aiSectionPagesOf } from '../aiSectionI18nScope';
import { toEn } from '../scriptConvert/enConverter';
import { toJa, toJaKanji, setKanjiBase } from '../scriptConvert/jaConverter';
import { toHant, toHantClassic } from '../scriptConvert/hantConverter';

const fs = require('fs');
const path = require('path');
const read = (dir, k)=>fs.readFileSync(path.join(__dirname, 'fixtures', dir, `${k}.txt`), 'utf8');
const snap = (k)=>read('exportSnapshot', k);
const rep = (k)=>read('report', k);
setKanjiBase(toHant, toHantClassic);
const NOW = new Date(2026, 11, 24, 17, 0);
const TR = { en: (s, more, k)=>toEn(s, [more, aiSectionPagesOf(k)].filter(Boolean).join(' ')), ja: (s, more, k)=>toJa(s, [more, aiSectionPagesOf(k)].filter(Boolean).join(' ')) };
const say = (key, doc, lang = 'hans')=>localizeDoc(doc, { lang, tr: (s, more)=>(TR[lang] ? TR[lang](s, more, key) : s), classic: (s)=>(lang === 'ja' ? toJaKanji(s, true) : s) });
const md = (key, src, { lang, level = 'full', now = NOW, picked } = {})=>renderMarkdown(say(key, buildReportDoc(key, src, { level, picked, now, title: key }), lang)).replace(/\*\*/g, '');
const swap = (s, a, b)=>{ if(s.indexOf(a) < 0){ throw new Error(`样本里没有:${a}`); } return s.replace(a, b); };

describe('东方几门', ()=>{
	test('八字:起运只写到整年时,不写出精确的交运日;不足一年同此', ()=>{
		const src = snap('bazi');
		expect(md('bazi', src)).toContain('1996-08-28');
		['出生后约6年起运', '出生后不足1年起运'].forEach((w)=>{
			const t = md('bazi', swap(src, '出生后6年3个月10天起运', w));
			expect(t).not.toMatch(/(1996|1991)-0[58]-\d\d/);
			expect(t).toContain('大运');
		});
	});
	test('八字:选了周岁,列头照写周岁', ()=>{
		const t = md('bazi', snap('bazi').replace(/^\| 年份 \| 虚岁 \|/gm, '| 年份 | 周岁 |'));
		expect(t).toMatch(/\| 流年 \| 周岁 \|/);
		expect(t).not.toMatch(/\| 流年 \| 虚岁 \|/);
	});
	test('纳气盘:两个同名标记在不同方位,各写各的危害;美式钟点读得对', ()=>{
		let src = rep('fengshui-naqi').replace('| 8. | 书桌 | 4·东南(巽)·水位 | 位置冲突 |', '| 8. | 阳台 | 4·东南(巽)·水位 | 位置冲突 |').replace('书桌：4·东南', '阳台：4·东南').replace('| 书桌 | 东南(巽)', '| 阳台 | 东南(巽)');
		src = src.replace(/^生成时间：.+$/m, '生成时间：12/25/2026, 6:02:30 PM');
		const t = md('fengshui', src);
		const l = t.split('\n').filter((x)=>/^\| 阳台 \| (东|东南)/.test(x) && /长/.test(x));
		expect(l).toHaveLength(2);
		expect(l.find((x)=>/长子/.test(x))).toMatch(/震/);
		expect(l.find((x)=>/长女/.test(x))).toMatch(/巽/);
		if(/^生成时间：/m.test(rep('fengshui-naqi'))){ expect(t).toContain('2026-12-25 18:02'); }
	});
	test('太乙择日:主客定的算数是算,不是宫', ()=>{
		const src = swap(rep('taiyizeri'), '设定 格局(掩迫关囚格对提挟击)·避格局:掩/迫 → 实际 格局:客参将格 ✓', '设定 主客算区间·主算 1~26 → 实际 主26·客9·定31 ✓');
		const t = md('taiyizeri', src);
		expect(t).toContain('主算26·客算9·定算31');
		expect(t).not.toMatch(/26宫|31宫/);
		expect(md('taiyizeri', src, { lang: 'en' })).not.toMatch(/H26|H31/);
		expect(md('taiyizeri', rep('taiyizeri'), { lang: 'en' })).toMatch(/Yan \/ Po/);
	});
	test('六壬:土旺衰按三传旺衰写明的口径', ()=>{
		const src = swap(snap('liureng'), '中传丑土相', '中传丑土旺');
		const row = (t)=>t.split('\n').find((l)=>/^\| 中传 \|/.test(l));
		expect(row(md('liureng', src))).toMatch(/旺/);
		expect(row(md('liureng', snap('liureng')))).toMatch(/相/);
	});
	test('六壬、金口诀:填了年龄就写出来,没填(0 岁)不写', ()=>{
		expect(md('liureng', snap('liureng'))).not.toMatch(/ 0 ?岁/);
		expect(md('liureng', swap(snap('liureng'), '年龄：0岁', '年龄：36岁'))).toMatch(/36 ?岁/);
	});
	test('一掌经:流月从本命年那一宫起,写明白', ()=>{
		expect(md('yizhangjing', rep('yizhangjing'))).toContain('本命年起流月');
		expect(md('yizhangjing', rep('yizhangjing'), { lang: 'en' })).toMatch(/Birth-Year Palace/);
	});
});

describe('西方几门', ()=>{
	const row = (t, re)=>t.split('\n').filter((l)=>re.test(l));
	test('邪接纳读得到,受方的状态一起写', ()=>{
		const src = snap('astrochart').replace('邪接纳：', '邪接纳：\n土 (6th; 6R7R) (陷) 被 月 (7th; 12R) 接纳 (本垣+共管三分)');
		expect(row(md('astrochart', src), /邪接纳/)[0]).toMatch(/月亮 纳 土星.*本垣、共管三分.*陷/);
	});
	test('反纬按「对」去重:每一对都写到,只写一次', ()=>{
		const src = snap('astrochart');
		const names = { 日: '太阳', 月: '月亮', 金: '金星', 火: '火星', 木: '木星', 土: '土星', 天: '天王星', 海: '海王星', 水: '水星', 冥: '冥王星' };
		const full = (x)=>names[x.trim()] || x.trim();
		const want = new Set();
		src.split('\n').forEach((l)=>{ const m = l.match(/^相对 (.+?) 星体：(.+)$/); if(m){ m[2].split(' , ').forEach((y)=>want.add([full(m[1]), full(y)].sort().join('|'))); } });
		const line = row(md('astrochart', src), /^- 反纬：/)[0].replace('- 反纬：', '');
		const got = [].concat(...line.split('；').map((g)=>{ const [a, b] = g.split(' – '); return b.split('、').map((y)=>[a, y].sort().join('|')); }));
		expect(new Set(got).size).toBe(got.length);
		expect(got.slice().sort()).toEqual([...want].sort());
	});
	test('护卫、盘主两行在英日文里成句', ()=>{
		const src = snap('astrochart').replace('\n古典格局\n优势相位：', '\n古典格局\n护卫：土 护卫 日（距-8.75°）\n优势相位：').replace('| 盘主 9宫 |', '| 盘主（上升主） 10宫·角宫✓·尊贵✓ |');
		const en = md('astrochart', src, { lang: 'en' });
		expect(src).toContain('护卫：土');
		expect(en).toContain('Saturn attends the Sun (8.75°)');
		expect(en).toMatch(/[Cc]hart ruler \(Ascendant ruler\) in house 10, angular ✓, dignified ✓/);
		expect(md('astrochart', src, { lang: 'ja' })).toContain('チャート支配星（上昇の支配星）が第10ハウス');
	});
	test('影响盘:顺逆与坐标跟着放进来的那颗星,两张互不借用', ()=>{
		const src = rep('relative-synastry');
		const t = md('relative', src);
		const block = (name)=>src.slice(src.indexOf(`[${name}]`));
		const retro = (txt, star)=>/逆行/.test(((txt.split('\n').find((l)=>new RegExp(`^\\| ${star} \\(\\d+th`).test(l) && /(度|°|˚)/.test(l) && /平均|快速|慢速|逆行/.test(l))) || ''));
		const lines = row(t, /^\| (太阳|月亮|水星|金星|火星|木星|土星|天王星|海王星|冥王星) \|.*(顺行|逆行).*(顺行|逆行)/);
		expect(lines.length).toBeGreaterThan(6);
		const short = { 天王星: '天', 海王星: '海', 冥王星: '冥', 土星: '土', 木星: '木' };
		lines.forEach((l)=>{
			const c = l.split('|').map((x)=>x.trim());
			if(!short[c[1]]){ return; }
			const a = c.filter((x)=>/^(顺行|逆行)$/.test(x));
			expect([c[1], a[0]]).toEqual([c[1], retro(block('影响图盘-星盘B'), short[c[1]]) ? '逆行' : '顺行']);
			expect([c[1], a[1]]).toEqual([c[1], retro(block('影响图盘-星盘A').split('[影响图盘-星盘B]')[0], short[c[1]]) ? '逆行' : '顺行']);
		});
	});
	test('组合盘、十二分盘的希腊点都有宫,没有「第 0 宫」', ()=>{
		[['relative', 'relative-composite'], ['dwadasamsa', 'dwadasamsa']].forEach(([key, f])=>{
			const t = md(key, rep(f));
			const lots = row(t, /^\| (精神点|爱点|弱点|勇点|根基点)/);
			expect(lots.length).toBeGreaterThan(2);
			expect(t).not.toMatch(/\| 0 \| (太阳|月亮|水星|金星|火星|木星|土星)/);
			lots.forEach((l)=>expect(l).toMatch(/\| ([1-9]|1[0-2]) \|/));
		});
	});
	test('返照时间轴:本年、明年按公历年', ()=>{
		const t = md('returntimeline', rep('returntimeline'), { now: new Date(2027, 0, 5, 12, 0) });
		expect(t).toMatch(/本年首个月亮返照：2027-01-11 18:42 · 6 天后/);
		expect(t).toMatch(/明年首个月亮返照：2028-/);
	});
	test('法达换期的日子把出生时分算进去', ()=>{
		const at = firdariaNow({ y: 1990, m: 5, d: 18, h: 10, mi: 0 }, true, NOW);
		expect([at.lord, at.from, at.to]).toEqual(['月亮', '2021-05-17', '2030-05-18']);
	});
	test('本命位置有准确度分的用准确的;不是同一点的不换', ()=>{
		const extra = { natal: { 木星: { sign: '巨蟹', deg: 10, min: 2 } } };
		expect(sharpLon(extra, '木星', 100.0)).toBeCloseTo(100 + 2 / 60, 6);
		expect(sharpLon(extra, '木星', 100.5)).toBe(100.5);
		expect(sharpLon(extra, '土星', 12)).toBe(12);
		expect(sharpLon(undefined, '土星', 12)).toBe(12);
	});
});

describe('卜卦', ()=>{
	test('特殊度写出是哪一种,英日文同', ()=>{
		const say2 = (v, k)=>{ const [re, en, ja] = HORARY_PATTERNS.find((x)=>x[0].test(v)); return (k ? ja : en)(v.match(re), (x)=>x); };
		expect(say2('临特殊度（陷度、增福度）', 0)).toBe('on a pitted degree and a degree increasing fortune');
		expect(say2('临特殊度（陷度、增福度）', 1)).toBe('ピット度数・幸運増大の度数にある');
		expect(say2('临特殊度（别的）', 0)).toBe('on a special degree');
	});
});

describe('自定义档与存文件', ()=>{
	const titles = (src)=>(src.match(/^\[([^\]\n]+)\]$/gm) || []).map((x)=>x.slice(1, -1));
	const headOf = (t)=>t.split('\n## ')[0].split('\n').filter((l)=>/^- /.test(l));
	test('勾了全部分段,题头与完整档相同(快照里没有「起盘信息」段的技法也是)', ()=>{
		[['firdaria', rep('firdaria')], ['relative', rep('relative-synastry')], ['horary', rep('horary')], ['tarot', rep('tarot')], ['primarydirect', rep('primarydirect')], ['liureng', snap('liureng')]].forEach(([k, src])=>{
			const full = headOf(md(k, src));
			expect([k, full.length > 0]).toEqual([k, true]);
			expect([k, headOf(md(k, src, { level: 'custom', picked: titles(src) }))]).toEqual([k, full]);
		});
	});
	test('八字只勾卦释、星盘只勾宫神星表,也有对应的一节', ()=>{
		expect(md('bazi', snap('bazi'), { level: 'custom', picked: ['卦释'] })).toMatch(/\n## /);
		expect(md('astrochart', snap('astrochart'), { level: 'custom', picked: ['分宫制宫神星表'] })).toContain('## 十二宫');
	});
	test('夹带的控制字符去掉,换行与制表留着,函数原样', ()=>{
		const fn = ()=>1;
		expect(cleanDoc({ a: '张\u000b三\u0000', b: ['x\ny\tz', { c: '\u001f' }], fn, n: 3, z: null })).toEqual({ a: '张三', b: ['x\ny\tz', { c: '' }], fn, n: 3, z: null });
	});
});
