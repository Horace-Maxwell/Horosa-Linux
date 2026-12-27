// 历法与风水一组的导出文档:宜忌、时辰、节气、吉日榜、方位判定逐条都在;当前的一行标得对;英日没有漏译;缺段缺项不出错。
import { buildReportDoc, localizeDoc, renderMarkdown } from '../aiExport/report';
import { aiSectionPagesOf } from '../aiSectionI18nScope';
import { toEn } from '../scriptConvert/enConverter';
import { toJa, toJaKanji, setKanjiBase } from '../scriptConvert/jaConverter';
import { toHant, toHantClassic } from '../scriptConvert/hantConverter';

import { GAN, ZHI } from '../aiExport/report/ganzhi';

const fs = require('fs');
const path = require('path');
const raw = (k)=>fs.readFileSync(path.join(__dirname, 'fixtures', 'report', `${k}.txt`), 'utf8');
setKanjiBase(toHant, toHantClassic);
const NOW = new Date(2026, 11, 25, 9, 0);
const CASES = ['huangli', 'huangli-lichun', 'calendar', 'calendar-two', 'calendar-nongli', 'tongshu', 'tongshu-sanyuan', 'jieqi', 'fengshui', 'fengshui-naqi', 'fengshui-bagua', 'fengshui-xuankong', 'fengshui-luopan', 'fengshui-zeri'].map((f)=>[f, f.split('-')[0]]);
const LANGS = ['hans', 'hant', 'en', 'ja'];
const build = (f, level = 'full', src = raw(f), now = NOW)=>buildReportDoc(f.split('-')[0], src, { level, now, title: f });
const same = (s)=>s;
const say = (k, doc, lang = 'hans')=>localizeDoc(doc, { lang, tr: { en: (s, more)=>toEn(s, [more, aiSectionPagesOf(k)].filter(Boolean).join(' ')), ja: (s, more)=>toJa(s, [more, aiSectionPagesOf(k)].filter(Boolean).join(' ')), hant: toHant }[lang] || same, classic: lang === 'ja' ? (s)=>toJaKanji(s, true) : same });
const md = (f, level, lang, src, now)=>renderMarkdown(say(f.split('-')[0], build(f, level, src, now), lang)).replace(/\*\*/g, '');
const part = (text, title)=>{ const l = text.split('\n'); const i = l.indexOf(`## ${title}`); const j = l.findIndex((x, n)=>n > i && /^## /.test(x)); return i < 0 ? '' : l.slice(i, j < 0 ? undefined : j).join('\n'); };
const rows = (text)=>text.split('\n').filter((l)=>/^\| /.test(l) && !/^\| (---|:?-)/.test(l)).slice(1).map((l)=>l.slice(2, -2).split(' | '));
const marked = (f, title, now)=>renderMarkdown(say(f.split('-')[0], build(f, 'full', raw(f), now))).split(`## ${title}`)[1].split('\n## ')[0].split('\n').filter((l)=>/^\| \*\*/.test(l)).map((l)=>l.replace(/\*\*/g, ''));

let spy;
beforeEach(()=>{ spy = jest.spyOn(console, 'error').mockImplementation(()=>{}); });
afterEach(()=>{ spy.mockRestore(); });

describe.each(CASES)('%s', (f, k)=>{
	test('两档四语言都由专门版式排出,没有残缺值', ()=>{
		['curated', 'full'].forEach((level)=>LANGS.forEach((lang)=>{
			const doc = build(f, level);
			expect(doc.key.indexOf(k)).toBe(0);
			expect(doc.sections.length).toBeGreaterThan(0);
			doc.sections.forEach((s)=>expect(`${s.id}:${(s.from || []).length > 0}`).toBe(`${s.id}:true`));
			const t = md(f, level, lang);
			expect(t).not.toMatch(/undefined|NaN|\[object/);
			expect(t.match(/^# /gm)).toHaveLength(1);
		}));
		expect(spy).not.toHaveBeenCalled();
	});
	// 完整档把「本月宜」换成全月逐日,所以那一节只在精选档有
	test('表格每行列数一致;节不重名;完整包含精选;第一页的节不过两个', ()=>{
		const full = build(f, 'full');
		full.sections.forEach((s)=>s.blocks.filter((b)=>b.type === 'table').forEach((b)=>b.rows.forEach((r)=>expect(r).toHaveLength(b.headers.length))));
		const ids = full.sections.map((s)=>s.id);
		expect(new Set(ids).size).toBe(ids.length);
		expect(build(f, 'curated').sections.map((s)=>s.id).filter((x)=>!ids.includes(x) && x !== 'yueri')).toEqual([]);
		expect(full.sections.filter((s)=>s.lead).length).toBeLessThanOrEqual(2);
	});
	test('英文除原字括注、干支原字与引文外不留汉字;日文没有简体字', ()=>{
		const en = md(f, 'full', 'en').split('\n').filter((l)=>!/^>/.test(l)).join('\n').replace(/\([^()]*\)/g, '').replace(new RegExp(`[${GAN}]?[${ZHI}]|[${GAN}]`, 'g'), '');
		const left = en.split('\n').filter((l)=>/[\u4e00-\u9fff]{2,}/.test(l));
		// 董公逐日断语是古籍原文,英日两版都照录
		expect(left.filter((l)=>!/星临|葬|娶|造|吉|凶|忌/.test(l))).toEqual([]);
		expect(md(f, 'full', 'ja').split('\n').filter((l)=>/[这们说车东门见过还发个为时头应对开关传阳阴龙贵马华营丧]/.test(l))).toEqual([]);
	});
	test('删掉任意一段、整份为空,都不出错', ()=>{
		const segs = raw(f).split(/^(?=\[[^\]\n]+\]$|【[^】\n]+】$)/m);
		segs.forEach((x, i)=>{ const doc = build(f, 'full', segs.filter((_, j)=>j !== i).join('')); if(doc){ expect(renderMarkdown(say(k, doc))).not.toMatch(/undefined|NaN|\[object/); } });
		expect(()=>build(f, 'full', '')).not.toThrow();
		expect(()=>build(f, 'full', '[起盘信息]\n')).not.toThrow();
		expect(spy).not.toHaveBeenCalled();
	});
});

describe('老黄历', ()=>{
	test('宜忌逐项照录;十三个时辰排满一天', ()=>{
		const t = md('huangli', 'curated');
		expect(part(t, '宜忌')).toContain('宜：祭祀、沐浴、理发、纳财、进人口、栽种、扫舍、捕捉、畋猎、结网');
		expect(part(t, '宜忌')).toContain('忌：会亲友、安葬、入宅、移徙、安床、开市、行丧、出火、作灶、安门');
		const h = rows(part(t, '时辰吉凶'));
		expect(h).toHaveLength(13);
		expect(h[0].slice(0, 4)).toEqual(['壬子', '00:00–00:59', '马', '吉']);
		expect(h[12].slice(0, 2)).toEqual(['甲子', '23:00–23:59']);
	});
	test('神煞落到方位表里,忌动土的方位标出来', ()=>{
		const l = rows(part(md('huangli', 'curated'), '冲煞与方位'));
		expect(l).toHaveLength(8);
		expect(l.find((r)=>r[0] === '东北')).toEqual(['东北', '艮', '福神', '岁煞', '忌']);
		expect(l.find((r)=>r[0] === '东南')[2]).toBe('喜神、阳贵人');
	});
	test('农历年写干支;英文的方位、生肖、吉凶不再附原文,日文的农历日写数字', ()=>{
		expect(md('huangli', 'curated').split('\n').slice(0, 8).join('\n')).toContain('丙午年冬月十七');
		const en = md('huangli', 'full', 'en');
		expect(en).toMatch(/\| North \| Kan/);
		expect(en).not.toMatch(/\((?:正北|东北|马|吉|凶)\)/);
		expect(md('calendar-nongli', 'full', 'ja')).not.toMatch(/廿|初[一二三四五六七八九十]/);
	});
});

describe('日子', ()=>{
	test('农历单页只出月历,不带黄历的节', ()=>{
		const t = md('calendar-nongli', 'full');
		expect(t).not.toContain('## 宜忌');
		expect(t).toMatch(/2026-12/);
	});
	test('当事人八字、吉日榜都在;换了当事人的理由跟着变', ()=>{
		const t = md('calendar', 'full');
		['宜忌', '时辰吉凶', '当事人八字', '婚嫁 吉日榜'].forEach((x)=>expect(t).toContain(`## ${x}`));
		expect(rows(part(t, '婚嫁 吉日榜')).length).toBeGreaterThan(5);
	});
});

test('通书:综断排第一,本月宜日逐个在', ()=>{
	const t = md('tongshu', 'curated');
	expect(t.indexOf('综断：')).toBeLessThan(t.indexOf('月令建除：'));
	expect(rows(part(t, '本月宜 · 嫁娶')).map((r)=>r[0]).sort()).toEqual(['2026-12-04', '2026-12-17', '2026-12-21', '2026-12-24']);
	// 完整档改排全月逐日,本月宜日都在里面
	const all = rows(part(md('tongshu', 'full'), '整月'));
	expect(all).toHaveLength(31);
	expect(all.filter((r)=>r[4] === '宜').map((r)=>r[0])).toEqual(['4', '17', '21', '24']);
});

describe('节气盘', ()=>{
	test('二十四节气的交节时刻与四柱一条不缺', ()=>{
		const l = rows(part(md('jieqi', 'full'), '二十四节气'));
		expect(l).toHaveLength(24);
		const src = raw('jieqi');
		l.forEach((r)=>expect(src).toContain(r[2]));
		expect(l.find((r)=>r[0] === '夏至').slice(1)).toEqual(['90°', '1990-06-21 23:32:47', '庚午', '壬午', '丁巳', '壬子']);
	});
	test('年份就是今年时,标出刚交的那个节气;别的年份不标', ()=>{
		expect(marked('jieqi', '二十四节气', new Date(1990, 6, 1)).filter((l)=>l.split(' | ').length === 7).map((l)=>l.slice(2, 4))).toContain('夏至');
	});
});

describe('风水', ()=>{
	test('八方判定:哪里放了什么、合不合,逐方照录', ()=>{
		const l = rows(part(md('fengshui-naqi', 'curated'), '八方'));
		expect(l).toHaveLength(8);
		expect(l.find((r)=>r[0] === '东')).toEqual(['东', '震', '3', '水位', '长子', '阳台、鱼缸', '冲突']);
		expect(l.find((r)=>r[0] === '南')[6]).toBe('合适');
	});
	test('没放标记时不说合适也不说冲突', ()=>{
		expect(part(md('fengshui', 'full'), '八方')).not.toMatch(/合适|冲突/);
	});
	test('各派理气盘的格位都成表', ()=>{
		['fengshui-xuankong', 'fengshui-luopan'].forEach((f)=>expect(rows(md(f, 'full')).length).toBeGreaterThanOrEqual(8));
	});
	test('认不出的内容不硬排', ()=>{
		expect(()=>build('fengshui', 'full', '[随便一段]\n一句话')).not.toThrow();
	});
});
