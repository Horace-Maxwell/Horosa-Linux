// 牌阵摆法:每个牌阵的牌摆在哪里,以及按中栏实际大小算出最大能放多大的牌。
// 只管显示。牌位的次序、含义与存档都在 engine/spreads.js,这里按牌位序号 i 对应。
// 摆法用「格」写:向右一格 = 一张牌加左右间距,向下一格 = 一张牌加上下文字与间距;坐标都是牌心。
import { SPREADS } from '../engine/spreads';

const rowOf = (n, r)=>Array.from({ length: n }, (_, k)=>[k, typeof r === 'function' ? r(k) : (r || 0)]);

// 十字:中心、左、右、上、下
const CROSS = { c: [1.2, 1], l: [0, 1], r: [2.4, 1], t: [1.2, 0], b: [1.2, 2] };
// 十二格一圈(五列三行的外沿),从左边正中起逆时针:星盘的一宫在左、四宫在下、七宫在右、十宫在上
const RING_HOUSE = [[0, 1], [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [4, 1], [4, 0], [3, 0], [2, 0], [1, 0], [0, 0]];
// 同一圈按钟面走:一月在一点钟,十二月在正上
const RING_CLOCK = [[3, 0], [4, 0], [4, 1], [4, 2], [3, 2], [2, 2], [1, 2], [0, 2], [0, 1], [0, 0], [1, 0], [2, 0]];
// 七张一圈,从正上起顺时针
const RING_SEVEN = [[2, 0], [3.4, 0.35], [3.95, 1.4], [2.65, 2.25], [1.35, 2.25], [0.05, 1.4], [0.6, 0.35]];

// 按牌位序号排好的坐标表(第 k 项 = 第 k + 1 位)
const GRID = {
	horseshoe: rowOf(7, (k)=>[0.9, 0.42, 0.12, 0, 0.12, 0.42, 0.9][k]),
	horseshoe5: rowOf(5, (k)=>[0.8, 0.28, 0, 0.28, 0.8][k]),
	seven_v: rowOf(7, (k)=>[0, 0.34, 0.68, 1.02, 0.68, 0.34, 0][k]),
	forces3: [[0, 0.32], [1, 0], [2, 0.32]],
	protagonist3: [[0, 0.3], [1, 0], [2, 0.3]],
	family3: [[0, 0], [0.9, 1], [1.8, 0]],
	firstmeet3: [[0, 0], [1.8, 0], [0.9, 1]],
	relation: [CROSS.l, CROSS.r, CROSS.t, CROSS.c, CROSS.b],
	croix: [CROSS.c, CROSS.l, CROSS.t, CROSS.b, CROSS.r],
	spiritual5: [CROSS.c, CROSS.t, CROSS.b, CROSS.l, CROSS.r],
	liberation5: [CROSS.b, CROSS.l, CROSS.c, CROSS.r, CROSS.t],
	statement5: [CROSS.l, CROSS.r, CROSS.t, CROSS.b, CROSS.c],
	shadow5: [CROSS.t, CROSS.l, CROSS.c, CROSS.r, CROSS.b],
	relation7: [[0, 1], [3, 1], [1.5, 1], [0.4, 2], [1.5, 2], [2.6, 2], [1.5, 0]],
	relation6_e: [[1.1, 2], [1.1, 0], [0, 1], [1.1, 1], [2.2, 1], [2.35, 0]],
	love4: [[0, 0.5], [2.2, 0.5], [1.1, 0], [1.1, 1]],
	decision6: [[0, 0], [0, 1], [2.4, 0], [2.4, 1], [1.2, 0], [1.2, 1]],
	career7: [[1.2, 1], [0, 0.5], [2.4, 0.5], [0, 1.5], [2.4, 1.5], [1.2, 0], [1.2, 2]],
	money5: [[1.2, 0], [0, 0], [2.4, 0], [0.6, 1], [1.8, 1]],
	world5: [[1.2, 0.5], [2.4, 0], [0, 0], [2.4, 1], [0, 1]],
	doubt4: [[0.7, 2], [0, 1], [1.4, 1], [0.7, 0]],
	hero5: [[0, 1], [3, 1], [1, 1], [2, 1], [1.5, 0]],
	core4: [[1.1, 0], [0, 1], [1.1, 1.1], [2.2, 1]],
	plans6: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]],
	anjila8: [[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [1, 1], [2, 1], [3, 1]],
	choice5_e: [[1.3, 0], [0.5, 1], [2.1, 1], [0, 2], [2.6, 2]],
	choice7_tdm: [[3, 0], [2, 0.32], [4, 0.32], [1, 0.64], [0, 0.96], [5, 0.64], [6, 0.96]],
	moon8: [[1.2, 0], [2.4, 0], [2.4, 1], [2.4, 2], [1.2, 2], [0, 2], [0, 1], [0, 0]],
	seven_planets7: RING_SEVEN,
	pyramid10: [[0, 3], [1, 3], [2, 3], [3, 3], [0.5, 2], [1.5, 2], [2.5, 2], [1, 1], [2, 1], [1.5, 0]],
	realization10: [[1.75, 2.25], [3.25, 2.25], [2.5, 1.18], [4.4, 1.75], [5, 0.68], [0.6, 1.75], [0, 0.68], [1.25, 0.34], [3.75, 0.34], [2.5, 0]],
	zodiac: RING_HOUSE,
	zodiac13: RING_HOUSE.concat([[2, 1]]),
	year_wheel13: RING_CLOCK.concat([[2, 1]]),
	annual: [[2, 1]].concat(RING_CLOCK),
	lenormand_box9: Array.from({ length: 9 }, (_, k)=>[(k % 3) * 1.1, Math.floor(k / 3)]),
};

