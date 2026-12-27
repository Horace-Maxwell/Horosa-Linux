// 波斯向运 · 导出文档。此刻前后的应期 → 一生合与冲(七政、四轴、福点)→ 全部应期 → 规则。
import { raw, num, join, list, strong, section, table } from '../cells';
import { fullName, SEVEN } from '../natalFacts';
import { civilDayDiffOfStr } from '../../../dateStrSafe';
import { birthOf, ageText, lit, nowSection, methodItems, ruleSection, today } from './timelordKit';

const BASE = ['起盘信息'];
const SEG = '波斯向运（Persian Directed）';
const ASPECT = { 0: '合', 60: '六合', 90: '刑', 120: '拱', 180: '冲' };
const ANGLE = { 上升: 1, 天底: 4, 下降: 7, 中天: 10 };
const MAJOR = SEVEN.concat(Object.keys(ANGLE), '福点');

// 宫头编号照同一次应期里的四轴核过:快照的编号是按黄经排的,第几个不一定就是第几宫
export function cuspShift(rows){
	const votes = {};
	const at = {};
	rows.forEach((r)=>{ const k = `${r.age}|${r.date}|${r.star}|${r.deg}`; (at[k] = at[k] || []).push(r); });
	Object.keys(at).forEach((k)=>{
		const angle = at[k].find((r)=>ANGLE[r.point]);
		if(!angle){ return; }
		at[k].forEach((r)=>{ if(r.cusp){ const d = (ANGLE[angle.point] - r.cusp + 12) % 12; votes[d] = (votes[d] || 0) + 1; } });
	});
	const best = Object.keys(votes).sort((a, b)=>votes[b] - votes[a])[0];
	return best === undefined ? null : Number(best);
}

