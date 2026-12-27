// 择日十页前后一致的几处(地点时区 / 撤销 / 快照判读 / 进度 / 存档):
//   开扫即作废上一轮的快照判读,取消后按部分结果重预取;从主盘重载、播种、内嵌盘都按对应那一天求时区;
//   存下的地点没写 zoneAuto = 定下的时区;「撤销载入」把参数 / 本命 / 时间地点一起撤回;三式冻结本命输入框;
//   「已扫至」不多算一天;旧版同 id 方案载入即修;CSV 标部分 / 截断、防公式;取消说明用各家动作词;
//   排序状态在按钮读屏名里;旧结果不给导日历文件。
jest.mock('../../../divination/zeri/scanOrchestrator', ()=>({
	...jest.requireActual('../../../divination/zeri/scanOrchestrator'),
	runSegmentedRemoteScan: jest.fn(),
	runScan: jest.fn(),
}));
jest.mock('../../../services/electionScan', ()=>({
	...jest.requireActual('../../../services/electionScan'),
	fetchIndiaElectionExplain: jest.fn(async ()=>({ tree: { kind: 'leaf', pass: true, actual: '本轮' } })),
	fetchElectionExplain: jest.fn(async ()=>({ tree: { kind: 'leaf', pass: true, actual: '本轮' } })),
}));
jest.mock('../../../divination/zeri/sanshiZeriScanEngine', ()=>({
	...jest.requireActual('../../../divination/zeri/sanshiZeriScanEngine'),
	scanSanshi: jest.fn(async ()=>({ intervals: [], truncated: false })),
}));
// 只替换存文件本身;其余(存后提示用的 describeSaveResult 等)用真实现,否则存后提示在异步回调里抛错、整个测试进程退出
jest.mock('../../../utils/fileSave', ()=>({ ...jest.requireActual('../../../utils/fileSave'), saveBlobSmart: jest.fn(()=>'saved') }));
jest.mock('../../amap/GeoCoordModal', ()=>{
	const R = require('react');
	const calls = [];
	const Mock = (props)=>{ calls.push(props); return R.createElement('span', { className: 'mock-geo-modal' }, props.children); };
	Mock.calls = calls;
	return { __esModule: true, default: Mock };
});

import { resolveGeoZone } from '../../../utils/timezone';
import { zeriGeoFromFields, zeriGeoFromPick, zeriInitialGeo, zeriPlotZone } from '../zeriHostUtils';
import { zeriPayloadToStatePatch, buildZeriCasePayload } from '../zeriCaseRestore';
import { toCsv } from '../zeriTreeOps';
import { makeSchemeStore } from '../../../divination/zeri/schemeStore';
import { buildHuangliZeriSnapshotExtra } from '../../../divination/zeri/huangliZeriSnapshot';
import { buildQimenZeriSnapshotExtra } from '../../../divination/zeri/qimenZeriSnapshot';
import { zeriCancelledText } from '../../../divination/zeri/zeriExplainText';
import { newBaziLeaf } from '../../../divination/zeri/baziZeriConditionTypes';
import * as stores from '../../../divination/zeri/schemeStore';
import { mountPage, pageProps } from './helpers/findPage';

const orchestrator = require('../../../divination/zeri/scanOrchestrator');
const { saveBlobSmart } = require('../../../utils/fileSave');
const GeoMock = require('../../amap/GeoCoordModal').default;
const abortErr = ()=>{ const e = new Error('aborted'); e.name = 'AbortError'; return e; };
const stubSetState = (h)=>{ h.setState = function(p, cb){ const patch = typeof p === 'function' ? p(this.state) : p; if(patch){ this.state = { ...this.state, ...patch }; } if(cb){ cb(); } }; };
const flush = ()=>new Promise((r)=>setTimeout(r, 0));
const NY = { gpsLat: 40.7128, gpsLon: -74.006 };
const nyZone = (d)=>resolveGeoZone({ gpsLat: NY.gpsLat, gpsLng: NY.gpsLon }, d);
const nyFields = { gpsLat: { value: NY.gpsLat }, gpsLon: { value: NY.gpsLon }, zone: { value: nyZone('2000-07-01') }, pos: { value: '纽约' } };

