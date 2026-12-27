// 由本命盘派生的六张盘:十三分盘、十二分盘、调波盘、龙盘、变换盘、重置盘。
// 第一页:本盘、与本命并列的位置表、落到本命哪颗星上;其后照本命盘的次序。
import { sharpLon } from '../natalExtra';
import { list, join, num, raw, mute, table, kvs, note, section, trimTable, isBlankCell, onPaper, inText } from '../cells';
import { whenCell, placeCell, solarCell } from '../castInfo';
import { fullName, MAIN, aspectName, SIGNS, canonSign } from '../natalFacts';
import { civilJdnOfYmd } from '../../../dateStrSafe';
import { restSections } from './kit';
import { CHART_SEGS, chartText, readChart, refitLots, natalSections, ASPECT_IDS, READ, basisOf, signAspect, signOfLon, lonOf, lonCell, apart, houseCell, orb, dignities } from './auxKit';

const RAD = Math.PI / 180;
const mod = (x, n = 360)=>((x % n) + n) % n;
const slim = (n)=>`表·${n}`;
const POINTS = MAIN.concat(['上升', '中天']);
const ALIAS = { 凯龙星: '凯龙', '莉莉丝(暗月)': '暗月', '紫气-木余': '紫气', 天顶: '中天' };
const nameOf = (n)=>ALIAS[n] || fullName(n);

const KINDS = {
	hellenastro: { title: '十三分盘', col: '十三分', how: '把每座三十度按月亮与太阳当日行速之比等分（约十三份），落在第几份就从本座起数到第几座，份内的度数放大回三十度。上升同样折算，自它所在的星座起整宫。' },
	dwadasamsa: { title: '十二分盘', col: '十二分', how: '把每座三十度分成十二份，每份二度半，自本座起逐份顺数一座，份内的度数放大十二倍。上升同样折算，自它所在的星座起整宫。' },
	harmonic: { title: '调波盘', col: '调波', how: '各点黄经乘以调波数，取三百六十度内的余数。本命相隔三百六十度除以调波数的整倍数的星，在这张盘上合到一处。' },
	draconic: { title: '龙盘', col: '龙盘', how: '以本命北交点为白羊零度重量各点黄经；各点之间的相位与本命相同，变的是星座与宫位。' },
	transformchart: { title: '变换盘', col: '变换后' },
	relocation: { title: '重置盘', how: '出生时刻不变，换一处地点重算四轴与十二宫；行星黄经不动。' },
};

