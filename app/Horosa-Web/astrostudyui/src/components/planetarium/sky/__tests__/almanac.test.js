// 升、最高、落:对星历库直接算出的当天时刻;以及「这一趟」怎么挑。
import golden from './fixtures/almanacGolden.json';
import { decodeBlock, sampleBlock } from '../ephemeris';
import { dayAlmanac, bodyPass, fixedPass, choosePass, altitudeTrack, bestMoment } from '../almanac';
import { nightOf, nightPhase, deepSkyPicks, phaseName, eventText, SHOWERS } from '../tonight';
import { computeScene } from '../scene';
import { resolveTarget } from '../search';
import { fromSpherical } from '../vec';

const block = decodeBlock(golden.block), at = (t)=>(t < block.jd0 || t > block.end ? null : sampleBlock(block, t));
const here = { lat: golden.lat, lon: golden.lon, height: 0 }, FROM = 2461396.5 - 8 / 24;                 // 北京 12-22 零点
const minutes = (a, b)=>Math.abs(a - b) * 1440;

test('当天各天体的升、中天、落与星历库差不到一分钟', ()=>{
	const mine = dayAlmanac(at, here, FROM, FROM + 1);
	Object.keys(golden.riseSet).forEach((id)=>{
		const want = golden.riseSet[id], got = mine.bodies[id];
		['rise', 'set'].forEach((k)=>expect(minutes(got[k], want[k])).toBeLessThan(1));
		// 最高点与过子午圈:月亮赤纬走得快,差到几分钟;别的天体不到半分钟
		expect(minutes(got.transit, want.transit)).toBeLessThan(id === 'Moon' ? 6 : 0.6);
	});
	const t = mine.twilight;
	expect(t.astronomical.dawn).toBeLessThan(t.nautical.dawn);
	expect(t.nautical.dawn).toBeLessThan(t.civil.dawn);
	expect(t.civil.dawn).toBeLessThan(mine.bodies.Sun.rise);
	expect(t.civil.dusk).toBeGreaterThan(mine.bodies.Sun.set);
});

test('取样不全时不给半截结果', ()=>{
	expect(dayAlmanac(at, here, block.end - 0.2, block.end + 0.8)).toBeNull();
	expect(bodyPass(at, here, block.jd0 + 0.1, 'Sun')).toBeNull();
	expect(fixedPass(at, here, block.end - 0.1, { dir: [1, 0, 0] })).toBeNull();
});

test('正在天上的给这一次升落,没升起的给下一次', ()=>{
	const noon = golden.riseSet.Sun.transit, midnight = noon + 0.5;
	const up = bodyPass(at, here, noon, 'Sun'), next = bodyPass(at, here, midnight, 'Sun');
	expect(minutes(up.rise, golden.riseSet.Sun.rise)).toBeLessThan(1);
	expect(minutes(up.set, golden.riseSet.Sun.set)).toBeLessThan(1);
	expect(next.rise).toBeGreaterThan(midnight);
	expect(next.set).toBeGreaterThan(next.rise);
	expect(next.transit).toBeGreaterThan(next.rise);
	expect(next.transit).toBeLessThan(next.set);
	// 日出前一分钟与后一分钟说的是同一趟
	const r = golden.riseSet.Sun.rise, a = bodyPass(at, here, r - 2 / 1440, 'Sun'), b = bodyPass(at, here, r + 2 / 1440, 'Sun');
	['rise', 'transit', 'set'].forEach((k)=>expect(minutes(a[k], b[k])).toBeLessThan(0.05));
});

test('一直不落与从不升起', ()=>{
	expect(fixedPass(at, here, 2461396.5, { dir: fromSpherical(0, 89) }).state).toBe('up');
	expect(fixedPass(at, here, 2461396.5, { dir: fromSpherical(0, -80) }).state).toBe('down');
	expect(choosePass({ rises: [], sets: [], tops: [], state: 'up' }, 1)).toEqual({ rise: null, set: null, transit: null, top: null, state: 'up' });
	// 天狼:十二月下旬半夜过中天
	const sirius = fixedPass(at, here, 2461396.9, { dir: fromSpherical(101.287, -16.716) });
	expect(sirius.top).toBeGreaterThan(33); expect(sirius.top).toBeLessThan(34);
	expect(sirius.set - sirius.rise).toBeGreaterThan(0.4); expect(sirius.set - sirius.rise).toBeLessThan(0.45);
});

