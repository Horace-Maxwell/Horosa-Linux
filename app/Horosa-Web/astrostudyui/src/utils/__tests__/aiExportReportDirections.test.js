// 主限法、主限法盘、演进推运、推运图、双黄道、回归轴、星历的导出文档:原表一行不少,此刻标得对,英日无漏译,缺段缺项不出错。
import { buildReportDoc, localizeDoc, renderMarkdown } from '../aiExport/report';
import { aiSectionPagesOf } from '../aiSectionI18nScope';
import { toEn } from '../scriptConvert/enConverter';
import { toJa, toJaKanji, setKanjiBase } from '../scriptConvert/jaConverter';
import { toHant, toHantClassic } from '../scriptConvert/hantConverter';

const fs = require('fs');
const path = require('path');
const raw = (k)=>fs.readFileSync(path.join(__dirname, 'fixtures', 'report', `${k}.txt`), 'utf8');
setKanjiBase(toHant, toHantClassic);
const NOW = new Date(2026, 11, 24, 17, 0);
const KEYS = ['primarydirect', 'primarydirchart', 'neroman', 'bezzafigure', 'michon', 'returntimeline', 'ephemeris'];
const build = (k, level = 'full', src = raw(k), now = NOW)=>buildReportDoc(k, src, { level, now, title: k });
const same = (s)=>s;
const say = (k, doc, lang = 'hans')=>localizeDoc(doc, { lang, tr: { en: (s)=>toEn(s, aiSectionPagesOf(k)), ja: (s)=>toJa(s, aiSectionPagesOf(k)) }[lang] || same, classic: lang === 'ja' ? (s)=>toJaKanji(s, true) : same });
const md = (k, level, src, lang, now)=>renderMarkdown(say(k, build(k, level, src, now), lang)).replace(/\*\*/g, '');   // 加重记号另有一条专测
const part = (text, title)=>{ const l = text.split('\n'); const i = l.indexOf(`## ${title}`); const j = l.findIndex((x, n)=>n > i && /^## /.test(x)); return i < 0 ? '' : l.slice(i, j < 0 ? undefined : j).join('\n'); };
// 长表隔一段会重复表头,数行时去掉
const rowsOf = (text)=>text.split('\n').filter((l)=>/^\| /.test(l) && !/^\| -/.test(l)).filter((l, i, a)=>l !== a[0]);
const cut = (src)=>src.split(/^(?=\[[^\]\n]+\]$)/m);

let spy;
beforeEach(()=>{ spy = jest.spyOn(console, 'error').mockImplementation(()=>{}); });
afterEach(()=>{ spy.mockRestore(); });

describe.each(KEYS)('%s', (k)=>{
	test('两档都由专门版式排出,题头一次,没有残缺值与内部写法', ()=>{
		['curated', 'full'].forEach((level)=>{
			const t = md(k, level);
			expect(t).not.toMatch(/undefined|NaN|\[object|null|短·|岁·|弧[顺逆]\d|\dR\b|\dth;|˚/);
			expect(t.match(/^# /gm)).toHaveLength(1);
			expect(t).toMatch(/^- 出生：(1990-05-18 10:00|1976-08-08 22:15) \(UTC\+8\)$/m);
		});
		expect(spy).not.toHaveBeenCalled();
	});
	test('每节都登记了出自哪一段;表格每行列数一致;完整包含精选', ()=>{
		const full = build(k, 'full');
		full.sections.forEach((s)=>{
			expect(`${s.id}:${(s.from || []).length > 0}`).toBe(`${s.id}:true`);
			s.blocks.filter((b)=>b.type === 'table').forEach((b)=>{ b.rows.forEach((r)=>expect(r).toHaveLength(b.headers.length)); });
		});
		const ids = full.sections.map((s)=>s.id);
		expect(new Set(ids).size).toBe(ids.length);
		expect(build(k, 'curated').sections.map((s)=>s.id).filter((x)=>!ids.includes(x))).toEqual([]);
	});
	test('英文不留汉字,日文不残留简体字与内部写法', ()=>{
		expect(md(k, 'full', undefined, 'en').split('\n').filter((l)=>/[\u3400-\u9fff]/.test(l))).toEqual([]);
		expect(md(k, 'full', undefined, 'ja').split('\n').filter((l)=>/[这们说车东门见过还发个为时头应对开关传阳阴龙贵马华营丧]/.test(l))).toEqual([]);
		const paper = JSON.stringify(say(k, build(k, 'full'), 'en'));
		expect(paper).not.toMatch(/"t":"(?:短·|岁·|弧[顺逆]\d)/);
	});
	test('抽掉任何一段都不出错;各项空着、没有出生资料也不出错', ()=>{
		const secs = cut(raw(k));
		secs.forEach((s, i)=>{ const src = secs.filter((x, n)=>n !== i).join(''); ['curated', 'full'].forEach((level)=>expect(()=>md(k, level, src)).not.toThrow()); });
		[
			(s)=>s.replace(/^(\S{2,6})：.+$/gm, '$1：'),
			(s)=>s.replace(/^\| (?!-|点|Arc|年份|演进点|类别|序|叠合对|时间|宫位|年龄).+\|$/gm, ''),
			(s)=>s.replace(/^出生时间：.+$/m, '出生时间：无').replace(/^真太阳时：.+$/m, ''),
		].forEach((f)=>['curated', 'full'].forEach((level)=>expect(md(k, level, f(raw(k)))).not.toMatch(/undefined|NaN|\[object/)));
		['', '说明：没有盘。'].forEach((s)=>expect(()=>build(k, 'full', s)).not.toThrow());
		expect(spy).not.toHaveBeenCalled();
	});
});

describe('主限法', ()=>{
	const full = md('primarydirect', 'full');
	test('原表每一次应期都在,弧、顺逆、迫星、相位、应星对得上', ()=>{
		const src = raw('primarydirect').split('\n').filter((l)=>/^\| -?\d+度/.test(l));
		expect(src.length).toBeGreaterThan(600);
		src.forEach((l)=>expect(full).toContain(`| ${l.match(/(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)/)[1]} |`));
		expect(full).toContain('| 1990-07-15 11:33:57 | 0.2 | 0°09′ | 逆向 | 天王星 | 左拱 120° | 水星 |');
		expect(full).toContain('| 1991-05-20 03:40:33 | 1.0 | 1°00′ | 顺向 | 天王星 | 冲 180° | 木星 |');
	});
	test('此刻前后各三次,此刻一行插在中间', ()=>{
		const g = rowsOf(part(full, '此刻前后'));
		expect(g).toHaveLength(7);
		expect(g[3]).toMatch(/^\| 2026-12-24 \| 此刻 \| 36\.6 \|/);
		expect(g[2]).toContain('2026-09-11 23:29');
		expect(g[4]).toContain('| 2027-02-15 07:38 | 53 天后 |');
	});
	test('精选只到近十五年,宫与主宰写成数字', ()=>{
		const t = md('primarydirect', 'curated');
		expect(t).not.toContain('2037-');
		expect(t).not.toContain('1995-');
		expect(part(t, '各星的本命宫位')).toContain('| 金星 | 9 | 3, 10 |');
	});
	test('版面上的应期表每块不高过一页', ()=>{
		build('primarydirect', 'full').sections.forEach((s)=>s.blocks.filter((b)=>b.type === 'table' && b.on === 'paper').forEach((b)=>expect(b.rows.length).toBeLessThan(150)));
	});
	test('映点、界、平行、宫头几种迫应写法都认得', ()=>{
		const src = raw('primarydirect').replace(/^\| 0度22分 .+$/m, '| 0度22分 | 日 (10th; 1R)的映点 | 第3宫头 | 1990-09-30 01:52:15 |\n| 0度23分 | 牡羊的火 (8th; 4R9R)界 | 上升 (1th; -) | 1990-10-01 01:52:15 |\n| 0度24分 | 月 (7th; 12R)的世界平行·MC | 福点 (10th; -) | 1990-10-02 01:52:15 |');
		const t = md('primarydirect', 'full', src);
		expect(t).toContain('| 顺向 | 太阳 | 映点 | 第3宫头 |');
		expect(t).toContain('| 顺向 | 火星 | 牡羊界 | 上升 |');
		expect(t).toContain('| 顺向 | 月亮 | 世界平行·MC | 福点 |');
		expect(md('primarydirect', 'full', src, 'en').split('\n').filter((l)=>/[\u3400-\u9fff]/.test(l))).toEqual([]);
	});
	test('表里排不到此刻:不说此刻,精选只列五个应星', ()=>{
		const late = new Date(2300, 0, 1);
		const t = md('primarydirect', 'curated', undefined, 'hans', late);
		expect(t).not.toContain('此刻');
		const names = rowsOf(part(t, '应期（上升、中天、太阳、月亮、福点为应星）')).map((l)=>l.split('|')[7].trim());
		expect(names.length).toBeGreaterThan(50);
		expect(names.filter((n)=>!['上升', '中天', '太阳', '月亮', '福点'].includes(n))).toEqual([]);
	});
	test('空表写明没有', ()=>{
		const src = raw('primarydirect').replace(/^\| -?\d+度.+\n/gm, '').replace(/(\| --- \| --- \| --- \| --- \|\n)/, '$1| 无 | 无 | 无 | 无 |\n');
		expect(md('primarydirect', 'curated', src)).toContain('此设置下没有应期。');
	});
});

describe('主限法盘', ()=>{
	const t = md('primarydirchart', 'full');
	test('本命与主限同一行,换界写明,位移带号', ()=>{
		expect(part(t, '星位对照')).toContain('| 太阳 | 10 | 1 | 金牛 26°53′ | 金牛 27°01′ | 土星 → 火星 | +0°08′ | — |');
		expect(rowsOf(part(t, '宫头对照'))).toHaveLength(12);
		// 一行里并了两个叫法的算两个点
		const names = rowsOf(part(t, '星位对照')).concat(rowsOf(part(t, '其余虚点'))).map((l)=>l.split(' | ')[0].split('、').length);
		expect(names.reduce((a, b)=>a + b, 0)).toBe(cut(raw('primarydirchart')).find((x)=>/^\[本命盘配置\]/.test(x)).split('\n').filter((l)=>/^\| \S+ \(/.test(l) || /^\| 婚姻点/.test(l)).length);
	});
	test('同一个点的两个叫法位置全同时并成一行,位置不同就各列一行', ()=>{
		expect(part(t, '其余虚点')).toContain('| 弱点、必然点 | 12 |');
		expect(part(t, '其余虚点')).not.toMatch(/^\| 必然点 \|/m);
		const src = raw('primarydirchart').replace('| 必然点 (12th; -) | 3˚狮子18分', '| 必然点 (12th; -) | 4˚狮子18分');
		const other = part(md('primarydirchart', 'full', src), '其余虚点');
		expect(other).toMatch(/^\| 弱点 \|/m);
		expect(other).toMatch(/^\| 必然点 \|/m);
		expect(md('primarydirchart', 'full', undefined, 'en')).toContain('| Lot of Necessity (Mercury) |');
	});
	test('触及本命在一度内,入相离相按推进方向', ()=>{
		const g = part(t, '主限位触及本命（1 度内）');
		expect(g).toContain('| 土星 | 刑 | 中天 | 0°30′ | 入相 |');
		expect(g).toContain('| 中天 | 刑 | 土星 | 0°48′ | 离相 |');
		expect(part(md('primarydirchart', 'full', raw('primarydirchart').replace('顺向 Direct', '逆向 Converse')), '主限位触及本命（1 度内）')).toContain('| 土星 | 刑 | 中天 | 0°30′ | 离相 |');
	});
});

describe('演进推运与推运图', ()=>{
	test('过本命点逐次都在,入离与将来的应期一致', ()=>{
		const t = md('neroman', 'full');
		expect(rowsOf(part(t, '天顶与上升过本命点：前后各十年'))).toHaveLength(raw('neroman').split('\n').filter((l)=>/^\| \d+\.\d\d \| \d{4}-/.test(l)).length);
		const g = part(t, '演进位对本命的相位');
		expect(g).toContain('| 上升 | 刑 | 冥王星 | 0°11′ | 入相 |');   // 2027-01-03 才正合
		expect(g).toContain('| 中天 | 拱 | 天王星 | 0°25′ | 离相 |');
		expect(t).toContain('- 每年走弧：7.31°');
	});
	test('目标时刻远离此刻时以目标为中心', ()=>{
		const t = md('bezzafigure', 'curated', undefined, 'hans', new Date(2040, 0, 1));
		expect(t).toContain('## 目标时刻前后的接触');
		expect(t).not.toContain('| 此刻 |');
	});
	test('版面上的应期长表每行写全日期到秒与年龄,一次不少;此刻一行着色', ()=>{
		const flat = (c)=>(c && c.v && c.v.v !== undefined ? c.v.v : (c && c.v !== undefined ? c.v : c));
		const papers = (k, src)=>[].concat(...build(k, 'full', src).sections.filter((x)=>['zhunian', 'jin15', 'yihou', 'yiqian'].includes(x.id)).map((x)=>x.blocks.filter((b)=>b.type === 'table' && b.on === 'paper')));
		['neroman', 'primarydirect'].forEach((k)=>{
			const rows = [].concat(...papers(k).map((b)=>b.rows.filter((r, i)=>i !== b.current)));
			const given = raw(k).match(/\d{4}-\d\d-\d\d \d\d:\d\d:\d\d \|/g).map((x)=>x.slice(0, 19));
			expect(rows.map((r)=>`${flat(r[0])}`.replace('\u00a0', ' ')).sort()).toEqual((k === 'neroman' ? raw(k).split('\n').filter((l)=>/^\| \d+\.\d\d \| \d{4}-/.test(l)).map((l)=>l.split(' | ')[1]) : given).sort());
			const here = papers(k).filter((b)=>b.current !== undefined);
			expect(here).toHaveLength(1);
			expect(here[0].rows[here[0].current].slice(0, 3).map(flat).join(' ')).toMatch(/^2026-12-24 36\.\d+ 短·此刻$/);
		});
	});
	test('完整档的接触写到秒,精选到分;文字里不夹不断行的空格', ()=>{
		const first = raw('bezzafigure').match(/\d{4}-\d\d-\d\d \d\d:\d\d:\d\d(?= \|)/)[0];
		expect(md('bezzafigure', 'full')).toContain(first);
		expect(md('bezzafigure', 'curated')).not.toContain(first);
		expect(md('bezzafigure', 'curated')).toContain(first.slice(0, 16));
		KEYS.forEach((k)=>expect(md(k, 'full')).not.toMatch(/\u00a0/));
	});
	test('接触按日期排,映点没有相位', ()=>{
		const g = rowsOf(part(md('bezzafigure', 'curated'), '此刻前后的接触'));
		expect(g).toHaveLength(10);
		expect(g.map((l)=>l.slice(2, 12))).toEqual(g.map((l)=>l.slice(2, 12)).sort());
		expect(rowsOf(part(md('bezzafigure', 'curated', raw('bezzafigure-ye')), '此刻前后的接触')).join('\n')).toContain('| 地平映点 | 上升 | — | 木星 |');
	});
});

describe('双黄道', ()=>{
	test('十二叠合一行一对,族只写名;完整列全部互动,精选只列两侧皆有族的', ()=>{
		const t = md('michon', 'full');
		expect(rowsOf(part(t, '十二叠合'))).toHaveLength(12);
		const n = raw('michon').split('\n').filter((l)=>/^\| \d+·\d+ \|/.test(l)).length;
		expect(rowsOf(part(t, '叠合之间的互动'))).toHaveLength(n);
		const both = rowsOf(part(md('michon', 'curated'), '两侧皆有族的互动'));
		expect(both.length).toBeGreaterThan(0);
		expect(both.length).toBeLessThan(n);
		both.forEach((l)=>expect(l.match(/谐/g)).toHaveLength(2));
	});
});

describe('回归轴与星历', ()=>{
	test('此刻落在哪一返照年,上升主星由座推出', ()=>{
		const t = md('returntimeline', 'curated');
		expect(t).toContain('- 所在返照年：2026-05-18 03:01 – 2027-05-18 08:39');
		expect(part(t, '逐年返照（2026–2037）')).toContain('| 2028 | 38 | 2028-05-17 14:33:08 | 天秤 1°55′ | 金星 |');
	});
	test('逆行退回前一座写明;日食食分以十二为全;月亮另列', ()=>{
		const t = md('ephemeris', 'full');
		expect(t).toContain('| 2027-02-18 20:15:34 | 水星 | 退入宝瓶 |');
		expect(t).toContain('| 2027-02-06 23:59:39 | 日食 | 环食 | 宝瓶 17°38′ | 11.6 / 12 大食 |');
		expect(rowsOf(part(t, '月亮换座'))).toHaveLength(raw('ephemeris').split('\n').filter((l)=>/^\| \S+ \S+ \| 月 \| \S+ \| \S+ \d/.test(l)).length);
		expect(part(t, '行运触发本命：日与诸行星')).not.toContain('| 月亮 | 刑');
		const n = rowsOf(part(t, '行运触发本命：日与诸行星')).length + rowsOf(part(t, '行运触发本命：月亮')).length;
		expect(n).toBe(60);
		expect(t).toContain('连同月亮只列最早的 60 次，到 2027-01-11 为止。');
	});
	test('没勾选行运时照实说', ()=>{
		const src = cut(raw('ephemeris')).map((s)=>(/^\[行运触发本命\]/.test(s) ? '[行运触发本命]\n（未纳入：本次未勾选「行运触发本命」。）\n\n' : s)).join('');
		expect(md('ephemeris', 'curated', src)).toContain('- 行运触发：本次未勾选。');
	});
});