// 「日：本命黄经 57.41° → 调波 室女 6.67°」「太阳：本命黄经 57.41° → 237.41°」:本命黄经,与换算后的黄经
function natalFromLines(lines){
	const natal = {};
	const now = {};
	lines.forEach((l)=>{
		const m = l.match(/^(.+?)：本命黄经 (-?[\d.]+)[°˚] → (?:\S+ )?(\S+? )?(-?[\d.]+)[°˚]$/);
		if(!m){ return; }
		const n = nameOf(m[1]);
		const s = m[3] ? SIGNS.indexOf(canonSign(m[3].trim())) : 0;
		natal[n] = Number(m[2]);
		if(s >= 0){ now[n] = s * 30 + Number(m[4]); }
	});
	return { natal, now };
}
// 十三分、十二分的快照不带本命黄经:坐标表的赤经赤纬仍是本命的,换回黄经;再按本法折算一遍,对得上才用
const SEG = { dwadasamsa: ()=>12, hellenastro: (B)=>(B.太阳 && B.月亮 && Number(B.太阳.speed) ? Number(B.月亮.speed) / Number(B.太阳.speed) : 0) };
export const divide = (lon, n)=>{ const s = Math.floor(lon / 30); const d = lon - s * 30; const k = Math.min(12, Math.floor(d * n / 30 + 1e-9)); return mod((s + k) * 30 + (d * n / 30 - k) * 30); };
function natalFromCoord(c, n, base){
	const read = (b)=>b.coord.map((x)=>parseFloat(x));
	const sun = c.B.太阳 && c.B.太阳.coord ? read(c.B.太阳) : null;
	const own = sun && Math.abs(Math.sin(sun[2] * RAD)) > 0.2 ? Math.atan(Math.tan(sun[3] * RAD) / Math.sin(sun[2] * RAD)) / RAD : 0;
	const eps = own > 22 && own < 25 ? own : 23.44;
	const out = {};
	let bad = 0;
	c.f.order.filter((x)=>c.B[x].coord).forEach((x)=>{
		const [lon, , ra, dec] = read(c.B[x]);
		const v = mod(Math.atan2(Math.sin(ra * RAD) * Math.cos(eps * RAD) + Math.tan(dec * RAD) * Math.sin(eps * RAD), Math.cos(ra * RAD)) / RAD);
		out[x] = v;
		// 行速只有三位小数,折算出来差在半度以内算对上
		if(MAIN.includes(x) && apart(divide(v, n), lon) > 0.6 && apart(divide(v, n), lon) < 29){ bad += 1; }
	});
	if(bad || Object.keys(out).length < 10){ return {}; }
	return { ...out, ...natalAngles(c, n, base, eps) };
}
// 上升与中天的本命度数:由出生时刻与地点算恒星时求得;折算后落在快照记的那一旬里才用
function natalAngles(c, n, base, eps){
	const t = `${base.when}`.match(/^(-?\d+)-(\d+)-(\d+) (\d+):(\d+)(?::(\d+))?/);
	const z = `${base.zone}`.match(/^([+-])(\d+):?(\d+)?/);
	const lat = degOf(base.lat);
	const east = degOf(base.lon);
	if(!t || !z || !Number.isFinite(lat) || !Number.isFinite(east) || Math.abs(lat) > 66 || !c.asc || !c.mc){ return {}; }
	const [y, m, day, h, mi, sec] = t.slice(1).map((x)=>Number(x || 0));
	const off = (z[1] === '-' ? -1 : 1) * (Number(z[2]) * 60 + Number(z[3] || 0));
	const d = civilJdnOfYmd(y, m, day) - 2451545.5 + (h * 60 + mi + sec / 60 - off) / 1440;   // 自二〇〇〇年一月一日世界时正午起的日数
	const ramc = mod(280.46061837 + 360.98564736629 * d + 0.000387933 * (d / 36525) ** 2 - 0.00029 * Math.sin((125.04 - 0.052954 * d) * RAD) * 15.04 + east) * RAD;
	const e = eps * RAD;
	const mc = mod(Math.atan2(Math.sin(ramc), Math.cos(ramc) * Math.cos(e)) / RAD);
	const asc = mod(Math.atan2(Math.cos(ramc), -(Math.sin(ramc) * Math.cos(e) + Math.tan(lat * RAD) * Math.sin(e))) / RAD);
	const fits = (lon, a)=>{ const to = divide(lon, n); return a.decan === undefined ? apart(to, a.lon) < 1 : apart(to, a.decan * 10 + 5) < 6; };
	return fits(asc, c.asc) && fits(mc, c.mc) ? { 上升: asc, 中天: mc } : {};
}
const degOf = (v)=>{ const m = `${v || ''}`.match(/^(\d+)([nsew])(\d+)$/i); return m ? (Number(m[1]) + Number(m[3]) / 60) * (/[sw]/i.test(m[2]) ? -1 : 1) : NaN; };

const angle = (c, n)=>(n === '上升' ? c.asc : n === '中天' ? c.mc : null);
const ownLon = (c, n)=>(angle(c, n) ? angle(c, n).lon : c.B[n] ? lonOf(c.B[n]) : null);
const ownCell = (c, n)=>(angle(c, n) ? angle(c, n).cell : c.B[n] && c.B[n].pos ? c.B[n].pos.cell : '');
const ownSign = (c, n)=>(angle(c, n) ? angle(c, n).sign : c.B[n] && c.B[n].pos ? c.B[n].pos.sign : '');

