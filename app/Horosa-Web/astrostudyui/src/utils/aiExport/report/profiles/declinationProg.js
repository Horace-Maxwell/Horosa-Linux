// 赤纬推运 · 导出文档。推运星与本命星同纬(平行)、反纬(反平行)为主:此刻有谁出界 → 二次推运的平行相 → 各星本命与三种推运的赤纬 → 三次、小推运的平行相。
import { raw, num, list, join, table, section, trimTable } from '../cells';
import { orbText, fullName } from '../natalFacts';
import {
	NATAL, MOVING, natalHead, headOf, yearsOld, readRing, compareTable, cellOf, houseCell, rulesCell, stateCell, pointsSections, wideEn, housesOf, lordCells, LORD_HEADS, notesOf, koujing, nowPart, momentName, jdOf, textOf, YEAR, byPhase,
} from './progressionsKit';
import { decAt, decSpeedAt, solve } from './progressedSky';

const POS = '时段盘 赤纬平行/反平行';
const MONTH = { 朔望月: 29.530589, 恒星月: 27.321661 };
const TILT = 23.4366;   // 太阳赤纬的极限,越过它叫出界(与软件赤纬图上那两条线同一数)
const HOW = { 二次推运: '一日行一年', 三次推运: '一日行一月', 小推运: '一月行一年' };

const decCell = (v)=>(v === null || v === undefined || !Number.isFinite(v) ? '' : raw(`${orbText(v)}${v < 0 ? 'S' : 'N'}`));
// 两位小数离界线太近的分不清内外,不写
const outside = (v)=>Number.isFinite(v) && Math.abs(v) - TILT > 0.005;

function readMethods(snap){
	const out = {};
	const get = (n)=>{ out[n] = out[n] || { name: n, dec: {}, pairs: [] }; return out[n]; };
	snap.tables(POS).forEach((t)=>{
		const m = t.sub.match(/^(\S+) (推运赤纬|赤纬平行\/反平行)$/);
		const o = get(m ? m[1] : '二次推运');
		if(m && m[2] === '推运赤纬'){ t.rows.forEach((r)=>{ const v = parseFloat(r[1]); if(Number.isFinite(v)){ o.dec[fullName(r[0])] = v; } }); return; }
		o.pairs = t.rows.map((r)=>({ a: fullName(r[0]), kind: r[1], b: fullName(r[2]), orb: Number(r[3]) })).filter((x)=>Number.isFinite(x.orb));
	});
	let at = '';
	snap.lines(POS).forEach((l)=>{
		const h = l.match(/^◆ (\S+) /);
		if(h){ at = h[1]; }
		const k = l.match(/^(推运时刻|月长算法)：(.+)$/);
		if(k && at){ get(at)[k[1] === '推运时刻' ? 'when' : 'month'] = k[2].trim(); }
	});
	return out;
}

