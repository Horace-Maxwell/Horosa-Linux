// 辅盘与合盘共用:嵌在别的段里的整张星盘、宫位判定、整宫派生盘的虚点落宫、本命星盘版块的转用。
import { list, join, num, raw, zod, table, section, subhead, trimTable, isBlankCell, onPaper, inText } from '../cells';
import { readSnapshot } from '../snapshotDoc';
import { readNatal, bodyOf, posOf, fullName, MAIN, SEVEN, SIGNS, SIGN_LORD, signIndex, houseNo, canonSign, orbText, aspectName } from '../natalFacts';
import { buildNatalDoc } from './natal';
import { oneSystem } from './natalMarks';
import { REPORT_PARTS } from './parts';

// 整张星盘的各段(嵌在合盘里时写成「· 段名」)
export const CHART_SEGS = ['起盘信息', '宫位宫头', '星与虚点', '信息', '相位', '行星', '希腊点', '12分度', '主宰星链', '分宫制宫神星表', '古典', '古典·派生宫转宫', '古典·气候带', '古典·显赫计分', '古典·世界范式盘', '埃及历', '寿命格局', '可能性', '古典格局', '盘面细节'];
export const HAN_HOUSE = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
const ANGLES = ['上升', '中天', '下降', '天底', '天顶'];

// 「[比较盘-星盘A]」里的整张星盘 → 一份单独的快照文字
export function innerText(snap, title){
	return snap.rawLines(title).map((l)=>{ const m = l.trim().match(/^· (\S+)$/); return m && CHART_SEGS.includes(m[1]) ? `[${m[1]}]` : l; }).join('\n');
}
// 整份快照里属于星盘的几段 → 文字(派生盘:去掉本技法自己的段)
export function chartText(snap){
	return snap.titles.filter((t)=>CHART_SEGS.includes(t)).map((t)=>`[${t}]\n${snap.rawLines(t).join('\n')}`).join('\n');
}

// 黄经 → 第几宫。宫头前几度算入下一宫的规则随宫制与设置而不同,拿盘上已知的落宫反推;两种规则都说得通而结果不同时不写
export function houseLookup(f){
	const cusps = f.cusps.filter((c)=>c.pos && c.pos.lon !== null);
	if(cusps.length !== 12){ return ()=>0; }
	const at = (lon, off)=>{
		for(let i = 0; i < 12; i += 1){
			const size = ((cusps[(i + 1) % 12].pos.lon - cusps[i].pos.lon) % 360 + 360) % 360;
			if((((lon - cusps[i].pos.lon + off) % 360) + 360) % 360 < size){ return cusps[i].no; }
		}
		return 0;
	};
	// 组合盘没有坐标表:行星、交点照样能当参照(希腊点不行,它们的落宫正是要重判的)
	const known = f.order.filter((n)=>f.bodies[n].coord || MAIN.slice(0, 12).includes(n)).map((n)=>f.bodies[n]).filter((b)=>b.house && b.pos && b.pos.lon !== null);
	// 宫头只写到分,贴着宫头的一两点允许对不上
	// 整宫制没有「宫头前几度」这回事
	const ok = (cusps.every((c)=>c.pos.deg === 0 && c.pos.min === 0) ? [0] : [0, 5]).filter((off)=>known.length > 6 && known.filter((b)=>at(lonOf(b), off) !== b.house).length <= 1);
	return (lon)=>{ const got = ok.map((off)=>at(lon, off)); return got.length && got.every((x)=>x === got[0]) ? got[0] : 0; };
}
// 坐标表里的黄经有三位小数,比「26˚金牛53分」细
export const lonOf = (b)=>{ const x = b.coord ? parseFloat(b.coord[0]) : NaN; return Number.isFinite(x) ? x : (b.pos ? b.pos.lon : null); };
export const lonCell = (lon)=>{ const x = ((lon % 360) + 360) % 360; const s = Math.floor(x / 30); const d = Math.floor(x - s * 30 + 1e-6); return zod(SIGNS[s], d, Math.min(59, Math.floor((x - s * 30 - d) * 60 + 1e-6))); };

