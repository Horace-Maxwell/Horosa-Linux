// 年龄推进点 · 导出文档。此刻走到哪里 → 十二宫各六年 → 此刻前后的应期 → 各点应期年龄方阵 → 全部应期、逐年位置 → 规则。
import { raw, num, join, list, strong, section, table, trimTable } from '../cells';
import { periodBar } from './kit';
import { canonSign, signIndex, fullName } from '../natalFacts';
import { civilDayDiffOfStr } from '../../../dateStrSafe';
import { birthOf, ageText, currentIndex, periodTable, lit, nowSection, span, lonCell, methodItems, ruleSection, pairsOf, today } from './timelordKit';

const BASE = ['起盘信息'];
const SEG = '年龄推进点（Age Point / Huber）';
const EVENT = /^([\d.]+)岁(六合|四分|三分|合|冲)(?:·(左|右))?(\S+?)\((-?\d{1,6}-\d{1,2}-\d{1,2})\)$/;
const COLS = ['合', '六合·左', '六合·右', '四分·左', '四分·右', '三分·左', '三分·右', '冲'];
const ORDER = ['太阳', '月亮', '水星', '金星', '火星', '木星', '土星', '天王星', '海王星', '冥王星', '北交', '福点', '上升', '中天', '下降', '天底'];

export function readAgeEvents(line){
	return `${line || ''}`.replace(/^[^：]*：/, '').replace(/。\s*$/, '').split('；').map((x)=>x.trim().match(EVENT)).filter(Boolean).map((m)=>({ age: Number(m[1]), how: m[3] ? `${m[2]}·${m[3]}` : m[2], point: fullName(m[4] === '天顶' ? '中天' : m[4]), date: m[5] }));
}

