// 本机计算服务没开时的运行:头两例等了很久都说「计算服务没起出盘」、又一例都没成 → 其余的不再逐个等,整次不作结论;
// 某几例自己的资料有误(很快就失败)、或已有起出来的,照常逐例跑完。
let mockClock = 0;
const mockCalls = [];
let mockAnswer = ()=>({ ok: false, code: 'E_CAST_BACKEND_FAILED', wait: 50000 });
jest.mock('../aiTools/registry', ()=>({ runTool: async (name, args)=>{ mockCalls.push(args.source.name); const r = mockAnswer(mockCalls.length); mockClock += r.wait || 0; return r; } }));
jest.mock('../aiTools', ()=>({ registerBuiltinTools: ()=>{} }));
jest.mock('../aiTools/settingsFacets', ()=>({ describeFacet: ()=>null }));
jest.mock('../astrodata/celebrityDb', ()=>({ getCelebrityDb: async ()=>({}), queryRows: ()=>[] }));
jest.mock('../verify/myCharts', ()=>({ casesFromMyCharts: ()=>Array.from({ length: 40 }, (_, i)=>({ key: `k${i}`, n: i + 1, fields: { id: `k${i}`, name: `人${i}`, birth: '1990-01-01 12:00:00', gender: i % 2 ? 'male' : 'female' }, categories: [], events: [], results: {} })) }));

const { runClaimInApp } = require('../verify/appRunner');
const { castBlocked } = require('../verify/claimDraft');

const claim = { title: '甲', clock: { now: '2030-06-01 12:00', tz: 'Asia/Shanghai' }, cases: { mine: { tags: [] } }, define: { 条件: { technique: 'bazi', contains: '伤' }, 结果: { field: 'gender', eq: 'male' } }, statements: [{ id: 's1', kind: 'association', feature: '条件', label: '结果', alternative: 'greater', alpha: '0.01' }] };

let spy;
beforeEach(()=>{ mockClock = 1000; mockCalls.length = 0; spy = jest.spyOn(Date, 'now').mockImplementation(()=>mockClock); });
afterEach(()=>{ spy.mockRestore(); });

test('计算服务没开:只等头几例,其余一并记失败,整次不作数', async ()=>{
	mockAnswer = ()=>({ ok: false, code: 'E_CAST_BACKEND_FAILED', wait: 50000 });
	let last = null;
	const run = await runClaimInApp(claim, { onProgress: (p)=>{ last = p; } });
	expect(mockCalls.length).toBeLessThanOrEqual(3);
	expect(run.cellStats.bazi).toMatchObject({ ok: 0, failed: 40, codes: { E_CAST_BACKEND_FAILED: 40 } });
	expect(last).toMatchObject({ done: 40, total: 40 });
	expect(castBlocked(run)).toBe(true);
});
test('很快就失败的几例不算「服务没开」:每一例照样起盘', async ()=>{
	mockAnswer = (n)=>(n <= 6 ? { ok: false, code: 'E_CAST_BACKEND_FAILED', wait: 20 } : { ok: true, data: { content: n % 2 ? '伤官' : '正官' } });
	const run = await runClaimInApp(claim, {});
	expect(mockCalls).toHaveLength(40);
	expect(run.cellStats.bazi).toMatchObject({ ok: 34, failed: 6 });
	expect(castBlocked(run)).toBe(false);
});
test('已经起出过盘的,后面再慢也逐例跑完', async ()=>{
	mockAnswer = (n)=>(n === 1 ? { ok: true, data: { content: '伤官' } } : { ok: false, code: 'E_CAST_BACKEND_FAILED', wait: 50000 });
	const run = await runClaimInApp(claim, {});
	expect(mockCalls).toHaveLength(40);
	expect(run.cellStats.bazi).toMatchObject({ ok: 1, failed: 39 });
});
