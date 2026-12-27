// 双盘一组 · 导出文档:太阳弧、行星弧、小限(整盘同推一段弧)与太阳返照、月亮返照、流年(另起的一张盘)。
// 盘图旁先给此刻与两圈的紧密相位,再是本命与外圈逐星对照、十二宫;完整档接其余相位、虚点、本命细节。
import { raw, num, list, join, strong, table, section, trimTable } from '../cells';
import { SIGNS, SIGN_LORD, orbText, signIndex, fullName, canonSign } from '../natalFacts';
import {
	NATAL, MOVING, natalHead, headOf, yearsOld, readRing, houseLookup, readAspects, withPhase, isKey, isTwin, aspectTable, aspCell, compareTable, cellOf, houseCell, rulesCell, stateCell, changeCell, pointsSections, housesOf, lordCells, LORD_HEADS,
	natalDetailSections, readSetup, setupItems, notesOf, koujing, nowPart, momentName, lonCellOf, signOf, jdOf, textOf, norm180, norm360, speedAt, reach, matchSky, fullYears,
} from './progressionsKit';
import { lonAt, nextAt } from './progressedSky';
import { segmentIndex } from '../../../segmentIndex';

const RING = '时段盘配置';
const ORDER = MOVING.concat(['北交', '南交', '福点', '上升', '中天']);

// 同一条相位写两遍的只留一遍
const dedupe = (rows)=>rows.filter((r, i)=>rows.findIndex((x)=>x.a === r.a && x.b === r.b && x.deg === r.deg && x.orb === r.orb) === i);
const PAIR = { 上升: '下降', 下降: '上升', 中天: '天底', 天底: '中天', 北交: '南交', 南交: '北交' };

// 两张盘共有的后半:十二宫、其余相位、其余虚点、本命细节
function common(snap, { natal, ring, rest, full, name, cols, houseOf, rels, date, aside }){
	const inR = (h)=>list(MOVING.filter((n)=>ring.by[n] && houseOf(ring.by[n].pos.lon) === h));
	const houses = natal.cusps.length ? section('gongwei', 'chart', '本命十二宫', trimTable(table(['宫', '宫头', '界主', ...LORD_HEADS, '本命宫内', `${name}落入`], housesOf(natal).map((h)=>[num(h.no), h.pos.cell, h.pos.term, ...lordCells(h), list(h.in), inR(h.no)]), { aligns: ['right', 'left', 'left', 'left', 'right'] })), { from: [NATAL, RING], ...(aside ? { level: 'full' } : {}) }) : null;
	// 条数多就按入离分成几张:省掉「入离」一列,窄了才并得成两栏
	const groups = rest.length < 12 ? [['其余相位', rest, true]] : [['其余入相相位', (r)=>/^[入正]相$/.test(r.phase)], ['其余离相相位', (r)=>r.phase === '离相'], ['其余相位', (r)=>!r.phase]].map(([t, on])=>[t, rest.filter(on), false]);
	const more = groups.filter((g)=>g[1].length).map(([t, rows, phase], i)=>section(`qiyuxiangwei${i || ''}`, 'detail', t, aspectTable(rows, rels, { date, phase }), { level: 'full', from: ['相位'] }));
	const points = full ? pointsSections(natal, ring, cols, [NATAL, RING]) : [];
	return { houses, more, points, natalMore: full ? natalDetailSections(snap) : [] };
}
const showH = (extra)=>extra.showHouse !== 0;
const showR = (extra)=>extra.showRuler !== 0;
const natalCols = (natal, extra, full)=>[
	['位置', (n)=>cellOf(natal.by[n]), 'left', '本命', '本命位置'], showH(extra) ? ['宫', (n)=>houseCell((natal.by[n] || {}).house), 'right', '本命', '本命宫'] : null, showR(extra) ? ['主宰宫', (n)=>(natal.by[n] && !natal.by[n].axis ? rulesCell(natal.by[n]) : ''), 'left', '本命', '本命主宰宫'] : null,
	full ? ['界主', (n)=>(natal.by[n] && !natal.by[n].axis ? natal.by[n].pos.term : ''), 'left', '本命', '本命界主'] : null, ['状态', (n)=>(natal.by[n] && !natal.by[n].axis ? stateCell(natal.by[n]) : ''), 'left', '本命', '本命状态'],
];

