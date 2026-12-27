// 天文馆 · 周期彗星:密切要素表 → 某一刻的位置与亮度。
// 表由 scripts/planetarium/build-comets.py 从公布的轨道要素积分而来(每组要素的历元与出处写在 comets.json 里);亮度用随要素公布的彗星总星等参数。
import TABLE from './comets.json';
import { add, apply, len, mul, rotX, rotZ, scale, sub, transpose, unit, LIGHT_AU_PER_DAY } from './vec';

const GAUSS = 0.01720209895, EPS_J2000 = 23.4392911;
const BY_ID = TABLE.comets.reduce((m, c)=>{ m[c.id] = c; return m; }, {});
export const COMETS = TABLE.comets.map((c)=>c.id);
export const cometRecord = (id)=>BY_ID[id] || null;
// 天体名 → 能给出位置的起止(儒略日,力学时)
export const cometSpan = (id)=>{ const s = BY_ID[id].segments, z = s[s.length - 1]; return [s[0][0][0], z[z.length - 1][0]]; };

// 这一刻的密切要素 { q, e, i, w, node, T };表外回 null
export function cometElements(id, jd){
	const list = BY_ID[id] ? BY_ID[id].segments : [], s = list.find((x)=>jd >= x[0][0] && jd <= x[x.length - 1][0]);
	if(!s){ return null; }
	let lo = 0, hi = s.length - 1;
	while(hi - lo > 1){ const m = (lo + hi) >> 1; if(s[m][0] <= jd){ lo = m; } else { hi = m; } }
	const a = s[lo], b = s[hi], k = (jd - a[0]) / (b[0] - a[0] || 1), [q, e, i, w, node, T] = [1, 2, 3, 4, 5, 6].map((j)=>a[j] + (b[j] - a[j]) * k);
	return { q, e, i, w, node, T };
}
export const cometYears = ({ q, e })=>(q / (1 - e)) ** 1.5 * 2 * Math.PI / GAUSS / 365.25;
// 离这一刻最近的一次过近日点(儒略日,力学时)
export function nearestPerihelion(el, jd){ const p = cometYears(el) * 365.25; return el.T + p * Math.round((jd - el.T) / p); }

// 日心位置(J2000 赤道,天文单位)
export function cometHelio(el, jd){
	const { q, e } = el, a = q / (1 - e), turn = GAUSS / a ** 1.5 * (jd - el.T), M = turn - 2 * Math.PI * Math.round(turn / (2 * Math.PI));
	let E = M + 0.85 * e * Math.sign(M);
	for(let n = 0; n < 60; n += 1){ const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= d; if(Math.abs(d) < 1e-13){ break; } }
	// 赤道 → 黄道 → 轨道面,转回去用转置
	const frame = transpose(mul(rotZ(el.w), mul(rotX(el.i), mul(rotZ(el.node), rotX(EPS_J2000)))));
	return apply(frame, [a * (Math.cos(E) - e), a * Math.sqrt(1 - e * e) * Math.sin(E), 0]);
}

// 地心视位置与亮度。sun = 太阳的地心视位置(J2000 赤道,天文单位),beta = 地球速度 / 光速;含光行时与周年光行差
export function cometAt(id, jdTT, sun, beta){
	const D = len(sun), sunTrue = sub(sun, scale(beta, D));
	let delay = 0, helio = null, geo = null;
	for(let n = 0; n < 2; n += 1){                                             // 第二遍已经按光走过来的时间算;再算一遍只差一两百公里
		const t = jdTT - delay, el = cometElements(id, t);
		if(!el){ return null; }
		helio = cometHelio(el, t);
		geo = add(helio, sunTrue);
		delay = len(geo) / LIGHT_AU_PER_DAY;
	}
	const far = len(geo), c = BY_ID[id], pos = scale(unit(add(scale(geo, 1 / far), beta)), far);
	return { pos, mag: c.h + 5 * Math.log10(far) + 2.5 * c.g * Math.log10(len(helio)) };
}
