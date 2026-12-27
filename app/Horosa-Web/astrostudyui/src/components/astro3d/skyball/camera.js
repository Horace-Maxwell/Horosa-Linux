// 浑天仪 · 镜头:地平方向(东, 北, 天顶)→ 画布坐标,以及反过来。两种看法 —— 站在球外看(正射,近侧半球在前)、站在地上抬头看(球极投影)。
import { mul, applyT, cross, unit, clamp, norm360, D2R, R2D, IDENTITY } from '../../planetarium/sky/vec';

export const GLOBE = 'globe';
export const DOME = 'dome';
export const ZOOM_MIN = 1;
export const ZOOM_MAX = 14;
const FOV_EDGE = Math.tan(40 * D2R);          // 不放大时左右共 160 度
export const FOV_MAX = 160, FOV_MIN = 14;

// 站在球外的镜头姿态:yaw 0 = 从正南往里看,转向东为正;pitch = 从地平抬高多少。行向量:右、上、朝向观者
export function globeMatrix(yaw, pitch){
	const y = yaw * D2R, b = pitch * D2R, cb = Math.cos(b), sb = Math.sin(b), cy = Math.cos(y), sy = Math.sin(y);
	return [cy, sy, 0, -sb * sy, sb * cy, cb, cb * sy, -cb * cy, sb];
}
// 站在地上的镜头姿态:az 自正北顺时针,alt 抬头多高。行向量:右、上、前
export function domeMatrix(az, alt){
	const a = az * D2R, t = alt * D2R, ca = Math.cos(a), sa = Math.sin(a), ct = Math.cos(t), st = Math.sin(t);
	return [ca, -sa, 0, -st * sa, -st * ca, ct, sa * ct, ca * ct, st];
}

// 姿态矩阵 ↔ 四元数(镜头过场用):矩阵一律「行 = 镜头三轴」
export function quaternionOf(m){
	const t = m[0] + m[4] + m[8];
	if(t > 0){ const s = Math.sqrt(t + 1) * 2; return [(m[7] - m[5]) / s, (m[2] - m[6]) / s, (m[3] - m[1]) / s, s / 4]; }
	if(m[0] > m[4] && m[0] > m[8]){ const s = Math.sqrt(1 + m[0] - m[4] - m[8]) * 2; return [s / 4, (m[1] + m[3]) / s, (m[2] + m[6]) / s, (m[7] - m[5]) / s]; }
	if(m[4] > m[8]){ const s = Math.sqrt(1 + m[4] - m[0] - m[8]) * 2; return [(m[1] + m[3]) / s, s / 4, (m[5] + m[7]) / s, (m[2] - m[6]) / s]; }
	const s = Math.sqrt(1 + m[8] - m[0] - m[4]) * 2;
	return [(m[2] + m[6]) / s, (m[5] + m[7]) / s, s / 4, (m[3] - m[1]) / s];
}
export function matrixOf([x, y, z, w]){
	return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
}
export function slerpMatrix(a, b, t){
	const p = quaternionOf(a);
	let q = quaternionOf(b), d = p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3];
	if(d < 0){ q = q.map((x)=>-x); d = -d; }
	let u = 1 - t, v = t;
	if(d < 0.9995){ const th = Math.acos(clamp(d, -1, 1)), s = Math.sin(th); u = Math.sin((1 - t) * th) / s; v = Math.sin(t * th) / s; }
	const r = p.map((x, i)=>x * u + q[i] * v), n = Math.hypot(...r) || 1;
	return matrixOf(r.map((x)=>x / n));
}

export class Camera{
	constructor(){
		this.kind = GLOBE;
		this.w = 0; this.h = 0;
		this.cx = 0; this.cy = 0;
		this.zoom = 1;
		this.base = IDENTITY;            // 哪头朝上:地平坐标 → 以天顶 / 天极 / 黄极为竖轴的架子
		this.yaw = 24; this.pitch = 22;  // 球外看
		this.az = 180; this.alt = 32;    // 抬头看
		this.pose = null;                // 过场中的姿态(整套矩阵),到位后清掉
		this.margin = 44;
		this.refresh();
	}

	setSize(w, h){ this.w = w; this.h = h; this.cx = w / 2; this.cy = h / 2; this.refresh(); }