// ── 整盘同推一段弧
const ARC = {
	solararc: { name: '太阳弧', moving: '推进', arc: '太阳弧' },
	planetaryarc: { name: '行星弧', moving: '推进', arc: '弧长' },
	profection: { name: '小限', moving: '推进', arc: '推进弧' },
};
const SOURCES = ['月亮', '太阳', '水星', '金星', '火星', '木星', '土星'];
const Y422 = 365.2421904;

// 弧长:各点「推后 − 本命」都相同才算数;交点可以反着走
function arcOf(natal, ring){
	const d = ring.rows.filter((r)=>natal.by[r.name]).map((r)=>({ name: r.name, v: norm360(r.pos.lon - natal.by[r.name].pos.lon) }));
	if(d.length < 3){ return null; }
	const mid = d.map((x)=>x.v).sort((a, b)=>a - b)[Math.floor(d.length / 2)];
	const same = d.map((x)=>norm180(x.v - mid)).filter((x)=>Math.abs(x) <= 0.05);
	const back = d.filter((x)=>Math.abs(norm180(x.v - mid)) > 0.05);
	return back.every((x)=>/^(北|南)交$/.test(x.name) && Math.abs(norm180(x.v + mid)) < 0.05) ? { v: norm360(mid), fine: norm360(mid + same.reduce((a, b)=>a + b, 0) / same.length), back: back.map((x)=>x.name) } : null;   // fine:各点取平均,抹掉度分取整的零头
}