// 派生盘、组合盘、影响盘里希腊点的落宫还是原来那张盘的:按本盘宫头重判,判不出就不写
export function refitLots(text){
	const snap = readSnapshot(text);
	const f = readNatal(snap);
	const at = houseLookup(f);
	const lots = new Set((snap.table('希腊点') || { rows: [] }).rows.map((r)=>bodyOf(r[0]).name));
	return text.split('\n').map((l)=>{
		const m = l.match(/^\|\s*(\S+) \((\d+)th; [^)]*\)\s*\|\s*([^|]+?)\s*\|(.*)$/);
		if(!m || !lots.has(fullName(m[1])) || !posOf(m[3])){ return l; }
		const h = at(posOf(m[3]).lon);
		return `| ${m[1]}${h ? ` (${h}th; -)` : ''} | ${m[3]} |${m[4].replace(/第[一二三四五六七八九十]+宫/, h ? `第${HAN_HOUSE[h]}宫` : '—')}`;
	}).join('\n');
}
// 组合盘、影响盘里各星的快慢、逆行、入相离相取自另一张盘的星:不当作本盘的事实
export function dropMotion(text){
	let sub = '';
	return text.split('\n').map((l)=>{
		const h = l.trim().match(/^(?:◆ |\[)(.+?)\]?$/);
		if(h && !/^\|/.test(l.trim())){ sub = h[1]; return l; }
		if(/^(标准|立即)相位$/.test(sub) && /^\|/.test(l)){ return l.replace(/\| *(入相|离相|正合) *\|/, '| — |'); }
		if(sub === '位置与速度' && /^\|/.test(l) && !/平均速度|---/.test(l)){ const c = l.split('|'); c[5] = ' — '; c[6] = ' — '; return c.join('|'); }
		if(sub === '星与虚点'){ return l.replace(/；?逆行/, '—'); }
		if(sub === '寿命格局' && /^.：.*[东西顺逆]/.test(l)){ return l.replace(/·?(逆行|顺行|留)/g, ''); }
		if(sub === '古典' && /^.：/.test(l)){ return l.replace(/；[升降]·[^；]+/, ''); }
		return l;
	}).join('\n');
}

export function readChart(text){
	const snap = readSnapshot(text);
	const f = readNatal(snap);
	return f.order.length && f.cusps.length ? { snap, f, B: f.bodies, at: houseLookup(f), asc: angleOf(snap, f, '上升', 1), mc: angleOf(snap, f, '中天', 10) } : null;
}
// 上升、中天。整宫、等宫一类的宫头不是上升或中天的度数:拿埃及历里记的旬对一下,对不上(或宫头恒在零度)就只写星座
function angleOf(snap, f, name, no){
	// 快照写了「四轴」一行的,那就是准确度数
	const axis = (snap.lines('起盘信息') || []).some((l)=>/^四轴：/.test(l)) ? (no === 1 ? f.asc : f.mc) : null;
	if(axis){ return { cell: axis.cell, lon: axis.lon, sign: axis.sign }; }
	const cusp = f.cusps.find((c)=>c.no === no);
	const pos = cusp && cusp.pos;
	const whole = f.cusps.length === 12 && f.cusps.every((c)=>c.pos && c.pos.deg === 0 && c.pos.min === 0);
	const m = snap.lines('埃及历').map((l)=>l.match(/^(上升|中天|天顶)：第(\d+)旬/)).filter(Boolean).find((x)=>(x[1] === '天顶' ? '中天' : x[1]) === name);
	const decan = m ? Number(m[2]) - 1 : -1;
	if(pos && !whole && (decan < 0 || Math.floor(pos.lon / 10) === decan)){ return { cell: pos.cell, lon: pos.lon, sign: pos.sign }; }
	const sign = decan >= 0 ? SIGNS[Math.floor(decan / 3)] : (pos && no === 1 ? pos.sign : '');
	return sign ? { cell: sign, lon: null, sign, decan } : null;
}

