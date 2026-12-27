// 开机首张盘的先行取盘:请求整理与 Java 白名单一致;只在「引擎在听、后端还没好、本机没有现成结果」时取;
// 任何拿不准 / 失败都返回 null,且取回的东西不进任何缓存。
import fs from 'fs';
import path from 'path';

const mockStore = new Map();
const mockWrites = [];
jest.mock('../idbCacheStore', ()=>({
	idbGet: (key)=>Promise.resolve(mockStore.has(key) ? mockStore.get(key) : null),
	idbScheduleWrite: (key, factory)=>{ mockWrites.push(key); const t = factory(); if(typeof t === 'string'){ mockStore.set(key, t); } },
}));
import { PASS_KEYS, DROP_KEYS, CORE_KEYS, toPythonChartBody, fetchBootPythonChart } from '../bootPythonChart';
import { __resetBackendBootGateForTest } from '../backendBootGate';
import { __l3KeyForTest, __clearDedupe, __dedupeStats } from '../requestDedupe';
import { ServerRoot } from '../constants';
import { newEmptyFields, fieldsToParams } from '../../models/astro/fields';

const FLAG = 'horosa.perf.bootPythonChart';
const CHART_ROOT = 'http://127.0.0.1:47399';
const SRV = path.resolve(__dirname, '../../../../astrostudysrv');
const param = (patch)=>({ ...fieldsToParams(newEmptyFields()), date: '2026/07/21', time: '08:30:00', includePrimaryDirection: false, ...patch });
const GOOD = { params: { birth: '2026-07-21 08:30:00' }, chart: { objects: [] } };

let listening; let posts; let answer;
beforeEach(()=>{
	mockStore.clear(); mockWrites.length = 0; __clearDedupe();
	window.localStorage.removeItem(FLAG);
	window.history.replaceState(null, '', `/index.html?early=1&srv=${encodeURIComponent(ServerRoot)}&chartSrv=${encodeURIComponent(CHART_ROOT)}`);
	delete window.__horosaBackendConfirmed;
	__resetBackendBootGateForTest({ retryMs: 5, giveUpMs: 120 });
	listening = new Set([CHART_ROOT]); posts = []; answer = ()=>({ ok: true, json: ()=>Promise.resolve(JSON.parse(JSON.stringify(GOOD))) });
	global.fetch = jest.fn((url, o)=>{
		if(o && o.method === 'POST'){ posts.push({ url, body: JSON.parse(o.body), headers: o.headers }); return Promise.resolve().then(answer); }
		return listening.has(new URL(url).origin) ? Promise.resolve({}) : Promise.reject(new TypeError('refused'));
	});
});