// 牌阵里的连线(牌位序号成对)。生命树的二十二条路径随字母变体走,由画面按 pathJoin 给
const LINKS = {
	// 十字的竖臂不画:线会从牌名和牌位名中间穿过去
	celtic: [[1, 5], [1, 6]],
	celtic6: [[1, 5], [1, 6]],
	celtic11: [[1, 5], [1, 6]],
	relation: [[1, 3], [2, 3]],
	relation7: [[1, 3], [2, 3]],
	pyramid10: [[1, 5], [2, 5], [2, 6], [3, 6], [3, 7], [4, 7], [5, 8], [6, 8], [6, 9], [7, 9], [8, 10], [9, 10]],
};

// 同一横排里最近两张隔几格:字写在牌旁时每格已经留够了字的地方,按它把横向收紧到正好一格
function tightestGap(cells){
	let min = Infinity;
	cells.forEach((a, i)=>cells.slice(i + 1).forEach((b)=>{
		const dc = Math.abs(a[0] - b[0]);
		if(Math.abs(a[1] - b[1]) < 0.98 && dc > 0){ min = Math.min(min, dc); }
	}));
	return min === Infinity ? 1 : min;
}
const grid = (cells)=>{
	const gap = tightestGap(cells);
	return (m)=>({ items: cells.map(([c, r], k)=>({ i: k + 1, x: c * m.col / (m.beside ? gap : 1), y: r * m.row })) });
};

// 凯尔特十字:左边十字(第二张横压第一张),右边一列四张从下往上,字写在牌的右侧
function celticPlace(m, tower, extra){
	const wing = Math.max(m.col, (m.cw + m.ch) / 2 + 12);
	const low = 2 * m.row + m.pair;   // 正中两张的牌名叠两行,下面那张往下让
	const items = [
		{ i: 1, x: wing, y: m.row, cap: 'pair' },
		{ i: 2, x: wing, y: m.row, rot: true, cap: 'none' },
		{ i: 3, x: wing, y: 0 },
		{ i: 4, x: wing, y: low },
		{ i: 5, x: 0, y: m.row },
		{ i: 6, x: 2 * wing, y: m.row },
	];
	if(extra){ items.push({ i: 11, x: 2 * wing, y: low }); }
	if(tower){
		const step = m.ch + m.tight;
		const mid = (low + m.bot - m.top) / 2;   // 一列的中点与十字的中点齐平
		const x = 2 * wing + m.cw + Math.max(28, m.cw * 0.42);
		[7, 8, 9, 10].forEach((i, k)=>{ items.push({ i, x, y: mid + (1.5 - k) * step, cap: 'side' }); });
	}
	return { items };
}

