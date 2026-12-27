// 合盘七种盘型 · 导出文档。甲方 = 星盘 A,乙方 = 星盘 B。
// 比较盘:两盘星位与落宫、互相位方阵(横是甲方,竖是乙方);影响盘、马克斯盘:两张盘对列;组合盘、时空中点盘:一张盘,照本命盘的次序;评分与八重合是短表。
import { list, join, num, raw, strong, mute, table, kvs, para, note, subhead, section, isBlankCell, onPaper, inText } from '../cells';
import { placeCell, whenCell, shortTime } from '../castInfo';
import { fullName, aspectName, SEVEN, MAIN, SIGN_LORD, signIndex } from '../natalFacts';
import { NAKSHATRAS } from './indiachartMath';
import { restSections } from './kit';
import { innerText, readChart, refitLots, dropMotion, natalSections, ASPECT_IDS, READ, basisOf, signAspect, lonOf, houseCell, orb, dignityCell, mergeSections, mergeKvs, contactTable } from './auxKit';

const INFO = '关系起盘信息';
const wordy = (items)=>kvs(items, { span: READ });
const brief = (n)=>`短·${n}`;
const slim = (n)=>`表·${n}`;
const MAJOR = MAIN.concat(['上升', '中天']);
const isMajor = (n)=>MAJOR.includes(n);
const TITLES = { 比较盘: '比较盘', 组合盘: '组合盘', 影响盘: '影响盘', 时空中点盘: '时空中点盘', 马克斯盘: '马克斯盘', Score: '关系量化', 八重合: '八重合' };

// 快照里的「星盘A / 星盘B」一律写作甲方、乙方
const sideWords = (v)=>`${v || ''}`.replace(/星盘 ?A/g, '甲方').replace(/星盘 ?B/g, '乙方');
function readPair(snap){
	const kv = (k)=>snap.kv(INFO, k);
	const one = (side)=>{
		const m = kv(`星盘${side}`).match(/^(.*?)\s*(-?\d+[-/]\d+[-/]\d+(?: \d+:\d+(?::\d+)?)?)$/);
		const at = kv(`星盘${side}经纬度`);
		return m || at ? join([raw(m ? m[1] : ''), raw(m ? shortTime(m[2]) : ''), at ? placeCell(...at.split(/\s+/)) : ''], '　') : '';
	};
	return { kind: kv('盘型'), head: [
		{ k: '甲方', v: one('A') }, { k: '乙方', v: one('B') }, { k: '宫制', v: kv('宫制') }, { k: '黄道', v: kv('黄道') }, { k: '口径', v: sideWords(kv('口径')) },
	] };
}
const sidesOf = (l)=>l.reduce((a, r)=>{ a.last = r[0] && r[0] !== '—' ? fullName(r[0]) : a.last; if(r[1] && r[1] !== '无'){ a.out.push([a.last].concat(r.slice(1))); } return a; }, { last: '', out: [] }).out;
const rowsOf = (snap, title)=>sidesOf((snap.table(title) || { rows: [] }).rows);

