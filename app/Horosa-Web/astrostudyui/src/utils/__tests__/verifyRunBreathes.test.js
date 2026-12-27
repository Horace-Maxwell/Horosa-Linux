// 软件里逐例起盘:一口气占着界面不超过一帧的工夫;两路并行共用一次让出;没到时间不让(不白等)。
import { makeBreather, BREATHE_MS } from '../verify/appRunner';

afterEach(()=>jest.restoreAllMocks());

test('每例三毫秒,一百例:约每一帧让出一次', async ()=>{
	expect(BREATHE_MS).toBeLessThanOrEqual(16);
	let clock = 1000; jest.spyOn(Date, 'now').mockImplementation(()=>clock);
	const b = makeBreather(); let rests = 0;
	for(let i = 0; i < 100; i += 1){ clock += 3; const r = b.rest(); if(r){ rests += 1; await r; } }
	expect(rests).toBe(Math.floor(100 / Math.ceil(BREATHE_MS / 3)));
});

test('两路同时要让:合成一次,一起放行', async ()=>{
	let clock = 0; jest.spyOn(Date, 'now').mockImplementation(()=>clock);
	const b = makeBreather(); clock = BREATHE_MS;
	const timers = jest.spyOn(global, 'setTimeout');
	const both = [b.rest(), b.rest()];
	expect(both.every(Boolean)).toBe(true);
	await Promise.all(both);
	expect(timers.mock.calls.filter((c)=>c[1] === 0).length).toBe(1);
	expect(b.rest()).toBe(null);
});