test('今夜:天黑到天亮、能看的行星都在日落之后日出之前', ()=>{
	const n = nightOf(at, here, 2461396.5 - 8 / 24 + 0.5);
	expect(n).toBeTruthy();
	const ids = n.planets.map((p)=>p.id);
	expect(ids).toEqual(expect.arrayContaining(['Jupiter', 'Saturn', 'Mars', 'Venus']));
	n.planets.forEach((p)=>{ expect(p.to).toBeGreaterThan(p.from); expect(p.best).toBeGreaterThanOrEqual(p.from); expect(p.best).toBeLessThanOrEqual(p.to); });
	expect(nightOf(at, here, block.end - 0.3)).toBeNull();
});

test('月相名:四个正相只在前后半天内用', ()=>{
	expect([0, 5, 45, 90, 135, 159, 180, 225, 270, 315, 355, 360].map(phaseName)).toEqual(['新月', '新月', '蛾眉月', '上弦月', '盈凸月', '盈凸月', '满月', '亏凸月', '下弦月', '残月', '新月', '新月']);
});

test('页头与「今夜」的月相同出一处:同一夜里从正午到次日正午都是这个名字', ()=>{
	const noon = 2461396.5 - 8 / 24 + 0.5, n = nightOf(at, here, noon), p = nightPhase(at, here, noon);
	expect(p).toEqual({ name: phaseName(n.moonAge), age: n.moonAge, lit: n.moonLit });
	// 瞬时的日月黄经差在这一夜里要走十几度,名字不跟着变
	const ages = [0, 1].map((k)=>computeScene(at(noon + k), here).moonAge);
	expect(ages[1] - ages[0]).toBeGreaterThan(10);
	expect(nightPhase(at, here, block.end + 5)).toBeNull();
	expect(nightPhase(at, here, null)).toBeNull();
});

test('每一种天象都说得出来', ()=>{
	const list = [
		{ kind: 'solarEclipse', type: 'total', magnitude: 1.02, obscuration: 1, altitude: 40 }, { kind: 'solarEclipse', type: 'annular', magnitude: 0.95, obscuration: 0.9, altitude: 40 }, { kind: 'solarEclipse', type: 'partial', magnitude: 0.4, obscuration: 0.3, altitude: 20 },
		{ kind: 'lunarEclipse', type: 'total', magnitude: 1.2, altitude: 30 }, { kind: 'lunarEclipse', type: 'partial', magnitude: 0.4 }, { kind: 'lunarEclipse', type: 'penumbral', magnitude: 0.4 },
		...['new', 'first', 'full', 'last'].map((phase)=>({ kind: 'moonPhase', phase })), { kind: 'moonDistance', side: 'perigee', km: 357000 }, { kind: 'moonDistance', side: 'apogee', km: 406000 },
		{ kind: 'approach', body: 'Moon', other: 'Venus', angle: 2, elongation: 40 }, { kind: 'conjunction', body: 'Venus', side: 'inferior' }, { kind: 'opposition', body: 'Mars', mag: -1, dist: 0.6 },
		{ kind: 'elongation', body: 'Venus', side: 'east', angle: 46 }, { kind: 'station', body: 'Mars', turn: 'retrograde' }, ...['march', 'june', 'september', 'december'].map((season)=>({ kind: 'season', season })),
		...Object.keys(SHOWERS).map((code)=>({ kind: 'meteors', code, zhr: 20, moon: 0.4 })),
	];
	list.forEach((e)=>{ const t = eventText(e); expect(`${JSON.stringify(e)} ${t && t.text}`).toMatch(/[\u4e00-\u9fff]{2}/); expect(`${t.text}${t.note || ''}`).not.toMatch(/undefined|NaN|null/); });
	expect(Object.keys(SHOWERS)).toHaveLength(37);
});