// ── 比较盘的跨盘接触
function readCross(snap){
	const seen = new Set();
	const asp = [];
	const add = (a, b, deg, off)=>{ const id = `${a}|${b}|${deg}`; if(!seen.has(id)){ seen.add(id); asp.push({ a, b, deg, orb: Number(off) }); } };
	rowsOf(snap, 'A对B相位').forEach((r)=>add(r[0], fullName(r[1]), parseInt(r[2], 10), r[3]));
	rowsOf(snap, 'B对A相位').forEach((r)=>add(fullName(r[1]), r[0], parseInt(r[2], 10), r[3]));
	const mid = (title)=>rowsOf(snap, title).map((r)=>({ star: r[0], pair: `${r[1]}`.split('·').map(fullName), deg: parseInt(r[2], 10), orb: Number(r[3]) }));
	const anti = [];
	const seenAnti = new Set();
	[['A对B映点', 0], ['A对B反映点', 0], ['B对A映点', 1], ['B对A反映点', 1]].forEach(([t, flip])=>(snap.table(t) || { rows: [] }).rows.forEach((r)=>{
		const a = fullName(r[flip ? 1 : 0]);
		const b = fullName(r[flip ? 0 : 1]);
		const id = `${a}|${b}|${r[2]}`;
		if(!seenAnti.has(id)){ seenAnti.add(id); anti.push({ a, b, kind: r[2], orb: Number(r[3]) }); }
	}));
	return { asp: asp.sort((x, y)=>x.orb - y.orb), midAB: mid('A对B中点相位'), midBA: mid('B对A中点相位'), anti: anti.sort((x, y)=>x.orb - y.orb) };
}
const signsOf = (c, n)=>(c.B[n] && c.B[n].pos ? c.B[n].pos.sign : (n === '上升' && c.asc ? c.asc.sign : (n === '中天' && c.mc ? c.mc.sign : '')));
const present = (c)=>MAJOR.filter((n)=>signsOf(c, n));
function crossMatrix(A, B, asp){
	const cols = present(A);
	const rows = present(B);
	const hit = {};
	asp.forEach((x)=>{ hit[`${x.a}|${x.b}`] = x; });
	const cell = (a, b)=>{
		const x = hit[`${a}|${b}`];
		if(x){ return join([strong(brief(aspectName(x.deg))), orb(x.orb)], ' '); }
		const s = signAspect(signsOf(A, a), signsOf(B, b));
		return s ? mute(brief(s)) : '';
	};
	return table(['乙方＼甲方'].concat(cols.map(brief)), rows.map((b)=>[brief(b)].concat(cols.map((a)=>cell(a, b)))), { variant: 'matrix', span: '12' });
}
// 长的一律通栏(自己折成几栏、可以跨页),短的随拼版
const wide = (l)=>(l.length > 24 ? { span: '12' } : {});
const aspRows = (l)=>table(['甲方', '相位', '乙方', '误差'], l.map((x)=>[x.a, aspectName(x.deg), x.b, orb(x.orb)]), { aligns: ['left', 'left', 'left', 'right'], ...wide(l) });
// 两张盘的昼夜、时区与三位主星
function castPair(a, b, from, heads = ['甲方', '乙方']){
	const one = (c)=>{ const x = basisOf(c.snap); const lord = c.B[x.lord]; const day = fullName(c.snap.kv('起盘信息', '日主星')); const hour = fullName(c.snap.kv('起盘信息', '时主星')); return { ...x, asc: x.lord ? join([x.lord, lord ? { k: 'house', v: lord.house } : ''], ' · ') : '', day, hour }; };
	const x = one(a);
	const y = one(b);
	return section('qipan', 'chart', '起盘', table(['项', ...heads], [['昼夜', x.sect, y.sect], ['时区', raw(x.zone), raw(y.zone)], ['命主星', x.asc, y.asc], ['日主星', x.day, y.day], ['时主星', x.hour, y.hour]].filter((r)=>!isBlankCell(r[1]) || !isBlankCell(r[2]))), { from });
}
const order = (n)=>{ const i = MAJOR.indexOf(n); return i < 0 ? 99 : i; };

// ── 两张盘对列
const motion = (b)=>(!b ? '' : (b.retro ? '逆行' : (b.speed ? '顺行' : '')));
const cuspOf = (c, n)=>(n === '上升' ? c.asc : c.mc);
// cols:{ pos, own, over, move }:over = 落在对方第几宫;move = 运动取自哪张盘
function starRows(A, B, { overlay, moveA, moveB }){
	const names = MAIN.filter((n)=>(A.B[n] && A.B[n].pos) || (B.B[n] && B.B[n].pos));
	const side = (me, other, mv)=>(n)=>{
		const b = me.B[n];
		if(!b || !b.pos){ return { pos: '', house: '', over: '', dig: '', score: '', rules: '', move: '' }; }
		return { pos: b.pos.cell, house: houseCell(b.house), over: overlay ? houseCell(other.at(lonOf(b))) : '', dig: dignityCell(b), score: b.score !== undefined ? num(b.score) : '', rules: b.rules ? list(b.rules.map((x)=>num(x)), ', ') : '', move: motion((mv || me).B[n]) };
	};
	const a = side(A, B, moveA);
	const b = side(B, A, moveB);
	const rows = names.map((n)=>({ n, a: a(n), b: b(n) }));
	['上升', '中天'].forEach((n)=>{
		const pa = cuspOf(A, n);
		const pb = cuspOf(B, n);
		if(pa || pb){ rows.push({ n, a: { pos: pa ? pa.cell : '', over: overlay && pa && pa.lon !== null ? houseCell(B.at(pa.lon)) : '' }, b: { pos: pb ? pb.cell : '', over: overlay && pb && pb.lon !== null ? houseCell(A.at(pb.lon)) : '' } }); }
	});
	return rows;
}
const posMark = (x)=>(x.move === '逆行' ? join([x.pos, mute('短·逆')], ' ') : (x.pos || ''));
const bodiesIn = (c, no)=>c.f.order.filter((n)=>MAIN.includes(n) && c.B[n].house === no);
const guests = (host, guest, no)=>MAIN.filter((n)=>guest.B[n] && guest.B[n].pos && host.at(lonOf(guest.B[n])) === no);
const rulerCell = (c, no)=>{
	const cusp = c.f.cusps.find((x)=>x.no === no);
	const lord = cusp && cusp.pos ? SIGN_LORD[signIndex(cusp.pos.sign)] : '';
	return lord ? join([lord, c.B[lord] ? { k: 'house', v: c.B[lord].house } : ''], ' · ') : '';
};
const cuspCell = (c, no)=>{ const x = c.f.cusps.find((y)=>y.no === no); return x && x.pos ? x.pos.cell : ''; };
const HOUSES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