let pg = null;
beforeEach(()=>{ window.localStorage.clear(); GeoMock.calls.length = 0; });
afterEach(()=>{ if(pg){ pg.unmount(); pg = null; } document.body.innerHTML = ''; jest.clearAllMocks(); });

describe('快照判读不串轮', ()=>{
	test('🔴 印度:开扫即清缓存并推进代次;取消后按部分结果重预取(不挂上一轮的判读)', async ()=>{
		const Host = require('../IndiaZeriMain').default;
		const h = new Host({});
		stubSetState(h);
		h.state = { ...h.state, tree: { ...h.state.tree, children: [require('../../../divination/zeri/indiaZeriConditionTypes').newIndiaLeaf('tithi')] } };
		h._snapshotExplains = [{ tree: { actual: '上一轮' } }];
		h._explainEpoch = 5;
		let seen = null;
		orchestrator.runSegmentedRemoteScan.mockImplementation(async ({ onProgress })=>{
			seen = { cache: h._snapshotExplains, epoch: h._explainEpoch };
			onProgress({ done: 1, total: 3, hits: 1, partial: [{ start: '2026-01-01 01:00', end: '2026-01-01 02:00', pick: '2026-01-01 01:01' }], at: '2026-01-31' });
			throw abortErr();
		});
		await h.runSearch();
		expect(seen.cache).toBe(null);
		expect(seen.epoch).toBeGreaterThan(5);
		await flush(); await flush();
		expect(h._snapshotExplains).toEqual([{ tree: { kind: 'leaf', pass: true, actual: '本轮' } }]);
	});
	test('🔴 天星:开扫清掉上一轮的预取判读;取消后按部分结果重预取', async ()=>{
		const Host = require('../TianxingElectionMain').default;
		const h = new Host({});
		stubSetState(h);
		h.state = { ...h.state, snapshotExplains: [{ tree: 'old' }], cfg: { ...h.state.cfg, gpsLat: 30, gpsLon: 120 }, tree: { kind: 'group', op: 'all', children: [require('../../../divination/zeri/conditionTypes').newLeaf('aspect')] } };
		let seen = 'unset';
		orchestrator.runScan.mockImplementation(async ({ onProgress })=>{
			seen = h.state.snapshotExplains;
			onProgress({ done: 1, total: 2, hits: 1, partial: [{ start: '2026-01-01 01:00', end: '2026-01-01 02:00', durationMin: 60 }], at: '2026-01-31' });
			throw abortErr();
		});
		await h.runSearch();
		expect(seen).toBe(null);
		await flush(); await flush();
		expect(Array.isArray(h.state.snapshotExplains)).toBe(true);
		expect(h.state.snapshotExplains[0].tree.actual).toBe('本轮');
	});
});

