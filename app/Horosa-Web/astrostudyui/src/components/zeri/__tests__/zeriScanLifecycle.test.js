// 择日扫描的过程与收尾:进度写人话(百分比 · 已扫至某日 · 命中数);中途取消留下的部分结果标明「只扫到某刻、只是部分」
// (表头 / 存案 / AI 快照都写);远端两家(七政 / 印度)命中边扫边上屏;起止先后连时刻一起比;后端错误码译成中文;
// 判读给不出树时写明原因;奇门存案结果全量存。
jest.mock('../../../divination/zeri/baziZeriScanEngine', ()=>({
	...jest.requireActual('../../../divination/zeri/baziZeriScanEngine'),
	scanBazi: jest.fn(),
}));
jest.mock('../../../divination/zeri/scanOrchestrator', ()=>({
	...jest.requireActual('../../../divination/zeri/scanOrchestrator'),
	runSegmentedRemoteScan: jest.fn(),
}));

import { scanProgressText, explainErrText } from '../ZeriWorkbenchShell';
import { buildZeriCasePayload, zeriPayloadToStatePatch } from '../zeriCaseRestore';
import { appendZeriHitRows, zeriCancelledText } from '../../../divination/zeri/zeriExplainText';
import { buildBaziZeriSnapshotExtra } from '../../../divination/zeri/baziZeriSnapshot';
import { remoteIntervalRows, RANGE_INVALID_MSG } from '../../../divination/zeri/scanOrchestrator';
import { humanizeScanError } from '../../../services/electionScan';
import { rangeProblem } from '../zeriTreeOps';
import { mountPage, pageProps } from './helpers/findPage';

const { scanBazi } = require('../../../divination/zeri/baziZeriScanEngine');
const orchestrator = require('../../../divination/zeri/scanOrchestrator');
const abortErr = ()=>{ const e = new Error('aborted'); e.name = 'AbortError'; return e; };
const stubSetState = (h)=>{ h.setState = function(p, cb){ const patch = typeof p === 'function' ? p(this.state) : p; if(patch){ this.state = { ...this.state, ...patch }; } if(cb){ cb(); } }; };

describe('进度与错误文字', ()=>{
	test('🔴 进度:百分比 · 已扫至某日 · 命中数(不再是「960/8760 样」「第3/12段」)', ()=>{
		expect(scanProgressText({ done: 3, total: 12, hits: 40, at: '2027-03-14 05:00' })).toBe('扫描中 25% · 已扫至 2027-03-14 · 已命中 40');
		expect(scanProgressText({ done: 0, total: 0, hits: 0 })).toBe('扫描中 0% · 已命中 0');
	});
	test('🔴 后端错误码译成中文;未知码保留原码', ()=>{
		expect(humanizeScanError({ err: 'invalid_range', detail: 'end must be after start' })).toBe('时间范围无效：结束须晚于起始');
		expect(humanizeScanError({ err: 'invalid_conditions', detail: 'bad op' })).toBe('条件设置无效，请检查各条件的取值');
		expect(humanizeScanError({ err: 'invalid_conditions', detail: '缺星名' })).toBe('条件设置无效，请检查各条件的取值(缺星名)');
		expect(humanizeScanError({ err: 'internal', detail: 'explain failed' })).toContain('本地计算服务出错');
		expect(humanizeScanError({ err: 'weird', detail: 'x' })).toBe('扫描失败(weird: x)');
		expect(humanizeScanError(null)).toContain('本地计算服务没有响应');
		expect(humanizeScanError(null)).not.toMatch(/[a-z]+\.[a-z]+\.failed/);
	});
	test('判读给不出树:写明原因', ()=>{
		expect(explainErrText('no_pan')).toContain('排不出盘');
		expect(explainErrText('no_day')).toContain('黄历日课');
		expect(explainErrText('')).toContain('没有返回结果');
	});
	test('🔴 起止先后连时刻一起比:同一天 18:00 → 06:00 拒(远端两家此前只比日期,放行后回英文串)', async ()=>{
		const { runSegmentedRemoteScan } = jest.requireActual('../../../divination/zeri/scanOrchestrator');
		const fetchFn = jest.fn();
		await expect(runSegmentedRemoteScan({ payload: { startDate: '2026-08-01', startTime: '18:00:00', endDate: '2026-08-01', endTime: '06:00:59' }, fetchFn })).rejects.toThrow(RANGE_INVALID_MSG);
		expect(fetchFn).not.toHaveBeenCalled();
		expect(rangeProblem({ startDate: '2026-08-01', startTime: '18:00', endDate: '2026-08-01', endTime: '06:00' })).toBe(RANGE_INVALID_MSG);
		expect(rangeProblem({ startDate: '2026-08-01', startTime: '06:00', endDate: '2026-08-01', endTime: '18:00' })).toBe('');
		expect(rangeProblem({ startDate: '2026-08-02', endDate: '2026-08-01' }, true)).toBe(RANGE_INVALID_MSG);
		expect(rangeProblem({ startDate: '2026-08-01', endDate: '2026-08-01' }, true)).toBe('');
	});
});

