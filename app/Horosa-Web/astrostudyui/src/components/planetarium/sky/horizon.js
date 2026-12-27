// 天文馆 · 地面的轮廓:四层山林,从远到近 —— 远山、近岭、林坡、树。方位一圈 16384 个点,每点四个高度(弧度)。
// 轮廓是算出来的一圈数据,不是照片:放多大边都利落;种子固定,每次打开都是同一片山。
// 前四行是实景,后四行是抹匀了的同一圈,给水里的倒影用:倒影若和岸上一样利落,上下对称的树尖看着像一段声波。
export const RIDGE_WIDTH = 4096, RIDGE_ROWS = 8, RIDGE_COUNT = RIDGE_WIDTH * 4;
const D = Math.PI / 180;

function randomFrom(seed){
	let a = seed >>> 0;
	return ()=>{ a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// 绕一圈接得上的起伏:period 段,段内平滑过渡,值在 0–1
function wave(period, rnd){
	const v = Array.from({ length: period }, rnd);
	return (x)=>{ const p = x * period, i = Math.floor(p), f = p - i, s = f * f * f * (f * (f * 6 - 15) + 10); return v[i % period] * (1 - s) + v[(i + 1) % period] * s; };
}

// 山脊线:大段起伏里取尖(1 − |2v − 1|),越细的层次越弱,而且只在高处才碎 —— 山谷圆、山脊利
function range(rnd, { low, high, first, octaves, rough }){
	const layers = Array.from({ length: octaves }, (_, k)=>wave(Math.round(first * 2.13 ** k), rnd)), swell = wave(5, rnd);
	return (x)=>{
		let sum = 0, amp = 1, total = 0, carry = 1;
		for(let k = 0; k < octaves; k += 1){
			const v = 1 - Math.abs(2 * layers[k](x) - 1), ridge = v * v;
			sum += ridge * amp * carry; total += amp;
			carry = Math.min(1, Math.max(0.15, ridge * 1.6));
			amp *= rough;
		}
		return (low + (high - low) * Math.min(1, sum / total * 1.55)) * (0.42 + 0.58 * swell(x));
	};
}

// 一棵针叶树:从尖顶往下一层层枝,两边略有参差;写成「这一方位有多高」
function plant(out, at, height, spread, rnd){
	const n = Math.ceil(spread / 360 * RIDGE_COUNT * 1.1), tiers = 6 + Math.floor(rnd() * 5), lean = (rnd() - 0.5) * 0.12, seed = rnd() * 9;
	for(let i = -n; i <= n; i += 1){
		const u = Math.abs(i / n * 1.1 + lean * (i > 0 ? 1 : -1));
		if(u >= 1){ continue; }
		const body = 1 - u ** 0.86, step = (body * tiers + seed) % 1, h = height * Math.max(0, body - (step < 0.55 ? 0 : (step - 0.55) * 0.42 / tiers * 2.4) - 0.035 * Math.abs(Math.sin(i * 1.7 + seed)));
		const k = (((at + i) % RIDGE_COUNT) + RIDGE_COUNT) % RIDGE_COUNT;
		if(h > out[k]){ out[k] = h; }
	}
}

export function buildRidges(){
	const data = new Float32Array(RIDGE_WIDTH * RIDGE_ROWS * 4);
	const far = range(randomFrom(11), { low: 0.7, high: 5.4, first: 7, octaves: 7, rough: 0.5 });
	const mid = range(randomFrom(29), { low: 0.3, high: 3.0, first: 9, octaves: 7, rough: 0.46 });
	const r3 = randomFrom(47), hill = [wave(6, r3), wave(15, r3), wave(37, r3)], r4 = randomFrom(83), lawn = [wave(7, r4), wave(19, r4)], groves = [wave(11, r4), wave(29, r4)];
	const slope = (x)=>0.12 + 1.15 * (hill[0](x) * 0.6 + hill[1](x) * 0.28 + hill[2](x) * 0.12), field = (x)=>-0.95 + 0.62 * (lawn[0](x) * 0.7 + lawn[1](x) * 0.3);
	const wood = new Float32Array(RIDGE_COUNT), trees = new Float32Array(RIDGE_COUNT);
	// 林坡:密密一层树梢
	for(let i = 0; i < RIDGE_COUNT; i += 3 + Math.floor(r3() * 5)){ plant(wood, i, 0.10 + 0.17 * r3() ** 1.6, 0.05 + 0.05 * r3(), r3); }
	// 近处:一丛一丛,丛与丛之间空着,天际才开阔
	for(let i = 0; i < RIDGE_COUNT; i += 4 + Math.floor(r4() * 9)){
		const x = i / RIDGE_COUNT, dense = Math.max(0, groves[0](x) * 0.72 + groves[1](x) * 0.28 - 0.46) * 2;
		if(r4() > dense * 1.6){ continue; }
		const h = 0.42 + (0.35 + 1.05 * dense) * r4() ** 1.1;
		plant(trees, i, h, h * (0.2 + 0.07 * r4()), r4);
	}
	for(let i = 0; i < RIDGE_COUNT; i += 1){
		const x = i / RIDGE_COUNT;
		data[i * 4] = far(x) * D;
		data[i * 4 + 1] = mid(x) * D;
		data[i * 4 + 2] = (slope(x) + wood[i]) * D;
		data[i * 4 + 3] = (field(x) + trees[i]) * D;
	}
	blurInto(data, 1.1);
	return data;
}
// 抹匀:左右各 deg 度的滑动平均,走两遍
function blurInto(data, deg){
	const r = Math.round(deg / 360 * RIDGE_COUNT), at = (i)=>((i % RIDGE_COUNT) + RIDGE_COUNT) % RIDGE_COUNT;
	for(let c = 0; c < 4; c += 1){
		let from = Float32Array.from({ length: RIDGE_COUNT }, (_, i)=>data[i * 4 + c]);
		for(let pass = 0; pass < 2; pass += 1){
			const to = new Float32Array(RIDGE_COUNT);
			let sum = 0;
			for(let i = -r; i <= r; i += 1){ sum += from[at(i)]; }
			for(let i = 0; i < RIDGE_COUNT; i += 1){ to[i] = sum / (2 * r + 1); sum += from[at(i + r + 1)] - from[at(i - r)]; }
			from = to;
		}
		for(let i = 0; i < RIDGE_COUNT; i += 1){ data[(RIDGE_COUNT + i) * 4 + c] = from[i]; }
	}
}
let kept = null;
export function ridges(){ if(!kept){ kept = buildRidges(); } return kept; }