// 两张盘各自的其余版块:甲乙相同的一节挨着排
const CHART_IDS = ['xiangwei', 'jiena', 'gongwei', 'dangan', 'weigong', 'youshi', 'gudiange', ...ASPECT_IDS, 'zhuangtai', 'duzhu', 'xiladian', 'fenyingdian', 'hengxing', 'shouming', 'xun', 'shenti', 'waiwai', 'xudian', 'zuobiao', 'xingzuoxiangwei', 'yingdian2', 'gongzhu2', 'dongchuxiru', 'koujing'];
const CURATED = ['xiangwei', 'xiangweixi', 'jiena'];
const MERGE = { koujing: mergeKvs, xiladian: mergeSections, xudian: mergeSections, duzhu: mergeSections, dongchuxiru: mergeSections };
function bothCharts(a, b, opts){
	const make = (x, tag, idp)=>natalSections(x.text, { ...opts, split: true, from: [x.title], keep: opts.keep || CHART_IDS, full: CHART_IDS.filter((i)=>!(opts.curated || CURATED).includes(i)), tag, idp });
	const sa = make(a, a.tag, 'a_');
	const sb = make(b, b.tag, 'b_');
	return [].concat(...CHART_IDS.map((id)=>{
		const both = sa[id] && sb[id] && MERGE[id] ? MERGE[id](sa[id], sb[id], [a.tag, b.tag], [a.title, b.title]) : null;
		if(both){ return [both]; }
		// 两份档案各占大半页:中间隔开小节,页尾才填得上
		if(id === 'dangan'){ return [sa.dangan]; }
		return [sa[id], sb[id]].concat(id === 'gudiange' ? [sb.dangan] : []);
	})).filter(Boolean);
}

