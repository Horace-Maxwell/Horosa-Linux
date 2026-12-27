// 天文馆 · 视野:朝哪里看、视场多大、屏幕坐标与天球方向互换(与着色器 PROJECT / UNPROJECT 同式)。
import { D2R, R2D, clamp, cross, dot, unit, mul, transpose, apply, applyT, IDENTITY, wrap180 } from './vec';

export const MIN_FOV = 0.004, MAX_FOV = 210;
export const GLOBE_MIN_FOV = 2.5, GLOBE_MAX_FOV = 110;
const HOLD = 0.94;             // 从外面看:离球心不到九成四的地方,按住的那一点一直贴着指针;再往外一像素就是好几度,改按匀速转

// 从外面看与从地面看,画面中心一样大小的两个视场怎么换:穿过天球那一刻用它,天体不忽大忽小
const SPAN = 1.16 / Math.tan(70 * D2R / 4);
export const globeToGround = (fov)=>4 * Math.atan(SPAN / 2 * Math.tan(fov * D2R / 4)) * R2D;
export const groundToGlobe = (fov)=>4 * Math.atan(2 / SPAN * Math.tan(fov * D2R / 4)) * R2D;
// 从外面飞进去看一颗天体:一条不停顿的路。s = 0..1;前一段在球外,转到正对着它并推到最近,后一段在地面上接着推。
// from、to = 折成地面口径的起止视场;turn = 转过去的进度(穿过天球之前已经转完)
export function divePath(from, to, s){
	const a = Math.log(from), b = Math.log(to), g = Math.max(Math.log(globeToGround(GLOBE_MIN_FOV)), b);
	const cross = clamp((a - g) / Math.max(1e-6, a - b), 0.3, 0.8), out = s < cross;
	return { out, fov: Math.exp(out ? a + (g - a) * s / cross : g + (b - g) * (s - cross) / (1 - cross)), turn: Math.min(1, s / cross) };
}

// 视线用「极轴坐标」记:mount = 'horizon'(天顶为极)或 'equator'(天极为极,天球不动、地面转)
export function lookDirection(lon, lat){ const c = Math.cos(lat * D2R); return [c * Math.cos(lon * D2R), c * Math.sin(lon * D2R), Math.sin(lat * D2R)]; }

export class SkyView{
	constructor(){
		this.lon = 90 - 180;       // 朝南
		this.lat = 28;
		this.fov = 70;
		this.mount = 'horizon';
		this.globe = false;
		this.closest = MIN_FOV;    // 最多推近到多小的视场:看着某颗天体时按它的大小定
		this.width = 1; this.height = 1;
		this.base = IDENTITY;      // 极轴坐标 → 地平
		this.refresh();
	}

	resize(w, h){ this.width = Math.max(1, w); this.height = Math.max(1, h); this.refresh(); }

	setBase(eqToHor){ this.base = this.mount === 'equator' && eqToHor ? eqToHor : IDENTITY; this.refresh(); }

	refresh(){
		const l = this.lon * D2R, f = lookDirection(this.lon, this.lat), r = [Math.sin(l), -Math.cos(l), 0], u = cross(r, f);
		this.matrix = mul([...r, ...u, ...f], transpose(this.base));               // 地平 → 视野(右、上、前)
		this.t = this.globe ? this.globeSpan() : Math.tan(this.fov * D2R / 4);
		const small = Math.min(this.width, this.height);
		this.sx = small / this.width / this.t;
		this.sy = small / this.height / this.t;
		this.pxPerRad = small / 2 / (this.globe ? this.t : 2 * this.t);            // 画面中心每弧度多少像素
	}

	globeSpan(){ return SPAN * Math.tan(clamp(this.fov, GLOBE_MIN_FOV, GLOBE_MAX_FOV) * D2R / 4); }

	// 地平方向 → 屏幕像素;看不见(背后)返回 null
	toScreen(h){
		const v = apply(this.matrix, h);
		if(this.globe){ return v[2] < 0 ? null : [(-v[0] * this.sx + 1) * this.width / 2, (1 - v[1] * this.sy) * this.height / 2, v[2]]; }
		if(v[2] < -0.72){ return null; }
		const k = 1 / (1 + v[2]);
		return [(v[0] * k * this.sx + 1) * this.width / 2, (1 - v[1] * k * this.sy) * this.height / 2, v[2]];
	}

	inside(p, pad = 0){ return !!p && p[0] >= -pad && p[1] >= -pad && p[0] <= this.width + pad && p[1] <= this.height + pad; }

	// 屏幕像素 → 地平方向(天球外观点在球外时返回 null)
	fromScreen(x, y){
		const a = (x / this.width * 2 - 1) / this.sx, b = (1 - y / this.height * 2) / this.sy;
		const q = a * a + b * b;
		if(this.globe){ return q > 1 ? null : applyT(this.matrix, [-a, b, Math.sqrt(1 - q)]); }
		return applyT(this.matrix, [2 * a / (1 + q), 2 * b / (1 + q), (1 - q) / (1 + q)]);
	}

