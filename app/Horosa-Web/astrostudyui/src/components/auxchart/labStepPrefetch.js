// 辅盘各子页的步进预取:子页的请求体要从那一刻的主盘回包里取(chartParams),所以每一步先备主盘、再备本子页自己的结果。
// 只备当前打开的那个子页;子页挂载时登记自己发请求时用的那个取参函数,卸载时撤下。
import { registerStepPrefetcher, unregisterStepPrefetcher } from '../../utils/stepPrefetch';
import { pageStepPrefetchEnabled } from '../../utils/perfFlags';
import { prefetchPost, whenStill } from '../../utils/ownAxisStepPrefetch';
import { unwrapResult } from '../astro/AstroExtraCommon';

const labs = new Map();   // 子页键 → { path, bodyOf(chart) }

export function registerLab(key, lab){ labs.set(key, lab); return ()=>{ if(labs.get(key) === lab){ labs.delete(key); } }; }

/** 辅盘宿主挂载时调用;findTab() 给当前子页键。返回撤下函数。 */
export function registerAuxStepPrefetch(findTab){
	const prefetcher = (_fields, _hint, ctx)=>{
		const lab = pageStepPrefetchEnabled() ? labs.get(findTab()) : null;
		if(!lab || !ctx || !ctx.loadChart){ return []; }
		return [{
			name: `aux:${findTab()}`,
			path: lab.path,
			run: whenStill(()=>ctx.loadChart().then((rsp)=>{
				const chart = unwrapResult(rsp);
				return chart && chart.params ? prefetchPost(lab.path, lab.bodyOf(chart)) : null;
			})),
		}];
	};
	registerStepPrefetcher('auxchart', prefetcher);
	return ()=>unregisterStepPrefetcher('auxchart', prefetcher);
}
