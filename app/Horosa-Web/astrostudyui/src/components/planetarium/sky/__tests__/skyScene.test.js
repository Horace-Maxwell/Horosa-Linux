// 天文馆的计算:网页端插值 + 站心修正 + 地平换算,逐项对星历库直接算出的标准答案。
import golden from './fixtures/skyGolden.json';
import { decodeBlock, sampleBlock, blockPlan, EphemerisStore } from '../ephemeris';
import { computeScene, equatorialOf, eclipticOf, starDirection } from '../scene';
import { galileanOffsets, rotationElements, bodyFrame, obscuration, BODY_SIZE } from '../solar';
import { fromSpherical, toSpherical, horizonAngles, refractionDeg, refractVector, unrefractVector, angleBetween, apply, mul, transpose, constellationAt, precessionFromJ2000, R2D, wrap180, J2000, scale, unit } from '../vec';
import figures from '../../../../../public/planetarium/sky/figures.json';

const arcsec = (a, b)=>Math.abs(wrap180(a - b)) * 3600;
const sceneOf = (c)=>computeScene(sampleBlock(decodeBlock(c.block), c.jd), { lat: c.lat, lon: c.lon, height: c.h });

describe('天体站心位置与星历库一致', ()=>{
	golden.cases.forEach((c)=>{
		test(`儒略日 ${c.jd}`, ()=>{
			const s = sceneOf(c);
			Object.keys(c.bodies).forEach((id)=>{
				const want = c.bodies[id], b = s.bodies[id];
				const [ra, dec] = equatorialOf(s, b.dir);
				const cosd = Math.cos(want.dec / R2D);
				expect(arcsec(ra, want.ra) * cosd).toBeLessThan(1);
				expect(arcsec(dec, want.dec)).toBeLessThan(1);
				expect(Math.abs(b.dist / want.dist - 1)).toBeLessThan(1e-5);
				const [az, alt] = horizonAngles(b.hor);
				expect(arcsec(az, want.az) * Math.cos(want.alt / R2D)).toBeLessThan(2);
				expect(arcsec(alt, want.alt)).toBeLessThan(2);
				if(want.alt > 1){ expect(Math.abs(horizonAngles(b.seen)[1] - want.seen)).toBeLessThan(0.02); }
				if(id !== 'Sun'){ expect(Math.abs(b.lit - want.phase)).toBeLessThan(0.002); }
				// 星历库按平均半径、这里按赤道半径(画圆面要用赤道的):扁的行星差几个百分点
				expect(Math.abs(b.radius * 2 * R2D / want.diameter - 1)).toBeLessThan(0.01 + BODY_SIZE[id][1] * 0.45);
				// 月亮在朔前后亮度一天变十几等,那时本就看不见:放宽
				expect(`${id} ${Math.abs(b.mag - want.mag) < (id === 'Moon' && want.phase < 0.02 ? 0.5 : 0.05) ? 'ok' : `${b.mag} vs ${want.mag}`}`).toBe(`${id} ok`);
				expect(arcsec(eclipticOf(s, b.geo)[0], c.eclLon[id])).toBeLessThan(1);
			});
		});
	});
});

test('恒星:自行 + 周年光行差 + 岁差章动后的位置(两千年跨度内)', ()=>{
	golden.cases.forEach((c)=>{
		const s = sceneOf(c);
		Object.keys(c.stars).forEach((name)=>{
			const w = c.stars[name];
			// 巴纳德星又近又在靠近:空间运动要连视向速度一起算(每年 -110.6 km/s、视差 0.547 角秒)
			const radial = name === "Barnard's star" ? -110.6 * 546.98 / 4.74047 : 0;
			const pm = name === "Barnard's star" ? [-798.58, 10328.12] : ({ Sirius: [-546.01, -1223.07], Polaris: [44.48, -11.85], Vega: [200.94, 286.23], Acrux: [-35.83, -14.86] })[name];
			const [ra, dec] = w.j, p = fromSpherical(ra, dec), k = 1 / 3600000 / R2D;
			const e = [-Math.sin(ra / R2D), Math.cos(ra / R2D), 0], n = [-Math.sin(dec / R2D) * Math.cos(ra / R2D), -Math.sin(dec / R2D) * Math.sin(ra / R2D), Math.cos(dec / R2D)];
			const dir = starDirection(p, [0, 1, 2].map((i)=>(e[i] * pm[0] + n[i] * pm[1] + p[i] * radial) * k), s);
			const got = equatorialOf(s, dir);
			expect(angleBetween(fromSpherical(got[0], got[1]), fromSpherical(w.ra, w.dec)) * R2D * 3600).toBeLessThan(Math.abs(s.years) > 200 ? 25 : 1.5);
		});
	});
});

test('食:2035-09-02 北京全食、2025-09-07 月全食', ()=>{
	const at = (e)=>computeScene(sampleBlock(decodeBlock(e.block), e.jd), { lat: e.lat, lon: e.lon, height: 44 });
	const solar = at(golden.eclipses.solar), lunar = at(golden.eclipses.lunar);
	expect(solar.solarEclipse).toBe(1);
	expect(solar.totality).toBe(true);
	expect(solar.shadow.near).toBe(false);
	expect(lunar.shadow.near).toBe(true);
	expect(lunar.lunarEclipse).toBe(1);
	expect(lunar.moonAge).toBeGreaterThan(179);
	expect(lunar.moonAge).toBeLessThan(181);
});

