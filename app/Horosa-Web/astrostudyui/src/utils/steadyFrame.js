// 重算期间保持原画面,算齐后一次换上。
//
// 盘面分几段取数时(命盘 → 流年盘 → 判读规则),每段一到就画一次,看着就是「旧盘没了 → 空圈 → 半张盘 → 整张盘」地闪。
// 这里只管「画哪一份」:忙的时候继续给上一次画齐的那份元素(同一个引用,React 连比对都省),忙完换新;
// 忙得太久(超过 holdMs)就不再等,露出当前真实状态(排盘中 / 半成品),不让人对着旧盘以为已经好了。
// 数据状态不归它管:换了命主照旧立刻清空旧数据,AI 快照、导出读到的仍是真实状态。
const now = ()=>(typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

export const STEADY_HOLD_MS = 1000;   // 一秒以内人仍觉得是同一个动作的结果;再久就得让人看见「在算」

/**
 * @param {Function} onExpire 等得太久时叫一次,由宿主重渲(forceUpdate)
 * @param {number} [holdMs]
 */
export function createSteadyFrame(onExpire, holdMs = STEADY_HOLD_MS){
	let last = null, lastKey, has = false, since = null, begun = null, token, timer = null, held = false;
	const unarm = ()=>{ if(timer){ clearTimeout(timer); timer = null; } };
	const stop = ()=>{ unarm(); since = null; begun = null; };
	return {
		/**
		 * 在 render 里调。
		 * @param {boolean} busy 还没算齐
		 * @param {Function} view 按当前状态画的那份(用到才算)
		 * @param {{ key?:string, first?:Function, token?:any }} [opt] key 换了(换盘式 / 换引擎)不留旧画面;first = 从没画齐过时先放的占位;
		 *   token = 这次要算的是哪一份(连着拨时刻时每拨一下换一个):换了就重新计时,连拨途中不露半成品;连着忙到四倍时限仍会露
		 */
		pick(busy, view, opt){
			const { key, first, token: want } = opt || {};
			held = false;
			if(!busy){
				stop();
				last = view(); lastKey = key; has = true;
				return last;
			}
			const t = now();
			if(begun === null){ begun = t; }
			if(since === null || token !== want){
				since = t; token = want;
				unarm();
				timer = setTimeout(()=>{ timer = null; onExpire(); }, holdMs + 1);
			}
			if(t - since >= holdMs || t - begun >= holdMs * 4){ return view(); }
			if(has && lastKey === key){ held = true; return last; }
			return !has && first ? first() : view();
		},
		isHeld: ()=>held,
		dispose(){ stop(); last = null; has = false; held = false; },
	};
}
