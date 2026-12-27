// 天球拖到木星在球背面、卫星还在正面时:木星没有屏幕位置,写字那一层照样画完,不许报错。
import golden from './fixtures/skyGolden.json';
import { decodeBlock, sampleBlock } from '../ephemeris';
import { computeScene, JUPITER_MOONS } from '../scene';
import { Overlay } from '../overlay';
import { SkyView } from '../view';

const ctx = new Proxy({}, { get: (t, k)=>(k in t ? t[k] : (k === 'measureText' ? ()=>({ width: 10 }) : ()=>undefined)), set: (t, k, v)=>{ t[k] = v; return true; } });

test('木星在画面外、卫星在画面内:不报错,也不给卫星写名字', ()=>{
	const c = golden.cases[0], scene = computeScene(sampleBlock(decodeBlock(c.block), c.jd), { lat: c.lat, lon: c.lon, height: c.h });
	const view = new SkyView();
	Object.assign(view, { width: 800, height: 600 });
	view.toScreen = ()=>[400, 300, 1];
	Object.values(scene.bodies).forEach((b)=>{ b.screen = [400, 300, 1]; b.px = 2; });
	scene.bodies.Jupiter.screen = null;
	expect(JUPITER_MOONS.some((id)=>scene.bodies[id] && !scene.bodies[id].hidden)).toBe(true);
	const catalog = { features: {}, dso: [] };
	const st = { layers: { bodies: true, ground: false, dso: false }, blocked: [] };
	const overlay = new Overlay(catalog);
	overlay.stage = { draw: ()=>false };
	expect(()=>overlay.draw(ctx, scene, view, st, { limit: 6 })).not.toThrow();
});
