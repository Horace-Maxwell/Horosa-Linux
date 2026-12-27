// 浑天仪 · 画笔:一帧里各层共用的东西(镜头、此刻的天空、配色、字牌、点选表)与几种基本画法。
import { apply, fromSpherical, D2R, clamp } from '../../planetarium/sky/vec';
import { GLOBE } from './camera';
import { LabelBoard, ABOVE } from './labels';

export const TAU = Math.PI * 2;

export class Brush{
	constructor(){
		this.board = new LabelBoard();
		this.hits = [];          // [x, y, 谁, 半径, 轻重]
		this.tracks = [];        // 可点的圈:{ ref, pts }
		this.shapes = new WeakMap();
		this.xy = new Float64Array(2048);
	}

	begin(o){
		Object.assign(this, o);       // ctx, cam, pal, now, set, layers, clock
		this.globe = this.cam.kind === GLOBE;
		this.w = this.cam.w; this.h = this.cam.h;
		this.small = Math.min(this.w, this.h) < 430;
		this.k = this.set.textSize * (this.small ? 0.92 : 1);
		this.hits.length = 0; this.tracks.length = 0;
		this.board.begin(this.w, this.h);
	}

	px(n){ return Math.round(n * this.k * 2) / 2; }

	// ---------- 坐标 ----------
	ecl(lon, lat){ return apply(this.now.eclToHor, fromSpherical(lon + this.now.shift, lat)); }       // 命盘黄经(恒星黄道已并入)→ 地平
	eq(ra, dec){ return apply(this.now.eqToHor, fromSpherical(ra, dec)); }
	gal(l, b){ return apply(this.now.galToHor, fromSpherical(l, b)); }
	hz(az, alt, k = 1){ const c = Math.cos(alt * D2R) * k; return [Math.sin(az * D2R) * c, Math.cos(az * D2R) * c, Math.sin(alt * D2R) * k]; }
	at(v){ return this.cam.project(v); }
	seen(p, v){ return this.cam.front(p, v); }
	inside(p, pad = 0){ return p[0] > -pad && p[1] > -pad && p[0] < this.w + pad && p[1] < this.h + pad; }

	// 只随坐标系变、不随镜头变的形状算一次就留着:转动镜头时只剩投影。m 每一刻是新的一份,旧的自然清掉
	shape(m, key, make){
		let own = this.shapes.get(m);
		if(!own){ own = new Map(); this.shapes.set(m, own); }
		let s = own.get(key);
		if(!s){ s = make(); own.set(key, s); }
		return s;
	}

	/** 某坐标系里纬度为 b 的一圈(x, y, z 依次排);m = 该坐标系 → 地平 */
	parallel(m, b, step = 3, from = 0){
		return this.shape(m, `p${b}|${step}|${from}`, ()=>{
			const cb = Math.cos(b * D2R), sb = Math.sin(b * D2R), n = Math.floor(360 / step + 1e-9) + 1, out = new Float64Array(n * 3), fx = from * D2R, cf = Math.cos(fx), sf = Math.sin(fx);
			for(let k = 0; k < n; k += 1){ const a = k * step * D2R, ca = Math.cos(a), sa = Math.sin(a); out.set(apply(m, [cb * (ca * cf - sa * sf), cb * (sa * cf + ca * sf), sb]), k * 3); }
			return out;
		});
	}
	meridianOf(m, l, lo, hi, step = 6){ return this.shape(m, `m${l}|${lo}|${hi}|${step}`, ()=>{ const out = []; for(let b = lo; b <= hi + 1e-9; b += step){ out.push(...apply(m, fromSpherical(l, b))); } return Float64Array.from(out); }); }

	// ---------- 线 ----------
	// 一串点(挨着排的数,或 [[x, y, z], …])→ 画布位置,写进公用的一块
	screen(pts){
		const flat = typeof pts[0] === 'number', n = flat ? pts.length / 3 : pts.length, cam = this.cam, [m0, m1, m2, m3, m4, m5, m6, m7, m8] = cam.m, { cx, cy, R } = cam, globe = this.globe;
		if(this.xy.length < n * 4){ this.xy = new Float64Array(n * 8); }
		const o = this.xy;
		for(let i = 0; i < n; i += 1){
			const v = flat ? null : pts[i], a = flat ? pts[i * 3] : v[0], b = flat ? pts[i * 3 + 1] : v[1], c = flat ? pts[i * 3 + 2] : v[2];
			const x = m0 * a + m1 * b + m2 * c, y = m3 * a + m4 * b + m5 * c, z = m6 * a + m7 * b + m8 * c, k = globe ? R : 2 / Math.max(0.12, 1 + z) * R;
			o[i * 4] = cx + k * x; o[i * 4 + 1] = cy - k * y; o[i * 4 + 2] = globe ? z : z + 0.45; o[i * 4 + 3] = c;
		}
		return n;
	}

