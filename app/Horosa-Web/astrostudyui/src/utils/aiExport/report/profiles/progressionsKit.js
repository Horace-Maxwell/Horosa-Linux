// 推运盘、返照盘、流年一组共用:本命与时段两圈的读法、两圈相位的入离与正相日子、对照表、十二宫、其余虚点、本命细节、口径。只排不断。
import { raw, num, list, alias, join, strong, zod, table, kvs, section, subhead, trimTable, isBlankCell, onPaper, inText } from '../cells';
import { readSnapshot } from '../snapshotDoc';
import { placeCell, whenCell } from '../castInfo';
import { bodyOf, posOf, fullName, orbText, aspectName, SIGNS, SIGN_LORD, MAIN, signIndex } from '../natalFacts';
import { bodyRows, cuspRows } from './directionsKit';
import { birthOf, dignityOf, punct, today } from './timelordKit';
import { nowBlocks, SPARE } from './ziweiKit';
import { buildNatalDoc } from './natal';
import { jdOf, textOf, norm180, norm360, speedAt, reach, matchSky, YEAR } from './progressedSky';
import { dayPart } from '../nowInfo';

export const NATAL = '本命盘配置';
export const AXIS = ['上升', '中天', '下降', '天底'];
const MOVERS = MAIN.slice(0, 10);
const KEY = MAIN.concat(['上升', '中天']);

// ── 题头:「本命盘配置」一段把出生资料、宫头、星位、本命细节连着写,只取表前面那几行
export function natalHead(snap, extra, now, title = NATAL){
	const own = [];
	const lines = snap.lines(title);
	for(let i = 0; i < lines.length; i += 1){
		if(/^(宫位宫头|星与虚点)$/.test(lines[i]) || lines[i].charAt(0) === '|'){ break; }
		const m = lines[i].match(/^([^：]{1,10})：(.+)$/);
		if(m && m[1] !== '说明' && !own.some((x)=>x.k === m[1])){ own.push({ k: m[1], v: m[2].trim() }); }
	}
	const birth = birthOf({ kvs: ()=>own }, [title], { now, extra });
	const zone = (own.find((x)=>x.k === '时区') || {}).v || ((extra || {}).birth || {}).zone || '';
	const at = `${(own.find((x)=>x.k === '经纬度') || {}).v || ''}`.match(/(\d{1,2})([ns])(\d{1,2})/i);
	const lat = at ? (Number(at[1]) + Number(at[3]) / 60) * (/s/i.test(at[2]) ? -1 : 1) : null;
	return { ...birth, zone, lat, jd: jdOf(birth.text, zone) };
}
export const yearsOld = (birth, jd)=>(birth.jd !== null && jd ? (jd - birth.jd) / YEAR : null);
const fullYears = (v)=>(v !== null && v >= 0 && v < 200 ? Math.floor(v + 1e-6) : null);
export const headOf = (birth)=>birth.head.filter((it)=>!isBlankCell(it.v));

// ── 一圈:星位、宫头、四轴
const lonCellOf = (lon)=>{ const n = Math.round(norm360(lon) * 60) % 21600; return zod(SIGNS[Math.floor(n / 1800)], Math.floor((n % 1800) / 60), n % 60); };
export { lonCellOf };
export const signOf = (lon)=>SIGNS[Math.floor(norm360(lon) / 30)];
const placed = (lon)=>({ cell: lonCellOf(lon), sign: signOf(lon), lon: norm360(lon), term: '' });
const MIDS = { 日月中点: ['太阳', '月亮'], 火土中点: ['火星', '土星'], 金木中点: ['金星', '木星'] };
export function withAxes(rows, cusps){
	const by = {};
	rows.forEach((r)=>{ by[r.name] = r; });
	[[1, '上升'], [10, '中天'], [7, '下降'], [4, '天底']].forEach(([h, name])=>{ const c = cusps.find((x)=>x.house === h); if(c && !by[name]){ by[name] = { name, house: h, rules: [], pos: c.pos, axis: true }; } });
	// 三个中点只在相位里出现,位置由两星补出(取近的一侧)
	Object.keys(MIDS).forEach((n)=>{ const [a, b] = MIDS[n].map((x)=>by[x]); if(a && b && !by[n]){ by[n] = { name: n, house: 0, rules: [], pos: placed(a.pos.lon + norm180(b.pos.lon - a.pos.lon) / 2), made: true }; } });
	return by;
}
export function readRing(snap, title){
	const rows = bodyRows(snap, title);
	const cusps = cuspRows(snap, title);
	return { rows, cusps, by: withAxes(rows, cusps) };
}
// 某个黄经落在本命第几宫;拿快照里写着宫位的几颗星验一遍,有一颗对不上就不给(有的设置把近宫头的星算进下一宫)
export function houseLookup(ring){
	const c = ring.cusps;
	if(c.length !== 12){ return ()=>0; }
	const at = (lon)=>{ for(let i = 0; i < 12; i += 1){ const wide = norm360(c[(i + 1) % 12].pos.lon - c[i].pos.lon); if(norm360(lon - c[i].pos.lon) < wide){ return c[i].house; } } return 0; };
	const near = (lon)=>c.some((x)=>Math.abs(norm180(lon - x.pos.lon)) < 0.03);   // 度分取整后压在宫头上的不作数
	const bad = ring.rows.filter((r)=>r.house && r.pos.lon !== null && !near(r.pos.lon) && at(r.pos.lon) !== r.house);
	return bad.length ? ()=>0 : at;
}
export const wholeSignRules = (name, asc)=>(asc < 0 ? [] : SIGNS.map((s, i)=>i).filter((i)=>SIGN_LORD[(asc + i) % 12] === name).map((i)=>i + 1));

