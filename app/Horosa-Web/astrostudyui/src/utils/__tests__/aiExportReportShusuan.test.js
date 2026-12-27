// 导出文档 · 数算九门:真实快照 × 精选 / 完整 × 四种语言。
import { buildReportDoc, localizeDoc, renderMarkdown, renderPlainText } from '../aiExport/report';
import { PROFILES } from '../aiExport/report/profiles/registry';
import { readSnapshot } from '../aiExport/report/snapshotDoc';
import { gapText } from '../aiExport/report/profiles/zhengchuan';
import { gapRows } from '../../components/shusuan/ZhengChuanViews';

const fs = require('fs');
const path = require('path');
const raw = (k)=>fs.readFileSync(path.join(__dirname, 'fixtures', 'report', `${k}.txt`), 'utf8');
const NOW = new Date(2026, 11, 24, 17, 0);
const KEYS = ['shaozi', 'tieban', 'fendjing', 'beiji', 'nanji', 'chunzi', 'heluo', 'canping', 'zhengchuan'];
const SCHOOLS = ['zhengchuan-shaozi', 'zhengchuan-dading', 'zhengchuan-liuqin', 'zhengchuan-xinyi'];
const keyOf = (f)=>f.split('-')[0];
const buildText = (key, text, level, extra)=>buildReportDoc(key, text, { level, now: NOW, title: key, ...(extra || {}) });
const say = (doc, lang)=>localizeDoc(doc, { lang, tr: (s)=>s, classic: (s)=>s });
const mdText = (key, text, level, lang = 'hans', extra)=>renderMarkdown(say(buildText(key, text, level, extra), lang)).replace(/\*\*/g, '');   // 加重记号另有一条专测
const md = (f, level, lang, extra)=>mdText(keyOf(f), raw(f), level, lang, extra);
const part = (text, title)=>{ const l = text.split('\n'); const i = l.indexOf(`## ${title}`); const j = l.findIndex((x, n)=>n > i && /^## /.test(x)); return i < 0 ? '' : l.slice(i, j < 0 ? undefined : j).join('\n'); };
const rows = (text)=>text.split('\n').filter((l)=>/^\| /.test(l) && !/^\| -/.test(l)).slice(1).map((l)=>l.replace(/^\| | \|$/g, '').split(' | '));
const own = (key, text, level = 'full', now = NOW)=>PROFILES[key].build(readSnapshot(PROFILES[key].read ? PROFILES[key].read(text) : text), { now, level, extra: {} });

describe('九门共同的关', ()=>{
	test.each(KEYS.concat(SCHOOLS))('%s:两档、四种语言都排得出,没有残缺值,标题只有一个', (f)=>{
		['curated', 'full'].forEach((level)=>['hans', 'hant', 'en', 'ja'].forEach((lang)=>{
			const t = md(f, level, lang);
			expect(t).not.toMatch(/undefined|NaN|\[object|null/);
			expect(t.match(/^# /gm)).toHaveLength(1);
			expect(renderPlainText(say(buildText(keyOf(f), raw(f), level), lang)).length).toBeGreaterThan(150);
		}));
	});
	test.each(KEYS.concat(SCHOOLS))('%s:走的是专门版式,每节写明出自哪一段,表的列数一致', (f)=>{
		const doc = own(keyOf(f), raw(f));
		expect(doc.key).toBe(keyOf(f));
		const names = readSnapshot(raw(f)).titles;
		doc.sections.forEach((s)=>{
			expect(s.from && s.from.length).toBeTruthy();
			expect(s.from.some((n)=>names.includes(n))).toBe(true);
			// 指定栏宽的块都要留着通栏:后面没有能并排的窄块时,少了它整份排不出来
			s.blocks.forEach((b)=>[b].concat(b.en || []).forEach((x)=>expect(!x.span || x.span.split(',').includes('12')).toBe(true)));
			s.blocks.filter((b)=>b.type === 'table').forEach((b)=>b.rows.forEach((r)=>expect(r).toHaveLength(b.headers.length)));
		});
	});
	test.each(KEYS)('%s:完整档不短于精选档,精选的节都在里面', (k)=>{
		const ids = (level)=>buildText(k, raw(k), level).sections.map((s)=>s.id);
		const full = ids('full');
		expect(ids('curated').filter((x)=>!full.includes(x))).toEqual([]);
		expect(md(k, 'full').length).toBeGreaterThanOrEqual(md(k, 'curated').length);
	});
	test.each(KEYS)('%s:认不出的内容返回 null,缺任何一段都不抛', (k)=>{
		['', 'hello', '[起盘]\n', '[别的]\n甲：乙'].forEach((s)=>expect(own(k, s)).toBeNull());
		const pieces = raw(k).split(/\n(?=\[[^\]\n]+\]\n)/);
		pieces.forEach((x, i)=>['full', 'curated'].forEach((level)=>{
			expect(()=>own(k, pieces.filter((y, j)=>j !== i).join('\n'), level)).not.toThrow();
			expect(()=>own(k, x, level)).not.toThrow();
		}));
	});
	test('起法、来处写明的新行进计算口径与起数', ()=>{
		const tb = mdText('tieban', raw('tieban').replace(/五行局：[^\n]+/, '五行局：火六局（霹雳火）').replace(/(\n八刻天干：[^\n]+)/, '$1\n考刻刻位：初刻（自选）'), 'full');
		expect(tb).toContain('火六局（霹雳火）');
		expect(tb).toMatch(/考刻刻位[^\n]*初刻 · 自选/);
		expect(mdText('beiji', raw('beiji').replace(/(\n列号：[^\n]+)/, '$1\n大运起法：年柱起，每步十年'), 'full')).toContain('年柱起，每步十年');
		expect(mdText('nanji', raw('nanji').replace(/(\n条文数：[^\n]+)/, '$1\n未列的坤造条文：1'), 'full')).toMatch(/未列的坤造条文[^\n]*1/);
	});
	test.each(['tieban', 'beiji', 'nanji', 'heluo', 'canping', 'zhengchuan'])('%s:「此刻」只跟传进来的日期走', (k)=>{
		const at = (y)=>part(mdText(k, raw(k), 'curated', 'hans', { now: new Date(y, 5, 1) }), '此刻');
		expect(at(2026)).toContain('- 流年：丙午（2026）');
		expect(at(2031)).toContain('- 流年：辛亥（2031）');
	});
	test.each(KEYS)('%s:条文在英文版里照登原文', (k)=>{
		const hans = md(k, 'curated');
		const verses = (hans.match(/[一-鿿]{7}，[一-鿿]{7}/g) || []).slice(0, 6);
		const en = md(k, 'curated', 'en');
		verses.forEach((v)=>expect(en).toContain(v));
	});
});

describe('各门的关键事实', ()=>{
	test('邵子:四柱、卦、条文号与正文;占位的「条文待补充」不出', ()=>{
		const t = md('shaozi', 'full');
		expect(t).toContain('6428');
		expect(t).toContain('石榴花发放光明');
		expect(t).not.toContain('待补充');
		expect(md('shaozi', 'full', 'en')).not.toMatch(/\| No \||：No$/m);
	});
	test('软件另给的出生时刻:对得上快照才写进页头,对不上当作没给', ()=>{
		const birth = (date)=>({ extra: { birth: { date, time: '10:00', zone: '+08:00', gender: '男' } } });
		['heluo', 'canping', 'zhengchuan'].forEach((k)=>{
			const head = (x)=>md(k, 'curated', 'hans', x).split('\n## ')[0];
			expect(head(birth('1990-05-18'))).toMatch(/- 出生：1990-05-18 10:00/);
			expect(head(birth('1976-08-08'))).not.toContain('出生：');
			expect(md(k, 'curated', 'hans', birth('1976-08-08'))).toBe(md(k, 'curated'));
		});
		expect(part(md('zhengchuan', 'curated', 'hans', birth('1990-05-18')), '此刻')).toContain('- 虚岁：37');
	});
	test('铁板:主条文的号是铁板号码;当前大运在此刻;十二宫一宫一行', ()=>{
		const t = md('tieban', 'curated');
		expect(part(t, '本命条文')).toMatch(/^主条文 2749$/m);
		expect(part(t, '此刻')).toContain('- 条文号：4049');
		expect(rows(part(t, '十二宫条文'))).toHaveLength(12);
	});
	test('铁板 · 算盘打数:快照没写岁数时按起运年龄排', ()=>{
		const text = '[起盘]\n起盘时间：1990-05-18 10:00:00\n性别：男\n算法：算盘打数\n起运年龄：3\n大运步数：2\n日界口径：23 点换日 · 晚子时时干用次日(请求未带日界设置，按出厂缺省)\n\n[四柱]\n年柱：庚午\n月柱：辛巳\n日柱：癸未\n时柱：丁巳\n\n[算盘定部]\n纳音：路旁土\n算盘总数：2096\n\n[条文]\n条文编号：2096\n条文：随山刊古木　鲜食奠山川\n\n[计算摘要]\n步骤 1：年柱 庚午 → 纳音：路旁土 → 部：土\n\n[大运]\n岁：随山刊古木　鲜食奠山川\n岁：上阳宫里人 相伴白云宿\n';
		const t = mdText('tieban', text, 'full');
		expect(rows(part(t, '大运条文')).map((r)=>r[1])).toEqual(['3–12', '13–22']);
		expect(part(t, '本命条文')).toMatch(/^条文 2096$/m);
		expect(part(t, '计算口径')).toContain('- 日界口径：23 点换日、晚子时时干用次日');
		expect(t).not.toContain('请求未带');
		expect(mdText('tieban', text, 'full', 'en')).toContain('Year Pillar Geng Wu → Na Yin');
	});
	test('鬼谷分定经:六段断语一段一行', ()=>{
		expect(rows(part(md('fendjing', 'curated'), '六段断语')).map((r)=>r[0])).toEqual(['基业', '兄弟', '行藏', '婚姻', '子息', '收成']);
	});
	test('北极:所问与条文并一张表;大运写上虚岁与公历', ()=>{
		const t = md('beiji', 'full');
		const natal = rows(part(t, '本命条文'));
		expect(natal).toHaveLength(9);
		expect(natal[0].slice(0, 3)).toEqual(['父母属相寿亡', '乾宫', '1162']);
		expect(rows(part(t, '大运条文'))[3].slice(1, 5).map((x)=>x.replace(/\*/g, ''))).toEqual(['甲戌', '31–40', '2020–2029', '1242']);
	});
	test('南极:此刻写当前与下一步大运;评语有英日译文', ()=>{
		const t = part(md('nanji', 'curated'), '此刻');
		expect(t).toContain('- 大运：乙酉（2020–2029）');
		expect(t).toContain('- 下一步大运：丙戌（2030–2039）');
		const note = (lang)=>rows(md('nanji', 'curated', lang).split('\n').filter((l)=>/^\| /.test(l)).join('\n')).map((r)=>r.join(' ')).join(' ');
		expect(note('en')).not.toContain('此乃');
		expect(note('ja')).not.toContain('此乃');
	});
	test('蠢子数:按生时、按生日各取的条文都在,代码里的星不译成五行', ()=>{
		const t = part(md('chunzi', 'curated'), '候选条文');
		expect(t).toMatch(/\| 生时[^\n]*井宿 \| 阳 \| 12 \| 午 \|/);
		expect(t).toMatch(/\| 生日 /);
		expect(md('chunzi', 'curated', 'en')).toMatch(/ Bi \| 水 \| 9 \|/);
		expect(md('chunzi', 'full')).not.toMatch(/昂宿|嘴宿/);
	});
	test('河洛:先后天卦、元堂与当前两爻;逐年只在完整档全列', ()=>{
		const t = md('heluo', 'curated');
		expect(part(t, '此刻')).toContain('- 大限：水地比 六三 凶（2023–2028）');
		expect(part(t, '此刻')).toContain('- 流年卦：火山旅 上九 凶');
		const n = (level)=>rows(part(md('heluo', level), '流年')).length;
		expect(n('full')).toBeGreaterThan(n('curated'));
		// 逐年表跨页,列宽要写定(中日文与英文两张都是)
		const years = own('heluo', raw('heluo')).sections.find((s)=>s.id === 'liunian').blocks[0];
		[years].concat(years.en).forEach((t)=>expect(t.widths).toHaveLength(t.headers.length));
	});
	test('参评数:空条照实写,号在后面', ()=>{
		const t = part(md('canping', 'curated'), '此刻');
		expect(t).toContain('- 大运顺：空条（2173）');
		expect(t).toContain('- 流年顺：痴心問人影，否泰出何心。（2371）');
	});
	test('神数正传:五派各有各的骨架', ()=>{
		expect(part(md('zhengchuan', 'curated'), '此刻')).toContain('- 虚岁37：浮雲卷盡碧天空，春風融和瑞氣多（2232）');
		expect(part(md('zhengchuan-shaozi', 'curated'), '断本命')).toContain('| 性情 | 升 | 安 | 3578 |');
		expect(rows(part(md('zhengchuan-dading', 'curated'), '七位策数'))).toHaveLength(7);
		expect(part(md('zhengchuan-liuqin', 'curated'), '断得')).toContain('- 夫妻属相：羊 辛未');
		expect(part(md('zhengchuan-xinyi', 'curated'), '查得')).toContain('| 官禄 | 上声 | 2463 |');
	});
	test('神数正传:四声、标记、字母十二年一轮,完整档只列一轮;精选档跟着当年几行走', ()=>{
		const t = part(md('zhengchuan', 'full'), '流年条文');
		expect(t).toContain('| 四声 | 四 | 四 | 六 | 五 | 五 | 七 | 七 | 四 | 六 | 七 | 六 | 四 |');
		expect(t).toContain('| 标记 | 收 | 闭 | 水 |');
		expect(rows(t).filter((r)=>/^\*{0,2}\d+\*{0,2}$/.test(r[0]))).toHaveLength(108);
		expect(part(md('zhengchuan', 'curated'), '流年条文')).toMatch(/\| 虚岁 \| 干支 \| 四声 \| 标记 \| 字母 \| 号 \| 条文 \|/);
		// 有一格不照十二年重复,就回到逐年写
		const odd = raw('zhengchuan').replace(/(\| 30 \| [^|]+ \| )[^|]+( \|)/, '$1九$2');
		expect(part(mdText('zhengchuan', odd, 'full'), '流年条文')).not.toContain('十二年一轮');
	});
	test('神数正传:「古籍没有写的」与页面同一句话', ()=>{
		['姓氏偏旁五行之判据', '铁算心法·上卦', '范围秘音·成数序', '八门法断生肖', '起数入口', '条文正文', '命运/财运/福德/喜忌/祖坟 五项'].forEach((item)=>expect(gapText(item, '')).toEqual(gapRows({ gaps: [{ item }] })[0]));
	});
});
