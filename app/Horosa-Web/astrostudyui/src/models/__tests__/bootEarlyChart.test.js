// 开机首张盘先画引擎给的那一份:它只放在 bootEarly、只供占星主页;主盘状态 / AI 快照 / 技法联动只认正式结果。
import fs from 'fs';
import path from 'path';
jest.mock('../../utils/bootPythonChart', ()=>({ fetchBootPythonChart: jest.fn() }));
jest.mock('../../services/astro', ()=>({ fetchChart: jest.fn() }));
jest.mock('../../utils/astroAiSnapshot', ()=>({ __esModule: true, saveAstroAISnapshotLazy: jest.fn(), saveAstroAISnapshot: jest.fn(()=>null), loadAstroAISnapshot: jest.fn(()=>({ content: '上周那张盘' })), getAstroAISnapshotForCurrent: jest.fn((c)=>(c ? { content: `正文 ${c.chart.asc}` } : { content: '上周那张盘' })) }));
import { runSaga } from 'redux-saga';
import { select, call, put } from 'redux-saga/effects';
import model from '../astro';
import { fetchBootPythonChart } from '../../utils/bootPythonChart';
import { fetchChart } from '../../services/astro';
import { saveAstroAISnapshotLazy } from '../../utils/astroAiSnapshot';
import { takeChartCommitTicket } from '../astro/chartFlow';
import { bootChartOrNow } from '../app';
import { getAstroCachedContent } from '../../utils/aiExport/snapshotLookup';
import { extractAstroContent } from '../../utils/aiExport/extractors';
import { setGlobalStore } from '../../utils/storageutil';
import { readSource } from '../../utils/__tests__/helpers/sourceSet';

const RECORD = { cid: null, birth: '2026-07-21 08:30:00', ad: 1, zone: '+08:00', lat: '26n04', lon: '119e19', name: '测', pos: '福州', memoAstro: '备注', bootRestore: true };
const chart = (extra)=>({ params: { birth: '2026-07-21 08:30:00' }, chart: { asc: 100, ...extra } });
const later = ()=>{ let go; const p = new Promise((r)=>{ go = r; }); return { p, go }; };
const tick = ()=>new Promise((r)=>setTimeout(r, 5));

function world(patch){
	const w = { state: { astro: { ...model.state, bootChartRestore: 'pending', ...patch } }, log: [], tasks: [] };
	w.run = (name, payload)=>runSaga({
		dispatch: (a)=>{
			w.log.push(a.type);
			if(model.reducers[a.type]){ w.state = { astro: model.reducers[a.type](w.state.astro, a) }; }else if(model.effects[a.type] && a.type !== 'doHook'){ w.tasks.push(w.run(a.type, a.payload)); }
		},
		getState: ()=>w.state,
	}, function* (){ yield* model.effects[name]({ payload }, { call, put, select }); }).done;
	return w;
}

beforeEach(()=>{ jest.clearAllMocks(); });