// ── 相位。三种写法:「行运日 (10th; 1R) 与 本命冥 (4th; -) 成 135˚ 相位，误差0.853」、表「向运星 / 推运点 | 相位 | 本命星 | 误差」
const LINE = /^行运(.+?) 与 本命(.+?) 成 (\d+)˚ 相位，误差([\d.]+)$/;
const nameOf = (v)=>bodyOf(`${v || ''}`.replace(/\s*\(-; ?-\)$/, '')).name;
export const aspectRow = (a, deg, b, orb)=>({ a: nameOf(a), deg: Math.abs(parseInt(deg, 10)), b: nameOf(b), orb: Number(orb) });
export function readAspects(snap, title, sub){
	const out = snap.lines(title).map((l)=>l.match(LINE)).filter(Boolean).map((m)=>aspectRow(m[1], m[3], m[2], m[4]));
	const t = sub ? snap.table(title, sub) : snap.tables(title).find((x)=>x.headers.includes('相位'));
	return out.concat((t ? t.rows : []).map((r)=>aspectRow(r[0], r[1], r[2], r[3]))).filter((x)=>Number.isFinite(x.orb) && Number.isFinite(x.deg));
}
// 离正相位差几度,带正负(正 = 推运点已走过)。大小用快照的,正负由两边位置定;位置对不上 → null,近到分不出正负 → 0
export function deviation(lonA, lonB, deg, orb){
	if(!Number.isFinite(lonA) || !Number.isFinite(lonB)){ return null; }
	const gap = norm180(lonA - lonB);
	const best = [deg, -deg].map((d)=>norm180(gap - d)).sort((x, y)=>Math.abs(x) - Math.abs(y))[0];
	if(Math.abs(Math.abs(best) - orb) > 0.06){ return null; }
	return orb < 0.02 || Math.abs(best) < 0.018 ? 0 : (best < 0 ? -orb : orb);
}
// speed(name) 给每日快慢(只看正负也行);when(name, 还差几度) 给正相的日子
export function withPhase(rows, { lonA, lonB, speed, when }){
	return rows.map((r)=>{
		const dev = deviation(lonA(r.a), lonB(r.b), r.deg, r.orb);
		const v = speed ? speed(r.a) : null;
		if(dev === null || !v){ return { ...r, dev, phase: '', at: '' }; }
		if(dev === 0){ return { ...r, dev, phase: '正相', at: '' }; }
		return { ...r, dev, phase: dev * v < 0 ? '入相' : '离相', at: when ? when(r.a, -dev) || '' : '' };
	});
}
const PHASE = ['正相', '入相', '', '离相'];
export const byPhase = (rows)=>rows.slice().sort((x, y)=>PHASE.indexOf(x.phase) - PHASE.indexOf(y.phase) || x.orb - y.orb);
// 主要一组:七政、三王星、交点、福点、上升、中天。与它同度的对点(下降、天底、南交)另归其余
export const isKey = (r)=>KEY.includes(r.a) && KEY.includes(r.b);
const TWIN = { 南交: '北交', 下降: '上升', 天底: '中天' };
export const isTwin = (r, all)=>['a', 'b'].some((k)=>TWIN[r[k]] && all.some((x)=>x !== r && x[k] === TWIN[r[k]] && x[k === 'a' ? 'b' : 'a'] === r[k === 'a' ? 'b' : 'a'] && Math.abs(x.orb - r.orb) < 0.002));
// 英文四轴全名太长,版面上写通行的缩写,文字档写全名
const slimAxis = (n)=>(AXIS.includes(n) ? `短·${n}` : n);
// 相位表挤在盘图旁边,交点也用短名
const SHORT = AXIS.concat(['北交', '南交']);
const slimName = (n)=>(SHORT.includes(n) ? `短·${n}` : n);
export const aspCell = (deg)=>aspectName(deg);
export function aspectTable(rows, [head, base = '本命'], { date = '正相日期', opts = {}, phase = true } = {}){
	const l = byPhase(rows);
	const breaks = l.map((r, i)=>(i && r.phase !== l[i - 1].phase && r.phase === '离相' ? i : 0)).filter(Boolean);
	// 全表同是入相或同是离相:英文版面把它并进日期的表头,省一列,才放得进盘图旁边
	const one = phase && l.length > 1 && l[0].phase && l.every((r)=>r.phase === l[0].phase && r.at) ? l[0].phase : '';
	const make = (n, slim)=>trimTable(table([head, '相位', base, '误差', '入离', slim ? `${date}（${one}）` : date], l.map((r)=>[n(r.a), aspCell(r.deg), n(r.b), raw(orbText(r.orb)), phase && !slim ? r.phase : '', r.at || phase || r.phase !== '正相' ? raw(r.at) : r.phase]), { aligns: ['left', 'left', 'left', 'right', 'left', 'left'], ...(breaks.length ? { breaks } : {}), ...opts }));
	const some = l.some((r)=>SHORT.includes(r.a) || SHORT.includes(r.b));
	if(!some && !one){ return [make((n)=>n)]; }
	return [onPaper({ ...make(slimName), ...(one ? { en: [onPaper(make(slimName, true))] } : {}) }), inText(make((n)=>n))];
}