// 与本命并列的位置表
function positions(c, natal, kind, from){
	const names = POINTS.concat(Object.keys(natal).filter((n)=>!POINTS.includes(n) && c.B[n])).filter((n)=>ownCell(c, n));
	const show = names.filter((n)=>POINTS.includes(n));
	const rel = (n)=>(natal[n] === undefined ? '' : signAspect(signOfLon(natal[n]), ownSign(c, n)) || '不相照');
	const rows = show.map((n)=>({ n, was: natal[n] === undefined ? '' : lonCell(natal[n]), now: ownCell(c, n), rel: rel(n), house: c.B[n] ? houseCell(c.B[n].house) : '', retro: c.B[n] && c.B[n].retro }));
	const mark = (r)=>(r.retro ? join([r.now, mute('短·逆')], ' ') : r.now);
	return section('weizhi', 'chart', '本命与本盘位置', [
		onPaper(trimTable(table(['星', '本命', KINDS[kind].col, '与本命', '宫'], rows.map((r)=>[slim(r.n), r.was, mark(r), r.rel, r.house]), { aligns: ['left', 'left', 'left', 'left', 'right'], span: '6,7,8' }))),
		inText(trimTable(table(['星', '本命位置', '本盘位置', '与本命位置的星座关系', '落宫', '运动'], rows.map((r)=>[r.n, r.was, r.now, r.rel, r.house, r.retro ? '逆行' : (c.B[r.n] ? '顺行' : '')])))),
	], { from, lead: true });
}
// 本盘的星落到本命的星上:合、冲、刑,一度半以内。自己对自己是换算本身,不算
function overlay(c, natal, from, title){
	const hits = [];
	POINTS.forEach((a)=>{ const x = ownLon(c, a); if(!Number.isFinite(x)){ return; } POINTS.forEach((b)=>{ if(natal[b] === undefined){ return; } const d = apart(x, natal[b]); [0, 90, 180].forEach((k)=>{ if(Math.abs(d - k) <= 1.5 && a !== b){ hits.push([a, k, b, Math.abs(d - k)]); } }); }); });
	hits.sort((p, q)=>p[3] - q[3]);
	return section('jiechu', 'relation', title, table(['本盘星', '相位', '本命星', '误差'], hits.map((h)=>[h[0], aspectName(h[1]), h[2], orb(h[3])]), { aligns: ['left', 'left', 'left', 'right'] }), { from });
}

const IDS = ['xiangwei', 'gongwei', 'jiena', 'weigong', 'youshi', 'gudiange', ...ASPECT_IDS, 'dangan', 'xiladian', 'zhuangtai', 'duzhu', 'liliang', 'zhutizhu', 'qizhi', 'xianhe', 'fenyingdian', 'hengxing', 'shouming', 'xun', 'xingxingshi', 'shenti', 'xijie', 'waiwai', 'xudian', 'luozuo', 'zuobiao', 'xingzuoxiangwei', 'yingdian2', 'qihoudai', 'alabodian', 'gongzhu2', 'xingshibiao', 'dongchuxiru', 'fanshi', 'xijie2', 'koujing'];
const CURATED = ['xiangwei', ...ASPECT_IDS, 'gongwei', 'jiena', 'weigong', 'gudiange', 'xiladian'];

// 同频:「日 合 月（误差 1.279）」,正反两行只留一行
function resonance(lines, from){
	const seen = new Set();
	const rows = lines.map((l)=>l.match(/^同频：(\S+) 合 (\S+)（误差 (.+?)）$/)).filter(Boolean).filter((m)=>{ const k = [m[1], m[2]].sort().join('|'); if(seen.has(k)){ return false; } seen.add(k); return true; }).map((m)=>[nameOf(m[1]), nameOf(m[2]), orb(m[3])]);
	return section('tongpin', 'relation', '同频（盘上合相，二度以内）', table(['星', '星', '误差'], rows, { aligns: ['left', 'left', 'right'] }), { from });
}

