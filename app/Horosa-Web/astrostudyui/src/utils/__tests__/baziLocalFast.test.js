// 八字本地引擎的共用与惰性:结果与逐格重算那条路逐字相同(含键序),同样的柱不重复造,只读的取用不复制。
import buildLocalBaziResult, { buildLocalNongliLite, eastAsiaPillarFacts, buildFlowDays, buildFlowMonthsByYear, baziPillarStats } from '../baziLunarLocal';
import * as ShenSha from '../baziShenShaLocal';
import { buildBaziSnapshotForParams, fetchBaziDirectCached, localBaziReadOnly } from '../../components/cntradition/BaZi';
import { clearRegisteredProcessCaches } from '../processCacheRegistry';

const KEYS = ['horosa.perf.lunarSharedTables', 'horosa.perf.baziLocalFast', 'horosa.perf.fourPillarLazy'];
const turn = (on)=>KEYS.forEach((k)=>(on ? localStorage.removeItem(k) : localStorage.setItem(k, '0')));
afterEach(()=>{ turn(true); jest.restoreAllMocks(); });
afterAll(()=>turn(true));

// 古年份、日界前后、晚子时、改用夏令时区、南半球、交节当天
const BIRTHS = [
	['0001-02-04', '23:59:59', '+08:00', '120e00', '30n00'], ['0618-06-18', '12:00:00', '+08:00', '108e57', '34n16'], ['1582-10-15', '00:00:00', '+01:00', '12e30', '41n54'],
	['1900-01-31', '23:30:00', '+08:00', '116e24', '39n54'], ['1949-10-01', '15:00:00', '+08:00', '116e24', '39n54'], ['1984-02-04', '23:18:44', '+08:00', '121e28', '31n14'],
	['1988-07-15', '23:05:00', '+09:00', '121e28', '31n14'], ['1990-06-15', '14:30:00', '-04:00', '74w00', '40n43'], ['2001-01-20', '00:30:00', '+11:00', '151e12', '33s52'],
	['2024-02-29', '23:45:00', '+05:45', '85e19', '27n42'], ['2060-12-31', '23:59:00', '-03:00', '70w40', '33s27'], ['9990-05-05', '05:05:05', '+00:00', '0e00', '51n30'],
];
const OPTS = [
	{}, { gender: 0, timeAlg: 1, after23NewDay: 0, lateZiHourUseNextDay: 0 }, { gender: 1, godKeyPos: '日', phaseType: 1, tianyiSchool: 'ziping' }, { gender: 0, godKeyPos: '年日', guaScheme: 'fangwei', minggongMethod: 'shufa' },
	{ gender: 1, southMonth: 'chong', jieqiFrame: 'absolute' }, { withoutLuck: true, after23NewDay: 1, lateZiHourUseNextDay: 0 },
];
const each = (fn)=>BIRTHS.forEach(([date, time, zone, lon, lat], i)=>OPTS.forEach((o, k)=>{ if(k === 0 || (i + k) % 2 === 0){ fn({ date, time, zone, lon, lat, gender: 1, ...o }); } }));
const text = (fn)=>{ try{ return JSON.stringify(fn()); }catch(e){ return `抛错:${e && e.message}`; } };

test('全关与全开逐字相同(整份八字 / 轻量四柱 / 流月流日)', ()=>{
	const run = (p)=>[text(()=>buildLocalBaziResult(p)), text(()=>buildLocalNongliLite(p)), text(()=>eastAsiaPillarFacts(p)), text(()=>buildFlowMonthsByYear(Number(p.date.slice(0, 4)) + 30, null, '丙')), text(()=>buildFlowDays(Number(p.date.slice(0, 4)) + 30, 2, '丙'))];
	const on = []; const off = [];
	each((p)=>on.push(run(p)));
	turn(false);
	each((p)=>off.push(run(p)));
	expect(on.length).toBeGreaterThan(36);
	on.forEach((r, i)=>expect(r).toEqual(off[i]));
	expect(on.filter((r)=>!r[0].startsWith('抛错')).length).toBeGreaterThan(30);
});

test('同一组(柱名, 干支, 日干)只造一次:换一个人,新造的柱只剩零头', ()=>{
	const P = { date: '1990-06-15', time: '14:30:00', zone: '+08:00', lon: '120e00', lat: '30n00', gender: 1 };
	buildLocalBaziResult(P);
	const a = baziPillarStats().built;
	buildLocalBaziResult({ ...P, time: '14:31:00' });
	expect(baziPillarStats().built).toBe(a);
	buildLocalBaziResult({ ...P, date: '1991-08-24' });   // 日干同为一轮后的同干
	const more = baziPillarStats().built - a;
	expect(more).toBeLessThan(260);
	turn(false);
	buildLocalBaziResult({ ...P, date: '1993-03-03' });
	expect(baziPillarStats().built).toBe(a + more);
});

