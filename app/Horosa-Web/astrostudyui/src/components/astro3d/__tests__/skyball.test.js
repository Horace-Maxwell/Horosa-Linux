// 浑天仪(二维画布天球):起盘那一刻的数一字不差、推走再推回来仍是原数、镜头换算、正反面、点选、字的避让、细目。
import fixture from './__fixtures__/skyballChart.json';
import { ChartSky, findAspects, houseOf } from '../skyball/chartSky';
import { Camera, GLOBE, DOME } from '../skyball/camera';
import { Brush } from '../skyball/brush';
import { LabelBoard } from '../skyball/labels';
import { SkyBallEngine } from '../skyball/SkyBallEngine';
import { detailOf, fixedDay } from '../skyball/detail';
import { LAYER_DEFAULTS, layersOfSet, setOfLayers, SKYBALL_PAGE_SETTINGS } from '../skyball/settings';
import { mansionPinyin, MANSION_SETS } from '../skyball/names';
import { rememberLook } from '../skyball/look';
import { ChartOptKey, STYLE_ARMILLARY, STYLE_PLAIN, defaultChartOpt, savedStyle } from '../astro3dMain/sceneConst';
import { ballPalette, bodyColor, mixHex } from '../skyball/palette';
import * as AstroConst from '../../../constants/AstroConst';
import { WUXING_HEX } from '../../../constants/wuxingColors';
import { onRing } from '../skyball/ground';
import { wrap180, fromSpherical } from '../../planetarium/sky/vec';

jest.mock('../../../services/planetarium', ()=>({ fetchPlanetariumState: jest.fn(()=>new Promise(()=>{})), fetchPlanetariumEphemeris: jest.fn(()=>new Promise(()=>{})) }));

const { chartObj } = fixture, [origin, later] = fixture.samples;
const objects = chartObj.chart.objects.reduce((m, o)=>{ m[o.id] = o; return m; }, {});

// 够画一帧用的假画布:只记数,不出图
function fakeCanvas(w = 900, h = 700){
	const el = document.createElement('canvas'), calls = { text: [] };
	const grad = { addColorStop(){} };
	const ctx = new Proxy({ calls }, {
		get(t, k){
			if(k === 'calls'){ return calls; }
			if(k in t){ return t[k]; }
			if(k === 'measureText'){ return (s)=>({ width: `${s}`.length * 9 }); }
			if(k === 'fillText'){ return (s, x, y)=>calls.text.push([s, x, y]); }
			if(k === 'createRadialGradient' || k === 'createLinearGradient'){ return ()=>grad; }
			return ()=>{};
		},
		set(t, k, v){ t[k] = v; return true; },
	});
	el.getContext = ()=>ctx;
	Object.defineProperty(el, 'clientWidth', { value: w });
	Object.defineProperty(el, 'clientHeight', { value: h });
	return { el, ctx, calls };
}
const realCreate = document.createElement.bind(document);
beforeEach(()=>{
	localStorage.clear();
	jest.spyOn(document, 'createElement').mockImplementation((tag)=>{ const el = realCreate(tag); if(tag === 'canvas'){ el.getContext = ()=>fakeCanvasContext(); } return el; });
});
afterEach(()=>{ document.createElement.mockRestore(); });
function fakeCanvasContext(){ return new Proxy({}, { get: (t, k)=>(k in t ? t[k] : (k === 'measureText' ? (s)=>({ width: `${s}`.length * 9 }) : ()=>({ addColorStop(){}, data: [] }))), set: (t, k, v)=>{ t[k] = v; return true; } }); }

