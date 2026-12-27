// 星盘快照 → 事实表。只解析、不评断;行星一律用全名,免得「金、木、水、火、土」与五行混淆。
import { zod, raw } from './cells';

export const PLANET_FULL = { 日: '太阳', 月: '月亮', 水: '水星', 金: '金星', 火: '火星', 木: '木星', 土: '土星', 天: '天王星', 海: '海王星', 冥: '冥王星', 日中点: '日中点' };
const ID_NAMES = { Asc: '上升', MC: '中天', Desc: '下降', IC: '天底', sun: '太阳', moon: '月亮', mercury: '水星', venus: '金星', mars: '火星', jupiter: '木星', saturn: '土星',
	Uranus: '天王星', Neptune: '海王星', Pluto: '冥王星', 'North Node': '北交', 'South Node': '南交', 'Dark Moon': '暗月', 'Purple Clouds': '紫气', 'Pars Fortuna': '福点', Syzygy: '月亮朔望点',
	Intp_Apog: '月亮插值远地点', Intp_Perg: '月亮插值近地点', LifeMasterDeg74: '七政命度点', Chiron: '凯龙', Pholus: '人龙星', Ceres: '谷神星', Pallas: '智神星', Juno: '婚神星', Vesta: '灶神星',
	SaturnMars: '火土中点', MoonSun: '日月中点', JupiterVenus: '金木中点' };
export const SEVEN = ['太阳', '月亮', '水星', '金星', '火星', '木星', '土星'];
export const MAIN = SEVEN.concat(['天王星', '海王星', '冥王星', '北交', '南交', '福点']);
export const SIGNS = ['牡羊', '金牛', '双子', '巨蟹', '狮子', '室女', '天秤', '天蝎', '射手', '摩羯', '宝瓶', '双鱼'];
const SIGN_ALIAS = { 白羊: '牡羊', 处女: '室女', 水瓶: '宝瓶', 人马: '射手', 山羊: '摩羯' };
export const SIGN_LORD = ['火星', '金星', '水星', '月亮', '太阳', '水星', '金星', '火星', '木星', '土星', '土星', '木星'];
export const signIndex = (s)=>SIGNS.indexOf(SIGN_ALIAS[s] || s);
export const canonSign = (s)=>SIGN_ALIAS[s] || s;

export const fullName = (v)=>{
	const s = `${v || ''}`.trim();
	return PLANET_FULL[s] || ID_NAMES[s] || s;
};
// 「日 (10th; 1R)」「2th」→ 名、宫、主宰宫
export function bodyOf(label){
	const m = `${label || ''}`.trim().match(/^(.+?)\s*\((\d+)th;\s*([^)]*)\)$/);
	if(!m){ return { name: fullName(label), house: 0, rules: [] }; }
	return { name: fullName(m[1]), house: Number(m[2]), rules: (m[3].match(/\d+(?=R)/g) || []).map(Number) };
}
// 「26˚金牛53分；位于 土 界」→ 位置、界主
export function posOf(v){
	const m = `${v || ''}`.match(/(-?\d+)˚\s*([^\d；]+?)\s*(\d+)分(?:；位于\s*(.*?)\s*界)?/);
	if(!m){ return null; }
	const sign = canonSign(m[2]);
	return { cell: zod(sign, m[1], m[3]), sign, deg: Number(m[1]), min: Number(m[3]), term: fullName(m[4] || ''), lon: signIndex(sign) >= 0 ? signIndex(sign) * 30 + Number(m[1]) + Number(m[3]) / 60 : null };
}
const HAN_NUM = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 十一: 11, 十二: 12 };
export const houseNo = (v)=>{ const m = `${v || ''}`.match(/第([一二三四五六七八九十]+)宫/); return m ? HAN_NUM[m[1]] || 0 : 0; };
export const degText = (v)=>`${v || ''}`.replace(/˚/g, '°');
export const degCell = (v)=>raw(degText(v));
// 小数度 → 5°32′
export function orbText(v){
	const n = Math.abs(Number(v));
	if(!Number.isFinite(n)){ return ''; }
	let d = Math.floor(n);
	let m = Math.round((n - d) * 60);
	if(m === 60){ d += 1; m = 0; }
	return `${d}°${`${m}`.padStart(2, '0')}′`;
}
const ASPECT = { 0: '合相', 30: '十二分相', 36: '十分相', 45: '半刑', 60: '六合', 72: '五分相', 90: '刑', 120: '拱', 135: '倍半刑', 144: '倍五分相', 150: '梅花', 180: '冲' };
export const aspectName = (deg)=>ASPECT[Math.abs(Math.round(Number(`${deg}`.replace(/[˚°]/g, ''))))] || '';

