// 隐藏页签的「欠账簿」:页签收起时跳过重渲,欠下的那一次在这里登记,事后一定补上。
//
// 保证三件事:
//   ① 眼前这页先出:欠账要等父层不再重渲满 QUIET_MS、且眼前这页的请求都回来了,才在空闲时一次补一个页签;
//      用户又动了 = 重新计时,连着动十下只补最后那一次。
//   ② 补齐后与「每次都跟着重渲」的结果相同:补的那一次拿到的就是父层最后一次给的内容(该重取的数、该重存的快照照旧)。
//   ③ 有人要读(AI 挂载 / 导出 / 存案请页面重存快照)→ flushStalePanes() 当场全部补上,不等空闲。
import { backgroundRequestCount, foregroundRequestCount } from './requestActivity';
import { runInBackgroundScope, ownedRequestsInFlight } from './requestPriority';

export const QUIET_MS = 240;
const RECHECK_MS = 60;         // 眼前这页还有请求在途:隔这么久再看一次
const MAX_BACKGROUND = 1;       // 后台请求在途多于这个数就先等:不占满同一服务的连接数,用户点别的不用排队
const MAX_HOLD_MS = 4000;      // 最多为在途请求让这么久(后端很慢时也不能一直欠着)
const MAX_FLUSH_PASSES = 6;    // 外层补上后里层可能又登记(页签套页签):逐层补,层数有界

const stale = new Set();
// 「同步渲染完再返回」的执行器由页签组件装上(本文件不依赖渲染库:无头环境也引到快照派发,那里没有页签)
let syncRunner = (fn)=>fn();
export function setPaneSyncRunner(fn){ syncRunner = typeof fn === 'function' ? fn : ((f)=>f()); }
let timer = null;
let idleHandle = null;
let heldSince = 0;

function clearSchedule(){
	if(timer){ clearTimeout(timer); timer = null; }
	if(idleHandle !== null && typeof window !== 'undefined' && typeof window.cancelIdleCallback === 'function'){
		window.cancelIdleCallback(idleHandle);
	}
	idleHandle = null;
}

function whenIdle(fn){
	if(typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function'){
		idleHandle = window.requestIdleCallback(()=>{ idleHandle = null; fn(); }, { timeout: 1000 });
		return;
	}
	timer = setTimeout(()=>{ timer = null; fn(); }, 30);   // 没有空闲回调的内核(桌面壳的 WebKit)
}

function settleOne(){
	if(!stale.size){ return; }
	// 上一次替它补的请求还没回来就先补别的:页面自己「在取就不再取」,等旧的回来才接着取新的,那时已不在后台作用域里
	const held = Date.now() - heldSince >= MAX_HOLD_MS;
	const pane = Array.from(stale).find((p)=>held || !ownedRequestsInFlight(p));
	if(!pane){ hold(RECHECK_MS); return; }
	stale.delete(pane);
	// 补齐期间同步起调的请求带后台优先级头:用户这时点了别的,引擎先算用户的
	try{ runInBackgroundScope(()=>syncRunner(()=>pane.settle()), pane); }catch(e){ /* 单个页签补不上不影响其余 */ }
	if(stale.size && !timer && idleHandle === null){ hold(0); }
}

function hold(delay){
	timer = setTimeout(()=>{
		timer = null;
		if(!stale.size){ return; }
		const busy = foregroundRequestCount() > 0 || backgroundRequestCount() > MAX_BACKGROUND;
		if(busy && Date.now() - heldSince < MAX_HOLD_MS){ hold(RECHECK_MS); return; }
		whenIdle(settleOne);
	}, delay);
}

/** 登记一个欠重渲的隐藏页签(pane.settle() = 用父层最后给的内容重渲一次)。 */
export function markPaneStale(pane){
	stale.add(pane);
	clearSchedule();
	heldSince = Date.now();
	hold(QUIET_MS);
}

/** 这个页签已经是最新的(被切到眼前 / 卸载 / 内容又变回去了)。 */
export function forgetStalePane(pane){
	if(!stale.delete(pane)){ return; }
	if(!stale.size){ clearSchedule(); }
}

export function stalePaneCount(){ return stale.size; }

/** 当场补齐全部欠账(同步);返回补了几个。读页面内容之前调。 */
export function flushStalePanes(){
	let n = 0;
	for(let pass = 0; stale.size && pass < MAX_FLUSH_PASSES; pass += 1){
		const list = Array.from(stale);
		stale.clear();
		syncRunner(()=>{ list.forEach((pane)=>{ n += 1; try{ pane.settle(); }catch(e){ /* 单个页签补不上不影响其余 */ } }); });
	}
	if(!stale.size){ clearSchedule(); }
	return n;
}

/** 测试用 */
export function __resetStalePanesForTest(){ stale.clear(); clearSchedule(); heldSince = 0; }