function engineOf(set = {}){
	const c = fakeCanvas(), catalog = { tiers: [null], asterisms: [], walls: [], lines: [], bounds: [], dso: [], spans: [], figureByKey: {}, loadCore: ()=>new Promise(()=>{}) };
	const e = new SkyBallEngine({ canvas: c.el, settings: { ...SKYBALL_PAGE_SETTINGS.defaults(), ...set }, catalog });
	e.store.ensure = ()=>{};
	e.store.at = (jd)=>(Math.abs(jd - origin.jd) < 1e-6 ? origin : later);
	e.store.find = ()=>true;
	e.resize();
	e.setChart({ chartObj, planetDisp: new Set(Object.keys(objects)), chartDisp: [], fields: {} });
	return { e, ...c };
}

describe('起盘那一刻', ()=>{
	const sky = new ChartSky(chartObj), now = sky.moment(sky.jd, origin, origin);
	test('黄经、黄纬、座内度、宫位、宫头、相位全是命盘自己的', ()=>{
		expect(now.still).toBe(true);
		now.bodies.forEach((b)=>{
			const o = objects[b.id];
			if(!o){ return; }
			expect(b.lon).toBe(Number(o.lon));
			expect(b.inside).toBe(o.signlon);
			if(o.ra !== undefined && b.kind !== 'lot'){ expect([b.ra, b.decl]).toEqual([o.ra, o.decl]); }
		});
		chartObj.chart.houses.forEach((h)=>expect(now.cusps[Number(h.id.replace('House', '')) - 1]).toBe(h.lon));
		['Asc', 'MC', 'Desc', 'IC'].forEach((id)=>expect(now.axes[id]).toBe(objects[id].lon));
		const count = Object.values(chartObj.aspects.normalAsp).reduce((n, x)=>n + x.Exact.length + x.Applicative.length + x.Separative.length, 0);
		expect(sky.aspects.length).toBeGreaterThan(0);
		expect(sky.aspects.length).toBeLessThanOrEqual(count);
	});
	test('地平高度与命盘给的一致(同一套坐标换算)', ()=>{
		['Sun', 'Moon', 'Mars', 'Jupiter', 'Saturn'].forEach((id)=>{
			const b = now.byId[id], alt = Math.asin(b.hor[2]) * 180 / Math.PI;
			expect(Math.abs(alt - objects[id].altitudeTrue)).toBeLessThan(0.02);
		});
	});
	test('上升在正东地平、天顶在正上方', ()=>{
		const { e } = engineOf(), b = e.brushNow(), v = b.ecl(e.now.axes.Asc, 0);
		expect(Math.abs(v[2])).toBeLessThan(0.002);
		expect(v[0]).toBeGreaterThan(0);
		e.dispose();
	});
});

describe('推动时间', ()=>{
	test('走开以后各星按星历走,推回来一字不差', ()=>{
		const { e } = engineOf(), before = JSON.stringify([e.now.bodies.map((b)=>[b.id, b.lon, b.lat, b.alt, b.az, b.inside]), e.now.cusps, e.now.axes, e.aspects]);
		e.setOffset(5);
		expect(e.now.still).toBe(false);
		const moon = wrap180(e.now.byId.Moon.lon - objects.Moon.lon), sun = wrap180(e.now.byId.Sun.lon - objects.Sun.lon);
		expect(moon).toBeGreaterThan(2); expect(moon).toBeLessThan(3.4);
		expect(sun).toBeGreaterThan(0.19); expect(sun).toBeLessThan(0.23);
		expect(Math.abs(wrap180(e.now.axes.Asc - objects.Asc.lon))).toBeGreaterThan(40);
		e.setOffset(0);
		expect(JSON.stringify([e.now.bodies.map((b)=>[b.id, b.lon, b.lat, b.alt, b.az, b.inside]), e.now.cusps, e.now.axes, e.aspects])).toBe(before);
		e.dispose();
	});
	test('按月、按年走照日历,倒回来也对得上', ()=>{
		const { e } = engineOf({ step: 'month' });
		e.step(1);
		expect(e.clock().format('YYYY-MM-DD HH:mm')).toBe('2027-01-23 02:48');
		e.step(-1);
		expect(Math.abs(e.offset)).toBeLessThan(1e-6);
		e.dispose();
	});
	test('宫头就地推用的公式与命盘宫制相合', ()=>{
		const sky = new ChartSky(chartObj), again = sky.cuspsAt(sky.system, sky.ramc, sky.eps, sky.shift);
		again.forEach((x, i)=>expect(Math.abs(wrap180(x - sky.cusps[i]))).toBeLessThan(0.03));
	});
});