export function buildDeclinationDoc(snap, { now, level = 'curated', extra = {} }){
	const seg = snap.titles.find((x)=>/^赤纬推运/.test(x));
	const M = readMethods(snap);
	const S = M['二次推运'];
	if(!seg || !S){ return null; }
	const full = level === 'full';
	const birth = natalHead(snap, extra, now);
	const natal = readRing(snap, NATAL);
	const own = {};
	((snap.table(NATAL, '本命赤纬') || {}).rows || []).forEach((r)=>{ const v = parseFloat(r[1]); if(Number.isFinite(v)){ own[fullName(r[0])] = v; } });
	const target = `${snap.kv(seg, '目标日期')}`.replace(/（.*$/, '').trim();
	const targetJd = jdOf(target, birth.zone);
	const month = Object.keys(MONTH).find((k)=>`${(M['小推运'] || {}).month || ''}`.indexOf(k) === 0);
	const RATE = { 二次推运: YEAR, 三次推运: 27.321661, 小推运: month ? YEAR / MONTH[month] : 0 };
	const all = ['二次推运', '三次推运', '小推运'].map((n)=>M[n]).filter(Boolean);
	all.forEach((m)=>{
		m.rate = RATE[m.name] || 0;
		m.jd = jdOf(m.when, birth.zone);
		// 星历的赤纬与快照对得上才谈入离、日子
		const seen = Object.keys(m.dec).map((n)=>{ const v = m.jd ? decAt(n, m.jd) : null; return v === null ? 9 : Math.abs(v - m.dec[n]); });
		m.sky = seen.length > 5 && seen.every((x)=>x < 0.06);
		m.hits = byPhase(m.pairs.map((r)=>{
			const side = r.kind === '平行' ? 1 : -1;
			const want = own[r.b] === undefined ? null : own[r.b] * side;   // 反平行:推运点该走到异侧的同一纬度
			const dev = want === null || m.dec[r.a] === undefined ? null : m.dec[r.a] - want;
			if(!m.sky || dev === null || Math.abs(Math.abs(dev) - r.orb) > 0.02){ return { ...r, phase: '', at: '' }; }
			const v = decSpeedAt(r.a, m.jd);
			if(r.orb < 0.006 || !v){ return { ...r, phase: '正相', at: '' }; }
			const gap = dev < 0 ? r.orb : -r.orb;
			const t = m.rate && targetJd !== null ? solve((x)=>decAt(r.a, x) - decAt(r.a, m.jd) - gap, m.jd, gap, v, 3 * YEAR / m.rate) : null;
			return { ...r, phase: gap * v > 0 ? '入相' : '离相', at: t === null ? '' : textOf(targetJd + (t - m.jd) * m.rate, birth.zone, m === S ? 'month' : 'day') };
		}));
	});
	const pairTable = (rows, span)=>{ const cut = rows.findIndex((r)=>r.phase === '离相'); return trimTable(table(['推运', '相位', '本命', '误差', '入离', '正相日期'], rows.map((r)=>[r.a, r.kind, r.b, raw(orbText(r.orb)), r.phase, raw(r.at)]), { aligns: ['left', 'left', 'left', 'right'], ...(cut > 0 ? { breaks: [cut] } : {}), ...(span ? { span } : {}) })); };

	const age = yearsOld(birth, targetJd);
	const oob = (o)=>list(MOVING.filter((n)=>outside(o[n])).map((n)=>join([n, decCell(o[n])], ' ')));
	const cike = nowPart([
		{ k: '时刻', v: raw(target.replace(/:00$/, '')) }, { k: '年龄', v: age === null ? '' : num(age.toFixed(2)) },
		{ k: '二次推运出界', v: oob(S.dec) }, ...all.filter((m)=>m !== S).map((m)=>({ k: `${m.name}出界`, v: oob(m.dec) })), { k: '本命出界', v: oob(own) },
	], [], [POS, seg, NATAL, '当前时点'], `${momentName(snap, now, target)}的赤纬推运`);
	const main = section('chuji', 'relation', '二次推运与本命的平行、反平行', pairTable(S.hits), { from: [POS, seg], lead: true });

	const names = MOVING.filter((n)=>own[n] !== undefined || S.dec[n] !== undefined);
	const diff = (n)=>{ const d = S.dec[n] - own[n]; return Number.isFinite(d) ? raw(`${d < 0 ? '−' : '+'}${orbText(d)}`) : ''; };
	const nr = (n)=>natal.by[n];
	const compare = section('duizhao', 'chart', '本命与推运的赤纬', compareTable(names, [
		['星', (n)=>n], ['位置', (n)=>cellOf(nr(n)), 'left', '本命', '本命位置'], extra.showHouse === 0 ? null : ['宫', (n)=>houseCell((nr(n) || {}).house), 'right', '本命', '本命宫'], extra.showRuler === 0 ? null : ['主宰宫', (n)=>rulesCell(nr(n)), 'left', '本命', '本命主宰宫'],
		full ? ['界主', (n)=>(nr(n) ? nr(n).pos.term : ''), 'left', '本命', '本命界主'] : null, ['状态', (n)=>stateCell(nr(n)), 'left', '本命', '本命状态'], ['赤纬', (n)=>decCell(own[n]), 'right', '本命', '本命赤纬'],
		['赤纬', (n)=>decCell(S.dec[n]), 'right', '二次推运', '二次推运赤纬'], ['移动', diff, 'right', '二次推运'],
		...all.filter((m)=>m !== S).map((m)=>['赤纬', (n)=>decCell(m.dec[n]), 'right', m.name, `${m.name}赤纬`]),
	]), { from: [NATAL, POS], lead: true });
	const more = all.filter((m)=>m !== S && m.hits.length).map((m, i)=>section(`pingxing${i}`, 'relation', `${m.name}与本命的平行、反平行`, pairTable(m.hits, '6,12'), { from: [POS] }));
	const houses = natal.cusps.length ? section('gongwei', 'detail', '本命十二宫', wideEn({ ...trimTable(table(['宫', '宫头', '界主', ...LORD_HEADS, '本命宫内'], housesOf(natal).map((h)=>[num(h.no), h.pos.cell, h.pos.term, ...lordCells(h), list(h.in)]), { aligns: ['right', 'left', 'left', 'left', 'right'] })), span: '6,7,8,12' }, '8,12'), { from: [NATAL] }) : null;
	const points = full ? pointsSections(natal, null, [], [NATAL], { head: '位置', first: ['北交', '南交', '福点'].filter((n)=>natal.by[n]), title: '本命的交点与虚点' }) : [];
	const rules = koujing([
		...all.map((m)=>({ k: m.name, v: join([HOW[m.name], raw(`${m.when || ''}`.replace(/:\d\d$/, ''))], ' · ') })), { k: '月长算法', v: (M['小推运'] || {}).month },
		{ k: '出界', v: '赤纬越过太阳所能到的 23°26′。' }, { k: '平行', v: '两星同在赤道一侧、纬度相同；反平行是一南一北、纬度相同。' },
		all.some((m)=>m.sky) ? { k: '正相日期', v: '推运星走到同纬、反纬的日子，只列前后三年以内的；二次推运到月，其余到日。' } : null,
	].filter(Boolean).concat(notesOf(snap).filter((it)=>full || it.k !== '读法')), birth, ['方法说明', seg, NATAL]);
	return { key: 'jaynesprog', tech: '赤纬推运', title: '赤纬推运', head: headOf(birth), sections: [cike, compare, main].concat(more, [houses], points, rules).filter(Boolean) };
}
