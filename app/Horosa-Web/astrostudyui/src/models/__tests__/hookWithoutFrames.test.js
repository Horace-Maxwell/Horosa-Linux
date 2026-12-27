// 换盘后各技法页跟着换:平时等下一帧再刷;窗口被整个挡住时系统不发帧,等到点也得刷,且只刷一次、只刷最后一次的盘。
import model from '../astro';
import { getStore } from '../../utils/storageutil';

jest.mock('../../utils/storageutil', ()=>({ ...jest.requireActual('../../utils/storageutil'), getStore: jest.fn() }));

let queue;
let seen;
const real = { raf: window.requestAnimationFrame, caf: window.cancelAnimationFrame };
const run = (n)=>{ const g = model.effects.doHook({ payload: { fields: { n }, chartObj: { chartId: `c${n}` } } }, {}); while(!g.next().done){ /* 跑完 */ } };
beforeEach(()=>{
	jest.useFakeTimers();
	queue = new Map(); seen = [];
	let id = 0;
	window.requestAnimationFrame = (f)=>{ id += 1; queue.set(id, f); return id; };
	window.cancelAnimationFrame = (i)=>{ queue.delete(i); };
	getStore.mockReturnValue({ astro: { currentTab: 'bazi', predictHook: { bazi: { fun: (fields)=>{ seen.push(fields.n); } } } } });
});
afterEach(()=>{ jest.clearAllTimers(); jest.useRealTimers(); window.requestAnimationFrame = real.raf; window.cancelAnimationFrame = real.caf; });

test('有帧:下一帧就刷,到点不再刷第二遍', ()=>{
	run(1);
	expect(seen).toEqual([]);
	[...queue.values()].forEach((f)=>f());
	expect(seen).toEqual([1]);
	jest.advanceTimersByTime(1000);
	expect(seen).toEqual([1]);
});
test('没有帧:到点照样刷,只刷最后一次换的盘', ()=>{
	run(1); run(2);
	jest.advanceTimersByTime(1000);
	expect(seen).toEqual([2]);
	expect(queue.size).toBe(0);
});