describe('镜头', ()=>{
	test.each([[GLOBE], [DOME]])('%s:画面上的一点倒推回天上,再投出来还是那一点', (kind)=>{
		const cam = new Camera(); cam.kind = kind; cam.setSize(900, 700);
		[[450, 350], [500, 300], [380, 420]].forEach(([x, y])=>{ const p = cam.project(cam.unproject(x, y)); expect(p[0]).toBeCloseTo(x, 4); expect(p[1]).toBeCloseTo(y, 4); });
	});
	test('球外看:朝着人的一面算近侧,背过去的不算;转到它,它就在正中', ()=>{
		const cam = new Camera(); cam.setSize(900, 700);
		const v = fromSpherical(40, 25), back = v.map((x)=>-x);
		Object.assign(cam, cam.aim(v)); cam.refresh();
		const p = cam.project(v), q = cam.project(back);
		expect(p[0]).toBeCloseTo(450, 3); expect(p[1]).toBeCloseTo(350, 3);
		expect(cam.front(p, v)).toBe(true);
		expect(cam.front(q, back)).toBe(false);
	});
	test('窄屏左右留得下地平环', ()=>{ const cam = new Camera(); cam.setSize(600, 1200); expect(cam.R * 1.15).toBeLessThan(300); });
});

describe('点选与避让', ()=>{
	test('两颗挨着点中近的;背面的让给正面的;空处点不到', ()=>{
		const b = new Brush();
		b.hits.push([100, 100, 'b:Sun', 22, 6], [112, 100, 's:0.1', 13, 1], [300, 100, 'b:Mars', 13, 0], [300, 100, 'b:Venus', 22, 6]);
		b.board.placed = [];
		expect(b.under(101, 100)).toBe('b:Sun');
		expect(b.under(113, 100)).toBe('s:0.1');
		expect(b.under(300, 100)).toBe('b:Venus');
		expect(b.under(600, 500)).toBeNull();
	});
	test('字不相压:重的先占位,轻的换边,没地方就不写;非写不可的照写', ()=>{
		const board = new LabelBoard(), { ctx, calls } = fakeCanvas(), pal = ballPalette('night', {});
		board.begin(400, 300);
		board.add({ t: 'AAAA', px: 14, color: '#fff', num: true }, [[200, 150]], { pri: 9, ref: 'a' });
		board.add({ t: 'BBBB', px: 14, color: '#fff', num: true }, [[200, 150]], { pri: 5, ref: 'b', spots: [[0, 0], [0, 2.4]] });
		board.add({ t: 'CCCC', px: 14, color: '#fff', num: true }, [[200, 150]], { pri: 3, ref: 'c' });
		board.add({ t: 'DDDD', px: 14, color: '#fff', num: true }, [[200, 150]], { pri: 1, ref: 'd', must: true });
		board.flush(ctx, pal);
		expect(calls.text.map((x)=>x[0])).toEqual(['AAAA', 'BBBB', 'DDDD']);
		const a = board.placed.find((x)=>x[4] === 'a'), b = board.placed.find((x)=>x[4] === 'b');
		expect(a[3] <= b[1] || b[3] <= a[1]).toBe(true);
	});
	test('画一帧:每颗行星都写了座内度分,逆行的带记号,四轴都有度数', ()=>{
		const { e, calls } = engineOf();
		calls.text.length = 0;
		e.paint();
		const words = calls.text.map((x)=>x[0]);
		const seen = e.bodies.filter((b)=>b.kind === 'planet' && e.cam.project(b.hor)[2] > 0.2);
		expect(seen.length).toBeGreaterThan(2);
		seen.forEach((b)=>{ const d = Math.floor(b.inside); expect(words.some((w)=>`${w}`.indexOf(`${d}°`) === 0)).toBe(true); });
		expect(words).toContain('升');
		e.dispose();
	});
	test('天赤道每 10 度一个数字:朝着人的那半圈都写得出来', ()=>{
		const { e } = engineOf({ textSize: 0.8 }), add = jest.spyOn(e.brush.board, 'add');
		e.paint();
		const got = new Set(add.mock.calls.filter((x)=>x[2] && x[2].pri === 47).map((x)=>x[0].t));
		expect(got.size).toBeGreaterThanOrEqual(15);
		got.forEach((t)=>expect(parseInt(t, 10) % 10).toBe(0));
		e.dispose();
	});
	test('转到按钮有「出生地地平」与「黄道极」;经度、视野拨到哪就是哪', ()=>{
		const keys = SkyBallEngine.presets().map((x)=>x.key);
		['tilt', 'flat', 'side', 'asc', 'horizon', 'pole', 'ecliptic', 'vernal'].forEach((k)=>expect(keys).toContain(k));
		const { e } = engineOf();
		['zenith', 'pole', 'ecliptic'].forEach((up)=>{ e.setSettings({ ...e.set, up }); [10, 123, 300].forEach((d)=>{ e.turn(d); expect(Math.abs(wrap180(e.longitude - d))).toBeLessThan(1e-6); }); });
		e.setSettings({ ...e.set, view: 'dome' });
		e.view.fov = 120;
		expect(e.view.fov).toBeCloseTo(120, 6);
		e.dispose();
	});
	test('星名不压在近身那段地平环上;背后那段与环内环外照写', ()=>{
		const cam = new Camera(); cam.setSize(900, 700);
		const on = onRing({ cam, globe: true, layers: { horizon: true } }), at = (az, r)=>{ const p = cam.project([Math.sin(az) * r, Math.cos(az) * r, 0]); return { x: p[0], y: p[1], near: p[2] > 0 }; };
		for(let k = 0; k < 12; k += 1){ const q = at(k * Math.PI / 6 + 0.1, 1.08); expect(on(q.x, q.y, 0)).toBe(q.near); }
		expect(on(cam.cx, cam.cy, 4)).toBe(false);
		expect(onRing({ cam, globe: true, layers: { horizon: false } })).toBeNull();
	});
	test('度数用星色调亮一点的一支,名字与符号仍是原色', ()=>{ expect(mixHex('#000000', '#ffffff', 0.5)).toBe('#808080'); expect(mixHex('red', '#ffffff', 0.5)).toBe('red'); });
	test('点一颗星只突出它,再点一次全部回来', ()=>{
		const { e } = engineOf();
		expect(e.focus).toBe(false);
		e.select('b:Mars'); expect([e.pick, e.focus]).toEqual(['b:Mars', true]);
		e.select('b:Mars'); expect(e.focus).toBe(false);
		e.dispose();
	});
});

