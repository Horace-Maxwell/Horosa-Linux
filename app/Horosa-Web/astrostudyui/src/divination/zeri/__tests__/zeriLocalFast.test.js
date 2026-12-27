// 择日本地引擎:太乙一刻只起一次四柱、奇门的字形归一按原串记住;扫出来的每一行与关掉时逐字相同。
import * as Lunar from '../../../utils/baziLunarLocal';
import { scanTaiyi, computeTaiyiScanPan } from '../taiyiZeriScanEngine';
import { compileTaiyiTree, newTaiyiLeaf } from '../taiyiZeriConditionTypes';
import { computeLiurengScanPan } from '../liurengZeriScanEngine';
import { computeQimenScanPan, buildQimenScanSeeds } from '../qimenScanEngine';
import { calcTaiyi } from '../../../components/taiyi/TaiYiCalc';
import { normalizeText } from '../../../components/dunjia/calc/basics';

jest.setTimeout(120000);
const KEYS = ['horosa.perf.zeriLocalFast', 'horosa.perf.fourPillarLazy', 'horosa.perf.lunarSharedTables', 'horosa.perf.baziLocalFast'];
const turn = (on)=>KEYS.forEach((k)=>(on ? localStorage.removeItem(k) : localStorage.setItem(k, '0')));
afterEach(()=>{ turn(true); jest.restoreAllMocks(); });

const GEOS = [
	{ zone: '+08:00', lon: '120e00', lat: '30n00', gpsLon: 120, gpsLat: 30, ad: 1, gender: 1 },
	{ zone: '-04:00', lon: '74w00', lat: '40n43', gpsLon: -74, gpsLat: 40.7, ad: 1, gender: 0 },
	{ zone: '+11:00', lon: '151e12', lat: '33s52', gpsLon: 151.2, gpsLat: -33.87, ad: 1, gender: 1, southMonth: 'chong' },
];
const TIMES = [['0004-02-04', '12:00:00'], ['1582-10-15', '00:00:00'], ['1984-02-04', '23:18:44'], ['2026-02-04', '04:01:51'], ['2026-06-21', '16:24:30'], ['2026-12-31', '23:59:59'], ['2027-01-01', '00:00:00']];
const fieldsOf = (g, d, t)=>({ date: { value: { format: ()=>d } }, time: { value: { format: ()=>t } }, zone: { value: g.zone }, lon: { value: g.lon }, lat: { value: g.lat }, gpsLon: { value: g.gpsLon }, gpsLat: { value: g.gpsLat }, gender: { value: g.gender } });

test('各家逐刻起盘,开与关逐字相同', ()=>{
	const seeds = {};
	const seedOf = (y, zone)=>seeds[`${y}|${zone}`] || (seeds[`${y}|${zone}`] = buildQimenScanSeeds(y - 1, y + 1, zone));
	const read = ()=>GEOS.map((g)=>TIMES.map(([d, t])=>[0, 1].map((k)=>{
		const o = { after23NewDay: k, lateZiHourUseNextDay: 1 - k };
		return JSON.stringify([
			computeTaiyiScanPan(g, { tn: 0, ...o }, d, t), calcTaiyi(fieldsOf(g, d, t), null, { style: 3, tn: 0, sex: '男', timeBasis: k ? 'trueSolar' : 'direct', ...o }),
			computeLiurengScanPan(g, { guirengType: 0, yueMode: 'zhongqi', ...o }, d, t), d < '1000' ? null : computeQimenScanPan(g, o, seedOf(Number(d.slice(0, 4)), g.zone), d, t),
		]);
	})));
	const on = read();
	turn(false);
	const off = read();
	on.forEach((rows, i)=>expect(rows).toEqual(off[i]));
	expect(JSON.stringify(on).length).toBeGreaterThan(100000);
});

test('太乙扫描:一刻只起一次四柱,整份八字一次不起', async ()=>{
	const lite = jest.spyOn(Lunar, 'buildLocalNongliLite');
	const full = jest.spyOn(Lunar, 'default');
	const tree = compileTaiyiTree({ kind: 'group', joiner: 'all', children: [newTaiyiLeaf('suan_parity')] });
	const cfg = { startDate: '2026-01-01', startTime: '00:00', endDate: '2026-01-02', endTime: '23:59' };
	computeTaiyiScanPan(GEOS[0], { tn: 0 }, '2026-01-01', '12:00:00');
	expect([lite.mock.calls.length, full.mock.calls.length]).toEqual([1, 0]);
	const on = await scanTaiyi({ cfg, geoParams: GEOS[0], options: { tn: 0 }, tree });
	expect(full).toHaveBeenCalledTimes(0);
	turn(false);
	computeTaiyiScanPan(GEOS[0], { tn: 0 }, '2026-01-01', '12:00:00');
	expect(full).toHaveBeenCalledTimes(1);
	const off = await scanTaiyi({ cfg, geoParams: GEOS[0], options: { tn: 0 }, tree });
	expect(on.intervals.length).toBeGreaterThan(3);
	expect(JSON.stringify(on.intervals)).toBe(JSON.stringify(off.intervals));
});

test('字形归一:同一个短串只替换一次,关掉时逐次替换;结果相同', ()=>{
	const words = ['驚門', '陽遁三局', '穀雨', '甲子', ' 天沖 ', '兌', '處暑上元', ''];
	const seen = jest.spyOn(String.prototype, 'replace');
	const run = ()=>{ seen.mockClear(); const out = words.map((w)=>normalizeText(w)); return [out, seen.mock.calls.length]; };
	run();
	const [again, calls] = run();
	expect(calls).toBe(0);
	expect(again).toEqual(['惊门', '阳遁三局', '谷雨', '甲子', '天冲', '兑', '处暑上元', '']);
	seen.mockRestore();
	turn(false);
	expect(['驚蟄二', '長生二'].map((w)=>normalizeText(w))).toEqual(['惊蛰二', '长生二']);
});