	// 当前姿态:行 = 画面的右、上、深(球外看 = 朝向观者,抬头看 = 正前方)
	refresh(){
		if(this.pose){ this.m = this.pose; }
		else if(this.kind === GLOBE){ this.m = mul(globeMatrix(this.yaw, this.pitch), this.base); }
		else { this.m = domeMatrix(this.az, this.alt); }
		const half = Math.min(this.h / 2 - Math.min(this.margin, this.h * 0.06), this.w / 2 / 1.17 - 6);              // 左右要留出地平环的宽
		this.R = this.kind === GLOBE ? Math.max(40, half) * this.zoom : this.zoom * (Math.min(this.w, this.h * 1.5) / 2) / (2 * FOV_EDGE);
	}

	// v → out[x, y, 深度]:球外看深度 > 0 = 近侧;抬头看深度 > 0 = 在画面里
	project(v, out){
		const m = this.m, o = out || [0, 0, 0];
		const x = m[0] * v[0] + m[1] * v[1] + m[2] * v[2], y = m[3] * v[0] + m[4] * v[1] + m[5] * v[2], z = m[6] * v[0] + m[7] * v[1] + m[8] * v[2];
		if(this.kind === GLOBE){ o[0] = this.cx + this.R * x; o[1] = this.cy - this.R * y; o[2] = z; return o; }
		const k = 2 / Math.max(0.12, 1 + z) * this.R;
		o[0] = this.cx + k * x; o[1] = this.cy - k * y; o[2] = z + 0.45;
		return o;
	}

	// 画布上一点 → 地平方向;球外看点在球外 = null
	unproject(x, y){
		if(this.kind === GLOBE){
			const a = (x - this.cx) / this.R, b = (this.cy - y) / this.R, d = 1 - a * a - b * b;
			return d < 0 ? null : applyT(this.m, [a, b, Math.sqrt(d)]);
		}
		const a = (x - this.cx) / (2 * this.R), b = (this.cy - y) / (2 * this.R), q = a * a + b * b, z = (1 - q) / (1 + q);
		return applyT(this.m, [a * (1 + z), b * (1 + z), z]);
	}

	// 这一点画得见吗:球外看 = 在近侧;抬头看 = 在画面里且在地平上
	front(p, v){ return this.kind === GLOBE ? p[2] > 0.04 : p[2] > 0 && v[2] > 0; }

	// 拖动:抓着球转 / 抓着天转。转多少按放大倍数收
	drag(dx, dy){
		this.pose = null;
		if(this.kind === GLOBE){
			const k = R2D / this.R;
			this.yaw = norm360(this.yaw - dx * k);
			this.pitch = clamp(this.pitch + dy * k, -90, 90);
		}
		else {
			const k = R2D / (2 * this.R);
			this.az = norm360(this.az - dx * k / Math.max(0.25, Math.cos(this.alt * D2R)));
			this.alt = clamp(this.alt + dy * k, -30, 90);
		}
		this.refresh();
	}

	// 把某个方向摆到画面正中时的姿态参数
	aim(v){
		if(this.kind === GLOBE){ return this.aimGlobe(v); }
		return { az: norm360(Math.atan2(v[0], v[1]) * R2D), alt: clamp(Math.asin(clamp(v[2], -1, 1)) * R2D, -30, 90) };
	}

	// 站在球外时的那一份。竖轴可以是天极 / 黄极(平面盘、侧看 …),地平方向要先换到那副架子里
	aimGlobe(v){
		const b = this.base, t = [b[0] * v[0] + b[1] * v[1] + b[2] * v[2], b[3] * v[0] + b[4] * v[1] + b[5] * v[2], b[6] * v[0] + b[7] * v[1] + b[8] * v[2]];
		return { yaw: norm360(Math.atan2(t[0], -t[1]) * R2D), pitch: clamp(Math.asin(clamp(t[2], -1, 1)) * R2D, -89.9, 89.9) };
	}

	// 抬头看时画面左右一共看得到多少度
	get fov(){ return 4 * Math.atan(FOV_EDGE / this.zoom) * R2D; }
	set fov(deg){ this.zoom = clamp(FOV_EDGE / Math.tan(deg / 4 * D2R), ZOOM_MIN, ZOOM_MAX); this.refresh(); }
}

// 竖轴架子:zenith = 天顶朝上(不转);pole = 北天极;ecliptic = 黄极。传入「该坐标系 → 地平」里的极与零点方向
export function uprightBase(pole, zero){
	const z = unit(pole), y0 = cross(z, zero), y = unit(y0), x = cross(y, z);
	return [x[0], x[1], x[2], y[0], y[1], y[2], z[0], z[1], z[2]];
}