describe('细目', ()=>{
	const rows = (d)=>d.groups.reduce((all, g)=>all.concat(g.rows), []);
	const text = (r)=>JSON.stringify(r.value);
	test('行星:该有的行都在,数与命盘一致', ()=>{
		const { e } = engineOf(), d = detailOf(e, 'b:Jupiter', 'hans'), labels = rows(d).map((r)=>r.label);
		['看得见吗', '高度', '方位', '当日升落', '时角', '星座度数', '落在哪宫', '二十八宿', '每天走', '黄经 黄纬', '赤经 赤纬', '银经 银纬', '星图坐标'].forEach((l)=>expect(labels).toContain(l));
		const sign = rows(d).find((r)=>r.label === '星座度数'), o = objects.Jupiter;
		expect(text(sign)).toContain(`${Math.floor(o.signlon)}°`);
		expect(rows(d).find((r)=>r.label === '每天走').note).toBe(o.lonspeed < 0 ? '逆行' : '顺行');
		expect(d.groups.some((g)=>g.title === '与谁成相位')).toBe(true);
		e.dispose();
	});
	test('宫、星座、宿、四轴、圈、极点、相位都有得说', ()=>{
		const { e } = engineOf(), a = e.aspects[0];
		['h:5', 'z:3', 'm:角', 'x:MC', 'c:ecliptic', 'p:zenith', 'p:here', 'w:90', `r:${a.a}|${a.b}|${a.asp}`].forEach((ref)=>expect(detailOf(e, ref, 'hans')).toBeTruthy());
		expect(detailOf(e, 'c:none', 'hans')).toBeNull();
		e.dispose();
	});
	test('赤道上的星:升、中天、落各隔四分之一圈;永不落的只报中天', ()=>{
		const now = { jd: 100.5, lst: 0, lat: 0 }, d = fixedDay(180, 0, now, 100.5);
		expect((d.transit - 100.5) * 360.98564736629).toBeCloseTo(180, 6);
		expect((d.transit - d.rise) * 24).toBeCloseTo(6.02, 1);
		expect(fixedDay(90, 85, { ...now, lat: 60 }, 100.5).state).toBe('up');
		expect(fixedDay(90, -85, { ...now, lat: 60 }, 100.5).state).toBe('down');
	});
});

