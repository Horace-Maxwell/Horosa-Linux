// 天文馆 · 太阳系天体:大小、扁率、自转轴与自转角(IAU 自转要素工作组 2015 报告)、木星四大卫星(Meeus《天文算法》第 44 章低精度法)、观测地修正。
import { D2R, R2D, AU_KM, J2000, LIGHT_AU_PER_DAY, mul, rotX, rotZ, apply, applyT, unit, cross, dot, len, sub, scale, add, fromSpherical, clamp } from './vec';

// 赤道半径(千米)与扁率
export const BODY_SIZE = {
	Sun: [695700, 0], Moon: [1737.4, 0], Mercury: [2440.5, 0], Venus: [6051.8, 0], Mars: [3396.2, 0.00589], Jupiter: [71492, 0.06487], Saturn: [60268, 0.09796],
	Uranus: [25559, 0.02293], Neptune: [24764, 0.01708], Pluto: [1188.3, 0], Ceres: [469.7, 0], Pallas: [256, 0], Juno: [123, 0], Vesta: [262.7, 0],
	Io: [1821.6, 0], Europa: [1560.8, 0], Ganymede: [2631.2, 0], Callisto: [2410.3, 0],
	Mimas: [198.2, 0], Enceladus: [252.1, 0], Tethys: [531, 0], Dione: [561.4, 0], Rhea: [763.5, 0], Titan: [2575, 0], Iapetus: [734.3, 0],
};
// 土星环 B 环内缘到 A 环外缘的贴图范围(以土星赤道半径为 1)
export const SATURN_RING = [74500 / 60268, 140220 / 60268];

const sin = (d)=>Math.sin(d * D2R), cos = (d)=>Math.cos(d * D2R);

// 自转轴赤经 / 赤纬与本初子午线角 W(度);d = 历书时距 J2000 的天数,已减光行时
export function rotationElements(id, d){
	const t = d / 36525;
	switch(id){
	case 'Sun': return [286.13, 63.87, 84.176 + 14.1844 * d];
	case 'Mercury': return [281.0103 - 0.0328 * t, 61.4155 - 0.0049 * t, 329.5988 + 6.1385108 * d];
	case 'Venus': return [272.76, 67.16, 160.2 - 1.4813688 * d];
	case 'Mars': return [317.68143 - 0.1061 * t, 52.8865 - 0.0609 * t, 176.63 + 350.89198226 * d];
	case 'Jupiter': return [268.056595 - 0.006499 * t, 64.495303 + 0.002413 * t, 43.3 + 870.27 * d];   // 第二系(大红斑所在的云带)
	case 'Saturn': return [40.589 - 0.036 * t, 83.537 - 0.004 * t, 38.9 + 810.7939024 * d];
	case 'Uranus': return [257.311, -15.175, 203.81 - 501.1600928 * d];
	case 'Neptune': { const n = 357.85 + 52.316 * t; return [299.36 + 0.7 * sin(n), 43.46 - 0.51 * cos(n), 249.978 + 541.1397757 * d - 0.48 * sin(n)]; }
	case 'Pluto': return [132.993, -6.163, 302.695 + 56.3625225 * d];
	case 'Io': return [268.056595, 64.495303, 200.39 + 203.4889538 * d];
	case 'Europa': return [268.08, 64.51, 36.022 + 101.3747235 * d];
	case 'Ganymede': return [268.2, 64.57, 44.064 + 50.3176081 * d];
	case 'Callisto': return [268.72, 64.83, 259.51 + 21.5710715 * d];
	case 'Mimas': { const a = 177.4 - 36505.5 * t, b = 316.45 + 506.2 * t; return [40.66 - 0.036 * t + 13.56 * sin(a), 83.52 - 0.004 * t - 1.53 * cos(a), 333.46 + 381.994555 * d - 13.48 * sin(a) - 44.85 * sin(b)]; }
	case 'Enceladus': return [40.66 - 0.036 * t, 83.52 - 0.004 * t, 6.32 + 262.7318996 * d];
	case 'Tethys': { const a = 300 - 7225.9 * t, b = 316.45 + 506.2 * t; return [40.66 - 0.036 * t + 9.66 * sin(a), 83.52 - 0.004 * t - 1.09 * cos(a), 8.95 + 190.6979085 * d - 9.6 * sin(a) + 2.23 * sin(b)]; }
	case 'Dione': return [40.66 - 0.036 * t, 83.52 - 0.004 * t, 357.6 + 131.5349316 * d];
	case 'Rhea': { const a = 345.2 - 1016.3 * t; return [40.38 - 0.036 * t + 3.1 * sin(a), 83.55 - 0.004 * t - 0.35 * cos(a), 235.16 + 79.6900478 * d - 3.08 * sin(a)]; }
	case 'Titan': return [39.4827, 83.4279, 186.5855 + 22.5769768 * d];
	case 'Iapetus': return [318.16 - 3.949 * t, 75.03 - 1.143 * t, 355.2 + 4.5379572 * d];
	case 'Moon': {
		const e = [125.045 - 0.0529921 * d, 250.089 - 0.1059842 * d, 260.008 + 13.0120009 * d, 176.625 + 13.3407154 * d, 357.529 + 0.9856003 * d, 311.589 + 26.4057084 * d,
			134.963 + 13.064993 * d, 276.617 + 0.3287146 * d, 34.226 + 1.7484877 * d, 15.134 - 0.1589763 * d, 119.743 + 0.0036096 * d, 239.961 + 0.1643573 * d, 25.053 + 12.9590088 * d];
		const S = e.map(sin), C = e.map(cos);
		return [
			269.9949 + 0.0031 * t - 3.8787 * S[0] - 0.1204 * S[1] + 0.07 * S[2] - 0.0172 * S[3] + 0.0072 * S[5] - 0.0052 * S[9] + 0.0043 * S[12],
			66.5392 + 0.013 * t + 1.5419 * C[0] + 0.0239 * C[1] - 0.0278 * C[2] + 0.0068 * C[3] - 0.0029 * C[5] + 0.0009 * C[6] + 0.0008 * C[9] - 0.0009 * C[12],
			38.3213 + 13.17635815 * d - 1.4e-12 * d * d + 3.561 * S[0] + 0.1208 * S[1] - 0.0642 * S[2] + 0.0158 * S[3] + 0.0252 * S[4] - 0.0066 * S[5] - 0.0047 * S[6]
				- 0.0046 * S[7] + 0.0028 * S[8] + 0.0052 * S[9] + 0.004 * S[10] + 0.0019 * S[11] - 0.0044 * S[12],
		];
	}
	default: return [0, 90, 0];
	}
}
// J2000 赤道 → 天体固连坐标(x 指本初子午线,z 指北极)
export function bodyFrame(id, jdTT, distAu){
	const [ra, dec, w] = rotationElements(id, jdTT - J2000 - (distAu || 0) / LIGHT_AU_PER_DAY);
	return mul(rotZ(w), mul(rotX(90 - dec), rotZ(90 + ra)));
}