describe('时区按对应那一天求', ()=>{
	test('🔴 从主盘重载:按起始日求(主盘是夏天出生的 −04:00,起始日在十二月应是 −05:00)', ()=>{
		expect(nyFields.zone.value).toBe(nyZone('2000-07-01'));
		const g = zeriGeoFromFields(nyFields, '2026-12-01');
		expect(g.zone).toBe(nyZone('2026-12-01'));
		expect(g.zone).not.toBe(nyFields.zone.value);
		// 宿主:钉在十二月的「此刻」,起始日放在七月 —— 按起始日求得 −04:00,不按今天(−05:00)
		jest.useFakeTimers('modern');
		jest.setSystemTime(new Date('2026-12-10T15:00:00Z'));
		try{
			const winterFields = { ...nyFields, zone: { value: nyZone('2000-01-01') } };
			const Host = require('../BaziZeriMain').default;
			const h = new Host({ fields: winterFields });
			stubSetState(h);
			h.state = { ...h.state, cfg: { ...h.state.cfg, startDate: '2027-07-15' } };
			h.reloadFromBoard();
			expect(nyZone('2027-07-15')).not.toBe(nyZone('2026-12-10'));
			expect(h.state.geo.zone).toBe(nyZone('2027-07-15'));
		}finally{ jest.useRealTimers(); }
	});
	test('🔴 播种「此刻」按该地今天的时区(不按出生那天的)', ()=>{
		jest.useFakeTimers('modern');
		jest.setSystemTime(new Date('2026-12-10T15:00:00Z'));
		try{
			const { geo, nowText } = zeriInitialGeo(nyFields);
			expect(geo.zone).toBe(nyZone('2026-12-10'));
			expect(nowText).toBe('2026-12-10 10:00:00');
		}finally{ jest.useRealTimers(); }
	});
	test('🔴 内嵌盘:点选(冻结)按扫描时区;否则按起盘那天求', ()=>{
		const g = { ...NY, zone: nyZone('2026-07-01'), zoneAuto: true };
		expect(zeriPlotZone(g, '2026-12-01 10:00:00', false)).toBe(nyZone('2026-12-01'));
		expect(zeriPlotZone(g, '2026-12-01 10:00:00', true)).toBe(nyZone('2026-07-01'));
		expect(zeriPlotZone({ zone: '+06:00' }, '2026-12-01 10:00:00', false)).toBe('+06:00');
		const Host = require('../BaziZeriMain').default;
		const h = new Host({});
		h.state = { ...h.state, geo: g, pickText: '2026-12-01 10:00:00' };
		expect(h.buildFields(false).zone.value).toBe(nyZone('2026-12-01'));
	});
	test('🔴 工作台:坐标没变、时区被换成别的值(重载带回出生那天的)也按起始日重求', ()=>{
		const base = pageProps({ cfg: { startDate: '2026-12-01', startTime: '00:00', endDate: '2026-12-02', endTime: '23:59' }, geo: { ...NY, zone: nyZone('2026-12-01'), zoneAuto: true } });
		pg = mountPage('BaziZeriWorkbench');
		pg.render(base);
		expect(base.onGeoChange).not.toHaveBeenCalled();
		pg.render({ ...base, geo: { ...base.geo, zone: nyZone('2026-07-01') } });
		expect(base.onGeoChange).toHaveBeenCalledWith(expect.objectContaining({ zone: nyZone('2026-12-01') }));
		// 两个选点弹窗带上各自那一天(弹窗里的时区预览与写入同一天)
		const dates = GeoMock.calls.map((p)=>p.date);
		expect(dates).toContain('2026-12-01');
	});
	test('🔴 存下的地点没写 zoneAuto = 定下的时区,不沿用会话里的「按地点自动」', ()=>{
		const live = { ...NY, zone: '-05:00', zoneAuto: true };
		const saved = { gpsLat: 30, gpsLon: 120, zone: '+06:00', pos: '某地' };
		expect(zeriGeoFromPick(live, saved, '2026-01-01').zoneAuto).toBe(false);
		expect(zeriGeoFromPick(live, { ...live, zone: '-04:00' }, null).zoneAuto).toBe(true);   // 自动重求那一下照旧
		expect(zeriPayloadToStatePatch({ geo: saved }, { geo: live }).geo.zoneAuto).toBe(false);
	});
});