test('交出去的柱各是各的,里层共用的冻住', ()=>{
	const P = { date: '1990-06-15', time: '14:30:00', zone: '+08:00', lon: '120e00', lat: '30n00', gender: 1 };
	const a = buildLocalBaziResult(P); const b = buildLocalBaziResult({ ...P, time: '14:31:00' });
	const cell = (r)=>r.bazi.direction[2].subDirect[3];
	expect(cell(a)).not.toBe(cell(b));
	expect(cell(a).stem).toBe(cell(b).stem);
	expect(()=>{ cell(a).stem.cell = '改'; }).toThrow();
	cell(a).goodGods.push('试');
	expect(cell(b).goodGods).toEqual([]);
});

test('神煞与刑冲合会:没人读就不算,读了只算一次', ()=>{
	const spy = jest.spyOn(ShenSha, 'calcFourPillarShenSha');
	const P = { date: '1977-11-08', time: '03:12:00', zone: '+08:00', lon: '120e00', lat: '30n00', gender: 1 };
	const lite = buildLocalNongliLite(P);
	expect(lite.bazi.fourColumns.day.ganzi).toHaveLength(2);
	expect(spy).toHaveBeenCalledTimes(0);
	const { day, year } = lite.bazi.fourColumns;
	expect(day.shenSha).toBe(day.neutralGods);
	expect(Array.isArray(year.shenSha)).toBe(true);
	expect(spy).toHaveBeenCalledTimes(1);
	localStorage.setItem('horosa.perf.fourPillarLazy', '0');
	buildLocalNongliLite({ ...P, time: '03:13:00' });
	expect(spy.mock.calls.length).toBeGreaterThanOrEqual(5);
});

test('惰性的键与普通键一样:列得出、展开得到、可改写', ()=>{
	const four = buildLocalNongliLite({ date: '1977-11-08', time: '03:12:00', zone: '+08:00', gender: 1 }).bazi.fourColumns;
	expect(Object.keys(four)).toEqual(expect.arrayContaining(['ganHe', 'ganCong', 'ziHe6', 'ziHe3', 'ziHui', 'ziXing', 'ziCong', 'ziCuan', 'ziPo']));
	const copy = { ...four.day }; const seen = JSON.stringify(copy.shenSha);
	four.day.shenSha = ['改'];
	expect(four.day.shenSha).toEqual(['改']);
	expect(JSON.stringify(copy.shenSha)).toBe(seen);
	expect(JSON.stringify(four.day.neutralGods)).toBe(seen);
});

describe('取数入口', ()=>{
	const P = { date: '1985-03-09', time: '06:20:00', zone: '+08:00', lon: '120e00', lat: '30n00', gpsLon: 120, gpsLat: 30, gender: 1, timeAlg: 0, godKeyPos: '年' };
	beforeEach(()=>clearRegisteredProcessCaches());
	const bigTexts = async (fn)=>{ let n = 0; const raw = JSON.stringify; const spy = jest.spyOn(JSON, 'stringify').mockImplementation((...a)=>{ const s = raw(...a); if(s && s.length > 100000){ n += 1; } return s; }); const out = await fn(); spy.mockRestore(); return { n, out }; };

	test('只读取用给的是同一份原件;取数给的是拷贝,改了不影响原件', async ()=>{
		const a = localBaziReadOnly(P);
		expect(localBaziReadOnly({ ...P })).toBe(a);
		const before = JSON.stringify(a);
		const got = await fetchBaziDirectCached(P, { silent: true });
		expect(JSON.stringify(got)).toBe(before);
		got.bazi.fourColumns.day.stem.cell = '改'; got.bazi.direction.length = 0;
		expect(JSON.stringify(localBaziReadOnly(P))).toBe(before);
	});

	test('快照成文不改写原件、不经整份成文;正文与关掉时逐字相同', async ()=>{
		const freeze = (o)=>{ if(o && typeof o === 'object' && !Object.isFrozen(o)){ Object.freeze(o); Object.keys(o).forEach((k)=>freeze(o[k])); } };
		freeze(localBaziReadOnly(P));
		const on = await bigTexts(()=>buildBaziSnapshotForParams(P));
		expect(on.out.length).toBeGreaterThan(2000);
		expect(on.n).toBe(0);
		clearRegisteredProcessCaches(); turn(false);
		const off = await bigTexts(()=>buildBaziSnapshotForParams(P));
		expect(off.out).toBe(on.out);
		expect(off.n).toBeGreaterThanOrEqual(2);
	});
});