// 观测地在当日赤道坐标里的位置(天文单位);WGS84 椭球
export function observerVector(latDeg, lstDeg, heightM){
	const f = 1 / 298.257223563, a = 6378.137, s = sin(latDeg), c = cos(latDeg);
	const C = 1 / Math.sqrt(c * c + (1 - f) * (1 - f) * s * s), S = (1 - f) * (1 - f) * C, h = (heightM || 0) / 1000;
	return [(a * C + h) * c * cos(lstDeg) / AU_KM, (a * C + h) * c * sin(lstDeg) / AU_KM, (a * S + h) * s / AU_KM];
}

// 木星四大卫星相对木星中心的位置(以木星赤道半径为 1):x 向西为正、y 向北为正、front = 在木星前面
export function galileanOffsets(jdTT){
	const d = jdTT - J2000;
	const V = 172.74 + 0.00111588 * d, M = 357.529 + 0.9856003 * d, N = 20.02 + 0.0830853 * d + 0.329 * sin(V), J = 66.115 + 0.9025179 * d - 0.329 * sin(V);
	const A = 1.915 * sin(M) + 0.02 * sin(2 * M), B = 5.555 * sin(N) + 0.168 * sin(2 * N), K = J + A - B;
	const R = 1.00014 - 0.01671 * cos(M) - 0.00014 * cos(2 * M), r = 5.20872 - 0.25208 * cos(N) - 0.00611 * cos(2 * N);
	const delta = Math.sqrt(r * r + R * R - 2 * r * R * cos(K));
	const psi = Math.asin(clamp(R / delta * sin(K), -1, 1)) * R2D;
	const lam = 34.35 + 0.083091 * d + 0.329 * sin(V) + B;
	const DS = 3.12 * sin(lam + 42.8), DE = DS - 2.22 * sin(psi) * cos(lam + 22) - 1.3 * (r - delta) / delta * sin(lam - 100.5);
	const td = d - delta / 173;
	const u = [163.8069 + 203.4058646 * td, 358.414 + 101.2916335 * td, 5.7176 + 50.234518 * td, 224.8092 + 21.48798 * td].map((x)=>x + psi - B);
	const G = 331.18 + 50.310482 * td, H = 87.45 + 21.569231 * td;
	const u12 = 2 * (u[0] - u[1]), u23 = 2 * (u[1] - u[2]);
	const uc = [u[0] + 0.473 * sin(u12), u[1] + 1.065 * sin(u23), u[2] + 0.165 * sin(G), u[3] + 0.843 * sin(H)];
	const rr = [5.9057 - 0.0244 * cos(u12), 9.3966 - 0.0882 * cos(u23), 14.9883 - 0.0216 * cos(G), 26.3627 - 0.1939 * cos(H)];
	return ['Io', 'Europa', 'Ganymede', 'Callisto'].map((id, i)=>({ id, x: rr[i] * sin(uc[i]), y: -rr[i] * cos(uc[i]) * sin(DE), z: rr[i] * cos(uc[i]) * cos(DE), front: cos(uc[i]) > 0 }));
}
// 四大卫星的方向(地心或观测地看木星的位置向量 jup,J2000,天文单位)
export function galileanVectors(jup, jdTT){
	const [ra, dec] = rotationElements('Jupiter', jdTT - J2000);
	const pole = fromSpherical(ra, dec), toJ = unit(jup);
	const north = unit(sub(pole, scale(toJ, dot(pole, toJ)))), east = cross(north, toJ), k = BODY_SIZE.Jupiter[0] / AU_KM;
	// 从地球朝木星看出去,天球上的东 = 北 × 视线方向
	return galileanOffsets(jdTT).map((s)=>({ id: s.id, front: s.front, pos: add(jup, add(scale(east, -s.x * k), add(scale(north, s.y * k), scale(toJ, -s.z * k)))) }));
}