describe('撤销载入', ()=>{
	test('🔴 撤回条件、参数、本命与时间地点(此前只撤条件树)', ()=>{
		const store = stores.baziZeriSchemeStore;
		const tree0 = { kind: 'group', children: [newBaziLeaf('shensha_has')] };
		const schemeTree = { kind: 'group', children: [] };
		store.saveScheme('甲', { cfg: { startDate: '2025-01-01', endDate: '2025-01-02' }, geo: { pos: '北京', zone: '+08:00' }, options: { timeAlg: 3 }, natal: { label: '方案本命' }, natalInput: { date: '1990-01-01' } }, schemeTree);
		const p = pageProps({ options: { timeAlg: 0 }, getSchemeOptions: ()=>({ timeAlg: 0, page: 'P' }), natal: { label: '会话本命' }, natalInput: { date: '2000-01-01' }, tree: tree0 });
		pg = mountPage('BaziZeriWorkbench');
		pg.render(p);
		pg.openManager();
		pg.click('连时间地点载入');
		const loaded = p.onTreeChange.mock.calls[0][0];
		pg.render({ ...p, tree: loaded });
		[p.onCfgChange, p.onGeoChange, p.onOptionsChange, p.onNatalInputChange, p.onRestoreNatal, p.onTreeChange].forEach((f)=>f.mockClear());
		pg.click('撤销载入');
		expect(p.onTreeChange).toHaveBeenCalledWith(tree0);
		expect(p.onCfgChange).toHaveBeenCalledWith(p.cfg);
		expect(p.onGeoChange).toHaveBeenCalledWith(expect.objectContaining({ pos: '杭州', zone: '+08:00' }));
		expect(p.onOptionsChange).toHaveBeenCalledWith({ timeAlg: 0, page: 'P' }, { source: 'undo' });
		expect(p.onRestoreNatal).toHaveBeenCalledWith({ label: '会话本命' });
		expect(p.onNatalInputChange).toHaveBeenCalledWith({ date: '2000-01-01' });
	});
	test('🔴 天星:连盘面(宫制 / 黄道)与时间段地点一起撤回；只载条件时时间地点留当前的', ()=>{
		const { tianxingSchemeStore } = require('../../../divination/zeri/schemeStore');
		const { newLeaf } = require('../../../divination/zeri/conditionTypes');
		const tree0 = { kind: 'group', op: 'all', children: [newLeaf('aspect')] };
		tianxingSchemeStore.saveScheme('旧', { startDate: '2025-01-01', endDate: '2025-01-02', pos: '北京', hsys: 3, zodiacal: 1 }, { kind: 'group', op: 'all', children: [] });
		const flatCfg = { startDate: '2026-01-01', startTime: '00:00', endDate: '2026-01-02', endTime: '23:59', zone: '+08:00', gpsLat: 30, gpsLon: 120, pos: '杭州', hsys: 0, zodiacal: 0 };
		const p = pageProps({ flatCfg, onCfgPatch: jest.fn(), onFlatCfgChange: jest.fn(), onCalibreChange: jest.fn(), tree: tree0 });
		pg = mountPage('TianxingZeriWorkbench');
		pg.render(p);
		pg.openManager();
		pg.click('载入条件');
		expect(p.onFlatCfgChange).toHaveBeenLastCalledWith(expect.objectContaining({ startDate: '2026-01-01', pos: '杭州', hsys: 3, zodiacal: 1 }));
		pg.openManager();
		pg.click('连时间地点载入');
		expect(p.onFlatCfgChange).toHaveBeenLastCalledWith(expect.objectContaining({ startDate: '2025-01-01', pos: '北京', hsys: 3 }));
		const loaded = p.onTreeChange.mock.calls.pop()[0];
		pg.render({ ...p, tree: loaded });
		p.onFlatCfgChange.mockClear(); p.onTreeChange.mockClear();
		pg.click('撤销载入');
		expect(p.onTreeChange).toHaveBeenCalledWith(tree0);
		expect(p.onFlatCfgChange).toHaveBeenCalledWith(flatCfg);
	});
});

