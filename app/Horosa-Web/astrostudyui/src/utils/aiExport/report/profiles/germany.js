// 量化盘(中点与九十度盘)· 导出文档。第一页:九十度盘、各因子的盘位、成立的行星图、盘上合位;其后中点树、映点、赤纬、六宫框,最后是全部中点。
import { join, list, num, raw, table, kvs, section, isBlankCell } from '../cells';
import { whenCell, placeCell } from '../castInfo';
import { fullName, canonSign, SIGNS, aspectName } from '../natalFacts';
import { restSections } from './kit';
import { readChart, natalSections, contactTable, lonOf, lonCell, houseCell, orb, dignities, READ } from './auxKit';
import { markItems } from './natalMarks';

const OWN = ['起盘信息', '宫位宫头', '行星', '中点', 'TNP星体', '中点相位', '行星图', '映点', '中点列表', '六宫框落宫', '赤纬接触', '中点坐标'];
const CORE = ['太阳', '月亮', '上升', '中天', '白羊点', '北交', '水星', '金星', '火星', '木星', '土星', '天王星', '海王星', '冥王星', '丘比特', '哈迪斯', '宙斯', '克洛诺斯', '阿波罗', '阿德墨托斯', '伏尔甘', '波塞冬'];
const NATAL = ['gongwei', 'dangan', 'zhuangtai', 'duzhu', 'fenyingdian', 'hengxing', 'waiwai', 'xudian', 'yingdian2', 'dongchuxiru', 'zuobiao'];   // 档案、虚点总表只上纸,文字里由状态、各度主星、映点几节给全
const deg = (v)=>parseFloat(`${v}`.replace('−', '-'));
const place = (n)=>{ const i = CORE.indexOf(n); return i < 0 ? 99 : i; };
const rowsOf = (snap, t)=>(snap.table(t) || { rows: [] }).rows;
const dial = (lon)=>((lon % 90) + 90) % 90;
const twoDigits = (x)=>raw(`${x.toFixed(2)}°`);
// 「4˚牡羊2分」→ 黄经
const lonText = (v)=>{ const m = `${v}`.match(/^(\d+)[˚°]\s*(\S\S)(\d+)分/); return m ? SIGNS.indexOf(canonSign(m[2])) * 30 + Number(m[1]) + Number(m[3]) / 60 : NaN; };

// 和差式一组有四种写法,是同一张行星图:并成「甲 + 乙 = 丙 + 丁」
function pictures(snap){
	const seen = new Set();
	const out = [];
	rowsOf(snap, '行星图').forEach((r)=>{
		const m = r[0].match(/^(\S+) \+ (\S+) [−-] (\S+)$/);
		if(!m){ return; }
		const key = [[m[1], m[2]].sort().join('+'), [m[3], r[1]].sort().join('+')].sort().join('=');
		if(!seen.has(key)){ seen.add(key); out.push({ a: [m[1], m[2]], b: [m[3], r[1]], orb: Math.abs(deg(r[2])) }); }
	});
	return out;
}
const pairText = (p)=>list(p.slice().sort((x, y)=>place(fullName(x)) - place(fullName(y))).map(fullName), ' + ');

function factors(snap, c, DIAL){
	const lon = {};
	if(c){ c.f.order.forEach((n)=>{ const v = lonOf(c.B[n]); if(v !== null){ lon[n] = v; } }); }
	rowsOf(snap, 'TNP星体').forEach((r)=>{ const v = lonText(r[1]); if(Number.isFinite(v)){ lon[r[0]] = v; } });
	if(c && c.asc && c.asc.lon !== null){ lon.上升 = c.asc.lon; }
	if(c && c.mc && c.mc.lon !== null){ lon.中天 = c.mc.lon; }
	lon.白羊点 = 0;
	return rowsOf(snap, DIAL).map((r)=>{ const n = fullName(r[0]); const at = deg(r[1]); return { n, at, lon: lon[n] !== undefined && Math.abs(((dial(lon[n]) - at + 135) % 90) - 45) < 0.1 ? lon[n] : null }; });
}

