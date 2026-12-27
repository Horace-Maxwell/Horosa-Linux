// 时间地图播放:一月一月往前走。后面几个月的图一次取一份、先取好;到点就换,日期与图同时换;到点还没取好就停在这一月等,不跳月。
// 取哪一份由当时的参数定:播放途中改了任何设置,先前取好的参数对不上,自然不用。
export const MONTH_MS = 850;
const AHEAD = 3, KEEP = 8;

// host: { now() 正停着的月, next(月) 后一月, paramsOf(月) 那一月的请求参数, fetch(参数) → 图 | undefined, show(月, 图, 键), waiting(是否在等), paused() 此刻不走, gone() 日期已清掉(顺手收摊), clock(), frame(fn), unframe(id) }
export function createMonthPlay(host){
	const got = new Map();   // 参数 → 图(取不到记 null:照旧换到那一月,图不动)
	let over = false, busy = '', due = host.clock() + MONTH_MS, id = 0, held = false;
	const keyOf = (m)=>{ const p = host.paramsOf(m); return { p, key: JSON.stringify(p) }; };
	const hold = (on)=>{ if(on !== held){ held = on; host.waiting(on); } };
	const fill = ()=>{
		let m = host.now();
		if(over || busy || host.paused() || m === null || m === undefined){ return; }
		for(let i = 0; i < AHEAD; i += 1){
			m = host.next(m);
			const { p, key } = keyOf(m);
			if(got.has(key)){ continue; }
			busy = key;
			const done = (v)=>{ if(over){ return; } busy = ''; got.set(key, v || null); while(got.size > KEEP){ got.delete(got.keys().next().value); } fill(); };
			host.fetch(p).then(done, ()=>done(null));
			return;
		}
	};
	const tick = ()=>{
		if(over || host.gone()){ return; }
		id = host.frame(tick);
		const t = host.clock();
		if(host.paused()){ due = Math.max(due, t); return; }   // 切去别的页面:停在这一月,回来接着走
		if(t < due){ return; }
		const m = host.next(host.now()), { key } = keyOf(m);
		if(!got.has(key)){ hold(true); fill(); return; }
		const data = got.get(key);
		got.delete(key);
		hold(false);
		due = t - due < 50 ? due + MONTH_MS : t + MONTH_MS;   // 准点换的按原节拍排下一次,等过的从换上的那一刻起算
		host.show(m, data, key);
		fill();
	};
	fill();
	id = host.frame(tick);
	return { stop(){ over = true; got.clear(); host.unframe(id); if(held){ held = false; host.waiting(false); } } };
}