describe('三式冻结本命输入框', ()=>{
	test('🔴 扫描时冻结输入框;存案存「冻结本命 + 当时的输入框」一对', async ()=>{
		const Host = require('../SanshiZeriMain').default;
		const h = new Host({});
		stubSetState(h);
		h.state = { ...h.state, natal: { label: '本命甲' }, natalInput: { date: '1990-01-01', time: '12:00' }, tree: { ...h.state.tree, children: [require('../../../divination/zeri/sanshiZeriConditionTypes').newSanshiLeaf('lr_ke_name')] } };
		await h.runSearch();
		expect(h._scanNatalInput).toEqual({ date: '1990-01-01', time: '12:00' });
		h.state = { ...h.state, natalInput: { date: '1999-09-09', time: '08:00' } };
		expect(buildZeriCasePayload(h, null).natalInput).toEqual({ date: '1990-01-01', time: '12:00' });
	});
});

describe('进度与存储', ()=>{
	test('🔴 「已扫至」不多算一天:月边界段算到前一天,末段按终点', async ()=>{
		const { runSegmentedRemoteScan } = jest.requireActual('../../../divination/zeri/scanOrchestrator');
		const ats = [];
		await runSegmentedRemoteScan({ payload: { startDate: '2026-03-15', startTime: '00:00:00', endDate: '2026-04-10', endTime: '23:59:59' }, fetchFn: async ()=>({ intervals: [] }), onProgress: (p)=>ats.push(p.at) });
		expect(ats).toEqual(['2026-03-31', '2026-04-10']);
	});
	test('🔴 旧版留下的同 id 方案:载入即给后一条换新 id 并写回', ()=>{
		window.localStorage.setItem('horosa.zeri.bazi.schemes.v1', JSON.stringify({ version: 1, history: [], schemes: [
			{ id: 's_x', name: '婚期', tree: { kind: 'group', children: [] } },
			{ id: 's_x', name: '婚期-改', tree: { kind: 'group', children: [] } },
		] }));
		const st = makeSchemeStore({ storageKey: 'horosa.zeri.bazi.schemes.v1', exportFormat: 'horosa-bazi-zeri-schemes' });
		const list = st.listSchemes();
		expect(new Set(list.map((s)=>s.id)).size).toBe(2);
		const raw = JSON.parse(window.localStorage.getItem('horosa.zeri.bazi.schemes.v1'));
		expect(new Set(raw.schemes.map((s)=>s.id)).size).toBe(2);
		st.deleteScheme(list.find((s)=>s.name === '婚期-改').id);
		expect(st.listSchemes().map((s)=>s.name)).toEqual(['婚期']);
	});
	test('🔴 CSV:以 = + - @(及全角)开头的文字格加单引号,数字不动', ()=>{
		const csv = toCsv(['a', 'b'], [[1, '-0500-01-01 00:00'], [2, '=SUM(A1)'], [3, '＋1'], [4, '甲子']]);
		expect(csv).toContain("\r\n1,'-0500-01-01 00:00\r\n");
		expect(csv).toContain("\r\n2,'=SUM(A1)\r\n");
		expect(csv).toContain("\r\n3,'＋1\r\n");
		expect(csv).toContain('\r\n4,甲子\r\n');
	});
});