export const buildArcDoc = (key)=>(snap, { now, level = 'curated', extra = {} })=>{
	const cfg = ARC[key];
	const natal = readRing(snap, NATAL);
	const ring = readRing(snap, RING);
	if(!natal.rows.length || !ring.rows.length){ return null; }
	const full = level === 'full';
	const birth = natalHead(snap, extra, now);
	const set = readSetup(snap);
	const zone = set['推运时区'] || birth.zone;
	let target = set['推运时间'] || snap.kv('当前时点', '导出时刻');
	let targetJd = jdOf(target, zone);
	const arc = arcOf(natal, ring);
	if(arc){ ['上升', '中天', '下降', '天底'].filter((n)=>natal.by[n] && !ring.by[n]).forEach((n)=>{ const lon = norm360(natal.by[n].pos.lon + arc.v); ring.by[n] = { name: n, house: natal.by[n].house, rules: [], pos: { cell: lonCellOf(lon), sign: signOf(lon), lon, term: '' }, axis: true }; }); }
	// 中点由两星补出的,整盘推后仍是「本命中点 + 弧」
	if(arc){ Object.keys(ring.by).filter((n)=>ring.by[n].made && natal.by[n]).forEach((n)=>{ const lon = norm360(natal.by[n].pos.lon + arc.v); ring.by[n].pos = { cell: lonCellOf(lon), sign: signOf(lon), lon, term: '' }; }); }
	// 弧随岁数怎么长:太阳弧、行星弧看弧源星(出生后一日当一年),小限每年 30 度。对不上快照的弧长就不写日子
	let pj = birth.jd === null || targetJd === null ? null : birth.jd + (targetJd - birth.jd) / Y422;
	const grown = (n)=>(pj === null ? null : norm360(lonAt(n, pj) - lonAt(n, birth.jd)));
	let source = '';
	if(arc && pj !== null && key !== 'profection'){
		const near = (key === 'solararc' ? ['太阳'] : SOURCES).filter((n)=>Math.abs(norm180(grown(n) - arc.v)) < (key === 'solararc' ? 0.05 : Math.max(0.05, Math.abs(speedAt(n, pj)) / 200)));
		source = near.length === 1 ? near[0] : '';
	}
	// 行星弧的快照不写推到哪一天(界面上缺省是明天,不是导出那一刻):由弧长反推;反推不出就不写时刻,不拿导出时刻冒充
	let guessed = '';
	if(!set['推运时间']){
		const t = source ? reach(source, pj, norm180(arc.fine - grown(source)), 4) : null;
		const blur = t === null ? Infinity : 0.003 / Math.abs(speedAt(source, t)) * Y422;   // 度分取整带来的出入,折成几天
		guessed = blur < 0.6 ? 'day' : (blur < 15 ? 'month' : '');
		target = '';
		if(guessed){ pj = t; targetJd = birth.jd + (t - birth.jd) * Y422; target = textOf(targetJd, zone, guessed); }
	}
	const timed = !!target;
	const age = timed ? yearsOld(birth, targetJd) : null;
	const even = key === 'profection' && age !== null && arc && Math.abs(norm180(age * 30 - arc.v)) < 0.1;
	const part = source === '太阳' ? 'month' : 'day';
	const dateAt = (gap)=>{
		if(even){ return textOf(targetJd + (gap / 30) * 365.2422, zone, 'day'); }
		if(!source || !timed){ return ''; }
		const t = reach(source, pj, gap, 4);
		return t === null ? '' : textOf(targetJd + (t - pj) * Y422, zone, part);
	};
	const dir = (n)=>((arc ? arc.back : []).includes(n) ? -1 : 1);
	const ahead = !source || speedAt(source, pj) > 0 ? 1 : -1;
	let hits = dedupe(readAspects(snap, '相位'));
	// 弧长本身离某个相位不远时,每颗星都与自己的本命位成同一相位:并成一句
	const own = hits.filter((r)=>r.a === r.b);
	const across = hits.filter((r)=>PAIR[r.a] === r.b);
	const fold = [own, across].map((l)=>(l.length > 2 && l.every((r)=>r.deg === l[0].deg && Math.abs(r.orb - l[0].orb) < 0.002) ? l : []));
	hits = hits.filter((r)=>!fold[0].includes(r) && !fold[1].includes(r));
	const phased = withPhase(hits, { lonA: (n)=>(ring.by[n] || { pos: {} }).pos.lon, lonB: (n)=>(natal.by[n] || { pos: {} }).pos.lon, speed: (n)=>(arc ? dir(n) * ahead : null), when: (n, gap)=>dateAt(gap * dir(n)) });
	const main = phased.filter((r)=>isKey(r) && !isTwin(r, phased));
	const rest = phased.filter((r)=>!main.includes(r));
	const houseOf = houseLookup(natal);
	const rels = [cfg.moving];
	const lead = section('chuji', 'relation', `${cfg.name}与本命的相位`, main.length ? aspectTable(main, rels) : table([cfg.moving, '相位', '本命', '误差'], []), { from: ['相位'], lead: true });

	const place = (n)=>(ring.by[n] ? join([ring.by[n].pos.cell, houseOf(ring.by[n].pos.lon) ? { k: 'house', v: houseOf(ring.by[n].pos.lon) } : ''], ' · ') : '');
	const summary = snap.kvs('小限摘要');
	const prof = key === 'profection' ? profectionParts(summary, { natal, birth, targetJd: timed ? targetJd : null, zone }) : null;
	const arcText = arc ? raw(orbText(arc.v)) : '';
	const cike = nowPart([
		{ k: '时刻', v: raw(`${target}`.trim().replace(/:00$/, '').replace(/^(.{16}):\d\d$/, '$1')) }, { k: '年龄', v: age === null ? '' : num(age.toFixed(2)) },
		key === 'planetaryarc' && source ? { k: '弧源', v: source } : null, { k: cfg.arc, v: arcText },
		...(prof ? prof.items : [{ k: '推进上升', v: place('上升') }, { k: '推进中天', v: place('中天') }]),
	], prof ? prof.table : [], [key === 'planetaryarc' ? '行星弧（Planetary Arc）' : '起盘信息', RING, '小限摘要', '当前时点'].filter((t)=>snap.titles.includes(t)), timed ? `${momentName(snap, now, target)}的${cfg.name}` : '弧长');

	const names = ORDER.filter((n)=>natal.by[n] || ring.by[n]);
	const hr = (n)=>(ring.by[n] ? houseOf(ring.by[n].pos.lon) : 0);
	const compare = section('duizhao', 'chart', `本命与${cfg.name}`, compareTable(names, [['星', (n)=>n], ...natalCols(natal, extra, full),
		['位置', (n)=>cellOf(ring.by[n]), 'left', cfg.moving, `${cfg.moving}位置`], full ? ['界主', (n)=>(ring.by[n] ? ring.by[n].pos.term : ''), 'left', cfg.moving, `${cfg.moving}界主`] : null, ['落宫', (n)=>houseCell(hr(n)), 'right', cfg.moving, '落本命宫'],
		['变化', (n)=>(ring.by[n] && natal.by[n] ? changeCell(natal.by[n].pos.sign, ring.by[n].pos.sign, natal.by[n].house, hr(n)) : ''), 'left', cfg.moving]]), { from: [NATAL, RING], lead: true });
	const tail = common(snap, { natal, ring, rest, full, name: cfg.moving, houseOf, rels, cols: [
		['位置', (b)=>cellOf(b), 'left', cfg.moving, `${cfg.moving}位置`], ['界主', (b)=>(b ? b.pos.term : ''), 'left', cfg.moving, `${cfg.moving}界主`], ['落宫', (b)=>(b ? houseCell(houseOf(b.pos.lon)) : ''), 'right', cfg.moving, '落本命宫'],
	] });
	const same = (l, k)=>{ const who = l.map((r)=>r.a); return who.length ? { k, v: join([aspCell(l[0].deg), raw(orbText(l[0].orb)), k === '与自己的本命位' && MOVING.every((n)=>who.includes(n)) ? '各点相同' : list(who)], ' · ') } : null; };
	const rules = koujing([
		prof && prof.start ? { k: '起点', v: prof.start } : null, even ? { k: '推进', v: '每年 30 度，匀速' } : null,
		guessed ? { k: '推运时刻', v: '由弧长反推。' } : null, source && timed ? { k: '正相日期', v: key === 'solararc' ? '弧长长到正相位的年月，按出生后太阳的实际行度。' : '弧长长到正相位的日子，按弧源星出生后的实际行度。' } : (even ? { k: '正相日期', v: '推进弧长到正相位的日子。' } : null),
		same(fold[0], '与自己的本命位'), same(fold[1], '与对面的本命轴点'),
		{ k: '落宫', v: '推进点落在本命盘的第几宫。' },
		...setupItems(set, birth, { full }),
	].filter(Boolean).concat(notesOf(snap).filter((it)=>full || it.k !== '读法')), birth, ['方法说明', '起盘信息', NATAL, '相位'].filter((t)=>snap.titles.includes(t)));
	return { key, tech: cfg.name, title: cfg.name, head: headOf(birth), sections: [cike, compare, lead].concat(prof ? prof.sections : [], [tail.houses], tail.natalMore.filter((x)=>/^weigong/.test(x.id)), tail.more, tail.natalMore.filter((x)=>!/^weigong/.test(x.id)), tail.points, rules).filter(Boolean) };
};

