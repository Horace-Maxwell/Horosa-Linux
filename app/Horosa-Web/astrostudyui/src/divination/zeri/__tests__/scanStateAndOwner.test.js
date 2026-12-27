// 扫描的两条底线:①盘面隔一阵会重样 / 好多个时辰不变的奇门,行一条不丢、不并错;②本命跟着这一次扫描走,旁人同时判别的命也不串
import { scanQimen, stateKeyOf, plateKeyOf } from '../qimenScanEngine';
import { newQimenLeaf, newQimenGroup, compileQimenTree } from '../qimenConditionTypes';
import { scanBazi, explainBaziAt } from '../baziZeriScanEngine';
import { newBaziLeaf, newBaziGroup, compileBaziTree } from '../baziZeriConditionTypes';
import { buildZeriRowExplainLines } from '../zeriExplainText';
import { zeriBoardZoneIsAuto, zeriAutoZoneAt } from '../../../components/zeri/zeriHostUtils';

const GEO = { zone: '+08:00', lon: '116e24', lat: '39n54', gpsLon: 116.4, gpsLat: 39.9, ad: 1, gender: 1 };
const QM = {
	paiPanType: 4, qijuMethod: 'chaibu', zhiShiType: 0, yueJiaQiJuType: 1, kongMode: 'day', yimaMode: 'day',
	shiftPalace: 0, fengJu: false, timeAlg: 1, school: '转盘', after23NewDay: 0, lateZiHourUseNextDay: 1,
};
const one = (newLeaf, newGroup, compile)=>(type, params)=>{
	const leaf = newLeaf(type);
	leaf.params = { ...leaf.params, ...params };
	return compile({ ...newGroup('all'), children: [leaf] });
};
const qmTree = one(newQimenLeaf, newQimenGroup, compileQimenTree);
const bzTree = one(newBaziLeaf, newBaziGroup, compileBaziTree);

describe('奇门:状态带上四柱与第几刻', ()=>{
	test('🔴 刻家:从 05:10 起扫与从 00:00 起扫,重叠的那一段逐行相同', async ()=>{
		const tree = qmTree('ju_info', { dun: '', juShu: ['三', '四', '五'] });
		const run = (startTime)=>scanQimen({ cfg: { startDate: '2026-12-23', startTime, endDate: '2026-12-25', endTime: '00:00' }, geoParams: GEO, options: QM, tree });
		const whole = await run('00:00');
		const late = await run('05:10');
		const from = '2026-12-23 06:00:00';
		const rows = (r)=>r.intervals.filter((x)=>x.start >= from).map((x)=>`${x.start}~${x.end}`);
		expect(rows(whole).length).toBeGreaterThan(50);
		expect(rows(late)).toEqual(rows(whole));
	});
	test('🔴 日家盘整天不变,条件看时柱时照样一个时辰一行', async ()=>{
		const tree = qmTree('pillar_ganzhi', { pillar: 'time', gans: [], zhis: ['子', '丑', '寅'] });
		const r = await scanQimen({ cfg: { startDate: '2026-12-23', startTime: '00:00', endDate: '2026-12-24', endTime: '23:00' }, geoParams: GEO, options: { ...QM, paiPanType: 2, after23NewDay: 1 }, tree });
		expect(r.intervals.map((x)=>x.start.slice(5, 16))).toEqual(['12-23 00:00', '12-23 01:00', '12-23 03:00', '12-23 23:00', '12-24 01:00', '12-24 03:00']);
	});
	test('同一张盘、不同的刻 → 状态不同,行键相同', ()=>{
		const pan = { juText: '阳遁一局', zhiFu: '', zhiShi: '', cells: [], ganzhi: { time: '甲子' }, keIndex: 1 };
		expect(stateKeyOf(pan)).not.toBe(stateKeyOf({ ...pan, keIndex: 10 }));
		expect(plateKeyOf(pan, null)).toBe(plateKeyOf({ ...pan, keIndex: 10 }, null));
	});
});

test('🔴 八字:扫着甲的命,途中判了一次乙的,结果仍是甲的', async ()=>{
	const natal = (gz)=>({ dayGan: gz.charAt(0), dayZhi: gz.charAt(1), yearZhi: gz.charAt(1) });
	const tree = bzTree('bm_he', { rel: 'zhi_liuhe' });
	const geo = { zone: '+08:00', lon: '120e00', lat: '30n00', gpsLon: 120, gpsLat: 30, ad: 1 };
	const opts = (gz)=>({ timeAlg: 1, after23NewDay: 0, lateZiHourUseNextDay: 1, _natal: natal(gz) });
	const cfg = { startDate: '2027-01-01', startTime: '00:00', endDate: '2027-02-10', endTime: '00:00' };
	const alone = await scanBazi({ cfg, geoParams: geo, options: opts('甲子'), tree });
	let asked = 0;
	const mixed = await scanBazi({ cfg, geoParams: geo, options: opts('甲子'), tree, onProgress: ()=>{ asked += 1; explainBaziAt({ geoParams: geo, options: opts('乙丑'), tree, t: '2027-01-05 10:00' }); } });
	expect(asked).toBeGreaterThan(0);
	expect(alone.intervals.length).toBeGreaterThan(0);
	expect(mixed.intervals.map((x)=>x.start)).toEqual(alone.intervals.map((x)=>x.start));
});

test('🔴 取反的条件导出时并成一行,✓ / ✗ 是取反之后的,「非」只写一次', ()=>{
	const ui = { kind: 'group', children: [{ kind: 'leaf', type: 'x', negate: true }] };
	const tree = { kind: 'group', op: 'all', pass: true, children: [{ kind: 'group', op: 'not', pass: true, children: [{ type: 'x', actual: '日柱:辛未', pass: false }] }] };
	const lines = buildZeriRowExplainLines({ tree }, ui, ()=>'非·日柱干支·日柱:甲子');
	expect(lines.map((l)=>l.trim())).toEqual(['判读：', '且(全部满足) ✓', '· 设定 非·日柱干支·日柱:甲子 → 实际 日柱:辛未 ✓']);
});

test('🔴 奇门盘的时区与该地当天一致 = 按地点自动(换了起始日跟着夏令时走);亲手改过的不动', ()=>{
	const ny = { gpsLat: 40.7, gpsLon: -74, date: '2026-12-23' };
	expect(zeriBoardZoneIsAuto({ ...ny, zone: '-05:00' })).toBe(true);
	expect(zeriBoardZoneIsAuto({ ...ny, zone: '+08:00' })).toBe(false);
	expect(zeriAutoZoneAt({ ...ny, zone: '-05:00', zoneAuto: true }, '2027-07-01')).toBe('-04:00');
});