function compDoc(snap, pair, opts){
	const TA = '比较盘-星盘A';
	const TB = '比较盘-星盘B';
	const textA = innerText(snap, TA);
	const textB = innerText(snap, TB);
	const A = readChart(textA);
	const B = readChart(textB);
	const X = readCross(snap);
	const both = A && B;
	const ASP = ['A对B相位', 'B对A相位'];
	const rows = both ? starRows(A, B, { overlay: true }) : [];
	const stars = both ? section('xingwei', 'chart', '两盘星位与落宫', [
		onPaper(table(['星', '位置', '宫', '入乙宫', '位置', '宫', '入甲宫'], rows.map((r)=>[slim(r.n), posMark(r.a), r.a.house || '', r.a.over, posMark(r.b), r.b.house || '', r.b.over]), { aligns: ['left', 'left', 'right', 'right', 'left', 'right', 'right'], groups: [{ n: 1, t: '' }, { n: 3, t: '甲方' }, { n: 3, t: '乙方' }], span: '6,7,8' })),
		inText(table(['星', '甲方位置', '甲方宫', '落乙方第几宫', '甲方运动', '乙方位置', '乙方宫', '落甲方第几宫', '乙方运动'], rows.map((r)=>[r.n, r.a.pos, r.a.house || '', r.a.over, r.a.move || '', r.b.pos, r.b.house || '', r.b.over, r.b.move || '']))),
	], { from: [TA, TB], lead: true }) : null;
	const main = X.asp.filter((x)=>isMajor(x.a) && isMajor(x.b));
	const rest = X.asp.filter((x)=>!(isMajor(x.a) && isMajor(x.b)));
	const cross = section('huxiangwei', 'relation', '互相位', [
		both ? onPaper(crossMatrix(A, B, main)) : null,
		both ? onPaper(note('横是甲方的星，竖是乙方的星。粗字：度数相位与误差；浅字：只成星座相位。')) : null,
		both ? inText(aspRows(main)) : aspRows(main),
	], { from: ASP, lead: true });
	const crossRest = section('huxiangwei2', 'relation', '互相位：虚点、小行星与下降、天底', contactTable(['甲方', '乙方'], rest.slice().sort((x, y)=>order(x.a) - order(y.a) || x.orb - y.orb).map((x)=>({ star: x.a, deg: x.deg, to: x.b, orb: x.orb }))), { from: ASP, level: 'full' });
	// 精选只留主要星体、半度以内的;完整档全列
	const tight = (l)=>(opts.level === 'full' ? l : l.filter((x)=>x.orb <= 0.5 && isMajor(x.star) && x.pair.every(isMajor))).map((x)=>({ ...x, to: list(x.pair, '/') }));
	const mids = section('zhongdian', 'relation', opts.level === 'full' ? '中点接触' : '中点接触（半度以内）', [
		subhead('甲方的星在乙方的中点上'), contactTable(['甲方星', '乙方中点'], tight(X.midAB)),
		subhead('乙方的星在甲方的中点上'), contactTable(['乙方星', '甲方中点'], tight(X.midBA)),
	], { from: ['A对B中点相位', 'B对A中点相位'] });
	const anti = section('yingdian', 'relation', '映点接触', table(['甲方', '关系', '乙方', '误差'], X.anti.map((x)=>[x.a, x.kind, x.b, orb(x.orb)]), { aligns: ['left', 'left', 'left', 'right'] }), { from: ['A对B映点', 'A对B反映点', 'B对A映点', 'B对A反映点'] });
	const houses = both ? section('luogong', 'chart', '十二宫与落入的星', [
		onPaper(table(['宫', '宫头', '宫主', '宫内星', '乙方落入', '宫头', '宫主', '宫内星', '甲方落入'], HOUSES.map((h)=>[num(h), cuspCell(A, h), rulerCell(A, h), list(bodiesIn(A, h)), list(guests(A, B, h)), cuspCell(B, h), rulerCell(B, h), list(bodiesIn(B, h)), list(guests(B, A, h))]), { aligns: ['right'], groups: [{ n: 1, t: '' }, { n: 4, t: '甲方的宫' }, { n: 4, t: '乙方的宫' }], span: '12' })),
		inText(table(['宫', '甲方宫头', '甲方宫主', '甲方宫内星', '落入的乙方星', '乙方宫头', '乙方宫主', '乙方宫内星', '落入的甲方星'], HOUSES.map((h)=>[num(h), cuspCell(A, h), rulerCell(A, h), list(bodiesIn(A, h)), list(guests(A, B, h)), cuspCell(B, h), rulerCell(B, h), list(bodiesIn(B, h)), list(guests(B, A, h))]), { aligns: ['right'] })),
	], { from: [TA, TB] }) : null;
	const digs = both ? dignityPair(rows, [TA, TB]) : null;
	const charts = bothCharts({ text: textA, title: TA, tag: '甲方' }, { text: textB, title: TB, tag: '乙方' }, opts);
	const glossary = section('ciyi', 'glossary', '词义', wordy([
		{ k: '落宫', v: '把一方的星放进另一方的宫位，看它落在哪一宫。' },
		{ k: '互相位', v: '两盘之间的相位，容许度一度（随整体倍率增减），不分入离。' },
	]), { from: ASP });
	return { sections: [stars, cross, both ? castPair(A, B, [TA, TB]) : null, anti, houses, digs, mids, crossRest].concat(charts, [glossary]), used: [INFO, TA, TB].concat(ASP, ['A对B中点相位', 'B对A中点相位', 'A对B映点', 'A对B反映点', 'B对A映点', 'B对A反映点']) };
}
function dignityPair(rows, from, labels = ['甲方', '乙方']){
	const l = rows.filter((r)=>SEVEN.includes(r.n));
	return section('zungui', 'chart', '本质尊贵与主宰宫', [
		onPaper(table(['星', '尊贵', '得分', '主宰宫', '尊贵', '得分', '主宰宫'], l.map((r)=>[r.n, r.a.dig, r.a.score, r.a.rules, r.b.dig, r.b.score, r.b.rules]), { aligns: ['left', 'left', 'right', 'left', 'left', 'right', 'left'], groups: [{ n: 1, t: '' }, { n: 3, t: labels[0] }, { n: 3, t: labels[1] }] })),
		inText(table(['星', '甲方尊贵', '甲方得分', '甲方主宰宫（整宫）', '乙方尊贵', '乙方得分', '乙方主宰宫（整宫）'], l.map((r)=>[r.n, r.a.dig, r.a.score, r.a.rules, r.b.dig, r.b.score, r.b.rules]), { aligns: ['left', 'left', 'right', 'left', 'left', 'right', 'left'] })),
	], { from });
}

