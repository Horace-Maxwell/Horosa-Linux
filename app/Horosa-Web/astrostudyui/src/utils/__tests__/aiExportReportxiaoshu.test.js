// 导出文档 · 小术九门:真实快照 × 精选 / 完整 × 四种语言。
import { buildReportDoc, localizeDoc, renderMarkdown, renderPlainText } from '../aiExport/report';
import { PROFILES } from '../aiExport/report/profiles/registry';
import { readSnapshot } from '../aiExport/report/snapshotDoc';
import { aiSectionPagesOf } from '../aiSectionI18nScope';
import { toEn } from '../scriptConvert/enConverter';
import { toJa, setKanjiBase } from '../scriptConvert/jaConverter';
import { toHant, toHantClassic } from '../scriptConvert/hantConverter';

const fs = require('fs');
const path = require('path');
const raw = (k)=>fs.readFileSync(path.join(__dirname, 'fixtures', 'report', `${k}.txt`), 'utf8');
const NOW = new Date(2026, 11, 24, 17, 0);
const KEYS = ['xiaoliuren', 'feigong', 'guice', 'taixuan', 'jingjue', 'shenyishu', 'suzhan', 'wuzhao', 'huangji'];
const MORE = ['xiaoliuren-dao', 'feigong-ask', 'guice-steps', 'wuzhao-shifa', 'huangji-dynasty'];
const keyOf = (f)=>f.split('-')[0];
const buildText = (key, text, level)=>buildReportDoc(key, text, { level, now: NOW, title: key });
const say = (doc, lang)=>localizeDoc(doc, { lang, tr: (s)=>s, classic: (s)=>s });
// 与软件里一样查全站词表(真表,不仿造)
const site = (doc, lang, key)=>localizeDoc(doc, { lang, classic: (s)=>s, tr: (s, more)=>(lang === 'en' ? toEn : toJa)(s, [more, aiSectionPagesOf(key)].filter(Boolean).join(' ') || undefined) });
const mdText = (key, text, level, lang = 'hans')=>renderMarkdown(say(buildText(key, text, level), lang)).replace(/\*\*/g, '');   // 加重记号另有一条专测
const md = (f, level, lang)=>mdText(keyOf(f), raw(f), level, lang);
const part = (text, title)=>{ const l = text.split('\n'); const i = l.indexOf(`## ${title}`); const j = l.findIndex((x, n)=>n > i && /^## /.test(x)); return i < 0 ? '' : l.slice(i, j < 0 ? undefined : j).join('\n'); };
const heads = (text)=>text.split('\n').filter((l)=>/^## /.test(l)).map((l)=>l.slice(3));
const rows = (text)=>text.split('\n').filter((l)=>/^\| /.test(l) && !/^\| -/.test(l)).slice(1).map((l)=>l.replace(/^\| | \|$/g, '').split(' | '));
const own = (key, text, level = 'full')=>PROFILES[key].build(readSnapshot(text), { now: NOW, level, extra: {} });

describe('九门共同的关', ()=>{
	test.each(KEYS.concat(MORE))('%s:两档、四种语言都排得出,没有残缺值,标题只有一个', (f)=>{
		['curated', 'full'].forEach((level)=>['hans', 'hant', 'en', 'ja'].forEach((lang)=>{
			const t = md(f, level, lang);
			expect(t).not.toMatch(/undefined|NaN|\[object|null/);
			expect(t.match(/^# /gm)).toHaveLength(1);
			expect(renderPlainText(say(buildText(keyOf(f), raw(f), level), lang)).length).toBeGreaterThan(150);
		}));
	});
	test.each(KEYS.concat(MORE))('%s:走的是专门版式,每节写明出自哪一段,表的列数一致、没有整列空着', (f)=>{
		const doc = own(keyOf(f), raw(f));
		const names = readSnapshot(raw(f)).titles;
		expect(doc.sections.length).toBeGreaterThan(2);
		doc.sections.forEach((s)=>{
			expect(s.from.some((n)=>names.includes(n))).toBe(true);
			s.blocks.filter((b)=>b.type === 'table').forEach((b)=>b.rows.forEach((r)=>expect(r).toHaveLength(b.headers.length)));
		});
	});
	test.each(KEYS)('%s:精选的节都在完整里;完整不短于精选', (k)=>{
		const ids = (level)=>own(k, raw(k), level).sections.map((s)=>s.id);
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
	test('版式一家人:第一节是结果与断,计算口径一律最后(皇极的经文除外)', ()=>{
		const first = { xiaoliuren: '三传', feigong: '主客与断', guice: '卦与断', taixuan: '首与断', jingjue: '卦与断', shenyishu: '卦与断', suzhan: '星曜落宿', wuzhao: '兆与断', huangji: '心易' };
		KEYS.forEach((k)=>{
			const h = heads(md(k, 'full'));
			expect([k, h[0]]).toEqual([k, first[k]]);
			expect([k, h.filter((x)=>x !== '经文').pop()]).toEqual([k, k === 'wuzhao' ? '起法与口径' : '计算口径']);
		});
	});
	test.each(KEYS.concat(MORE))('%s:英文除原文、干支与译名后的中文外不留汉字;日文的栏目名都是日文', (f)=>{
		setKanjiBase(toHant, toHantClassic);
		const key = keyOf(f);
		const doc = site(buildText(key, raw(f), 'full'), 'en', key);
		const bad = [];
		const look = (id, t)=>{ const x = `${t && typeof t === 'object' ? (t.quote ? '' : t.t || '') : t || ''}`.replace(/\([^()]*\)/g, '').replace(/[甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥]/g, ''); if(/[\u4e00-\u9fff]/.test(x)){ bad.push(`${id}: ${x}`); } };
		doc.sections.forEach((s)=>{ look(s.id, s.title); s.blocks.forEach((b)=>{ (b.headers || []).forEach((x)=>look(s.id, x)); (b.items || []).forEach((x)=>look(s.id, x.k)); }); });
		expect(bad).toEqual([]);
		site(buildText(key, raw(f), 'full'), 'ja', key).sections.forEach((s)=>expect(s.title).not.toMatch(/[传诀时与宫历该类书计码应诸决种仪赞释纳]/));
	});
});

describe('各门的关键事实', ()=>{
	test('小六壬:三传各占一列,判语全文;起法逐传写数与落宫;道门九宫另出生克与化解', ()=>{
		const t = md('xiaoliuren', 'curated');
		expect(part(t, '三传')).toContain('| 传 | 第一传 赤口 | 第二传 速喜 | 第三传 留连 |');
		expect(rows(part(t, '起法'))).toEqual([['第一传', '4', '农历月', '大安', '赤口', '无名指 第三节'], ['第二传', '24', '农历日', '赤口', '速喜', '中指 第三节'], ['第三传', '6', '时支序数', '速喜', '留连', '食指 第三节']]);
		expect(rows(part(md('xiaoliuren', 'full'), '其余各宫')).map((r)=>r[0])).toEqual(['大安', '小吉', '空亡']);
		const d = md('xiaoliuren-dao', 'curated');
		expect(d).toContain('- 所问：这次面试能不能过');
		expect(rows(part(d, '生克与化解'))[1]).toEqual(['第二传 → 第三传', '病符克小吉', '我克者为财；第三阶段为第二阶段之财', '后土']);
	});
	test('飞宫小奇门:主客先断;十二支一支一行;有年龄才出命宫', ()=>{
		const t = md('feigong', 'full');
		expect(rows(part(t, '主客与断')).slice(0, 2).map((r)=>r.slice(0, 5))).toEqual([['主', '日干 癸', '震三宫', '杜门', '凶'], ['客', '日支 未', '坤二宫', '惊门', '凶']]);
		expect(rows(part(t, '十二支'))).toHaveLength(12);
		expect(rows(part(t, '八门断'))).toHaveLength(8);
		expect(rows(part(t, '原神与天星断'))).toHaveLength(12);
		expect(t).not.toContain('- 命宫：');
		const a = part(md('feigong-ask', 'curated'), '命宫与流月');
		expect(a).toContain('- 命宫：乾六宫 开门');
		expect(a).toContain('- 月对命宫：克我 · 小吉');
	});
	test('轨策:五卦、体用、四位与策数;每一种起法的步骤英日都译得出', ()=>{
		const t = md('guice', 'curated');
		expect(t).toContain('- 本卦：火天大有 · 五爻动');
		expect(rows(part(t, '四位')).map((r)=>r[0])).toEqual(['千位', '百位', '十位', '零位']);
		expect(part(t, '起法')).toContain('| 11025 |');
		const en = part(renderMarkdown(site(buildText('guice', raw('guice-steps'), 'full'), 'en', 'guice')), 'How It Was Cast');
		['First number 7; remainder of ÷8', 'By tone: upper 1 + 2 + 3 = 6; remainder of ÷8', 'Zhang 3 + chi 4 = 7; remainder of ÷6 (the hour is not added; cun are ignored)', 'Trigram of the object: Qian (1)', '5 characters: the Five Elements; the shorter part is above, the longer below'].forEach((x)=>expect(en).toContain(x));
		expect(en.replace(/\([^()]*\)/g, '')).not.toMatch(/[\u4e00-\u9fff]/);
		expect(part(md('guice-steps', 'full', 'ja'), '立て方')).toContain('| 丈3 + 尺4 = 7、6で割った余り（時は加えず、寸の数は用いない） |');
	});
	test('太玄:方州部家与首辞;始中终三赞逐条;其余六赞只在完整档', ()=>{
		const t = md('taixuan', 'curated');
		expect(t).toContain('- 方州部家：一方一州一部一家');
		expect(rows(part(t, '首与断')).map((r)=>r.slice(0, 4))).toEqual([['始', '初一', '从', '休'], ['中', '次五', '从', '休'], ['终', '次七', '从', '休']]);
		expect(heads(t)).not.toContain('本首其余各赞');
		expect(rows(part(md('taixuan', 'full'), '本首其余各赞')).map((r)=>r[0])).toEqual(['次二', '次三', '次四', '次六', '次八', '上九']);
	});
	test('荆诀:得卦与三分算数;十六卦全表里本次这一卦加粗', ()=>{
		const t = md('jingjue', 'full');
		expect(part(t, '卦与断')).toContain('- 得卦：午卦（442）');
		expect(part(t, '起法')).toContain('- 合计：30算');
		expect(rows(part(t, '十六卦'))).toHaveLength(16);
		expect(rows(part(t, '十六卦')).filter((r)=>r[1] === '442')).toHaveLength(1);
	});
	test('神易数:结论与所据在前;兵占三位;否的神煞只在完整档', ()=>{
		const t = md('shenyishu', 'curated');
		expect(part(t, '卦与断')).toContain('- 结论：吉凶参半，谨慎行事（平 · 评分 0）');
		expect(rows(part(t, '卦与断'))).toEqual([['主将', '百位', '3', '震', '阳数'], ['我兵', '十位', '1', '离', '阳数'], ['贼寇', '个位', '0', '乾', '阴数']]);
		expect(t).not.toContain('原表未载');
		expect(md('shenyishu', 'full')).toContain('- 原表未载：贵人');
	});
	test('宿占:十二行星曜各写宿、度、宿属、四象;井宿三十度不被抹掉', ()=>{
		const r = rows(part(md('suzhan', 'curated'), '星曜落宿'));
		expect(r).toHaveLength(12);
		expect(r[0]).toEqual(['日', '胃宿', '13°52′', '土', '白虎', '第11宫']);
		expect(r.find((x)=>x[0] === '上升').slice(1, 3)).toEqual(['井宿', '30°46′']);
		expect(rows(part(md('suzhan', 'curated'), '十二宫'))).toHaveLength(12);
	});
	test('五兆:六位、五乡断俱全;精选只留常问的类占,完整写齐', ()=>{
		const t = md('wuzhao', 'curated');
		expect(part(t, '兆与断')).toContain('- 本兆：水兆（夏令囚、无气）');
		expect(rows(part(t, '六位')).map((r)=>r[0])).toEqual(['兆', '木乡', '火乡', '土乡', '金乡', '水乡']);
		expect(rows(part(t, '五乡断'))).toHaveLength(5);
		const kinds = (level)=>rows(part(md('wuzhao', level), '类占')).map((r)=>r[0]).filter((x, i, a)=>x && a.indexOf(x) === i);
		expect(kinds('full').length).toBeGreaterThan(kinds('curated').length);
		expect(kinds('full')).toEqual(expect.arrayContaining(['射覆', '怪异', '杂占']));
	});
	test('五兆:总断与类占英日都有整句译文,只有逐兆怪祟是原文', ()=>{
		const list = (lang, title)=>rows(part(md('wuzhao', 'full', lang), title)).filter((r)=>r.length === 3);
		const bare = (t)=>t.replace(/\([^()]*\)/g, '').replace(/[子丑寅卯辰巳午未申酉戌亥甲乙丙丁戊己庚辛壬癸]/g, '');
		expect(list('en', 'Readings by Topic').filter((r)=>/[\u4e00-\u9fff]/.test(bare(r[2]))).map((r)=>r[1])).toEqual([expect.stringContaining('Portents of the omen')]);
		expect(md('wuzhao', 'curated', 'en')).toMatch(/General reading: [A-Z][A-Za-z ,;:’.-]+\n/);
		expect(md('wuzhao', 'curated', 'ja')).toMatch(/総断：[^\n]*[ぁ-ん]/);
	});
	test('农历在题头右上角没有名目,英日都看得出是农历', ()=>{
		expect(md('xiaoliuren', 'curated', 'en')).toMatch(/lunar month, day \d+, \d{4}/);
		expect(md('xiaoliuren', 'curated', 'ja')).toMatch(/旧暦：\d{4}年旧\d+月\d+日/);
	});
	test('飞宫:没填年龄时流月写进应期,落宫、门、神、星齐全', ()=>{
		expect(heads(md('feigong', 'full'))).not.toContain('命宫与流月');
		expect(part(md('feigong', 'full'), '应期')).toMatch(/流月：.月 . · ..宫 · .门 · .. · .星/);
	});
	test('皇极经世:心易与体用;值卦九行;有朝代才出历史年表;经文只在完整档且断成小段', ()=>{
		const t = md('huangji', 'curated');
		expect(part(t, '心易')).toContain('- 体用：用克体');
		expect(rows(part(t, '值卦')).map((r)=>r[0])).toEqual(['会', '运', '世', '旬', '年', '月', '日', '时', '分']);
		expect(heads(t)).not.toContain('经文');
		expect(heads(t)).not.toContain('历史年表');
		const q = part(md('huangji', 'full'), '经文').split('\n').filter((l)=>/^> /.test(l));
		expect(q.length).toBeGreaterThan(3);
		q.forEach((l)=>expect(l.length).toBeLessThan(420));
		const src = raw('huangji').replace(/\s/g, '');
		q.forEach((l)=>expect(src).toContain(l.slice(2).replace(/\s/g, '')));
		expect(heads(md('huangji-dynasty', 'full'))).toContain('历史年表');
	});
});
