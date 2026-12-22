// 首屏让路:后台子系统等首个命盘提交之后再加载,不和首屏抢主线程。
// 没有盘可恢复、或后端起得慢时最多等 MAX_WAIT_MS —— 那时主线程本来就闲着。
const MAX_WAIT_MS = 2500;

let release;
let committed = new Promise((resolve)=>{ release = resolve; });

/** 首个命盘已提交(页面层调,重复调无害)。 */
export function noteFirstChart(){
	release();
}

/** 首个命盘提交后(至多 MAX_WAIT_MS)的下一个空闲时段兑现。 */
export function afterFirstChart(){
	const timeout = new Promise((resolve)=>{ setTimeout(resolve, MAX_WAIT_MS); });
	return Promise.race([committed, timeout]).then(()=>new Promise((resolve)=>{
		if(typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function'){
			window.requestIdleCallback(()=>resolve(), { timeout: 1000 });
		}else{
			setTimeout(resolve, 0);
		}
	}));
}

export function __resetAfterFirstChartForTest(){
	committed = new Promise((resolve)=>{ release = resolve; });
}
