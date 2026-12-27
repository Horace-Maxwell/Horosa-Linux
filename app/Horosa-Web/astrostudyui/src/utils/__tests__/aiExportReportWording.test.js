// 导出文档的措辞:择日读数的条目在英日文里读得通、口径不同的两处各写各的、成段的说明用整段译文。
import { buildReportDoc, localizeDoc, renderMarkdown } from '../aiExport/report';
import { aiSectionPagesOf } from '../aiSectionI18nScope';
import { toEn } from '../scriptConvert/enConverter';
import { toJa, toJaKanji, setKanjiBase } from '../scriptConvert/jaConverter';
import { toHant, toHantClassic } from '../scriptConvert/hantConverter';
import { PROFILES } from '../aiExport/report/profiles/registry';
import { REPORT_TERMS, reportTerm } from '../aiExport/report/terms';
import { PARKHA } from '../eastAsiaArts';
import { pairBranchRelations } from '../baziLunarLocal';
import { JINKOU_SHENSHA_DOC } from '../../components/jinkou/JinKouDoc';
import { mingGe, starOf } from '../yizhangjingLocal';

const STARS12 = Array.from({ length: 12 }, (_, i)=>starOf(i));

const fs = require('fs');
const path = require('path');
const FIX = path.join(__dirname, 'fixtures');
const read = (dir, k)=>fs.readFileSync(path.join(FIX, dir, `${k}.txt`), 'utf8');
setKanjiBase(toHant, toHantClassic);
const NOW = new Date(2026, 11, 24, 17, 0);
const CONV = { en: toEn, ja: toJa };
const trOf = (key, lang)=>{
	const c = CONV[lang];
	const scope = (more)=>[more, aiSectionPagesOf(key)].filter(Boolean).join(' ');
	return c ? Object.assign((s, more)=>c(s, scope(more)), { whole: (s, more)=>c.whole(s, scope(more)) }) : (s)=>s;
};
const say = (key, doc, lang)=>localizeDoc(doc, { lang, tr: trOf(key, lang), classic: (s)=>(lang === 'ja' ? toJaKanji(s, true) : s) });
const md = (key, src, { lang = 'hans', level = 'full', picked } = {})=>renderMarkdown(say(key, buildReportDoc(key, src, { level, picked, now: NOW, title: key }), lang)).replace(/\*\*/g, '');
const cells = (key, lang, rows)=>renderMarkdown(say(key, { key, tech: 'x', title: 'x', head: [], sections: [{ id: 'a', title: '甲', part: 'now', blocks: [{ type: 'table', headers: ['一'], rows: rows.map((x)=>[x]) }] }] }, lang)).split('\n').filter((l)=>/^\|/.test(l)).slice(2).map((l)=>l.slice(1, -1).trim());

describe('择日读数', ()=>{
	test('太乙:主将 / 客将是主客大将,算是数', ()=>{
		expect(cells('taiyizeri', 'en', ['主客大将宫·主将:8宫', '主将7·客将2·太乙数7', '将算同宫关系'])).toEqual(['Host/Guest Great General Palace · Host General: H8', 'Host General 7 · Guest General 2 · Tai Yi number 7', 'Generals and Counts Sharing a Palace']);
		expect(cells('taiyizeri', 'ja', ['主算27·客算12·定算34', '将算同宫关系'])).toEqual(['主算 27・客算 12・定算 34', '将と算の同宮関係']);
	});
	test('紫微:「不同宫」不写反', ()=>{
		expect(cells('ziweizeri', 'en', ['禄存(巳)·天马(申)不同宫'])).toEqual(['Lu Cun (Si) and Tian Ma (Shen) are not in the same palace']);
		expect(cells('ziweizeri', 'en', ['禄存(巳)·天马(巳)同宫'])[0]).toMatch(/share a palace/);
	});
	test('黄历:彭祖百忌连写的一句也认得;七政:禄主落在哪', ()=>{
		expect(cells('huanglizeri', 'en', ['百忌:甲不开仓财物耗散', '百忌:子不问卜自惹祸殃'])).toEqual(['Peng Zu taboo (day stem 甲 Jia): Do not open the granary: wealth will scatter', 'Peng Zu taboo (day branch 子 Zi): Do not consult oracles: you invite trouble']);
		expect(cells('huanglizeri', 'ja', ['百忌:甲不开仓财物耗散'])).toEqual(['百忌：甲の日は倉を開かず。財物が散る']);
		expect(cells('qizhengzeri', 'ja', ['禄主宫:子/丑'])).toEqual(['禄主の宮：子/丑']);
	});
	test('十门择日的报告在日文里都排得出来', ()=>{
		['taiyizeri', 'sanshizeri', 'ziweizeri', 'liurengzeri', 'qimenzeri', 'bazizeri', 'qizhengzeri', 'indiazeri', 'huanglizeri'].forEach((k)=>expect([k, md(k, read('report', k), { lang: 'ja' }).length > 200]).toEqual([k, true]));
	});
});

