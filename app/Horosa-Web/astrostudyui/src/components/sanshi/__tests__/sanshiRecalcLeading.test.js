// 三式合一重算的起跑:单独来的一次改动下一拍就开跑;连着来的照旧并成一次,重算次数不比旧的多;关 = 每次等满合并窗。
import { recalcMethods } from '../main/recalc';
import { SANSHI_RECALC_DEFER_MS } from '../main/options';

const FLAG = 'horosa.perf.sanshiLeadingRecalc';
const flush = async ()=>{ for(let i = 0; i < 12; i += 1){ await Promise.resolve(); } };
let now;

function page(){
	const runs = []; const gates = [];
	const host = {
		...recalcMethods,
		unmounted: false, state: {}, props: {}, pendingRecalcTimer: null, pendingRecalcPayload: null, pendingRecalcResolvers: [],
		setState(p){ this.state = { ...this.state, ...p }; },
		performRecalcByNongli(f, n, o, d, patch){ runs.push({ at: now, f, o, patch }); return new Promise((r)=>gates.push(r)); },
	};
	return { host, runs, gates };
}
const go = async (ms)=>{ for(let i = 0; i < ms; i += 1){ now += 1; jest.advanceTimersByTime(1); await flush(); } };

beforeEach(()=>{ jest.useFakeTimers(); now = 100000; jest.spyOn(Date, 'now').mockImplementation(()=>now); window.localStorage.removeItem(FLAG); });
afterEach(()=>{ jest.useRealTimers(); jest.restoreAllMocks(); window.localStorage.removeItem(FLAG); });

it('单独一次:下一拍就开跑;关 = 等满合并窗', async ()=>{
	const a = page(); a.host.recalcByNongli('F', 'N', { x: 1 });
	expect(a.runs).toHaveLength(0);   // 不在调用里同步跑
	await go(1); expect(a.runs).toHaveLength(1);
	window.localStorage.setItem(FLAG, '0');
	const b = page(); b.host.recalcByNongli('F', 'N', { x: 1 });
	await go(SANSHI_RECALC_DEFER_MS - 1); expect(b.runs).toHaveLength(0);
	await go(1); expect(b.runs).toHaveLength(1);
});

it('同一拍里来三次:只跑一次,用最后一次的输入,补丁合并保留,三个调用方拿到同一个结果', async ()=>{
	const { host, runs, gates } = page(); const got = [];
	host.recalcByNongli('F', 'N1', null, '', { loading: false }).then((v)=>got.push(v));
	host.recalcByNongli('F', 'N2').then((v)=>got.push(v));
	host.recalcByNongli('F', 'N3', { y: 2 }).then((v)=>got.push(v));
	await go(2);
	expect(runs).toHaveLength(1);
	expect(runs[0].o).toEqual({ y: 2 }); expect(runs[0].patch).toEqual({ loading: false });
	gates[0](true); await flush();
	expect(got).toEqual([true, true, true]);
});

it('一次在途时又来几次:等满合并窗并成一次', async ()=>{
	const { host, runs, gates } = page();
	host.recalcByNongli('F', 'N1'); await go(1);
	host.recalcByNongli('F', 'N2'); await go(5); host.recalcByNongli('F', 'N3'); await go(5);
	expect(runs).toHaveLength(1);
	await go(SANSHI_RECALC_DEFER_MS);
	expect(runs).toHaveLength(2);
	gates.forEach((g)=>g(true)); await flush(); await go(SANSHI_RECALC_DEFER_MS);
	host.recalcByNongli('F', 'N4'); await go(1);
	expect(runs).toHaveLength(3);   // 跑完了、隔开了:又是当场
});

it('刚开跑不到一个合并窗(本地就能算完的)又来:不当场再跑,等满合并窗', async ()=>{
	const { host, runs, gates } = page();
	host.recalcByNongli('F', 'N1'); await go(1); gates[0](true); await flush();
	host.recalcByNongli('F', 'N2'); await go(3); expect(runs).toHaveLength(1);
	await go(SANSHI_RECALC_DEFER_MS); expect(runs).toHaveLength(2);
});

it.each([[60], [100]])('按住步进(每 %i ms 一下、连二十下):重算次数与旧的一样多', async (gap)=>{
	const run = async (flag)=>{
		window.localStorage.setItem(FLAG, flag);
		const { host, runs } = page();
		host.performRecalcByNongli = (f, n)=>{ runs.push(n); return new Promise((r)=>setTimeout(()=>r(true), 20)); };
		for(let i = 0; i < 20; i += 1){ host.recalcByNongli('F', `N${i}`); await go(gap); }
		await go(200);
		return runs;
	};
	const next = await run('1'); const old = await run('0');
	expect(next.length).toBe(old.length);
	expect(next[next.length - 1]).toBe('N19');
	expect(old[old.length - 1]).toBe('N19');
});

it('抛错 / 卸载后不会一直当作「正在跑」', async ()=>{
	const { host, runs } = page();
	jest.spyOn(console, 'error').mockImplementation(()=>{});
	host.performRecalcByNongli = ()=>{ runs.push(1); throw new Error('x'); };
	host.recalcByNongli('F', 'N'); await go(1);
	host.performRecalcByNongli = ()=>{ runs.push(2); return Promise.reject(new Error('y')); };
	await go(40); host.recalcByNongli('F', 'N'); await go(1);
	await go(40); host.recalcByNongli('F', 'N'); await go(1);
	expect(runs).toEqual([1, 2, 2]);
	expect(host._recalcRunning).toBe(0);
});
