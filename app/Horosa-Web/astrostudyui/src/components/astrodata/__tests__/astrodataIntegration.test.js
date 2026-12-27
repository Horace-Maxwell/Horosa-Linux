// astrodataIntegration.test.js —— 名人星盘数据库「工具·数据库」页集成哨兵。
// 覆盖两条集成关键路径:
//   ① 「存进我的命盘」数据路径:名人的 chart(birth 为字符串)经 buildLocalChartRecord/upsertLocalChart 必须落库不抛;
//   ② AstrodataPage 与软件其他部分相接的两件事:存进我的命盘(去重、刷新、回执)、用某技法打开。
import AstrodataPage from '../AstrodataPage';
import { buildLocalChartRecord, upsertLocalChart } from '../../../utils/localcharts';
import { openExternalUrl } from '../../../utils/aiAnalysisDesktop';
import { ZIWEI_SETTINGS_GEN } from '../../../utils/ziweiRecordSettings';   // 新记录打当前紫微设置代次

describe('数据库导入命盘 · 字符串 birth 数据路径', () => {
	// 名人的 chart:birth 是 "YYYY-MM-DD HH:mm:ss" 字符串、group 为数组。
	const adbChart = {
		cid: 'adb-12345', name: 'Albert Einstein', birth: '1879-03-14 11:30:00',
		zone: '+00:39', lat: '48n24', lon: '9e59', gpsLat: 48.4, gpsLon: 9.983,
		pos: 'Ulm, Germany', gender: 1, isPub: 0, doubingSu28: 0,
		group: ['Astrodatabank', 'AA'], creator: 'local',
	};

	test('buildLocalChartRecord 容忍字符串 birth,原样保留、不抛', () => {
		const rec = buildLocalChartRecord(adbChart);
		expect(rec.birth).toBe('1879-03-14 11:30:00');   // 字符串未被当作 moment 调用 .format
		expect(rec.name).toBe('Albert Einstein');
		expect(rec.cid).toBe('adb-12345');
		expect(rec.gender).toBe(1);
		// group 落库为 JSON 字符串(normalizeGroup 约定),读回时解析。
		expect(typeof rec.group).toBe('string');
		expect(rec.group).toContain('Astrodatabank');
		expect(rec.group).toContain('AA');
	});

	test('gender 字符串归一为整数', () => {
		expect(buildLocalChartRecord({ ...adbChart, gender: '0' }).gender).toBe(0);
		expect(buildLocalChartRecord({ ...adbChart, gender: '-1' }).gender).toBe(-1);
	});

	test('upsertLocalChart 端到端落库 + 读回(字符串 birth 全程不抛)', () => {
		try { localStorage.clear(); } catch (e) { /* jsdom localStorage */ }
		const rec = upsertLocalChart(adbChart);
		expect(rec.birth).toBe('1879-03-14 11:30:00');
		expect(rec.cid).toBe('adb-12345');
		// 同 cid 重复导入 = upsert(不重复入库)
		const rec2 = upsertLocalChart({ ...adbChart, name: 'Einstein (dup)' });
		expect(rec2.cid).toBe('adb-12345');
	});
});