test('高度曲线:最高点与过中天的时刻一致,升落处穿过地平线', ()=>{
	const noon = FROM + 0.5, t = altitudeTrack(at, here, noon, noon + 1, { kind: 'body', id: 'Moon' }, 288);
	expect(t.length).toBe(289);
	const pass = bodyPass(at, here, noon + 0.45, 'Moon'), top = t.reduce((m, p)=>(p.alt > m.alt ? p : m));
	expect(minutes(top.t, pass.transit)).toBeLessThan(6);
	const near = (x)=>t.reduce((m, p)=>(Math.abs(p.t - x) < Math.abs(m.t - x) ? p : m)).alt;
	[pass.rise, pass.set].filter((x)=>x > noon && x < noon + 1).forEach((x)=>expect(Math.abs(near(x))).toBeLessThan(1.2));
	expect(altitudeTrack(at, here, block.end - 0.5, block.end + 0.5, { kind: 'body', id: 'Moon' })).toBeNull();
});

test('最好的时刻:天够暗、又在天上时里最高的', ()=>{
	const t = altitudeTrack(at, here, FROM + 0.5, FROM + 1.5, { kind: 'dso', dir: fromSpherical(83.82, -5.39) }), best = bestMoment(t);
	expect(best.sun).toBeLessThan(-12);
	t.filter((p)=>p.sun < -12).forEach((p)=>expect(p.alt).toBeLessThanOrEqual(best.alt));
	expect(best.alt).toBeGreaterThan(40);
	expect(bestMoment(altitudeTrack(at, here, FROM + 0.5, FROM + 1.5, { kind: 'dso', dir: fromSpherical(0, -80) }))).toBeNull();
	expect(bestMoment(null)).toBeNull();
});

test('值得看的星云星系:都在天黑时、够高,时刻是它自己的最高点;同类不过三个', ()=>{
	const mk = (i, id, ra, dec, mag, kind, maj = 10)=>({ i, ids: [id], mag, kind, maj, min: maj, photo: null, dir: fromSpherical(ra, dec) });
	const list = [mk(0, 'M 42', 83.82, -5.39, 4, 'nebula', 60), mk(1, 'M 45', 56.75, 24.12, 1.2, 'cluster', 100), mk(2, 'M 44', 130.1, 19.67, 3.1, 'cluster', 95), mk(3, 'M 35', 92.27, 24.34, 5.1, 'cluster', 28), mk(4, 'M 37', 88.07, 32.55, 5.6, 'cluster', 24), mk(5, 'C 80', 201.7, -47.48, 3.9, 'globular', 55), mk(6, 'NGC 1', 60, 30, 3, 'galaxy'), mk(7, 'M 1', 83.63, 22.01, 8.4, 'remnant', 6)];
	const n = nightOf(at, here, FROM + 0.5), got = deepSkyPicks(list, at, here, n, 6), ids = got.map((x)=>x.o.ids[0]);
	expect(ids).toEqual(expect.arrayContaining(['M 45', 'M 42']));
	expect(ids).not.toContain('C 80');                                     // 北京看,升不到 25 度
	expect(ids).not.toContain('NGC 1');                                    // 不在两张名表里,又没有照片
	expect(got.filter((x)=>x.o.kind === 'cluster').length).toBeLessThanOrEqual(3);
	got.forEach((x, i)=>{
		expect(x.top).toBeGreaterThanOrEqual(25);
		expect(x.best).toBeGreaterThanOrEqual(n.twilight.astronomical.dusk - 0.01); expect(x.best).toBeLessThanOrEqual(n.twilight.astronomical.dawn + 0.01);
		if(i){ expect(x.best).toBeGreaterThanOrEqual(got[i - 1].best); }
		const own = fixedPass(at, here, n.noon + 0.5, { dir: x.o.dir });
		if(own.transit > n.twilight.astronomical.dusk + 0.05 && own.transit < n.twilight.astronomical.dawn - 0.05){ expect(minutes(x.best, own.transit)).toBeLessThan(3); }
	});
	expect(deepSkyPicks([], at, here, n)).toEqual([]);
});

test('流星雨带着辐射点,能当成目标飞过去', ()=>{
	const t = eventText({ kind: 'meteors', code: 'GEM', ra: 112, dec: 33, zhr: 150, speed: 35, moon: 0.1, from: 1, to: 2 }), target = resolveTarget(t.radiant, { catalog: {} });
	expect(t.radiant.name).toBe('双子座流星雨');
	expect(target).toMatchObject({ kind: 'radiant', key: 'radiant:GEM', zhr: 150 });
	fromSpherical(112, 33).forEach((v, i)=>expect(target.dir[i]).toBeCloseTo(v, 12));
});
