// 导出文档 · 印占、一掌经、演禽、东亚诸术、诸方杂术、姓名学:真实快照 × 精选 / 完整 × 四种语言。
import { buildReportDoc, localizeDoc, renderMarkdown, renderPlainText } from '../aiExport/report';
import { PROFILES } from '../aiExport/report/profiles/registry';
import { readSnapshot } from '../aiExport/report/snapshotDoc';
import { aiSectionPagesOf } from '../aiSectionI18nScope';
import { toEn } from '../scriptConvert/enConverter';
import { toJa, toJaKanji, setKanjiBase } from '../scriptConvert/jaConverter';
import { toHant, toHantClassic } from '../scriptConvert/hantConverter';
import { zhNames } from '../../components/astro/indiaChart/jyotishLines';

const fs = require('fs');
const path = require('path');
const raw = (f)=>fs.readFileSync(path.join(__dirname, 'fixtures', 'report', `${f}.txt`), 'utf8');
const NOW = new Date(2026, 11, 24, 17, 0);
const FILES = ['indiachart', 'indiachart-nv', 'yizhangjing', 'yizhangjing-nv', 'xianqin', 'xianqin-nv', 'dongya', 'dongya-nv', 'zhufang', 'zhufang-nv', 'xingming', 'xingming-fuxing', 'xingming-shoutian'];
const KEYS = ['indiachart', 'yizhangjing', 'xianqin', 'dongya', 'zhufang', 'xingming'];
const LANGS = ['hans', 'hant', 'en', 'ja'];
const keyOf = (f)=>f.split('-')[0];
beforeAll(()=>setKanjiBase(toHant, toHantClassic));