// 带分组表头的表:整列空的去掉,分组的列数随之减
function trimGrouped(b){
	const drop = b.headers.map((_, i)=>i).filter((i)=>!b.rows.some((r)=>!isBlankCell(r[i])));
	if(!drop.length){ return b; }
	const keep = (arr)=>(arr ? arr.filter((_, i)=>!drop.includes(i)) : arr);
	let at = 0;
	const groups = b.groups.map((g)=>{ const n = Array.from({ length: g.n }, (_, i)=>at + i).filter((i)=>!drop.includes(i)).length; at += g.n; return { ...g, n }; }).filter((g)=>g.n);
	return { ...b, headers: keep(b.headers), rows: b.rows.map(keep), aligns: keep(b.aligns), groups };
}

const nameOf = (c)=>(c && c.v !== undefined ? `${c.v}` : `${c}`);

// 相位一节拆开:方阵是要紧的;传光同纬、虚点的相位是细目,单立两节,排版时不抢到位置表前面
const MINOR = { '传光、同纬与映点': 'xiangweixi', 虚点与小行星: 'xiangweixu' };
export const ASPECT_IDS = ['xiangweixi', 'xiangweixu'];
function splitAspects(sections){
	const out = [];
	let later = [];
	sections.forEach((s)=>{
		if(s.id !== 'xiangwei'){ out.push(s); if(s.id === 'gudiange'){ out.push(...later); later = []; } return; }
		const parts = [{ ...s, blocks: [] }];
		s.blocks.forEach((b)=>{
			if(b.type === 'subhead' && MINOR[b.text]){ parts.push({ ...s, id: MINOR[b.text], part: 'detail', title: b.text, blocks: [] }); return; }
			parts[parts.length - 1].blocks.push(b.type === 'kvs' && parts.length > 1 ? { ...b, span: READ } : b);
		});
		if(parts[0].blocks.length){ out.push(parts[0]); }
		later = parts.slice(1).filter((x)=>x.blocks.length);
	});
	return out.concat(later);
}
// 成句的说明排在三分之一栏里一行只有几个字,至少给五栏
export const READ = '5,6,7,8,12';
// 「古典」几段里的星座另有一套写法(处女、水瓶),与同一份里的位置表写成一样。范式盘是整句照译的,不动
const oneSign = (x)=>(typeof x === 'string' ? x.replace(/(白羊|处女|水瓶|人马)(?![座点])/g, (m)=>canonSign(m))
	: Array.isArray(x) ? x.map(oneSign) : x && typeof x === 'object' ? Object.keys(x).reduce((o, k)=>({ ...o, [k]: oneSign(x[k]) }), {}) : x);

// 本命星盘那套版块里的一部分。from:嵌在哪一段里(空 = 照本命盘记的来处)。keep:要的节号;full:只进完整档的节号;rename:{节号:题名};tag:题名前面加的一方;split:相位拆成三节(见上)
export function natalSections(text, { level, now, extra, from, keep, full = [], rename = {}, tag = '', idp = '', split = false }){
	const snap = readSnapshot(text);
	const doc = buildNatalDoc(snap, { now, level, extra: { ...(extra || {}), birth: undefined } });
	if(!doc){ return {}; }
	const out = {};
	// 三王星、交点与福点的界主只在纸面的总表里,文字里没有星位表的几门并进「各度主星」
	const first = (id)=>{ const s = doc.sections.find((x)=>x.id === id); return s ? s.blocks[0] : null; };
	const outer = keep && !keep.includes('xingyao') ? first('waiwai') : null;
	const term = outer ? outer.headers.indexOf('界主') : -1;
	const known = [first('duzhu'), first('xudian')].filter(Boolean).reduce((l, t)=>l.concat(t.rows.map((r)=>nameOf(r[0]))), []);
	const more = term > 0 ? outer.rows.filter((r)=>!isBlankCell(r[term]) && !known.includes(nameOf(r[0]))).map((r)=>[r[0], '', r[term], '', '', '', '']) : [];
	(split ? splitAspects(doc.sections) : doc.sections).filter((s)=>!keep || keep.includes(s.id)).forEach((s)=>{
		// 小标题拼版时会离开本节,带上是哪一方的
		const blocks = (split && s.id !== 'fanshi' ? oneSign(s.blocks) : s.blocks).map((b)=>{
			if(b.type === 'table' && b.groups){ return trimGrouped(oneSystem(b)); }
			if(split && (s.part === 'glossary' || s.id === 'xingxingshi') && b.type === 'kvs'){ return { ...b, span: READ }; }
			if(s.id === 'duzhu' && b.type === 'table'){ return trimTable({ ...b, rows: b.rows.concat(more) }); }
			if(b.type === 'table' && b.variant !== 'dossier'){ return trimTable(b); }
			return tag && b.type === 'subhead' ? { ...b, name: b.text, text: join([tag, b.text], ' · ') } : b;
		});
		const title = rename[s.id] || s.title;
		const sec = section(`${idp}${s.id}`, s.part, tag ? join([tag, `题·${title}`], ' · ') : title, blocks, { from: from || REPORT_PARTS.astrochart.sections[ASPECT_IDS.includes(s.id) ? 'xiangwei' : s.id] || ['行星'], ...(s.on ? { on: s.on } : {}), ...(full.includes(s.id) || s.level === 'full' ? { level: 'full' } : {}) });
		if(sec){ out[s.id] = { ...sec, bare: title }; }
	});
	return out;
}

