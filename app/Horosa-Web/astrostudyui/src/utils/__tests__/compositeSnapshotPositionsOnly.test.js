// 组合盘(两盘中点)与只换黄经的派生盘:AI 快照只写这张盘自己有的数,不把第一个人的时刻 / 速度 / 坐标写成这张盘的;
// 整宫、等宫一类宫头不在四轴上时,另写一行上升 / 天顶的准确度数。
import { buildAstroSnapshotContent } from '../astroAiSnapshot';
import { egyptBirthJD } from '../../divination/data/egyptianSchools';

const SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
const at = (id, lon, house, extra = {})=>({ id, lon, sign: SIGNS[Math.floor(lon / 30)], signlon: lon % 30, house, type: 'Planet', ...extra });
const MOVING = { lonspeed: 0.957, meanSpeed: 0.9856, lat: 0.0001, ra: 83.8, decl: 23.3, altitudeTrue: 60.1, altitudeAppa: 60.2, azimuth: 101.4 };
const chart = (over = {}, body = MOVING)=>({
	params: { birth: '1990-06-15 10:30:00', lon: '116e28', lat: '39n54', zone: '+08:00', hsys: 0, zodiacal: 0 },
	chart: {
		zodiacal: 'Tropical', hsys: 'Whole Sign', isDiurnal: true, dayofweek: '周五', dayerStar: 'Venus', timerStar: 'Moon',
		houses: Array.from({ length: 12 }, (_, i)=>({ id: `House${i + 1}`, lon: ((150 + 30 * i) % 360), sign: SIGNS[(5 + i) % 12] })),
		objects: [at('Sun', 83.6, 'House10', body), at('Moon', 340.2, 'House7', body), at('Asc', 164.5, 'House1', { type: 'Generic' }), at('MC', 73.25, 'House10', { type: 'Generic' })],
		...over,
	},
	aspects: { normalAsp: {} },
	lots: [],
});
const still = ()=>chart({ positionsOnly: true, dayofweek: null, dayerStar: null, timerStar: null }, {});

test('组合盘不写第一个人的生辰、地点、星期、速度与坐标', ()=>{
	const t = buildAstroSnapshotContent(still(), { hsys: 0 });
	expect(t).toContain('两盘同名各点取中点合成，没有自己的出生时刻与地点。');
	expect(t).toContain('日生盘');
	['1990-06-15', '116e28', '时区：', '日主星：', '时主星：', '◆ 位置与速度', '◆ 坐标', '平均速度', '寿命格局', '埃及民用历', 'undefined', 'NaN'].forEach((w)=>expect(t).not.toContain(w));
	expect(t).toContain('◆ 位置\n| 星曜 | 落座 | 落宫 | 月宿 |');
	expect(egyptBirthJD(still())).toBe(null);
});

test('一个人的盘照旧写全', ()=>{
	const t = buildAstroSnapshotContent(chart(), { hsys: 0 });
	['1990-06-15 10:30:00 周五', '时区：+08:00 ，日生盘', '日主星：', '◆ 位置与速度', '◆ 坐标'].forEach((w)=>expect(t).toContain(w));
	expect(t).not.toContain('是本命盘的。');
});

test('只换黄经的派生盘:坐标表写明其余几项是本命盘的', ()=>{
	const t = buildAstroSnapshotContent(chart({ coordsOfNatal: true }), { hsys: 0 });
	expect(t).toContain('说明：黄经是这张盘的，黄纬、赤经、赤纬与地平坐标是本命盘的。');
});

test('整宫制另写上升 / 天顶的准确度数,宫头就是四轴时不重复', ()=>{
	expect(buildAstroSnapshotContent(chart(), { hsys: 0 })).toContain('四轴：上升 14˚室女30分');
	const own = chart();
	own.chart.houses[0].lon = 164.5;
	own.chart.houses[9].lon = 73.25;
	expect(buildAstroSnapshotContent(own, { hsys: 1 })).not.toContain('四轴：');
});