	/** 一条多段线:近侧用 near、远侧用 far 的浓淡;抬头看时地平以下再淡 */
	curve(pts, color, width, near, far, dash){
		const { ctx, globe } = this, n = this.screen(pts), P = this.xy;
		if(n < 2){ return; }
		ctx.strokeStyle = color; ctx.lineWidth = width;
		if(dash){ ctx.setLineDash(dash); }
		for(let pass = 0; pass < 2; pass += 1){
			const alpha = pass ? near : far;
			if(!alpha){ continue; }
			let pen = false, any = false;
			for(let i = 1; i < n; i += 1){
				const j = i * 4;
				let front = P[j + 2] > 0 && P[j - 2] > 0;
				if(!globe){ if(!front){ pen = false; continue; } front = P[j + 3] > -0.01; }
				if(front !== !!pass){ pen = false; continue; }
				if(!any){ ctx.beginPath(); any = true; }
				if(!pen){ ctx.moveTo(P[j - 4], P[j - 3]); }
				ctx.lineTo(P[j], P[j + 1]);
				pen = true;
			}
			if(any){ ctx.globalAlpha = alpha; ctx.stroke(); }
		}
		if(dash){ ctx.setLineDash([]); }
		ctx.globalAlpha = 1;
	}

	/** 可点的圈:画的同时记下来,点到时才逐段去量 */
	ring(ref, pts, color, width, near, far, dash){
		this.curve(pts, color, width, near, far, dash);
		this.tracks.push({ ref, pts });
	}

	/** 带子:沿着一圈,宽从 b0 到 b1;colorAt(l) → [颜色, 浓淡] 或 null。相邻同色的并成一片,接缝不露 */
	band(m, b0, b1, step, colorAt, shift = 0){
		const { ctx } = this, side = (b)=>{ const pts = this.parallel(m, b, step, shift), n = this.screen(pts), out = []; for(let i = 0; i < n; i += 1){ out.push([this.xy[i * 4], this.xy[i * 4 + 1], this.xy[i * 4 + 2]]); } return out; };
		const lo = side(b0), hi = side(b1);
		let start = null, tone = null;
		const close = (end)=>{
			if(start === null){ return; }
			ctx.beginPath();
			for(let i = start; i <= end; i += 1){ if(i === start){ ctx.moveTo(lo[i][0], lo[i][1]); } else { ctx.lineTo(lo[i][0], lo[i][1]); } }
			for(let i = end; i >= start; i -= 1){ ctx.lineTo(hi[i][0], hi[i][1]); }
			ctx.closePath();
			ctx.fillStyle = tone[0]; ctx.globalAlpha = tone[1]; ctx.fill();
			start = null;
		};
		const count = 360 / step;
		for(let i = 0; i < count; i += 1){
			const front = lo[i][2] > 0 && lo[i + 1][2] > 0 && hi[i][2] > 0 && hi[i + 1][2] > 0, t = front ? colorAt(i * step) : null;
			if(!t || !tone || t[0] !== tone[0] || t[1] !== tone[1]){ close(i); }
			if(t && start === null){ start = i; tone = t; }
			if(!t){ tone = null; }
		}
		close(count);
		ctx.globalAlpha = 1;
	}

	/** 逐度刻度:一度短、五度中、十度长;side = 往纬度增 / 减的哪边 */
	ticks(m, base, side, color, scale = 1, shift = 0){
		const { ctx } = this, inc = this.cam.R > 190 ? 1 : 5, pts = this.shape(m, `t${base}|${side}|${inc}|${scale}|${shift}`, ()=>{
			const out = [];
			for(let a = 0; a < 360; a += inc){
				const len = (a % 10 === 0 ? 1.9 : (a % 5 === 0 ? 1.3 : 0.7)) * scale, l = a + shift;
				out.push(...apply(m, fromSpherical(l, base)), ...apply(m, fromSpherical(l, base + side * len)));
			}
			return Float64Array.from(out);
		}), n = this.screen(pts), P = this.xy, near = this.globe ? 0.04 : 0;
		ctx.strokeStyle = color; ctx.lineWidth = 0.8; ctx.globalAlpha = 0.75;
		ctx.beginPath();
		for(let i = 0; i < n; i += 2){
			const j = i * 4, x = P[j], y = P[j + 1];
			if(P[j + 2] <= near || (!this.globe && P[j + 3] <= 0) || x < -8 || y < -8 || x > this.w + 8 || y > this.h + 8){ continue; }
			ctx.moveTo(x, y); ctx.lineTo(P[j + 4], P[j + 5]);
		}
		ctx.stroke();
		ctx.globalAlpha = 1;
	}