describe('起运与英日文句式', ()=>{
	test('只写到整年、不足一年', ()=>{
		expect(cells('bazi', 'en', ['出生后约3年', '出生后不足1年'])).toEqual(['About 3 years after birth', 'Less than 1 year after birth']);
		expect(cells('bazi', 'ja', ['出生后约3年', '出生后不足1年'])).toEqual(['出生後約3年', '出生後1年未満']);
	});
});

describe('西方与印度', ()=>{
	const line = (t, re)=>t.split('\n').filter((l)=>re.test(l));
	test('组合盘写出昼夜', ()=>{ expect(line(md('relative', read('report', 'relative-composite')), /^- 昼夜：[日夜]生盘/)).toHaveLength(1); });
	test('印度盘:上升旁边写中天', ()=>{
		const src = read('report', 'indiachart').replace('[起盘信息]\n', '[起盘信息]\n四轴：上升 10˚巨蟹19分；位于 金 界，天顶 2˚牡羊6分；位于 木 界，下降 10˚摩羯19分；位于 水 界，天底 2˚天秤6分；位于 土 界\n');
		expect(line(md('indiachart', src), /^- 中天：/)).toEqual(['- 中天：牡羊 2°06′']);
		expect(line(md('indiachart', read('report', 'indiachart')), /^- 中天/)).toEqual([]);   // 快照没给就不写
	});
	test('日光束下按两种容许度各判各的:不同时都写,相同时只写一次', ()=>{
		const src = read('exportSnapshot', 'astrochart');
		const t = md('astrochart', src);
		const sun = (row)=>row.split('|')[3];
		const rows = line(t.slice(t.indexOf('## 七政状态')), /^\| (水星|金星|火星|木星|土星) \|/).slice(0, 5);
		expect(rows.length).toBe(5);
		rows.forEach((r)=>expect((sun(r).match(/日光束下/g) || []).length).toBeLessThan(2));
	});
});

describe('自定义档的题头', ()=>{
	const titles = (src)=>(src.match(/^\[([^\]\n]+)\]$/gm) || []).map((x)=>x.slice(1, -1));
	const headOf = (t)=>t.split('\n## ')[0].split('\n').filter((l)=>/^- /.test(l));
	test('勾全了就与完整档一样,逐门核', ()=>{
		const keys = { 'relative-comp': 'relative', 'relative-composite': 'relative', 'relative-marks': 'relative', 'relative-timespace': 'relative', 'timelords-moving': 'timelords' };
		const bad = [];
		fs.readdirSync(path.join(FIX, 'report')).filter((f)=>!/\.private\./.test(f)).forEach((f)=>{
			const name = f.replace(/\.txt$/, '');
			const key = keys[name] || name;
			if(!keys[name] && /-/.test(name)){ return; }
			const src = read('report', name);
			const picked = titles(src);
			if(!picked.length){ return; }
			const full = headOf(md(key, src));
			const mine = headOf(md(key, src, { level: 'custom', picked }));
			const lost = full.filter((x)=>!mine.includes(x));
			if(lost.length){ bad.push(`${name}: ${lost.join(' / ')}`); }
		});
		expect(bad).toEqual([]);
	});
});

describe('成段的说明', ()=>{
	test('有整段译文的用整段译文,不逐句拼', ()=>{
		const t = md('liureng', read('exportSnapshot', 'liureng'), { lang: 'en' });
		expect(t).not.toMatch(/First transmission|Last transmission|Six Yi\b|Liu Yi/);
	});
	test('逐条列的说明并译之后仍一条一行;表头用词对', ()=>{
		const src = read('exportSnapshot', 'liureng');
		const t = md('liureng', src, { lang: 'ja' });
		expect(t.split('\n').filter((l)=>/\S.*(?:。|；|、)\s*· /.test(l))).toEqual([]);
		expect(md('liureng', src, { lang: 'en' })).toContain('| Motion |');
	});
});

test('日文报告与界面用同一种写法:神殺 / 遊都,不写「神煞」「游都」', ()=>{
	const tables = Object.values(REPORT_TERMS).concat(Object.values(PROFILES).map((p)=>(typeof p === 'function' ? p() : p).terms || {}));
	const rows = tables.reduce((a, t)=>a.concat(Object.entries(t)), []).filter(([, v])=>Array.isArray(v) && typeof v[1] === 'string');
	expect(rows.length).toBeGreaterThan(3000);
	expect(rows.filter(([, v])=>/[煞游]/.test(v[1].replace('関煞百中経', ''))).map(([k, v])=>`${k} → ${v[1]}`)).toEqual([]);
});

