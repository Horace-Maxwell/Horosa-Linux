// 3D 星盘 / 主限天球 / 浑天仪:换盘后恒星跟着走,拖转松手不算点选,换视角时在飞的镜头作废,竖轴不是天顶时方位键仍转到那个方位
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import fixture from './__fixtures__/skyballChart.json';
import { skyStarMethods } from '../astro3dMain/skyStars';
import { setupViewMethods } from '../pdSphere/setupView';
import { SkyBallEngine } from '../skyball/SkyBallEngine';
import SkyBallDetail from '../skyball/SkyBallDetail';
import { SKYBALL_PAGE_SETTINGS } from '../skyball/settings';

jest.mock('../../../services/planetarium', ()=>({ fetchPlanetariumState: jest.fn(()=>new Promise(()=>{})), fetchPlanetariumEphemeris: jest.fn(()=>new Promise(()=>{})) }));

const { chartObj } = fixture, [origin, later] = fixture.samples;

describe('换盘后的恒星层', ()=>{
	const star = (id, lon, more)=>({ id, name: id, lon, lat: 1, ...more });
	const scene = (chart)=>{
		const o = { ...skyStarMethods, chartObj: { chart }, rebuilt: 0, su28Map: new Map(), su28VirMap: new Map(), beijiMap: new Map(), beidouMap: new Map(), starMap: new Map() };
		o.rebuildStars = ()=>{ o.rebuilt += 1; };
		const put = (map, list)=>(list || []).forEach((s)=>map.set(s.id, { planet: s }));
		put(o.su28Map, chart.su28Adjust); put(o.beidouMap, chart.beidou); put(o.beijiMap, chart.beiji); put(o.starMap, chart.fixedStars);
		const last = (chart.beiji || []).slice(-1)[0]; if(last){ last.isBeiji = true; }
		return o;
	};
	const sky = (d, polar = 'Polaris')=>({ su28Adjust: [star('角', 203.8 + d)], beidou: [star('Mizar', 165 + d)], beiji: [star('Kochab', 133 + d), star(polar, 88 + d)], fixedStars: [star('Sirius', 104 + d)] });
	it('隔了几十年(岁差看得出):整层重建', ()=>{
		const o = scene(sky(0)); o.chartObj = { chart: sky(0.7) };
		expect(o.followStars()).toBe(true); expect(o.rebuilt).toBe(1);
	});
	it('只差几天:不重建,悬停数据换成新盘的', ()=>{
		const next = sky(0.0002), o = scene(sky(0)); o.chartObj = { chart: next };
		expect(o.followStars()).toBe(false); expect(o.rebuilt).toBe(0);
		expect(o.starMap.get('Sirius').planet).toBe(next.fixedStars[0]);
		expect(o.beijiMap.get('Polaris').planet.isBeiji).toBe(true);
	});
	it('当时的北极星换了一颗:重建', ()=>{
		const o = scene(sky(0)); o.chartObj = { chart: sky(0, 'Thuban') };
		expect(o.followStars()).toBe(true);
	});
	it('360° 边上不当成走了一圈', ()=>{
		const o = scene({ su28Adjust: [star('壁', 359.9999)] }); o.chartObj = { chart: { su28Adjust: [star('壁', 0.0001)] } };
		expect(o.followStars()).toBe(false);
	});
});

describe('主限天球', ()=>{
	const sphere = ()=>{
		const on = {}, picked = [], el = { style: {}, addEventListener: (k, f)=>{ on[k] = f; }, getBoundingClientRect: ()=>({ left: 0, top: 0, width: 400, height: 400 }) };
		const o = { ...setupViewMethods, renderer: { domElement: el }, camera: { position: { x: 0, y: 0, z: 9 } }, pointMeshMap: new Map(), wake(){}, _bindCenterControls(){}, onPickPoint: (x)=>picked.push(x) };
		return { o, on, picked };
	};
	it('拖转之后松手不点选;原地点一下才选', ()=>{
		const { o, on, picked } = sphere();
		o._initPicking();
		o.pointMeshMap.set('Sun', { dot: { visible: true, getWorldPosition: (v)=>Object.assign(v, { x: 0, y: 0, z: 5 }), scale: { set(){} } } });
		const at = (x, y)=>({ clientX: x, clientY: y });
		on.pointerdown(at(80, 80)); on.click(at(200, 200));
		expect(picked).toEqual([]);
		expect(o._pickDownAt).toBeNull();
		on.pointerdown(at(200, 200)); expect(o._pickDownAt).toEqual({ x: 200, y: 200 });
	});
	it('镜头还在飞时切到球心:那一段作废', ()=>{
		const entered = [], o = { ...setupViewMethods, camera: {}, viewMode: 'globe', _camToken: 4, _enterCenterView: ()=>entered.push(1) };
		o.applyViewMode('center', true);
		expect(o._camToken).toBe(5); expect(entered).toEqual([1]);
	});
});