// 两张盘里同一节、同一张表(首列是星名或点名):并成一张,左甲右乙,名字只写一遍。并不成的回 null
export function mergeSections(a, b, tags, from){
	const one = (s)=>(s && s.blocks.length === 1 && s.blocks[0].type === 'table' && !s.blocks[0].groups && !s.blocks[0].variant ? s.blocks[0] : null);
	const ta = one(a);
	const tb = one(b);
	const key = (r)=>`${r[0] && r[0].v !== undefined ? JSON.stringify(r[0].v) : r[0]}`;
	const uniq = (t)=>new Set(t.rows.map(key)).size === t.rows.length;
	if(!ta || !tb || !uniq(ta) || !uniq(tb)){ return null; }
	const heads = ta.headers.concat(tb.headers.filter((h)=>!ta.headers.includes(h)));
	const n = heads.length - 1;
	// 位置一类的宽列多了,并起来每格都要折行,不如各排各的
	const wideCols = heads.filter((h, i)=>i && ta.rows.some((r)=>{ const c = r[ta.headers.indexOf(h)]; return c && c.k === 'zod'; })).length;
	if(n > 4 || wideCols > 1 || ta.headers[0] !== tb.headers[0]){ return null; }
	const at = (t, r, h)=>{ const i = t.headers.indexOf(h); return r && i >= 0 ? r[i] : ''; };
	const ra = new Map(ta.rows.map((r)=>[key(r), r]));
	const rb = new Map(tb.rows.map((r)=>[key(r), r]));
	const keys = ta.rows.concat(tb.rows.filter((r)=>!ra.has(key(r))));
	const rows = keys.map((r)=>[r[0]].concat(heads.slice(1).map((h)=>at(ta, ra.get(key(r)), h)), heads.slice(1).map((h)=>at(tb, rb.get(key(r)), h))));
	const al = heads.slice(1).map((h)=>{ const i = ta.headers.indexOf(h); return (ta.aligns || [])[i] || 'left'; });
	const paper = trimGrouped({ ...table([heads[0]].concat(heads.slice(1), heads.slice(1)), rows, { aligns: ['left'].concat(al, al), groups: [{ n: 1, t: '' }, { n, t: tags[0] }, { n, t: tags[1] }], ...(n > 2 ? { span: '12' } : {}) }) });
	return section(a.id.replace(/^a_/, ''), a.part, a.bare, [onPaper(paper), inText(subhead(tags[0])), inText(ta), inText(subhead(tags[1])), inText(tb)], { from, ...(a.level ? { level: a.level } : {}) });
}

