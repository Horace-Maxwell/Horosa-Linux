// 名人库:几万人的七政命宫与身宫。七政页按当前宿度制的坐标定宫 —— 赤仪各制看赤经,黄仪各制看黄经 ——
// 上升与月亮的黄经库里都有,赤仪只需再换成赤经(月亮的黄纬用月球运动主要周期项推,差在百分之二三度以内)。
// 恒星制、授时历古法、赤道回归各制要起整张盘才定得了宫,这里不推。
import { civilJdnOfYmd } from '../civilCalendar';
import { parseZoneHours } from '../beijingTimeShift';
import { ZHI } from './celebrityPillars';

const EQUATORIAL = [0, 1];
const ECLIPTIC = [2, 3];
const RAD = Math.PI / 180;
const norm = (v)=>((v % 360) + 360) % 360;

/** 这套七政设置({ su28, life, body } = 宿度制 / 命度法 / 身宫法)能不能这样推;能的话看赤经还是黄经。 */
export function qizhengFrame({ su28, life, body }){
	const mode = Number(su28);
	const coord = EQUATORIAL.indexOf(mode) >= 0 ? 'ra' : (ECLIPTIC.indexOf(mode) >= 0 ? 'lon' : null);
	return { coord, life: !!coord && life === 'asc', body: !!coord && (!body || body === 'taiyin'), key: [su28, life, body].join('|') };
}

const obliquity = (T)=>(23.439291 - 0.0130042 * T) * RAD;
export function rightAscension(lon, lat, T){
	const e = obliquity(T);
	const l = lon * RAD;
	return norm(Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(lat * RAD) * Math.sin(e), Math.cos(l)) / RAD);
}
// 月亮黄纬(度):主要周期项
export function moonLatitude(T){
	const F = (93.272095 + 483202.0175233 * T - 0.0036539 * T * T) * RAD;
	const D = (297.8501921 + 445267.1114034 * T - 0.0018819 * T * T) * RAD;
	const Mm = (134.9633964 + 477198.8675055 * T + 0.0087414 * T * T) * RAD;
	const M = (357.5291092 + 35999.0502909 * T) * RAD;
	return 5.128122 * Math.sin(F) + 0.280602 * Math.sin(Mm + F) + 0.277693 * Math.sin(Mm - F) + 0.173237 * Math.sin(2 * D - F)
		+ 0.055413 * Math.sin(2 * D - Mm + F) + 0.046271 * Math.sin(2 * D - Mm - F) + 0.032573 * Math.sin(2 * D + F) + 0.017198 * Math.sin(2 * Mm + F)
		+ 0.009266 * Math.sin(2 * D + Mm - F) + 0.008822 * Math.sin(2 * Mm - F) + 0.008216 * Math.sin(2 * D - M - F) + 0.004324 * Math.sin(2 * D - 2 * Mm - F)
		+ 0.0042 * Math.sin(2 * D + Mm + F) - 0.003359 * Math.sin(2 * D + M - F) + 0.002463 * Math.sin(2 * D - M - Mm + F) + 0.002211 * Math.sin(2 * D - M + F);
}
const PARTS = /^(\d+)-(\d+)-(\d+) (\d+):(\d+):(\d+)$/;
export function centuriesOf(birth, zone){
	const m = PARTS.exec(birth || '');
	if(!m){ return 0; }
	const ut = (+m[4] + +m[5] / 60 + +m[6] / 3600 - parseZoneHours(zone)) / 24;
	const jd = civilJdnOfYmd(+m[1], +m[2], +m[3]) - 0.5 + ut;
	const y = +m[1] + (+m[2] - 0.5) / 12;
	const u = (y - 1820) / 100;
	const dt = y < 1600 ? -20 + 32 * u * u : (y < 1900 ? 20 : 45);   // 力学时与世界时之差(秒),这里只要大概
	return (jd + dt / 86400 - 2451545) / 36525;
}
const branchOfSign = (sign)=>(10 - sign + 12) % 12;
// 库里的黄经只记到分,换赤经又差百分之一度上下:离宫界不到这么多的(几万人里不到一百位)快推定不准
const CLOSE = 0.015;
const isClose = (deg)=>{ const d = norm(deg) % 30; return d < CLOSE || d > 30 - CLOSE; };

/** 全库的命宫、身宫(地支序);定不了的 = 255。close = 离宫界太近、要以整张盘为准的那几十位(见 settlePalace)。 */
export function buildQizhengPalaces(store, frame){
	const { count: n, columns: c } = store;
	const life = new Uint8Array(n).fill(255);
	const body = new Uint8Array(n).fill(255);
	const close = [];
	const seat = (i, ascAt, moonAt)=>{
		if(frame.life && !Number.isNaN(ascAt)){ life[i] = branchOfSign(Math.floor(ascAt / 30)); }
		if(frame.body){ body[i] = branchOfSign(Math.floor(moonAt / 30)); }
		if((life[i] !== 255 && isClose(ascAt)) || (body[i] !== 255 && isClose(moonAt))){ close.push(i); }
	};
	for(let i = 0; i < n; i += 1){
		const asc = c.asc[i];
		const hasAsc = !Number.isNaN(asc);
		if(c.time[i] !== 1){ continue; }   // 没有时刻的人月亮只记到星座
		if(frame.coord === 'lon'){
			seat(i, hasAsc ? norm(asc) : NaN, norm(c.moon[i]));
			continue;
		}
		const T = centuriesOf(store.civilAt(i), store.text.zone[i]);
		seat(i, hasAsc ? rightAscension(asc, 0, T) : NaN, rightAscension(c.moon[i], moonLatitude(T), T));
	}
	return { life, body, close, frame };
}
/** 起过整张盘的人以盘为准:facts = 七政要点({ lifeZi, bodyZi })。改动了返回 true。 */
export function settlePalace(palaces, i, facts){
	let changed = false;
	[['life', facts.lifeZi], ['body', facts.bodyZi]].forEach(([key, zi])=>{
		const v = zi ? ZHI.indexOf(zi) : -1;
		if(v >= 0 && palaces[key][i] !== 255 && palaces[key][i] !== v){ palaces[key][i] = v; changed = true; }
	});
	const at = palaces.close.indexOf(i);
	if(at >= 0){ palaces.close.splice(at, 1); }
	return changed;
}
export default buildQizhengPalaces;
