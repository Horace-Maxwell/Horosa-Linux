// 紫微、策天、七政的导出文档:关键事实在、排在该在的节,当前的限标得对,英日无漏译,缺段缺项不出错。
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
// 快照文件 → 导出键
const CASES = [['ziwei', 'ziwei'], ['cetian', 'cetian'], ['cetian-yuanfa', 'cetian'], ['guolao', 'guolao']];
const build = (f, k, level = 'full', src = raw(f), now = NOW)=>buildReportDoc(k, src, { level, now, title: k });
const same = (s)=>s;
const say = (k, doc, lang = 'hans')=>localizeDoc(doc, { lang, tr: { en: (s)=>toEn(s, aiSectionPagesOf(k)), ja: (s)=>toJa(s, aiSectionPagesOf(k)) }[lang] || same, classic: lang === 'ja' ? (s)=>toJaKanji(s, true) : same });
const md = (f, k, level, src, now)=>renderMarkdown(say(k, build(f, k, level, src, now))).replace(/\*\*/g, '');   // 加重记号另有一条专测
const part = (text, title)=>{ const l = text.split('\n'); const i = l.indexOf(`## ${title}`); const j = l.findIndex((x, n)=>n > i && /^## /.test(x)); return i < 0 ? '' : l.slice(i, j < 0 ? undefined : j).join('\n'); };
const row = (text, head)=>text.split('\n').find((l)=>l.indexOf(`| ${head} |`) === 0 || l.indexOf(`| **${head}** |`) === 0) || '';
const cut = (src)=>src.split(/^(?=\[[^\]\n]+\]$)/m);
const own = (doc, k)=>doc && doc.key === k && doc.sections.some((s)=>s.id === 'ciyi');   // 专门版式才有「词义」

let spy;
beforeEach(()=>{ spy = jest.spyOn(console, 'error').mockImplementation(()=>{}); });
afterEach(()=>{ spy.mockRestore(); });

describe.each(CASES)('%s', (f, k)=>{
	test('两档都由专门版式排出,题头一次,没有残缺值,也没有占位的空格', ()=>{
		['curated', 'full'].forEach((level)=>{
			expect(own(build(f, k, level), k)).toBe(true);
			const t = md(f, k, level);
			expect(t).not.toMatch(/undefined|NaN|\[object|null|fly_to|meaning|\u200b|\u00a0/);
			expect(t.match(/^# /gm)).toHaveLength(1);
			expect(t).toMatch(/^- 时刻：1990-05-18 10:00 \(UTC\+0?8(:00)?\)$/m);
			expect(t).toMatch(/^- 日期：2026-12-24（虚岁 37）$/m);
		});
		expect(spy).not.toHaveBeenCalled();
	});
	test('每节都登记了出自哪一段;表格每行列数一致;完整包含精选', ()=>{
		const full = build(f, k, 'full');
		full.sections.forEach((s)=>{
			expect(`${s.id}:${(s.from || []).length > 0}`).toBe(`${s.id}:true`);
			// 指定栏宽的块都要留着通栏:后面没有能并排的窄块时,少了它整份排不出来
			s.blocks.forEach((b)=>[b].concat(b.en || []).forEach((x)=>expect(!x.span || x.span.split(',').includes('12')).toBe(true)));
			s.blocks.filter((b)=>b.type === 'table').forEach((b)=>[b].concat(b.en || []).filter((x)=>x.type === 'table').forEach((x)=>x.rows.forEach((r)=>expect(r).toHaveLength(x.headers.length))));
		});
		const ids = full.sections.map((s)=>s.id);
		expect(new Set(ids).size).toBe(ids.length);
		// 紫微完整档把本限流年并进「大限、流年与小限」
		expect(build(f, k, 'curated').sections.map((s)=>s.id).filter((x)=>!ids.includes(x) && x !== 'liunian')).toEqual([]);
	});
	test('英文没有漏译:除原字括注、干支原字与古籍原文外不留汉字', ()=>{
		const left = [];
		const bare = [];   // 「宫名 支」里的支只写原字
		const see = (o)=>{
			const s = typeof o === 'string' ? o : (o && !o.gz && !o.quote && o.t) || '';
			const x = s.replace(/\([^()]*[\u3400-\u9fff][^()]*\)/g, '').replace(/\u00a0([甲乙丙丁戊己庚辛壬癸]?[子丑寅卯辰巳午未申酉戌亥])(?![\u3400-\u9fff])/g, (_, z)=>{ bare.push(z); return ''; }).replace(/[甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥]{1,2}(?= ?[A-Z])/g, '');
			if(/[\u3400-\u9fff]/.test(x)){ left.push(s); }
		};
		['full', 'curated'].forEach((level)=>{
			const d = say(k, build(f, k, level), 'en');
			see(d.title);
			d.head.forEach((h)=>{ see(h.k); see(h.v); });
			d.sections.forEach((s)=>{ see(s.title); s.blocks.forEach((b)=>{ if(b.type === 'subhead'){ see(b.text); } (b.headers || []).forEach(see); (b.rows || []).forEach((r)=>Array.isArray(r) && r.forEach(see)); (b.items || []).forEach((i)=>{ if(i && i.k !== undefined){ see(i.k); see(i.v); see(i.hint); }else{ see(i); } }); }); });
		});
		expect(left).toEqual([]);
		// 只写原字的支,别处一定有「原字 + 拼音」可查
		const all = ['full', 'curated'].map((level)=>renderMarkdown(say(k, build(f, k, level), 'en')));
		all.forEach((t)=>expect(Array.from(new Set(bare)).filter((z)=>!new RegExp(`${z}[ \u00a0][A-Z]`).test(t))).toEqual([]));
	});
	test('日文不残留简体字', ()=>{
		expect(renderMarkdown(say(k, build(f, k), 'ja')).split('\n').filter((l)=>/[这们说车东门见过还发个为时头应对开关传阳阴龙贵马华营丧]/.test(l))).toEqual([]);
	});
	test('缺任何一段、某段只剩标题、键值为空,都不出错', ()=>{
		const segs = cut(raw(f));
		segs.forEach((s, i)=>{
			[segs.filter((_, j)=>j !== i), segs.map((x, j)=>(j === i ? `${x.split('\n')[0]}\n\n` : x)), segs.map((x, j)=>(j === i ? x.replace(/^([^：\n]{1,8})：.*$/gm, '$1：') : x))].forEach((l)=>{
				const d = build(f, k, 'full', l.join(''));
				expect(renderMarkdown(say(k, d))).not.toMatch(/undefined|NaN|\[object/);
			});
		});
		expect(spy).not.toHaveBeenCalled();
	});
});

describe('紫微斗数', ()=>{
	test('此刻、四化分层、十二宫一宫一行', ()=>{
		const t = md('ziwei', 'ziwei', 'curated');
		const now = part(t, '此刻');
		expect(now).toMatch(/^- 大限：.+宫 ..（36~45 · 2025~2034）$/m);
		expect(now).toMatch(/^- 流年：丙午 .+（2026）$/m);
		// 庚年四化:阳武阴同
		expect(row(part(t, '四化'), '生年')).toMatch(/\| 庚 \| 太阳 → .+ \| 武曲 → .+ \| 太阴 → .+ \| 天同 → .+ \|$/);
		expect(row(part(t, '四化'), '流年')).toMatch(/\| 丙 \| 天同 → .+ \| 天机 → .+ \| 文昌 → .+ \| 廉贞 → .+ \|$/);
		expect(part(t, '十二宫').split('\n').filter((l)=>/^\| (?:\*\*)?[^|]*宫/.test(l) && !/宫位/.test(l))).toHaveLength(12);
	});
	test('完整档列全部大限;精选只列当前与前后几限', ()=>{
		const rows = (level, title)=>part(md('ziwei', 'ziwei', level), title).split('\n').filter((l)=>/^\| (?:\*\*)?\d+~\d+/.test(l)).length;
		expect(rows('full', '大限、流年与小限')).toBe(12);
		expect(rows('curated', '大限')).toBe(5);
	});
});

describe('紫微斗数:格名的译法', ()=>{
	test.each([['君子在野', '君子在野'], ['命无正曜', '命無正曜'], ['巨日同宫', '巨日同宮'], ['紫府同宫', '紫府同宮']])('%s:日文只写格名、不带释义,英文不夹汉字', (name, ja)=>{
		const src = raw('ziwei').replace(/^机月同梁/m, name);
		const cell = (lang)=>{ const r = say('ziwei', build('ziwei', 'ziwei', 'full', src), lang).sections.find((s)=>s.id === 'geju').blocks[0].rows.map((x)=>x[0].t || x[0]); return r[0]; };
		expect(cell('ja')).toBe(ja);
		expect(cell('en').replace(/\([^()]*\)/g, '')).toMatch(/^[A-Za-z][A-Za-z ]+$/);
	});
});

describe('紫微斗数:题头与盘对不上', ()=>{
	test('题头换了人、盘还是上一位的,虚岁与当前大限不写', ()=>{
		const mixed = raw('ziwei').replace('日期：1990-05-18 10:00:00', '日期：1976-08-08 22:15:00');
		['curated', 'full'].forEach((level)=>expect(part(md('ziwei', 'ziwei', level, mixed), '此刻')).toBe(''));
		expect(spy).not.toHaveBeenCalled();
	});
});

describe('策天飞星', ()=>{
	const t = md('cetian', 'cetian', 'curated');
	const f = md('cetian', 'cetian', 'full');
	test('此刻写到限名、步位与本限星曜', ()=>{
		const now = part(t, '此刻');
		expect(now).toContain('- 大限：官禄 戌（31~40 · 2020~2029）');
		expect(now).toContain('- 限名：印限');
		expect(now).toContain('- 步位：金');
		expect(now).toContain('- 流年：丙午 财帛（2026）');
	});
	test('十二宫从命宫起,一宫一行;星曜一星一行;繁体段名星名都折成简体', ()=>{
		const rows = part(t, '十二宫').split('\n').slice(4).filter((l)=>/^\|/.test(l));
		expect(rows).toHaveLength(12);
		expect(rows[0]).toBe('| 命宫 未 | 红鸾 | 毛头·旺、天哭 | 西没、攀鞍、玉堂 | 1~10 | 鸾限 | 本位 | 天库、飞哭、小哭 | 本位 |');
		expect(row(part(t, '星曜'), '天库')).toBe('| 天库 | 正曜 | 阳 | 土 | 财帛 午 | 庙 | 得地 | 福重灾轻 | 命宫 未 |');
		expect(part(t, '星曜').split('\n').filter((l)=>/^\| .*[正副]曜/.test(l))).toHaveLength(19);
		expect(t).not.toMatch(/[宮祿貴鸞貫庫]/);
	});
	test('断诀按宫归拢,出处另成一列;一条不少', ()=>{
		const n = cut(raw('cetian')).find((s)=>s.indexOf('[断诀]') === 0).split('\n').filter((l)=>/：/.test(l)).length;
		const rows = ['断诀 · 命宫与会照各宫', '断诀 · 其余各宫'].map((x)=>part(t, x)).join('\n').split('\n').filter((l)=>/^\| /.test(l) && !/^\| (宫位|---)/.test(l));
		expect(rows).toHaveLength(n);
		expect(rows[0]).toMatch(/^\| 命宫 未 \|/);
		expect(rows.join('\n')).toContain('| 财帛 午 | 天库 + 天刃 | 遇刃不能善卒 | 诸星格 |');
	});
	test('长篇歌诀、起法、分野只进完整档', ()=>{
		['星解与运限歌', '杂曜起法', '廿八宿分野', '口诀与旧说', '星曜属性与别名', '官星'].forEach((x)=>{ expect(part(t, x)).toBe(''); expect(part(f, x)).not.toBe(''); });
		expect(part(f, '星解与运限歌').split('\n').filter((l)=>/^### /.test(l))).toHaveLength(19);
		expect(part(f, '大限').split('\n').filter((l)=>/^\| (?:\*\*)?\d+~\d+/.test(l))).toHaveLength(12);
	});
	test('规则段写中文名目的新快照与旧快照排出同一份;各项取法进计算口径', ()=>{
		const old = raw('cetian-yuanfa');
		const now = old
			.replace(/fly_to_offset：(\d+)；nature：/g, '顺数宫位：$1；所主：')
			.replace(/stars：/g, '星曜：').replace(/condition：/g, '条件：').replace(/meaning：/g, '断语：').replace(/；meaning_en：[^\n]*/g, '')
			.replace(/：\[([^\]]+)\]；/g, (m, x)=>`：${x.replace(/'/g, '').replace(/, /g, '、')}；`);
		expect(now).not.toMatch(/fly_to_offset|nature|meaning|condition|\['/);
		expect(md('cetian-yuanfa', 'cetian', 'full', now)).toBe(md('cetian-yuanfa', 'cetian', 'full', old));
		const book = raw('cetian').replace(/(算法：[^\n]+)/, '$1\n庙旺取法：全集本·诗诀\n身宫取法：正文直读\n大限取法：阳年从命·阴年从身\n罗网取法：本书·月日法');
		const t = md('cetian', 'cetian', 'full', book);
		['全集本·诗诀', '正文直读', '阳年从命·阴年从身', '本书·月日法'].forEach((x)=>expect(t).toContain(x));
	});
	test('原法:宫干、四化、飞化、格局都在,快照里的字段名不露出来', ()=>{
		const y = md('cetian-yuanfa', 'cetian', 'full');
		expect(part(y, '四化')).toContain('天寿 → 命宫 戊子');
		expect(row(part(y, '飞化'), '紫微')).toBe('| 紫微 | 官禄 庚辰 | 夫妻 丙戌 | 6 | 帝星飞化，主权贵变动 |');
		expect(row(part(y, '格局'), '刑刃合会')).toBe('| 刑刃合会 | 天刑、天刃 | 命宫 戊子 | 主刑伤血光，宜慎防意外 |');
	});
	test('流年另选时不说「此刻」;孩子的盘在此刻写童限', ()=>{
		const other = md('cetian', 'cetian', 'curated', raw('cetian').replace('流年：2026年·太岁午·虚岁37', '流年：2030年·太岁戌·虚岁41'));
		expect(part(other, '此刻')).toBe('');
		expect(part(other, '所选流年')).toContain('- 大限：迁移 亥（41~50 · 2030~2039）');
		const kid = md('cetian', 'cetian', 'curated', raw('cetian').replace('流年：2026年·太岁午·虚岁37', '流年：1996年·太岁子·虚岁7'), new Date(1996, 5, 1, 12, 0));
		expect(part(kid, '此刻')).toContain('- 童限：福德 酉');
		expect(part(kid, '童限')).not.toBe('');
	});
});

describe('七政四余', ()=>{
	const t = md('guolao', 'guolao', 'curated');
	test('星曜一曜一行:宫位、宿度、庙旺、化曜、难仇恩用;井宿在午宫的度数补回', ()=>{
		const l = part(t, '星曜');
		['日', '月', '金', '木', '水', '火', '土', '计都', '罗睺', '紫气', '月孛'].forEach((n)=>expect(row(l, n)).not.toBe(''));
		expect(row(l, '上升')).toContain('井 30°46′');
	});
	test('大限标出此刻;十二宫齐全', ()=>{
		const now = part(t, '此刻');
		expect(now).toMatch(/^- 大限：.+（\d+~\d+ · \d+~\d+）$/m);
		expect(now).toMatch(/^- 流年：丙午 /m);
		expect(now).toContain('- 本年限度：官禄 酉（22°14′ → 20°14′）');
		expect(part(t, '大限').split('\n').filter((l)=>/此刻/.test(l))).toHaveLength(1);
		expect(part(t, '十二宫').split('\n').slice(4).filter((l)=>/^\|/.test(l))).toHaveLength(12);
	});
	test('虚实按柱写明;繁体不把「实时」当成现代词', ()=>{
		const src = raw('guolao').replace(/^(\| .+ \| )(虚|实)[年月日时]+( \|)/m, '$1虚月、实时$3');
		const d = build('guolao', 'guolao', 'curated', src);
		expect(part(renderMarkdown(say('guolao', d)), '十二宫')).toContain('虚（月）、实（时）');
		const hant = renderMarkdown(localizeDoc(d, { lang: 'hant', tr: toHant, classic: toHantClassic }));
		expect(hant).toContain('虛（月）、實（時）');
		expect(hant).not.toContain('即時');
	});
	test('另一种七政起盘段名不同,认不出就交给通用版式,不出错', ()=>{
		expect(buildReportDoc('qizhengkin', '[起盘]\n起盘时间：1990-05-18 10:00:00\n', { level: 'full', now: NOW, title: '七政' }).sections.length).toBeGreaterThan(0);
		expect(spy).not.toHaveBeenCalled();
	});
});
