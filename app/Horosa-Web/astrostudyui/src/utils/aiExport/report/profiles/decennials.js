// 十年大运 · 导出文档。此刻各级 → 主期 → 当前主期的子期 → 当前子期的三级期 → 其余 → 设置与规则。
// 快照默认只列主期;往下各级用软件自己的推算函数排,主期日期与快照逐行对过才用。
import { raw, num, join, list, section, subhead, table } from '../cells';
import { periodBar } from './kit';
import { fullName } from '../natalFacts';
import { buildDecennialTimeline, DECENNIAL_TRADITIONAL_PLANETS } from '../../../decennials';
import { birthOf, ageSpan, ageCell, sinceBirth, currentIndex, natalOf, natalCells, NATAL_HEADS, NATAL_ALIGNS, periodTable, nowSection, phase, subGrid, methodItems, ruleSection } from './timelordKit';

const BASE = ['起盘信息', '星盘信息'];
const SET = '十年大运设置';
const NAME = ['土星', '木星', '火星', '太阳', '金星', '水星', '月亮'];   // 与 DECENNIAL_TRADITIONAL_PLANETS 同序
const MONTHS = { 土星: 30, 木星: 12, 火星: 15, 太阳: 19, 金星: 8, 水星: 20, 月亮: 25 };
const DATE = '-?\\d{1,6}-\\d{1,2}-\\d{1,2}(?: \\d{2}:\\d{2})?';
const LINE = new RegExp(`^L([1-4])-(\\d+)：(.+?)-(${DATE}) - (${DATE})(?:（名义：(.+?)）)?(-当前)?$`);

function readRows(snap){
	const title = snap.titles.find((t)=>/^基于.+起运$/.test(t));
	const rows = title ? snap.lines(title).map((l)=>`${l}`.trim().match(LINE)).filter(Boolean).map((m)=>({ level: Number(m[1]), no: Number(m[2]), name: fullName(m[3]), from: m[4], to: m[5], nominal: m[6] || '' })) : [];
	return { title, rows };
}
// 快照里最长的一串不重复的七星,就是分配次序
function ringOf(rows){
	let best = [];
	[1, 2, 3, 4].forEach((n)=>{
		const l = rows.filter((r)=>r.level === n).map((r)=>r.name);
		const ring = l.slice(0, 7);
		if(ring.length === 7 && new Set(ring).size === 7){ best = ring; }
	});
	return best.every((n)=>NAME.includes(n)) ? best : [];
}
const clean = (nodes, no = 0)=>(nodes || []).map((x, i)=>({ level: x.level, no: i + 1 + no, name: NAME[DECENNIAL_TRADITIONAL_PLANETS.indexOf(x.planet)], from: x.startText, to: x.endText, nominal: x.nominal, subs: ()=>clean(x.sublevel) }));
function timeline(birthText, zone, ring, start, set){
	if(ring.length !== 7 || !birthText){ return []; }
	const k = Math.max(0, ring.indexOf(start));
	const order = ring.slice(k).concat(ring.slice(0, k)).map((n)=>DECENNIAL_TRADITIONAL_PLANETS[NAME.indexOf(n)]);
	// 次序已定:给七星排上递增的黄经,推算函数就照这个次序走
	const chart = { params: { birth: birthText, zone }, chart: { isDiurnal: true, objects: order.map((id, i)=>({ id, lon: i + 1 })) } };
	try{
		return clean(buildDecennialTimeline(chart, { startMode: order[0], orderType: 'zodiacal', dayMethod: /Hephaistio/i.test(set['日限体系'] || '') ? 'hephaistio' : 'valens', calendarType: /^365/.test(set['时间口径'] || '') ? 'calendar_365_25' : 'calendar_360' }).list);
	}catch(e){ return []; }
}