// ── 影响盘:一方的宫位里放另一方的星。「星盘A」那张 = 甲方的宫、乙方的星
function influenceDoc(snap, pair, opts){
	const TA = '影响图盘-星盘A';
	const TB = '影响图盘-星盘B';
	const rawA = innerText(snap, TA);
	const rawB = innerText(snap, TB);
	const ta = refitLots(rawA);
	const tb = refitLots(rawB);
	const A = readChart(ta);
	const B = readChart(tb);
	if(!A || !B){ return null; }
	// 甲方的星(位置、坐标、快慢)都在 B 那张里,乙方的都在 A 那张里
	const names = MAIN.filter((n)=>A.B[n] && B.B[n] && A.B[n].pos && B.B[n].pos);
	const rows = names.map((n)=>({ n, a: B.B[n], b: A.B[n], ma: B.B[n].retro, mb: A.B[n].retro }));
	const pos = (b, r)=>(r ? join([b.pos.cell, mute('短·逆')], ' ') : b.pos.cell);
	const rl = (b)=>(b.rules ? list(b.rules.map((x)=>num(x)), ', ') : '');
	const stars = section('xingwei', 'chart', '落宫', [
		onPaper(table(['星', '位置', '入乙宫', '主乙宫', '位置', '入甲宫', '主甲宫'], rows.map((r)=>[slim(r.n), pos(r.a, r.ma), num(r.a.house), rl(r.a), pos(r.b, r.mb), num(r.b.house), rl(r.b)]), { aligns: ['left', 'left', 'right', 'left', 'left', 'right', 'left'], groups: [{ n: 1, t: '' }, { n: 3, t: '甲方的星' }, { n: 3, t: '乙方的星' }], span: '6,7,8' })),
		inText(table(['星', '甲方的星在', '甲方运动', '落乙方第几宫', '主宰乙方的宫（整宫）', '乙方的星在', '乙方运动', '落甲方第几宫', '主宰甲方的宫（整宫）'], rows.map((r)=>[r.n, r.a.pos.cell, r.ma ? '逆行' : '顺行', num(r.a.house), rl(r.a), r.b.pos.cell, r.mb ? '逆行' : '顺行', num(r.b.house), rl(r.b)]))),
	], { from: [TA, TB], lead: true });
	const inHouse = (c, h)=>list(bodiesIn(c, h));
	const houses = section('luogong', 'chart', '十二宫', [
		onPaper(table(['宫', '宫头', '宫主', '落入的乙方星', '宫头', '宫主', '落入的甲方星'], HOUSES.map((h)=>[num(h), cuspCell(A, h), rulerCell(A, h), inHouse(A, h), cuspCell(B, h), rulerCell(B, h), inHouse(B, h)]), { aligns: ['right'], groups: [{ n: 1, t: '' }, { n: 3, t: '甲方的宫' }, { n: 3, t: '乙方的宫' }], span: '7,8,12' })),
		inText(table(['宫', '甲方宫头', '甲方宫主（乙方的星）', '落入的乙方星', '乙方宫头', '乙方宫主（甲方的星）', '落入的甲方星'], HOUSES.map((h)=>[num(h), cuspCell(A, h), rulerCell(A, h), inHouse(A, h), cuspCell(B, h), rulerCell(B, h), inHouse(B, h)]), { aligns: ['right'] })),
	], { from: [TA, TB] });
	const digs = section('zungui', 'chart', '本质尊贵', table(['星', '甲方', '得分', '乙方', '得分'], SEVEN.filter((n)=>A.B[n] && B.B[n]).map((n)=>[n, dignityCell(B.B[n]), num(B.B[n].score), dignityCell(A.B[n]), num(A.B[n].score)]), { aligns: ['left', 'left', 'right', 'left', 'right'] }), { from: [TA, TB] });
	const keep = CHART_IDS.filter((i)=>!['zuobiao', 'dongchuxiru'].includes(i));
	const charts = bothCharts({ text: ta, title: TA, tag: '甲方宫位·乙方星' }, { text: tb, title: TB, tag: '乙方宫位·甲方星' }, { ...opts, keep });
	const coords = [[B, '甲方'], [A, '乙方']].map(([own, tag], i)=>coordSection(own, tag, `zuobiao${i}`, [TA, TB]));
	const glossary = section('ciyi', 'glossary', '取法', wordy([
		{ k: '甲方宫位·乙方星', v: '甲方的上升与十二宫不动，把乙方的星与点放进去。' }, { k: '乙方宫位·甲方星', v: '乙方的上升与十二宫不动，把甲方的星与点放进去。' },
	]), { from: [TA, TB] });
	return { sections: [stars, castPair(A, B, [TA, TB], ['甲方宫位·乙方星', '乙方宫位·甲方星']), houses, digs].concat(charts, coords, [glossary]), used: [INFO, TA, TB] };
}
// 天文坐标:一颗星的黄经、黄纬、赤经赤纬、高度、速度都取同一张
function coordSection(own, tag, id, from){
	const deg = (v)=>raw(`${v || ''}`.replace(/˚/g, '°'));
	const rows = own.f.order.filter((n)=>own.B[n].coord).map((n)=>{
		const c = own.B[n].coord;
		return [n, deg(c[0]), deg(c[1]), deg(c[2]), deg(c[3]), deg(c[4]), deg(c[5]), deg(c[6]), own.B[n].speed !== undefined ? raw(`${own.B[n].speed}°`) : '', own.B[n].retro ? '逆行' : '', own.B[n].pace || ''];
	});
	return section(id, 'detail', join([tag, '天文坐标与速度'], ' · '), table(['星', '黄经', '黄纬', '赤经', '赤纬', '地平高度', '视高度', '地平方位', '日速', '运动', '快慢'], rows, { aligns: ['left'].concat(Array(8).fill('right')) }), { level: 'full', from });
}

