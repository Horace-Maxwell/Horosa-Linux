// 占星地图的球面几何与独立公式、权威例子对照。
import {
	angleOf, angleToArc, angleToPath, angleToShape, distanceKm, EARTH_RADIUS_KM, kmOf, latLonOf, lineShape, slerp, splitCoastBorders, subsolarPoint, unitOf, wrapLon, zenithOf,
} from '../acgGeometry';
import world from '../../components/acg/world.geo.json';
import chart from './fixtures/acgLondon1990.json';

const D = Math.PI / 180;
const at = (p)=>unitOf(p.lat, p.lon);
// 地平高度与方位:球面三角的标准式,不经过被测代码
function horizonOf(lat, lon, ra, decl, gmst){
	const H = (gmst + lon - ra) * D, p = lat * D, d = decl * D, sinh = Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(H);
	const az = Math.atan2(-Math.cos(d) * Math.sin(H), Math.sin(d) * Math.cos(p) - Math.cos(d) * Math.cos(H) * Math.sin(p)) / D;
	return { alt: Math.asin(sinh) / D, az: (az + 360) % 360 };
}
// 格林尼治平恒星时(IAU 1982,度)
function gmstOf(jd){ const t = (jd - 2451545) / 36525; return (((280.46061837 + 360.98564736629 * (jd - 2451545) + 0.000387933 * t * t - t * t * t / 38710000) % 360) + 360) % 360; }

describe('星下点与昼夜', ()=>{
	it('2024-04-08 日全食食甚(18:17:18 世界时):太阳正头顶 7.593°N 93.915°W;食甚处太阳高 69.8°、方位 149.4°(NASA 公布值)', ()=>{
		const jd = 2460409.262014, gmst = gmstOf(jd), s = subsolarPoint(jd, gmst);
		expect(Math.abs(s.lat - 7.593)).toBeLessThan(0.02);
		expect(Math.abs(s.lon + 93.915)).toBeLessThan(0.05);
		const g = unitOf(25.2883, -104.1267), alt = 90 - angleOf(g, at(s)) / D;
		expect(Math.abs(alt - 69.8)).toBeLessThan(0.15);
		const seen = horizonOf(25.2883, -104.1267, gmst + s.lon, s.lat, gmst);
		expect(Math.abs(seen.az - 149.4)).toBeLessThan(0.4);
	});
	it('夏至正午、春分正午:太阳的纬度 = 黄赤交角 / 0;经度由均时差定', ()=>{
		const solstice = subsolarPoint(2451716.5719, gmstOf(2451716.5719));   // 2000-06-21 01:43:30 UT 夏至
		expect(Math.abs(solstice.lat - 23.438)).toBeLessThan(0.01);
		const equinox = subsolarPoint(2451623.8160, gmstOf(2451623.8160));    // 2000-03-20 07:35 UT 春分
		expect(Math.abs(equinox.lat)).toBeLessThan(0.02);
	});
	it('没有时刻就不分昼夜,不猜', ()=>{ expect(subsolarPoint(undefined, 10)).toBeNull(); expect(subsolarPoint(2451545, NaN)).toBeNull(); });
	it('命盘里每颗星的星下点:赤纬 = 纬度,站在那里它高 90°', ()=>{
		Object.values(chart.planets).forEach((p)=>{
			const z = zenithOf(p.ra, p.decl, chart.meta.gmst);
			expect(Math.abs(z.lat - p.zenith.lat)).toBeLessThan(1e-5);
			expect(Math.abs(wrapLon(z.lon - p.zenith.lon))).toBeLessThan(1e-5);
			expect(horizonOf(z.lat, z.lon, p.ra, p.decl, chart.meta.gmst).alt).toBeGreaterThan(89.9999);
		});
	});
});

