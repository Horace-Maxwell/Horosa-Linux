// 地球仪 · 镜头:从很远处看地球(正射),北永远朝上、东在右。屏幕坐标与经纬度互换、按住拖动、向光标处缩放;
// 另带「摊平」:把球从背面剥开铺成平面图,同一条式子从球连续变到等距图(t = 1 是球,t = 0 是平面)。
// 先把平面卷成筒(经度方向弯 t),同时上下两口往里收:b = t(2 − t) 收得比卷得快,口子早早合上,不会到最后还敞着一个大洞。
//     r = 1 − b(1 − cosφ)   X = r·sin(tλ)/t   Y = φ − b(φ − sinφ)   Z = 1 − (2 − t)(1 − cosφ) + r·(cos(tλ) − 1)/t      λ 从视线中心量起
// t = 1 就是球面坐标,t → 0 就是 X = λ、Y = φ。着色器里的 place() 与这里逐字同式。
import { clamp, wrap180, D2R, R2D, apply, applyT } from '../../planetarium/sky/vec';

export const MIN_ZOOM = 0.8, MAX_ZOOM = 10, MAX_LAT = 85;
export const MERCATOR_LAT = 85.0511287798066;
const mercatorY = (p)=>Math.log(Math.tan(Math.PI / 4 + clamp(p, -MERCATOR_LAT * D2R, MERCATOR_LAT * D2R) / 2));

export class EarthView{
	constructor(){
		this.lon = 0; this.lat = 20; this.zoom = 1;
		this.width = 1; this.height = 1; this.inset = 0;                          // inset:右边被面板盖住的宽度,球挪到剩下的正中
		this.flat = null;                                                        // 摊平中 = { t, mercator, scale, x, y }
		this.refresh();
	}

	resize(w, h){ this.width = Math.max(1, w); this.height = Math.max(1, h); this.refresh(); }

	refresh(){
		const l = this.lon * D2R, p = this.lat * D2R, cl = Math.cos(l), sl = Math.sin(l), cp = Math.cos(p), sp = Math.sin(p);
		this.matrix = [-sl, cl, 0, -sp * cl, -sp * sl, cp, cp * cl, cp * sl, sp];   // 地面 → 镜头:右(东)、上(北)、朝着人
		const free = Math.max(160, this.width - this.inset);
		this.radius = Math.min(free, this.height) * 0.435 * this.zoom;            // 球的半径 = 画面中心每弧度多少像素
		this.cx = free / 2; this.cy = this.height / 2;
	}

	look(lon, lat, zoom){
		this.lon = wrap180(lon); this.lat = clamp(lat, -MAX_LAT, MAX_LAT);
		if(zoom !== undefined){ this.zoom = clamp(zoom, MIN_ZOOM, MAX_ZOOM); }
		this.refresh();
	}

	// 地面方向(单位向量)→ [x, y, 朝着人的分量];分量 ≤ 0 在背面
	toScreen(u){ const v = apply(this.matrix, u); return [this.cx + v[0] * this.radius, this.cy - v[1] * this.radius, v[2]]; }

	// 屏幕上这一点是地球上哪里;在球外 → null
	fromScreen(x, y){
		const a = (x - this.cx) / this.radius, b = (this.cy - y) / this.radius, q = a * a + b * b;
		return q > 1 ? null : applyT(this.matrix, [a, b, Math.sqrt(1 - q)]);
	}

	// 转到让地面上的 u 正好落在屏幕 (x, y) 处(北仍朝上):先定经度,再定纬度,都是闭式解。球外按最近的球边算
	anchor(u, x, y){
		let a = (x - this.cx) / this.radius, b = (this.cy - y) / this.radius;
		const q = Math.hypot(a, b);
		if(q > 0.999){ a *= 0.999 / q; b *= 0.999 / q; }
		const c = Math.sqrt(Math.max(0, 1 - a * a - b * b)), flat = Math.hypot(u[0], u[1]), own = Math.atan2(u[1], u[0]) * R2D;
		const s = clamp(flat > 1e-9 ? a / flat : 0, -1, 1), near = Math.asin(s) * R2D;
		// 两个解:取离现在的朝向近的那个(抓着极点附近往下拖时不会突然翻半圈)
		const turn = [near, 180 - near].map((d)=>wrap180(own - d)).sort((m, n)=>Math.abs(wrap180(m - this.lon)) - Math.abs(wrap180(n - this.lon)))[0];
		const k = flat * Math.cos((own - turn) * D2R);
		this.look(turn, (Math.atan2(u[2], k) - Math.atan2(b, c)) * R2D);
	}

	// 缩放;给了屏幕位置就让那一处的地点留在原地
	zoomTo(zoom, x, y){
		const u = x === undefined ? null : this.fromScreen(x, y);
		this.zoom = clamp(zoom, MIN_ZOOM, MAX_ZOOM);
		this.refresh();
		if(u){ this.anchor(u, x, y); }
	}

	// 着色器要的镜头
	uniforms(){
		const f = this.flat;
		return { lon: this.lon * D2R, lat: this.lat * D2R, t: f ? f.t : 1, mercator: f && f.mercator ? 1 - f.t : 0, scale: f ? f.scale : this.radius, x: f ? f.x : this.cx, y: f ? f.y : this.cy };
	}

	// 摊平途中,经纬度 → 屏幕(与着色器 place() 同式);球面那一头与 toScreen 相同
	place(lat, lon){
		const m = this.uniforms(), t = Math.max(m.t, 1e-5), l = wrap180(lon - this.lon) * D2R, p = lat * D2R, b = t * (2 - t), cp = Math.cos(p), r = 1 - b * (1 - cp);
		const X = r * Math.sin(t * l) / t, Y = p - b * (p - Math.sin(p)), Z = 1 - (2 - t) * (1 - cp) + r * (Math.cos(t * l) - 1) / t, rise = (2 - t) * Math.sin(p);
		let y = Math.cos(m.lat) * Y - Math.sin(m.lat) * Z;
		const facing = (Math.sin(m.lat) * rise + Math.cos(m.lat) * Math.cos(t * l) * r) / Math.max(Math.hypot(r, rise), 1e-9);
		if(m.mercator){ y = y * (1 - m.mercator) + mercatorY(p) * m.mercator; }
		return [m.x + X * m.scale, m.y - y * m.scale, facing];
	}
}