// ── 本命与时段并列。cols 逐列给:[表头, 取值(名), 对齐, 分组, 文字档的表头]。
// 版面上分组写在表头上一行;文字档没有这一行,每列写全称
export function compareTable(names, cols, opts = {}){
	const on = cols.filter((c)=>c && names.some((n)=>!isBlankCell(c[1](n))));
	const groups = [];
	on.forEach((c)=>{ const g = c[3] || ''; const last = groups[groups.length - 1]; if(last && last.t === g){ last.n += 1; }else{ groups.push({ n: 1, t: g }); } });
	const rows = names.map((n)=>on.map((c)=>c[1](n)));
	const base = { aligns: on.map((c)=>c[2] || 'left'), ...opts };
	const slim = rows.map((r)=>[slimAxis(r[0])].concat(r.slice(1)));
	return groups.length > 1 ? [onPaper(table(on.map((c)=>c[0]), slim, { ...base, groups })), inText(table(on.map((c)=>c[4] || c[0]), rows, base))] : [table(on.map((c)=>c[0]), rows, base)];
}
export const houseCell = (h)=>(h ? num(h) : '');
export const rulesCell = (r)=>(r && r.rules && r.rules.length ? list(r.rules.map((x)=>num(x)), ', ') : '');
export const stateCell = (r)=>(r && r.pos ? list(dignityOf(r.name, r.pos.sign).concat(r.retro ? ['逆行'] : [])) : '');
// 英文座名长,窄栏里「度数 座名」会断成两行:英文版只许排宽的几档
export const wideEn = (b, span = '7,8,12')=>({ ...b, en: [{ ...b, span }] });
export const cellOf = (r)=>(r && r.pos ? r.pos.cell : '');
export const changeCell = (signA, signB, houseA, houseB)=>list([signA && signB && signA !== signB ? '换座' : '', houseA && houseB && houseA !== houseB ? '换宫' : ''].filter(Boolean));