	center(){ return [this.matrix[6], this.matrix[7], this.matrix[8]]; }

	// 视野半径(弧度):从画面中心到角上
	radius(){
		if(this.globe){ return Math.PI / 2; }
		const q = Math.hypot(1 / this.sx, 1 / this.sy);
		return Math.min(Math.PI, 2 * Math.atan(q));
	}

	// 让某个地平方向落到视线上
	lookAt(h){ const m = applyT(this.base, h); this.lon = Math.atan2(m[1], m[0]) * R2D; this.lat = Math.asin(clamp(m[2], -1, 1)) * R2D; this.refresh(); }

	// 拖动:按住的那一点跟着指针走
	drag(from, to){
		if(this.globe){ this.dragGlobe(from, to); return; }
		const a = this.fromScreen(from[0], from[1]), b = this.fromScreen(to[0], to[1]);
		if(!a || !b){ this.lon += (from[0] - to[0]) * -0.3; this.lat = clamp(this.lat - (from[1] - to[1]) * 0.3, -90, 90); this.refresh(); return; }
		const p = applyT(this.base, a), q = applyT(this.base, b);
		const dl = wrap180((Math.atan2(p[1], p[0]) - Math.atan2(q[1], q[0])) * R2D), nearPole = Math.min(Math.hypot(p[0], p[1]), Math.hypot(q[0], q[1])) < 0.05;
		this.lon += nearPole ? clamp(dl, -4, 4) : dl;
		this.lat = clamp(this.lat + (Math.asin(clamp(p[2], -1, 1)) - Math.asin(clamp(q[2], -1, 1))) * R2D, -90, 90);
		this.refresh();
	}

	// 从外面看:往哪边拽就往哪边转,按住的那一点留在指针下面(正射投影,直接解出新的朝向)
	dragGlobe(from, to){
		const at = (p)=>[-(p[0] / this.width * 2 - 1) / this.sx, (1 - p[1] / this.height * 2) / this.sy], a = at(from), b = at(to);
		if(Math.hypot(a[0], a[1]) < HOLD && Math.hypot(b[0], b[1]) < HOLD){
			const p = applyT(this.base, applyT(this.matrix, [a[0], a[1], Math.sqrt(1 - a[0] * a[0] - a[1] * a[1])])), c = Math.sqrt(1 - b[0] * b[0] - b[1] * b[1]);
			const s = p[2] / Math.hypot(b[1], c), lat = Math.asin(clamp(s, -1, 1)) - Math.atan2(b[1], c);
			if(Math.abs(s) <= 1 && Math.abs(lat) <= 90 * D2R){
				const lon = Math.atan2(p[1], p[0]) + Math.atan2(b[0], c * Math.cos(lat) - b[1] * Math.sin(lat));
				this.lon += clamp(wrap180(lon * R2D - this.lon), -90, 90);
				this.lat = lat * R2D;
				this.refresh();
				return;
			}
		}
		const k = R2D / this.pxPerRad;
		this.lon -= (to[0] - from[0]) * k;
		this.lat = clamp(this.lat + (to[1] - from[1]) * k, -90, 90);
		this.refresh();
	}

	limits(){ return this.globe ? [GLOBE_MIN_FOV, GLOBE_MAX_FOV] : [this.closest, MAX_FOV]; }

	// 缩放:指针下的那一点不动
	zoomTo(fov, x, y){
		const lim = this.limits(), next = clamp(fov, lim[0], lim[1]);
		if(x === undefined){ this.fov = next; this.refresh(); return; }
		const before = this.fromScreen(x, y);
		this.fov = next;
		this.refresh();
		for(let i = 0; i < 3 && before; i += 1){
			const now = this.toScreen(before);
			if(now && Math.hypot(now[0] - x, now[1] - y) > 0.01){ this.drag([now[0], now[1]], [x, y]); }
		}
	}

	// 某方向处的局部视野坐标(行:右、上、前;立体投影保角,最小旋转把画面中心的坐标架搬过去)
	localFrame(h){
		const v = apply(this.matrix, h), k = 1 / Math.max(1e-6, 1 + v[2]);
		const e = this.globe ? [-1, 0, 0, 0, 1, 0, 0, 0, 1] : [1 - v[0] * v[0] * k, -v[0] * v[1] * k, -v[0], -v[0] * v[1] * k, 1 - v[1] * v[1] * k, -v[1], v[0], v[1], v[2]];
		return mul(e, this.matrix);
	}

	// 角半径(弧度)在该处的屏幕半径(像素)
	radiusPx(h, r){
		const v = apply(this.matrix, h);
		return this.globe ? r * this.pxPerRad : r * this.pxPerRad * 2 / Math.max(1e-4, 1 + v[2]);
	}
}
export { unit, dot };
