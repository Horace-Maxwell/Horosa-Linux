// 天文馆 · 土星七颗大卫星(土卫一至土卫六、土卫八)绕土星的位置。
// 理论:G. Dourneau(1987),按 Meeus《天文算法》第 46 章的写法;角度一律度,距离以土星赤道半径为单位。
// 出来的是相对土星中心的三维偏移,换到 J2000 赤道坐标、天文单位;太阳系里别的天体不参与,所以不要另取星历。
import { D2R, R2D, AU_KM, mul, transpose, apply, scale, rotX, rotZ, precessionFromJ2000 } from './vec';

const sin = (d)=>Math.sin(d * D2R), cos = (d)=>Math.cos(d * D2R), atan2 = (y, x)=>Math.atan2(y, x) * R2D, asin = (x)=>Math.asin(x) * R2D;
const B1950 = 2433282.4235, EPS_B1950 = 23.4457889;
const RING_NODE = 168.8112, RING_TILT = 28.0817;                                 // 土星赤道面(= 环面)对 B1950 黄道的升交点与倾角
const S1 = sin(RING_TILT), C1 = cos(RING_TILT);
// 理论里的距离单位折成千米:用土卫六的平均距离(1221870 千米)定标
const UNIT_KM = 1221870 / 20.216193;

// 黄道(B1950)上的摄动椭圆 → 环面里的经度、半径、倾角、升交点
function onRing(L, p, e, a, node, tilt){
	const M = L - p, e2 = e * e, e3 = e2 * e, e4 = e2 * e2, e5 = e3 * e2;
	const C = ((2 * e - 0.25 * e3 + 0.0520833333 * e5) * sin(M) + (1.25 * e2 - 0.458333333 * e4) * sin(2 * M) + (1.083333333 * e3 - 0.671875 * e5) * sin(3 * M) + 1.072917 * e4 * sin(4 * M) + 1.142708 * e5 * sin(5 * M)) * R2D;
	const g = node - RING_NODE, a1 = sin(tilt) * sin(g), a2 = C1 * sin(tilt) * cos(g) - S1 * cos(tilt), u = atan2(a1, a2), h = C1 * sin(tilt) - S1 * cos(tilt) * cos(g), psi = atan2(S1 * sin(g), h);
	return { lon: L + C + u - g - psi, r: a * (1 - e2) / (1 + e * cos(M + C)), tilt: asin(Math.hypot(a1, a2)), node: RING_NODE + u };
}