test('木星四大卫星:《天文算法》例 44.a(1992-12-16 0h)', ()=>{
	const m = galileanOffsets(2448972.50068);
	const want = { Io: [-3.44, 0.21], Europa: [7.44, 0.25], Ganymede: [1.24, 0.65], Callisto: [7.08, 1.1] };
	m.forEach((s)=>{ expect(s.x).toBeCloseTo(want[s.id][0], 1); expect(s.y).toBeCloseTo(want[s.id][1], 1); });
});

test('月面朝向:月心对着地球的一点落在本初子午线附近(天平动不超过 8 度)', ()=>{
	golden.cases.forEach((c)=>{
		const s = sceneOf(c), moon = s.bodies.Moon;
		const [lon, lat] = toSpherical(apply(bodyFrame('Moon', s.jdTT, moon.dist), scale(moon.dir, -1)));
		expect(Math.abs(wrap180(lon))).toBeLessThan(9);
		expect(Math.abs(lat)).toBeLessThan(8);
	});
	expect(rotationElements('Mars', 0)[2]).toBeCloseTo(176.63, 6);
});

test('折射:天顶为零、地平约半度、上下可逆且单调', ()=>{
	expect(refractionDeg(90)).toBeLessThan(0.001);
	expect(refractionDeg(0)).toBeGreaterThan(0.44);
	expect(refractionDeg(0)).toBeLessThan(0.5);
	let last = -90;
	for(let h = -20; h <= 90; h += 0.25){ const seen = h + refractionDeg(h); expect(seen).toBeGreaterThan(last); last = seen; }
	[-3, 0.2, 5, 40, 89].forEach((h)=>{
		const v = [Math.cos(h / R2D), 0, Math.sin(h / R2D)];
		expect(angleBetween(unrefractVector(refractVector(v)), v) * R2D * 3600).toBeLessThan(1);
	});
});

test('星座天区:亮星各归其位,岁差矩阵正交', ()=>{
	const at = (ra, dec)=>constellationAt(fromSpherical(ra, dec), figures.spans);
	expect(at(101.287, -16.716)).toBe('CMa');
	expect(at(37.95, 89.264)).toBe('UMi');
	expect(at(279.235, 38.784)).toBe('Lyr');
	expect(at(88.793, 7.407)).toBe('Ori');
	expect(at(247.352, -26.432)).toBe('Sco');
	expect(at(186.65, -63.099)).toBe('Cru');
	expect(at(20, -89.5)).toBe('Oct');
	const p = precessionFromJ2000(J2000 - 36525), i = mul(p, transpose(p));
	[1, 0, 0, 0, 1, 0, 0, 0, 1].forEach((v, k)=>expect(i[k]).toBeCloseTo(v, 12));
});

test('遮挡面积:不碰为零、全盖为一、环食按面积比', ()=>{
	expect(obscuration(1, 1, 2.1)).toBe(0);
	expect(obscuration(1, 1.05, 0.01)).toBe(1);
	expect(obscuration(1, 0.9, 0.02)).toBeCloseTo(0.81, 6);
	expect(obscuration(1, 1, 1)).toBeCloseTo(0.391, 3);
});

describe('星历取数', ()=>{
	test('播得越快取得越长,点数不超过上限;倒着播往回取', ()=>{
		[0, 1 / 86400, 0.04, 1, 30, 365].forEach((r)=>{ const p = blockPlan(100, r); expect((p.to - p.from) / p.step).toBeLessThan(1450); expect(p.from).toBeLessThan(100); expect(p.to).toBeGreaterThan(100); });
		expect(blockPlan(100, -30).from).toBeLessThan(-300);
	});
	test('后来的请求作废先前的;快用完才续取;失败留下原因', async ()=>{
		const asked = [];
		const raw = golden.cases[0].block;
		const store = new EphemerisStore((from, to, step)=>new Promise((ok, no)=>asked.push({ from, to, step, ok, no })));
		const first = store.ensure(raw.jd0 + 0.1), second = store.load({ from: 1, to: 2, step: 0.25 });
		asked[0].ok(raw);
		expect(await first).toBe(null);
		asked[1].ok(raw);
		expect(await second).toBeTruthy();
		expect(store.at(raw.jd0 + 0.1).bodies.Sun).toBeTruthy();
		expect(store.ensure(raw.jd0 + 0.1, 0.01)).toBe(null);   // 播着:只看前头够不够(停着要前后一两天,见 pausedCoverageAndMigration)
		expect(store.ensure(raw.jd0 + 0.7, 1)).toBeTruthy();
		const p = store.load({ from: 5, to: 6, step: 0.25 });
		asked[asked.length - 1].no(new Error('断了'));
		await p;
		expect(store.failed.message).toBe('断了');
	});
});

test('当日黄道:太阳的黄纬贴着零', ()=>{
	golden.cases.forEach((c)=>{ const s = sceneOf(c); expect(Math.abs(eclipticOf(s, unit(s.bodies.Sun.geo))[1])).toBeLessThan(0.001); });
});
