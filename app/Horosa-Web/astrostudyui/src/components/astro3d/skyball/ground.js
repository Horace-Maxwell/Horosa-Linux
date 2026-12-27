// 浑天仪 · 底子:夜空底色、球面明暗与球边、地平环;抬头看时的天光、地面与远山。
import { clamp, D2R } from '../../planetarium/sky/vec';
import { cardinals } from '../../planetarium/sky/text';
import { TAU } from './brush';
import { rgbOf } from './palette';

const RING_IN = 1.012, RING_OUT = 1.15;

export function backdrop(b){
	const { ctx, w, h, cam, pal } = b;
	const g = ctx.createRadialGradient(cam.cx, b.globe ? cam.cy - h * 0.08 : h * 0.2, 10, cam.cx, cam.cy, Math.max(w, h) * 0.72);
	g.addColorStop(0, pal.back0); g.addColorStop(1, pal.back1);
	ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}

/** 球面:中间透、四周沉,左上一片柔光 */
export function ballBody(b){
	const { ctx, cam, pal } = b, { cx, cy, R } = cam;
	ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU);
	ctx.fillStyle = pal.ball; ctx.globalAlpha = 0.55; ctx.fill(); ctx.globalAlpha = 1;
	const g = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.45, R * 0.05, cx, cy, R);
	const lift = pal.dark ? 0.13 : 0.55;
	g.addColorStop(0, `rgba(${pal.gloss}, ${lift})`); g.addColorStop(0.55, `rgba(${pal.gloss}, ${lift * 0.24})`); g.addColorStop(0.82, `rgba(${pal.shade}, ${pal.dark ? 0.12 : 0.06})`); g.addColorStop(1, `rgba(${pal.shade}, ${pal.dark ? 0.46 : 0.22})`);
	ctx.fillStyle = g; ctx.fill();
}

/** 球边:一圈细金线,外面化开一层薄光 */
export function ballRim(b){
	const { ctx, cam, pal } = b, { cx, cy, R } = cam;
	if(R > b.w * 1.4){ return; }
	const g = ctx.createRadialGradient(cx, cy, R * 0.985, cx, cy, R * 1.035), c = rgbOf(pal.gold);
	g.addColorStop(0, `rgba(${c}, 0)`); g.addColorStop(0.24, `rgba(${c}, ${pal.dark ? 0.07 : 0.06})`); g.addColorStop(1, `rgba(${c}, 0)`);
	ctx.fillStyle = g;
	ctx.beginPath(); ctx.arc(cx, cy, R * 1.035, 0, TAU); ctx.arc(cx, cy, R * 0.985, 0, TAU, true); ctx.fill();
	ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU);
	ctx.strokeStyle = pal.gold; ctx.globalAlpha = 0.82; ctx.lineWidth = 1.3; ctx.stroke(); ctx.globalAlpha = 1;
}