export function buildGermanyDoc(snap, { now, level = 'curated', extra = {} }){
	const DIAL = snap.titles.find((t)=>/^90[°˚]中点盘$/.test(t));
	if(!DIAL){ return null; }
	const text = ['起盘信息', '宫位宫头', '行星'].filter((t)=>snap.has(t)).map((t)=>`[${t}]\n${snap.rawLines(t).join('\n')}`).join('\n');
	const c = readChart(text);
	const kv = (k)=>snap.kv('起盘信息', k);
	const F = factors(snap, c, DIAL);
	const natal = (b)=>(c && c.B[b] ? c.B[b] : null);
	const dialRows = F.map((x)=>[x.n, twoDigits(x.at), x.lon === null ? '' : lonCell(x.lon), x.lon === null || !c || x.n === '上升' || x.n === '中天' ? '' : houseCell((natal(x.n) || {}).house || c.at(x.lon)), natal(x.n) ? (natal(x.n).retro ? '逆行' : '顺行') : '']);
	// 盘上相邻:相差一度以内的两两列出
	const near = [];
	F.forEach((a, i)=>F.slice(i + 1).forEach((b)=>{ const d = Math.abs(((a.at - b.at + 135) % 90) - 45); if(d <= 1 && !(/交$/.test(a.n) && /交$/.test(b.n))){ near.push([a, b, d]); } }));
	near.sort((p, q)=>p[2] - q[2]);
	const pics = pictures(snap);
	const mids = [];
	let last = '';
	rowsOf(snap, '中点相位').forEach((r)=>{ last = r[0] && r[0] !== '—' ? fullName(r[0]) : last; mids.push({ star: last, pair: `${r[1]}`.split('·').map(fullName), deg: parseInt(r[2], 10), orb: Number(r[3]) }); });
	// 「日月中点 合相 太阳/月亮」「北交 刑 北交/南交」恒成立,不是信息
	const OF = { 日月中点: ['太阳', '月亮'], 火土中点: ['火星', '土星'], 金木中点: ['金星', '木星'] };
	const always = (x)=>(OF[x.star] && OF[x.star].every((n)=>x.pair.includes(n))) || (/^[南北]交$/.test(x.star) && x.pair.includes('北交') && x.pair.includes('南交'));
	const tree = (level === 'full' ? mids.filter((x)=>!always(x)) : mids.filter((x)=>!always(x) && x.orb <= 0.5 && CORE.includes(x.star) && x.pair.every((n)=>CORE.includes(n)))).slice().sort((x, y)=>place(x.star) - place(y.star) || (x.star === y.star ? x.orb - y.orb : 0)).map((x)=>({ star: x.star, deg: x.deg, to: list(x.pair, '/'), orb: x.orb }));
	const anti = rowsOf(snap, '映点').map((r)=>{ const p = r[0].split('⟷').map((x)=>fullName(x.trim())); return { p, d: Math.abs(deg(r[1])) }; }).sort((x, y)=>x.d - y.d).map((x)=>[x.p[0], x.p[1], orb(x.d)]);
	const decl = rowsOf(snap, '赤纬接触').map((r)=>{ const p = r[1].split(/[∥⥮]/).map((x)=>fullName(x.trim())); const d = r[2].split('/').map((x)=>raw(x.trim().replace('˚', '°'))); return [r[0], p[0], d[0], p[1], d[1], orb(Math.abs(deg(r[3])))]; });
	const frames = snap.table('六宫框落宫');
	const all = allMidpoints(snap);
	const got = c ? natalSections(text, { level, now, extra, from: ['行星', '宫位宫头'], keep: NATAL, full: NATAL }) : {};
	const birth = extra.birth || {};
	const head = [
		{ k: '姓名', v: birth.name ? raw(birth.name) : '' }, { k: '时间', v: whenCell(kv('日期').replace(/\//g, '-'), kv('时区')) }, { k: '地点', v: placeCell(...kv('经纬度').split(/\s+/)) },
		{ k: '上升', v: c && c.asc ? c.asc.cell : '' }, { k: '中天', v: c && c.mc ? c.mc.cell : '' }, { k: '福点', v: natal('福点') && natal('福点').pos ? natal('福点').pos.cell : '' }, { k: '宫制', v: kv('宫制') }, { k: '黄道', v: kv('黄道') },
	];
	const sections = [
		section('panwei', 'chart', '九十度盘', table(['因子', '盘位', '位置', '宫', '运动'], dialRows, { aligns: ['left', 'right', 'left', 'right', 'left'], span: '6,7,8' }), { from: [DIAL, '行星', 'TNP星体'], lead: true }),
		section('xingtu', 'relation', '行星图', table(['两因子之和', '等于', '误差'], pics.map((p)=>[pairText(p.a), pairText(p.b), orb(p.orb)]), { aligns: ['left', 'left', 'right'] }), { from: ['行星图'], lead: true }),
		section('hewei', 'relation', '盘上合位（一度以内）', table(['因子', '因子', '误差'], near.map(([a, b, d])=>[a.n, b.n, orb(d)]), { aligns: ['left', 'left', 'right'] }), { from: [DIAL] }),
		section('zhongdianshu', 'relation', level === 'full' ? '中点树' : '中点树（半度以内）', contactTable(['因子', '所在的中点'], tree), { from: ['中点相位'] }),
		coordSection(snap),
		section('huizhao', 'relation', '映点', table(['因子', '因子', '误差'], anti, { aligns: ['left', 'left', 'right'] }), { from: ['映点'] }),
		section('chiwei', 'relation', '赤纬接触', table(['接触', '星', '赤纬', '星', '赤纬', '误差'], decl, { aligns: ['left', 'left', 'right', 'left', 'right', 'right'] }), { from: ['赤纬接触'] }),
		section('gongkuang', 'chart', '六宫框落宫', table(['因子'].concat(frames ? frames.headers.slice(1) : []), (frames ? frames.rows.slice() : []).sort((x, y)=>place(fullName(x[0])) - place(fullName(y[0]))).map((r)=>[fullName(r[0])].concat(r.slice(1).map((x)=>num(x)))), { aligns: ['left'].concat(Array(6).fill('right')) }), { from: ['六宫框落宫'], ...(level === 'full' ? {} : { level: 'full' }) }),
		c ? dignities(c, ['行星'], { level: 'full' }) : null,
		...NATAL.map((i)=>got[i]),
		section('zhuangtai2', 'detail', '星体状态', kvs(markItems(snap), { span: READ }), { from: ['行星'], level: 'full' }),
		section('zhongdian', 'detail', '全部中点', table(['中点', '位置', '盘位'], all.rows.map((x)=>[list(x.pair.map(fullName), '/'), lonCell(x.lon), twoDigits(dial(x.exact === undefined ? x.lon : x.exact))]), { aligns: ['left', 'left', 'right'], span: '12' }), { from: ['中点', '中点列表'], level: 'full' }),
		all.other.length ? section('zhongdian2', 'detail', '中点列表（带白羊点）', table(['中点', '位置', '盘位'], all.other.map((x)=>[list(x.pair.map(fullName), '/'), lonCell(x.lon), twoDigits(dial(x.lon))]), { aligns: ['left', 'left', 'right'], span: '12' }), { from: ['中点列表'], level: 'full' }) : null,
		section('ciyi', 'glossary', '词义', kvs([
			{ k: '九十度盘', v: '黄经除以九十度取余数，盘位相近的因子，本命里成合相、刑或冲。' },
			{ k: '行星图', v: '两组因子的黄经之和相等（以九十度为一周），四点对称于同一条轴。' },
			{ k: '中点树', v: '一颗星落在另两颗星的中点上，成合相、刑或冲，误差一度以内。' },
			{ k: '映点', v: '以至点轴、分点轴对折后重合的两个因子。' },
			{ k: '六宫框', v: '子午局：东点为第一宫头、中天为第十宫头，赤道分宫；其余为等宫：上升局自上升起，太阳局太阳在第四宫头，月亮局月亮在第十宫头，交点局自北交起，地球局自天秤零度起。' },
		], { span: READ }), { from: [DIAL, '行星图', '中点相位', '映点', '六宫框落宫'] }),
	].concat(restSections(snap, OWN.concat(DIAL))).filter(Boolean);
	return { key: 'germany', tech: '量化盘', title: '量化盘', head: head.filter((it)=>!isBlankCell(it.v)), sections };
}
// 改用赤经 / 赤纬算中点时的接触表:「日 180° 月/天 · 差 0.04°」「金 平行 北交/阿波罗 · 差 0.00°」
function coordSection(snap){
	const L = snap.lines('中点坐标');
	const how = `${L[0] || ''}`.match(/^坐标：(赤经|赤纬)\((.+)\)$/);
	if(!how){ return null; }
	const rows = L.slice(1).map((l)=>l.match(/^(\S+) (平行|反平行|\d+[°˚]) (\S+?)\/(\S+) · 差 ([\d.]+)[°˚]$/)).filter(Boolean);
	const by = new Map();
	rows.forEach((m)=>{ const n = fullName(m[1]); by.set(n, (by.get(n) || []).concat([m])); });
	const says = L.slice(1).filter((l)=>!rows.some((m)=>m[0] === l));
	return section('zuobiaozhongdian', 'relation', how[1] === '赤经' ? '中点树（赤经）' : '中点树（赤纬）', [
		rows.length ? table(['因子', '所在的中点'], [...by.keys()].sort((a, b)=>place(a) - place(b)).map((n)=>[n, list(by.get(n).map((m)=>join([/平行/.test(m[2]) ? m[2] : `短·${aspectName(parseInt(m[2], 10))}`, list([m[3], m[4]].map(fullName), '/'), raw(`${m[5]}°`)], ' ')), '；')])) : null,
		kvs([{ k: '取法', v: how[2] }].concat(says.map((l)=>({ k: '说明', v: l })))),
	], { from: ['中点坐标'] });
}
// 两份中点表:一份给到分(二十四个因子),一份带白羊点。数值对得上就并成一份,对不上的(两份不是同一时刻算的)各列各的
function allMidpoints(snap){
	const read = (t, f)=>rowsOf(snap, t).map((r)=>({ pair: r[0].split(' / '), lon: f(r[1]) })).filter((x)=>Number.isFinite(x.lon));
	const a = read('中点', lonText);
	const b = read('中点列表', deg);
	const key = (x)=>x.pair.map(fullName).sort().join('/');
	const at = new Map(a.map((x)=>[key(x), x.lon]));
	const off = b.filter((x)=>at.has(key(x)) && Math.abs(((x.lon - at.get(key(x)) + 270) % 180) - 90) > 0.1);
	// 盘位用小数的那份:分是截出来的,拿它倒推会差一两个百分位
	const fine = new Map(b.map((x)=>[key(x), x.lon]));
	if(!off.length){ a.forEach((x)=>{ if(fine.has(key(x))){ x.exact = fine.get(key(x)); } }); }
	const spot = (x)=>dial(x.exact === undefined ? x.lon : x.exact);
	const byDial = (l)=>l.sort((x, y)=>spot(x) - spot(y));
	return off.length ? { rows: byDial(a), other: byDial(b) } : { rows: byDial(a.concat(b.filter((x)=>!at.has(key(x))))), other: [] };
}