// 生命树:左中右三柱,王国在最下;字都写在牌旁,竖向才放得下
function treePlace(m){
	const step = m.ch + m.tight;
	const gap = m.cw + m.side + m.capGap * 2;
	const at = { 1: [1, 0], 2: [2, 0.5], 3: [0, 0.5], 4: [2, 1.48], 5: [0, 1.48], 6: [1, 1.96], 7: [2, 2.46], 8: [0, 2.46], 9: [1, 2.96], 10: [1, 3.96] };
	return { items: Object.keys(at).map((k)=>({ i: Number(k), x: at[k][0] * gap, y: at[k][1] * step, cap: at[k][0] === 0 ? 'left' : 'side' })) };
}

// 脉轮:自下而上,左右交错成一条脊
function spinePlace(m){
	const step = (m.ch + m.tight) / 2;
	return { items: Array.from({ length: 7 }, (_, k)=>({ i: k + 1, x: (k % 2) * (m.cw + m.capGap * 2.4), y: (6 - k) * step, cap: k % 2 ? 'side' : 'left' })) };
}

// 倒吊:树、绳、背手、光首一条直线,两腿分在左右
function hangedPlace(m){
	const step = m.ch + m.tight;
	const gap = m.cw + m.side + m.capGap * 2;
	return { items: [
		{ i: 1, x: gap, y: 0, cap: 'side' }, { i: 2, x: gap, y: step, cap: 'side' },
		{ i: 3, x: gap * 2, y: 1.5 * step, cap: 'side' }, { i: 4, x: 0, y: 1.5 * step, cap: 'left' },
		{ i: 5, x: gap, y: 2 * step, cap: 'side' }, { i: 6, x: gap, y: 3 * step, cap: 'side' },
	] };
}

// 解题九步:四个阶段各一列
function stepsPlace(m, spread){
	const heads = spread.matrix.rowLabels;
	const at = [[0, 0.5], [0, 1.5], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2], [3, 1]];
	const top = -(m.ch / 2 + m.top + m.head);
	return {
		items: at.map(([c, r], k)=>({ i: k + 1, x: c * m.col * 1.12, y: r * m.row })),
		labels: heads.map((text, k)=>({ text, x: k * m.col * 1.12, y: top, w: m.col, kind: 'head' })),
	};
}

// 四中心之界·放大:照「世界」那张牌的样子,本质居中,四域在四角,每域三张成句
function worldPlace(m, spread){
	const step = m.cw + Math.max(5, m.cw * 0.06);
	const block = 3 * step + Math.max(10, m.cw * 0.22);
	const at = [[1, 1], [2, 0], [0, 0], [2, 2], [0, 2]];   // 本质 · 智力 · 情感 · 性创造 · 物质
	const items = [];
	const labels = [];
	at.forEach(([c, r], b)=>{
		const cx = c * block;
		const cy = r * (m.row + m.head);
		for(let k = 0; k < 3; k++){ items.push({ i: b * 3 + k + 1, x: cx + (k - 1) * step, y: cy }); }
		labels.push({ text: spread.matrix.rowLabels[b], x: cx, y: cy - (m.ch / 2 + m.top + m.head), w: block, kind: 'head' });
	});
	return { items, labels };
}