/** 地平环:平放的一圈宽边,刻八方与方位度;near = 画靠近人的那半圈(先画远半圈,再画球,最后画近半圈) */
const RIM_N = 144;
const flatRing = (n, k)=>{ const out = new Float64Array(n * 3); for(let i = 0; i < n; i += 1){ const a = i * 360 / n * D2R, r = typeof k === 'function' ? k(i) : k; out[i * 3] = Math.sin(a) * r; out[i * 3 + 1] = Math.cos(a) * r; } return out; };
const RIM = flatRing(RIM_N, 1), RIM_INNER = flatRing(RIM_N, RING_IN), RIM_OUTER = flatRing(RIM_N, RING_OUT);
const DEG_IN = flatRing(360, RING_IN), DEG_OUT = flatRing(360, (a)=>(a % 30 === 0 ? 1.062 : (a % 10 === 0 ? 1.046 : (a % 5 === 0 ? 1.036 : 1.024))));
export function horizonRing(b, near){
	const { ctx, pal, cam } = b, n = RIM_N, take = (pts)=>b.xy.slice(0, b.screen(pts) * 4), base = take(RIM);
	let idx = [];
	for(let i = 0; i < n; i += 1){ if((base[i * 4 + 2] > 0) === !!near){ idx.push(i); } }
	if(!idx.length){ return; }
	for(let i = 1; i < idx.length; i += 1){ if(idx[i] !== idx[i - 1] + 1){ idx = idx.slice(i).concat(idx.slice(0, i)); break; } }
	if(!near && idx.length < n){ idx.unshift((idx[0] + n - 1) % n); idx.push((idx[idx.length - 1] + 1) % n); }
	if(idx.length === n){ idx.push(idx[0]); }
	const inner = take(RIM_INNER), outer = take(RIM_OUTER);
	const trace = (P)=>{ ctx.moveTo(P[idx[0] * 4], P[idx[0] * 4 + 1]); for(let i = 1; i < idx.length; i += 1){ const j = idx[i] * 4; ctx.lineTo(P[j], P[j + 1]); } };
	ctx.beginPath(); trace(outer); for(let i = idx.length - 1; i >= 0; i -= 1){ const j = idx[i] * 4; ctx.lineTo(inner[j], inner[j + 1]); } ctx.closePath();
	ctx.fillStyle = pal.ground; ctx.globalAlpha = near ? pal.groundAlpha : 0.5; ctx.fill(); ctx.globalAlpha = 1;
	[[inner, 1.6], [outer, 1]].forEach(([P, lw])=>{ ctx.beginPath(); trace(P); ctx.strokeStyle = pal.gold; ctx.globalAlpha = near ? 0.95 : 0.4; ctx.lineWidth = lw; ctx.stroke(); });
	if(b.layers.ticks){
		const inc = cam.R > 230 ? 1 : 5, p = take(DEG_IN), q = take(DEG_OUT);
		ctx.beginPath();
		for(let a = 0; a < 360; a += inc){
			const j = a * 4;
			if((p[j + 2] > 0) !== !!near || p[j] < -80 || p[j + 1] < -80 || p[j] > b.w + 80 || p[j + 1] > b.h + 80){ continue; }
			ctx.moveTo(p[j], p[j + 1]); ctx.lineTo(q[j], q[j + 1]);
		}
		ctx.lineWidth = 0.85; ctx.globalAlpha = near ? 0.72 : 0.3; ctx.stroke();
	}
	ctx.globalAlpha = 1;
	const winds = cardinals();
	for(let i = 0; i < 24; i += 1){
		const az = i * 15, p = cam.project(b.hz(az, 0, (RING_IN + RING_OUT) / 2 + 0.02));
		if((p[2] > 0) !== !!near){ continue; }
		if(az % 45 === 0){ b.word(winds[az / 45], p, az % 90 ? 13 : 16, pal.gold, 95, { bold: az % 90 === 0, alpha: near ? 1 : 0.6, pad: near ? 0 : 0.4, ref: `w:${az}` }); }
		else if(az % 30 === 0 && b.layers.numbers){ b.number(`${az}°`, p, 11, pal.gold, 31, { alpha: near ? 0.82 : 0.5, pad: near ? 0 : 0.3 }); }
	}
}

/** 地平面:球里那一片半透明的圆 */
export function groundPlane(b){
	const { ctx, pal } = b, n = b.screen(RIM), P = b.xy;
	ctx.beginPath();
	for(let i = 0; i < n; i += 1){ if(i){ ctx.lineTo(P[i * 4], P[i * 4 + 1]); } else { ctx.moveTo(P[0], P[1]); } }
	ctx.closePath();
	ctx.fillStyle = pal.ground; ctx.globalAlpha = pal.dark ? 0.46 : 0.4; ctx.fill(); ctx.globalAlpha = 1;
}

// ---------- 抬头看 ----------
/** 画面上这一处是不是压着地平环近身的那一段(星名避开它) */
export function onRing(b){
	if(!b.globe || !b.layers.horizon){ return null; }
	const { m, R, cx, cy } = b.cam, det = m[0] * m[4] - m[1] * m[3];
	if(Math.abs(det) < 0.05){ return null; }
	return (x, y, pad)=>[-pad, 0, pad].some((dy)=>{
		const u = (x - cx) / R, v = (cy - y - dy) / R, e = (u * m[4] - v * m[1]) / det, n = (v * m[0] - u * m[3]) / det, r = Math.hypot(e, n);
		return r > RING_IN - 0.01 && r < RING_OUT + 0.01 && m[6] * e + m[7] * n > 0;
	});
}

