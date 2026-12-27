// 推近与飞进去:小图不拉过头;从外面飞进天球前后画面大小接得上;太暗的彗星不写在天上,选中了才写。
import golden from './fixtures/skyGolden.json';
import { decodeBlock, sampleBlock } from '../ephemeris';
import { computeScene } from '../scene';
import { discMost } from '../SkyRenderer';
import { SkyEngine } from '../SkyEngine';
import { Overlay } from '../overlay';
import { cometRows, objectInfo } from '../info';
import { SkyView, GLOBE_MIN_FOV, MIN_FOV, divePath, globeToGround, groundToGlobe } from '../view';

const c = golden.cases[0], scene = computeScene(sampleBlock(decodeBlock(c.block), c.jd), { lat: c.lat, lon: c.lon, height: c.h });

test('圆面最大画多大:有高清图的铺满画面还有余,五百格宽的小图停在 340 像素,只有素面的更小', ()=>{
	[600, 900, 1400].forEach((small)=>{
		expect(discMost('Moon', small)).toBeGreaterThan(small);
		['Mercury', 'Venus', 'Mars', 'Jupiter', 'Io'].forEach((id)=>expect(discMost(id, small)).toBe(Math.min(small * 0.62, 340)));
		expect(discMost('Rhea', small)).toBe(60);
	});
});

test('外面看与地面看同一个视场互相换算得回来;从外面飞进去,视场一路变小、穿过天球那一刻两边一样大', ()=>{
	[0.5, 2.5, 20, 70].forEach((fov)=>expect(groundToGlobe(globeToGround(fov))).toBeCloseTo(fov, 9));
	const from = globeToGround(70), path = Array.from({ length: 201 }, (_, i)=>divePath(from, 0.02, i / 200));
	expect(path[0].fov).toBeCloseTo(from, 9);
	expect(path[200].fov).toBeCloseTo(0.02, 9);
	path.forEach((p, i)=>{ if(i){ expect(p.fov).toBeLessThan(path[i - 1].fov); expect(Math.log(path[i - 1].fov / p.fov)).toBeLessThan(0.2); } });
	const at = path.findIndex((p)=>!p.out);
	expect(at).toBeGreaterThan(0);
	expect(path[at].turn).toBe(1);                                   // 穿过去时已经正对着它
	expect(groundToGlobe(path[at - 1].fov)).toBeGreaterThanOrEqual(GLOBE_MIN_FOV - 1e-9);
});

test('从外面飞向土星:落地后回到地面视角、土星在画面正中、跟着它,只通知一次', ()=>{
	const view = new SkyView(); Object.assign(view, { width: 1200, height: 800, globe: true });
	view.lookAt([0, 1, 0]); view.zoomTo(70);
	const through = jest.fn(), engine = Object.create(SkyEngine.prototype);
	Object.assign(engine, { view, scene, renderer: { fetchMaps: jest.fn() }, layers: {}, selected: null, invalidate: ()=>{}, viewChanged: ()=>{}, daylight: 1, groundAlpha: 1 });
	engine.dive({ kind: 'body', id: 'Saturn' }, through);
	const a = engine.anim, to = scene.bodies.Saturn.seen;
	expect(a.dive).toBe(true);
	for(let i = 1; i <= 60; i += 1){ engine.diveOn(a, i / 60, i / 60, to); }
	expect(view.globe).toBe(false);
	expect(through).toHaveBeenCalledTimes(1);
	expect(engine.follow).toBe(true);
	const p = view.toScreen(to);
	expect(Math.hypot(p[0] - 600, p[1] - 400)).toBeLessThan(1);
	expect(view.radiusPx(to, scene.bodies.Saturn.radius)).toBeGreaterThan(80);
	expect(view.fov).toBeGreaterThanOrEqual(MIN_FOV / 10);
});

test('太暗的彗星天上不写,选中了照写;清单里都有,暗过 20 等的不报数字;资料卡没有空值', ()=>{
	const ctx = new Proxy({}, { get: (t, k)=>(k in t ? t[k] : (k === 'measureText' ? ()=>({ width: 10 }) : ()=>undefined)), set: (t, k, v)=>{ t[k] = v; return true; } });
	const view = new SkyView(); Object.assign(view, { width: 800, height: 600 }); view.toScreen = ()=>[400, 300, 1];
	const names = (selected, limit)=>{ const out = [], o = new Overlay({ features: {}, dso: [] }); o.stage = { draw: (x, items)=>{ out.push(...items.map((i)=>i.key)); return false; } }; o.draw(ctx, scene, view, { layers: { bodies: true, comets: true, ground: false, dso: false }, blocked: [], selected }, { limit }); return out.filter((k)=>/P$/.test(k)); };
	const rows = cometRows(scene);
	expect(rows.length).toBeGreaterThan(0);
	const dim = rows[rows.length - 1];
	expect(names(null, dim.mag - 1)).not.toContain(`b${dim.id}`);
	expect(names({ kind: 'body', id: dim.id }, dim.mag - 1)).toContain(`b${dim.id}`);
	rows.forEach((r)=>{
		expect(r.bright).toBe(r.mag > 20 ? '暗于 20 等' : `${r.mag < 0 ? '−' : ''}${Math.abs(r.mag).toFixed(1)} 等`);
		const card = objectInfo({ kind: 'body', id: r.id }, scene, { spans: [] }, 'hans', null, ()=>'2061-07-29');
		expect(JSON.stringify(card.groups)).not.toMatch(/NaN|undefined|null/);
		expect(card.groups[1].rows[0][1]).toBe('2061-07-29');
	});
});