function transformBits(snap){
	const T = '变换盘';
	const L = snap.lines(T);
	const kv = (k)=>snap.kv(T, k);
	const what = kv('变换').match(/^(.+?)。(.*)$/) || ['', kv('变换'), ''];
	const head = [{ k: '变换', v: what[1] }, { k: '基准星', v: kv('基准星') ? nameOf(kv('基准星')) : '' }, { k: '宫位', v: kv('宫位') }, { k: '对应宫头', v: (L.find((l)=>/^对应本命第/.test(l)) || '').replace(/^对应/, '') }, { k: '口径', v: kv('口径') }, { k: '起盘时刻', v: kv('起盘时刻') ? raw(kv('起盘时刻')) : '' }];
	const rulers = L.map((l)=>l.match(/^本命第 (\d+) 宫现代宫主：(.+)$/)).filter(Boolean).map((m)=>{ const of = (k)=>{ const x = m[2].split('，').find((p)=>p.indexOf(`${k} `) === 0); return x ? list(x.slice(k.length + 1).split('、').map((g)=>list(g.split('/').map((y)=>(/逆$/.test(y) ? `${y.slice(0, -1)}（逆）` : y)), ' / '))) : ''; }; return [num(m[1]), of('主星'), of('共主'), of('次共主'), of('宫内')]; });
	const two = L.map((l)=>l.match(/^(\S+) 赤纬 (-?[\d.]+)[°˚]：两解 (-?[\d.]+)[°˚] \/ (-?[\d.]+)[°˚]$/)).filter(Boolean).map((m)=>[nameOf(m[1]), raw(`${m[2]}°`), lonCell(Number(m[3])), lonCell(Number(m[4]))]);
	const out = kv('出黄道带');
	const notes = L.filter((l)=>/^这张盘的黄经是|^地平上下和/.test(l));
	return { head, how: what[2], sections: [
		section('gongzhu', 'chart', '本命各宫的现代宫主', table(['宫', '主星', '共主', '次共主', '宫内星'], rulers, { aligns: ['right'] }), { from: [T] }),
		section('chiwei', 'chart', '赤纬相同的两个黄经', [two.length ? table(['星', '赤纬', '一解', '二解'], two, { aligns: ['left', 'right'] }) : null, out ? kvs([{ k: '出黄道带', v: list(out.split('、').map(nameOf)) }]) : null], { from: [T] }),
	], notes };
}
function relocationBits(snap, c){
	const T = '重置盘';
	const place = snap.kv(T, '重置地点').match(/^纬 (-?[\d.]+) \/ 经 (-?[\d.]+)$/);
	const at = (v, p, m)=>`${Math.abs(v).toFixed(2)}°${v < 0 ? m : p}`;
	const angles = snap.lines(T).map((l)=>l.match(/^(上升|中天|下降|天底)：本命 (\S+) ([\d.]+)[°˚] → 重置后 (\S+) ([\d.]+)[°˚]$/)).filter(Boolean).map((m)=>{ const S = (x)=>SIGNS.indexOf(canonSign(x)) * 30; const a = S(m[2]) + Number(m[3]); const b = S(m[4]) + Number(m[5]); const d = mod(b - a + 180) - 180; return { n: m[1], a, b, d }; });
	const near = MAIN.filter((n)=>c.B[n] && c.B[n].pos && lonOf(c.B[n]) !== null).map((n)=>{ const l = angles.map((x)=>({ n: x.n, d: apart(lonOf(c.B[n]), x.b) })).sort((x, y)=>x.d - y.d)[0]; return { n, l }; });
	return { head: [{ k: '重置地点', v: place ? raw(`${at(Number(place[2]), 'E', 'W')} ${at(Number(place[1]), 'N', 'S')}`) : '' }], near, sections: [
		section('sizhou', 'chart', '四轴', table(['轴', '本命', '重置后', '移动'], angles.map((x)=>[x.n, lonCell(x.a), lonCell(x.b), raw(`${x.d > 0 ? '+' : (x.d < 0 ? '−' : '')}${orb(Math.abs(x.d)).v}`)]), { aligns: ['left', 'left', 'left', 'right'] }), { from: [T], lead: true }),
	] };
}
// 重置盘:行星黄经与本命相同,看落宫和离四轴多近
function placeRows(c, near, from){
	const rows = near.map((x)=>({ n: x.n, b: c.B[x.n], l: x.l }));
	const mark = (b)=>(b.retro ? join([b.pos.cell, mute('短·逆')], ' ') : b.pos.cell);
	return section('weizhi', 'chart', '落宫与近轴', [
		onPaper(table(['星', '位置', '宫', '最近的轴', '相距'], rows.map((r)=>[slim(r.n), mark(r.b), houseCell(r.b.house), r.l ? r.l.n : '', r.l ? orb(r.l.d) : '']), { aligns: ['left', 'left', 'right', 'left', 'right'], span: '6,7,8' })),
		inText(table(['星', '位置', '重置后落宫', '最近的轴', '相距', '运动'], rows.map((r)=>[r.n, r.b.pos.cell, houseCell(r.b.house), r.l ? r.l.n : '', r.l ? orb(r.l.d) : '', r.b.retro ? '逆行' : '顺行']))),
	], { from, lead: true });
}