/** 天有多亮:0 = 夜里,1 = 大白天 */
export const dayness = (sun)=>(sun ? clamp((sun.alt + 12) / 32, 0, 1) : 0);
export function daylight(b){
	const { ctx, w, h, pal } = b, sun = b.now.byId.Sun;
	if(!sun){ return; }
	const day = dayness(sun), p = b.cam.project(sun.hor);
	if(!day){ return; }
	ctx.fillStyle = pal.air; ctx.globalAlpha = day * 0.34; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1;
	if(p[2] <= 0){ return; }
	const warm = Math.max(0, 1 - Math.abs(sun.alt - 1) / 17), g = ctx.createRadialGradient(p[0], p[1], 4, p[0], p[1], w * (0.28 + warm * 0.4));
	g.addColorStop(0, warm > 0.05 ? pal.dusk : '#fff1c4'); g.addColorStop(1, 'rgba(0, 0, 0, 0)');
	ctx.fillStyle = g; ctx.globalAlpha = 0.3 + warm * 0.35; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1;
}

const hill = (x)=>1.5 + 1.1 * Math.sin(x * 3 * D2R + 1) + 0.8 * Math.sin(x * 7 * D2R + 2.2) + 0.45 * Math.sin(x * 17 * D2R) + 0.25 * Math.sin(x * 41 * D2R);
/** 地面:地平圈在画面上是一个圆,圆外是地下;上面一道远山的影子 */
export function groundBelow(b){
	const { ctx, w, h, pal, cam } = b, alt = cam.pose ? Math.asin(clamp(cam.m[8], -1, 1)) : cam.alt * D2R, up = Math.sin(alt), K = cam.R * 2;
	ctx.fillStyle = pal.ground; ctx.globalAlpha = 0.9;
	ctx.beginPath();
	if(Math.abs(up) > 0.03){ ctx.rect(0, 0, w, h); const r = K / Math.abs(up), y = cam.cy - K * Math.cos(alt) / up; ctx.moveTo(cam.cx + r, y); ctx.arc(cam.cx, y, r, 0, TAU, true); }
	else { ctx.rect(0, cam.cy, w, h); }
	ctx.fill('evenodd');
	ctx.globalAlpha = 0.97;
	if(b.layers.land){
		let top = [], foot = [];
		const fill = ()=>{ if(top.length > 1){ ctx.beginPath(); top.concat(foot.reverse()).forEach((p, i)=>{ if(i){ ctx.lineTo(p[0], p[1]); } else { ctx.moveTo(p[0], p[1]); } }); ctx.closePath(); ctx.fill(); } top = []; foot = []; };
		for(let a = 0; a <= 360; a += 1.5){
			const p = cam.project(b.hz(a, Math.max(0.2, hill(a))));
			if(p[2] <= 0.3){ fill(); continue; }
			top.push(p); foot.push(cam.project(b.hz(a, -1)));
		}
		fill();
	}
	ctx.globalAlpha = 1;
}

export function domeHorizon(b){
	const { ctx, pal, cam } = b, winds = cardinals();
	ctx.strokeStyle = pal.gold; ctx.lineWidth = 1; ctx.globalAlpha = 0.7;
	ctx.beginPath();
	if(b.layers.ticks){ for(let a = 0; a < 360; a += 1){ const p = cam.project(b.hz(a, 0)); if(p[2] <= 0){ continue; } const q = cam.project(b.hz(a, a % 10 === 0 ? -1.5 : (a % 5 === 0 ? -1.1 : -0.6))); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); } }
	ctx.stroke(); ctx.globalAlpha = 1;
	for(let a = 0; a < 360; a += 15){
		const p = cam.project(b.hz(a, -3.6));
		if(p[2] <= 0){ continue; }
		if(a % 45 === 0){ b.word(winds[a / 45], p, a % 90 ? 14 : 17, pal.gold, 96, { bold: true, pad: 0, ref: `w:${a}` }); }
		else if(b.layers.numbers){ b.number(`${a}°`, p, 11, pal.gold, 40, { pad: 0, alpha: 0.85 }); }
	}
}