export function buildDecennialsDoc(snap, { now, level = 'curated', extra = {} }){
	const z = readRows(snap);
	const own = z.rows.filter((r)=>r.level === 1);
	if(!own.length){ return null; }
	const full = level === 'full';
	const birth = birthOf(snap, BASE, { now, extra });
	const set = {};
	snap.kvs(SET).forEach((it)=>{ set[it.k] = it.v; });
	const at = natalOf(extra);
	const zone = snap.kv('起盘信息', '时区');
	const start = fullName(set['实际起运'] || own[0].name);

	let tops = timeline(birth.text, zone, ringOf(z.rows), start, set);
	const same = tops.length > 0 && own.every((r)=>{ const t = tops[r.no - 1]; return t && t.name === r.name && t.from === r.from && t.to === r.to; });
	if(!same){ tops = own.map((r)=>({ ...r, subs: ()=>[] })); }
	else if(own.length >= 7){ tops = tops.slice(0, own.length); }

	const c1 = currentIndex(tops, now);
	const p1 = tops[c1];
	const l2 = p1 ? p1.subs() : [];
	const c2 = currentIndex(l2, now);
	const p2 = l2[c2];
	const l3 = p2 ? p2.subs() : [];
	const c3 = currentIndex(l3, now);
	const p3 = l3[c3];
	const l4 = p3 ? p3.subs() : [];
	const c4 = l4.findIndex((x, i)=>{ const t = `${now.getFullYear()}-${`${now.getMonth() + 1}`.padStart(2, '0')}-${`${now.getDate()}`.padStart(2, '0')} ${`${now.getHours()}`.padStart(2, '0')}:${`${now.getMinutes()}`.padStart(2, '0')}`; return t >= x.from && (t < x.to || i === l4.length - 1); });
	const p4 = l4[c4];
	const FROM = [z.title, SET, '当前时点'];

	const starts = (x)=>(x ? join([x.name, raw(x.from)], ' · ') : '');
	const nowSec = p1 ? nowSection([
		phase('主期', p1.name, at(p1.name), p1.from, p1.to),
		p2 ? phase('子期', p2.name, at(p2.name), p2.from, p2.to) : [],
		p3 ? phase('三级期', p3.name, at(p3.name), p3.from, p3.to) : [],
		p4 ? phase('四级期', p4.name, at(p4.name), p4.from, p4.to) : [],
		[{ k: '下一子期', v: starts(l2[c2 + 1]) }, { k: '下一主期', v: starts(tops[c1 + 1]) }],
	], FROM) : null;

	// 名义年龄「10年9个月 - 21年6个月」:一头一尾分别译
	const nominal = (r)=>(r.nominal ? join(r.nominal.split(' - '), '–') : '');
	const nat = (r)=>[r.name].concat(natalCells(r.name, at(r.name)));
	const months = (r)=>num(MONTHS[r.name] || '');
	const one = section('zhuqi', 'now', '主期', [
		periodBar(tops.map((p)=>({ name: p.name, from: p.from, to: p.to })), now),
		periodTable(['主期'].concat(NATAL_HEADS, '年龄', '名义年龄', '起', '止'), tops.map((p)=>nat(p).concat(ageSpan(sinceBirth(birth, p.from), sinceBirth(birth, p.to)), nominal(p), raw(p.from), raw(p.to))), c1, { aligns: ['left'].concat(NATAL_ALIGNS) }),
	], { from: FROM });
	const two = l2.length ? section('ziqi', 'now', '当前主期的子期', periodTable(['子期'].concat(NATAL_HEADS, '月数', '起始岁', '起', '止'), l2.map((p)=>nat(p).concat(months(p), ageCell(sinceBirth(birth, p.from)), raw(p.from), raw(p.to))), c2, { aligns: ['left'].concat(NATAL_ALIGNS, 'right', 'right') }), { from: FROM }) : null;
	const three = l3.length ? section('sanji', 'now', '当前子期的三级期', periodTable(['三级期', '起始岁', '起', '止'], l3.map((p)=>[p.name, ageCell(sinceBirth(birth, p.from)), raw(p.from), raw(p.to)]), c3, { aligns: ['left', 'right'] }), { from: FROM }) : null;
	const four = l4.length ? section('siji', 'now', '当前三级期的四级期', periodTable(['四级期', '起'], l4.map((p)=>[p.name, raw(p.from)]), c4), { from: FROM }) : null;

	const cell = (x)=>join([x.name, raw(x.from)], ' ');
	const group = (p, short)=>({ name: p.name, text: [p.name, raw(p.from), raw(p.to)], rows: p.subs().map((x)=>({ cell: short === true ? join([`${x.name}短`, raw(x.from)], ' ') : cell(x), text: [] })) });   // 一排七列时英文用短名
	const near = same ? tops.filter((p, i)=>i !== c1 && (full || c1 < 0 || Math.abs(i - c1) === 1)) : [];
	const others = section('qiyu', 'timeline', full ? '其余主期的子期' : '前后主期的子期', subGrid(near.map((x)=>group(x)), ['主期', '起', '止', '子期（起日）'], { per: 6, order: true, unit: '序', brief: true }), { from: FROM });
	// 三级期:一个主期一张 7×7
	const deepOf = (p)=>{ const [paper, text] = subGrid(p.subs().map((x)=>group(x, true)), ['子期', '起', '止', '三级期（起日）'], { per: 7, brief: true }); return [subhead(join([p.name, raw(`${p.from} – ${p.to}`)], ' ')), paper, text]; };
	const deep = full && same ? section('sanjiquan', 'timeline', '各主期的三级期', [].concat(...tops.map(deepOf)), { level: 'full', from: FROM }) : null;

	// 页面上另选了别的一支(二级以下)而软件推算又对不上时,快照里的行照原样列
	const low = z.rows.filter((r)=>r.level > 1);
	const kept = !same && low.length ? section('yuanbiao', 'timeline', '各级期', table(['级', '序', '主星', '名义年龄', '起', '止'], low.map((r)=>[raw(`L${r.level}`), num(r.no), r.name, nominal(r), raw(r.from), raw(r.to)])), { from: FROM }) : null;
	// 选中的四级期不在此刻这一支时,单列
	const leaf = low.length ? low[low.length - 1] : null;
	const chosen = full && same && leaf && leaf.level === 4 && !l4.some((x)=>x.from === leaf.from) ? section('suoxuan', 'timeline', '页面上选中的一支', table(['级', '主星', '名义年龄', '起', '止'], z.rows.map((r)=>[raw(`L${r.level}`), r.name, nominal(r), raw(r.from), raw(r.to)])), { level: 'full', from: FROM }) : null;

	const order = ringOf(z.rows);
	const rules = ruleSection([
		{ k: '起运主星', v: set['起运主星'] ? (/（/.test(set['起运主星']) ? join(['得时光体', start], ' · ') : start) : start },
		{ k: '分配次序', v: join([set['分配次序'] || '', list(order.slice(order.indexOf(start)).concat(order.slice(0, Math.max(0, order.indexOf(start)))))], ' · ') },
		{ k: '日限体系', v: set['日限体系'] }, { k: '时间口径', v: set['时间口径'] },
	], methodItems(snap), birth, [SET, '方法说明'].concat(BASE), { full });

	return {
		key: 'decennials', tech: '十年大运', title: '十年大运',
		head: birth.head.concat(birth.full !== null ? [{ k: '周岁', v: num(birth.full) }] : []),
		sections: [nowSec, two, three, four, one, kept, others, deep, chosen, rules].filter(Boolean),
		from: BASE.concat(FROM),
	};
}
