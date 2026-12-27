// 土星七颗大卫星:对独立来源的卫星表、对书上的例题;画面、清单、查找、资料卡四处都有它们。
import fixture from './fixtures/saturnMoons.json';
import golden from './fixtures/skyGolden.json';
import { saturnMoonOffsets, SATURN_MOONS } from '../saturnMoons';
import { computeScene, MOONS_OF } from '../scene';
import { BODY_SIZE, bodyFrame, isBehind, rotationElements } from '../solar';
import { decodeBlock, sampleBlock } from '../ephemeris';
import { moonRows } from '../info';
import { BODY_NAMES } from '../text';
import { Overlay } from '../overlay';
import { SkyView } from '../view';
import { AU_KM, J2000, LIGHT_AU_PER_DAY, R2D, add, angleBetween, apply, cross, dot, fromSpherical, len, precessionFromJ2000, scale, sub, toSpherical, unit, wrap180 } from '../vec';

const sceneOf = (c)=>computeScene(sampleBlock(decodeBlock(c.block), c.jd), { lat: c.lat, lon: c.lon, height: c.h });

test('位置与独立的卫星表相差:内侧五颗不到 0.5 角秒,土卫六不到 1 角秒,土卫八不到 2.5 角秒(1999–2039)', ()=>{
	const worst = {};
	fixture.rows.forEach((r)=>{
		const D = len(r.saturn), jde = r.jd + r.dt / 86400 - D / LIGHT_AU_PER_DAY, P = precessionFromJ2000(r.jd), s = apply(P, r.saturn), z = unit(s), e = unit(cross([0, 0, 1], z)), n = cross(z, e), k = R2D * 3600 / D;
		saturnMoonOffsets(jde).forEach(({ id, offset })=>{
			const o = apply(P, offset), m = r.moons[id].map((x)=>x * fixture.unitAu);
			worst[id] = Math.max(worst[id] || 0, Math.hypot(dot(o, e) - m[0], dot(o, n) - m[1]) * k);
			expect(Math.abs(len(offset) / len(m) - 1)).toBeLessThan(0.005);
			expect(Math.sign(-dot(o, z))).toBe(Math.abs(m[2]) < 1e-5 ? Math.sign(-dot(o, z)) : Math.sign(m[2]));   // 前后没有弄反
		});
	});
	expect(Object.keys(worst)).toHaveLength(7);
	['Mimas', 'Enceladus', 'Tethys', 'Dione', 'Rhea'].forEach((id)=>expect(`${id} ${worst[id] < 0.5}`).toBe(`${id} true`));
	expect(worst.Titan).toBeLessThan(1);
	expect(worst.Iapetus).toBeLessThan(2.5);
});

test('《天文算法》第 46 章例题(1999-09-20 0h 力学时):七颗卫星的视位置', ()=>{
	// 向西、向北,以土星赤道半径为单位
	const want = { Mimas: [3.102, -0.204], Enceladus: [3.823, 0.318], Tethys: [4.027, -1.061], Dione: [-5.365, -1.148], Rhea: [-0.972, -3.136], Titan: [14.568, 4.738], Iapetus: [-48.760, 4.137] };
	const jde = 2451439.5, saturn = [5.844424, 5.875453, 2.134110], [pr, pd] = rotationElements('Saturn', jde - J2000), z = unit(saturn), pole = fromSpherical(pr, pd), n = unit(sub(pole, scale(z, dot(pole, z)))), e = cross(n, z), k = 1221870 / 20.216193 / AU_KM;
	saturnMoonOffsets(jde - len(saturn) / LIGHT_AU_PER_DAY).forEach(({ id, offset })=>{
		const off = Math.hypot(-dot(offset, e) / k - want[id][0], dot(offset, n) / k - want[id][1]);
		expect(`${id} ${off < 0.012 + len(offset) / k * 0.0012 ? 'ok' : off}`).toBe(`${id} ok`);
	});
});

test('自转与公转锁定:每颗卫星的本初子午线都朝着土星', ()=>{
	[2451545, 2461400.3, 2470000.7].forEach((jde)=>saturnMoonOffsets(jde).forEach(({ id, offset })=>{
		const [lon, lat] = toSpherical(apply(bodyFrame(id, jde, 0), scale(offset, -1)));
		expect(`${id} ${Math.abs(wrap180(lon)) < 12 && Math.abs(lat) < 1}`).toBe(`${id} true`);
	}));
});

