// 导出文档(utils/aiExport/report):一份快照 → 按档取舍 → 译成界面语言 → 各格式。
import { buildReportDoc, localizeDoc, renderMarkdown, renderPlainText, buildReportHtml, hasReportProfile, PAGINATOR, PAPERS } from '../aiExport/report';
import { reportTerm } from '../aiExport/report/terms';
import { ownNames, outlinePoints, mapPoint, figureMarkup } from '../aiExport/report/chartFigure';
import { fixToUnicode, unifyRadical, mergeReportPages } from '../aiExport/report/pdfMerge';
import { columnShares, buildReportDocx } from '../aiExport/report/renderDocx';
import JSZip from 'jszip';
import { REPORT_PARTS } from '../aiExport/report/profiles/parts';
import { AI_EXPORT_PRESET_SECTIONS } from '../aiExport/presets';
import { getAIExportLevelForTechnique, normalizeAIExportSettings } from '../aiExport/settingsModel';
import { makePlanner } from '../aiExport/report/layoutEngine';
import { PDFDocument, PDFName } from 'pdf-lib';
import { parse } from '@babel/parser';
import traverse from '@babel/traverse';

const fs = require('fs');
const path = require('path');
const raw = (k)=>fs.readFileSync(path.join(__dirname, 'fixtures', 'exportSnapshot', `${k}.txt`), 'utf8');
const NOW = new Date(2026, 11, 24, 17, 0);
const KEYS = ['liureng', 'bazi', 'astrochart'];
const build = (k, level, extra)=>buildReportDoc(k, raw(k), { level, now: NOW, title: k, ...(extra || {}) });
const say = (doc, lang)=>localizeDoc(doc, { lang, tr: (s)=>s, classic: (s)=>s });
const md = (k, level, lang = 'hans')=>renderMarkdown(say(build(k, level), lang)).replace(/\*\*/g, '');   // 加重记号另有一条专测
const part = (text, title)=>{ const l = text.split('\n'); const i = l.indexOf(`## ${title}`); const j = l.findIndex((x, n)=>n > i && /^## /.test(x)); return i < 0 ? '' : l.slice(i, j < 0 ? undefined : j).join('\n'); };

describe('三门有专门版式的技法', ()=>{
	test.each(KEYS)('%s:题头只出一次,没有网址与格式编号;没有残缺值', (k)=>{
		['curated', 'full'].forEach((level)=>{
			const t = md(k, level);
			expect(t).not.toMatch(/undefined|NaN|\[object|null/);
			expect(t).not.toMatch(/https?:|horosa-ai-export|页面: /);
			expect(t.match(/^# /gm)).toHaveLength(1);
			expect(t).toMatch(/^- (时刻|出生)：1990-05-18 10:00 \(UTC\+8\)$/m);
		});
	});
	test.each(KEYS)('%s:完整包含精选的每一段,而且更多', (k)=>{
		const ids = (level)=>build(k, level).sections.map((s)=>s.id);
		// 完整档里「近年流年」并进全部流年,「七政状态」等并进档案表,各由后者代替
		const into = { liunian: 'liunian2' };
		const a = ids('curated').map((x)=>into[x] || x);
		const b = ids('full');
		expect(a.filter((x)=>!b.includes(x))).toEqual([]);
		expect(b.length).toBeGreaterThan(a.length);
	});
	test.each(KEYS)('%s:每张表每行列数一致,没有整列空着的列', (k)=>{
		say(build(k, 'full'), 'hans').sections.forEach((s)=>s.blocks.filter((b)=>b.type === 'table').forEach((b)=>{
			b.rows.forEach((r)=>expect(r).toHaveLength(b.headers.length));
			expect(b.headers.length).toBeLessThanOrEqual(14);
		}));
	});
	test('六壬:三传、四课、天地盘一行一宫;神煞归到各宫;从革格的取象在', ()=>{
		const t = md('liureng', 'curated');
		expect(part(t, '三传').split('\n').filter((l)=>/^\| [初中末]传 \|/.test(l)).map((l)=>l.split(' | ')[1])).toEqual(['酉金', '丑土', '巳火']);
		expect(part(t, '四课').split('\n').filter((l)=>/^\| 第.课/.test(l)).map((l)=>l.split(' | ')[1])).toEqual(['巳火', '酉金', '亥水', '卯木']);
		expect(part(t, '天地盘').split('\n').filter((l)=>/^\| [子丑寅卯辰巳午未申酉戌亥] \|/.test(l))).toHaveLength(12);
		expect(t).toContain('从革格 · 全局·金（变动、革故从新、刑伤）');
	});
	test('完整档写齐取法与口径', ()=>{
		const l = md('liureng', 'full');
		expect(l).toContain('- 十二盘式：顺三合式 · 前四');
		expect(part(l, '取象').split('\n').filter((x)=>/^### /.test(x))).toEqual(['### 类象']);
		expect(part(l, '取象')).toContain('| 酉金 | 从魁 | 初传、第二课上 |');
		const z = md('bazi', 'full');
		expect(part(z, '五行力量与日主强弱')).toContain('- 得令：失令 · 月令囚（-20）');
		expect(part(z, '计算口径')).toContain('- 成败判定：按透干十神');
		const n = md('astrochart', 'full');
		expect(part(n, '显赫程度')).toContain('- 主宰主星：金星');
		expect(part(n, '计算口径')).toContain('- 主宰光体：太阳 2、月亮 1、有利宫 (10)、区分得体、庙主 金星、界主 土星');
	});
	test('原文里的注一律写「注：」', ()=>{
		expect(md('liureng', 'full')).not.toMatch(/^> (?!局|增).注：/m);
	});
	test('六壬:一传兼两种遁干各占一行;年命入课传、命上空亡写出;「太阳…；太阴…」是一句,不拆', ()=>{
		const cast = (from, to)=>renderMarkdown(say(buildReportDoc('liureng', raw('liureng').replace(from, to), { level: 'full', now: NOW, title: 'x' }), 'hans'));
		const dun = cast(/^\[遁干特殊\]\n.*$/m, '[遁干特殊]\n中传酉遁丁（遁鬼、遁丁）：暗鬼——藏于支下之官鬼，防暗中之险、隐忧；丁马——遁出丁，主动、信息、奔走');
		expect(dun).toMatch(/\| 遁鬼 · 暗鬼 \| 中传 丁酉 \| 藏于支下之官鬼/);
		expect(dun).toMatch(/\| 遁丁 · 丁马 \| 中传 丁酉 \| 遁出丁/);
		const ming = cast(/^\[年命上神\]\n.*$/m, '[年命上神]\n本命午——午已入课传——以身应之、重参，上神辰（旬空），命上神空亡——一生无成');
		expect(ming).toMatch(/^- 本命：午 · 上神 .+ · 已入课传$/m);
		const xiu = cast(/^依据：(?=.)(.*)$/m, '依据：日月入主位：太阳丑；太阴申；斗罡入局：发用');
		expect(xiu).toContain('日月入主位：太阳丑；太阴申');
	});
	test('八字:杂格与变格拆成一行一格,判定与破因同格', ()=>{
		const src = raw('bazi').replace(/^成败：/m, '疑似变格（需复核）：\n· 化气·丁壬合化木（日干合月干·化神当令）→ 若成立用生扶木、忌克泄木；化神当令近真化。\n杂格（正格优先）：\n· 合禄格【假·寅冲申、丙伤庚】（癸日庚申时·时禄暗合官星）：忌寅冲申。\n· 日贵格（日坐天乙（丁亥））：忌刑冲破害、空亡。\n成败：');
		const t = renderMarkdown(say(buildReportDoc('bazi', src, { level: 'curated', now: NOW, title: 'x' }), 'hans'));
		expect(t).toContain('| 化气 · 丁壬合化木 | 日干合月干·化神当令 | 生扶木 | 克泄木 | 化神当令近真化。 |');
		expect(t).toContain('| 合禄格 | 假 · 寅冲申、丙伤庚 | 癸日庚申时·时禄暗合官星 | 忌寅冲申。 |');
		expect(t).toContain('| 日贵格 | — | 日坐天乙（丁亥） | 忌刑冲破害、空亡。 |');
	});
	test('八字:四柱表就是盘,不另放图', ()=>{
		expect(build('bazi', 'curated').ownChart).toBe(true);
	});
});

describe('本命星盘以古典为主', ()=>{
	const t = md('astrochart', 'curated');
	test('主页右栏的项目都在精选里', ()=>{
		['两光与月相', '行星', '十二宫', '七政状态', '各度主星', '力量与吉凶', '接纳与互容', '围攻与夹辅', '优势位置与宰制', '相位', '古典格局', '各事主星', '寿命格局', '显赫程度', '气质与分布', '希腊点', '恒星', '旬与埃及历', '身体部位', '盘面细节', '行星落座描述']
			.forEach((h)=>expect(`${h}:${part(t, h).length > 20}`).toBe(`${h}:true`));
	});
	test('古典格局:龙脉、先验权力、主宰循环、心性、智识、职业、行事、后天凶星一项不少;接纳方向是「尊贵所在的一方接纳另一方」', ()=>{
		const g = part(t, '古典格局');
		['龙脉', '先验权力', '主宰循环', '心性（月）', '智识（水）', '职业（月第一西没）', '行事（日第一西没）', '后天凶星', '上升宿'].forEach((k)=>expect(g).toContain(`- ${k}：`));
		expect(g).toContain('木星接纳月亮（8·12）');
		expect(g).toContain('主宰循环：终极 土星；环 木星 → 月亮 无情');
		expect(g).toContain('心性（月）：双鱼 · 二体宫 · 主星 木星 擢升');
	});
	test('互容与接纳标出有情无情', ()=>{
		const g = part(t, '接纳与互容');
		expect(g).toMatch(/\| 互容 \| 太阳 与 金星 \|.*\| 有情 · 世俗纯粹 \|/);
		expect(g).toMatch(/\| 接纳 \| 木星 纳 月亮 \| 本垣 \| 无情 \|/);
	});
	test('汇合的恒星一颗不少,位置与误差都写出;坐标带视高度;行星状态与命主受克不丢', ()=>{
		const src = raw('astrochart').split('\n');
		const from = src.indexOf('◆ 汇合恒星');
		const names = src.slice(from + 1, src.findIndex((l, i)=>i > from && /^\[/.test(l))).map((l)=>l.match(/^([^：|]+)：-?\d+[°˚]/)).filter(Boolean).map((m)=>m[1]);
		expect(names.length).toBeGreaterThan(3);
		const g = part(t, '恒星');
		names.forEach((n)=>expect(g).toContain(`| ${n} |`));
		expect(g).toMatch(/\| 合 \| [^|]+ \| .. \d+°\d\d′ \| \d+°\d\d′ \|/);
		expect(part(md('astrochart', 'full'), '天文坐标与速度')).toMatch(/\| 地平高度 \| 视高度 \| 地平方位 \|/);
		expect(part(t, '七政状态')).toMatch(/、(东出|西入) \|/);
		if(src.some((l)=>/^生命主受克：/.test(l))){ expect(part(t, '寿命格局')).toMatch(/- 生命主受克：(火星|土星)·(合|刑|冲)/); }
	});
	test('快照里的度号有「°」有「˚」,哪一种都认:同一份换成另一种,排出来一字不差', ()=>{
		const both = (to)=>renderMarkdown(say(buildReportDoc('astrochart', raw('astrochart').replace(/[°˚]/g, to), { level: 'full', now: NOW, title: 'x' }), 'hans'));
		expect(both('°')).toBe(both('˚'));
	});
	test('关掉「星曜宫位 / 主宰宫」就不出那两列', ()=>{
		const head = (extra)=>part(renderMarkdown(say(build('astrochart', 'curated', { extra }), 'hans')), '行星').split('\n').find((l)=>/^\| 星 /.test(l));
		expect(head({ showHouse: 1, showRuler: 1 })).toBe('| 星 | 位置 | 宫 | 主宰宫（整宫） | 本质尊贵 | 得分 | 运动 |');
		expect(head({ showHouse: 0, showRuler: 0 })).toBe('| 星 | 位置 | 本质尊贵 | 得分 | 运动 |');
	});
});

describe('自定义档:勾哪几段就出哪几节', ()=>{
	const pick = (k, picked)=>build(k, 'custom', { picked });
	test.each(KEYS)('%s:报告的每一节都登记了来处,可勾的每一段都勾得出东西', (k)=>{
		const map = REPORT_PARTS[k];
		build(k, 'full').sections.forEach((s)=>expect(`${s.id}:${(map.sections[s.id] || []).length > 0}`).toBe(`${s.id}:true`));
		const known = new Set([].concat(...Object.values(map.sections), ...Object.values(map.head), ['起盘信息']));
		AI_EXPORT_PRESET_SECTIONS[k].forEach((t)=>expect(`${t}:${known.has(t)}`).toBe(`${t}:true`));
		expect([...known].filter((t)=>!AI_EXPORT_PRESET_SECTIONS[k].includes(t))).toEqual([]);
	});
	test('只出勾中的节;没勾起盘信息就没有时间地点;每节与完整档里的一字不差', ()=>{
		const full = build('astrochart', 'full');
		const d = pick('astrochart', ['相位', '埃及历']);
		expect(d.sections.map((s)=>s.id).sort()).toEqual(['xiangwei', 'xingzuoxiangwei', 'xun', 'youshi']);
		expect(d.head).toEqual([]);
		d.sections.forEach((s)=>expect(s).toEqual(full.sections.find((x)=>x.id === s.id)));
		expect(pick('astrochart', ['起盘信息']).head).toEqual(full.head);
		expect(pick('liureng', ['年命上神', '四课']).head.map((x)=>x.k)).toEqual(['本命', '行年'].filter((x)=>build('liureng', 'full').head.some((y)=>y.k === x)));
	});
});

describe('复制给 AI 与导出文件各用各的内容档', ()=>{
	test('缺省:复制 = 精选,文件 = 完整;单独选过的只管自己那一边', ()=>{
		const at = (settings, k = 'bazi')=>['copy', 'file'].map((use)=>getAIExportLevelForTechnique(k, normalizeAIExportSettings(settings), use));
		expect(at(null)).toEqual(['curated', 'full']);
		expect(at({ version: 99, prefs: { level: 'full', fileLevel: 'curated' } })).toEqual(['full', 'curated']);
		expect(at({ version: 99, levels: { bazi: 'full' } })).toEqual(['full', 'full']);
		expect(at({ version: 99, fileLevels: { bazi: 'custom' }, levels: { bazi: 'curated' }, sections: { bazi: ['四柱与三元'] } })).toEqual(['curated', 'custom']);
		// 旧存档只有勾选:两边都照勾选
		expect(at({ version: 99, sections: { bazi: ['四柱与三元'] } })).toEqual(['custom', 'custom']);
	});
});

describe('主页「格局速览」里不成立的几项也写明', ()=>{
	test('古典格局末行列出未见的几项,四种语言都有名字', ()=>{
		expect(part(renderMarkdown(say(build('astrochart', 'curated'), 'hans')), '古典格局')).toContain('- 未见：围攻、围荣、围耀、孤月独明');
		expect(renderMarkdown(say(build('astrochart', 'curated'), 'en'))).toMatch(/None found: Besieged, Enclosed \(honou?r\), Enclosed \(nobility\), Lone Moon/);
	});
});

describe('中文写开', ()=>{
	const zh = (s, key = 'astrochart')=>localizeDoc({ key, title: 'x', tech: '', head: [], sections: [{ id: 'a', title: 'x', blocks: [{ type: 'p', text: { k: 'text', v: s } }] }] }, { lang: 'hans', tr: (x)=>x, classic: (x)=>x }).sections[0].blocks[0].text;
	test.each([
		['龙截 土（摩羯·6宫·主6/7宫）', '龙截 土星（摩羯、第 6 宫、主宰第 6、7 宫）'],
		['非强吉·巨蟹·旺·照耀3星（水、日、金）', '非强吉；巨蟹（擢升）；照耀 3 星（水星、太阳、金星）'],
		['T 三角（金·木·海，顶点金）；同座群星（土·天·海）', 'T 三角（金星、木星、海王星；顶点 金星）；同座群星（土星、天王星、海王星）'],
		['日10宫✓ / 月7宫✓（有用宫·角宫加权·不被围攻）', '太阳第 10 宫✓ / 月亮第 7 宫✓（有用宫、角宫加权、不被围攻）'],
		['福点10宫·角宫✓　主星·平', '福点第 10 宫，角宫✓；主星平'],
		['福点10宫 / 精神点4宫✓ / 根基点6宫 / 擢升点11宫✓', '福点第 10 宫 / 精神点第 4 宫✓ / 根基点第 6 宫 / 擢升点第 11 宫✓'],
		['热5 冷6 干4 湿7', '热 5、冷 6、干 4、湿 7'],
		['东3 西4 地平上6 地平下1', '东 3、西 4、地平上 6、地平下 1'],
		['非投射、第4宫非释放位', '非投射、第 4 宫非释放位'],
		['望月(冲)', '望月（冲）'],
		['1990-05-18 10:00 (UTC+8)', '1990-05-18 10:00 (UTC+8)'],
		['土星 刑 天顶 26°', '土星 刑 中天 26°'],
	])('%s', (a, b)=>expect(zh(a)).toBe(b));
	test('别的技法只统一括号,不动字', ()=>expect(zh('癸(水)克制丁，日10宫', 'bazi')).toBe('癸（水）克制丁，日10宫'));
	test('寿数修正成一张表:星名写全,年数带正负号', ()=>{
		const t = part(renderMarkdown(say(build('astrochart', 'curated'), 'hans')), '寿命格局');
		expect(t).toMatch(/\| 寿数修正 \| 相位 \| 性质 \| 年数 \|/);
		expect(t).not.toMatch(/Δ|benefic|malefic/);
	});
});

describe('注释段', ()=>{
	const src = '[星与虚点释义]\n【星释义】\n### 金牛\n### 金牛座（大梁）——我有\n### 性质\n入庙：金星；擢升：月亮\n==\n### 征象\n享受和拥有。\n\n### 太阳\n太阳——"只有我"\n### 性质\n阴阳：阳性\n### 征象\n父亲。\n[相位释义]\n【相位释义】\n### 60˚\n六合（60˚）\n[行星释义]\n【星释义】\n### 天王星\n电。';
	test('同名的组并成一节,名目是小标题,性质 / 征象是行首小题,分隔线不出现', ()=>{
		const t = renderMarkdown(say(build('astrochart', 'curated', { notes: src }), 'hans'));
		const g = part(t, '星释义');
		expect(g.split('\n').filter((l)=>/^### /.test(l))).toEqual(['### 金牛座（大梁）——我有', '### 太阳', '### 天王星']);
		expect(g).toContain('**性质**\n\n- 入庙：金星；擢升：月亮\n\n**征象**\n\n- 享受和拥有。');
		expect(t).not.toMatch(/^=+$/m);
		expect(t.match(/^## 星释义$/gm)).toHaveLength(1);
	});
	test('度号译完才统一:查译文时用的是原文', ()=>{
		const asked = [];
		const t = renderMarkdown(localizeDoc(build('astrochart', 'curated', { notes: src }), { lang: 'en', tr: (s)=>{ asked.push(s); return s; }, classic: (s)=>s }));
		expect(asked).toContain('六合（60˚）');
		expect(t).toContain('六合（60°）');
	});
});

describe('通用版式与自定义', ()=>{
	test('没有专门版式的技法、自定义档都照正文原样排', ()=>{
		expect(hasReportProfile('no_such_technique')).toBe(false);
		const text = '[起盘信息]\n性别：男\n\n[宫位总览]\n| 宫 | 星 |\n| --- | --- |\n| 命宫 | 紫微 |';
		const t = renderMarkdown(say(buildReportDoc('no_such_technique', text, { title: '紫微斗数' }), 'hans'));
		expect(t).toContain('# 紫微斗数');
		expect(t).toContain('- 性别：男');
		expect(t).toContain('| 命宫 | 紫微 |');
		expect(renderMarkdown(say(buildReportDoc('bazi', text, { level: 'custom', title: '八字' }), 'hans'))).toContain('| 命宫 | 紫微 |');
	});
	test('专门版式排不出来(缺段、快照写法变了、出错)就退回通用版式,一段不丢', ()=>{
		const quiet = jest.spyOn(console, 'error').mockImplementation(()=>{});
		['ziwei', 'qimen', 'sixyao', 'liureng', 'bazi', 'astrochart'].forEach((key)=>{
			const t = renderMarkdown(say(buildReportDoc(key, '[从没见过的段]\n某项：某值三千', { title: '甲' , level: 'full' }), 'hans'));
			expect(t).toContain('某值三千');
		});
		quiet.mockRestore();
	});
	test('附加段放在最后;题头前可加提醒', ()=>{
		const t = renderMarkdown(say(build('bazi', 'curated', { appendix: '[命主实况]\n职业：木工', headNotes: [{ k: '生辰', v: '时辰不详' }] }), 'hans'));
		expect(t.trim().split('\n').pop()).toBe('- 职业：木工');
		expect(t.split('\n')[2]).toBe('- 生辰：时辰不详');
	});
	test('空快照排不出来就交回空', ()=>{
		expect(buildReportDoc('liureng', '', { now: NOW })).toBe(null);
	});
});

describe('各语言的写法', ()=>{
	test('干支:英文带拼音,中文日文照写;星座度数与宫位按语言', ()=>{
		expect(md('liureng', 'curated', 'en')).toContain(': 庚午 Geng Wu (year) 辛巳 Xin Si (month) 癸未 Gui Wei (day) 丁巳 Ding Si (hour)');
		const en = md('astrochart', 'curated', 'en');
		expect(en).toMatch(/\| 太阳 \| 26°53′ Taurus \| 10 \|/);
		expect(en).toContain('木星 receives 月亮 (8·12)');
		const ja = md('astrochart', 'curated', 'ja');
		expect(ja).toMatch(/牡牛座 26°53′ · 第10ハウス/);
		expect(ja).toContain('木星が月亮を受ける（8·12）');
		expect(ja).not.toMatch(/第\d+宮/);
	});
	test('注文先按整段找译文,找不到才逐行;十二长生的「死」与旺衰的「死」分开译', ()=>{
		const doc = { key: 'liureng', title: 't', sections: [{ id: 's', title: 's', blocks: [{ type: 'quote', lines: ['甲乙', '丙丁', '', '戊己'] }, { type: 'kvs', items: [{ k: '甲', v: { k: 'stage', v: '死' } }, { k: '乙', v: '死' }] }] }] };
		const tr = (x)=>({ '甲乙 丙丁': 'first two lines' }[x] || x);
		const out = localizeDoc(doc, { lang: 'en', tr, classic: (x)=>x }).sections[0].blocks;
		expect(out[0].lines).toEqual(['first two lines', '', '戊己']);
		expect(out[1].items.map((x)=>x.v.t)).toEqual(['Si (Death)', 'Dead']);
	});
	test('多张真盘里见过的句子,英文日文都译得出来', ()=>{
		const t = (l, k)=>(s)=>({ 白羊: l === 'en' ? 'Aries' : '牡羊', 日光束下: 'under the beams' }[s] || reportTerm(k, l, s, (x)=>x) || s);
		const say2 = (k, s)=>['en', 'ja'].map((l)=>reportTerm(k, l, s, t(l, k)));
		[['liureng', '中传与末传比和'], ['liureng', '支上神空亡'], ['liureng', '已入课传'], ['bazi', '年支子(禄刃)、时支未(本气库)（+90）'], ['bazi', '戌未相刑（丑戌未三刑之二支）'], ['bazi', '年月日戊甲庚（甲戊庚）乱布——甲戊庚以顺为贵，逆者福慢，乱者不寿'],
			['astrochart', '日光束下（距日12.1°）·昏星初没'], ['astrochart', '出界+3.78°（远行）'], ['astrochart', '金（遥光·护土侧·弱），水（以身作盾·护火侧·强）'], ['astrochart', '强吉·白羊·照耀3星（月、水、火）'], ['astrochart', '第27旬·星认定 猎户 Saḥ 之肩臂']]
			.forEach(([k, s])=>say2(k, s).forEach((x, i)=>expect([s, x || '没译', /没译/.test(x || '没译') || (i ? /[这们说东车为时发]/ : /[\u4e00-\u9fff]{2,}/).test(`${x}`.replace(/[甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥]/g, ''))]).toEqual([s, x, false])));
		expect(reportTerm('astrochart', 'ja', '强吉·白羊·照耀3星（月、水、火）', t('ja', 'astrochart'))).toContain('牡羊座');
	});
	test('报告词表:句式里带的数一个不丢', ()=>{
		const t = (s)=>({ 月亮: 'Moon', 木星: 'Jupiter' }[s] || s);
		expect(reportTerm('astrochart', 'en', '月亮与木星互容（8·12）', t)).toBe('Moon in mutual reception with Jupiter (8·12)');
		expect(reportTerm('astrochart', 'en', '龙拥（七星聚一侧（夜限））', t)).toBe('all seven planets on one side of the nodes (night chart)');
		expect(reportTerm('astrochart', 'hans', '月亮', t)).toBe(null);
	});
});

describe('网页版面(交给壳里的排版引擎)', ()=>{
	const doc = say(build('astrochart', 'curated'), 'hans');
	const html = buildReportHtml(doc, { paper: 'letter', brand: '星阙', foot: '1990-05-18 10:00' });
	test('不带脚本、不联网;纸张与页眉页脚在', ()=>{
		expect(html).not.toMatch(/<script/i);
		expect(html).toContain("default-src 'none'");
		expect(html).toContain(`width:${PAPERS.letter.w}px`);
		expect(html).toContain('data-foot="1990-05-18 10:00"');
	});
	test('分页脚本是合法的一段,交回页数与书签', ()=>{
		// eslint-disable-next-line no-new-func
		expect(()=>new Function(`return ${PAGINATOR}`)).not.toThrow();
		expect(PAGINATOR).toMatch(/JSON\.stringify\(\{\s*pages:/);
	});
	test('分页脚本自成一体:送进网页视图后不引用任何外面的名字,也不用旧引擎不认的写法', ()=>{
		const seen = [];
		traverse(parse(PAGINATOR), { Program(p){ seen.push(...Object.keys(p.scope.globals)); } });
		expect(seen.filter((x)=>!['document', 'window', 'getComputedStyle', 'Math', 'JSON', 'Object', 'Array', 'Number', 'Boolean', 'Infinity', 'parseFloat', 'undefined'].includes(x))).toEqual([]);
		expect(PAGINATOR).not.toMatch(/=>|\?\.|\?\?|\(\?<[=!]/);
	});
	test('拼版:每一块恰好排一次;盘面类没排完,细目不插到前面', ()=>{
		const H = { 4: 300, 5: 260, 6: 220, 7: 200, 8: 190, 12: 150 };
		const mods = ['chart', 'chart', 'chart', 'chart', 'relation', 'detail', 'detail', 'source'].map((x, i)=>({ i, kind: 'block', part: x, h: { ...H }, slack: { 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 12: 0 }, split: false, rows: 0 }));
		const plan = makePlanner(mods, 900, 1000, 13).plan(mods.map((m)=>m.i), 0, 0).filter((q)=>q.b);
		const order = [].concat(...plan.map((q)=>[].concat(...q.b.c)));
		expect(order.slice().sort()).toEqual(mods.map((m)=>m.i));
		expect([].concat(...plan[0].b.c).every((i)=>i < 5)).toBe(true);
	});
	test('拼版:细目多、又有标了「放首页」的,每一块也恰好排一次', ()=>{
		let seed = 1;
		const rnd = ()=>{ seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
		for(let n = 0; n < 20; n += 1){
			const mods = Array.from({ length: 14 }, (_, i)=>{
				const tall = 100 + rnd() * 400;
				const h = { 12: tall };
				const slack = { 12: rnd() * 0.5 };
				[8, 7, 6, 5, 4].forEach((k)=>{ if(rnd() < 0.8){ h[k] = tall * 12 / k * (0.7 + rnd() * 0.3); slack[k] = rnd() * 0.4; } });
				return { i, kind: 'block', part: rnd() < 0.6 ? 'detail' : '', lead: rnd() < 0.3, h, slack, split: rnd() < 0.5, rows: Math.floor(rnd() * 40), wide: tall };
			});
			const plan = makePlanner(mods, 900, 1000, 13).plan(mods.map((m)=>m.i), 0, 0).filter((q)=>q.b);
			expect([].concat(...plan.map((q)=>[].concat(...q.b.c))).sort((x, y)=>x - y)).toEqual(mods.map((m)=>m.i));
		}
	});
	test('表与键值都直接放在块里,块没有左右内边距:排版引擎拿栏宽当它们的宽', ()=>{
		const dir = path.join(__dirname, 'fixtures', 'report');
		const names = fs.readdirSync(dir).filter((x)=>/\.txt$/.test(x) && !/\.private\./.test(x));
		let seen = 0;
		names.forEach((x)=>{
			const d = buildReportDoc(x.split(/[-.]/)[0], fs.readFileSync(path.join(dir, x), 'utf8'), { level: 'full', now: NOW, title: x });
			if(!d){ return; }
			const page = new DOMParser().parseFromString(buildReportHtml(say(d, 'hans'), { paged: true }), 'text/html');
			page.querySelectorAll('#src .m:not([data-kind="fig"]) table, #src .m:not([data-kind="fig"]) .kvs').forEach((e)=>{ seen += 1; expect(e.parentNode.classList.contains('m')).toBe(true); });
			expect(page.querySelector('style').textContent).not.toMatch(/(^|[},\n])\.m\{[^}]*(padding|border)/);
		});
		expect(seen).toBeGreaterThan(500);
	});
	test('用户的字进版面先转义', ()=>{
		expect(buildReportHtml({ ...doc, subject: '<img src=x onerror=1>' }, {})).not.toContain('<img src=x');
	});
	test('纯文本:列按字宽对齐,不带 Markdown 记号', ()=>{
		const t = renderPlainText(doc);
		expect(t).not.toMatch(/^#|^\| |\*\*/m);
		expect(t.split('\n')[0]).toBe('本命星盘');
	});
});

describe('盘图整幅收进来', ()=>{
	const NS = 'http://www.w3.org/2000/svg';
	const el = (tag, attrs)=>{ const n = document.createElementNS(NS, tag); Object.keys(attrs).forEach((k)=>n.setAttribute(k, attrs[k])); return n; };
	test('圆取线上的点,转过角度也不多占地方', ()=>{
		const p = outlinePoints(el('circle', { cx: 10, cy: 20, r: 100, 'stroke-width': 0 }));
		p.forEach((q)=>expect(Math.hypot(q.x - 10, q.y - 20)).toBeLessThan(101.5));
		const a = Math.PI / 4;
		const m = { a: Math.cos(a), b: Math.sin(a), c: -Math.sin(a), d: Math.cos(a), e: 0, f: 0 };
		const c = mapPoint(m, { x: 10, y: 20 });
		p.map((q)=>mapPoint(m, q)).forEach((q)=>expect(Math.hypot(q.x - c.x, q.y - c.y)).toBeLessThan(101.5));
	});
	test('空的文字节点不算画了东西', ()=>{
		const t = el('text', {});
		t.getBBox = ()=>({ x: 0, y: 0, width: 0, height: 0 });
		expect(outlinePoints(t)).toEqual([]);
	});
	test('图自带的类名换成自己的,不碰正文样式', ()=>{
		const v = ownNames({ html: '<svg class="l0 ls"><g class="lp"/></svg>', css: '.l0{fill:red}\n.ls{fill:none}\n.lp{stroke:blue}' });
		expect(v.html).toBe('<svg class="cf-l0 cf-ls"><g class="cf-lp"/></svg>');
		expect(v.css).toBe('.cf-l0{fill:red}\n.cf-ls{fill:none}\n.cf-lp{stroke:blue}');
	});
	test('等比放进版面,不超过给定宽高', ()=>{
		const h = figureMarkup({ html: '<svg/>', css: '', w: 1000, h: 500, svg: true }, { maxW: 600, maxH: 560 }).html;
		expect(h).toContain('width:600px;height:300px');
		expect(figureMarkup(null)).toBe(null);
	});
});

describe('PDF 合并与 Word', ()=>{
	test('部首区的字还原成常用字,才搜得到', ()=>{
		expect(unifyRadical('⾦')).toBe('金');
		expect(fixToUnicode('<0041> <2F0B>')).toBe('<0041> <516b>');
		expect(fixToUnicode('<0041> <516B>')).toBe(null);
	});
	test('逐页合成一份:纸张、标题、语言、书签', async ()=>{
		const one = await PDFDocument.create();
		one.addPage([794, 1123]);
		const b64 = Buffer.from(await one.save()).toString('base64');
		const blob = await mergeReportPages([b64, b64], { title: '八字命盘', lang: 'zh-Hans', marks: [{ t: '四柱', p: 1 }], size: [595.28, 841.89] });
		const buf = await new Promise((ok)=>{ const r = new FileReader(); r.onload = ()=>ok(r.result); r.readAsArrayBuffer(blob); });
		const pdf = await PDFDocument.load(buf);
		expect(pdf.getPageCount()).toBe(2);
		expect(pdf.getPage(0).getSize().width).toBeCloseTo(595.28, 1);
		expect(pdf.getTitle()).toBe('八字命盘');
		expect(pdf.catalog.get(PDFName.of('Outlines'))).toBeTruthy();
	});
	test('Word 列宽:短列先给足不折行,长列分剩下的', ()=>{
		const long = { t: 'エッセンシャル・ディグニティ、'.repeat(6) };
		const w = columnShares(['位置', '説明', '備考'], [[{ t: '牡牛座 26°53′' }, long, long]], null, 104).map((x)=>x * 104);
		expect(w[0]).toBeGreaterThanOrEqual(13);
		expect(Math.abs(w[1] - w[2])).toBeLessThan(1);
	});
	test('Word 列宽:每列至少放得下最长的一个词,合计为一', ()=>{
		const s = columnShares(['A', 'B'], [[{ t: 'Constellations' }, { t: 'x '.repeat(200) }]]);
		expect(s.reduce((a, b)=>a + b, 0)).toBeCloseTo(1, 6);
		expect(s[0]).toBeGreaterThan(14 / 104);
	});
	test.each(KEYS)('%s:Word 排得出来', async (k)=>{
		const blob = await buildReportDocx(say(build(k, 'curated'), 'hans'), { paper: 'a4', brand: '星阙' });
		expect(blob.size).toBeGreaterThan(5000);
	});
	test('Word 里每个标题与小标题都在,小标题跟着自己那张表(分栏时收进表头)', async ()=>{
		const doc = say(build('astrochart', 'full'), 'hans');
		const blob = await buildReportDocx(doc, { paper: 'a4', brand: '星阙' });
		const buf = await new Promise((ok, bad)=>{ const r = new FileReader(); r.onload = ()=>ok(r.result); r.onerror = bad; r.readAsArrayBuffer(blob); });
		const xml = await (await JSZip.loadAsync(buf)).file('word/document.xml').async('string');
		const text = xml.replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '').split('\n');
		const heads = [].concat(...doc.sections.filter((x)=>x.on !== 'text').map((x)=>[x.title].concat(x.blocks.filter((b)=>b.type === 'subhead' && b.on !== 'text').map((b)=>b.text)))).filter(Boolean);
		expect(heads.length).toBeGreaterThan(12);
		expect(heads.filter((h)=>!text.includes(h))).toEqual([]);
		expect((xml.match(/<w:tblHeader\/>(?:(?!<\/w:tr>)[\s\S])*?Heading2/g) || []).length).toBeGreaterThan(0);
	});
	test('Word 里很长的原文排成真正的两栏,段落不守「至少两行同栏」:守着会分不平,末尾多出半栏字甚至白页', async ()=>{
		const long = Array.from({ length: 60 }, (x, i)=>({ type: 'p', text: `第${i + 1}段。${'此句甚长,'.repeat(24)}` }));
		const doc = { title: '长文', sections: [{ id: 'yuanwen', title: '原文', blocks: long }] };
		const blob = await buildReportDocx(doc, { paper: 'a4', brand: '星阙' });
		const buf = await new Promise((ok, bad)=>{ const r = new FileReader(); r.onload = ()=>ok(r.result); r.onerror = bad; r.readAsArrayBuffer(blob); });
		const xml = await (await JSZip.loadAsync(buf)).file('word/document.xml').async('string');
		expect(xml).toContain('w:num="2"');
		expect((xml.match(/<w:widowControl w:val="(?:false|0)"\/>/g) || []).length).toBe(60);
	});
});

describe('复查时改正的几处', ()=>{
	test('四元素写成「土象」,不与行星混;气质四液各自带数', ()=>{
		const t = md('astrochart', 'curated');
		expect(part(t, '盘面细节') + part(md('astrochart', 'full'), '盘面细节（续）')).toContain('土象 6、水象 4、火象 4、风象 1');
		expect(part(t, '气质与分布')).toContain('- 气质：胆汁（热干） 1、忧郁（冷干） 3、多血（热湿） 4、黏液（冷湿） 3');
		expect(md('astrochart', 'curated', 'en')).toMatch(/hlegmatic \(cold, moist\) 3/);
	});
	test('别名译成同一个词时外文只写一次,中文照列', ()=>{
		const doc = { key: 'x', title: 't', sections: [{ id: 's', title: 's', blocks: [{ type: 'kvs', items: [{ k: '甲', v: { k: 'list', v: ['劫煞', '劫杀'], sep: ' / ', alias: true } }] }] }] };
		const get = (lang)=>localizeDoc(doc, { lang, tr: (x)=>((lang === 'en' && { 劫煞: 'Robbery Sha', 劫杀: 'Robbery Sha' }[x]) || x), classic: (x)=>x }).sections[0].blocks[0].items[0].v.t;
		expect(get('en')).toBe('Robbery Sha');
		expect(get('hans')).toBe('劫煞 / 劫杀');
	});
	test('一段注文每行都有译文时,不拿连起来的句子顶替', ()=>{
		const doc = { key: 'x', title: 't', sections: [{ id: 's', title: 's', blocks: [{ type: 'quote', lines: ['甲乙', '丙丁'] }] }] };
		const out = localizeDoc(doc, { lang: 'en', tr: (x)=>({ 甲乙: 'one', 丙丁: 'two', '甲乙 丙丁': 'stitched' }[x] || x), classic: (x)=>x });
		expect(out.sections[0].blocks[0].lines).toEqual(['one', 'two']);
	});
	test('首列是序号时靠左;附在英文后的原文不从中间断开', ()=>{
		const doc = say(build('astrochart', 'curated'), 'en');
		const html = buildReportHtml(doc, {});
		expect(html).not.toMatch(/<tr[^>]*><t[dh] class="n/);
		const one = buildReportHtml({ ...doc, sections: [{ id: 's', title: 's', blocks: [{ type: 'p', text: 'x' }, { type: 'table', headers: ['a', 'b'], rows: [[{ t: 'Gou Chen (勾陈)' }, { t: 'x '.repeat(80) }]] }] }] }, {});
		expect(one).toContain('Gou Chen <span class="k0">(勾陈)</span>');
	});
	test('文字档里也看得出当前那一行;整列都加重的不标;英文引文夹着干支照样用译文', ()=>{
		const { table, section, strong, quoteText } = require('../aiExport/report/cells');
		const doc = (rows)=>({ key: 'x', title: 't', head: [], sections: [section('a', 'now', 'S', [table(['A', 'B'], rows)])] });
		const out = (rows, lang = 'hans', tr = (s)=>s)=>renderMarkdown(localizeDoc(doc(rows), { lang, tr }));
		expect(out([['1', 'a'], [strong('2'), strong('b')], ['3', 'c'], ['4', 'd']])).toContain('| **2** | **b** |');
		expect(out([[strong('1'), 'a'], [strong('2'), 'b'], [strong('3'), 'c']])).not.toContain('**');
		expect(renderPlainText(localizeDoc(doc([['1', 'a'], [strong('2'), 'b'], ['3', 'c'], ['4', 'd']]), { lang: 'hans', tr: (s)=>s }))).not.toContain('**');
		expect(out([[quoteText('甲木见庚则凶'), 'x']], 'en', (s)=>(s === '甲木见庚则凶' ? 'Jia (甲) meeting 庚 is unfortunate' : s))).toContain('Jia (甲) meeting 庚 is unfortunate');
		expect(out([[quoteText('有子有财也'), 'x']], 'ja', ()=>'有子有財也')).toContain('有子有财也');
	});
});
