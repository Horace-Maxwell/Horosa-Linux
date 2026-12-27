// 天文馆 · 线条:星座连线、星座边界、星官、三垣(固定在星空上,建一次);坐标网格、赤道、黄道、子午圈等(随视野细分,每帧重建)。
import { fromSpherical, apply, applyT, clamp, norm360, wrap180, toSpherical, R2D, D2R, mul, transpose, precessionFromJ2000, unit, cross } from './vec';
import { SegmentList } from './gl';

export const PALETTE = {
	constellation: [176, 156, 118], bounds: [128, 112, 90], equator: [122, 168, 190], ecliptic: [224, 180, 98], horizon: [186, 168, 138], meridian: [160, 148, 128], galactic: [166, 140, 184],
	azure: [96, 168, 172], warm: [212, 126, 98], pale: [196, 194, 188], dark: [146, 134, 190], violet: [190, 150, 206], blueviolet: [160, 156, 212], sky: [140, 184, 206], south: [140, 168, 150],
	mansion: [204, 160, 116], house: [150, 170, 140], measure: [240, 206, 140], precession: [170, 150, 200], analemma: [232, 196, 116],
};
export const TRAIL_COLORS = { Sun: [240, 200, 110], Moon: [200, 206, 214], Mercury: [190, 182, 168], Venus: [240, 226, 190], Mars: [222, 130, 96], Jupiter: [226, 190, 148], Saturn: [222, 200, 146], Uranus: [150, 208, 214], Neptune: [134, 160, 220], Pluto: [180, 164, 150] };
// 星官按四象 / 三垣分色(传统象征色,调到同一明度)
export function asterismColor(a){
	const g = { 紫微垣: PALETTE.violet, 太微垣: PALETTE.blueviolet, 天市垣: PALETTE.sky }[a.group];
	return g || { 青龙: PALETTE.azure, 玄武: PALETTE.dark, 白虎: PALETTE.pale, 朱雀: PALETTE.warm, 近南极: PALETTE.south }[a.symbol] || PALETTE.constellation;
}

// 二十八宿距星(清代星表:各宿第一星),依巴谷编号。角宿起,东方青龙、北方玄武、西方白虎、南方朱雀各七宿
export const MANSIONS = [
	['角', 65474], ['亢', 69427], ['氐', 72622], ['房', 78265], ['心', 80112], ['尾', 82514], ['箕', 88635], ['斗', 92041], ['牛', 100345], ['女', 102618], ['虚', 106278], ['危', 109074], ['室', 113963], ['壁', 1067],
	['奎', 4463], ['娄', 8903], ['胃', 12719], ['昴', 17499], ['毕', 20889], ['觜', 26207], ['参', 26727], ['井', 30343], ['鬼', 41822], ['柳', 42313], ['星', 46390], ['张', 48356], ['翼', 53740], ['轸', 59803],
];
export const mansionColor = (i)=>[PALETTE.azure, PALETTE.dark, PALETTE.pale, PALETTE.warm][Math.floor(i / 7)];
export const ZODIAC = ['白羊', '金牛', '双子', '巨蟹', '狮子', '处女', '天秤', '天蝎', '射手', '摩羯', '水瓶', '双鱼'];

const point = (p)=>fromSpherical(p.ra, p.decl);

export function buildFixedLines(catalog){
	const sets = {};
	const make = (name, fill)=>{ const s = new SegmentList(1024); fill(s); sets[name] = s; };
	make('constellationLines', (s)=>catalog.lines.forEach((c)=>c.lines.forEach((l)=>s.path(l.map(point), PALETTE.constellation, 1))));
	make('constellationBounds', (s)=>catalog.bounds.forEach((c)=>c.lines.forEach((l)=>s.path(l.map(point), PALETTE.bounds, 1, 0.03))));
	make('xingguan', (s)=>catalog.asterisms.forEach((a)=>(a.lines || []).forEach(([i, j])=>{ if(a.stars[i] && a.stars[j]){ s.arc(point(a.stars[i]), point(a.stars[j]), asterismColor(a), 1); } })));
	make('su28', (s)=>catalog.asterisms.filter((a)=>a.mansion && a.name === a.mansion).forEach((a)=>(a.lines || []).forEach(([i, j])=>{ if(a.stars[i] && a.stars[j]){ s.arc(point(a.stars[i]), point(a.stars[j]), asterismColor(a), 1); } })));
	make('beidou', (s)=>catalog.asterisms.filter((a)=>a.name === '北斗').forEach((a)=>(a.lines || []).forEach(([i, j])=>{ if(a.stars[i] && a.stars[j]){ s.arc(point(a.stars[i]), point(a.stars[j]), PALETTE.ecliptic, 1); } })));
	make('threeEnclosures', (s)=>catalog.walls.forEach((w)=>s.path(w.stars.map(point), w.key.indexOf('ziwei') === 0 ? PALETTE.violet : (w.key.indexOf('taiwei') === 0 ? PALETTE.blueviolet : PALETTE.sky), 1)));
	return sets;
}