test('一键搭配:缺省就是「全套」,每一套都认得出自己', ()=>{
	expect(setOfLayers(LAYER_DEFAULTS)).toBe('full');
	['chart', 'naked', 'chinese', 'western', 'atlas'].forEach((k)=>expect(setOfLayers(layersOfSet(k))).toBe(k));
});

test('自定容许度:一律用这个数;跟命盘走:各星用各星的', ()=>{
	const list = [{ id: 'Sun', lon: 0, speed: 1 }, { id: 'Venus', lon: 67, speed: 1.2 }, { id: 'Pluto', lon: 186, speed: 0 }];
	expect(findAspects(list, [0, 60, 90, 120, 180], 6).map((x)=>x.asp)).toEqual([180, 120]);
	expect(findAspects(list, [0, 60, 90, 120, 180], null).map((x)=>`${x.a}${x.b}${x.asp}`)).toEqual(['SunVenus60', 'SunPluto180', 'VenusPluto120']);
	expect(houseOf([350, 20, 50, 80, 110, 140, 170, 200, 230, 260, 290, 320], 5)).toBe(1);
});

test('英文宿名:二十八个都有', ()=>{ MANSION_SETS.join('').split('').forEach((c)=>expect(mansionPinyin(c)).toMatch(/^[A-Z]/)); expect(mansionPinyin('角')).toBe('Jiao'); expect(mansionPinyin('轸')).toBe('Zhen'); });

test('换画法只改画法这一项:「简洁」里改过的开关与颜色留着', ()=>{
	localStorage.setItem(ChartOptKey, JSON.stringify({ ...defaultChartOpt(), '赤道圈': false, '文本颜色': '#123456' }));
	rememberLook(STYLE_ARMILLARY);
	expect(savedStyle()).toBe(STYLE_ARMILLARY);
	rememberLook(STYLE_PLAIN);
	const back = JSON.parse(localStorage.getItem(ChartOptKey));
	expect(savedStyle()).toBe(STYLE_PLAIN);
	expect(back['赤道圈']).toBe(false);
	expect(back['文本颜色']).toBe('#123456');
});