export function buildAgepointDoc(snap, { now, level = 'curated', extra = {} }){
	const seg = snap.has(SEG) ? SEG : snap.titles.find((x)=>/^年龄推进点/.test(x));
	const t = seg ? snap.table(seg) : null;
	if(!t || !t.rows.length){ return null; }
	const full = level === 'full';
	const birth = birthOf(snap, BASE, { now, extra });
	const rows = t.rows.map((r)=>{
		const p = `${r[2] || ''}`.match(/^(\S+?)\s*([\d.]+)[°˚]?$/);
		const i = p ? signIndex(canonSign(p[1])) : -1;
		return { age: parseInt(r[0], 10), date: r[1], lon: i < 0 ? null : i * 30 + Number(p[2]), house: parseInt(r[3], 10) };
	}).filter((r)=>Number.isFinite(r.age) && r.lon !== null);
	if(rows.length < 2){ return null; }
	const events = readAgeEvents(snap.lines(seg).find((l)=>/^关键岁数/.test(l)));
	const day = today(now);

	// 逐年之间匀速:宫的分界都在整岁上
	const c = rows.findIndex((r, i)=>rows[i + 1] && civilDayDiffOfStr(r.date, day) >= 0 && civilDayDiffOfStr(rows[i + 1].date, day) < 0);
	const R = rows[c];
	const step = (a, b)=>(b.lon - a.lon + 360) % 360;
	const lonNow = R ? R.lon + step(R, rows[c + 1]) * (civilDayDiffOfStr(R.date, day) / civilDayDiffOfStr(R.date, rows[c + 1].date)) : null;

	// 同一天的几件(轴点成对)并成一条
	const joined = [];
	events.forEach((e)=>{ const last = joined[joined.length - 1]; if(last && last.age === e.age && last.date === e.date){ last.hits.push(e); }else{ joined.push({ age: e.age, date: e.date, hits: [e] }); } });
	const hit = (e)=>join([e.how, e.point], ' ');
	const hits = (g)=>list(g.hits.map(hit), '；');
	const k = joined.findIndex((g)=>civilDayDiffOfStr(day, g.date) > 0);
	const soon = (g)=>(g ? join([hits(g), raw(g.date)], ' · ') : '');

	// 一宫一段
	const houses = [];
	rows.forEach((r)=>{ const last = houses[houses.length - 1]; if(!last || last.house !== r.house){ houses.push({ house: r.house, age: r.age, from: r.date, lon: r.lon, first: r }); } });
	const span12 = houses.slice(0, 12).map((h, i)=>{ const next = houses[i + 1] || rows[rows.length - 1]; const n = rows[rows.findIndex((r)=>r === h.first) + 1]; return { ...h, to: next.from || next.date, end: next.age, rate: n ? step(h.first, n) : null }; }).filter((h)=>h.end > h.age);
	const H = currentIndex(span12, now);

	const FROM = [seg, '当前时点'];
	const nowSec = R ? nowSection([
		{ k: '年龄点', v: join([lonCell(lonNow), { k: 'house', v: R.house }], ' · ') },
		span12[H] ? { k: '本宫年龄', v: num(`${span12[H].age}–${span12[H].end}`) } : null, span12[H] ? { k: '本宫起止', v: span(span12[H].from, span12[H].to) } : null,
		{ k: '上一应期', v: k > 0 ? soon(joined[k - 1]) : '' }, { k: '下一应期', v: soon(joined[k]) },
	].map((x)=>[x]), FROM) : null;
	const twelve = section('gong', 'now', '十二宫', [
		periodBar(span12.map((h)=>({ name: num(h.house), from: h.from, to: h.to })), now, { legend: '格内为宫数。' }),
		periodTable(['宫', '年龄', '起', '止', '入宫位置', '每年行度'], span12.map((h)=>[num(h.house), num(`${h.age}–${h.end}`), raw(h.from), raw(h.to), lonCell(h.lon), h.rate === null ? '' : raw(`${Math.round(h.rate * 100) / 100}°`)]), H, { aligns: ['left', 'left', 'left', 'left', 'left', 'right'] }),
	], { from: FROM });

	const ageNow = R ? R.age : null;
	// 此刻插在它该在的位置
	const lines = (l, opts)=>{
		const out = l.map((g)=>[num(g.age), raw(g.date), hits(g)]);
		const n = l.findIndex((g)=>civilDayDiffOfStr(day, g.date) > 0);
		if(n >= 0 && birth.age !== null){ out.splice(n, 0, [strong(num(ageText(birth.age))), strong(raw(day)), strong('此刻')]); }
		return lit(table(['年龄', '日期', '应期'], out, { aligns: ['left'], ...opts }));
	};
	// 完整档后面有全表,这里只取近几年
	const near = ageNow === null ? [] : joined.filter((g)=>g.age >= ageNow - (full ? 2 : 3) && g.age <= ageNow + (full ? 6 : 11));
	const around = near.length ? section('qianhou', 'now', '此刻前后的应期', lines(near), { from: FROM, lead: true }) : null;
	const points = events.map((e)=>e.point).filter((x, i, a)=>a.indexOf(x) === i).sort((a, b)=>(ORDER.indexOf(a) + 100) % 100 - (ORDER.indexOf(b) + 100) % 100);
	const grid = points.length ? section('fangzhen', 'relation', '各点应期（岁）', trimTable(table(['本命点'].concat(COLS), points.map((p)=>[p].concat(COLS.map((h)=>list(events.filter((e)=>e.point === p && e.how === h).map((e)=>num(e.age)), ', '))))), [0]), { from: FROM }) : null;
	const all = full && joined.length ? section('quanbu', 'timeline', '全部应期', lines(joined, { span: '12' }), { level: 'full', from: FROM }) : null;
	const yearly = full ? section('zhunian', 'timeline', '逐年位置', periodTable(['年龄', '日期', '位置', '宫'], rows.map((r)=>[num(r.age), raw(r.date), lonCell(r.lon), num(r.house)]), c, { aligns: ['left', 'left', 'left', 'right'], span: '12' }), { level: 'full', from: FROM }) : null;

	const set = pairsOf(snap.lines(seg).find((l)=>/推进方式=/.test(l)), ['推进方式', '事件', '年长', '年限']);
	const rules = ruleSection([
		{ k: '推进方式', v: set['推进方式'] }, { k: '应期范围', v: set['事件'] }, { k: '年长', v: set['年长'] }, { k: '推算年限', v: set['年限'] },
		{ k: '左、右', v: '左为顺黄道一侧（本命黄经加角度），右为逆黄道一侧（减角度）。' },
	], methodItems(snap, { names: { 事件: '应期' } }), birth, [seg, '方法说明'].concat(BASE), { full: true });

	return {
		key: 'agepoint', tech: '年龄推进点', title: '年龄推进点',
		head: birth.head.concat(birth.full !== null ? [{ k: '周岁', v: num(birth.full) }] : []),
		sections: [nowSec, around, twelve, grid, all, yearly, rules].filter(Boolean),
		from: BASE,
	};
}
