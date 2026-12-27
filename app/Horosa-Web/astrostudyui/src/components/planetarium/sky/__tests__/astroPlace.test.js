// 天文馆的占星读数:星座度数、黄经速度、宫位、入宿。
import golden from './fixtures/skyGolden.json';
import { decodeBlock, sampleBlock } from '../ephemeris';
import { computeScene, eclipticOf } from '../scene';
import { geoEcliptic, houseOf, mansionOf, signOf, CHART_BODIES } from '../astro';
import { signText } from '../info';
import { DEFAULT_LAYERS, PRESETS, presetOf, loadPlanetariumSettings, PLANETARIUM_PAGE_SETTINGS } from '../settings';
import { stepMoment, writeMoment } from '../../SkyTimePopover';
import DateTime from '../../../comp/DateTime';
import { wrap180 } from '../vec';

test('黄经速度 = 前后一小段时间里黄经真的走了多少;逆行为负', ()=>{
	golden.cases.forEach((c)=>{
		const block = decodeBlock(c.block), at = (jd)=>computeScene(sampleBlock(block, jd), { lat: c.lat, lon: c.lon, height: c.h }), h = 0.02;
		const mid = at(c.jd), a = at(c.jd - h), b = at(c.jd + h);
		CHART_BODIES.forEach((id)=>{
			const lon = (s)=>eclipticOf(s, s.bodies[id].geo || s.bodies[id].dir)[0], real = wrap180(lon(b) - lon(a)) / (2 * h);
			expect(`${c.jd} ${id} ${Math.abs(geoEcliptic(mid, mid.bodies[id]).speed - real) < 0.002}`).toBe(`${c.jd} ${id} true`);
		});
	});
});

test('星座、宫位、入宿的分界', ()=>{
	expect(signOf(359.999).i).toBe(11);
	expect(signOf(30).i).toBe(1);
	expect(signText(120.5)).toBe('狮子 0°30′');
	expect(signText(59.9999)).toBe('金牛 29°59′');                               // 不进位到下一个星座
	const cusps = [350, 20, 50, 80, 110, 140, 170, 200, 230, 260, 290, 320];
	expect([349.9, 350, 5, 20, 319].map((x)=>houseOf(x, cusps))).toEqual([12, 1, 1, 2, 11]);
	expect(houseOf(5, null)).toBe(null);
	const starts = Array.from({ length: 28 }, (_, i)=>(200 + i * 360 / 28) % 360);
	expect(mansionOf(201, starts)).toMatchObject({ i: 0, name: '角' });
	expect(mansionOf(199, starts)).toMatchObject({ i: 27, name: '轸' });
});

test('默认就看得到占星要的几层;每一种搭配互不相同', ()=>{
	['zodiacSectors', 'houses', 'signDegrees', 'nodes', 'su28', 'su28Sectors', 'beidou', 'poles', 'horizon', 'equator', 'ecliptic', 'bodies'].forEach((k)=>expect(`${k} ${DEFAULT_LAYERS[k]}`).toBe(`${k} true`));
	PRESETS.forEach((p)=>expect(presetOf(p.layers)).toBe(p.id));
});

test('以前版本里亲手改过的图层带过来,没动过的按现在的默认', ()=>{
	const key = PLANETARIUM_PAGE_SETTINGS.key;
	localStorage.setItem(key, JSON.stringify({ values: { layers: { beidou: false, xingguan: true, houses: true, celestialPoles: false } } }));
	const on = loadPlanetariumSettings().on;
	expect([on.beidou, on.xingguan, on.houses, on.signDegrees, on.poles]).toEqual([false, true, true, true, false]);
	localStorage.removeItem(key);
});

test('调时刻:进位、月末、公元前', ()=>{
	const t = new DateTime({ ad: 1, zone: '+08:00', year: 2024, month: 1, date: 31, hour: 23, minute: 59, second: 59 });
	expect(stepMoment(t, 'month', 1).format('YYYY-MM-DD')).toBe('2024-02-29');
	expect(stepMoment(t, 'second', 1).format('YYYY-MM-DD HH:mm:ss')).toBe('2024-02-01 00:00:00');
	expect(writeMoment(t, 'month', 4).format('YYYY-MM-DD')).toBe('2024-04-30');
	expect(writeMoment(t, 'date', 45).date).toBe(31);
	const first = new DateTime({ ad: 1, zone: '+08:00', year: 1, month: 1, date: 1, hour: 0, minute: 0, second: 0 });
	const back = stepMoment(first, 'year', -1);
	expect([back.ad, back.year]).toEqual([-1, 1]);
});