const trOf = (lang, key)=>{
	const page = aiSectionPagesOf(key) || '';
	return (s, more)=>{ const p = [more, page].filter(Boolean).join(' ') || undefined; return lang === 'en' ? toEn(s, p) : (lang === 'ja' ? toJa(s, p) : (lang === 'hant' ? toHant(s) : s)); };
};
const docOf = (key, text, level = 'full', now = NOW)=>buildReportDoc(key, text, { level, now, title: key });
const say = (key, doc, lang)=>localizeDoc(doc, { lang, tr: trOf(lang, key), classic: (s)=>(lang === 'hant' ? toHantClassic(s) : (lang === 'ja' ? toJaKanji(s, true) : s)) });
const mdText = (key, text, level, lang = 'hans', now = NOW)=>renderMarkdown(say(key, docOf(key, text, level, now), lang)).replace(/\*\*/g, '');   // 加重记号另有一条专测
const cache = {};
const md = (f, level = 'full', lang = 'hans')=>{ const k = `${f}|${level}|${lang}`; if(!cache[k]){ cache[k] = mdText(keyOf(f), raw(f), level, lang); } return cache[k]; };
const own = (key, text, level = 'full', now = NOW)=>PROFILES[key].build(readSnapshot(PROFILES[key].read ? PROFILES[key].read(text) : text), { now, level, extra: {} });
const part = (text, title)=>{ const l = text.split('\n'); const i = l.indexOf(`## ${title}`); const j = l.findIndex((x, n)=>n > i && /^## /.test(x)); return i < 0 ? '' : l.slice(i, j < 0 ? undefined : j).join('\n'); };
const titles = (text)=>text.split('\n').filter((l)=>/^## /.test(l)).map((l)=>l.slice(3));
const row = (text, head)=>(text.split('\n').filter((l)=>/^\| /.test(l)).map((l)=>l.replace(/^\| | \|$/g, '').replace(/\*\*/g, '').split(' | ')).filter((r)=>r[0] === head)[0] || []);

describe('六门共同的关', ()=>{
	test.each(FILES)('%s:两档、四种语言都排得出,没有残缺值与内部记号,标题只有一个', (f)=>{
		['curated', 'full'].forEach((level)=>LANGS.forEach((lang)=>{
			const t = md(f, level, lang);
			expect(t).not.toMatch(/undefined|NaN|\[object|null/);
			// 「行·木」这类只给译表用的前缀不许漏到成文里
			expect(t).not.toMatch(/(?:行|运|六气|曜|位|性别|姓式|权威|日名|调性|月历|Kin|节后|字数|折为|不吉)·/);
			expect(t.match(/^# /gm)).toHaveLength(1);
		}));
		expect(renderPlainText(say(keyOf(f), docOf(keyOf(f), raw(f)), 'hans')).length).toBeGreaterThan(500);
	});
	test.each(FILES)('%s:走的是专门版式,每节写明出自哪一段,表的列数一致', (f)=>{
		const doc = own(keyOf(f), raw(f));
		expect(doc.key).toBe(keyOf(f));
		const text = PROFILES[keyOf(f)].read ? PROFILES[keyOf(f)].read(raw(f)) : raw(f);
		const names = readSnapshot(text).titles;
		doc.sections.forEach((s)=>{
			expect(s.from && s.from.length).toBeTruthy();
			expect(s.from.some((n)=>names.includes(n))).toBe(true);
			// 指定栏宽的块都要留着通栏:后面没有能并排的窄块时,少了它整份排不出来
			s.blocks.forEach((b)=>[b].concat(b.en || []).forEach((x)=>expect(!x.span || x.span.split(',').includes('12')).toBe(true)));
			s.blocks.filter((b)=>b.type === 'table').forEach((b)=>b.rows.forEach((r)=>expect(r.cells || r).toHaveLength(b.headers.length)));
		});
	});
	test.each(FILES)('%s:精选的节都在完整档里,精选不比完整长', (f)=>{
		const ids = (level)=>own(keyOf(f), raw(f), level).sections.map((s)=>s.id);
		const full = ids('full');
		expect(ids('curated').filter((x)=>!full.includes(x))).toEqual([]);
		expect(md(f, 'curated').length).toBeLessThanOrEqual(md(f, 'full').length);
	});
	test.each(KEYS)('%s:认不出的内容返回 null,缺任何一段都不抛', (k)=>{
		['', 'hello', '[别的]\n甲：乙'].forEach((s)=>expect(own(k, s)).toBeNull());
		const pieces = raw(k).split(/\n(?=[[【][^\]】\n]+[\]】]\n)/);
		pieces.forEach((x, i)=>['full', 'curated'].forEach((level)=>{
			expect(()=>own(k, pieces.filter((y, j)=>j !== i).join('\n'), level)).not.toThrow();
			expect(()=>own(k, x, level)).not.toThrow();
		}));
	});
	test.each(['indiachart', 'yizhangjing', 'xianqin', 'dongya', 'zhufang'])('%s:「此刻」只跟传进来的日期走', (k)=>{
		const at = (y)=>part(mdText(k, raw(k), 'curated', 'hans', new Date(y, 5, 1, 12)), '此刻');
		expect(at(2026)).toContain('2026-06-01');
		expect(at(2031)).toContain('2031-06-01');
		expect(at(2026).replace(/2026-06-01/g, '')).not.toBe(at(2031).replace(/2031-06-01/g, ''));
	});
});

describe('印度占星', ()=>{
	test('第一页的三样:当前三级大运、行星表、九分盘都在,且按这一天算', ()=>{
		['curated', 'full'].forEach((level)=>{
			const t = md('indiachart', level);
			expect(titles(t).slice(0, 4)).toEqual(['此刻', '九曜', '十二宫', '分盘位置']);
			const now = part(t, '此刻');
			expect(now).toContain('大运：土星（2024-07-21 – 2043-07-21）');
			expect(now).toContain('小运：土星（2024-07-21 – 2027-07-25）');
			expect(now).toContain('子运：罗睺（2026-09-16 – 2027-02-28）');
			expect(row(part(t, '九曜'), '金星').join(' ')).toContain('双鱼 22°02′');
			expect(row(part(t, '九曜'), '金星').join(' ')).toContain('入旺');
			const varga = part(t, '分盘位置').split('\n').filter((l)=>/^\| /.test(l));
			const d9 = varga[0].replace(/^\| | \|$/g, '').split(' | ').indexOf('D9');
			expect(d9).toBeGreaterThan(0);
			expect(row(part(t, '分盘位置'), '木星')[d9]).toBe('水瓶');
		});
	});
	test('换一天,大运跟着换', ()=>{
		expect(part(mdText('indiachart', raw('indiachart'), 'curated', 'hans', new Date(2045, 0, 1)), '此刻')).toContain('大运：水星（2043-07-21 – 2060-07-21）');
	});
	test('黄道口径只写恒星黄道,不把「回归黄道」带进报告', ()=>{
		LANGS.slice(0, 1).forEach(()=>expect(md('indiachart')).not.toMatch(/回归黄道|Alcabitius/));
		expect(md('indiachart')).toContain('Lahiri');
	});
	test('英文用罗马字通行写法', ()=>{
		const t = md('indiachart', 'curated', 'en');
		['Nine Grahas', 'Divisional Charts (Vargas)', 'Shadbala', 'Ashtakavarga', 'Mahadasha', 'Lagna'].forEach((x)=>expect(t).toContain(x));
	});
});

describe('一掌经', ()=>{
	test('四柱四宫、命宫、十二宫齐,命宫就在十二宫第一行', ()=>{
		const t = md('yizhangjing', 'curated');
		expect(row(part(t, '四柱四宫'), '星')).toEqual(['星', '天福', '天刃', '天孤', '天厄']);
		expect(row(part(t, '命宫与十二宫'), '命宫').slice(0, 3)).toEqual(['命宫', '丑', '天厄']);
		expect(part(t, '命宫与十二宫').split('\n').filter((l)=>/^\| /.test(l))).toHaveLength(14);
	});
	test('库里繁简混写的断语,简体版全是简体、繁体版全是繁体;古本诗文只在完整档', ()=>{
		expect(md('yizhangjing')).not.toMatch(/[為與過聰貴宮]/);
		expect(md('yizhangjing', 'full', 'hant')).not.toMatch(/[为与过聪贵]/);
		expect(titles(md('yizhangjing', 'full'))).toContain('古本诗文');
		expect(titles(md('yizhangjing', 'curated'))).not.toContain('古本诗文');
	});
});

describe('软件另给的出生时刻', ()=>{
	const withBirth = (key, date, lang = 'hans')=>renderMarkdown(say(key, buildReportDoc(key, raw(key), { level: 'curated', now: NOW, title: key, extra: { birth: { date, time: '10:00', zone: '+08:00' } } }), lang));
	test.each([['yizhangjing', '1990-05-18'], ['dongya', '1990-05-18'], ['zhufang', '1990-05-18']])('%s:对得上快照才写进页头', (k, date)=>{
		expect(withBirth(k, date).split('\n## ')[0]).toContain(`${date} 10:00`);
		expect(withBirth(k, '1976-08-08')).not.toContain('1976-08-08');
	});
});

describe('演禽', ()=>{
	test('三星、十二宫大限;此刻的大限与小限由虚岁推出', ()=>{
		const t = md('xianqin', 'curated');
		expect(row(part(t, '三宫三星与格局'), '命星').slice(0, 3)).toEqual(['命星', '柳土獐', '土']);
		expect(part(t, '此刻')).toContain('大限：辰 田宅宫 轸水蚓（35–44）');
		expect(part(t, '此刻')).toContain('小限：女土蝠');
		expect(row(part(t, '十二宫与宫星'), '田宅宫')).toContain('35–44');
	});
	test('占位的「待校」「本期未算」不出', ()=>{
		FILES.filter((f)=>keyOf(f) === 'xianqin').forEach((f)=>expect(md(f)).not.toMatch(/待校|待纸本核|本期未算/));
	});
	test('二十八宿与小限各岁都在完整档', ()=>{
		const t = md('xianqin');
		expect(titles(t)).toEqual(expect.arrayContaining(['二十八宿对照', '吞啖战合规则', '大限与流年小限']));
		expect((part(t, '二十八宿对照').match(/亢金龙|柳土獐|星日马|轸水蚓/g) || []).length).toBeGreaterThanOrEqual(4);
	});
});

describe('东亚诸术', ()=>{
	test('藏历、算命学、九星、五运六气、易卦星盘各占一节', ()=>{
		expect(titles(md('dongya'))).toEqual(['此刻', '算命学与蒙古占星', '藏历与藏占', '九星气学与洛书流年', '五运六气', '易卦星盘', '计算口径']);
	});
	test('出生落的那一步气标出来;洛书按今年起排', ()=>{
		const t = md('dongya');
		expect(part(t, '五运六气')).toContain('出生落在：二运 · 二之气');
		const qi = own('dongya', raw('dongya')).sections.filter((x)=>x.id === 'yunqi')[0].blocks.filter((b)=>b.type === 'table' && b.headers[0] === '六气')[0];
		expect(qi.rows.filter((r)=>(r.cells || r).every((c)=>c && c.strong)).length).toBe(1);
		expect(part(t, '九星气学与洛书流年')).toContain('| 当年数 | 4 | 3 | 8 |');
		expect(part(t, '算命学与蒙古占星')).toContain('立夏后 12.3 日');
		expect(part(md('dongya', 'full', 'en'), 'Sanmeigaku and Mongolian Zurkhai')).toContain('12.3 days after Start of Summer');
	});
});

describe('诸方杂术', ()=>{
	test('人类图:类型、权威、角色,十三星两侧闸门,通道接哪两个中心', ()=>{
		const t = md('zhufang');
		expect(part(t, '人类图')).toContain('类型：投射者');
		expect(part(t, '人类图')).toContain('人生角色：3/5 烈士 / 异端者');
		expect(row(part(t, '人类图'), '24-61')[2]).toBe('头顶 – 脑');
		expect(row(part(t, '人类图：各星闸门'), '太阳')).toEqual(['太阳', '8.3 贡献', '30.5 渴望']);
		expect(part(t, '人类图：各星闸门').split('\n').filter((l)=>/^\| /.test(l))).toHaveLength(15);
	});
	test('开放中心 = 九中心减去有定义的,两边不重不漏', ()=>{
		FILES.filter((f)=>keyOf(f) === 'zhufang').forEach((f)=>{
			const s = part(md(f), '人类图');
			const pick = (k)=>((s.match(new RegExp(`${k}：(.+)`)) || [])[1] || '').split('、').filter(Boolean);
			const on = pick('有定义中心');
			const off = pick('开放中心');
			expect(on.length + off.length).toBe(9);
			expect(on.filter((x)=>off.includes(x))).toEqual([]);
		});
	});
	test('今日的玛雅历用同一个关联常数推出', ()=>{
		const t = md('zhufang');
		expect(row(part(t, '玛雅历与十三月亮历'), '长历')).toEqual(['长历', '12.18.17.1.7', '13.0.14.3.16']);
		const other = raw('zhufang').replace('584283', '584285');
		expect(row(part(mdText('zhufang', other, 'full'), '玛雅历与十三月亮历'), '长历')[2]).toBe('13.0.14.3.14');
	});
	test('Kin 的名字在英文、日文里是连成一个的', ()=>{
		expect(md('zhufang', 'full', 'en')).toContain('20 Yellow Resonant Sun');
		expect(md('zhufang', 'full', 'ja')).toContain('20 黄色い共振の太陽');
		expect(md('zhufang', 'full', 'en')).toContain('Projector');
	});
	test('公元前、没算出来的一段照原话出,不悄悄丢掉', ()=>{
		const t = mdText('zhufang', '[玛雅历]\n公元前日期不排玛雅历。\n[十三月亮历]\n公元前日期不排十三月亮历。\n[人类图]\n人类图未算出。\n[灵名字母]\n灵名字母未算出。', 'full');
		['公元前日期不排玛雅历', '公元前日期不排十三月亮历', '人类图未算出', '灵名字母未算出'].forEach((x)=>expect(t).toContain(x));
	});
});

describe('姓名学', ()=>{
	test('五格:数、取数、五行、吉凶、数理一行看全;三才逐条', ()=>{
		const t = md('xingming', 'curated');
		expect(row(part(t, '五格与八十一数理'), '人格').slice(0, 6)).toEqual(['人格', '13', '5 + 8', '阳火', '吉', '智略加忍耐，功业成就，富荣幸福']);
		expect(row(part(t, '五格与八十一数理'), '地格')).toContain('短命数');
		expect(part(t, '五格与八十一数理')).toContain('不吉的是地格、外格');
		expect(row(part(t, '三才配置'), '人格对地格').slice(0, 3)).toEqual(['人格对地格', '地克人', '大凶']);
	});
	test('取数一栏加起来就是那一格的数', ()=>{
		FILES.filter((f)=>keyOf(f) === 'xingming').forEach((f)=>['天格', '人格', '地格', '外格', '总格'].forEach((k)=>{
			const r = row(part(md(f), '五格与八十一数理'), k);
			if(r[2] !== '—'){ expect(r[2].split(' + ').reduce((a, x)=>a + Number(x), 0)).toBe(Number(r[1])); }
		}));
		expect(row(part(md('xingming-fuxing'), '五格与八十一数理'), '外格')[2]).toBe('15 + 8');
	});
	test('复姓、候选名比较;手填笔画与一简对多繁', ()=>{
		const t = md('xingming-fuxing');
		expect(row(part(t, '候选名比较'), '欧阳德').slice(-1)).toEqual(['四格全吉']);
		expect(part(t, '五格与八十一数理')).toContain('男命吉，女命大凶');
		const hand = part(md('xingming-shoutian'), '姓名与笔画');
		expect(hand).toContain('手填（康熙 12）');
		expect(hand).toContain('發 12 / 髮 15');
	});
	test('页码只在完整档', ()=>{
		expect(md('xingming', 'curated')).not.toMatch(/第 [\d–]+ 页/);
		expect(md('xingming', 'full')).toContain('第 142–143 页');
	});
	test('查不到笔画的字如实写出', ()=>{
		expect(mdText('xingming', '[姓名与笔画]\n姓名:张𠮷;查不到笔画的字:𠮷(请在姓名页逐字笔画里手填)', 'full')).toContain('查不到笔画的字：𠮷');
	});
});

// 英文版里除了人名、原文引诗与随附的原文,不该剩下整句中文
describe('英文、日文译全', ()=>{
	const strip = (t)=>t.replace(/（[^（）]*）|\([^()]*[一-鿿][^()]*\)/g, '');
	test.each(['indiachart', 'indiachart-nv', 'dongya', 'dongya-nv', 'zhufang', 'zhufang-nv'])('%s:英文版没有成词的中文(干支字除外)', (f)=>{
		const left = strip(md(f, 'full', 'en')).match(/[一-鿿]{3,}/g) || [];
		expect(left).toEqual([]);
	});
	test.each(['yizhangjing', 'yizhangjing-nv'])('%s:日文版的断语是日文整句,不是换了字形的中文', (f)=>{
		const t = md(f, 'curated', 'ja').split('\n').filter((l)=>!/^>/.test(l)).join('\n');
		(t.match(/[^|\n]{18,}/g) || []).filter((x)=>/[一-鿿]{12,}/.test(x)).forEach((x)=>expect(x).toMatch(/[ぁ-ん]/));
	});
	test.each(['indiachart', 'dongya', 'zhufang', 'xingming'])('%s:日文版没有简体字形', (f)=>{
		expect(md(f, 'full', 'ja')).not.toMatch(/[宫运历阳阴级龙鸟东车对时张娄轸毕]/);
	});
});

describe('印占快照的英文代号改写成名字以后', ()=>{
	test.each(['indiachart', 'indiachart-nv'])('%s:新写法与旧存档排出来是同一份报告', (f)=>{
		const old = raw(f);
		let at = '';
		const now = old.split('\n').map((l)=>{
			if(/^\[.+\]$/.test(l)){ at = l.slice(1, -1); }
			return /^(?:KP |座运·|Tajika |Jaimini 三对法|敏感点|寿命判读)/.test(at) && !/^\[/.test(l) ? zhNames(l) : l;
		}).join('\n').replace(/（bphs）/, '（昼夜起座·古典）').replace(/换接法 carry/, '换接法 进位');
		expect(now).not.toBe(old);
		expect(now).not.toMatch(/bphs|换接法 [a-z]/);
		expect(mdText('indiachart', now, 'full')).toBe(md(f, 'full'));
	});
});
