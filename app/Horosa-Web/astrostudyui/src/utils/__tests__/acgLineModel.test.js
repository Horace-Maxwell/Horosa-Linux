// 线表:平面图与地球仪共用的那张清单。
import { acgTheme } from '../../components/acg/AcgD3Map';
import { kmOf, angleToShape, unitOf } from '../acgGeometry';
import { ACG_ANGLES, acgMainShapes, bodyChosen, buildAcgLines, lineChosen, nearestLines } from '../acgLineModel';
import chart from './fixtures/acgLondon1990.json';

const th = acgTheme('dark', 'classic');
const build = (o = {})=>buildAcgLines({ value: chart, lines: null, showGeo: false, ...o }, th, true);

describe('线表', ()=>{
	it('每颗选中的星四条线;没选的不画;选集 = 空就一条都没有', ()=>{
		expect(build().filter((x)=>x.layer === 'main')).toHaveLength(20);
		const only = build({ lines: new Set(['Sun:MC', 'Moon:Asc']) }).filter((x)=>x.layer === 'main');
		expect(only.map((x)=>x.id)).toEqual(['Sun:mc', 'Moon:asc']);
		expect(build({ lines: new Set() })).toEqual([]);
		expect(lineChosen(null, 'Sun', 'mc')).toBe(true);
		expect(bodyChosen(new Set(['Sun:IC']), 'Sun')).toBe(true);
		expect(bodyChosen(new Set(['Sun:IC']), 'Moon')).toBe(false);
	});
	it('编号不重复;四角线都带球面形状,形状就在线上', ()=>{
		const items = build({ showGeo: true, showLS: true, showParans: true, paranAll: true, showPoints: true }), ids = items.map((x)=>x.id);
		expect(new Set(ids).size).toBe(ids.length);
		items.filter((x)=>x.layer === 'main' && x.kind === 'curve').forEach((x)=>x.pts.forEach((q)=>expect(kmOf(angleToShape(unitOf(q.lat, q.lon), x.shape))).toBeLessThan(0.05)));
	});
	it('赤道、回归线、交映是整圈纬线(一个纬度),不再拿几个点连大圆', ()=>{
		const flat = build({ showGeo: true, showParans: true, paranAll: true }).filter((x)=>/^(geo:(equator|tropic)|paran)/.test(x.id));
		expect(flat.length).toBeGreaterThan(5);
		flat.forEach((x)=>{ expect(x.kind).toBe('parallel'); expect(typeof x.lat).toBe('number'); });
	});
	it('标注关掉:一个标签都不出', ()=>{ expect(build({ showLabels: false, showGeo: true }).some((x)=>x.label)).toBe(false); });
});

describe('离这里最近的线', ()=>{
	it('由近到远,条数与选集听话', ()=>{
		const near = nearestLines(chart, null, 35.0116, 135.7681, 5);
		expect(near).toHaveLength(5);
		near.reduce((a, b)=>{ expect(b.km).toBeGreaterThanOrEqual(a.km); return b; });
		expect(nearestLines(chart, new Set(['Pluto:IC']), 35, 135, 5).map((x)=>`${x.body}:${x.angle}`)).toEqual(['Pluto:ic']);
		expect(nearestLines(chart, new Set(), 35, 135, 5)).toEqual([]);
		expect(nearestLines(null, null, 35, 135, 5)).toEqual([]);
	});
	it('站在线上就是 0;站在星下点上,中天线 0 公里、升落线都是四分之一圈', ()=>{
		const sun = chart.planets.Sun, mc = nearestLines(chart, new Set(['Sun:MC']), -12, sun.lines.mc.lon, 1)[0];
		expect(mc.km).toBeLessThan(0.02);
		const here = nearestLines(chart, new Set(ACG_ANGLES.map((a)=>`Sun:${{ mc: 'MC', ic: 'IC', asc: 'Asc', desc: 'Desc' }[a]}`)), sun.zenith.lat, sun.zenith.lon, 4);
		expect(here[0].angle).toBe('mc');
		here.filter((x)=>x.angle === 'asc' || x.angle === 'desc').forEach((x)=>expect(x.km).toBeCloseTo(10007.557, 0));
	});
	it('折射档按 90°34′ 的小圈量', ()=>{
		const data = { meta: { ...chart.meta, horizon: 'apparent' }, planets: { Sun: { ...chart.planets.Sun, zenith: chart.refracted.zenith, lines: { ...chart.planets.Sun.lines, asc: chart.refracted.asc, desc: chart.refracted.desc } } } };
		expect(acgMainShapes(data, null).find((x)=>x.angle === 'asc').shape.radius).toBeCloseTo((90 + 34 / 60) * Math.PI / 180, 12);
		const q = chart.refracted.asc[10];
		expect(nearestLines(data, new Set(['Sun:Asc']), q.lat, q.lon, 1)[0].km).toBeLessThan(0.05);
	});
});