export function buildPersianDoc(snap, { now, level = 'curated', extra = {} }){
	const seg = snap.has(SEG) ? SEG : snap.titles.find((x)=>/^波斯向运/.test(x));
	const t = seg ? snap.tables(seg)[0] : null;
	if(!t || !t.rows.length){ return null; }
	const full = level === 'full';
	const birth = birthOf(snap, BASE, { now, extra });
	const rows = t.rows.map((r)=>{
		const cusp = `${r[4] || ''}`.match(/^(\d+)宫头$/);
		return { age: Number(r[0]), date: r[1] === '-' ? '' : r[1], star: fullName(r[2]), deg: parseInt(r[3], 10), cusp: cusp ? Number(cusp[1]) : 0, point: cusp ? '' : fullName(r[4] === '天顶' ? '中天' : r[4]) };
	}).filter((r)=>Number.isFinite(r.age));
	if(!rows.length){ return null; }
	const shift = cuspShift(rows);
	// 象限宫制里第 1、4、7、10 宫头就是四轴:同一次应期不重复写
	const seen = {};
	rows.forEach((r)=>{ if(ANGLE[r.point]){ seen[`${r.age}|${r.star}|${r.deg}|${ANGLE[r.point]}`] = true; } });
	const used = rows.map((r)=>(r.cusp ? { ...r, cusp: ((r.cusp - 1 + (shift || 0)) % 12) + 1 } : r)).filter((r)=>!(r.cusp && seen[`${r.age}|${r.star}|${r.deg}|${r.cusp}`]));

	const day = today(now);
	const rel = (d)=>(d ? civilDayDiffOfStr(day, d) : NaN);
	// 同一颗星同一天的几件并成一行
	const merge = (l)=>{ const out = []; l.forEach((r)=>{ const last = out[out.length - 1]; if(last && last.age === r.age && last.date === r.date && last.star === r.star){ last.hits.push(r); }else{ out.push({ age: r.age, date: r.date, star: r.star, hits: [r] }); } }); return out; };
	// 盘上没有哪个宫头与四轴同点(整宫制)就核不出编号,只能写明是按黄经数的
	const point = (r)=>(r.cusp ? (shift === null ? `黄经序第 ${r.cusp} 个宫头` : `第 ${r.cusp} 宫头`) : r.point);
	const hits = (g)=>list(Object.keys(ASPECT).map(Number).filter((d)=>g.hits.some((r)=>r.deg === d)).map((d)=>join([ASPECT[d], list(g.hits.filter((r)=>r.deg === d).map(point))], ' ')), '；');
	const groups = merge(used);
	const k = groups.findIndex((g)=>rel(g.date) > 0);
	const FROM = [seg, '当前时点'];
	const asTable = (l, opts)=>{
		const rowsOut = l.map((g)=>[num(g.age), raw(g.date), g.star, hits(g)]);
		const n = l.findIndex((g)=>rel(g.date) > 0);
		if(n >= 0){ rowsOut.splice(n, 0, [strong(num(ageText(birth.age))), strong(raw(day)), strong('此刻'), '']); }
		return lit(table(['年龄', '日期', '向运星', '本命点'], rowsOut, { aligns: ['left'], ...opts }));
	};

	const soon = (g)=>(g ? join([g.star, hits(g), raw(g.date)], ' · ') : '');
	const directed = (snap.kv('当前时点', '当前向运年龄').match(/^([\d.]+)/) || [])[1];
	const head = snap.lines(seg).find((l)=>/向运\(|周期律/.test(l)) || '';
	const rate = head.match(/^黄经象征向运\((.+?)\)：/);
	const converse = /逆向/.test(head);
	const nowSec = k >= 0 ? nowSection([
		{ k: '向运年龄', v: directed ? num(directed) : num(ageText(birth.age)) }, { k: '上一应期', v: k > 0 ? soon(groups[k - 1]) : '' }, { k: '下一应期', v: soon(groups[k]) }, { k: '再下一应期', v: soon(groups[k + 1]) },
	].map((x)=>[x]), FROM) : null;
	// 完整档后面有全表,这里只取近几年;精选档没有全表,多取几年
	const near = groups.filter((g)=>rel(g.date) > (full ? -2 : -3) * 365.25 && rel(g.date) < (full ? 4 : 6) * 365.25);
	const around = near.length ? section('qianhou', 'now', '此刻前后的应期', asTable(near), { from: FROM, lead: true }) : null;
	const strongOnes = merge(used.filter((r)=>(r.deg === 0 || r.deg === 180) && MAJOR.includes(r.point)));
	const major = strongOnes.length ? section('hechong', 'now', '一生合与冲（七政、四轴、福点）', asTable(strongOnes), { from: FROM }) : null;
	const all = full ? section('quanbu', 'timeline', '全部应期', asTable(groups, { span: '12' }), { level: 'full', from: FROM }) : null;

	const year = (snap.lines(seg).find((l)=>/^年长：/.test(l)) || '').replace(/^年长：/, '');
	const moment = snap.kv('当前时点', '当前向运年龄').match(/推运时间 (-?\d[\d: -]+\d)/);
	const rules = ruleSection([
		{ k: '推进速率', v: rate ? rate[1] : (/周期律/.test(head) ? '七龄周期律' : '') }, { k: '方向', v: head ? (converse ? '逆向' : '顺向') : '' }, { k: '年长', v: year }, { k: '推运时间', v: moment ? raw(moment[1]) : '' }, { k: '向运年龄', v: nowSec || !directed ? '' : num(directed) },
		/周期律/.test(head) ? { k: '周期', v: head.replace(/^七龄周期律：/, '') } : null,
		{ k: '本命点', v: '本命宫头不动；第 1、4、7、10 宫头与四轴重合时只写四轴。' },
	].filter(Boolean), methodItems(snap), birth, [seg, '方法说明'].concat(BASE), { full: true });

	return {
		key: 'persiandirected', tech: '波斯向运', title: '波斯向运',
		head: birth.head.concat(birth.full !== null ? [{ k: '周岁', v: num(birth.full) }] : []),
		sections: [nowSec, around, major, all, rules].filter(Boolean),
		from: BASE,
	};
}
