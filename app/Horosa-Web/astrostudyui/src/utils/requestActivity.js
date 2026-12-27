// 在途请求计数:「眼前这页的请求是不是都回来了」的唯一出处。两种口径,各有用处:
//   网络往返(noteRequestStart)—— 一次真正发出去的请求,响应头回来即算完;后台(预取 / 预热 / 隐藏页签补齐)单列。
//   调用方拿到结果(trackForegroundRequest)—— 从页面发起到结果解好交回,含本地缓存命中与同参合并;只记前台。
// 只计数,不改请求本身。
import { PRIORITY_HEADER } from './requestPriority';

let foreground = 0;
let background = 0;
const liveForeground = new Set();   // 在途前台请求各自的起始时刻
const liveCalls = new Set();        // 调用方口径:各次调用的起始时刻(搭上早就在途的同参请求也算这一次的)
// 一找就是几十秒的活(择时扫描、检索、校时、模型对话):不是「眼前这张盘还没回来」,等盘的人不等它
const LONG_WORK = /scan|search|rectify|aianalysis|materials/i;

/** 一次网络请求开始;返回「结束」函数(重复调用只算一次)。 */
export function noteRequestStart(options, url){
	const isBackground = !!(options && options.headers && options.headers[PRIORITY_HEADER]);
	const mark = { at: Date.now(), long: LONG_WORK.test(`${url || ''}`) };
	if(isBackground){ background += 1; }else{ foreground += 1; liveForeground.add(mark); }
	let open = true;
	return ()=>{
		if(!open){ return; }
		open = false;
		if(isBackground){ background -= 1; }else{ foreground -= 1; liveForeground.delete(mark); }
	};
}

export function foregroundRequestCount(){ return foreground; }
export function backgroundRequestCount(){ return background; }
export function activeRequestCount(){ return foreground + background; }
/** 从 at 那一刻起发起的前台请求还有没有没回来的(早就在跑、这之后没人再要的长活不算)。 */
export function foregroundPendingSince(at){
	const late = (m)=>m.at >= at;
	return Array.from(liveForeground).some(late) || Array.from(liveCalls).some(late);
}

/** 搭上别人已发出的同参请求:从此刻起到它回来,也算一个在途请求。原样返回同一个 promise。 */
export function noteSharedRequest(promise, options, url){
	const end = noteRequestStart(options, url);
	promise.then(end, end);
	return promise;
}

/** 等在途请求(含后台)清零;最多等 timeoutMs。返回 true = 按时清零。 */
export async function waitForRequestsQuiet(timeoutMs = 1500, stepMs = 30){
	const until = Date.now() + timeoutMs;
	// 先让出一拍:刚重渲的页面可能在微任务 / 下一拍里才发请求
	await new Promise((r)=>setTimeout(r, 0));
	while(activeRequestCount() > 0){
		if(Date.now() >= until){ return false; }
		// eslint-disable-next-line no-await-in-loop
		await new Promise((r)=>setTimeout(r, stepMs));
	}
	return true;
}

const CAST_MAX_AGE_MS = 15000;   // 发出去这么久还没回来的,不再当作「马上就到」
const CAST_WAIT_MS = 20000;      // 一次最多等这么久(一张盘常要接连取几段)
const CAST_CALM_MS = 150;        // 等到清静后再看这么久:页面换上新盘、接着发下一段都在这一小会儿里

/**
 * 等眼前这张盘的取数落定:换了一位命主 / 改了时刻、新盘还在路上时,导出先等它回来再写。
 * 路上什么都没有 → 当场返回,一拍都不多等。返回 true = 落定,false = 等到上限。
 */
export async function waitForCastRequests(stepMs = 30){
	const busy = ()=>{
		const from = Date.now() - CAST_MAX_AGE_MS;
		const near = (m)=>!m.long && m.at >= from;
		return Array.from(liveForeground).some(near) || Array.from(liveCalls).some(near);
	};
	if(!busy()){ return true; }
	const until = Date.now() + CAST_WAIT_MS;
	let calmFrom = 0;
	for(;;){
		// eslint-disable-next-line no-await-in-loop
		await new Promise((r)=>setTimeout(r, stepMs));
		const now = Date.now();
		if(busy()){ calmFrom = 0; }
		else if(!calmFrom){ calmFrom = now; }
		else if(now - calmFrom >= CAST_CALM_MS){ return true; }
		if(now >= until){ return false; }
	}
}

// —— 调用方口径:时间派发按它判「上一张盘连同本页自己的取数都落定了没有」——
// 没落定就先不发下一张,免得新一轮把快到手的结果作废。
let unsettled = 0;
const waiting = new Set();

function flush(){
	if(unsettled > 0){ return; }
	const list = Array.from(waiting);
	waiting.clear();
	list.forEach((fn)=>{ fn(); });
}

/** 登记一个前台请求;原样返回同一个 promise(成败、时序都不改)。 */
export function trackForegroundRequest(promise, url){
	if(!promise || typeof promise.then !== 'function'){ return promise; }
	unsettled += 1;
	const mark = { at: Date.now(), long: LONG_WORK.test(`${url || ''}`) };
	liveCalls.add(mark);
	const done = ()=>{ unsettled -= 1; liveCalls.delete(mark); flush(); };
	promise.then(done, done);
	return promise;
}

export function foregroundRequestsInFlight(){ return unsettled; }

/** 前台请求全部落定时叫一次 fn;此刻已是零就马上叫。 */
export function onForegroundIdle(fn){
	if(unsettled <= 0){ fn(); return; }
	waiting.add(fn);
}

/** 测试用 */
export function __resetRequestActivityForTest(){ foreground = 0; background = 0; liveForeground.clear(); liveCalls.clear(); unsettled = 0; waiting.clear(); }