test('恒星黄道的盘:盘上黄经照旧,落在天上的位置不因黄道制而变', ()=>{
	const ay = 24.2, turned = JSON.parse(JSON.stringify(chartObj));
	turned.chart.objects.forEach((o)=>{ o.lon = (o.lon - ay + 360) % 360; o.signlon = o.lon % 30; delete o.sign; });
	turned.chart.houses.forEach((h)=>{ h.lon = (h.lon - ay + 360) % 360; });
	const a = new ChartSky(chartObj), b = new ChartSky(turned), p = a.moment(a.jd, origin, origin), q = b.moment(b.jd, origin, origin);
	expect(b.shift).toBeCloseTo(ay, 1);
	['Sun', 'Moon', 'Mars'].forEach((id)=>{ expect(wrap180(p.byId[id].lon - q.byId[id].lon)).toBeCloseTo(ay, 6); [0, 1, 2].forEach((i)=>expect(q.byId[id].hor[i]).toBeCloseTo(p.byId[id].hor[i], 3)); });
});

describe('停下来以后向服务要的宫头', ()=>{
	const service = require('../skyball/service');
	afterEach(()=>{ jest.useRealTimers(); });
	const settle = async (chart, tropical)=>{
		jest.useFakeTimers();
		const spy = jest.spyOn(service, 'fetchCusps').mockImplementation(async ()=>tropical);
		const { e } = engineOf({}); e.setChart({ chartObj: chart, planetDisp: new Set(Object.keys(objects)), chartDisp: [], fields: {} });
		e.set.layers.houses = true; e.setOffset(0.24); e.moment(true); e.wantCusps();
		jest.advanceTimersByTime(300); for(let i = 0; i < 6; i += 1){ await Promise.resolve(); }
		const out = { asked: spy.mock.calls.length, exact: e.exact && e.exact.cusps, shift: e.now.shift };
		spy.mockRestore(); e.dispose(); return out;
	};
	const tropical = Array.from({ length: 12 }, (_, i)=>(100 + i * 30) % 360);
	test('🔴 恒星黄道的盘减去岁差再用(服务只回回归黄道的),回归黄道的原样用', async ()=>{
		expect((await settle(chartObj, tropical)).exact).toEqual(tropical);
		const turned = JSON.parse(JSON.stringify(chartObj)), ay = 24.2;
		turned.chart.objects.forEach((o)=>{ o.lon = (o.lon - ay + 360) % 360; o.signlon = o.lon % 30; delete o.sign; });
		turned.chart.houses.forEach((h)=>{ h.lon = (h.lon - ay + 360) % 360; });
		const r = await settle(turned, tropical);
		expect(r.shift).toBeCloseTo(ay, 1);
		r.exact.forEach((x, i)=>expect(wrap180(x - (tropical[i] - r.shift))).toBeCloseTo(0, 6));
		turned.chart.houses.forEach((h)=>{ h.lon = (Number(h.id.replace('House', '')) * 30) % 360; });   // 按整座分宫:座的边界不同,不能这样减,就地推的本来就准
		expect((await settle(turned, tropical)).asked).toBe(0);
	});
});
test('🔴 夜里在地平以上不等于看得见:暗过六等的说看不到', ()=>{
	const { e } = engineOf();
	const word = (id)=>{ const b = e.now.byId[id]; b.altSeen = 30; e.now.byId.Sun.alt = -40; const r = detailOf(e, `b:${id}`, 'hans').groups[0].rows.find((x)=>x.label === '看得见吗'); return [JSON.stringify(r.value).replace(/[^\u4e00-\u9fff]/g, ''), r.note]; };
	expect(word('Jupiter')).toEqual(['看得见', '正在天上']);
	expect(word('Pluto')).toEqual(['在地平以上', '太暗，肉眼看不到']);
	expect(word('Neptune')[1]).toBe('太暗，肉眼看不到');
	e.dispose();
});

