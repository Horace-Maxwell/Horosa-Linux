// 二次推运(回归黄道)与恒星推运 · 导出文档。此刻推运日月走到哪里 → 二次推运触及本命 → 本命与三种推运的位置 → 三次、小推运的相位 → 十二宫 → 虚点 → 口径。
import { raw, num, list, join, table, section, trimTable } from '../cells';
import { orbText, signIndex } from '../natalFacts';
import { signDeg, signLon } from './directionsKit';
import { PHASES_8, computeLunationPhase } from '../../../lunationPhase';
import {
	NATAL, MOVING, natalHead, headOf, yearsOld, readRing, houseLookup, wholeSignRules, withPhase, aspectTable, aspectRow, compareTable, houseCell, rulesCell, stateCell, changeCell,
	pointsSections, housesOf, lordCells, LORD_HEADS, notesOf, koujing, nowPart, momentName, lonCellOf, signOf, jdOf, textOf, norm180, norm360, speedAt, reach, matchSky, YEAR, fullName,
} from './progressionsKit';
import { lonAt, nextAt, angleDays } from './progressedSky';

const CFG = {
	prog: { name: '二次推运', seg: /^二次推运/ },
	vedicprog: { name: '恒星推运', seg: /^恒星推运/ },
};
const POS = '时段盘配置 二次推运位置';
const WINDOW = 3;   // 正相日子只给前后三年内的
const NAMES = MOVING.concat(['上升', '中天']);
const phaseName = (i)=>PHASES_8[i].name.replace(/^.+ · /, '');
const MONTH = { 朔望月: 29.530589, 恒星月: 27.321661 };

// 一段里「◆ 某法 推运位置」「◆ 某法 与本命相位」各一张表,推运时刻、月长算法写在小标题下面
function readMethods(snap, title){
	const out = {};
	const get = (n)=>{ out[n] = out[n] || { name: n, rows: [], aspects: [] }; return out[n]; };
	snap.tables(title).forEach((t)=>{
		const m = t.sub.match(/^(\S+) (推运位置|与本命相位)$/);
		const o = get(m ? m[1] : '二次推运');
		if(m && m[2] === '与本命相位'){ o.aspects = t.rows.map((r)=>aspectRow(r[0], r[1], r[2], r[3])).filter((x)=>Number.isFinite(x.orb)); return; }
		o.rows = t.rows.map((r)=>({ name: fullName(r[0]), cell: signDeg(r[1]), lon: signLon(r[1]), speed: r[2] === undefined ? null : Number(r[2]) })).filter((r)=>r.lon !== null);
	});
	let at = '';
	snap.lines(title).forEach((l)=>{
		const h = l.match(/^◆ (\S+) /);
		if(h){ at = h[1]; }
		const k = l.match(/^(推运时刻|月长算法)：(.+)$/);
		if(k && at){ get(at)[k[1] === '推运时刻' ? 'when' : 'month'] = k[2].trim(); }
	});
	return out;
}