// 卫星是不是在它的行星背后(看不见):视线从观测地穿过行星的扁球。planet、moon = 观测地看出去的位置(J2000)
export function isBehind(id, planet, moon, jdTT){
	const off = sub(moon, planet), look = unit(moon);
	if(dot(off, look) <= 0){ return false; }
	const [ra, dec] = rotationElements(id, jdTT - J2000), pole = fromSpherical(ra, dec), k = 1 / (1 - BODY_SIZE[id][1]) - 1;
	// 沿自转轴拉长成正球,再看视线离球心多远
	const round = (v)=>add(v, scale(pole, dot(v, pole) * k)), p = round(off), d = unit(round(look));
	return len(sub(p, scale(d, dot(p, d)))) * AU_KM < BODY_SIZE[id][0];
}

// 一颗天体这一刻看上去的样子:视直径、相位、距离、与太阳的角距
export function appearance(id, pos, sunPos){
	const dist = len(pos), R = BODY_SIZE[id] ? BODY_SIZE[id][0] : 0;
	const toSun = sub(sunPos, pos), i = id === 'Sun' ? 0 : Math.acos(clamp(-dot(unit(toSun), unit(pos)), -1, 1));
	const elong = id === 'Sun' ? 0 : Math.atan2(len(cross(pos, sunPos)), dot(pos, sunPos));
	return { dist, sunDist: len(toSun), radius: Math.asin(clamp(R / AU_KM / dist, 0, 1)), phaseAngle: i * R2D, lit: (1 + Math.cos(i)) / 2, elongation: elong * R2D };
}

// 两个圆面(角半径 a、b,心距 s)里 a 被 b 遮住的面积比例
export function obscuration(a, b, s){
	if(s >= a + b){ return 0; }
	if(s <= Math.abs(b - a)){ return b >= a ? 1 : (b * b) / (a * a); }
	const p = Math.acos(clamp((s * s + a * a - b * b) / (2 * s * a), -1, 1)), q = Math.acos(clamp((s * s + b * b - a * a) / (2 * s * b), -1, 1));
	const area = a * a * p + b * b * q - 0.5 * Math.sqrt(Math.max(0, (-s + a + b) * (s + a - b) * (s - a + b) * (s + a + b)));
	return area / (Math.PI * a * a);
}

// 地影在月球距离处的截面半径(千米;本影 / 半影,按惯例把地球半径放大 1/50 计入大气)
export function earthShadowRadii(moonDistAu, sunDistAu){
	const pm = 6378.137 / (moonDistAu * AU_KM), ps = 6378.137 / (sunDistAu * AU_KM), ss = BODY_SIZE.Sun[0] / (sunDistAu * AU_KM), k = moonDistAu * AU_KM * 1.02;
	return { umbra: (0.99834 * pm + ps - ss) * k, penumbra: (0.99834 * pm + ps + ss) * k };
}
export { apply, applyT };