// 位置完全相同的几个点并成一行(勇点即勇气点之类),各名都留
export function mergeSame(names, keyOf){
	const out = [];
	names.forEach((n)=>{ const k = keyOf(n); const hit = out.find((x)=>x.k === k); if(hit){ hit.names.push(n); }else{ out.push({ k, names: [n] }); } });
	return out;
}
export const others = (rings)=>[].concat(...rings.map((r)=>r.rows.map((x)=>x.name))).filter((n, i, a)=>a.indexOf(n) === i && !MAIN.includes(n) && !AXIS.includes(n));
export const pointName = (names)=>(names.length > 1 ? alias(names, ' / ') : names[0]);
// 其余虚点分两张表:小行星与各种交点、朔望点一张,希腊点一张。cols 写法同 compareTable,取值拿到(时段那一点, 本命那一点)
const isLot = (n)=>/点/.test(n) && !/^(月亮朔望点|月亮(?:插值|平均)远地点|月亮(?:插值|平均)近地点|七政命度点)$/.test(n);
export function pointsSections(natal, ring, cols, from, { head = '本命', first = [], title = '小行星与虚点', tag = '' } = {}){
	const names = first.concat(others(ring ? [natal, ring] : [natal]));
	const sig = (x)=>(x ? `${x.pos.cell.s}${x.pos.cell.d}.${x.pos.cell.m}` : '');
	const of = (g)=>natal.by[g.names[0]];
	const G = ring ? '本命' : '';
	const make = (l)=>compareTable(mergeSame(l, (n)=>`${sig(natal.by[n])}|${ring ? sig(ring.by[n]) : ''}`), [
		['点', (g)=>pointName(g.names)], [ring ? '位置' : head, (g)=>cellOf(of(g)), 'left', G, `${head}位置`], ['宫', (g)=>houseCell((of(g) || {}).house), 'right', G, '本命宫'], ['界主', (g)=>(of(g) ? of(g).pos.term : ''), 'left', G, '本命界主'], ['顺逆', (g)=>((of(g) || {}).retro ? '逆行' : ''), 'left', G],
	].concat((ring ? cols : []).map(([h, get, ...more])=>[h, (g)=>get(ring.by[g.names[0]], of(g)), ...more])));
	return [['xudian', title, names.filter((n)=>!isLot(n))], ['xiladian', `希腊点${tag}`, names.filter(isLot)]].filter((x)=>x[2].length).map(([id, t, l])=>section(id, 'detail', t, make(l).map((b)=>(ring ? b : (id === 'xiladian' ? { ...b, span: '6,7,8,12' } : wideEn(b)))), { level: 'full', from }));
}

// ── 本命宫头与宫主:每宫一行,后面跟落在这一宫的星
export function housesOf(ring, names = MAIN){
	return ring.cusps.map((c)=>{
		const lord = SIGN_LORD[signIndex(c.pos.sign)];
		const at = ring.by[lord];
		return { no: c.house, pos: c.pos, lord, at: at ? at.house : 0, in: names.filter((n)=>ring.by[n] && ring.by[n].house === c.house) };
	});
}
export const lordCells = (h)=>[h.lord, houseCell(h.at)];
export const LORD_HEADS = ['宫主', '宫主落宫'];

// 一节里有几个小标题的,各自成节:排版会把它们分开放,不能丢了自己的题目
function parted(sec){
	const out = [];
	((sec || {}).blocks || []).forEach((b)=>{ if(b.type === 'subhead' || !out.length){ out.push([b.type === 'subhead' ? b.text : sec.title, []]); } if(b.type !== 'subhead'){ out[out.length - 1][1].push(b.type === 'table' ? trimTable(b) : b); } });
	return out.filter((x)=>x[1].length);
}
// ── 本命细节(映点、接纳、互容、围攻、夹宫、纬照):写法与本命星盘同一份,借它的版块
// 英文同一张表要宽一档,「月亮纳太阳」才不折行
const roomy = (b, span, en)=>({ ...b, span, en: [{ ...b, span: en }] });
export function natalDetailSections(snap, title = NATAL){
	const l = snap.rawLines(title);
	const at = l.findIndex((x)=>x.trim() === '信息');
	if(at < 0){ return []; }
	const grab = (head)=>{ const i = l.findIndex((x)=>x.trim() === head); let j = i + 1; while(i >= 0 && j < l.length && /^\s*\|/.test(l[j])){ j += 1; } return i < 0 ? '' : l.slice(i + 1, j).join('\n'); };
	const text = `[宫位宫头]\n${grab('宫位宫头')}\n[星与虚点]\n${grab('星与虚点')}\n[信息]\n${l.slice(at + 1).join('\n').replace(/互融/g, '互容')}`;
	const doc = buildNatalDoc(readSnapshot(text), { now: new Date(2000, 0, 1), level: 'full' });
	if(!doc){ return []; }
	const find = (id)=>doc.sections.find((s)=>s.id === id);
	const more = ((find('xiangwei') || {}).blocks || []).filter((b)=>b.type === 'kvs');
	return [
		find('jiena') ? section('jiena', 'detail', '本命的接纳与互容', find('jiena').blocks.map((b)=>roomy(b, '6,7,8,12', '8,12')), { level: 'full', from: [title] }) : null,
		...parted(find('weigong')).map(([t, blocks], i)=>section(`weigong${i || ''}`, 'detail', /^夹/.test(t) ? '本命的夹宫与夹星' : (/围攻/.test(t) ? '本命的光线围攻' : t), blocks.map((b)=>(b.type === 'table' && /^夹/.test(t) ? roomy(b, b.span, '6,7,8,12') : b)), { level: 'full', from: [title] })),
		more.length ? section('yingdian', 'detail', '本命的映点与纬照', more.map((b)=>({ ...b, span: '6,7,8,12' })), { level: 'full', from: [title] }) : null,
	].filter(Boolean);
}