export const buildProgressionsDoc = (key)=>(snap, { now, level = 'curated', extra = {} })=>{
	const cfg = CFG[key];
	const seg = snap.titles.find((x)=>cfg.seg.test(x));
	const M = readMethods(snap, POS);
	const S = M['二次推运'];
	if(!seg || !S || !S.rows.length){ return null; }
	const full = level === 'full';
	const birth = natalHead(snap, extra, now);
	const natal = readRing(snap, NATAL);
	const target = `${snap.kv(seg, '目标日期')}`.replace(/（.*$/, '').trim();
	const targetJd = jdOf(target, birth.zone);
	const life = birth.jd !== null && targetJd !== null ? targetJd - birth.jd : null;

	// 每种推运:推运时刻、一日折多少寿数、与星历对上没有
	const month = (Object.keys(MONTH).find((k)=>`${(M['小推运'] || {}).month || ''}`.indexOf(k) === 0));
	const RATE = { 二次推运: YEAR, 三次推运: 27.321661, 小推运: month ? YEAR / MONTH[month] : 0 };
	const natalSky = birth.jd !== null ? matchSky(natal.rows.map((r)=>({ name: r.name, lon: r.pos.lon })), birth.jd) : null;
	const list0 = ['二次推运', '三次推运', '小推运'].map((n)=>M[n]).filter((m)=>m && m.rows.length);
	list0.forEach((m)=>{
		m.rate = RATE[m.name] || 0;
		m.jd = m === S && life !== null ? birth.jd + life / YEAR : jdOf(m.when, birth.zone);
		m.sky = m.jd ? matchSky(m.rows, m.jd) : null;
		m.by = {};
		m.rows.forEach((r)=>{ m.by[r.name] = r; });
		// 三王星快照只在相位里出现,位置由同一刻的星历补(先与七政对过)
		if(m.sky){ MOVING.filter((n)=>!m.by[n]).forEach((n)=>{ const lon = norm360(lonAt(n, m.jd) + m.sky.shift); m.by[n] = { name: n, lon, cell: lonCellOf(lon) }; }); }
	});
	// 恒星推运的本命一圈快照照盘面黄道写(多半是回归黄道):两圈各与星历相差多少,一减就是要挪的度数
	const shift = S.sky && natalSky ? norm180(S.sky.shift - natalSky.shift) : 0;
	const moved = Math.abs(shift) > 0.05;
	const mixed = key === 'vedicprog' && !moved && !(S.sky && natalSky) && !/恒星/.test((birth.head.find((x)=>x.k === '黄道') || {}).v || '');   // 换不过来:不拿两种黄道的位置相比
	const at = (n)=>(natal.by[n] ? norm360(natal.by[n].pos.lon + shift) : null);
	const asc = at('上升') === null ? -1 : signIndex(signOf(at('上升')));
	const find = houseLookup(natal);
	const houseAt = (lon)=>(mixed || !Number.isFinite(lon) ? 0 : find(norm360(lon - shift)));

	const aspects = (m)=>withPhase(m.aspects, {
		lonA: (n)=>(m.by[n] ? m.by[n].lon : null), lonB: (n)=>(mixed ? null : at(n)),
		speed: (n)=>(MOVING.includes(n) ? (m.sky ? speedAt(n, m.jd) : (m.by[n] || {}).speed) : (m === S ? 1 : null)),   // 四轴只有二次推运里走得慢,才谈入离
		when: (n, gap)=>{
			if(m === S && m.sky && targetJd !== null && birth.lat !== null && ['上升', '中天'].includes(n)){ const d = angleDays(n, m.by[n].lon - m.sky.shift, gap, birth.lat); return d === null ? '' : textOf(targetJd + d, birth.zone, 'day'); }
			if(!m.sky || !m.rate || targetJd === null || !MOVING.includes(n)){ return ''; } const t = reach(n, m.jd, gap, WINDOW * YEAR / m.rate); return t === null ? '' : textOf(targetJd + (t - m.jd) * m.rate, birth.zone, m === S ? 'month' : 'day');
		},
	});
	S.hits = aspects(S);
	const FROM = [POS, seg];

	// ── 此刻
	const sunNow = S.by['太阳'];
	const moonNow = S.by['月亮'];
	const lifeText = (t)=>(t ? raw(textOf(targetJd + (t - S.jd) * YEAR, birth.zone, 'month')) : '');
	const lonNow = (n)=>(t)=>norm360(lonAt(n, t) + S.sky.shift);
	const live = S.sky && targetJd !== null && moonNow && sunNow;
	// 推运日月:走到哪里,几时换座、换宫
	const lights = [['太阳', 40], ['月亮', 6]].filter(([n])=>S.by[n]).map(([n, span])=>{
		const r = S.by[n];
		const h = houseAt(r.lon);
		if(!live){ return [n, r.cell, houseCell(h), '', '']; }
		const step = n === '太阳' ? 2 : 0.25;
		const edge = Math.floor(r.lon / 30 + 1) * 30;
		const cusp = h && natal.cusps.find((c)=>c.house === (h % 12) + 1);
		const t1 = nextAt((t)=>norm180(lonNow(n)(t) - edge), S.jd, step, span);
		const t2 = cusp ? nextAt((t)=>norm180(lonNow(n)(t) - norm360(cusp.pos.lon + shift)), S.jd, step, span * 1.6) : null;
		return [n, r.cell, houseCell(h), t1 ? join([signOf(edge + 0.5), lifeText(t1)], ' · ') : '', t2 ? join([num(cusp.house), lifeText(t2)], ' · ') : ''];
	});
	const phase = [];
	if(sunNow && moonNow){
		const el = norm360(moonNow.lon - sunNow.lon);
		const i = PHASES_8.indexOf(computeLunationPhase(el));
		phase.push({ k: '月相', v: join([phaseName(i), raw(orbText(el))], ' ') });
		const t3 = live ? nextAt((t)=>norm180(lonAt('月亮', t) - lonAt('太阳', t) - (i + 1) * 45), S.jd, 0.25, 5) : null;
		if(t3){ phase.push({ k: '下一相', v: join([phaseName((i + 1) % 8), lifeText(t3)], ' ') }); }
	}
	const age = yearsOld(birth, targetJd);
	const cike = nowPart([{ k: '时刻', v: raw(target.replace(/:00$/, '')) }, { k: '年龄', v: age === null ? '' : num(age.toFixed(2)) }, ...phase],
		trimTable(table(['推运', '位置', '落宫', '下一座', '下一宫'], lights, { aligns: ['left', 'left', 'right'] })), FROM.concat('当前时点'), `${momentName(snap, now, target)}的${cfg.name}`);

	const main = section('chuji', 'relation', `${cfg.name}与本命的相位`, aspectTable(S.hits, ['推运']), { from: FROM, lead: true });

	// ── 本命与二次推运
	const names = NAMES.filter((n)=>natal.by[n] || S.by[n]);
	const nr = (n)=>natal.by[n];
	const signA = (n)=>(at(n) === null || mixed ? '' : signOf(at(n)));
	const hb = (n)=>(S.by[n] ? houseAt(S.by[n].lon) : 0);
	const ha = (n)=>(nr(n) ? nr(n).house : 0);
	const arc = (n)=>{ if(mixed || !S.by[n] || at(n) === null || ['上升', '中天'].includes(n)){ return ''; } const d = norm180(S.by[n].lon - at(n)); const v = (n === '太阳' || n === '月亮') && d < 0 ? d + 360 : d; return raw(`${v < 0 ? '−' : '+'}${orbText(v)}`); };
	// 慢星一天只走一分上下,用三位小数写
	const daily = (m, n)=>{ const v = MOVING.includes(n) ? (m.sky ? speedAt(n, m.jd) : (m.by[n] || {}).speed) : null; return v === null || v === undefined || !Number.isFinite(v) ? '' : raw(`${v < 0 ? '−' : ''}${Math.abs(v).toFixed(3)}°`); };
	const GA = '本命';
	const GB = cfg.name;
	const natalRules = (n)=>(!nr(n) || nr(n).axis ? '' : (moved ? rulesCell({ rules: wholeSignRules(n, asc) }) : rulesCell(nr(n))));
	const compare = section('duizhao', 'chart', `本命与${cfg.name}`, compareTable(names, [
		['星', (n)=>n],
		[mixed ? '回归' : '位置', (n)=>(at(n) === null ? '' : (moved ? lonCellOf(at(n)) : nr(n).pos.cell)), 'left', GA, mixed ? '本命位置（回归）' : '本命位置'],
		extra.showHouse === 0 ? null : ['宫', (n)=>houseCell(ha(n)), 'right', GA, '本命宫'], extra.showRuler === 0 ? null : ['主宰宫', natalRules, 'left', GA],
		full && !moved ? ['界主', (n)=>(nr(n) && !nr(n).axis ? nr(n).pos.term : ''), 'left', GA, '本命界主'] : null,
		['状态', (n)=>(nr(n) && !nr(n).axis ? (mixed ? '' : stateCell({ ...nr(n), pos: { ...nr(n).pos, sign: signA(n) } })) : ''), 'left', GA, '本命状态'],
		['位置', (n)=>(S.by[n] ? S.by[n].cell : ''), 'left', GB, '推运位置'], ['落宫', (n)=>houseCell(hb(n)), 'right', GB, '落本命宫'], ['移动', arc, 'right', GB], ['日速', (n)=>daily(S, n), 'right', GB],
		['变化', (n)=>changeCell(signA(n), S.by[n] ? signOf(S.by[n].lon) : '', ha(n), hb(n)), 'left', GB],
	]), { from: [NATAL, POS], lead: true });

	// ── 三次推运与小推运
	const rest = list0.filter((m)=>m !== S);
	rest.forEach((m)=>{ m.hits = aspects(m); });
	const both = rest.length ? section('sanci', 'detail', rest.length > 1 ? '三次推运与小推运' : rest[0].name, compareTable(names.filter((n)=>rest.some((m)=>m.by[n])), [['星', (n)=>n]].concat(...rest.map((m)=>[
		['位置', (n)=>(m.by[n] ? m.by[n].cell : ''), 'left', m.name, `${m.name}位置`], ['落宫', (n)=>(m.by[n] ? houseCell(houseAt(m.by[n].lon)) : ''), 'right', m.name, `${m.name}落宫`], ['日速', (n)=>daily(m, n), 'right', m.name, `${m.name}日速`],
	]))), { from: FROM }) : null;
	const more = rest.filter((m)=>m.hits.length).map((m)=>section(m.name === '三次推运' ? 'sancixiangwei' : 'xiaotuiyun', 'detail', `${m.name}与本命的相位`, aspectTable(m.hits, ['推运']), { from: FROM }));

	// ── 十二宫、虚点
	const inP = (h)=>list(MOVING.filter((n)=>S.by[n] && houseAt(S.by[n].lon) === h));
	const houses = natal.cusps.length ? section('gongwei', 'chart', '十二宫', table(['宫', moved ? '宫头（回归）' : '宫头', moved ? '宫头（恒星）' : '界主', ...LORD_HEADS, '本命宫内', '推运落入'], housesOf(moved ? { ...natal, cusps: natal.cusps.map((c)=>({ ...c, pos: { ...c.pos, sign: signOf(c.pos.lon + shift) } })) } : natal).map((h)=>[num(h.no), h.pos.cell, moved ? lonCellOf(h.pos.lon + shift) : h.pos.term, ...lordCells(h), list(h.in), inP(h.no)]), { aligns: ['right', 'left', 'left', 'left', 'right'] }), { from: [NATAL, POS] }) : null;
	// 对照表里没有的:交点、福点、虚点;换算过黄道的,把照登的本命原位也放在这里
	const points = full ? pointsSections(natal, null, [], [NATAL], { head: '位置', first: (moved ? MOVING : []).concat(['北交', '南交', '福点']).filter((n)=>natal.by[n]), ...(moved ? { title: '本命各点（回归黄道）', tag: '（回归黄道）' } : { title: '本命的交点与虚点' }) }) : [];

	// ── 口径
	const how = { 二次推运: '一日行一年', 三次推运: '一日行一月', 小推运: '一月行一年' };
	const rules = koujing([
		...list0.map((m)=>({ k: m.name, v: join([how[m.name], raw(m.when ? m.when.replace(/:\d\d$/, '') : (m.jd ? textOf(m.jd, birth.zone) : ''))], ' · ') })),
		{ k: '月长算法', v: (M['小推运'] || {}).month },
		moved ? { k: '岁差', v: raw(orbText(shift)) } : null,
		{ k: '上升、中天', v: '取推运那一刻的实际天象：二次推运里，寿数每过一日约进 1 度，一年走完一周。' },
		S.sky ? { k: '正相日期', v: '推运星按当时行度走到正相位的日子，只列前后三年以内的；二次推运的行星到月，其余到日。' } : null,
		{ k: '日速', v: '推运那一刻每日的行度，负号是逆行。' }, { k: '落宫', v: '推运点落在本命盘的第几宫。' },
	].filter(Boolean).concat(notesOf(snap).filter((it)=>full || it.k !== '读法')), birth, ['方法说明', seg, NATAL]);

	return { key, tech: cfg.name, title: cfg.name, head: headOf(birth), sections: [cike, compare, main, both, ...more, houses, ...points, rules].filter(Boolean) };
};