export function readNatal(snap){
	const f = { bodies: {}, order: [] };
	const put = (name, patch)=>{
		if(!name){ return; }
		if(!f.bodies[name]){ f.bodies[name] = { name }; f.order.push(name); }
		Object.keys(patch).forEach((k)=>{ if(patch[k] !== undefined && patch[k] !== '' && patch[k] !== null && patch[k] !== 0){ f.bodies[name][k] = patch[k]; } });
	};
	(snap.table('星与虚点') || { rows: [] }).rows.forEach((r)=>{
		const b = bodyOf(r[0]);
		const p = posOf(r[1]);
		if(p){ put(b.name, { house: b.house, rules: b.rules.length ? b.rules : undefined, pos: p, retro: /逆行/.test(r[2] || '') || undefined }); }
	});
	const T = (sub)=>(snap.table('行星', sub) || { headers: [], rows: [] });
	T('位置与速度').rows.forEach((r)=>{
		const b = bodyOf(r[0]);
		const p = posOf(r[1]);
		const sp = `${r[5] || ''}`;
		put(b.name, { house: b.house, rules: b.rules.length ? b.rules : undefined, pos: p || undefined, critical: /位于歧度/.test(r[1]) || undefined, retro: /逆行/.test(sp) || undefined, speed: (sp.match(/-?[\d.]+(?=度)/) || [])[0], mean: (`${r[4] || ''}`.match(/-?[\d.]+/) || [])[0], pace: (sp.match(/;\s*(平均|快速|慢速)/) || [])[1], lunarMansion: r[3] !== '—' ? r[3] : undefined });
	});
	T('坐标').rows.forEach((r)=>{ put(bodyOf(r[0]).name, { coord: r.slice(1) }); });
	T('尊贵与主宰').rows.forEach((r)=>{ put(bodyOf(r[0]).name, { dignity: r[1], score: r[2], domicile: r[3], exalt: r[4], govern: r[5], moonPhase: r[6] !== '—' ? r[6] : undefined, sunRel: r[7] !== '—' ? r[7] : undefined }); });
	T('映点与东西').rows.forEach((r)=>{ put(bodyOf(r[0]).name, { antiscia: posOf(r[1]) || undefined, contra: posOf(r[2]) || undefined, east: r[3], west: r[4] }); });
	// 宫头
	f.cusps = (snap.table('宫位宫头') || { rows: [] }).rows.map((r)=>({ no: houseNo(r[0]), pos: posOf(r[1]) })).filter((x)=>x.no).sort((a, b)=>a.no - b.no);
	const asc = f.cusps.find((c)=>c.no === 1);
	const mc = f.cusps.find((c)=>c.no === 10);
	// 整宫、等宫一类:宫头不在四轴上,以「四轴」一行的准确度数为准
	const axis = (snap.lines('起盘信息') || []).map((l)=>`${l}`.match(/^四轴：上升 (.+?)，天顶 (.+)$/)).find(Boolean);
	f.asc = (axis && posOf(axis[1])) || (asc ? asc.pos : null);
	f.mc = (axis && posOf(axis[2])) || (mc ? mc.pos : null);
	// 相位:正反两行合成一对,留下写了入相 / 离相的那一条,按误差由紧到松
	const pairs = new Map();
	const std = snap.table('相位', '标准相位') || snap.table('相位');
	(std && std.headers.includes('误差') ? std.rows : []).forEach((r)=>{
		const a = bodyOf(r[0]).name;
		const b = bodyOf(r[2]).name;
		const key = [[a, b].sort().join('|'), r[1]].join('#');
		const cur = pairs.get(key);
		const phase = r[3] && r[3] !== '—' ? r[3] : '';
		if(!cur){ pairs.set(key, { a, b, deg: degText(r[1]), phase, orb: Number(r[4]) }); }
		else if(!cur.phase && phase){ cur.phase = phase; cur.a = a; cur.b = b; }
	});
	f.aspects = Array.from(pairs.values()).sort((x, y)=>x.orb - y.orb);
	return f;
}

// 段内按小标题分组;小标题 = 整行正好等于给定名字(可带冒号后的同行内容)
export function groupLines(lines, heads){
	const out = {};
	let cur = '';
	lines.forEach((l)=>{
		const h = heads.find((x)=>l === x || l === `${x}：` || l.indexOf(`${x}：`) === 0);
		if(h){ cur = h; out[cur] = out[cur] || []; const rest = l.slice(h.length).replace(/^：/, '').trim(); if(rest){ out[cur].push(rest); } return; }
		if(cur){ out[cur].push(l); }
	});
	return out;
}
