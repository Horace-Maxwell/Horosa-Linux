// 请求优先级车道 · 前端侧标记单源。
// 后端(排盘引擎)对带 X-Horosa-Priority: prefetch 的请求只做一件事:排在正在等待的用户请求之后再拿计算锁;
// 不改任何计算 / 输出。哪些请求算「后台」:
//   ① 步进预取作用域内同步起调的请求(stepPrefetch.isInPrefetchScope);
//   ② 空闲预热队列执行任务的同步阶段(idleWarmQueue 经 runInBackgroundScope 包住 task());
//   ③ 调用方显式 options.priority === 'prefetch'。
// 三者之外一律前台 = 旧行为。kill-switch:horosa.perf.requestPriorityLane(关=永不加头)。
import { flagEnabled } from './perfFlags';

export const PRIORITY_HEADER = 'X-Horosa-Priority';
let backgroundDepth = 0;
let scopeOwner = null;                  // 这一段是替谁跑的(收起的页签);预取 / 预热没有主
const owned = new WeakMap();            // 主 → { n: 名下在途请求数, loud: 其中不带 silent 的, idle: 后者清零时叫一次 }

export function runInBackgroundScope(fn, owner){
	const before = scopeOwner;
	backgroundDepth += 1;
	if(owner){ scopeOwner = owner; }
	try{
		return fn();
	}finally{
		backgroundDepth -= 1;
		scopeOwner = before;
	}
}

/** 把一个后台请求记到当前这一段的主名下;原样返回同一个 promise。silent = 页面自己有进度提示的那种。 */
export function trackOwnedRequest(promise, silent){
	const owner = scopeOwner;
	if(!owner || !promise || typeof promise.then !== 'function'){ return promise; }
	const rec = owned.get(owner) || { n: 0, loud: 0, idle: null };
	const loud = silent ? 0 : 1;
	owned.set(owner, rec);
	rec.n += 1;
	rec.loud += loud;
	const done = ()=>{
		rec.n -= 1;
		rec.loud -= loud;
		if(rec.loud === 0 && rec.idle){ const fn = rec.idle; rec.idle = null; fn(); }
	};
	promise.then(done, done);
	return promise;
}

/** 这个主名下还有没有没回来的后台请求。 */
export function ownedRequestsInFlight(owner){ const rec = owned.get(owner); return rec ? rec.n : 0; }

/** 名下要点亮「更新中…」的请求还有在途的 → 记下 fn(全部回来时叫一次,后设的顶掉前一个)并返回 true;没有 = false。 */
export function onOwnedIdle(owner, fn){
	const rec = owned.get(owner);
	if(!rec || !rec.loud){ return false; }
	rec.idle = fn;
	return true;
}

export function isInBackgroundScope(){
	return backgroundDepth > 0;
}

/**
 * 把「此刻算不算后台」带过 setTimeout / await:返回的函数执行时,同步起调的请求与现在同一判定。
 * 前台此刻调用 = 原样返回 fn。隐藏页签补齐时推迟一拍的取数、取完一个再取下一个的后续请求都要经它,
 * 否则后半程会被当成用户在等的请求:「更新中…」又亮一次,还排到眼前这页的前面。
 */
export function keepRequestScope(fn){
	const owner = scopeOwner;
	return backgroundDepth > 0 ? (...args)=>runInBackgroundScope(()=>fn(...args), owner) : fn;
}

/** 已打过后台头的请求(收起页签补齐 / 预取 / 预热)。 */
export function isTaggedBackground(options){
	return !!(options && options.headers && options.headers[PRIORITY_HEADER]);
}

export function requestPriorityLaneEnabled(){
	return flagEnabled('horosa.perf.requestPriorityLane');
}

/** 这次请求算不算后台(判据同打头那一处;与优先级头的开关无关)。必须在发起请求的同步段里判。 */
export function isBackgroundRequest(options, inPrefetchScope){
	return !!((options && options.priority === 'prefetch') || inPrefetchScope || backgroundDepth > 0);
}

/** 给 fetch options 打优先级头(返回新对象;非后台 / 开关关 = 原样返回)。 */
export function tagRequestPriority(options, inPrefetchScope){
	if(!requestPriorityLaneEnabled()){
		// 显式 priority:'prefetch' 是本模块的内部约定,不是 fetch 的 RequestInit.priority(合法值 high / low / auto,
		// 'prefetch' 会被引擎按非法枚举拒收)—— 关闸时也剥掉这个字段,其余原样
		if(options && options.priority === 'prefetch'){
			const bare = { ...options };
			delete bare.priority;
			return bare;
		}
		return options;
	}
	if(!isBackgroundRequest(options, inPrefetchScope)){ return options; }
	const next = { ...(options || {}) };
	if(next.priority !== undefined){ delete next.priority; }
	next.headers = { ...(next.headers || {}), [PRIORITY_HEADER]: 'prefetch' };
	return next;
}

/** 测试用 */
export function __resetRequestPriorityForTest(){
	backgroundDepth = 0;
	scopeOwner = null;
}