describe('开机首张盘先画引擎给的那一份', ()=>{
	test('先画:chartObj 仍空、无快照无联动;正式结果到:整份换掉,最后状态与没先画时相同', async ()=>{
		const formal = later();
		fetchBootPythonChart.mockResolvedValue(chart());
		fetchChart.mockReturnValue(formal.p);
		const w = world();
		const done = w.run('fetchByChartData', RECORD);
		await tick();
		expect(w.state.astro.chartObj).toBeNull();
		expect(w.state.astro.bootEarly.chartObj.chart.asc).toBe(100);
		expect(w.state.astro.bootEarly.chartObj.params).toMatchObject({ name: '测', pos: '福州' });
		expect(w.state.astro.bootEarly.fields.memoAstro.value).toBe('备注');
		expect(saveAstroAISnapshotLazy).not.toHaveBeenCalled();
		expect(w.log).not.toContain('doHook');
		formal.go({ ResultCode: 0, Result: chart({ nongli: { birth: 'x' } }) });
		await done;
		expect(w.state.astro.bootEarly).toBeNull();
		expect(w.state.astro.chartObj.chart.nongli).toBeTruthy();
		expect(saveAstroAISnapshotLazy).toHaveBeenCalledTimes(1);

		fetchBootPythonChart.mockResolvedValue(null);
		fetchChart.mockResolvedValue({ ResultCode: 0, Result: chart({ nongli: { birth: 'x' } }) });
		const plain = world();
		await plain.run('fetchByChartData', RECORD);
		const strip = (s)=>JSON.parse(JSON.stringify({ ...s, chartObj: { ...s.chartObj, chartId: '' } }));
		expect(strip(w.state.astro)).toEqual(strip(plain.state.astro));
	});
	test('正式结果取不到:先画的留着,主盘仍空、照旧标 failed', async ()=>{
		fetchBootPythonChart.mockResolvedValue(chart());
		const formal = later();
		fetchChart.mockReturnValue(formal.p);
		const w = world();
		const done = w.run('fetchByChartData', RECORD);
		await tick();
		formal.go(undefined);
		await done;
		expect(w.state.astro.chartObj).toBeNull();
		expect(w.state.astro.bootEarly).toBeTruthy();
		expect(w.state.astro.bootChartRestore).toBe('failed');
	});
	test('🔴 没有上次的盘、没登录:「此刻」盘等登录检查之前先画;随后正式起的同一份字段,到了整份换掉,最后状态与没先画时相同', async ()=>{
		const open = async (early)=>{
			fetchBootPythonChart.mockResolvedValue(early);
			const w = world({ bootChartRestore: null });
			const fields = w.state.astro.fields;
			await w.run('drawNowChartEarly', {});
			await tick();
			const mid = { early: w.state.astro.bootEarly, chart: w.state.astro.chartObj, shots: saveAstroAISnapshotLazy.mock.calls.length, param: fetchBootPythonChart.mock.calls[0][0] };
			fetchChart.mockResolvedValue({ ResultCode: 0, Result: chart({ nongli: { birth: 'x' } }) });
			await w.run('nowChart', { fields, asNewChart: true });
			return { mid, sent: fetchChart.mock.calls[0][0], end: JSON.parse(JSON.stringify({ ...w.state.astro, chartObj: { ...w.state.astro.chartObj, chartId: '' }, fields: null, bootNowTicket: 0 })) };
		};
		const a = await open(chart());
		expect(a.mid.early.chartObj.chart.asc).toBe(100);
		expect(a.mid.chart).toBeNull();
		expect(a.mid.shots).toBe(0);
		expect(a.mid.param).toEqual(a.sent);   // 先画的与正式的是同一张盘
		expect(a.end.bootEarly).toBeNull();
		expect(a.end.chartObj.chart.nongli).toBeTruthy();
		jest.clearAllMocks();
		expect((await open(null)).end).toEqual(a.end);
	});
	test('启动接线:有上次的盘走恢复;没有且没登录才先画「此刻」盘(登录过的起盘参数要等回包)', ()=>{
		const src = readSource(path.resolve(__dirname, '../app.js'));
		expect(src).toMatch(/if\(bootSnap\)\{[\s\S]{0,1400}\}else if\(!localStorage\.getItem\(Constants\.TokenKey\)\)\{\s*\n\s*dispatch\(\{ type: 'astro\/drawNowChartEarly', payload: \{\} \}\);/);
	});
	test('不先画:已有盘 / 停在别的页 / 引擎没给;途中换过盘或正式结果先到 → 作废', async ()=>{
		fetchBootPythonChart.mockResolvedValue(chart());
		const payload = (w)=>({ param: {}, fields: w.state.astro.fields, ticket: takeChartCommitTicket() });
		for(const patch of [{ chartObj: chart() }, { currentTab: 'bazi' }]){
			const w = world(patch);
			// eslint-disable-next-line no-await-in-loop
			await w.run('drawBootChartEarly', payload(w));
			expect(w.state.astro.bootEarly).toBeNull();
		}
		expect(fetchBootPythonChart).not.toHaveBeenCalled();
		const slow = later();
		fetchBootPythonChart.mockReturnValue(slow.p);
		const w = world();
		const done = w.run('drawBootChartEarly', payload(w));
		await tick();
		takeChartCommitTicket();
		slow.go(chart());
		await done;
		expect(w.state.astro.bootEarly).toBeNull();
	});
	test('先画着的时候点「重算」：重算画面上这张盘', async ()=>{
		const w = world({ bootEarly: { chartObj: chart(), fields: { mark: 1 } } });
		const seen = [];
		await runSaga({ dispatch: (a)=>seen.push(a), getState: ()=>w.state }, function* (){ yield* model.effects.recalcChart({}, { call, put, select }); }).done;
		expect(seen[0].payload.fields).toEqual({ mark: 1 });
	});
	test('主页接线:只有占星主页吃先画的那份;快照 / 预热 / 首盘信号仍只看正式 chartObj', ()=>{
		const src = readSource(path.resolve(__dirname, '../../pages/index.js'));
		expect(src).toMatch(/const bootEarly = !chartObj && currentTab === 'astrochart' \? astro\.bootEarly : null;/);
		expect(src.match(/bootEarly\.chartObj/g)).toHaveLength(1);
		expect(src).toMatch(/value=\{bootEarly \? bootEarly\.chartObj : chartObj\}/);
		const users = ['utils', 'components', 'models', 'services'].flatMap((d)=>walk(path.resolve(__dirname, '../..', d)))
			.filter((f)=>!/__tests__/.test(f) && /\bbootEarly\b/.test(fs.readFileSync(f, 'utf8'))).map((f)=>path.basename(f));
		expect(users).toEqual(['extractors.js', 'snapshotLookup.js', 'QuickDockBar.js', 'astro.js']);   // 前两处只用来判「先别给上一张的正文」
	});
});

// 先画的「此刻」盘已在屏上、后端没起齐:用户这时改了时间 / 打开了别的盘,登录检查随后才回来
describe('开机空档里用户先动手', ()=>{
	const withYear = (fields, name)=>({ ...fields, name: { value: name } });
	// checkUser 收尾那一步:等待换成手动放行
	const login = (w, fld, wait)=>runSaga({
		dispatch: (a)=>{ w.log.push(a.type); w.puts.push(a); },
		getState: ()=>w.state,
	}, function* (){ yield* bootChartOrNow(fld, select, put, ()=>call(()=>wait)); }).done;
	const start = async ()=>{
		const w = world({ bootChartRestore: null }); w.puts = [];
		fetchBootPythonChart.mockResolvedValue(chart());
		await w.run('drawNowChartEarly', {});
		await tick();
		expect(w.state.astro.bootEarly).toBeTruthy();
		return w;
	};

	test('🔴 改了时间:画面当场跟上;登录检查回来不再起「此刻」盘;落定的是用户那张', async ()=>{
		const w = await start();
		const mine = withYear(w.state.astro.fields, '我改的');
		const formal = later(); const wait = later();
		fetchBootPythonChart.mockResolvedValue(chart({ asc: 200 }));
		fetchChart.mockReturnValue(formal.p);
		const done = w.run('fetchByFields', mine);
		await tick();
		expect(w.state.astro.chartObj).toBeNull();
		expect(w.state.astro.bootEarly.fields.name.value).toBe('我改的');
		expect(w.state.astro.bootEarly.chartObj.chart.asc).toBe(200);
		const checked = login(w, w.state.astro.fields, wait.p);
		await tick();
		expect(w.puts).toEqual([]);
		formal.go({ ResultCode: 0, Result: chart({ asc: 201 }) });
		await done; wait.go(); await checked;
		expect(w.puts).toEqual([]);
		expect(w.state.astro.chartObj.chart.asc).toBe(201);
		expect(w.state.astro.fields.name.value).toBe('我改的');
		expect(w.state.astro.bootEarly).toBeNull();
	});

	test('🔴 打开了存着的命盘:同样先画、同样不被冲掉', async ()=>{
		const w = await start();
		const formal = later();
		fetchBootPythonChart.mockResolvedValue(chart({ asc: 300 }));
		fetchChart.mockReturnValue(formal.p);
		const done = w.run('fetchByChartData', { ...RECORD, bootRestore: undefined });
		await tick();
		expect(w.state.astro.bootEarly.chartObj.params.name).toBe('测');
		const wait = later();
		const checked = login(w, w.state.astro.fields, wait.p);
		formal.go({ ResultCode: 0, Result: chart({ asc: 301 }) });
		await done; wait.go(); await checked;
		expect(w.puts).toEqual([]);
		expect(w.state.astro.chartObj.chart.asc).toBe(301);
	});

	test('用户那次没取成:等过之后仍没有盘,才起「此刻」盘;没动手的照旧马上起', async ()=>{
		const w = await start();
		takeChartCommitTicket();
		await login(w, w.state.astro.fields, Promise.resolve());
		expect(w.puts.map((a)=>[a.type, a.payload.bootFirst])).toEqual([['astro/nowChart', true]]);
		const calm = await start();
		await login(calm, calm.state.astro.fields, new Promise(()=>{}));
		expect(calm.puts.map((a)=>a.type)).toEqual(['astro/nowChart']);
	});

	test('开机第一张「此刻」盘不关用户刚打开的抽屉、不清刚改的口径;平时点「此刻」照旧复位', async ()=>{
		const mine = { drawerVisible: { chartlist: true }, baziCalibreOverride: { x: 1 }, _lateZiHourUserOverrode: true };
		fetchChart.mockResolvedValue({ ResultCode: 0, Result: chart() });
		const w = world({ ...mine, bootChartRestore: null });
		await w.run('nowChart', { fields: w.state.astro.fields, asNewChart: true, bootFirst: true });
		expect(w.state.astro).toMatchObject(mine);
		expect(w.state.astro.chartObj).toBeTruthy();
		const usual = world({ ...mine, bootChartRestore: null });
		await usual.run('nowChart', { fields: usual.state.astro.fields, asNewChart: true });
		expect(usual.state.astro.drawerVisible.chartlist).toBeFalsy();
		expect(usual.state.astro.baziCalibreOverride).toEqual({});
		expect(usual.state.astro._lateZiHourUserOverrode).toBe(false);
	});

	test('🔴 AI 导出:先画的那张在屏上时不给上一次存下的正文;等正式结果到了再给它的', async ()=>{
		const astro = { chartObj: null, fields: {}, bootEarly: { chartObj: chart(), fields: {} } };
		setGlobalStore({ astro });
		expect(getAstroCachedContent()).toBe('');
		const asked = extractAstroContent({ key: 'astrochart' });
		await new Promise((r)=>setTimeout(r, 120));
		setGlobalStore({ astro: { ...astro, chartObj: chart({ asc: 9 }), bootEarly: null } });
		expect(await asked).toBe('正文 9');
		setGlobalStore({});
	});
});
function walk(dir){
	return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e)=>(e.isDirectory() ? walk(path.join(dir, e.name)) : (/\.js$/.test(e.name) ? [path.join(dir, e.name)] : [])));
}