	segment(a, b, color, width, alpha){
		const { ctx } = this;
		ctx.strokeStyle = color; ctx.lineWidth = width; ctx.globalAlpha = alpha;
		ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
		ctx.globalAlpha = 1;
	}

	dot(p, r, color, alpha = 1){
		const { ctx } = this;
		ctx.globalAlpha = alpha; ctx.fillStyle = color;
		ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, TAU); ctx.fill();
		ctx.globalAlpha = 1;
	}

	cross(p, r, color, width = 1.2){
		const { ctx } = this;
		ctx.strokeStyle = color; ctx.lineWidth = width;
		ctx.beginPath(); ctx.moveTo(p[0] - r, p[1]); ctx.lineTo(p[0] + r, p[1]); ctx.moveTo(p[0], p[1] - r); ctx.lineTo(p[0], p[1] + r); ctx.stroke();
	}

	// ---------- 字 ----------
	word(text, p, px, color, pri, o = {}){ this.board.add({ t: text, px: this.px(px), color, bold: o.bold, said: o.said }, [p], { pri, ...o }); }
	number(text, p, px, color, pri, o = {}){ this.board.add({ t: text, px: this.px(px), color, num: true }, [p], { pri, pad: 0.45, ...o }); }

	/** 圈名写在圈上最当眼的一处:近侧、不贴边、离画面中心不太近 */
	ringName(text, at, color, ref){
		let best = null, score = -9;
		for(let t = 0; t < 360; t += 6){
			const v = at(t), p = this.cam.project(v);
			if(!this.seen(p, v) || !this.inside(p, -30)){ continue; }
			const off = Math.hypot(p[0] - this.cam.cx, p[1] - this.cam.cy) / Math.min(this.w, this.h);
			const s = -Math.abs(off - 0.33) - (this.globe && p[2] < 0.25 ? 0.4 : 0) - (this.board.free(p[0] - 24, p[1] - 9, p[0] + 24, p[1] + 9) ? 0 : 0.6);
			if(s > score){ score = s; best = p; }
		}
		if(best){ this.word(text, best, 12, color, 56, { spots: [[0, 0], [0, -1.4], [0, 1.4]], alpha: 0.92, ref }); }
	}

	hit(p, ref, r = 14, pri = 0){ this.hits.push([p[0], p[1], ref, r, pri]); }

	/** 这一点底下是谁:先星点,再字,最后到圈 */
	under(x, y){
		let best = null, near = Infinity;
		this.hits.forEach((h)=>{ const d = Math.hypot(h[0] - x, h[1] - y); if(d < h[3] && d - h[4] < near){ near = d - h[4]; best = h[2]; } });
		if(best && near < 9){ return best; }
		const word = this.board.at(x, y);
		if(word){ return word; }
		if(best){ return best; }
		let ring = null, gap = 6;
		this.tracks.forEach((t)=>{
			const n = this.screen(t.pts), P = this.xy;
			for(let i = 1; i < n; i += 1){
				const j = i * 4;
				if(P[j - 2] <= 0 || P[j + 2] <= 0){ continue; }
				const ax = P[j - 4], ay = P[j - 3], dx = P[j] - ax, dy = P[j + 1] - ay, u = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1), d = Math.hypot(ax + u * dx - x, ay + u * dy - y);
				if(d < gap){ gap = d; ring = t.ref; }
			}
		});
		return ring;
	}
}
export { ABOVE };

/** 两个方向之间的大圆弧 */
export function arcBetween(a, b, step = 3){
	const d = Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1)), n = Math.max(2, Math.round(d / D2R / step)), out = [], s = Math.sin(d) || 1;
	for(let i = 0; i <= n; i += 1){ const t = i / n, x = d < 1e-6 ? 1 - t : Math.sin((1 - t) * d) / s, y = d < 1e-6 ? t : Math.sin(t * d) / s; out.push([a[0] * x + b[0] * y, a[1] * x + b[1] * y, a[2] * x + b[2] * y]); }
	return out;
}
export const gapBetween = (a, b)=>Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1)) / D2R;