// ── 小限:当年主星与它在本命的状况、十二宫应岁、当年各月
const Y2422 = 365.2422;
function profectionParts(summary, { natal, birth, targetJd, zone }){
	const row = summary.find((it)=>/^[年月日]小限（自.+）$/.test(it.k));
	const yearRow = summary.find((it)=>it.k === '年级参照') || row;
	const m = yearRow && yearRow.v.match(/^(\S+) · 第 (\d+) 宫/);
	if(!m || birth.jd === null || targetJd === null){ return { items: [], table: [], sections: [] }; }
	const start = row.k.match(/自(.+)）/)[1];
	const s0 = signIndex(canonSign(m[1])) - (Number(m[2]) - 1);
	const signAt = (i)=>SIGNS[(((s0 + i) % 12) + 12) % 12];
	const age = segmentIndex(targetJd - birth.jd, Y2422, 1200);
	const at = birth.jd + age * Y2422;
	const day = (jd)=>textOf(jd, zone, 'day');
	const month = segmentIndex(targetJd - at, Y2422 / 12, 12);
	const lordOf = (i)=>SIGN_LORD[signIndex(signAt(i))];
	const years = [[age, at], [age + 1, at + Y2422]].map(([a, jd], i)=>[i ? '下一年' : strong('本年'), num(a), signAt(a), num((a % 12) + 1), lordOf(a), houseCell((natal.by[lordOf(a)] || {}).house), raw(day(jd))]);
	const inSign = (s)=>list(MOVING.concat(['北交', '南交', '福点']).filter((n)=>natal.by[n] && natal.by[n].pos.sign === s));
	const birthYear = Number(`${birth.text}`.match(/^-?\d+/));
	const cols = Array.from({ length: 8 }, (_, c)=>c);
	const cell = (a)=>{ const c = Number.isFinite(birthYear) && birthYear > 0 ? raw(`${a} · ${birthYear + a}`) : num(a); return a === age ? strong(c) : c; };
	const wheel = section('niansui', 'timeline', '小限逐年', table(['宫', '座', '主星', '座内本命星'].concat(cols.map((c)=>raw(`${c * 12}–${c * 12 + 11}`))), Array.from({ length: 12 }, (_, i)=>[num(i + 1), signAt(i), SIGN_LORD[signIndex(signAt(i))], inSign(signAt(i))].concat(cols.map((c)=>cell(c * 12 + i)))), { aligns: ['right', 'left', 'left', 'left'] }), { from: ['小限摘要', NATAL] });
	const months = section('yuexian', 'timeline', '本年各月小限', table(['起', '座', '宫', '主星', '主星本命宫'], Array.from({ length: 12 }, (_, i)=>{ const s = signAt(age + i); const lord = SIGN_LORD[signIndex(s)]; const w = (x)=>(i === month ? strong(x) : x); return [w(raw(day(at + (i * Y2422) / 12))), w(s), w(num(((age + i) % 12) + 1)), w(lord), houseCell((natal.by[lord] || {}).house)]; }), { aligns: ['left', 'left', 'right', 'left', 'right'], span: '4,5,6' }), { from: ['小限摘要', NATAL] });
	const lord = lordOf(age);
	const seat = natal.by[lord];
	const items = [
		row.k.charAt(0) !== '年' ? { k: `${row.k.charAt(0)}小限`, v: join([canonSign(row.v.match(/^\S+/)[0]), { k: 'house', v: Number((row.v.match(/第 (\d+) 宫/) || [])[1]) }, fullName((summary.find((it)=>it.k === '小限主星') || {}).v)], ' · ') } : null,
		{ k: '年主星', v: lord }, { k: '主星本命', v: seat ? join([seat.pos.cell, { k: 'house', v: seat.house }], ' · ') : '' }, { k: '主星主宰', v: seat ? rulesCell(seat) : '' }, { k: '主星状态', v: seat ? stateCell(seat) : '' }, { k: '座内本命星', v: inSign(signAt(age)) },
	];
	return { start: fullName(start) || start, items, table: trimTable(table(['小限', '岁', '座', '宫', '主星', '主星本命宫', '起'], years, { aligns: ['left', 'right', 'left', 'right', 'left', 'right'] })), sections: [months, wheel] };
}

