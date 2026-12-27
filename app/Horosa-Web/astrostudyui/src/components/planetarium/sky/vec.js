// 天文馆 · 向量、旋转矩阵与坐标系。矩阵一律 9 个数、行优先;方向一律单位向量。
// 坐标系:J2000 赤道 → 当日真赤道(岁差 + 章动)→ 地平(x 东、y 北、z 天顶)→ 视野(x 右、y 上、z 前)。
export const D2R = Math.PI / 180;
export const R2D = 180 / Math.PI;
export const AU_KM = 149597870.7;
export const LIGHT_AU_PER_DAY = 173.144632674;
export const J2000 = 2451545;

export const norm360 = (d)=>((d % 360) + 360) % 360;
export const wrap180 = (d)=>norm360(d + 180) - 180;
export const clamp = (v, lo, hi)=>(v < lo ? lo : (v > hi ? hi : v));

export const dot = (a, b)=>a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b)=>[a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const sub = (a, b)=>[a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a, b)=>[a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const scale = (a, k)=>[a[0] * k, a[1] * k, a[2] * k];
export const len = (a)=>Math.hypot(a[0], a[1], a[2]);
export const unit = (a)=>{ const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
// 夹角(弧度):atan2 形式,极小角也不丢精度
export const angleBetween = (a, b)=>Math.atan2(len(cross(a, b)), dot(a, b));

export function mul(a, b){
	const o = new Array(9);
	for(let r = 0; r < 3; r += 1){
		for(let c = 0; c < 3; c += 1){ o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]; }
	}
	return o;
}
export const transpose = (m)=>[m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
export const apply = (m, v)=>[m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
export const applyT = (m, v)=>[m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];
export const IDENTITY = Object.freeze([1, 0, 0, 0, 1, 0, 0, 0, 1]);

// 坐标轴旋转(把同一个方向换到转过 deg 的坐标系里)
export function rotX(deg){ const c = Math.cos(deg * D2R), s = Math.sin(deg * D2R); return [1, 0, 0, 0, c, s, 0, -s, c]; }
export function rotZ(deg){ const c = Math.cos(deg * D2R), s = Math.sin(deg * D2R); return [c, s, 0, -s, c, 0, 0, 0, 1]; }

export function fromSpherical(lonDeg, latDeg){
	const a = lonDeg * D2R, d = latDeg * D2R, c = Math.cos(d);
	return [c * Math.cos(a), c * Math.sin(a), Math.sin(d)];
}
export function toSpherical(v){
	return [norm360(Math.atan2(v[1], v[0]) * R2D), Math.atan2(v[2], Math.hypot(v[0], v[1])) * R2D];
}

// 当日赤道 → 地平
export function equatorToHorizon(lstDeg, latDeg){
	const c = Math.cos(lstDeg * D2R), s = Math.sin(lstDeg * D2R), sp = Math.sin(latDeg * D2R), cp = Math.cos(latDeg * D2R);
	return [-s, c, 0, -sp * c, -sp * s, cp, cp * c, cp * s, sp];
}
// 地平向量 ↔ 方位(自正北顺时针)/ 高度
export const horizonAngles = (v)=>[norm360(Math.atan2(v[0], v[1]) * R2D), Math.atan2(v[2], Math.hypot(v[0], v[1])) * R2D];
export function fromHorizon(azDeg, altDeg){
	const a = azDeg * D2R, h = altDeg * D2R, c = Math.cos(h);
	return [c * Math.sin(a), c * Math.cos(a), Math.sin(h)];
}

// J2000 赤道 → 银道(Hipparcos 星表第一卷 1.5.3 的矩阵)
export const J2000_TO_GALACTIC = Object.freeze([
	-0.0548755604162154, -0.8734370902348850, -0.4838350155487132,
	0.4941094278755837, -0.4448296299600112, 0.7469822444972189,
	-0.8676661490190047, -0.1980763734312015, 0.4559837761750669,
]);

// J2000 → 某儒略日平赤道的岁差(IAU 1976;星座边界定在 B1875,只用它换过去)
export function precessionFromJ2000(jd){
	const t = (jd - J2000) / 36525;
	const zeta = (2306.2181 + (0.30188 + 0.017998 * t) * t) * t / 3600;
	const z = (2306.2181 + (1.09468 + 0.018203 * t) * t) * t / 3600;
	const th = (2004.3109 - (0.42665 + 0.041833 * t) * t) * t / 3600;
	const rotY = [Math.cos(th * D2R), 0, -Math.sin(th * D2R), 0, 1, 0, Math.sin(th * D2R), 0, Math.cos(th * D2R)];
	return mul(rotZ(-z), mul(rotY, rotZ(-zeta)));
}
const TO_B1875 = precessionFromJ2000(2405889.258550475);
// J2000 方向落在哪个星座(国际天文学联合会天区划分,B1875 分界);spans 按赤纬从北到南
export function constellationAt(v, spans){
	const [ra, dec] = toSpherical(apply(TO_B1875, v));
	const h = ra / 15;
	for(let i = 0; i < spans.length; i += 1){
		const s = spans[i];
		if(dec >= s[2] && h >= s[0] && h < s[1]){ return s[3]; }
	}
	return 'Oct';
}

// 大气折射(度)。Sæmundsson 式,标准气压气温;地平以下逐渐收到 0,画面在地平线上不跳。
// 与着色器里的 refraction() 必须逐字同式。
export function refractionDeg(trueAltDeg){
	const h = trueAltDeg < -1 ? -1 : trueAltDeg;
	const r = 1.02 / Math.tan((h + 10.3 / (h + 5.11)) * D2R) / 60 * (1010 / 1010) * (283 / 288);
	return trueAltDeg < -1 ? r * clamp((trueAltDeg + 6) / 5, 0, 1) : Math.max(0, r);
}
export function refractVector(v){
	const up = clamp(v[2], -1, 1);
	const h = Math.asin(up);
	const r = refractionDeg(h * R2D) * D2R;
	if(!r){ return v; }
	const c = Math.cos(h), k = c > 1e-9 ? Math.cos(h + r) / c : 1;
	return [v[0] * k, v[1] * k, Math.sin(h + r)];
}
// 视高度 → 真高度
export function unrefractVector(v){
	const seen = Math.asin(clamp(v[2], -1, 1)) * R2D;
	let h = seen;
	for(let i = 0; i < 8; i += 1){ h = seen - refractionDeg(h); }
	const c = Math.cos(seen * D2R), k = c > 1e-9 ? Math.cos(h * D2R) / c : 1;
	return [v[0] * k, v[1] * k, Math.sin(h * D2R)];
}