// 首尾两张立在左右,中间四行五列
function framedPlace(m, spread){
	const { rowLabels, colLabels } = spread.matrix;
	const rowHead = m.rowHead;
	const x0 = m.col * 1.1;
	const items = [{ i: 1, x: 0, y: 1.5 * m.row }, { i: 2, x: x0 + rowHead + 5 * m.col + m.col * 0.1, y: 1.5 * m.row }];
	const labels = [];
	const headY = -(m.ch / 2 + m.top + m.head);
	for(let r = 0; r < 4; r++){
		labels.push({ text: rowLabels[r + 1], x: x0 + rowHead / 2 - m.cw / 2, y: r * m.row - 9, w: rowHead - 4, kind: 'row' });
		for(let c = 0; c < 5; c++){ items.push({ i: 3 + r * 5 + c, x: x0 + rowHead + c * m.col, y: r * m.row, noLabel: true }); }
	}
	(colLabels || []).forEach((text, c)=>{ labels.push({ text, x: x0 + rowHead + c * m.col, y: headY, w: m.col - 4, kind: 'head' }); });
	return { items, labels };
}

// 行列都有标题的大阵(潜流全景、月历)
function tablePlace(m, spread){
	const { cols, rowLabels, colLabels } = spread.matrix;
	const week = spread.key === 'calendar31';
	const rowHead = week ? 0 : m.rowHead;
	const items = [];
	const labels = [];
	spread.positions.forEach((p)=>{ items.push({ i: p.i, x: rowHead + p.col * m.col, y: p.row * m.row, noLabel: !week }); });
	if(!week){ rowLabels.forEach((text, r)=>labels.push({ text, x: rowHead / 2 - m.cw / 2, y: r * m.row - 9, w: rowHead - 4, kind: 'row' })); }
	(colLabels || []).slice(0, cols).forEach((text, c)=>labels.push({ text, x: rowHead + c * m.col, y: -(m.ch / 2 + m.top + m.head), w: m.col - 4, kind: 'head' }));
	return { items, labels };
}

// 因果七杯:七张一圈,正中留给不入抽的图钥
const causalGrid = grid(RING_SEVEN.concat([[2, 1.17]]));
function causalPlace(m){
	const placed = causalGrid(m);
	const { x, y } = placed.items.pop();
	return { items: placed.items, fixed: { x, y } };
}

const PLACE = {
	causal7: causalPlace,
	celtic: (m)=>celticPlace(m, true, false),
	celtic6: (m)=>celticPlace(m, false, false),
	celtic11: (m)=>celticPlace(m, true, true),
	tree_of_life: treePlace,
	chakra7: spinePlace,
	hanged6: hangedPlace,
	problem_solving9: stepsPlace,
	world15: worldPlace,
	hero22: framedPlace,
	choice22: framedPlace,
	latent26: tablePlace,
	calendar31: tablePlace,
	grand_tableau: (m, spread)=>({ items: spread.positions.map((p, k)=>({ i: p.i, x: (k < 32 ? k % 8 : k - 32 + 2) * m.col, y: Math.floor(k / 8) * m.row })) }),
};

// 没有专门写过摆法的:一排放得下就一排,否则按张数排成近方的格
function autoPlace(m, spread){
	const n = spread.positions.length;
	const cols = n <= 7 ? n : Math.ceil(Math.sqrt(n * 1.7));
	return { items: spread.positions.map((p, k)=>({ i: p.i, x: (k % cols) * m.col, y: Math.floor(k / cols) * m.row })) };
}

export function placeSpread(spread, m){
	const f = PLACE[spread.key] || (GRID[spread.key] ? grid(GRID[spread.key]) : autoPlace);
	return f(m, spread);
}

export function linksOf(key){ return LINKS[key] || []; }

// 字总写在牌旁的几个
const SELF_SIDED = ['tree_of_life', 'chakra7', 'hanged6'];

// 字数折成像素(中日文一字一格,拉丁字母约半格):只用来估一行放不放得下
export function textPx(text, size){
	let w = 0;
	`${text || ''}`.split('').forEach((c)=>{ w += c.charCodeAt(0) > 0x2E7F ? 1 : 0.53; });
	return Math.ceil(w * size);
}
// 一段字在这么宽的地方要几行(按词折行会空出行尾,多估一成半)
const linesOf = (px, w)=>(px <= w ? 1 : Math.ceil(px * 1.15 / w));

