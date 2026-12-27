// 地球仪 · 趁空闲做准备:一串小步,一次只做几毫秒,做完再等下一段空闲;要用了(hurry)就一拍接一拍地赶,但仍不占满一拍。
const REST = 60, LAZY = 6, BUSY = 11;                                          // 没有空闲通知的内核隔多久做一次;平时、赶工时每次最多做多少毫秒

export function whenIdle(fn){
	if(typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function'){ window.requestIdleCallback(fn, { timeout: 1500 }); } else { setTimeout(fn, REST); }
}

// steps:每步返回 true = 还有剩的,再叫一次;done:全部做完;fail:有一步出错,后面的不做了;stale():不用做了。返回 { hurry, stop }
export function runSteps(steps, { done, fail, stale = ()=>false }){
	let at = 0, over = false, fast = false, turn = 0;
	const next = ()=>{ turn += 1; const mine = turn, go = ()=>{ if(mine === turn){ tick(); } }; if(fast){ setTimeout(go, 0); } else { whenIdle(go); } };
	const tick = ()=>{
		if(over || stale()){ over = true; return; }
		const from = performance.now(), room = fast ? BUSY : LAZY;
		try{ while(at < steps.length && performance.now() - from < room){ if(steps[at]() !== true){ at += 1; } } }catch(e){ over = true; fail(e); return; }
		if(at < steps.length){ next(); } else { over = true; done(); }
	};
	next();
	return { hurry(){ if(!fast && !over){ fast = true; next(); } }, stop(){ over = true; } };
}