// ── 推运时刻、地点等口径
export function readSetup(snap){
	const set = {};
	snap.kvs('起盘信息').forEach((it)=>{ if(set[it.k] === undefined){ set[it.k] = it.v; } });
	return set;
}
const AY = { Tropical: '回归黄道', Sidereal: '恒星黄道' };
export const setupItems = (set, birth, { full, still } = {})=>[
	{ k: still ? '所选时刻' : '推运时刻', v: whenCell(set['推运时间'], set['推运时区']) },
	{ k: still ? '起盘地点' : '推运地点', v: placeCell(...`${set['推运经纬度'] || ''}`.split(/[\s,，]+/)) },
	{ k: '黄道', v: set['黄道'] ? AY[set['黄道']] || set['黄道'] : '' },
	{ k: '相位容许度', v: set['相位容许度'] ? raw(`${set['相位容许度']}°`) : '' },
	still ? null : { k: '交点', v: { 是: '逆黄道方向推', 否: '与各星同向推' }[set['月交点逆行']] || '' },
	full && set['时间步进'] ? { k: '时间步进', v: set['时间步进'] } : null,
];
// [方法说明]:每行「名：正文」;读法单独一项
export function notesOf(snap, title = '方法说明'){
	return snap.lines(title).map((l0)=>{ const l = l0.replace(/˚/g, '°'); const m = l.replace(/^([^：:]{2,24}):/, '$1：').match(/^([^：]{2,24})：(.+)$/); const d = l.match(/^([^\s=]{2,6}) = (.+)$/); return m ? { k: m[1].trim(), v: punct(m[2]) } : (d ? { k: d[1], v: punct(d[2]) } : { k: '方法', v: punct(l) }); }).map((it, i)=>({ ...it, k: it.k === '读法' ? '读法' : (i === 0 ? '方法' : it.k) }));
}
// 口径通栏压在最后,不插到题头与主要的表旁边
export const koujing = (items, birth, from)=>section('koujing', 'glossary', '计算口径', kvs(items.concat((birth.notes || []).map((it)=>({ k: it.k, v: it.v }))), { span: '12' }), { from });

// 推到的那一刻就是导出当天 → 此刻;界面上另选了时刻 → 所选时刻
export const momentName = (snap, now, text)=>([today(now), dayPart(snap.kv('当前时点', '导出时刻'))].includes(dayPart(`${text || ''}`.trim())) ? '此刻' : '所选时刻');
// 此刻:浅底一栏(只放短项,半页宽也排得成两列),下面可跟小表
export function nowPart(items, more, from, title = '此刻'){
	const l = items.filter((it)=>it && !isBlankCell(it.v));
	return section('cike', 'now', title, [nowBlocks(l.map((it)=>({ ...it, v: join([it.v, raw(SPARE)], '') })))[0], inText(kvs(l, { variant: 'now' }))].concat(more || []), { from, lead: true });
}
export const MOVING = MOVERS;
export { KEY, jdOf, textOf, norm180, norm360, speedAt, reach, matchSky, YEAR, fullYears, strong, subhead, posOf, fullName };
