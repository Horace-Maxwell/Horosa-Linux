// 3D 星盘的地平圈 / 赤道圈 / 子午圈:位置必须与盘上的上升点、天顶、各星赤经赤纬对得上。
import { equatorToEcliptic, skyFrameOf, horizonToEquator, horizonPoint, equatorPoint, spreadLabels } from '../astro3dMain/skyFrames';
import { sph } from '../sphMath';

// 1990-06-15 14:30 东八区 上海 的真实盘面数据
const OBJS = [
	{ id: 'Asc', lon: 207.68380863937264, lat: 0, ra: 205.70375222392462, decl: -10.65089718129018 },
	{ id: 'MC', lon: 120.06775710143555, lat: 0, ra: 122.25232651051421, decl: 20.138322436629814 },
	{ id: 'Mars', lon: 10.876521997649014, lat: -1.9839655074392684, ra: 10.775579225544355, decl: 2.4793139709206207, azimuth: 103.70116416114547, altitudeTrue: -16.878007222629677 },
];
const chart = (shift = 0)=>({ params: { gpsLat: 31.2333 }, chart: { objects: OBJS.map((o)=>({ ...o, lon: (o.lon - shift + 360) % 360 })) } });
const near = (p, q, tol)=>{ ['x', 'y', 'z'].forEach((k)=>expect(Math.abs(p[k] - q[k])).toBeLessThan(tol)); };

test('交角由盘面反推,落在 23.44° 附近;回归盘岁差差值为 0', ()=>{
	const f = skyFrameOf(chart());
	expect(f.eps).toBeCloseTo(23.44, 1);
	expect(Math.abs(f.shift)).toBeLessThan(0.01);
});

test('火星:由赤经赤纬换回的位置 = 盘上黄经黄纬', ()=>{
	const f = skyFrameOf(chart());
	near(equatorPoint(f, OBJS[2].ra, OBJS[2].decl, 1), sph(OBJS[2].lon, OBJS[2].lat, 1), 2e-4);
});

test('地平圈与黄道的东交点 = 上升点;方位 90° 高度 0 在正东', ()=>{
	const f = skyFrameOf(chart());
	let best = null;
	for(let az = 0; az < 180; az += 0.02){
		const q = horizonToEquator(f, az, 0);
		const e = equatorToEcliptic(q.ra, q.dec, f.eps);
		if(!best || Math.abs(e.lat) < Math.abs(best.lat)){ best = { ...e, az }; }
	}
	expect(Math.abs(best.lon - OBJS[0].lon)).toBeLessThan(0.05);
	const east = horizonToEquator(f, 90, 0);
	expect(Math.abs(east.dec)).toBeLessThan(1e-9);
});

test('天顶赤经 = 天顶赤经(RAMC),赤纬 = 地理纬度', ()=>{
	const f = skyFrameOf(chart());
	const z = horizonToEquator(f, 0, 90);
	expect(z.ra).toBeCloseTo(OBJS[1].ra, 6);
	expect(z.dec).toBeCloseTo(31.2333, 6);
});

test('恒星黄道盘:整圈跟着岁差一起转,上升点仍在地平圈上', ()=>{
	const f = skyFrameOf(chart(23.7));
	expect(f.shift).toBeCloseTo(23.7, 2);
	const asc = sph(OBJS[0].lon - 23.7, 0, 1);
	let min = 9;
	for(let az = 0; az < 360; az += 0.05){ const p = horizonPoint(f, az, 0, 1); min = Math.min(min, Math.hypot(p.x - asc.x, p.y - asc.y, p.z - asc.z)); }
	expect(min).toBeLessThan(0.002);
});

test('缺天顶或缺纬度时不硬画', ()=>{
	expect(skyFrameOf({ chart: { objects: [] } })).toBeNull();
	expect(skyFrameOf({ params: {}, chart: { objects: OBJS } }).lat).toBeNull();
});

test('名牌错位:合相推开且分层,孤星不动,跨 0° 不绕远', ()=>{
	const s = spreadLabels([{ id: 'a', lon: 359 }, { id: 'b', lon: 1 }, { id: 'c', lon: 180 }]);
	expect(s.c).toEqual({ dLon: 0, level: 0 });
	expect(s.a.dLon).toBeCloseTo(-2.5, 6);
	expect(s.b.dLon).toBeCloseTo(2.5, 6);
	expect(s.a.level).not.toBe(s.b.level);
	expect(spreadLabels([])).toEqual({});
});
