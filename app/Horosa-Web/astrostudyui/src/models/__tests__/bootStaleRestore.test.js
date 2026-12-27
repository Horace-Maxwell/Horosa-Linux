// 隔天再开:上次那张盘的结果已过 24 小时(仍在 7 天内)。先画旧结果,服务就绪后按正常请求核对:相同不动、不同才换。
// 其他任何请求仍只认 24 小时内的结果。
const mockStore = new Map();
jest.mock('../../utils/idbCacheStore', ()=>({
	idbGet: (key)=>Promise.resolve(mockStore.has(key) ? mockStore.get(key) : null),
	idbScheduleWrite: (key, factory)=>{ const t = factory(); if(typeof t === 'string'){ mockStore.set(key, t); } },
}));
const mockNet = { calls: [], answer: null };
jest.mock('../../utils/request', ()=>{
	const { dedupedRequest } = require('../../utils/requestDedupe');
	const request = (url, options)=>dedupedRequest(url, options, ()=>{ mockNet.calls.push({ url, body: options.body, silent: !!options.silent }); return mockNet.answer(); });
	return { __esModule: true, default: request, setDispatch(){} };
});
import { runSaga } from 'redux-saga';
import { select, call, put } from 'redux-saga/effects';
import model from '../astro';
import { fetchRestoredChart, BOOT_STALE_KEY } from '../../utils/bootChartAnswer';
import { fetchChart } from '../../services/astro';
import { __clearDedupe, __l3KeyForTest } from '../../utils/requestDedupe';
import { takeChartCommitTicket } from '../astro/chartFlow';
import { ServerRoot } from '../../utils/constants';
import { clearRegisteredProcessCaches } from '../../utils/processCacheRegistry';

const HOUR = 3600 * 1000;
const FLAG = 'horosa.perf.bootStaleRestore';
const RECORD = { cid: null, birth: '2026-07-21 08:30:00', ad: 1, zone: '+08:00', lat: '26n04', lon: '119e19', name: '测', pos: '福州', bootRestore: true };
const answer = (asc)=>({ ResultCode: 0, Result: { params: { birth: 'x' }, chart: { asc } } });
const seed = (param, value, ageMs, rev)=>mockStore.set(__l3KeyForTest(`${ServerRoot}/chart`, JSON.stringify(param)), JSON.stringify({ rev: rev || 'net-v2', at: Date.now() - ageMs, value }));

beforeEach(()=>{
	mockStore.clear(); mockNet.calls = []; mockNet.answer = ()=>Promise.resolve(answer(100));
	clearRegisteredProcessCaches();
	__clearDedupe(); window.localStorage.removeItem(FLAG);
});

// 真跑这条效果:state 随 save 更新,put 出来的子效果按名字接着跑
async function restore(hooks){
	let state = { astro: { ...model.state, currentTab: 'bazi', bootChartRestore: 'pending' } };
	const saves = [];
	const run = (name, payload)=>runSaga({
		dispatch: (a)=>{
			if(a.type === 'save'){ state = { astro: model.reducers.save(state.astro, a) }; saves.push(a.payload); if(hooks && hooks.onSave){ hooks.onSave(a.payload); } return; }
			if(a.type === 'revalidateBootChart'){ tasks.push(run(a.type, a.payload)); }
		},
		getState: ()=>state,
	}, function* (){ yield* model.effects[name]({ payload }, { call, put, select }); }).done;
	const tasks = [];
	const first = run('fetchByChartData', RECORD);
	await first;
	const shownAt = mockNet.calls.length;
	await Promise.all(tasks);
	return { saves, state: state.astro, netBeforeShown: shownAt };
}
// 先走一遍拿到这张盘真正的请求参数
async function paramOfRecord(){
	await restore();
	const p = JSON.parse(mockNet.calls[0].body);
	mockStore.clear(); mockNet.calls = []; __clearDedupe(); clearRegisteredProcessCaches();
	return p;
}

describe('温启恢复:旧结果先画、随后核对', ()=>{
	test('两天前的结果:零网络先出盘;核对结果相同 → 只提交一次', async ()=>{
		const param = await paramOfRecord();
		seed(param, answer(100), 48 * HOUR);
		const r = await restore();
		expect(r.netBeforeShown).toBe(0);
		expect(mockNet.calls).toHaveLength(1);
		expect(mockNet.calls[0].silent).toBe(true);
		expect(r.saves.filter((s)=>s.chartObj)).toHaveLength(1);
		expect(r.state.bootChartRestore).toBe('done');
	});
	test('核对结果不同 → 换成新算的,最后的盘与关掉开关时逐键相同', async ()=>{
		const param = await paramOfRecord();
		seed(param, answer(99), 48 * HOUR);
		const r = await restore();
		expect(r.saves.filter((s)=>s.chartObj).map((s)=>s.chartObj.chart.asc)).toEqual([99, 100]);
		const { chartId: a, ...on } = r.state.chartObj;
		__clearDedupe(); clearRegisteredProcessCaches(); mockStore.clear(); seed(param, answer(99), 48 * HOUR); mockNet.calls = [];
		window.localStorage.setItem(FLAG, '0');
		const off = await restore();
		expect(off.netBeforeShown).toBe(1);
		const { chartId: b, ...plain } = off.state.chartObj;
		expect(on).toEqual(plain);
		expect(a && b).toBeTruthy();
	});
	test('核对期间换过盘 → 作废;核对取不到 → 保留已画的', async ()=>{
		const param = await paramOfRecord();
		seed(param, answer(99), 48 * HOUR);
		const r = await restore({ onSave: (p)=>{ if(p.chartObj){ takeChartCommitTicket(); } } });
		expect(r.state.chartObj.chart.asc).toBe(99);
		__clearDedupe(); clearRegisteredProcessCaches(); mockStore.clear(); seed(param, answer(99), 48 * HOUR);
		mockNet.answer = ()=>Promise.resolve(undefined);
		expect((await restore()).state.chartObj.chart.asc).toBe(99);
	});
	test('8 天前 / 换过运行时版本 / 一小时内:前两种不用旧结果,后一种直接命中且不再核对', async ()=>{
		const param = await paramOfRecord();
		seed(param, answer(99), 8 * 24 * HOUR);
		expect((await restore()).netBeforeShown).toBe(1);
		__clearDedupe(); clearRegisteredProcessCaches(); mockStore.clear(); mockNet.calls = []; seed(param, answer(99), 48 * HOUR, 'net-v2|3.17.0-runtime1');
		expect((await restore()).netBeforeShown).toBe(1);
		__clearDedupe(); clearRegisteredProcessCaches(); mockStore.clear(); mockNet.calls = []; seed(param, answer(99), HOUR);
		const fresh = await restore();
		expect(mockNet.calls).toHaveLength(0);
		expect(fresh.saves.filter((s)=>s.chartObj)).toHaveLength(1);
	});
	test('其他请求不受影响:同一参数的普通取盘遇到两天前的条目照旧重算,旧结果不进内存缓存', async ()=>{
		const param = { date: '2026/07/21', time: '08:30:00' };
		seed(param, answer(99), 48 * HOUR);
		const shown = await fetchRestoredChart(param);
		expect(shown[BOOT_STALE_KEY]).toBeGreaterThan(24 * HOUR);
		expect(mockNet.calls).toHaveLength(0);
		expect((await fetchChart(param)).Result.chart.asc).toBe(100);
		expect(mockNet.calls).toHaveLength(1);
	});
});
