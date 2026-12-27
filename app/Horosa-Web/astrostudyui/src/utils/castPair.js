// 一张盘与起它所用的参数成对记着。
// 换了一位命主、改了时刻、新盘还在路上时,屏上仍是上一张:这时要写快照(AI 挂载 / 导出 / 存档),
// 题头与签名取的是这张盘自己的参数,不拿刚换上的那一位配上一位的盘。
const PAIRS = new WeakMap();   // 盘对象 → 起盘参数;盘不再被引用时随之回收

// 取到一张盘时记一次;原样返回这张盘
export function rememberCast(result, cast){
	if(result && typeof result === 'object' && cast){ PAIRS.set(result, cast); }
	return result;
}

// 这张盘是用什么参数起的;没记过(存档复原的盘等)→ fallback(可传函数,用到才算)
export function castOf(result, fallback){
	const hit = result && typeof result === 'object' ? PAIRS.get(result) : undefined;
	if(hit){ return hit; }
	return typeof fallback === 'function' ? fallback() : fallback;
}
