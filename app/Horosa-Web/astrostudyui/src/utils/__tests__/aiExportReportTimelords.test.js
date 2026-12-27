// 时期主星一组的导出文档:此刻在哪一期、各期起止、主期表的当前行都对;一条应期不丢;英日无漏译;缺段缺项不出错。
import { buildReportDoc, localizeDoc, renderMarkdown } from '../aiExport/report';
import { cuspShift } from '../aiExport/report/profiles/persiandirected';
import { readAgeEvents } from '../aiExport/report/profiles/agepoint';
import { lordOf, turnAges } from '../aiExport/report/profiles/timelords';
import { subGrid, lit } from '../aiExport/report/profiles/timelordKit';
import { strong, table } from '../aiExport/report/cells';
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
const CASES = ['firdaria', 'zodialrelease', 'zodialrelease-l2', 'decennials', 'yearsystem129', 'balbillus', 'balbillus-cycle', 'planetaryages', 'triplicityrulers', 'distributions', 'agepoint', 'persiandirected', 'keypoints', 'timelords', 'timelords-moving', 'timelords-moonnine', 'timelords-moondays'].map((f)=>[f, f.split('-')[0]]);
const build = (f, k = f.split('-')[0], level = 'full', src = raw(f), now = NOW, extra)=>buildReportDoc(k, src, { level, now, title: k, ...(extra ? { extra } : {}) });
const same = (s)=>s;
const say = (k, doc, lang = 'hans')=>localizeDoc(doc, { lang, tr: { en: (s)=>toEn(s, aiSectionPagesOf(k)), ja: (s)=>toJa(s, aiSectionPagesOf(k)) }[lang] || same, classic: lang === 'ja' ? (s)=>toJaKanji(s, true) : same });
const md = (f, level, src, now)=>{ const k = f.split('-')[0]; return renderMarkdown(say(k, build(f, k, level, src, now))).replace(/\*\*/g, ''); };   // 加重记号另有一条专测
const part = (text, title)=>{ const l = text.split('\n'); const i = l.indexOf(`## ${title}`); const j = l.findIndex((x, n)=>n > i && /^## /.test(x)); return i < 0 ? '' : l.slice(i, j < 0 ? undefined : j).join('\n'); };
const rows = (text)=>text.split('\n').filter((l)=>/^\| /.test(l) && !/^\| (---|:?-)/.test(l));
const cut = (src)=>src.split(/^(?=\[[^\]\n]+\]$)/m);
// 专门版式才有「计算口径」与「此刻」;月亮日没有「此刻」
const own = (doc, k)=>!!doc && doc.key === k && doc.sections.some((s)=>s.id === 'koujing') && doc.sections[0].from.length > 0;
const currentRow = (doc, id)=>{ const t = doc.sections.find((s)=>s.id === id).blocks.filter((b)=>b.type === 'table' && b.current !== undefined)[0]; return t && t.rows[t.current].map((c)=>(typeof c === 'string' ? c : c.v)); };

let spy;
beforeEach(()=>{ spy = jest.spyOn(console, 'error').mockImplementation(()=>{}); });
afterEach(()=>{ spy.mockRestore(); });

describe.each(CASES)('%s', (f, k)=>{
	test('两档都由专门版式排出,题头一次,没有残缺值,也没有占位的空格', ()=>{
		['curated', 'full'].forEach((level)=>{
			expect(own(build(f, k, level), k)).toBe(true);
			const t = md(f, level);
			expect(t).not.toMatch(/undefined|NaN|\[object|null|\u200b|\u00a0/);
			expect(t.match(/^# /gm)).toHaveLength(1);
			expect(t).toMatch(/^- (出生|时刻)：19(90-05-18 10:00|76-08-08 22:15) \(UTC\+8\)$/m);
		});
		expect(spy).not.toHaveBeenCalled();
	});
	test('每节都登记了出自哪一段;表格每行列数一致;节不重名;完整包含精选', ()=>{
		const full = build(f, k, 'full');
		full.sections.forEach((s)=>{
			expect(`${s.id}:${(s.from || []).length > 0}`).toBe(`${s.id}:true`);
			s.blocks.filter((b)=>b.type === 'table').forEach((b)=>b.rows.forEach((r)=>expect(r).toHaveLength(b.headers.length)));
		});
		const ids = full.sections.map((s)=>s.id);
		expect(new Set(ids).size).toBe(ids.length);
		// 近几年单列只在没有全表的精选档出
		expect(build(f, k, 'curated').sections.map((s)=>s.id).filter((x)=>!ids.includes(x) && !/jin|zijin|qianhou/.test(x))).toEqual([]);
	});
	test('英文没有漏译,日文不残留简体字', ()=>{
		const left = [];
		const see = (o)=>{ const s = typeof o === 'string' ? o : (o && o.t) || ''; if(/[\u3400-\u9fff]/.test(s)){ left.push(s); } };
		['full', 'curated'].forEach((level)=>{
			const d = say(k, build(f, k, level), 'en');
			see(d.title);
			d.head.forEach((h)=>{ see(h.k); see(h.v); });
			d.sections.forEach((s)=>{ see(s.title); s.blocks.forEach((b)=>{ see(b.legend); see(b.text); (b.headers || []).forEach(see); (b.rows || []).forEach((r)=>Array.isArray(r) && r.forEach(see)); (b.items || []).forEach((i)=>{ if(i && i.k !== undefined){ see(i.k); see(i.v); }else{ see(i); } }); }); });
		});
		expect(left).toEqual([]);
		expect(renderMarkdown(say(k, build(f, k), 'ja')).split('\n').filter((l)=>/[这们说车东门见过还发个为时头应对开关传阳阴龙贵马华营丧转换岁运]/.test(l))).toEqual([]);
	});
	test('缺任何一段、某段只剩标题、键值为空、没有出生时刻,都不出错', ()=>{
		const segs = cut(raw(f));
		const tries = [];
		segs.forEach((s, i)=>{ tries.push(segs.filter((_, j)=>j !== i), segs.map((x, j)=>(j === i ? `${x.split('\n')[0]}\n\n` : x)), segs.map((x, j)=>(j === i ? x.replace(/^([^：\n]{1,8})：.*$/gm, '$1：') : x))); });
		tries.push([raw(f).replace(/^(出生时间：\d{4}-\d{2}-\d{2}) .*$/m, '$1')], [raw(f).replace(/^出生时间：.*$/m, '出生时间：')]);
		tries.forEach((l)=>['curated', 'full'].forEach((level)=>{
			const d = build(f, k, level, l.join(''));
			expect(renderMarkdown(say(k, d))).not.toMatch(/undefined|NaN|\[object|Invalid/);
		}));
		expect(spy).not.toHaveBeenCalled();
	});
	test('此刻落在所有时期之前或之后也不出错', ()=>{
		[new Date(1950, 0, 1), new Date(2250, 0, 1)].forEach((now)=>expect(md(f, 'full', raw(f), now)).not.toMatch(/undefined|NaN|\[object|Invalid/));
	});
});

describe('此刻的主期、子期、起止', ()=>{
	const now = (f)=>part(md(f, 'curated'), '此刻');
	test('法达:月亮主限、太阳子限', ()=>{
		expect(now('firdaria')).toMatch(/主限：月亮/);
		expect(now('firdaria')).toMatch(/主限起止：2021-05-17 – 2030-05-18/);
		expect(now('firdaria')).toMatch(/子限：太阳/);
		expect(now('firdaria')).toMatch(/下一子限：金星 · 2027-10-21/);
	});
	test('黄道释放:快照只给一级期,二、三级由版式补出,与快照给的二级期逐条相同', ()=>{
		const t = now('zodialrelease');
		expect(t).toMatch(/一级期：巨蟹 · 期主 月亮/);
		expect(t).toMatch(/二级期起止：2026-02-08 – 2028-04-28/);
		const given = raw('zodialrelease-l2').split('\n').map((l)=>l.match(/^L2-\d+：(\S+?)-(\d{4}-\d{2}-\d{2})/)).filter(Boolean);
		expect(given.length).toBeGreaterThan(10);
		const mine = md('zodialrelease', 'full');
		given.forEach((m)=>expect(`${m[1]} ${m[2]} ${mine.indexOf(m[2]) >= 0}`).toBe(`${m[1]} ${m[2]} true`));
	});
	test('十年大运:补出的子期与快照「当前所处」一致', ()=>{
		const cur = raw('decennials').match(/^当前所处：L1 (\S+?)期（(\S+) 至 (\S+)）.*?L2 (\S+?)期（(\S+) 至 (\S+)）/m);
		const t = now('decennials');
		expect(t).toContain(`主期：${cur[1]}`);
		expect(t).toContain(`主期起止：${cur[2]} – ${cur[3]}`);
		expect(t).toContain(`子期：${cur[4]}`);
		expect(t).toContain(`子期起止：${cur[5]} – ${cur[6]}`);
	});
	test('129 年与巴尔比鲁斯:一轮子限走完后的余下一段写明', ()=>{
		expect(now('yearsystem129')).toMatch(/主限：土星/);
		expect(now('balbillus')).toMatch(/子限：余下无子限/);
		expect(now('balbillus-cycle')).not.toMatch(/余下无子限/);
	});
	test('行星年龄、三分主星、界推运', ()=>{
		expect(now('planetaryages')).toMatch(/当前主政：太阳 · 金牛 26/);
		expect(now('triplicityrulers')).toMatch(/次三分主星：月亮/);
		expect(now('distributions')).toMatch(/所在界：室女\n- 分配星起止：2021-05-04 – 2029-07-11/);
	});
	test('年龄推进点:年内按天匀推,宫的起止与应期', ()=>{
		// 36 岁在下降点;半年多走 0.6 个年步
		expect(now('agepoint')).toMatch(/年龄点：宝瓶 6°45′ · 第 7 宫/);
		expect(now('agepoint')).toMatch(/下一应期：四分·右 福点 · 2027-02-01/);
	});
	test('时主轮转:期表、事件、月亮日三种', ()=>{
		expect(now('timelords')).toMatch(/当前子段：月亮 · 2026-11-06 – 2027-01-15/);
		expect(now('timelords-moving')).toMatch(/最近一件：冥王星 刑·左 · 36\.4岁 · 2026-10-12/);
		expect(now('timelords-moonnine')).toMatch(/当前段主：巨蟹 · 月亮/);
		expect(part(md('timelords-moondays', 'curated'), '三个时刻')).toMatch(/\| 40 \| \+180° \| 39\.87 \| 1990-06-27 \|/);
	});
	test('主期表的当前行与「此刻」是同一期', ()=>{
		expect(currentRow(build('timelords'), 'duanbiao')).toContain('2026-05-18');
		expect(currentRow(build('agepoint'), 'gong')).toContain('2026-05-18');
	});
	test('换一个日子,当前期跟着换', ()=>{
		expect(part(md('firdaria', 'curated', raw('firdaria'), new Date(2031, 0, 1)), '此刻')).toMatch(/主限：土星/);
		expect(part(md('agepoint', 'curated', raw('agepoint'), new Date(1991, 0, 1)), '此刻')).toMatch(/第 1 宫/);
	});
});

describe('一条应期都不丢', ()=>{
	test('界推运:完整档的起止到秒;推运时间、子限年数在版面上也有', ()=>{
		const at = raw('distributions').match(/\d{4}-\d\d-\d\d \d\d:\d\d:\d\d(?= \|)/g);
		expect(at.length).toBeGreaterThan(20);
		const t = md('distributions', 'full');
		expect(at.filter((x)=>t.indexOf(x) < 0)).toEqual([]);
		const cells = (f)=>JSON.stringify(build(f).sections.find((s)=>s.id === 'qiyu').blocks.filter((b)=>b.on === 'paper'));
		const subs = raw('yearsystem129').split('\n').map((l)=>l.split('|').map((x)=>x.trim())).filter((r)=>/^\d{4}-/.test(r[3] || ''));
		expect(cells('yearsystem129')).toMatch(/\d 年"/);
		expect(subs.length).toBeGreaterThan(40);
		// Balbillus 各子限年数处处相同,只有被主限末尾截短的另写一句
		expect(cells('balbillus')).not.toMatch(/\d 年"/);
	});
	test('年龄推进点:每件应期都在全表与方阵里', ()=>{
		const line = raw('agepoint').split('\n').find((l)=>/^关键岁数/.test(l));
		const events = readAgeEvents(line);
		expect(events).toHaveLength(line.split('；').length);
		const t = md('agepoint', 'full');
		const all = part(t, '全部应期');
		const grid = part(t, '各点应期（岁）');
		events.forEach((e)=>{ expect(all).toContain(`${e.how} ${e.point}`); expect(all).toContain(e.date); expect(grid).toMatch(new RegExp(`(^|[ |])${`${e.age}`.replace('.', '\\.')}([ ,|]|$)`, 'm')); });
	});
	test('波斯向运:每个日期都在;与四轴同点的宫头只写四轴,其余宫头按四轴核过编号', ()=>{
		const src = raw('persiandirected');
		const t = part(md('persiandirected', 'full'), '全部应期');
		const dates = Array.from(new Set(src.split('◆')[0].match(/\d{4}-\d{2}-\d{2} \|/g)));
		expect(dates.length).toBeGreaterThan(150);
		expect(dates.filter((d)=>t.indexOf(d) < 0)).toEqual([]);
		expect(t).not.toMatch(/第 (1|4|7|10) 宫头/);
		// 火星 35.59 岁合中天;快照把中天那个宫头写成「1宫头」
		expect(src).toMatch(/\| 35\.59 \| 2025-12-17 \| 火 \| 0º \| 1宫头 \|/);
		expect(t).toMatch(/\| 35\.59 \| 2025-12-17 \| 火星 \| 合 中天；冲 天底 \|/);
	});
	test('宫头编号:以同一次应期的四轴为准;没有四轴同点就不改', ()=>{
		const r = (point, cusp)=>({ age: 1, date: '2000-01-01', star: '火星', deg: 0, point, cusp });
		expect(cuspShift([r('中天', 0), r('', 1)])).toBe(9);
		expect(cuspShift([r('上升', 0), r('', 1)])).toBe(0);
		expect(cuspShift([r('', 1)])).toBe(null);
	});
	test('数字相位:一百二十岁每岁一行,激活的星与快照相同', ()=>{
		const t = part(md('keypoints', 'full'), '逐岁激活');
		const src = raw('keypoints').split('\n').filter((l)=>/^\| \d+ \|/.test(l));
		expect(src.length).toBeGreaterThanOrEqual(120);
		const mine = rows(t).filter((l)=>/^\| (\*\*)?\d+/.test(l));
		expect(mine).toHaveLength(src.length);
		const count = (s)=>(s.trim() === '-' || s.trim() === '—' ? 0 : s.split(/[·、]/).length);
		src.forEach((l, i)=>{ const a = l.split('|'), b = mine[i].split('|'); expect([i, count(b[4]), count(b[5])]).toEqual([i, count(a[3]), count(a[4])]); });
	});
});

test('时主的三种写法:一颗星、座与座主、段主与子主', ()=>{
	expect([lordOf('木').short, lordOf('巨蟹(月)').star, lordOf('火 / 土').short]).toEqual(['木星', '月亮', '火星']);
});

test('轮主:七位一轮接得上才归各主年岁,接不上就不列', ()=>{
	const ring = ['木星', '太阳', '水星', '金星', '月亮', '火星', '土星'];
	const all = Array.from({ length: 9 }, (_, i)=>({ age: 23 + i, star: ring[i % 7] }));
	const w = turnAges(all);
	expect(w).toHaveLength(7);
	expect(w.find((x)=>x.now)).toMatchObject({ name: '木星' });
	expect(w.find((x)=>x.now).ages.slice(0, 4)).toEqual([2, 9, 16, 23]);
	expect([].concat(...w.map((x)=>x.ages)).sort((a, b)=>a - b)).toEqual(Array.from({ length: 100 }, (_, i)=>i));
	expect(turnAges(all.map((x, i)=>(i === 8 ? { ...x, star: '月亮' } : x)))).toBe(null);
	expect(turnAges(all.slice(0, 6))).toBe(null);
});

test('子期网格各排列数取匀,不剩一列孤零零一排;整行着重的行记成当前行', ()=>{
	const groups = Array.from({ length: 13 }, (_, i)=>({ name: `${i}`, rows: [{ cell: 'x', text: [] }] }));
	const heads = subGrid(groups, ['主期'], { per: 6, brief: true }).filter((b)=>b.on === 'paper').map((b)=>b.headers.filter(Boolean).length);
	expect(heads).toEqual([5, 5, 3]);
	expect(lit(table(['a', 'b'], [['1', '2'], [strong('3'), '']])).current).toBe(1);
	expect(lit(table(['a', 'b'], [['1', '2'], [strong('3'), '4']])).current).toBe(undefined);
});

test('带上本命七政时,主星后面写出宫与主宰', ()=>{
	const extra = { natal: { 木星: { sign: '巨蟹', deg: 10, min: 0, house: 12, rules: [6, 9] } } };
	const k = 'timelords';
	const t = renderMarkdown(say(k, build(k, k, 'curated', raw(k).replace('日，36.00', '木，36.00'), NOW, extra)));
	expect(part(t, '此刻')).toMatch(/当前段主：木星 · .*第 12 宫 · 主宰宫 6, 9/);
});

test('认不出的快照不套专门版式', ()=>{
	['firdaria', 'agepoint', 'persiandirected', 'keypoints', 'timelords', 'balbillus'].forEach((k)=>expect(own(build(k, k, 'full', '[别的段]\n一行字\n'), k)).toBe(false));
});