// ── 马克斯盘:甲、乙各与时空中点盘再取一次中点,两张都是真实时刻的盘
function marksDoc(snap, pair, opts){
	const TA = '马克斯·影响图盘-星盘A';
	const TB = '马克斯·影响图盘-星盘B';
	const textA = innerText(snap, TA);
	const textB = innerText(snap, TB);
	const A = readChart(textA);
	const B = readChart(textB);
	if(!A || !B){ return null; }
	const rows = starRows(A, B, { overlay: false });
	const ba = basisOf(A.snap);
	const bb = basisOf(B.snap);
	const when = (b)=>join([whenCell(b.when, b.zone), placeCell(b.lon, b.lat), b.sect], '　');
	const stars = section('xingwei', 'chart', '两盘星位', [
		onPaper(table(['星', '位置', '宫', '主宰宫', '位置', '宫', '主宰宫'], rows.map((r)=>[slim(r.n), posMark(r.a), r.a.house || '', r.a.rules || '', posMark(r.b), r.b.house || '', r.b.rules || '']), { aligns: ['left', 'left', 'right', 'left', 'left', 'right', 'left'], groups: [{ n: 1, t: '' }, { n: 3, t: '甲方' }, { n: 3, t: '乙方' }], span: '6,7,8' })),
		inText(table(['星', '甲方位置', '甲方宫', '甲方主宰宫（整宫）', '甲方运动', '乙方位置', '乙方宫', '乙方主宰宫（整宫）', '乙方运动'], rows.map((r)=>[r.n, r.a.pos, r.a.house || '', r.a.rules || '', r.a.move || '', r.b.pos, r.b.house || '', r.b.rules || '', r.b.move || '']))),
	], { from: [TA, TB], lead: true });
	const houses = section('luogong', 'chart', '十二宫', [
		onPaper(table(['宫', '宫头', '宫主', '宫内星', '宫头', '宫主', '宫内星'], HOUSES.map((h)=>[num(h), cuspCell(A, h), rulerCell(A, h), list(bodiesIn(A, h)), cuspCell(B, h), rulerCell(B, h), list(bodiesIn(B, h))]), { aligns: ['right'], groups: [{ n: 1, t: '' }, { n: 3, t: '甲方' }, { n: 3, t: '乙方' }], span: '7,8,12' })),
		inText(table(['宫', '甲方宫头', '甲方宫主', '甲方宫内星', '乙方宫头', '乙方宫主', '乙方宫内星'], HOUSES.map((h)=>[num(h), cuspCell(A, h), rulerCell(A, h), list(bodiesIn(A, h)), cuspCell(B, h), rulerCell(B, h), list(bodiesIn(B, h))]), { aligns: ['right'] })),
	], { from: [TA, TB] });
	const digs = section('zungui', 'chart', '本质尊贵', table(['星', '甲方', '得分', '乙方', '得分'], rows.filter((r)=>SEVEN.includes(r.n)).map((r)=>[r.n, r.a.dig, r.a.score, r.b.dig, r.b.score]), { aligns: ['left', 'left', 'right', 'left', 'right'] }), { from: [TA, TB] });
	const charts = bothCharts({ text: textA, title: TA, tag: '甲方' }, { text: textB, title: TB, tag: '乙方' }, opts);
	const glossary = section('ciyi', 'glossary', '取法', wordy([{ k: '马克斯盘', v: '两人各自再与两人的时空中点盘取一次时刻与地点的中点，得到各自在这段关系里的盘。' }]), { from: [TA, TB] });
	return { head: [{ k: '甲方盘时刻', v: when(ba) }, { k: '乙方盘时刻', v: when(bb) }], sections: [stars, castPair(A, B, [TA, TB]), houses, digs].concat(charts, [glossary]), used: [INFO, TA, TB] };
}