// ── 返照与流年
const RET = {
	solarreturn: { name: '太阳返照', ring: '返照', body: '太阳', span: 367, cycle: 365.2422 },
	lunarreturn: { name: '月亮返照', ring: '返照', body: '月亮', span: 28.5, cycle: 27.321582 },
	givenyear: { name: '流年', ring: '行运' },
};
// 盘是哪一刻起的:先看所选时刻对不对得上,对不上就按日月距在前后一段里找(快照只写所选时刻,不写返照时刻)
function momentOf(rows, jd, span){
	if(jd === null){ return null; }
	const here = matchSky(rows, jd);
	if(here){ return { jd, sky: here, given: true }; }
	const sun = rows.find((r)=>r.name === '太阳');
	const moon = rows.find((r)=>r.name === '月亮');
	if(!span || !sun || !moon){ return null; }
	const el = norm360(moon.lon - sun.lon);
	const f = (t)=>norm180(lonAt('月亮', t) - lonAt('太阳', t) - el);
	const hits = [];
	for(let t = jd - span; t < jd + span && hits.length < 30;){
		const r = nextAt(f, t, 1, 31);
		if(r === null){ break; }
		const sky = r < jd + span ? matchSky(rows, r) : null;
		if(sky){ hits.push({ jd: r, sky }); }
		t = r + 20;
	}
	return hits.length === 1 ? hits[0] : null;
}