test('土星背后的卫星不画:圆面按扁球算,两极外侧露得出来', ()=>{
	const saturn = [9, 0, 0], [ra, dec] = rotationElements('Saturn', 0), pole = fromSpherical(ra, dec), up = unit(sub(pole, scale([1, 0, 0], pole[0]))), side = cross([1, 0, 0], up), R = BODY_SIZE.Saturn[0] / AU_KM;
	const at = (u, v, w)=>add(saturn, add(scale(up, u * R), add(scale(side, v * R), [w * R, 0, 0])));
	expect(isBehind('Saturn', saturn, at(0, 0, 10), J2000)).toBe(true);
	expect(isBehind('Saturn', saturn, at(0, 0, -10), J2000)).toBe(false);
	expect(isBehind('Saturn', saturn, at(0, 0.97, 10), J2000)).toBe(true);
	expect(isBehind('Saturn', saturn, at(0, 1.03, 10), J2000)).toBe(false);
	expect(isBehind('Saturn', saturn, at(0.96, 0, 10), J2000)).toBe(false);
	expect(isBehind('Saturn', saturn, at(0.8, 0, 10), J2000)).toBe(true);
});

describe('画面里', ()=>{
	test('七颗都有:离土星不超过土卫八的轨道,亮度在公布的范围里', ()=>{
		golden.cases.forEach((c)=>{
			const s = sceneOf(c), p = s.bodies.Saturn;
			SATURN_MOONS.forEach((id)=>{
				const b = s.bodies[id], opposition = b.mag - 5 * Math.log10(b.dist * b.sunDist) + 5 * Math.log10(9.555 * 8.555);
				expect(b.parent).toBe('Saturn');
				expect(angleBetween(b.dir, p.dir) * p.dist * AU_KM).toBeLessThan(3.7e6);
				expect(opposition).toBeGreaterThan(8);
				expect(opposition).toBeLessThan(13);
			});
			const [bright, dark] = [10.2, 11.9], ia = s.bodies.Iapetus, m = ia.mag - 5 * Math.log10(ia.dist * ia.sunDist) + 5 * Math.log10(9.555 * 8.555);
			expect(m).toBeGreaterThan(bright - 0.1);
			expect(m).toBeLessThan(dark + 0.1);
		});
	});

	test('清单:木星四颗、土星七颗,各有名字、离多远、亮度', ()=>{
		const s = sceneOf(golden.cases[0]);
		Object.keys(MOONS_OF).forEach((id)=>{
			const rows = moonRows(s, id);
			expect(rows.map((r)=>r.id)).toEqual(MOONS_OF[id]);
			rows.forEach((r)=>{ expect(r.name).toBe(BODY_NAMES[r.id]); expect(r.gap).toMatch(/^[\d.]+[″′] \S/); expect(Number.isFinite(r.mag)).toBe(true); });
		});
		expect(moonRows(s, 'Mars')).toEqual([]);
	});

	test('写名字时按各自的行星让位:木星不在画面里,土星的卫星照样写得出', ()=>{
		const scene = sceneOf(golden.cases[0]), view = new SkyView(), written = [];
		Object.assign(view, { width: 800, height: 600 });
		view.fov = 0.05; view.refresh();
		view.toScreen = ()=>[400, 300, 1];
		Object.values(scene.bodies).forEach((b)=>{ b.screen = [400, 300, 1]; b.px = 2; b.hidden = false; });
		scene.bodies.Jupiter.screen = null;
		scene.bodies.Saturn.screen = [100, 100, 1];
		const ctx = new Proxy({}, { get: (t, k)=>(k in t ? t[k] : (k === 'measureText' ? ()=>({ width: 10 }) : ()=>undefined)), set: (t, k, v)=>{ t[k] = v; return true; } });
		const overlay = new Overlay({ features: {}, dso: [] });
		overlay.stage = { draw: (c, items)=>{ written.push(...items.map((x)=>x.key)); return false; } };
		overlay.draw(ctx, scene, view, { layers: { bodies: true, ground: false, dso: false }, blocked: [] }, { limit: 14 });
		expect(written).toContain('bTitan');
		expect(written).not.toContain('bIo');
	});
});