// 一进来是空的:这里放一条才找得起来
const oneLeaf = (h, mod, make, type)=>({ ...h.state.tree, children: [require(`../../../divination/zeri/${mod}`)[make](type)] });

describe('中途取消', ()=>{
	test('🔴 八字宿主:取消后留下已扫出的部分结果,并记下只扫到哪一刻', async ()=>{
		const partial = [{ start: '2026-01-01 01:00', end: '2026-01-01 03:00', durationMin: 120 }];
		scanBazi.mockImplementation(async ({ onProgress })=>{
			onProgress({ done: 96, total: 960, hits: 1, partial, at: '2026-01-04 23:00' });
			throw abortErr();
		});
		const Host = require('../BaziZeriMain').default;
		const h = new Host({});
		stubSetState(h);
		h.setState({ tree: oneLeaf(h, 'baziZeriConditionTypes', 'newBaziLeaf', 'shensha_has') });
		await h.runSearch();
		expect(h.state.scanning).toBe(false);
		expect(h.state.results).toEqual(partial);
		expect(h.state.cancelled).toEqual({ at: '2026-01-04 23:00' });
		// 存案标明;载回仍标明
		const payload = buildZeriCasePayload(h, null);
		expect(payload.cancelled).toEqual({ at: '2026-01-04 23:00' });
		expect(zeriPayloadToStatePatch(payload, { cancelled: null }).cancelled).toEqual({ at: '2026-01-04 23:00' });
		expect(zeriPayloadToStatePatch({ ...payload, cancelled: undefined }, { cancelled: { at: 'x' } }).cancelled).toBe(null);
		// AI 快照写明只是部分
		expect(h.composeAiSnapshot('')).toContain(zeriCancelledText({ at: '2026-01-04 23:00' }));
		// 重扫清掉标记
		scanBazi.mockImplementation(async ()=>({ intervals: [], truncated: false }));
		await h.runSearch();
		expect(h.state.cancelled).toBe(null);
	});
	test('🔴 搜到一半服务断了:留下已扫出的,标明只扫到哪一刻;还没命中也标明；一步没扫成的只报原因', async ()=>{
		const partial = [{ start: '2026-01-01 01:00', end: '2026-01-01 03:00', durationMin: 120 }];
		const run = async (steps)=>{
			scanBazi.mockImplementation(async ({ onProgress })=>{ steps.forEach((p)=>onProgress(p)); throw new Error('服务断了'); });
			const Host = require('../BaziZeriMain').default;
			const h = new Host({});
			stubSetState(h);
			h.setState({ tree: oneLeaf(h, 'baziZeriConditionTypes', 'newBaziLeaf', 'shensha_has') });
			await h.runSearch();
			return h;
		};
		const a = await run([{ done: 96, total: 960, hits: 1, partial, at: '2026-01-04 23:00' }]);
		expect([a.state.scanning, a.state.scanErr, a.state.results, a.state.cancelled]).toEqual([false, '服务断了', partial, { at: '2026-01-04 23:00', broke: true }]);
		expect(buildZeriCasePayload(a, null).cancelled).toEqual({ at: '2026-01-04 23:00', broke: true });
		expect(a.composeAiSnapshot('')).toContain(zeriCancelledText({ at: '2026-01-04 23:00', broke: true }));
		const none = await run([{ done: 96, total: 960, hits: 0, partial: [], at: '2026-01-04 23:00' }]);
		expect([none.state.results, none.state.cancelled]).toEqual([[], { at: '2026-01-04 23:00', broke: true }]);
		const zero = await run([]);
		expect([zero.state.scanErr, zero.state.results, zero.state.cancelled]).toEqual(['服务断了', null, null]);
	});
	test('🔴 十门搜索断了都走同一条路', ()=>{
		const fs = require('fs'); const path = require('path');
		const dir = path.resolve(__dirname, '..');
		const hosts = fs.readdirSync(dir).filter((f)=>/(ZeriMain|ElectionMain)\.js$/.test(f) && f !== 'ZeriMain.js');
		expect(hosts).toHaveLength(10);
		expect(hosts.filter((f)=>!/scanErr: [^\n]*(brokenScanState\(this\)|\.\.\.broke)/.test(fs.readFileSync(path.join(dir, f), 'utf8')))).toEqual([]);
	});
	test('🔴 七政宿主:命中边扫边上屏(按完成时同一套映射);取消留着这部分', async ()=>{
		orchestrator.runSegmentedRemoteScan.mockImplementation(async ({ onProgress })=>{
			onProgress({ done: 3, total: 12, hits: 1, partial: [{ start: '2026-01-01 01:00', end: '2026-01-01 03:00', pick: '2026-01-01 01:01' }], at: '2026-03-31' });
			throw abortErr();
		});
		const Host = require('../QizhengZeriMain').default;
		const h = new Host({});
		stubSetState(h);
		h.setState({ tree: oneLeaf(h, 'qizhengZeriConditionTypes', 'newQizhengLeaf', Object.keys(require('../../../divination/zeri/qizhengZeriConditionTypes').QIZHENG_CONDITION_TYPES)[0]) });
		await h.runSearch();
		expect(h.state.results).toEqual(remoteIntervalRows([{ start: '2026-01-01 01:00', end: '2026-01-01 03:00', pick: '2026-01-01 01:01' }]));
		expect(h.state.results[0].durationMin).toBe(120);
		expect(h.state.cancelled).toEqual({ at: '2026-03-31' });
	});
	test('快照:清单末尾写「只是部分结果」;取消前没有命中写明', ()=>{
		const lines = [];
		appendZeriHitRows(lines, [{ start: 'a', end: 'b' }], { cancelled: { at: '2026-01-04 23:00' }, explainRows: 0, maxRows: 60 });
		expect(lines[lines.length - 1]).toBe('(择时中途取消，只扫到 2026-01-04 23:00：以上只是部分结果)');
		const empty = buildBaziZeriSnapshotExtra({ cfg: {}, geo: {}, natal: null, tree: null, results: [], truncated: false, cancelled: { at: '2026-01-04' } });
		expect(empty).toContain('取消之前没有命中');
	});
	test('页面上:找的途中写到哪天了;停下后写「只扫到某刻、只是部分结果」，不写「共 N 个」', ()=>{
		const pg = mountPage('BaziZeriWorkbench');
		const { newBaziLeaf } = require('../../../divination/zeri/baziZeriConditionTypes');
		const props = pageProps({ tree: { kind: 'group', children: [newBaziLeaf('shensha_has')] }, scanning: true, progress: { done: 1, total: 4, hits: 0, at: '2026-01-02 00:00' } });
		pg.render(props);
		const answer = ()=>pg.host.querySelector('.zr-answer').textContent;
		expect(pg.host.querySelector('.zr-answer-head [role="status"]').textContent).toBe('扫描中 25% · 已扫至 2026-01-02 · 已命中 0');
		expect(pg.host.querySelector('.zr-answer').getAttribute('aria-busy')).toBe('true');
		expect(pg.host.querySelector('[role="progressbar"]').getAttribute('aria-valuenow')).toBe('25');
		pg.render({ ...props, scanning: false, progress: null, results: [{ start: '2026-01-01 01:00', end: '2026-01-01 03:00', durationMin: 120 }], cancelled: { at: '2026-01-04 23:00' } });
		expect(answer()).toContain('已取消 · 只扫到 2026-01-04 23:00');
		expect(answer()).toContain('以下 1 个时段只是部分结果');
		expect(answer()).not.toContain('共 1 个时段');
		// 停下时一个还没找到:没看完整段,不能说「时间范围内没有」;看完了一个也没有才这么说
		pg.render({ ...props, scanning: false, progress: null, results: [], cancelled: { at: '2026-01-04 23:00' } });
		expect(answer()).toContain('取消之前没有命中');
		expect(answer()).not.toContain('时间范围内无满足条件的时辰');
		expect(answer()).not.toContain('共 0 个时段');
		pg.render({ ...props, scanning: false, progress: null, results: [], cancelled: null });
		expect(answer()).toContain('时间范围内无满足条件的时辰');
		pg.unmount();
	});
	test('边扫边出:命中的先上屏、点得开;还没扫完不给存进日历 / 导出', ()=>{
		const pg = mountPage('BaziZeriWorkbench');
		const { newBaziLeaf } = require('../../../divination/zeri/baziZeriConditionTypes');
		const rows = [{ start: '2026-01-01 01:00', end: '2026-01-01 03:00', durationMin: 120 }];
		const props = pageProps({ tree: { kind: 'group', children: [newBaziLeaf('shensha_has')] }, scanning: true, progress: { done: 1, total: 4, hits: 1, at: '2026-01-02' }, results: rows });
		pg.render(props);
		pg.click(pg.host.querySelector('.zr-when'));
		expect(props.onPickInterval).toHaveBeenCalledWith(rows[0], 'start');
		expect(pg.btn('导出 CSV')).toBeFalsy();
		expect(pg.btn('存进日历', pg.host.querySelector('.zr-answer'))).toBeFalsy();
		pg.unmount();
	});
	test('扫描出错:写明原因(读屏当场念),不留着「扫描中」', ()=>{
		const pg = mountPage('BaziZeriWorkbench');
		pg.render(pageProps({ scanErr: '扫描失败(weird: x)' }));
		pg.click('择时结果 →');
		expect(pg.host.querySelector('.zr-answer [role="alert"]').textContent).toBe('扫描失败(weird: x)');
		expect(pg.host.querySelector('[role="progressbar"]')).toBe(null);
		pg.unmount();
	});
});

describe('奇门存案', ()=>{
	test('🔴 结果全量存(此前只存前 200 行却不标截断);取消的部分结果标明', ()=>{
		const Host = require('../QimenZeriMain').default;
		const h = new Host({});
		const rows = Array.from({ length: 350 }, (_, i)=>({ start: `r${i}`, end: `e${i}` }));
		h.state = { ...h.state, results: rows, truncated: false, cancelled: { at: '2026-01-01 00:00' }, tree: { kind: 'group', children: [] } };
		const extra = h.casePayloadExtra();
		expect(extra.zeri.results.length).toBe(350);
		expect(extra.zeri.cancelled).toEqual({ at: '2026-01-01 00:00' });
	});
});