describe('结果与导出', ()=>{
	const rows = [{ start: '2026-01-01 01:00', end: '2026-01-01 03:00', durationMin: 120 }, { start: '2026-01-01 05:00', end: '2026-01-01 05:30', durationMin: 30 }];
	const props = (over)=>pageProps({ tree: { kind: 'group', children: [newBaziLeaf('shensha_has')] }, ...over });
	test('🔴 导出 CSV:部分 / 截断的在文件名上标明；页面上也写明', ()=>{
		pg = mountPage('BaziZeriWorkbench');
		pg.render(props({ results: rows, cancelled: { at: '2026-01-01 10:00' } }));
		expect(pg.host.querySelector('.horosa-zeri-cancelled').textContent).toContain('只扫到 2026-01-01 10:00');
		pg.click('导出 CSV');
		expect(saveBlobSmart.mock.calls[0][0]).toContain('(部分结果)');
		pg.render(props({ results: rows, truncated: true }));
		expect(pg.host.querySelector('.zr-answer-head').textContent).toContain('已达上限截断，请缩小时间段');
		pg.click('导出 CSV');
		expect(saveBlobSmart.mock.calls[1][0]).toContain('(达上限截断)');
	});
	test('🔴 排序状态:表格写在表头上(aria-sort),按天看时写在按钮读屏名里', ()=>{
		pg = mountPage('BaziZeriWorkbench');
		pg.render(props({ results: rows }));
		expect(pg.host.querySelector('[role="table"] [role="columnheader"][aria-sort="ascending"]').textContent).toContain('开始');
		pg.choose('按天');
		pg.menu('从早到晚', '时长从短到长');
		expect(pg.btn('时长从短到长').getAttribute('aria-label')).toBe('排序：时长从短到长');
		expect(pg.host.querySelector('[aria-sort]')).toBe(null);
	});
	test('🔴 条件改过以后的旧结果不给存进日历(日期会照旧条件写进日历):结果页与看盘那一条都一样', ()=>{
		pg = mountPage('BaziZeriWorkbench');
		const p = props({ results: rows, resultsStale: true });
		pg.render(p);
		expect(pg.btn('存进日历').disabled).toBe(true);
		pg.click(pg.host.querySelector('.zr-when'));
		pg.render({ ...p, open: false });
		expect(pg.btn('存进日历', pg.host.querySelector('.zr-strip')).disabled).toBe(true);
	});
});

describe('取消说明用各家动作词', ()=>{
	test('🔴 黄历「择吉」、奇门「找局」、天星「搜索」', ()=>{
		expect(zeriCancelledText({ at: 'x' }, '择吉')).toBe('(择吉中途取消，只扫到 x：以上只是部分结果)');
		expect(buildHuangliZeriSnapshotExtra({ cfg: {}, tree: null, results: [], cancelled: { at: '2026-01-01' } })).toContain('择吉中途取消');
		expect(buildQimenZeriSnapshotExtra({ cfg: {}, geo: {}, options: {}, tree: null, results: [], cancelled: { at: '2026-01-01' } })).toContain('找局中途取消');
		const { buildTianxingSnapshot } = require('../../../divination/zeri/tianxingSnapshot');
		expect(buildTianxingSnapshot(null, {}, {}, { cfg: {}, tree: { kind: 'group', children: [] }, results: [], cancelled: { at: '2026-01-01' } })).toContain('搜索中途取消');
	});
});

describe('天星的「按地点自动」时区', ()=>{
	test('🔴 首开按当前命盘的地点在起始日求时区;起始日换了重求;跨夏令时写明', ()=>{
		const Host = require('../TianxingElectionMain').default;
		const h = new Host({ fields: nyFields });
		stubSetState(h);
		expect(h.state.cfg.zoneAuto).toBe(true);
		expect(h.state.cfg.zone).toBe(nyZone(h.state.cfg.startDate));
		const flatCfg = { ...h.state.cfg, startDate: '2026-07-01', endDate: '2026-11-30', zone: nyZone('2026-12-01') };
		const p = pageProps({ flatCfg, onCfgPatch: jest.fn(), onFlatCfgChange: jest.fn(), onCalibreChange: jest.fn(), tree: { kind: 'group', op: 'all', children: [] } });
		pg = mountPage('TianxingZeriWorkbench');
		pg.render(p);
		expect(nyZone('2026-07-01')).not.toBe(nyZone('2026-12-01'));
		expect(p.onCfgPatch).toHaveBeenCalledWith(expect.objectContaining({ zone: nyZone('2026-07-01') }));
		expect(pg.host.querySelector('.horosa-zeri-dst-note').textContent).toContain('夏令时');
	});
});