// ── 组合盘、时空中点盘:一张盘
const ONE_CURATED = ['xingyao', 'xiangwei', ...ASPECT_IDS, 'gongwei', 'jiena', 'weigong', 'gudiange', 'xiladian'];
const ONE_IDS = ['xingyao', 'xiangwei', 'gongwei', 'dangan', 'jiena', 'weigong', 'youshi', 'gudiange', ...ASPECT_IDS, 'xiladian', 'zhuangtai', 'duzhu', 'fenyingdian', 'hengxing', 'shouming', 'xun', 'shenti', 'waiwai', 'xudian', 'zuobiao', 'xingzuoxiangwei', 'yingdian2', 'gongzhu2', 'dongchuxiru', 'koujing'];
function singleDoc(snap, pair, opts, davison){
	const T = davison ? '时空中点·合成图盘' : '合成图盘';
	const inner = innerText(snap, T);
	const own = readChart(inner);
	if(!own){ return null; }
	const text = davison ? inner : refitLots(dropMotion(inner));
	const keep = davison ? ONE_IDS : ONE_IDS.filter((i)=>!['zuobiao', 'dongchuxiru'].includes(i));
	const got = natalSections(text, { ...opts, split: true, from: [T], keep, full: ONE_IDS.filter((i)=>!ONE_CURATED.includes(i)) });
	const b = basisOf(own.snap);
	const why = snap.lines(T).map((l)=>l.match(/^宫制说明：(.+)$/)).filter(Boolean)[0];
	const facts = [
		...(davison ? [{ k: '中点时刻', v: whenCell(b.when, b.zone) }, { k: '中点地点', v: placeCell(b.lon, b.lat) }, { k: '昼夜', v: b.sect }, ...b.rulers] : [{ k: '昼夜', v: own.snap.lines('起盘信息').concat(snap.lines(T)).find((l)=>/^[日夜]生盘$/.test(l)) || '' }]),
		{ k: '上升', v: own.asc ? own.asc.cell : '' }, { k: '中天', v: own.mc ? own.mc.cell : '' }, { k: '命主星', v: b.lord },
		{ k: '宫制说明', v: why ? list(sideWords(why[1]).split(';'), '；') : '' },
	];
	// 合成的盘没有自己的日期:埃及民用历、天狼周期写的是甲方生日的,不当作这张盘的
	if(!davison && got.xun){ got.xun = { ...got.xun, blocks: got.xun.blocks.map((x)=>(x.type === 'kvs' ? { ...x, items: x.items.filter((it)=>!/埃及民用历|Sothic/.test(it.k)) } : x)) }; }
	const coords = davison ? null : coordSection(own, null, '甲方本命', 'zuobiao', [T]);
	if(coords){ coords.blocks = [{ ...coords.blocks[0], headers: ['星', '合成盘黄经'].concat(coords.blocks[0].headers.slice(2)) }]; }
	const glossary = section('ciyi', 'glossary', '取法', wordy([davison
		? { k: '时空中点盘', v: '取两人出生时刻的中点与出生地的球面中点，在那一刻、那一地起一张真实的盘。' }
		: { k: '组合盘', v: '两盘同一颗星、同一宫头各取黄经的短弧中点，合成一张盘；不是真实时刻，不论入离与逆行。' }]), { from: [T] });
	return { head: facts, sections: ONE_IDS.map((i)=>got[i]).concat([coords, glossary]), used: [INFO, T] };
}

// ── 关系量化
function scoreDoc(snap){
	const m = snap.kv('关系量化', '契合分数').match(/^([\d.]+|-)/);
	const rows = (t)=>(snap.table(t) || { rows: [] }).rows.map((r)=>[fullName(r[0]), aspectName(r[2]), fullName(r[1]), orb(r[4]), num(r[3])]);
	const heads = ['甲方', '相位', '乙方', '误差', '权重'];
	const opt = { aligns: ['left', 'left', 'left', 'right', 'right'] };
	return { head: [], sections: [
		section('fenshu', 'now', '契合分数', kvs([{ k: '得分', v: m && m[1] !== '-' ? strong(raw(`${m[1]}\u00a0/\u00a0100`)) : '' }, { k: '分度', v: '五十为中性，越高越顺畅，越低张力越大。' }], { variant: 'now' }), { from: ['关系量化'] }),
		section('shunchang', 'relation', '顺畅连接', table(heads, rows('顺畅连接'), opt), { from: ['顺畅连接'] }),
		section('zhangli', 'relation', '张力连接', table(heads, rows('张力连接'), opt), { from: ['张力连接'] }),
	], used: [INFO, '关系量化', '顺畅连接', '张力连接'] };
}