// 两张盘的同一节键值:值相同的只写一遍,不同的各写各的
export function mergeKvs(a, b, tags, from){
	const ka = a.blocks[0];
	const kb = b.blocks[0];
	if(a.blocks.length !== 1 || b.blocks.length !== 1 || ka.type !== 'kvs' || kb.type !== 'kvs'){ return null; }
	const same = (x, y)=>JSON.stringify(x.v) === JSON.stringify(y.v);
	const items = [].concat(...ka.items.map((x)=>{ const y = kb.items.find((z)=>z.k === x.k); return y && same(x, y) ? [x] : [{ ...x, v: join([tags[0], x.v], ' ') }].concat(y ? [{ ...y, v: join([tags[1], y.v], ' ') }] : []); }), kb.items.filter((y)=>!ka.items.some((x)=>x.k === y.k)).map((y)=>({ ...y, v: join([tags[1], y.v], ' ') })));
	return section(a.id.replace(/^a_/, ''), a.part, a.bare, [{ ...ka, items }], { from, ...(a.level ? { level: a.level } : {}) });
}
// 一颗星碰到的几处并成一行:「太阳　冲 水星 / 海王星 0°12′；刑 …」。x:{ star, deg, to, orb }
export function contactTable(heads, l, more){
	const by = new Map();
	l.forEach((x)=>{ if(!by.has(x.star)){ by.set(x.star, []); } by.get(x.star).push(x); });
	return table(heads, [...by.entries()].map(([star, xs])=>[star, list(xs.map((x)=>join([`短·${aspectName(x.deg)}`, x.to, orb(x.orb)], ' ')), '；')]), more);
}

// 起盘信息里的口径
export function basisOf(snap){
	const L = snap.lines('起盘信息');
	const z = L.find((l)=>/黄道/.test(l) && !/：/.test(l)) || '';
	const [zodiac, house] = z.split(/[，,]/).map((x)=>x.trim());
	const zone = L.map((l)=>l.match(/^时区：(\S+)\s*[，,]\s*(日生盘|夜生盘)/)).filter(Boolean)[0] || [];
	const when = L.map((l)=>l.match(/^(-?\d+-\d+-\d+ \d+:\d+(?::\d+)?)/)).filter(Boolean)[0] || [];
	const geo = L.map((l)=>l.match(/^经度：(\S+?)[，,]\s*纬度：(\S+)/)).filter(Boolean)[0] || [];
	const lord = snap.kv('起盘信息', '命主星');
	return { zodiac: zodiac || '', house: house || '', zone: zone[1] || '', sect: zone[2] || '', when: when[1] || '', lon: geo[1] || '', lat: geo[2] || '', lord: fullName(lord.split(/\s/)[0]), solar: snap.kv('起盘信息', '真太阳时'), rulers: ['日主星', '时主星'].map((k)=>({ k, v: fullName(snap.kv('起盘信息', k)) })) };
}

// 两颗星所在星座之间的相位(不论度数);不成相位的回空
export const signAspect = (a, b)=>{
	if(!a || !b){ return ''; }
	const d = Math.abs(signIndex(a) - signIndex(b));
	return ['同座', '', '六合', '刑', '拱', '', '冲'][d > 6 ? 12 - d : d] || '';
};
export const signOfLon = (lon)=>SIGNS[Math.floor((((lon % 360) + 360) % 360) / 30)];
export const lordOf = (sign)=>SIGN_LORD[signIndex(sign)] || '';
// 两个黄经的最短距离
export const apart = (a, b)=>Math.abs(((a - b) % 360 + 540) % 360 - 180);
export const houseCell = (h)=>(h ? num(h) : '');
export const orb = (v)=>(v === null || v === undefined || v === '' ? '' : raw(orbText(v)));
export const dignityCell = (b)=>(b && b.dignity ? list(`${b.dignity}`.split(/[，,、]/).map((x)=>x.trim()).filter((x)=>x && x !== '—')) : '');
// 七政的本质尊贵与主宰宫
export const dignities = (c, from, more)=>section('zungui', 'chart', '本质尊贵与主宰宫', table(['星', '本质尊贵', '得分', '主宰宫（整宫）'], SEVEN.filter((n)=>c.B[n]).map((n)=>[n, dignityCell(c.B[n]), num(c.B[n].score), c.B[n].rules ? list(c.B[n].rules.map((x)=>num(x)), ', ') : '']), { aligns: ['left', 'left', 'right', 'left'] }), { from, ...(more || {}) });
export const isAngle = (n)=>ANGLES.includes(n);
export const mainOf = (B)=>MAIN.filter((n)=>B[n] && B[n].pos);
export { SEVEN, MAIN, SIGNS, canonSign, houseNo, isBlankCell, table };
