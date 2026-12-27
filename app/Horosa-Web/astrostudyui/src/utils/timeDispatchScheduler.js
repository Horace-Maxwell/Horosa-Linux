// timeDispatchScheduler —— 主盘「未确认时间变更」的派发调度。
//
// 缺省(horosa.perf.settlePacing):按「上一张落定」派发。
//   · 空闲时来的变更立即派发;
//   · 上一张还在取 / 本页自己的取数还没回来时,只记住最新那份,落定后的下一帧就发它 —— 连点、拖动时盘面一张接一张地跟着走;
//   · 停手满 180ms 上一张仍没落定,也照发(同旧节奏的兜底),所以最后一次点击的结果不会比旧节奏来得晚;
//   · 用户没停手时同一时刻只有一张盘在取,后端不会被灌满。
// 关 settlePacing = 旧节奏:距上次派发超过 180ms 的首次变更立即派发,窗口内的并入一个 180ms 计时器只发最后一份。
// 再关 horosa.perf.leadingDebounce = 纯 180ms 防抖。
// 乱序由换主盘入口共用的提交代次兜(astro 模型 chartCommitTicket,旧响应作废)。
//
// 独立成模块的原因:index.js 里的闭包无法用 fake timers 单测 —— 这里是纯调度,可锁。
import { leadingDebounceEnabled, settlePacingEnabled } from './perfFlags';
import { foregroundRequestsInFlight, onForegroundIdle } from './requestActivity';

const WINDOW_MS = 180;
// 上一张迟迟不落定(后端重启、请求挂住)时最多让它占着这么久
const HOLD_MAX_MS = 2000;
// 页面在后台时浏览器不出帧,用计时器代替
const FRAME_FALLBACK_MS = 120;

let trailingTimer = null;
let leadingAt = 0;
let flight = null;       // 在途那一张:{ at };null = 空闲
let pending = null;      // 最新一份还没发的变更:{ dispatchFn, payload }
let pacedCount = 0;

function nextFrame(fn){
	let called = false;
	let timer = null;
	const run = ()=>{
		if(called){ return; }
		called = true;
		clearTimeout(timer);
		fn();
	};
	timer = setTimeout(run, FRAME_FALLBACK_MS);
	if(typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function'){
		window.requestAnimationFrame(run);
	}
}

// 这一张的派发已经结束:再等本页跟着发的取数回来,到下一帧放行(那时画面已经换成这一张)
function settle(token){
	nextFrame(()=>{
		if(flight !== token){ return; }
		if(foregroundRequestsInFlight() > 0 && Date.now() - token.at < HOLD_MAX_MS){
			onForegroundIdle(()=>settle(token));
			return;
		}
		flight = null;
		if(pending){ firePending(); }
	});
}

function fire(dispatchFn, payload){
	const token = { at: Date.now() };
	flight = token;
	leadingAt = token.at;
	const done = ()=>settle(token);
	let result = null;
	try{
		result = dispatchFn(payload);
	}catch(e){
		flight = null;
		throw e;
	}
	Promise.resolve(result).then(done, done);
}

function firePending(){
	const p = pending;
	pending = null;
	if(trailingTimer){
		clearTimeout(trailingTimer);
		trailingTimer = null;
	}
	if(p){ fire(p.dispatchFn, p.payload); }
}

function schedulePaced(dispatchFn, payload){
	pacedCount += 1;
	if(!flight || Date.now() - flight.at >= HOLD_MAX_MS){
		pending = { dispatchFn, payload };
		firePending();
		return;
	}
	pending = { dispatchFn, payload };
	if(trailingTimer){ clearTimeout(trailingTimer); }
	trailingTimer = setTimeout(()=>{
		trailingTimer = null;
		firePending();
	}, WINDOW_MS);
}

/**
 * @param {function} dispatchFn 收 payload、执行真派发;返回派发的 promise(落定即可放行下一张)
 * @param {object} payload 本次要发的载荷(合并时以最后一份为准)
 */
export function scheduleUnconfirmedTimeDispatch(dispatchFn, payload){
	if(leadingDebounceEnabled()){
		if(settlePacingEnabled()){
			schedulePaced(dispatchFn, payload);
			return;
		}
		const nowTs = Date.now();
		if(!trailingTimer && nowTs - leadingAt > WINDOW_MS){
			leadingAt = nowTs;
			dispatchFn(payload);
			return;
		}
	}
	if(trailingTimer){
		clearTimeout(trailingTimer);
	}
	trailingTimer = setTimeout(()=>{
		leadingAt = Date.now();
		trailingTimer = null;
		dispatchFn(payload);
	}, WINDOW_MS);
}

/**
 * 取消还没发的那一份(「确定」等 confirmed 路径立即直发前调)——
 * 不取消则旧变更会在直发【之后】再追一枪陈旧 payload。
 */
export function cancelPendingTimeDispatch(){
	pending = null;
	if(trailingTimer){
		clearTimeout(trailingTimer);
		trailingTimer = null;
	}
}

/** 按落定派发接手过多少次变更:拖动控件据此判断宿主会不会自己排节奏(会 → 可以更勤地报数)。 */
export function pacedTimeDispatchCount(){
	return pacedCount;
}

/** 测试用:清调度器内部态,防用例间串扰。 */
export function __resetTimeDispatchScheduler(){
	cancelPendingTimeDispatch();
	leadingAt = 0;
	flight = null;
	pacedCount = 0;
}