describe('存进我的命盘 / 用某技法打开', () => {
	function makeInst(answer) {
		const calls = [];
		const inst = new AstrodataPage({ dispatch: (a) => { calls.push(a); return answer; } });
		return { inst, calls };
	}
	const chart = { cid: 'adb-1', name: 'X', birth: '1990-01-01 12:00:00', group: ['Astrodatabank', 'A'] };
	beforeEach(() => { window.localStorage.clear(); });

	test('库里没有的人 → 静默入库,回「已存」', async () => {
		const { inst, calls } = makeInst(true);
		expect(await inst.importCelebrity({ chart })).toEqual({ status: 'imported', name: 'X' });
		expect(calls.length).toBe(1);
		expect(calls[0].type).toBe('user/addLocalChartQuiet');
		// 经名人建档单源构造:原字段不动,补来源备注(没带评级时取分组里的)、新盘缺省设置与代次标记
		const { buildCelebrityChartValues } = require('../../../utils/astrodata/celebrityDedupe');
		expect(calls[0].payload).toEqual(buildCelebrityChartValues(chart, { rodden: 'A' }));
		expect(calls[0].payload).toEqual(expect.objectContaining({ cid: 'adb-1', name: 'X', memo: '来自名人库(Astro-Databank,Rodden A)', fieldsCaptureGen: 1, ziweiSettingsGen: ZIWEI_SETTINGS_GEN }));
		expect(chart.memo).toBeUndefined();   // 不改调用方的对象
	});

	test('空数据 → 不入库,回「没有存成」', async () => {
		const { inst, calls } = makeInst(true);
		expect((await inst.importCelebrity(null)).status).toBe('failed');
		expect((await inst.importCelebrity({})).status).toBe('failed');
		expect(calls.length).toBe(0);
	});

	test('回执照实说:写入失败 / 只在本次运行有效 / 落盘;入库过程出错也算没存成', async () => {
		const { importStatusOf } = require('../AstrodataPage');
		expect(importStatusOf(false, 'imported')).toBe('failed');
		expect(importStatusOf('session', 'imported')).toBe('session');
		expect(importStatusOf(true, 'refreshed')).toBe('refreshed');
		expect(importStatusOf(undefined, 'imported')).toBe('imported');
		expect(await makeInst('session').inst.importCelebrity({ chart })).toEqual({ status: 'session', name: 'X' });
		expect((await makeInst(false).inst.importCelebrity({ chart })).status).toBe('failed');
		expect((await makeInst(Promise.reject(new Error('x'))).inst.importCelebrity({ chart })).status).toBe('failed');
	});

	test('同编号已在命盘列表里 → 只刷新出生数据;归档里的、同名同生辰的都不动', async () => {
		upsertLocalChart({ cid: 'adb-1', name: '我改过的名', birth: '1990-01-01 11:00:00', zone: '+00:00', group: ['我的组'] });
		upsertLocalChart({ cid: 'adb-2', name: '归档的', birth: '1951-01-01 10:00:00', zone: '+00:00', archived: true });
		upsertLocalChart({ cid: 'mine', name: 'Z', birth: '1960-01-01 10:00:00', zone: '+00:00' });
		const { inst, calls } = makeInst(true);
		expect(await inst.importCelebrity({ chart: { ...chart, zone: '+01:00' } })).toEqual({ status: 'refreshed', name: '我改过的名' });
		expect(calls.map((c) => c.type)).toEqual(['user/refreshLocalChartQuiet']);
		expect(calls[0].payload).toEqual({ cid: 'adb-1', celebrityId: 'adb-1', birth: '1990-01-01 12:00:00', zone: '+01:00' });
		expect((await inst.importCelebrity({ chart: { ...chart, cid: 'adb-2', name: '归档的', birth: '1951-01-01 10:00:00' } })).status).toBe('archived');
		expect((await inst.importCelebrity({ chart: { ...chart, cid: 'adb-3', name: 'Z', birth: '1960-01-01 10:00:00' } })).status).toBe('exists');
		expect(calls.length).toBe(1);
	});

	test('用某技法打开:没存过的人以未保存的盘打开并跳到那一页,不往命盘列表里加;存过的打开你存的那张', () => {
		const { inst, calls } = makeInst();
		const went = [];
		const on = (e) => went.push(e.detail.key);
		window.addEventListener('horosa:navigate', on);
		['astro', 'bazi', 'ziwei', 'qizheng'].forEach((t) => inst.openIn(t, { chart, meta: { rodden: 'A' } }));
		expect(went).toEqual(['astrochart', 'bazi', 'ziwei', 'guolao']);
		expect(calls.every((c) => c.type === 'user/setCurrentChart' && c.opened === true && c.payload.cid === null && c.payload.name === 'X')).toBe(true);
		upsertLocalChart({ cid: 'adb-1', name: '我改过的名', birth: '1990-01-01 12:00:00', zone: '+00:00' });
		inst.openIn('bazi', { chart, meta: { rodden: 'A' } });
		expect(calls[4].payload).toMatchObject({ cid: 'adb-1', name: '我改过的名' });
		inst.openIn('没有这种技法', { chart });
		inst.openIn('bazi', null);
		expect(calls.length).toBe(5);
		window.removeEventListener('horosa:navigate', on);
	});
});

describe('数据库外链 · 系统浏览器打开(桌面 target=_blank 无反应修复)', () => {
	const realOpen = window.open;
	afterEach(() => { window.open = realOpen; });

	test('openExternalUrl 仅放行 http(s),挡 javascript:/file:/空', async () => {
		const opened = [];
		window.open = (u) => { opened.push(u); return {}; };
		expect(await openExternalUrl('https://www.astro.com/astro-databank')).toBe(true);
		expect(await openExternalUrl('http://en.wikipedia.org/')).toBe(true);
		expect(await openExternalUrl('javascript:alert(1)')).toBe(false);
		expect(await openExternalUrl('file:///etc/passwd')).toBe(false);
		expect(await openExternalUrl('')).toBe(false);
		expect(await openExternalUrl(null)).toBe(false);
		expect(opened).toEqual(['https://www.astro.com/astro-databank', 'http://en.wikipedia.org/']);
	});
});