describe('浑天仪', ()=>{
	const real = document.createElement.bind(document);
	const pen = ()=>new Proxy({}, { get: (t, k)=>(k in t ? t[k] : (k === 'measureText' ? (s)=>({ width: `${s}`.length * 9 }) : ()=>({ addColorStop(){}, data: [] }))), set: (t, k, v)=>{ t[k] = v; return true; } });
	beforeEach(()=>{ localStorage.clear(); jest.spyOn(document, 'createElement').mockImplementation((tag)=>{ const el = real(tag); if(tag === 'canvas'){ el.getContext = pen; } return el; }); });
	afterEach(()=>{ document.createElement.mockRestore(); });
	const engineOf = (set = {})=>{
		const el = document.createElement('canvas');
		Object.defineProperty(el, 'clientWidth', { value: 900 }); Object.defineProperty(el, 'clientHeight', { value: 700 });
		const catalog = { tiers: [null], asterisms: [], walls: [], lines: [], bounds: [], dso: [], spans: [], figureByKey: {}, loadCore: ()=>new Promise(()=>{}) };
		const e = new SkyBallEngine({ canvas: el, settings: { ...SKYBALL_PAGE_SETTINGS.defaults(), ...set }, catalog });
		e.store.ensure = ()=>{}; e.store.at = (jd)=>(Math.abs(jd - origin.jd) < 1e-6 ? origin : later); e.store.find = ()=>true;
		e.resize();
		e.setChart({ chartObj, planetDisp: new Set(chartObj.chart.objects.map((x)=>x.id)), chartDisp: [], fields: {} });
		return e;
	};
	const land = (e)=>{ if(e.anim){ Object.assign(e.cam, e.anim.to); e.cam.pose = null; e.anim = null; } e.cam.refresh(); };
	const D = Math.PI / 180;
	it.each([['zenith'], ['ecliptic'], ['pole']])('竖轴 = %s:东南西北键把那个方位摆到正中', (up)=>{
		const e = engineOf({ up });
		[0, 90, 180, 270].forEach((az)=>{
			e.face(az); land(e);
			const p = e.cam.project([Math.cos(20 * D) * Math.sin(az * D), Math.cos(20 * D) * Math.cos(az * D), Math.sin(20 * D)]);
			expect(p[0]).toBeCloseTo(450, 0); expect(p[1]).toBeCloseTo(350, 0); expect(p[2]).toBeGreaterThan(0.9);
		});
		e.face(null); land(e);
		expect(e.cam.project([0, 0, 1])[2]).toBeGreaterThan(0.99);
		e.dispose();
	});
	it('开场与复位:竖轴换了,看的仍是同一面天', ()=>{
		// 画第一帧时坐标架会按竖轴重定一次:比的是画出来的那一刻
		const front = (e)=>{ e.cam.base = e.baseOf(e.set.up); e.cam.refresh(); return e.cam.m.slice(6); };
		['ecliptic', 'pole'].forEach((up)=>{
			const a = engineOf({ up: 'zenith' }), b = engineOf({ up }), want = front(a);
			front(b).forEach((x, i)=>expect(x).toBeCloseTo(want[i], 6));
			b.face(90); land(b); b.reset(); land(b);
			front(b).forEach((x, i)=>expect(x).toBeCloseTo(want[i], 6));
			a.dispose(); b.dispose();
		});
	});
	it('选着地球回到地心:改选太阳,细目不空', ()=>{
		const e = engineOf();
		e.centreKey = 'helio'; e.pick = 'b:Earth';
		e.setCenterMode('geo');
		expect(e.pick).toBe('b:Sun');
		e.pick = 'b:Moon'; e.centreKey = 'helio'; e.setCenterMode('geo');
		expect(e.pick).toBe('b:Moon');
		e.dispose();
	});
	it('当日升落:星历段里没有的星也算得出;换了地点那一张换新的,页面跟着换', ()=>{
		const e = engineOf(), host = real('div'), at = (d)=>({ from: 1, bodies: { Moon: { rise: d, set: d + 0.4, transit: d + 0.2, top: 40, state: null } } });
		e.wantDay = ()=>e.day; e.day = null; e.pick = 'b:Moon';
		act(()=>{ ReactDOM.render(<SkyBallDetail engine={e} />, host); });
		const row = ()=>Array.from(host.querySelectorAll('.skyball-row')).find((r)=>r.querySelector('dt').textContent === '当日升落').textContent;
		expect(row()).toContain('…');
		act(()=>{ e.day = at(e.now.jd); e.emit('data'); });
		const first = row(); expect(first).not.toContain('…');
		act(()=>{ e.day = at(e.now.jd + 0.1); e.emit('data'); });
		expect(row()).not.toBe(first);
		if(e.now.byId.Chiron){ act(()=>{ e.pick = 'b:Chiron'; e.emit('pick'); }); expect(row()).not.toContain('…'); }
		expect(!!e.now.byId.Chiron).toBe(true);
		ReactDOM.unmountComponentAtNode(host); e.dispose();
	});
});