describe('四条角线', ()=>{
	it('后端给的升、落线上每一点:星高 0°(独立三角式),离星下点 90°,并落在自己那半圈的形状上', ()=>{
		Object.values(chart.planets).forEach((p)=>['asc', 'desc'].forEach((f)=>{
			const shape = lineShape(f, p.zenith);
			p.lines[f].forEach((q)=>{
				expect(Math.abs(horizonOf(q.lat, q.lon, p.ra, p.decl, chart.meta.gmst).alt)).toBeLessThan(1e-4);
				expect(Math.abs(angleOf(at(q), at(p.zenith)) / D - 90)).toBeLessThan(1e-4);
				expect(kmOf(angleToShape(at(q), shape))).toBeLessThan(0.02);
			});
			const mid = p.lines[f][p.lines[f].length >> 1], az = horizonOf(mid.lat, mid.lon, p.ra, p.decl, chart.meta.gmst).az;
			expect(f === 'asc' ? az < 180 : az > 180).toBe(true);                    // 升在东、落在西
		}));
	});
	it('折射地平:离星下点 90°34′,星高 −34′', ()=>{
		const p = chart.planets.Sun, r = chart.refracted;
		['asc', 'desc'].forEach((f)=>{
			const shape = lineShape(f, r.zenith, true);
			r[f].forEach((q)=>{ expect(Math.abs(angleOf(at(q), at(r.zenith)) / D - 90 - 34 / 60)).toBeLessThan(1e-4); expect(kmOf(angleToShape(at(q), shape))).toBeLessThan(0.02); expect(Math.abs(horizonOf(q.lat, q.lon, p.ra, p.decl, chart.meta.gmst).alt + 34 / 60)).toBeLessThan(1e-4); });
		});
	});
	it('中天、天底线是过星下点子午面的两个半圈,两头在南北极', ()=>{
		Object.values(chart.planets).forEach((p)=>[['mc', 0], ['ic', 180]].forEach(([f, turn])=>{
			expect(Math.abs(wrapLon(p.lines[f].lon - p.zenith.lon - turn))).toBeLessThan(1e-5);
			const shape = lineShape(f, p.zenith);
			[-89, -40, 0, 33, 89].forEach((lat)=>expect(kmOf(angleToShape(unitOf(lat, p.lines[f].lon), shape))).toBeLessThan(0.02));
			// 直角球面三角:离中天线的距离 = asin(cosφ·sinΔλ);对面那半圈的点最近处是极点
			expect(angleToShape(unitOf(52, p.lines[f].lon + 20), shape) / D).toBeCloseTo(Math.asin(Math.cos(52 * D) * Math.sin(20 * D)) / D, 8);
			expect(angleToShape(unitOf(60, p.lines[f].lon + 170), shape) / D).toBeCloseTo(30, 8);
		}));
	});
	it('离线距离 = 逐点扫出来的最近距离(半正矢式,误差 < 2 公里)', ()=>{
		const hav = (a, b)=>{ const s = Math.sin((a.lat - b.lat) * D / 2) ** 2 + Math.cos(a.lat * D) * Math.cos(b.lat * D) * Math.sin((a.lon - b.lon) * D / 2) ** 2; return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(s)); };
		[{ lat: 35.0116, lon: 135.7681 }, { lat: -33.87, lon: 151.21 }, { lat: 71, lon: -8 }, { lat: 40.7, lon: -74 }].forEach((city)=>{
			['Sun', 'Moon', 'Jupiter', 'Pluto'].forEach((k)=>['asc', 'desc'].forEach((f)=>{
				const p = chart.planets[k], pts = p.lines[f];
				let best = Infinity;
				for(let i = 1; i < pts.length; i += 1){ for(let t = 0; t < 1; t += 0.002){ const q = latLonOf(slerp(at(pts[i - 1]), at(pts[i]), t)); best = Math.min(best, hav(city, q)); } }
				expect(Math.abs(kmOf(angleToShape(at(city), lineShape(f, p.zenith))) - best)).toBeLessThan(2);
			}));
		});
	});
});

describe('大圆与多段线', ()=>{
	it('本地空间线从出生地出发,并穿过这颗星的星下点(差不到 1 公里)', ()=>{
		Object.values(chart.planets).forEach((p)=>{
			const ls = p.lines.ls;
			expect(distanceKm(ls[0].lat, ls[0].lon, chart.meta.birth.lat, chart.meta.birth.lon)).toBeLessThan(0.02);
			expect(kmOf(angleToPath(at(p.zenith), ls.map(at)))).toBeLessThan(1);
		});
	});
	it('伦敦朝正东走 60° 大圆 = 23.04°N 70.11°E(方位用平面角公式另算)', ()=>{
		const p = 51.51 * D, d = 60 * D, lat = Math.asin(Math.sin(p) * Math.cos(d)) / D, lon = -0.13 + Math.atan2(Math.sin(d) * Math.cos(p), Math.cos(d) - Math.sin(p) * Math.sin(lat * D)) / D;
		expect(lat).toBeCloseTo(23.04, 1);
		expect(lon).toBeCloseTo(70.11, 0);
		const east = unitOf(0, -0.13 + 90), q = latLonOf(slerp(unitOf(51.51, -0.13), east, 60 / 90));
		expect(q.lat).toBeCloseTo(lat, 6); expect(q.lon).toBeCloseTo(lon, 6);
	});
	it('点到弧:垂足在弧里取垂距,在外取端点', ()=>{
		const a = unitOf(0, 0), b = unitOf(0, 40);
		expect(angleToArc(unitOf(12, 20), a, b) / D).toBeCloseTo(12, 9);
		expect(angleToArc(unitOf(0, 55), a, b) / D).toBeCloseTo(15, 9);
	});
	it('地球半径取 6371.0088 公里:一度约 111.195 公里', ()=>{ expect(distanceKm(0, 0, 0, 1)).toBeCloseTo(111.195, 2); });
});

it('海岸与国界:只出现一次的边是海岸(4,999 条),两国共用的是国界(2,648 条);跨日界线的零长边不算', ()=>{
	const { coast, borders } = splitCoastBorders(world.features);
	expect([coast.length, borders.length]).toEqual([4999, 2648]);
	coast.concat(borders).forEach(([a, b])=>expect(Math.abs(a[1] - b[1]) + Math.abs(wrapLon(a[0] - b[0]))).toBeGreaterThan(0));
});