// 各卫星在环面里的 { lon, r, tilt, node }。jde = 历书时儒略日(已减光行时)
export function saturnMoonOrbits(jde){
	const t1 = jde - 2411093, t2 = t1 / 365.25, t3 = (jde - 2433282.423) / 365.25 + 1950, t4 = jde - 2411368, t5 = t4 / 365.25, t6 = jde - 2415020, t7 = t6 / 36525, t10 = jde - 2409786, t11 = t10 / 36525;
	const W0 = 5.095 * (t3 - 1866.39), W1 = 74.4 + 32.39 * t2, W2 = 134.3 + 92.62 * t2, W3 = 42 - 0.5118 * t5, W4 = 276.59 + 0.5118 * t5, W5 = 267.2635 + 1222.1136 * t7, W6 = 175.4762 + 1221.5515 * t7, W7 = 2.4891 + 0.002435 * t7, W8 = 113.35 - 0.2597 * t7;
	const e1 = 0.05589 - 0.000346 * t7, out = {};

	{ // 土卫一
		const L = 127.64 + 381.994497 * t1 - 43.57 * sin(W0) - 0.72 * sin(3 * W0) - 0.02144 * sin(5 * W0), M = L - (106.1 + 365.549 * t2), C = 2.18287 * sin(M) + 0.025988 * sin(2 * M) + 0.00043 * sin(3 * M);
		out.Mimas = { lon: L + C, r: 3.06879 / (1 + 0.01905 * cos(M + C)), tilt: 1.563, node: 54.5 - 365.072 * t2 };
	}
	{ // 土卫二
		const L = 200.317 + 262.7319002 * t1 + 0.25667 * sin(W1) + 0.20883 * sin(W2), M = L - (309.107 + 123.44121 * t2), C = 0.55577 * sin(M) + 0.00168 * sin(2 * M);
		out.Enceladus = { lon: L + C, r: 3.94118 / (1 + 0.00485 * cos(M + C)), tilt: 0.0262, node: 348 - 151.95 * t2 };
	}
	out.Tethys = { lon: 285.306 + 190.69791226 * t1 + 2.063 * sin(W0) + 0.03409 * sin(3 * W0) + 0.001015 * sin(5 * W0), r: 4.880998, tilt: 1.0976, node: 111.33 - 72.2441 * t2 };
	{ // 土卫四
		const L = 254.712 + 131.53493193 * t1 - 0.0215 * sin(W1) - 0.01733 * sin(W2), M = L - (174.8 + 30.82 * t2), C = 0.24717 * sin(M) + 0.00033 * sin(2 * M);
		out.Dione = { lon: L + C, r: 6.24871 / (1 + 0.002157 * cos(M + C)), tilt: 0.0139, node: 232 - 30.27 * t2 };
	}
	{ // 土卫五
		const p1 = 342.7 + 10.057 * t2, a1 = 0.000265 * sin(p1) + 0.001 * sin(W4), a2 = 0.000265 * cos(p1) + 0.001 * cos(W4), N = 345 - 10.057 * t2;
		out.Rhea = onRing(359.244 + 79.6900472 * t1 + 0.086754 * sin(N), atan2(a1, a2), Math.hypot(a1, a2), 8.725924, 168.8034 + 0.736936 * sin(N) + 0.041 * sin(W3), 28.0362 + 0.346898 * cos(N) + 0.0193 * cos(W3));
	}
	{ // 土卫六
		const L = 261.1582 + 22.57697855 * t4 + 0.074025 * sin(W3), i1 = 27.45141 + 0.295999 * cos(W3), O1 = 168.66925 + 0.628808 * sin(W3);
		const a1 = sin(W7) * sin(O1 - W8), a2 = cos(W7) * sin(i1) - sin(W7) * cos(i1) * cos(O1 - W8), g0 = 102.8623, psi = atan2(a1, a2), s = Math.hypot(a1, a2);
		let g = W4 - O1 - psi, w = W4;
		for(let n = 0; n < 3; n += 1){ w = W4 + 0.37515 * (sin(2 * g) - sin(2 * g0)); g = w - O1 - psi; }
		const ec = 0.029092 + 0.00019048 * (cos(2 * g) - cos(2 * g0)), q = 2 * (W5 - w), b1 = sin(i1) * sin(O1 - W8), b2 = cos(W7) * sin(i1) * cos(O1 - W8) - sin(W7) * cos(i1), th = atan2(b1, b2) + W8, u = 2 * W5 - 2 * th + psi;
		const h = 0.9375 * ec * ec * sin(q) + 0.1875 * s * s * sin(2 * (W5 - th));
		out.Titan = onRing(L - 0.254744 * (e1 * sin(W6) + 0.75 * e1 * e1 * sin(2 * W6) + h), w + 0.159215 * sin(q), ec + 0.002778797 * ec * cos(q), 20.216193, O1 + 0.031843 * s * sin(u) / sin(i1), i1 + 0.031843 * s * cos(u));
	}
	{ // 土卫八
		const L = 261.1582 + 22.57697855 * t4, w1 = 91.796 + 0.562 * t7, psi = 4.367 - 0.195 * t7, th = 146.819 - 3.198 * t7, phi = 60.47 + 1.521 * t7, big = 205.055 - 2.091 * t7, ec = 0.028298 + 0.001156 * t11, w0 = 352.91 + 11.71 * t11, mu = 76.3852 + 4.53795125 * t10;
		const i1 = 18.4602 + t11 * (-0.9518 + t11 * (-0.072 + t11 * 0.0054)), O1 = 143.198 + t11 * (-3.919 + t11 * (0.116 + t11 * 0.008));
		const l = mu - w0, g = w0 - O1 - psi, g1 = w0 - O1 - phi, ls = W5 - w1, gs = w1 - th, lt = L - W4, gt = W4 - big;
		const u1 = 2 * (l + g - ls - gs), u2 = l + g1 - lt - gt, u3 = l + 2 * (g - ls - gs), u4 = lt + gt - g1, u5 = 2 * (ls + gs), v = l + g1 + lt + gt + phi;
		const a = 58.935028 + 0.004638 * cos(u1) + 0.058222 * cos(u2);
		const e = ec - 0.0014097 * cos(g1 - gt) + 0.0003733 * cos(u5 - 2 * g) + 0.000118 * cos(u3) + 0.0002408 * cos(l) + 0.0002849 * cos(l + u2) + 0.000619 * cos(u4);
		const w = 0.08077 * sin(g1 - gt) + 0.02139 * sin(u5 - 2 * g) - 0.00676 * sin(u3) + 0.0138 * sin(l) + 0.01632 * sin(l + u2) + 0.03547 * sin(u4);
		const lon = mu - 0.04299 * sin(u2) - 0.00789 * sin(u1) - 0.06312 * sin(ls) - 0.00295 * sin(2 * ls) - 0.02231 * sin(u5) + 0.0065 * sin(u5 + psi);
		out.Iapetus = onRing(lon, w0 + w / ec, e, a, O1 + (0.04204 * sin(u5 + psi) + 0.00235 * sin(v) + 0.00358 * sin(u2 + phi)) / sin(i1), i1 + 0.04204 * cos(u5 + psi) + 0.00235 * cos(v) + 0.0036 * cos(u2 + phi));
	}
	return out;
}

// 环面 → B1950 黄道 → B1950 赤道 → J2000 赤道(一次乘好)
const RING_TO_J2000 = mul(transpose(precessionFromJ2000(B1950)), transpose(mul(rotX(RING_TILT), mul(rotZ(RING_NODE), rotX(EPS_B1950)))));
export const SATURN_MOONS = ['Mimas', 'Enceladus', 'Tethys', 'Dione', 'Rhea', 'Titan', 'Iapetus'];

// 一颗卫星在环面坐标里的直角坐标(土星赤道半径为 1):x 指环面升交点
export function ringVector({ lon, r, tilt, node }){
	const u = lon - node, w = node - RING_NODE;
	return [r * (cos(u) * cos(w) - sin(u) * cos(tilt) * sin(w)), r * (sin(u) * cos(w) * cos(tilt) + cos(u) * sin(w)), r * sin(u) * sin(tilt)];
}
// 七颗卫星相对土星中心的偏移(J2000 赤道,天文单位)
export function saturnMoonOffsets(jde){
	const o = saturnMoonOrbits(jde);
	return SATURN_MOONS.map((id)=>({ id, offset: scale(apply(RING_TO_J2000, ringVector(o[id])), UNIT_KM / AU_KM) }));
}
