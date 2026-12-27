// 量化盘各盘面(折叠盘 / 模数盘 / 宇宙图 / 六宫框轮)共用的几何、配色与提示小工具,单一来源。
import * as AstroConst from '../../constants/AstroConst';
import * as AstroText from '../../constants/AstroText';
import { factorLabel } from '../../data/uranianMeanings';

export const TAU = Math.PI * 2;
export const norm360 = (x) => ((x % 360) + 360) % 360;
// 逆时针(0°在正上、度数向左增)，与全站星盘一致(AstroChartCircle.signsBand 用负角=逆时针)。
export const polar = (cx, cy, R, deg) => { const a = deg / 360 * TAU; return [cx - R * Math.sin(a), cy - R * Math.cos(a)]; };
// 字形 hover 名(增强):原名 · 因子义(factorLabel 缺则只剩原名)。
export const glyphTip = (id) => { const n = AstroText.AstroMsgCN[id] || id; const lab = factorLabel(id); return lab && lab !== n ? n + ' · ' + lab : n; };

// 叠盘各层的颜色(盘上字形 / 图例 / 左栏色点 / 右栏标签同一份):本命随正文色,其余取全站语义令牌,亮暗各自成对。
export const RING_TONE = {
	natal: 'var(--horosa-text)',
	transit: 'var(--horosa-jx-xiong)',
	solararc: 'var(--horosa-jade)',
	progressed: 'var(--horosa-hue-brown)',
	syn0: 'var(--horosa-hue-orange)',
	syn1: 'var(--horosa-hue-purple)',
	syn2: 'var(--horosa-series-2)',
	syn3: 'var(--horosa-series-10)',
	composite: 'var(--horosa-gold)',
	davison: 'var(--horosa-series-9)',
};
export const SYN_KEYS = ['syn0', 'syn1', 'syn2', 'syn3'];

// 度数 → 「12°34′」;小数位进到 60 分时进一度
export function degMinText(v){
	const n = Number(v);
	if (!Number.isFinite(n)) return '—';
	const a = Math.abs(n);
	let d = Math.floor(a);
	let m = Math.round((a - d) * 60);
	if (m === 60){ d += 1; m = 0; }
	return `${n < 0 ? '−' : ''}${d}°${m < 10 ? '0' : ''}${m}′`;
}

// 指针所指的盘上位置 → 实际黄道上是哪几个座的同一度。盘基是 30 的整数倍时,折回去的各处座内度数相同
// (90° 盘上的 12°34′ = 白羊 / 巨蟹 / 天秤 / 摩羯各 12°34′);其余盘基各处座内度数不一,只报盘上度数。
export function dialPosition(cursorLon, base, truePosition){
	const lon = norm360(cursorLon);
	if (truePosition) return { deg: lon % 30, signs: [AstroConst.LIST_SIGNS[Math.floor(lon / 30) % 12]], dial: lon % base };
	const dial = lon % base;
	const whole = Math.abs(base / 30 - Math.round(base / 30)) < 1e-9 && base >= 60;
	if (!whole) return { deg: dial, signs: [], dial };
	const signs = [];
	for (let at = dial; at < 360 - 1e-9; at += base) signs.push(AstroConst.LIST_SIGNS[Math.floor(at / 30) % 12]);
	return { deg: dial % 30, signs, dial };
}

// 刻度步长:大刻度 6–12 条、取整齐的数;中刻度减半,小刻度十等分(放不下再减)
export function dialSteps(base){
	if (base >= 300) return { major: 30, mid: 10, minor: 1 };
	const nice = [0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10, 15, 20, 30];
	const major = nice.find((s) => base / s <= 12) || 30;
	return { major, mid: major / 2, minor: major / 10 };
}
export const tickText = (v) => (Math.abs(v - Math.round(v)) < 1e-6 ? `${Math.round(v)}` : `${Number(v.toFixed(2))}`);