describe('请求整理', ()=>{
	test('三张键表 = Java 的白名单(从 ChartController / PdWire 源码抽键对照)', ()=>{
		const java = fs.readFileSync(path.join(SRV, 'astrostudycn/src/main/java/spacex/astrostudycn/controller/ChartController.java'), 'utf8');
		const body = java.slice(java.indexOf('getParams(){'));
		const keys = new Set([...body.matchAll(/(?:containsParam|getValueAsInt|getValueAsBool)\("(\w+)"/g)].map((m)=>m[1]));
		const batch = body.slice(body.indexOf('classicalBatch2Keys = {'));
		[...batch.slice(0, batch.indexOf('};')).matchAll(/"(\w+)"/g)].forEach((m)=>keys.add(m[1]));
		const wire = fs.readFileSync(path.join(SRV, 'basecomm/src/main/java/spacex/basecomm/constants/PdWire.java'), 'utf8');
		const table = wire.slice(wire.indexOf('SETTING_KEYS = new String[] {'));
		[...table.slice(0, table.indexOf('};')).matchAll(/"(\w+)"/g)].forEach((m)=>keys.add(m[1]));
		expect(keys.size).toBeGreaterThan(80);
		const gps = ['gpsLat', 'gpsLon'];   // Java 收下但转交前摘掉
		expect([...keys].filter((k)=>!gps.includes(k)).sort()).toEqual([...new Set([...PASS_KEYS, ...CORE_KEYS])].sort());
		expect(PASS_KEYS.filter((k)=>DROP_KEYS.includes(k) || CORE_KEYS.includes(k))).toEqual([]);
	});
	test('缺省盘:整理后只剩引擎要的键,布尔成真布尔、制式成整数', ()=>{
		const body = toPythonChartBody(param());
		expect(body).toBeTruthy();
		DROP_KEYS.forEach((k)=>expect(body).not.toHaveProperty(k));
		['tradition', 'strongRecption', 'virtualPointReceiveAsp', 'simpleAsp', 'southchart', 'predictive', 'includePrimaryDirection']
			.forEach((k)=>expect(typeof body[k]).toBe('boolean'));
		expect(Number.isInteger(body.hsys) && Number.isInteger(body.zodiacal) && Number.isInteger(body.doubingSu28)).toBe(true);
		expect(toPythonChartBody(param({ predictive: undefined })).predictive).toBe(true);
		expect(toPythonChartBody(param({ tradition: 1 })).tradition).toBe(true);
	});
	test('拿不准的一律不先画:公元前 / 郑式恒星制 / 没见过的键 / 缺地点 / 怪布尔', ()=>{
		[{ date: '-0100/07/21' }, { ad: -1 }, { doubingSu28: 4 }, { brandNewOption: 1 }, { lat: '' }, { tradition: 'maybe' }, { hsys: 'x' }, { pdaspects: '[0]' }]
			.forEach((patch)=>expect(toPythonChartBody(param(patch))).toBeNull());
		expect(toPythonChartBody(null)).toBeNull();
	});
});

describe('什么时候先取', ()=>{
	test('引擎在听、后端没起:只取一次、普通 JSON、不进任何缓存', async ()=>{
		const res = await fetchBootPythonChart(param());
		expect(res).toEqual(GOOD);
		expect(posts).toHaveLength(1);
		expect(posts[0].url).toBe(`${CHART_ROOT}/boot_chart`);
		expect(Object.keys(posts[0].headers)).toEqual(['Content-Type']);
		expect(mockWrites).toHaveLength(0);
		expect(__dedupeStats()).toEqual({ inflight: 0, done: 0, warm: 0 });
	});
	test('不取:开关关 / 不是提前导航 / 后端已在听 / 壳已确认 / 本机有现成结果', async ()=>{
		window.localStorage.setItem(FLAG, '0');
		expect(await fetchBootPythonChart(param())).toBeNull();
		window.localStorage.removeItem(FLAG);
		window.history.replaceState(null, '', '/index.html');
		__resetBackendBootGateForTest({ retryMs: 5, giveUpMs: 120 });
		expect(await fetchBootPythonChart(param())).toBeNull();
		window.history.replaceState(null, '', `/index.html?early=1&chartSrv=${encodeURIComponent(CHART_ROOT)}`);
		__resetBackendBootGateForTest({ retryMs: 5, giveUpMs: 120 });
		window.__horosaBackendConfirmed = true;
		expect(await fetchBootPythonChart(param())).toBeNull();
		delete window.__horosaBackendConfirmed;
		const p = param();
		mockStore.set(__l3KeyForTest(`${ServerRoot}/chart`, JSON.stringify(p)), JSON.stringify({ rev: 'net-v2', at: Date.now() - 3600 * 1000, value: { Result: {} } }));
		expect(await fetchBootPythonChart(p)).toBeNull();
		expect(posts).toHaveLength(0);
	});
	test('失败一律静默返回 null:引擎没起 / 应答报错 / 老引擎没有这条路 / 断线', async ()=>{
		listening.clear();
		expect(await fetchBootPythonChart(param())).toBeNull();
		expect(posts).toHaveLength(0);
		listening.add(CHART_ROOT);
		for(const bad of [()=>({ ok: true, json: ()=>Promise.resolve({ err: 'param error' }) }), ()=>({ ok: false, status: 404 }), ()=>{ throw new TypeError('reset'); }]){
			__resetBackendBootGateForTest({ retryMs: 5, giveUpMs: 120 });
			answer = bad;
			// eslint-disable-next-line no-await-in-loop
			expect(await fetchBootPythonChart(param())).toBeNull();
		}
		expect(posts).toHaveLength(3);
	});
});
