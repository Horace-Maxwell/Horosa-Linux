// 天文馆 · 预先备好:首张盘画完、电脑闲下来之后,把打开天文馆要用的几样先取来,点进去当场就有画面。
import { afterFirstChart } from '../../../utils/afterFirstChart';

const idle = (fn, timeout = 4000)=>{ if(typeof window !== 'undefined' && window.requestIdleCallback){ window.requestIdleCallback(fn, { timeout }); } else { setTimeout(fn, 60); } };
const breathe = ()=>new Promise((r)=>{ idle(()=>r()); });

let page = null, loading = null;
// 页面分包只取一次;到手后留着,再进来不用等
export function loadPage(){
	if(!loading){ loading = import(/* webpackChunkName: "planetarium-sky" */ '../PlanetariumPage').then((m)=>{ page = m; return m; }, (e)=>{ loading = null; throw e; }); }
	return loading;
}
export const loadedPage = ()=>page;

let started = null;
// 一样一样来,每样之间让一让,不和正在用的页面抢
export function warmPlanetarium(moment){
	if(started){ return; }
	started = true;
	afterFirstChart().then(breathe).then(loadPage).then(async (m)=>{
		await breathe();
		await m.warmSky(moment ? moment() : null, breathe);
	}).catch(()=>{ started = null; });
}