// 只有某些生日才露出来的字:照取值全表查,不靠抽几个人
describe('随盘变的取值,逐个都有译文', ()=>{
	const HAN = /[㐀-鿿]/;
	test('藏占:八个方位的卦、方位、五行', ()=>{
		PARKHA.forEach((x)=>{
			const src = read('report', 'dongya').replace(/^(\d+ 年 \d+ 岁\(.命\)[:：]流年八卦 )(.)\((.+?)\)([;；]出生日八卦 )(.)\((.+)\)$/m, (m, a, g, d, b)=>`${a}${x.gua}(${x.tib},${x.dir},${x.element})${b}${x.gua}(${x.tib},${x.dir},${x.element})`);
			expect(src).toContain(`流年八卦 ${x.gua}(${x.tib},${x.dir},${x.element})`);
			const en = md('dongya', src, { lang: 'en' });
			const row = en.split('\n').filter((l)=>l.includes(`) ${x.tib}, `));
			expect(row.length).toBeGreaterThan(0);
			expect(row.filter((l)=>HAN.test(l))).toEqual([]);
			expect(md('dongya', src, { lang: 'ja' })).not.toContain('风');
		});
	});
	test('算命学:三支两两相逢的每一种关系', ()=>{
		const Z = '子丑寅卯辰巳午未申酉戌亥';
		const keys = new Set();
		Array.from(Z).forEach((a)=>Array.from(Z).forEach((b)=>(pairBranchRelations(a, b) || []).forEach((x)=>keys.add(x.key))));
		expect(keys.size).toBeGreaterThan(20);
		keys.forEach((k)=>{ const t = reportTerm('dongya', 'en', `化·${k}`, (x)=>x); expect([k, !!t && !HAN.test(t)]).toEqual([k, true]); });
	});
	test('一掌经:十二时辰各三段的标题,「约」「约于」两种写法', ()=>{
		Array.from('子丑寅卯辰巳午未申酉戌亥').forEach((z)=>['初', '中', '末'].forEach((p)=>['约于01:00-01:40', '约 21:40-22:20'].forEach((r)=>{
			const t = reportTerm('yizhangjing', 'en', `${z}时${p}（${r}）`, (x)=>x);
			expect([z + p + r, !!t && !HAN.test(t)]).toEqual([z + p + r, true]);
		})));
	});
	test('金口诀:神煞表里的每一个名字', ()=>{
		const names = Object.keys(JINKOU_SHENSHA_DOC);
		expect(names.length).toBeGreaterThan(50);
		expect(names.filter((k)=>HAN.test(cells('jinkou', 'en', [k])[0] || k))).toEqual([]);
	});
	test('一掌经:命格的每一种说法;九品估同理', ()=>{
		const all = new Set();
		const each = (n, f, a = [])=>{ if(!n){ f(a); return; } STARS12.forEach((x)=>each(n - 1, f, a.concat(x))); };
		each(4, (a)=>{ const [y, m, d, t] = a; const cnt = a.reduce((o, x)=>({ ...o, [x]: (o[x] || 0) + 1 }), {}); all.add(mingGe(a, t, d, y, m, Object.keys(cnt).filter((x)=>cnt[x] > 1).map((star)=>({ star, count: cnt[star] })))); });
		expect(all.size).toBeGreaterThan(5);
		const src = read('report', 'yizhangjing');
		all.forEach((v)=>{
			const t = md('yizhangjing', src.replace(/命格：[^\s　]+/, `命格：${v}`), { lang: 'en' }).split('\n').filter((l)=>/Destiny Type/.test(l)).join(' ');
			expect([v, !!t && !HAN.test(t)]).toEqual([v, true]);
		});
	});
	test('五运六气:同化几样同现', ()=>{
		['太乙天符', '天符', '岁会', '同天符', '同岁会'].forEach((k)=>expect(HAN.test(cells('dongya', 'en', [`同化·${k}`])[0])).toBe(false));
		expect(cells('dongya', 'en', ['同化·太乙天符', '同化·岁会'])).toEqual(['Supreme Correspondence', 'Year Convergence']);
	});
	test('印占:时长的每一种写法;本命:最终定位星', ()=>{
		expect(cells('indiachart', 'en', ['时长·21时44分', '时长·3天5时', '时长·44分'])).toEqual(['21h 44m', '3d 5h', '44m']);
		expect(cells('indiachart', 'ja', ['时长·21时44分'])).toEqual(['21時間44分']);
		expect(cells('astrochart', 'en', ['最终定位星'])).toEqual(['Final Dispositor']);
	});
	test('太乙:题头的历史年号跟着界面换字形,不停在简体', ()=>{
		const src = read('report', 'taiyi').replace('历史年号：无', '历史年号：中華民國主席林森 十一年');
		expect(md('taiyi', src)).toContain('中华民国主席林森 十一年');
		expect(md('taiyi', src, { lang: 'ja' })).toContain('中華民国主席林森 十一年');
	});
	test('词表里带度号的词:快照入口把「°」统一成「˚」之后照样认得', ()=>{
		let n = 0;
		Object.keys(REPORT_TERMS).forEach((key)=>{
			Object.keys(REPORT_TERMS[key]).filter((w)=>w.indexOf('°') >= 0).forEach((w)=>{
				n += 1;
				expect(reportTerm(key, 'en', w.replace(/°/g, '˚'), (t)=>t)).toBe(reportTerm(key, 'en', w, (t)=>t));
			});
		});
		expect(n).toBeGreaterThan(2);
		expect(reportTerm('astrochart', 'en', '月亮过 27˚', (t)=>t)).toBe('Moon past 27°');
	});
});