// 各档牌宽下文字占多少地方。text = 这一局里最长的牌位名 / 牌名(连正逆)/ 关键词,像素;long = 英文 / 日文。
// beside = 字写在牌的右侧(竖向张数多、横向有余时牌能放大许多);否则牌位名在上、牌名与关键词在下
export function metricsFor(cw, ratio, spread, opts){
	const { long, beside, side, wide, en } = opts;
	const t = opts.text || { label: 78, name: 106, small: 48, words: 200 };
	const n = spread.positions.length;
	const ch = cw / ratio;
	const few = n <= 3;
	const crowd = n > 13;
	const week = spread.key === 'calendar31';
	const base = { cw, ch, long: !!long, crowd, side, capGap: 12, tight: 12, head: long ? 42 : 26, rowHead: long ? 112 : 96, names: true, sideH: 20 * linesOf(t.label, side) + 22 * linesOf(t.name, side) + (t.en ? 17 * linesOf(t.en, side) : 0) + 6 };
	if(beside){
		const words = !crowd && ch >= 150;
		return { ...base, beside: true, en: !!t.en, words, col: cw + 12 + side + 14, row: ch + 14, top: 0, bot: 0, pair: 0, capW: side };
	}
	const col = Math.max(cw + (few ? Math.max(28, cw * 0.26) : Math.max(8, cw * 0.17)), wide || 0);
	const capW = few ? Math.min(cw * 1.5, col - 8) : col - 6;
	const words = !crowd && cw >= (long ? 150 : 118);
	const nameLines = linesOf(crowd ? t.small : t.name, capW);
	const names = !crowd || nameLines <= 2;   // 大阵里牌名要三行以上就不写,看悬停与右栏
	const top = crowd ? (week ? 18 : 0) : 22 + 18 * (linesOf(t.label, capW) - 1);
	const enLines = t.en ? linesOf(t.en, capW) : 0;
	const showEn = !!enLines && names && (!crowd || (!!en && enLines <= 2));   // 大阵里英文名要三行以上就不写
	const enH = showEn ? (crowd ? 14 : 17) * enLines : 0;
	const nameH = (crowd ? (names ? 3 + 15 * nameLines : 0) : 2 + 21 * nameLines + 4) + enH;
	const kw = words ? 2 + 18 * Math.min(3, linesOf(t.words, capW)) + (t.mark ? 18 : 0) : 0;
	return {
		...base, beside: false, words, names, en: showEn, col, top, capW,
		bot: nameH + kw + 4, pair: 21 * nameLines + enH, row: ch + top + nameH + kw + 4 + (few ? 0 : (crowd ? 6 : 9)),
	};
}

// 一套坐标占的边界(连文字)
function boundsOf(placed, m){
	let x0 = Infinity; let x1 = -Infinity; let y0 = Infinity; let y1 = -Infinity;
	const grow = (a, b, c, d)=>{ x0 = Math.min(x0, a); x1 = Math.max(x1, b); y0 = Math.min(y0, c); y1 = Math.max(y1, d); };
	placed.items.forEach((it)=>{
		const w = it.rot ? m.ch : m.cw;
		const h = it.rot ? m.cw : m.ch;
		grow(it.x - w / 2, it.x + w / 2, it.y - h / 2, it.y + h / 2);
		if(it.cap === 'side'){ grow(it.x, it.x + m.cw / 2 + m.capGap + m.side, it.y, it.y); }
		else if(it.cap === 'left'){ grow(it.x - m.cw / 2 - m.capGap - m.side, it.x, it.y, it.y); }
		else if(it.cap !== 'none'){ grow(it.x - m.capW / 2, it.x + m.capW / 2, it.y - m.ch / 2 - (it.noLabel ? 0 : m.top), it.y + m.ch / 2 + m.bot); }
	});
	(placed.labels || []).forEach((t)=>grow(t.x - t.w / 2, t.x + t.w / 2, t.y, t.y + 18));
	return { x0, y0, w: x1 - x0, h: y1 - y0 };
}