function buildAux(kind, snap, { now, level = 'curated', extra = {} }){
	const text = refitLots(chartText(snap));
	const c = readChart(text);
	if(!c){ return null; }
	const K = KINDS[kind];
	const own = { harmonic: '调波盘', draconic: '龙盘', transformchart: '变换盘', relocation: '重置盘' }[kind];
	const POS = ['行星', '星与虚点', '宫位宫头'].concat(own ? [own] : []);
	const b = basisOf(c.snap);
	const lines = own ? snap.lines(own) : [];
	const node = kind === 'draconic' ? (lines.find((l)=>/^北交点/.test(l)) || '').match(/^北交点 ([\d.]+)[°˚]（(.+?)）/) : null;
	const read = own ? natalFromLines(lines) : null;
	const natal = read ? read.natal : natalFromCoord(c, SEG[kind](c.B), b);
	if(node){ natal.北交 = Number(node[1]); natal.南交 = mod(natal.北交 + 180); }
	Object.keys(natal).forEach((n)=>{ natal[n] = sharpLon(extra, n, natal[n]); });
	// 这几段逐点写了换算后的度数,上升、中天以它为准(宫头是整宫的)
	if(read){ [['上升', 'asc'], ['中天', 'mc']].forEach(([n, k])=>{ if(read.now[n] !== undefined){ c[k] = { cell: lonCell(read.now[n]), lon: read.now[n], sign: signOfLon(read.now[n]) }; } }); }
	const more = kind === 'transformchart' ? transformBits(snap) : kind === 'relocation' ? relocationBits(snap, c) : { head: [], sections: [] };
	const got = natalSections(text, { level, now, extra, split: true, keep: IDS, full: IDS.filter((i)=>!CURATED.includes(i)), from: null });
	const contacts = ['relocation', 'harmonic'].includes(kind) ? null : overlay(c, natal, POS, '落在本命星上（一度半以内）');
	const birth = extra.birth || {};
	const head = [
		{ k: '姓名', v: birth.name ? raw(birth.name) : '' },
		{ k: '时间', v: whenCell(b.when, b.zone) }, { k: '真太阳时', v: solarCell(b.solar, b.when) }, { k: '地点', v: placeCell(b.lon, b.lat) },
		...more.head,
		...(kind === 'harmonic' ? [{ k: '调波数', v: raw(snap.kv(own, '调波数')) }] : []),
		...(node ? [{ k: '本命北交', v: join([lonCell(natal.北交), node[2]], ' · ') }] : []),
		{ k: '上升', v: c.asc ? c.asc.cell : '' }, { k: '中天', v: c.mc ? c.mc.cell : '' },
		{ k: '命主星', v: b.lord ? join([b.lord, c.B[b.lord] ? { k: 'house', v: c.B[b.lord].house } : ''], ' · ') : '' }, { k: '昼夜', v: b.sect }, ...b.rulers,
		{ k: '宫制', v: b.house }, { k: '黄道', v: b.zodiac },
	];
	const how = section('qufa', 'glossary', '取法', [kvs([{ k: K.title, v: K.how || more.how || '' }], { span: READ })].concat((more.notes || []).map((x)=>note(x))), { from: POS });
	const sections = [
		kind === 'relocation' ? placeRows(c, more.near, POS) : positions(c, natal, kind, POS),
		...more.sections, contacts, own ? resonance(lines, [own]) : null, dignities(c, POS),
	].concat(IDS.map((i)=>got[i]), [how], restSections(snap, CHART_SEGS.concat(own ? [own] : []))).filter(Boolean);
	const one = more.head.find((x)=>x.k === '变换');
	return { key: kind, tech: K.title, title: one && one.v ? join([K.title, one.v], ' · ') : K.title, head: head.filter((it)=>!isBlankCell(it.v)), sections };
}
export const buildHellenastroDoc = (snap, opt)=>buildAux('hellenastro', snap, opt);
export const buildDwadasamsaDoc = (snap, opt)=>buildAux('dwadasamsa', snap, opt);
export const buildHarmonicDoc = (snap, opt)=>buildAux('harmonic', snap, opt);
export const buildDraconicDoc = (snap, opt)=>buildAux('draconic', snap, opt);
export const buildTransformDoc = (snap, opt)=>buildAux('transformchart', snap, opt);
export const buildRelocationDoc = (snap, opt)=>buildAux('relocation', snap, opt);