export const buildReturnDoc = (key)=>(snap, { now, level = 'curated', extra = {} })=>{
	const cfg = RET[key];
	const natal = readRing(snap, NATAL);
	const ring = readRing(snap, RING);
	if(!natal.rows.length || !ring.rows.length){ return null; }
	const full = level === 'full';
	const birth = natalHead(snap, extra, now);
	const set = readSetup(snap);
	const zone = set['推运时区'] || birth.zone;
	const target = set['推运时间'] || '';
	const targetJd = jdOf(target, zone);
	const sky = momentOf(ring.rows.map((r)=>({ name: r.name, lon: r.pos.lon })), targetJd, cfg.span);
	// 回归黄道时返照时刻能算准:这颗光体回到出生那一刻的黄经
	let at = sky ? sky.jd : null;
	const sharp = sky && cfg.body && birth.jd !== null && Math.abs(sky.sky.shift) < 0.03;
	const back = (from, span)=>nextAt((t)=>norm180(lonAt(cfg.body, t) - lonAt(cfg.body, birth.jd)), from, 0.5, span);
	if(sharp){ const r = back(at - 1, 2); at = r && Math.abs(r - at) < 0.05 ? r : at; }
	const when = at || targetJd;
	const age = yearsOld(birth, when);
	const houseOf = houseLookup(natal);
	const by = ring.by;
	const nh = (n)=>(by[n] ? houseOf(by[n].pos.lon) : 0);

	const hits = withPhase(dedupe(readAspects(snap, '相位')), {
		lonA: (n)=>(by[n] || { pos: {} }).pos.lon, lonB: (n)=>(natal.by[n] || { pos: {} }).pos.lon,
		speed: (n)=>(at && MOVING.includes(n) ? speedAt(n, at) : null),
		when: (n, gap)=>{ if(key !== 'givenyear' || !at){ return ''; } const t = reach(n, at, gap, 400); return t === null ? '' : textOf(t, zone, 'day'); },
	});
	const main = hits.filter((r)=>isKey(r) && !isTwin(r, hits));
	const rest = hits.filter((r)=>!main.includes(r));
	const lead = section('chuji', 'relation', `${cfg.name}与本命的相位`, main.length ? aspectTable(main, [cfg.ring]) : table([cfg.ring, '相位', '本命', '误差'], []), { from: ['相位'], lead: true });

	// ── 此刻
	const asc = by['上升'];
	const lord = asc ? SIGN_LORD[signIndex(asc.pos.sign)] : '';
	const angle = [['上升', 1], ['中天', 10], ['下降', 7], ['天底', 4]].filter(([n])=>by[n]).map(([n, h])=>[n, by[n].pos.cell, houseCell(nh(n)), SIGN_LORD[signIndex(by[n].pos.sign)], list(MOVING.concat(['北交', '南交', '福点']).filter((x)=>by[x] && by[x].house === h))]);
	// 象限宫制里四轴就是第 1、4、7、10 宫头,十二宫那张表已有:不再另列
	const same = angle.length && [['上升', 1], ['中天', 10], ['下降', 7], ['天底', 4]].every(([n, no])=>{ const c = ring.cusps.find((x)=>x.house === no); return !by[n] || (c && Math.abs(norm180(c.pos.lon - by[n].pos.lon)) < 0.02); });
	const next = sharp ? back(at + cfg.cycle * 0.8, cfg.cycle * 0.4) : null;
	const hm = (jd)=>raw(textOf(jd + 0.5 / 1440, zone));
	const cike = nowPart([
		cfg.body ? { k: '返照时刻', v: at ? hm(at) : '' } : { k: '时刻', v: raw(target.replace(/:00$/, '')) },
		{ k: '年龄', v: age === null ? '' : num(key === 'solarreturn' ? fullYears(age + 0.01) : age.toFixed(2)) },
		cfg.body ? { k: '下次返照', v: next ? hm(next) : '' } : null,
		same ? { k: '上升', v: asc ? asc.pos.cell : '' } : null,
		{ k: '上升主星', v: lord && by[lord] ? join([lord, { k: 'house', v: by[lord].house }], ' · ') : '' },
		{ k: '主星落本命', v: lord && nh(lord) ? { k: 'house', v: nh(lord) } : '' },
	], same ? [] : trimTable(table([`${cfg.ring}四轴`, '位置', '落本命宫', '主星', '宫内星'], angle, { aligns: ['left', 'left', 'right'] })), ['起盘信息', RING, NATAL], cfg.body ? '本次返照' : `${momentName(snap, now, target)}的流年`);

	// ── 对照
	const G = cfg.ring;
	const names = ORDER.filter((n)=>natal.by[n] || by[n]);
	const daily = (n)=>{ const v = at && MOVING.includes(n) && key === 'givenyear' ? speedAt(n, at) : null; return v === null ? '' : raw(`${v < 0 ? '−' : ''}${Math.abs(v).toFixed(3)}°`); };
	const compare = section('duizhao', 'chart', `本命与${cfg.name}`, compareTable(names, [['星', (n)=>n], ...natalCols(natal, extra, false),
		['位置', (n)=>cellOf(by[n]), 'left', G, `${G}位置`], showH(extra) ? ['宫', (n)=>houseCell((by[n] || {}).house), 'right', G, `${G}宫`] : null, showR(extra) ? ['主宰宫', (n)=>(by[n] && !by[n].axis ? rulesCell(by[n]) : ''), 'left', G, `${G}主宰宫`] : null,
		['状态', (n)=>(by[n] && !by[n].axis ? stateCell(by[n]) : ''), 'left', G, `${G}状态`], ['日速', daily, 'right', G], ['落本命', (n)=>houseCell(nh(n)), 'right', G, '落本命宫'],
	], { span: '7,8,12' }), { from: [NATAL, RING], lead: true });
	const wheel = ring.cusps.length ? section('fanzhaogong', 'chart', `${cfg.ring}盘十二宫`, trimTable(table(['宫', '宫头', '界主', ...LORD_HEADS, '落本命宫', '宫内星'], housesOf(ring).map((h)=>[num(h.no), h.pos.cell, h.pos.term, ...lordCells(h), houseCell(houseOf(h.pos.lon)), list(h.in)]), { aligns: ['right', 'left', 'left', 'left', 'right', 'right'] })), { from: [RING] }) : null;
	const tail = common(snap, { natal, ring, rest, full, name: G, houseOf, aside: true, rels: [G], cols: [
		['位置', (b)=>cellOf(b), 'left', G, `${G}位置`], ['宫', (b)=>houseCell((b || {}).house), 'right', G, `${G}宫`], ['界主', (b)=>(b ? b.pos.term : ''), 'left', G, `${G}界主`], ['落本命', (b)=>(b ? houseCell(houseOf(b.pos.lon)) : ''), 'right', G, '落本命宫'], ['顺逆', (b)=>(b && b.retro ? '逆行' : ''), 'left', G, `${G}顺逆`],
	] });
	const terms = full ? section('jiezhu', 'detail', '两盘星位的界主', trimTable(table(['星', '本命界主', `${G}界主`], names.filter((n)=>(natal.by[n] && !natal.by[n].axis) || (by[n] && !by[n].axis)).map((n)=>[n, natal.by[n] ? natal.by[n].pos.term : '', by[n] ? by[n].pos.term : '']))), { level: 'full', from: [NATAL, RING] }) : null;
	const method = Object.keys(set).filter((k)=>/返照法$/.test(k)).map((k)=>({ k, v: set[k].replace(/;/g, '；').replace(/\(/g, '（').replace(/\)/g, '）') }));
	const rules = koujing(method.concat([
		at && !sky.given && !sharp ? { k: '返照时刻', v: '由盘上日月位置反推，前后差几分钟。' } : null,
		key === 'givenyear' && at ? { k: '正相日期', v: '行星按当时行度走到正相位的日子。' } : null,
		{ k: '落本命宫', v: `${G}盘的点落在本命盘的第几宫。` },
		...setupItems(set, birth, { full, still: true }),
	]).filter(Boolean).concat(notesOf(snap).filter((it)=>full || it.k !== '读法')), birth, ['方法说明', '起盘信息', NATAL]);
	return { key, tech: cfg.name, title: cfg.name, head: headOf(birth), sections: [cike, lead, compare, wheel, terms, tail.houses].concat(tail.natalMore.filter((x)=>/^weigong/.test(x.id)), tail.more, tail.natalMore.filter((x)=>!/^weigong/.test(x.id)), tail.points, rules).filter(Boolean) };
};
