// 高刷新率屏幕上一秒出 120 帧。按「每帧挪一点」写的缓动(三维视图的转动余势、自动旋转、标注淡入)要按真实间隔折算,
// 快慢才与 60 帧时一样;只有帧来得比 12 毫秒还密才折算 —— 60 赫兹屏幕、偶尔慢了的帧,系数恒为 1,与从前逐位相同。
const DENSE_MS = 12;

/** 这一帧顶 60 帧制里的几帧(恒 ≤ 1)。 */
export function frameShare(lastMs, nowMs){
	const dt = nowMs - lastMs;
	return lastMs > 0 && dt > 0 && dt < DENSE_MS ? dt * 60 / 1000 : 1;
}

/** 60 帧制里「每帧走剩下的 part」,折算到这一帧该走多少。 */
export function easePart(part, share){
	return share === 1 ? part : 1 - Math.pow(1 - part, share);
}

/** 三维视图每帧推一次轨道控制器:余势与自动旋转按真实间隔走。返回这一帧的系数,供同一帧里的其他缓动用。 */
export function stepOrbits(engine, orbits, part, nowMs){
	const now = nowMs === undefined ? performance.now() : nowMs;
	const share = frameShare(engine._orbitAt || 0, now);
	engine._orbitAt = now;
	if(orbits){
		orbits.dampingFactor = easePart(part, share);
		if(share === 1){ orbits.update(); }else{ orbits.update(share / 60); }
	}
	return share;
}