describe('刚打开的头一次不等', ()=>{
	const FLAG = 'horosa.perf.chart3dFirstSettle';
	afterEach(()=>{ jest.useRealTimers(); localStorage.removeItem(FLAG); });
	const table = (flag)=>{
		localStorage.setItem(FLAG, flag);
		jest.useFakeTimers();
		const { e } = engineOf(), from = Math.floor(e.jd), seen = [];
		e.on('data', ()=>seen.push(1));
		expect(e.wantDay(from)).toBe(null);
		jest.advanceTimersByTime(1);
		const early = !!e.day;
		jest.advanceTimersByTime(300);
		const first = JSON.stringify(e.day.table);
		// 换了一天:照旧等停下来
		e.day = { ...e.day, from: from - 5 };
		e.wantDay(from); const kept = e.day;
		jest.advanceTimersByTime(100);
		const waited = e.day === kept;
		jest.advanceTimersByTime(200);
		const again = e.day !== kept;
		e.dispose(); jest.useRealTimers();
		return { early, first, waited, again, seen: seen.length };
	};
	test('当日升落:头一次马上算,之后换日子照旧等停下来;算出来的与旧路逐字相同', ()=>{
		const now = table('1'), old = table('0');
		expect([now.early, old.early]).toEqual([true, false]);
		expect([now.waited, now.again]).toEqual([true, true]);
		expect([old.waited, old.again]).toEqual([true, true]);
		expect(now.first).toBe(old.first);
		expect(now.seen).toBe(old.seen);
	});
	test('右栏高度:挂上就量好;关 = 等 80ms;两档量到的数相同', ()=>{
		const Main = require('../AstroChartMain3D').default;
		const real = window.ResizeObserver; let fire = null;
		window.ResizeObserver = class { constructor(f){ fire = f; } observe(){ fire(); } disconnect(){} };
		const heightOf = (flag)=>{
			localStorage.setItem(FLAG, flag);
			jest.useFakeTimers();
			const inst = new Main({ fields: {}, hook: {} });
			inst.setState = (p)=>{ inst.state = { ...inst.state, ...p }; };
			const node = document.createElement('div'); node.innerHTML = '<div class="ant-tabs-nav"></div>';
			Object.defineProperty(node, 'clientHeight', { value: 640 });
			Object.defineProperty(node.firstChild, 'offsetHeight', { value: 40 });
			inst.attachSideTabsRO(node);
			const at0 = inst.state.tabH;
			jest.advanceTimersByTime(100);
			const end = inst.state.tabH; jest.useRealTimers();
			return [at0, end];
		};
		try{
			expect(heightOf('1')).toEqual([598, 598]);
			expect(heightOf('0')).toEqual([null, 598]);
		}finally{ window.ResizeObserver = real; }
	});
});

describe('行星颜色', ()=>{
	const pal = ballPalette('night', {});
	const mars = { id: 'Mars', kind: 'planet', obj: { id: 'Mars' } };
	const jupiter = { id: 'Jupiter', kind: 'planet', obj: { id: 'Jupiter' } };
	test('没选过 = 本色(与西方盘一致);选过「按五行」的照旧按五行', ()=>{
		expect(SKYBALL_PAGE_SETTINGS.load().bodyColor).toBe('own');
		SKYBALL_PAGE_SETTINGS.save({ glow: 1.2 });
		expect(SKYBALL_PAGE_SETTINGS.load().bodyColor).toBe('own');
		SKYBALL_PAGE_SETTINGS.save({ bodyColor: 'element' });
		expect(SKYBALL_PAGE_SETTINGS.load().bodyColor).toBe('element');
	});
	test('两种选法画出来的颜色不同;五行那一种取全站五行色', ()=>{
		expect(bodyColor(pal, jupiter, 'own')).toBe(AstroConst.Astro3DColor.Jupiter);
		expect(bodyColor(pal, jupiter, 'element')).toBe(WUXING_HEX.dark.木);
		expect(bodyColor(pal, jupiter, 'element')).not.toBe(bodyColor(pal, jupiter, 'own'));
		expect(bodyColor(pal, mars, 'own')).toBe(AstroConst.Astro3DColor.Mars);
	});
});
