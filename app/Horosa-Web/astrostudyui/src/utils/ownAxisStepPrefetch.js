// 自带时间轴的页(太阳弧 / 小限 / 返照 / 波斯向运 / 推运…)的步进预取:用户在本页时间条上选了步长或点了步进,
// 就把前后几步的结果先取好,下一下直接命中。
//   · 时间按步进钮同一套算法走(utils/stepDateTime),请求体由页面自己发请求时用的那个函数出 —— 预取与真点逐字相同才算数;
//   · 只在用户动过本页时间条之后才取:进页、换盘、改左栏时间都不取,免得把主盘那条轴的预取挤掉;
//   · 排队 / 白名单 / 只认最后一轮 / 让路给用户请求,全部沿用 utils/stepPrefetch。
import request from './request';
import { submitStepPrefetch, isPrefetchPathAllowed } from './stepPrefetch';
import { pageStepPrefetchEnabled, stepPrefetchEnabled } from './perfFlags';
import { ServerRoot } from './constants';
import { stepDateTime } from './stepDateTime';

/** 预取请求一律静默、不重试、标成后台。异步链里的第二跳已不在预取的同步作用域内,标记要自己带、白名单要自己查。 */
export const PREFETCH_REQUEST_OPTIONS = { silent: true, retry: { retries: 0 }, priority: 'prefetch' };

export function prefetchPost(path, body){
	if(!isPrefetchPathAllowed(path)){ return Promise.resolve(null); }
	return request(`${ServerRoot}${path}`, { body: JSON.stringify(body), ...PREFETCH_REQUEST_OPTIONS });
}

// 连着点的时候不抢:后端一次只算一件,预取抢在前面会让用户正等的那张更晚。离最近一次步进不到这么久就先等着,
// 等的当口又走了一步就作废。
const STILL_MS = 120;
let newest = 0;
export function whenStill(run){
	const at = Date.now();
	newest = at;
	return async ()=>{
		const left = STILL_MS - (Date.now() - at);
		if(left > 0){ await new Promise((r)=>setTimeout(r, left)); }
		return newest - at > 16 ? null : run();   // 同一轮的几个任务先后差不过一两毫秒
	};
}

/** 从 datetime 起按 unit 走出要备的几步:有方向 = 同向一步、反向一步、同向两步;没方向 = 前后各一步。 */
export function plannedSteps(datetime, unit, dir){
	const plan = dir ? [[1, dir], [1, -dir], [2, dir]] : [[1, 1], [1, -1]];
	return plan.map(([k, d])=>{
		const dt = datetime.clone();
		for(let i = 0; i < k; i += 1){ stepDateTime(dt, unit, d); }
		return { label: `${d > 0 ? '+' : '-'}${k}${unit}`, dt };
	});
}

/**
 * 一页一个。plan() 返回 { datetime, path, taskAt(dt) }:taskAt 给出那一刻的任务体 —— 返回请求体对象,或返回一个「自己去取」的函数。
 */
export function createOwnAxisPrefetch(plan){
	let last = null;      // 本页时间条上最近一次的步长与方向;null = 还没动过
	let mine = false;     // 在途的这次重算是不是本页时间条引起的(换盘 / 左栏改时间引起的不预取)
	const arm = ()=>{
		if(!last || !pageStepPrefetchEnabled() || !stepPrefetchEnabled()){ return; }
		try{
			const p = plan();
			if(!p || !p.datetime || typeof p.datetime.clone !== 'function'){ return; }
			const tasks = plannedSteps(p.datetime, last.unit, last.dir).map(({ label, dt })=>{
				const body = p.taskAt(dt);
				if(!body){ return null; }
				return { name: `${p.path}${label}`, path: p.path, run: whenStill(typeof body === 'function' ? body : ()=>prefetchPost(p.path, body)) };
			}).filter(Boolean);
			if(tasks.length){ submitStepPrefetch(tasks); }
		}catch(e){ /* 预取只是提前量:构不出来就等用户点了再取 */ }
	};
	return {
		/** 选步长:当即备好前后各一步 */
		select(unit){ if(unit){ last = { unit, dir: 0 }; arm(); } },
		/** 本次重算由哪一下引起:步进带 { unit, dir };直接改日期不带,沿用原来的步长、方向作废 */
		note(step){ mine = true; if(step && step.unit){ last = { unit: step.unit, dir: step.dir || 0 }; }else if(last){ last = { unit: last.unit, dir: 0 }; } },
		/** 本次结果已落屏:备下一步 */
		settled(){ if(mine){ mine = false; arm(); } },
	};
}
