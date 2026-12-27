// 「首张盘画完之后」再做的事:首帧到首盘之间主线程只留给排盘,暂时用不到的分包(AI 助手接线、任务中心铃铛)等这个信号。
// 信号由主页在首张盘提交后发(pages/index.js,与启动账本 web.first_chart_paint 同一处);
// 后端还没起来、或开机停在没有盘的页面时等不到信号,最多等 MAX_WAIT_MS 就照常放行(那时主线程本来就闲着)。
export const MAX_WAIT_MS = 1500;
const PAINT_SLACK_MS = 120;   // 提交到画上屏之间留一拍,别把解析脚本插进这一拍里

let settled = false;
let waiting = [];
let commitListeners = [];

function flush(){
	const list = waiting;
	waiting = [];
	list.forEach((fn)=>fn());
}

/** 首张盘已提交(只认第一次)。 */
export function signalFirstChart(){
	if(settled){ return; }
	settled = true;
	const list = commitListeners;
	commitListeners = [];
	list.forEach((fn)=>fn());
	setTimeout(flush, PAINT_SLACK_MS);
}

/** 首张盘先画出了引擎给的那一份(正式结果还没到):只通知「盘已可见」的一方撤遮罩;「首张盘画完之后」的事仍等正式结果。 */
export function signalFirstChartVisible(){
	if(settled){ return; }
	const list = commitListeners;
	commitListeners = [];
	list.forEach((fn)=>fn());
}

/** 首张盘提交的那一刻同步回调一次(已经提交过就立刻回调);返回取消函数。 */
export function onFirstChartCommit(fn){
	if(settled){ fn(); return ()=>{}; }
	commitListeners.push(fn);
	return ()=>{ commitListeners = commitListeners.filter((x)=>x !== fn); };
}

/** 首张盘画完后 resolve;等不到就到 maxWait 为止。 */
export function afterFirstChart(maxWait = MAX_WAIT_MS){
	return new Promise((resolve)=>{
		if(settled){ setTimeout(resolve, PAINT_SLACK_MS); return; }
		const timer = setTimeout(resolve, maxWait);
		waiting.push(()=>{ clearTimeout(timer); resolve(); });
	});
}

/** 测试用:回到未发信号的状态。 */
export function __resetAfterFirstChartForTest(){
	settled = false;
	waiting = [];
	commitListeners = [];
}