// ── 八重合
const KOOTA = { Varna: '品性高低', Vashya: '相互的牵引', Tara: '健康与福运', Yoni: '身体的相合', 'Graha Maitri': '心意的投合', Gana: '性情', Bhakoot: '情感与家业', Nadi: '体质与子嗣' };
function kootaDoc(snap){
	const T = '八重合';
	const L = snap.lines(T);
	const sum = (L.find((l)=>/^合计/.test(l)) || '').match(/^合计 ([\d.]+) \/ ([\d.]+)(?:\(另一套传统表 ([\d.]+)\))?(?:，岁差 (.+))?$/) || [];
	const moon = (L.find((l)=>/^男方：/.test(l)) || '').match(/^男方：星盘 ([AB])，月亮 (\S+) 第 (\d+) 宿；女方：月亮 (\S+) 第 (\d+) 宿$/) || [];
	const rows = (snap.table(T) || { rows: [] }).rows.map((r)=>{ const m = r[0].match(/^(.+?)\((.+)\)$/); return [m ? m[1] : r[0], m ? raw(m[2]) : '', m ? KOOTA[m[2]] || '' : '', num(r[1]), num(r[2]), num(r[3])]; });
	const total = rows.length ? [strong('合计'), '', '', strong(num(sum[2] || '')), strong(num(sum[1] || '')), strong(num(sum[3] || ''))] : null;
	const side = (s)=>(s === 'A' ? '甲方' : '乙方');
	const at = (sign, no)=>[sign, join([{ k: 'nth', v: Number(no), u: '宿' }, raw((NAKSHATRAS[no - 1] || { name: '' }).name)], ' ')];
	const tail = L.filter((l)=>!/^合计|^男方：|^\|/.test(l));
	const hits = tail.map((l)=>l.match(/^有 (\S+ Dosha)\(.+?\)\(该项 0 分\)；(?:满足化解条件：)?(.+)$/)).filter(Boolean);
	const plain = tail.filter((l)=>!/^有 \S+ Dosha\(/.test(l)).map((l)=>l.replace(/^Dosha[:：]/, ''));
	return { head: [], sections: [
		section('zongfen', 'now', '总分', kvs([
			{ k: '通行表', v: sum[1] ? strong(raw(`${sum[1]}\u00a0/\u00a0${sum[2]}`)) : '' }, { k: '传统表', v: sum[3] ? strong(raw(`${sum[3]}\u00a0/\u00a0${sum[2]}`)) : '' }, { k: '岁差', v: raw(sum[4] || '') },
			{ k: '男方月亮', v: moon[1] ? join([side(moon[1])].concat(at(moon[2], moon[3])), ' · ') : '' }, { k: '女方月亮', v: moon[1] ? join([side(moon[1] === 'A' ? 'B' : 'A')].concat(at(moon[4], moon[5])), ' · ') : '' },
		], { variant: 'now' }), { from: [T] }),
		section('baxiang', 'chart', '八项得分', [table(['项', '梵名', '所看', '满分', '通行表', '传统表'], rows.concat(total ? [total] : []), { aligns: ['left', 'left', 'left', 'right', 'right', 'right'] })], { from: [T] }),
		section('dosha', 'relation', '题·Dosha', [hits.length ? table(['题·Dosha', '化解条件'], hits.map((h)=>[`题·${h[1]}`, /^没有满足/.test(h[2]) ? '不满足' : list(h[2].split('、'))])) : null].concat(plain.map((l)=>(hits.length ? note(l) : para(l)))), { from: [T] }),
	], used: [INFO, T] };
}

export function buildRelativeDoc(snap, { now, level = 'curated', extra = {} }){
	if(!snap.has(INFO)){ return null; }
	const pair = readPair(snap);
	const opts = { now, level, extra };
	const kind = pair.kind;
	const doc = kind === '比较盘' ? compDoc(snap, pair, opts)
		: kind === '影响盘' ? influenceDoc(snap, pair, opts)
			: kind === '马克斯盘' ? marksDoc(snap, pair, opts)
				: kind === '组合盘' || kind === '时空中点盘' ? singleDoc(snap, pair, opts, kind === '时空中点盘')
					: kind === 'Score' ? scoreDoc(snap)
						: kind === '八重合' ? kootaDoc(snap) : null;
	const sections = doc ? doc.sections.concat(restSections(snap, doc.used)).filter(Boolean) : [];
	if(!sections.length){ return null; }
	return { key: 'relative', tech: '合盘', title: TITLES[kind] || '合盘', head: pair.head.concat(doc.head || []).filter((it)=>!isBlankCell(it.v)), sections };
}