const MAX_W = (n)=>(n === 1 ? 244 : (n <= 3 ? 232 : 204));
const MIN_W = (n)=>(n <= 13 ? 66 : 50);
// 字只能写在牌上下的:十字的中心压着两张、一圈十二格横向没有余地
const BELOW_ONLY = ['celtic', 'celtic6', 'celtic11', 'zodiac', 'zodiac13', 'year_wheel13', 'annual', 'world15', 'calendar31', 'grand_tableau', 'problem_solving9'];

function fitOne(spread, boxW, boxH, ratio, opts){
	const n = spread.positions.length;
	let out = null;
	for(let cw = MAX_W(n); cw >= MIN_W(n); cw -= 2){
		const m = metricsFor(cw, ratio, spread, opts);
		const placed = placeSpread(spread, m);
		if(m.beside){ placed.items.forEach((it)=>{ if(!it.cap){ it.cap = 'side'; } }); }
		const b = boundsOf(placed, m);
		out = { m, placed, b, fits: b.w <= boxW && b.h <= boxH };
		if(out.fits){ break; }
	}
	return out;
}

// 在 boxW × boxH 里放得下的最大牌宽;怎么都放不下就按下限排,由外层滚动
export function solveLayout(spread, boxW, boxH, ratio, long, text){
	const crowd = spread.positions.length > 13;
	const sides = long ? (crowd ? [104, 92] : [168, 140, 118]) : (crowd ? [84, 72] : [150, 124, 104]);
	const tries = [];
	const add = (opts)=>tries.push(fitOne(spread, boxW, boxH, ratio, { long, text, ...opts }));
	if(SELF_SIDED.indexOf(spread.key) >= 0){ sides.forEach((side)=>add({ beside: false, side })); }
	else{
		// 每张牌占的宽度:照牌宽来,或者放宽些好让长名字少折一行、把高度让给牌
		(crowd ? [0] : [0, 112, 136, 160, 190]).forEach((wide)=>add({ beside: false, side: sides[0], wide, en: true }));
		if(crowd){ add({ beside: false, side: sides[0], wide: 0, en: false }); }
		if(BELOW_ONLY.indexOf(spread.key) < 0){ sides.forEach((side)=>add({ beside: true, side })); }
	}
	// 字在下面读起来最顺:字写到旁边能让牌大出一成多才换过去;放不下的排最后
	const score = (t)=>(t.fits ? 1000 : -Math.max(0, t.b.h - boxH) - Math.max(0, t.b.w - boxW)) + t.m.cw * (t.m.beside ? 0.88 : 1) + t.m.side * 0.02 + (t.m.crowd && t.m.en ? 10 : 0);
	const { m, placed, b } = tries.reduce((a, t)=>(score(t) > score(a) ? t : a));
	return {
		cw: m.cw, ch: m.ch, m, width: Math.ceil(b.w), height: Math.ceil(b.h),
		items: placed.items.map((it)=>({ ...it, x: it.x - b.x0, y: it.y - b.y0 })),
		labels: (placed.labels || []).map((t)=>({ ...t, x: t.x - b.x0, y: t.y - b.y0 })),
		fixed: placed.fixed ? { x: placed.fixed.x - b.x0, y: placed.fixed.y - b.y0 } : null,
	};
}

// 选牌阵时用的小示意图:每张牌一个小方块
export function diagramOf(key){
	const spread = SPREADS[key];
	if(!spread){ return null; }
	const n = spread.ook ? 1 : spread.positions.length;
	const m = { cw: 10, ch: 16, col: 12.6, row: 19, top: 0, bot: 0, side: 4, capGap: 1.5, tight: 2, head: 0, rowHead: 3, pair: 0, capW: 10, long: false, names: true };
	const placed = placeSpread(spread, m);
	const b = boundsOf({ items: placed.items.map((it)=>({ ...it, cap: 'none' })) }, m);
	return { w: b.w, h: b.h, n, cards: placed.items.map((it)=>({ x: it.x - b.x0, y: it.y - b.y0, rot: !!it.rot })) };
}