describe('命盘列表导入名人库 JSON(名人库页单独打开时复制出来的)', () => {
	const { prepareCelebrityChartsImport } = require('../../../utils/astrodata/celebrityDedupe');
	const { importLocalChartsBackup, getLocalChart, upsertLocalChart: up } = require('../../../utils/localcharts');
	beforeEach(()=>{ window.localStorage.clear(); });
	test('已有这位只刷新出生时刻与地点,不给旧档补代次标记;新人按新命盘设置补齐并打标记;归档里的跳过;真备份条目原样', () => {
		up({ cid: 'adb-9', name: '我改过的名', birth: '1950-01-01 10:00:00', zone: '+00:00', lat: '1n0', lon: '1e0', group: ['我的组'], memo: '我的备注', hsys: 0 });
		up({ cid: 'adb-8', name: '归档的', birth: '1951-01-01 10:00:00', zone: '+00:00', archived: true });
		const json = { format: 'horosa-local-charts', version: 1, total: 4, charts: [
			{ cid: 'adb-9', celebrityId: 'adb-9', name: 'Orig', birth: '1950-01-01 11:30:00', zone: '+01:00', lat: '2n0', lon: '2e0', gpsLat: 2, gpsLon: 2, pos: 'P', group: ['Astrodatabank', 'A'], memo: '来自名人库', importAsNewChart: 1 },
			{ cid: 'adb-8', celebrityId: 'adb-8', name: 'Arch', birth: '1951-01-01 10:00:00', zone: '+00:00', importAsNewChart: 1 },
			{ cid: 'adb-7', celebrityId: 'adb-7', name: 'New', birth: '1960-01-01 10:00:00', zone: '+00:00', group: ['Astrodatabank', 'AA', ''], memo: '来自名人库', importAsNewChart: 1 },
			{ cid: 'local-x', name: 'Backup', birth: '1970-01-01 10:00:00', zone: '+00:00' },
		] };
		const { payload, skipped } = prepareCelebrityChartsImport(json);
		expect(skipped).toBe(1);
		expect(payload.charts.map((c)=>c.cid)).toEqual(['adb-9', 'adb-7', 'local-x']);
		expect(payload.charts[0]).toEqual({ cid: 'adb-9', celebrityId: 'adb-9', updateTime: expect.any(String), birth: '1950-01-01 11:30:00', zone: '+01:00', lat: '2n0', lon: '2e0', gpsLat: 2, gpsLon: 2, pos: 'P' });
		expect(payload.charts[1].group).toEqual(['Astrodatabank', 'AA']);
		expect(payload.charts[1]).toMatchObject({ fieldsCaptureGen: 1, ziweiSettingsGen: ZIWEI_SETTINGS_GEN });
		expect(payload.charts[1].importAsNewChart).toBeUndefined();
		// 新人同样记成此刻(同软件内「加入命盘」):本机删过的名人从名人页复制回来不会被删除闸挡掉
		expect(payload.charts[1].updateTime).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
		expect(payload.charts[2]).toBe(json.charts[3]);
		// 与命盘列表同一口径:名人库 JSON 按字段合并(刷新出生数据,保留你改过的名字与备注),不按「较新者整条胜出」
		importLocalChartsBackup(payload, { sameCid: 'merge' });
		const kept = getLocalChart('adb-9');
		expect(kept).toMatchObject({ name: '我改过的名', memo: '我的备注', hsys: 0, birth: '1950-01-01 11:30:00', pos: 'P' });
		expect(kept.fieldsCaptureGen).toBeUndefined();
		expect(kept.ziweiSettingsGen).toBeUndefined();
		expect(getLocalChart('adb-7')).toMatchObject({ name: 'New', fieldsCaptureGen: 1 });
		// 命盘列表导入名人库 JSON 时确实按字段合并
		const chartListSrc = require('fs').readFileSync(require('path').join(__dirname, '../../user/ChartList.js'), 'utf8');
		expect(chartListSrc).toContain("const importOpts = toImport !== json ? { sameCid: 'merge', respectLocalDeletions: true } : undefined;");
		// 没有名人库标志的普通备份:原样
		const plain = { format: 'horosa-local-charts', version: 1, charts: [{ cid: 'a' }] };
		expect(prepareCelebrityChartsImport(plain)).toEqual({ payload: plain, skipped: 0 });
	});
});