// ---------- 网格与大圆 ----------
const LAT_STEPS = [30, 20, 10, 5, 2, 1, 0.5, 1 / 6, 1 / 12, 1 / 30, 1 / 60, 1 / 120, 1 / 360, 1 / 720];
const HOUR_STEPS = [30, 15, 7.5, 5, 2.5, 1.25, 0.5, 0.25, 1 / 12, 1 / 24, 1 / 48, 1 / 120, 1 / 240];
const DEG_STEPS = [30, 15, 10, 5, 2, 1, 0.5, 1 / 6, 1 / 12, 1 / 30, 1 / 60, 1 / 120, 1 / 360];
const pick = (list, want)=>{ let best = list[0]; list.forEach((s)=>{ if(s >= want){ best = s; } }); return best; };

// 视野范围内的网格。frame = 该坐标系 → 地平的矩阵;center = 视线(地平);radius = 视野半径(度)
export function gridLines(frame, center, radius, fov, hours){
	const [lon0, lat0] = toSpherical(applyT(frame, center));
	const rho = Math.min(180, radius * 1.05), lat = [], lon = [];
	const ls = pick(LAT_STEPS, fov / 7.5);
	const hi = Math.min(90, lat0 + rho), lo = Math.max(-90, lat0 - rho);
	const pole = hi >= 89.999 || lo <= -89.999;
	const cosm = Math.max(0.05, Math.cos(Math.min(89, Math.abs(lat0)) * D2R));
	const ms = pick(hours ? HOUR_STEPS : DEG_STEPS, Math.min(fov / 7.5 / cosm, 30));
	const span = pole ? 180 : Math.min(180, Math.asin(clamp(Math.sin(Math.min(rho, 90) * D2R) / Math.max(1e-6, Math.cos(lat0 * D2R)), 0, 1)) * R2D + ms);
	for(let b = Math.ceil(lo / ls) * ls; b <= hi + 1e-9; b += ls){
		if(Math.abs(b) > 89.99){ continue; }
		const n = clamp(Math.ceil(span * 2 / Math.max(0.0004, Math.min(4, fov / 14))), 12, 90), pts = [];
		for(let i = 0; i <= n; i += 1){ pts.push(fromSpherical(lon0 - span + 2 * span * i / n, b)); }
		lat.push({ value: b, pts });
	}
	const top = Math.min(hi, 90 - (ms < 15 ? Math.min(ls, 10) : 0)), bottom = Math.max(lo, -90 + (ms < 15 ? Math.min(ls, 10) : 0));
	const count = Math.floor(span * 2 / ms), a0 = Math.ceil((lon0 - span) / ms) * ms;
	for(let k = 0; k <= count; k += 1){
		const a = a0 + k * ms;
		if(span >= 180 && a >= a0 + 360 - 1e-6){ break; }
		const n = clamp(Math.ceil((top - bottom) / Math.max(0.0004, Math.min(4, fov / 14))), 6, 60), pts = [];
		for(let i = 0; i <= n; i += 1){ pts.push(fromSpherical(a, bottom + (top - bottom) * i / n)); }
		lon.push({ value: norm360(a), pts });
	}
	return { lat, lon, latStep: ls, lonStep: ms };
}

// 一个大圆(坐标系的 0 纬度圈)在视野里的取样:整圈粗、视线附近细
export function circlePoints(frame, center, fov){
	const [lon0] = toSpherical(applyT(frame, center));
	const out = [], near = Math.min(60, fov * 1.6);
	for(let a = near; a < 360 - near; a += 3){ out.push(lon0 + a); }
	const fine = [];
	for(let i = 0; i <= 80; i += 1){ fine.push(lon0 - near + 2 * near * i / 80); }
	return fine.concat(out.map((x)=>x), [lon0 - near + 360]).map((a)=>fromSpherical(a, 0));
}

// 圈上的刻度:视场越小刻得越细。返回 [黄经或赤经, 级别 0/1/2]
export function ringTicks(fov, lon0, radius){
	const step = pick([10, 5, 1, 0.5, 1 / 6, 1 / 12, 1 / 60, 1 / 360], fov / 70), rho = Math.min(180, radius * 1.1), out = [];
	const n = Math.floor(2 * rho / step), first = Math.ceil((lon0 - rho) / step);
	for(let i = 0; i <= Math.min(n, 700); i += 1){
		const v = (first + i) * step, k = Math.round(v / step);
		if(rho >= 180 && i * step >= 360){ break; }
		const big = k % 10 === 0 || (step === 10 && k % 3 === 0), mid = k % 5 === 0;
		out.push([v, big ? 2 : (mid ? 1 : 0)]);
	}
	return out;
}

// 岁差圈:北天极两万六千年绕黄极一圈;每两千年一个标记(今天的岁差速率,只作示意位置)
export function precessionCircle(eps){
	const pts = [], marks = [];
	for(let i = 0; i <= 120; i += 1){ pts.push(precessionPole(i * 3, eps)); }
	for(let y = -4000; y <= 20000; y += 2000){ marks.push({ year: y, dir: precessionPole((y - 2000) * 50.29 / 3600, eps) }); }
	return { pts, marks };
}
// 以 J2000 黄道坐标记:天极的黄经从 90 度起随岁差减小
function precessionPole(turned, eps){ return fromSpherical(90 - turned, 90 - eps); }

export { mul, transpose, precessionFromJ2000, unit, cross, apply, wrap180 };
