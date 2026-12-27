// 户型图画布:画方向、框房屋、选图、撤销的行为;九宫叠图的几何;结论写到哪一步;报告的断页与取文。
import React from 'react';
import FengShuiEngine from '../fengshuiEngine';
import { rayToBox, ringTurn } from '../engine/draw';
import { gongAt, tagAnchors, planGrid, GONG_DIR } from '../desk/boardGeom';
import { overlayFit, sideNeed } from '../desk/PlanOverlay';
import { planHead, hintOf, verdictOf, FILTERS, PALETTES, FROM_PLAN } from '../desk/planKit';
import { cleanState, planSignature, readPlanDraft, houseCasePayload, PLAN_LS_KEY } from '../desk/houseCase';
import FengShuiMain from '../FengShuiMain';
import { upsertLocalCase } from '../../../utils/localcases';
import { wrapText, splitPages } from '../desk/reportPage';
import { readingSections, textOf, reportHead } from '../desk/exportKit';
import { card, row, note, quote } from '../desk/reading';
import { computeLiqi } from '../liqiWorkspace/compute';
import { houseInto, houseView, normalizeDesk } from '../desk/houseModel';
import { MARKER_TYPES, BAGUA_MARKER_TYPES } from '../engine/constants';

function mk(extra){
	const e = Object.create(FengShuiEngine.prototype);
	Object.assign(e, {
		canvas: { style: {}, parentElement: null }, imgLoaded: true, img: { width: 1000, height: 800 }, planName: '', planBlank: false, loadSeq: 0,
		scale: 1, viewScale: 1, viewOffset: { x: 0, y: 0 }, viewW: 1000, viewH: 800, moved: false, inset: null,
		rect: { x: 100, y: 100, w: 600, h: 400, rotation: 0, active: true }, mode: 'none', isDragging: false, startPoint: { x: 0, y: 0 },
		unitAzimuth: null, doorImageAngle: null, globalAlpha: 0.3, diskScale: 1, diskCenterMode: 'house', customCenter: null, periodMode: 'current',
		markers: [], selectedMarkerId: null, markerIdSeed: 1, currentFilter: 'all', markerType: 'bed', techMode: 'naqi', baguaOrient: null, diskSkin: 'draw', skinImages: {},
		snapEnabled: false, panMode: false, status: '', historyStack: [], redoStack: [], historyLocked: false, historyTimer: null, onChange: ()=>{},
	}, extra);
	e.drawAll = ()=>{}; e.refit = ()=>{}; e.emit = ()=>{};
	e.getMousePos = (ev)=>({ x: ev.x, y: ev.y });
	e.initHistory();
	return e;
}
const drag = (e, a, b)=>{ e._onMouseDown({ x: a[0], y: a[1], button: 0 }); e._onMouseMove({ x: b[0], y: b[1] }); e._onMouseUp({ x: b[0], y: b[1] }); };

describe('在图上画方向', ()=>{
	test('按住拖一条线:上为 0、顺时针', ()=>{
		const e = mk();
		e.startDrawDoor();
		drag(e, [300, 300], [300, 420]);
		expect(e.doorImageAngle).toBe(180);
		expect(e.mode).toBe('none');
		e.startBaguaNorth();
		drag(e, [300, 300], [420, 300]);
		expect(e.baguaOrient).toBe(90);
	});
	test('只点一下、没拖出方向:不记,工具还在手里', ()=>{
		const e = mk({ doorImageAngle: 33 });
		e.startDrawDoor();
		drag(e, [300, 300], [303, 302]);
		expect(e.doorImageAngle).toBe(33);
		expect(e.mode).toBe('drawDoorLine');
	});
	test('放下灶台接着画灶口朝向,记在那座灶上', ()=>{
		const e = mk({ markerType: 'stove' });
		e.startPlaceMarker();
		e._onMouseDown({ x: 200, y: 200, button: 0 });
		expect(e.mode).toBe('drawStoveFacing');
		drag(e, [200, 200], [120, 200]);
		expect(e.markers[0].facingAngle).toBe(270);
	});
});

describe('框房屋', ()=>{
	const old = { x: 100, y: 100, w: 600, h: 400, rotation: 0, active: true };
	test('重新框到一半按 Esc,或画得太小:旧框还在', ()=>{
		const e = mk();
		e.startDrawRect();
		e._onMouseDown({ x: 10, y: 10, button: 0 });
		e._onMouseMove({ x: 400, y: 300 });
		e.handleKey({ key: 'Escape' });
		expect(e.rect).toMatchObject(old);
		e.startDrawRect();
		drag(e, [10, 10], [18, 16]);
		expect(e.rect).toMatchObject(old);
		expect(e.mode).toBe('drawRect');
	});
	test('从右下往左上拖也是一个正常的框', ()=>{
		const e = mk();
		e.startDrawRect();
		drag(e, [700, 600], [200, 150]);
		expect(e.rect).toMatchObject({ x: 200, y: 150, w: 500, h: 450, active: true });
	});
	test('转过角度的框拉一角,对面那个角不动', ()=>{
		const e = mk({ rect: { ...old, rotation: 20 } });
		const corner = (r, u, v)=>{ const a = r.rotation * Math.PI / 180, cx = r.x + r.w / 2, cy = r.y + r.h / 2, x = u * r.w / 2, y = v * r.h / 2; return [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)]; };
		const tl = corner(e.rect, -1, -1), br = corner(e.rect, 1, 1);
		drag(e, br, [br[0] + 60, br[1] + 40]);
		const now = corner(e.rect, -1, -1), moved = corner(e.rect, 1, 1);
		expect(now[0]).toBeCloseTo(tl[0], 6); expect(now[1]).toBeCloseTo(tl[1], 6);
		expect(moved[0]).toBeCloseTo(br[0] + 60, 6);
	});
	test('抓着标记的边上拖,标记不跳到指针底下', ()=>{
		const e = mk({ markers: [{ id: 7, mode: 'naqi', type: 'bed', category: 'wind', x: 300, y: 300 }] });
		drag(e, [308, 304], [358, 304]);
		expect(e.markers[0]).toMatchObject({ x: 350, y: 300 });
	});
});

describe('选图与撤销', ()=>{
	test('不是图片直接说;期间又选了一张,前一张作废', async ()=>{
		const e = mk();
		expect(await e.loadImageFile(null)).toBe('type');
		expect(await e.loadImageFile({ name: 'a.txt', type: 'text/plain' })).toBe('type');
		const src = [];
		const Real = global.Image;
		global.Image = function(){ src.push(this); this.width = 400; this.height = 300; };
		try{
			e.resize = ()=>{};
			const a = e.useImage('data:image/png;base64,AA', { name: 'a', stale: ()=>true });
			const b = e.useImage('data:image/png;base64,BB', { name: 'b' });
			src[1].onload(); src[0].onload();
			expect(await a).toBe('stale');
			expect(await b).toBe('');
			expect(e.planName).toBe('b');
			const c = e.useImage('data:image/png;base64,CC', { name: 'c' });
			src[2].onerror();
			expect(await c).toBe('broken');
			expect(e.planName).toBe('b');
		}finally{ global.Image = Real; }
	});
	test('换一张大小不同的图:标记按新图的大小带过去;练手方格上放的不带', async ()=>{
		const run = async (blank)=>{
			const e = mk({ planBlank: blank, markers: [{ id: 1, mode: 'naqi', type: 'bed', x: 500, y: 400 }] });
			const Real = global.Image; let it = null;
			global.Image = function(){ it = this; this.width = 2000; this.height = 800; };
			try{ e.resize = ()=>{}; const p = e.useImage('data:x'); it.onload(); await p; }finally{ global.Image = Real; }
			return e.markers;
		};
		expect(await run(false)).toEqual([expect.objectContaining({ x: 1000, y: 400 })]);
		expect(await run(true)).toEqual([]);
	});
	test('撤销只退图上的东西,盘面样式不跟着退;滑块还没记下的那一步也退得回', ()=>{
		const e = mk();
		e.addMarkerAt({ x: 200, y: 200 });
		e.diskSkin = 'naqi-luopan';
		e.setRectRotation(15);
		e.undo();
		expect(e.rect.rotation).toBe(0);
		expect(e.markers).toHaveLength(1);
		e.undo();
		expect(e.markers).toHaveLength(0);
		expect(e.diskSkin).toBe('naqi-luopan');
		e.redo(); e.redo();
		expect(e.rect.rotation).toBe(15);
	});
	test('选中了标记:方向键挪、退格删;焦点在输入框里不抢', ()=>{
		const e = mk({ markers: [{ id: 1, mode: 'naqi', type: 'bed', x: 300, y: 300 }], selectedMarkerId: 1 });
		const key = (k, target)=>e.handleKey({ key: k, target, preventDefault: ()=>{} });
		key('ArrowRight');
		expect(e.markers[0].x).toBe(315);
		key('Backspace', { tagName: 'INPUT' });
		expect(e.markers).toHaveLength(1);
		key('Backspace');
		expect(e.markers).toHaveLength(0);
	});
});

describe('圆盘外圈与叠图的几何', ()=>{
	test('从盘心往外走到框边', ()=>{
		expect(rayToBox(0, 0, 0, 50, 30)).toMatchObject({ y: -30 });
		expect(rayToBox(0, 0, 90, 50, 30).x).toBeCloseTo(50);
		const p = rayToBox(20, 0, 270, 50, 30);
		expect(p.x).toBeCloseTo(-50); expect(p.t).toBeCloseTo(70);
	});
	test('环上的字:上半圈字头朝外,下半圈翻正,左右两边竖着往下写;哪一方都不倒着', ()=>{
		expect(ringTurn(0, true)).toEqual({ stack: false, rot: 0, step: 1 });
		expect(ringTurn(180, true)).toEqual({ stack: false, rot: 0, step: -1 });
		expect(ringTurn(90, true)).toEqual({ stack: true, rot: 0, step: 1 });
		expect(ringTurn(270, true)).toEqual({ stack: true, rot: 0, step: -1 });
		expect(ringTurn(315, true).rot % 360).toBe(315);
		for(let d = -720; d < 720; d += 7){ expect(Math.cos(ringTurn(d, true).rot * Math.PI / 180)).toBeGreaterThanOrEqual(-1e-9); }
	});
	test('盘是圆的:内圆包住房屋四角,外圈只在它外面', ()=>{
		const ctx = new Proxy({}, { get: ()=>()=>({ width: 0 }) });
		const e = new FengShuiEngine(Object.assign(document.createElement('canvas'), { getContext: ()=>ctx }));
		Object.assign(e, { rect: { x: 100, y: 80, w: 300, h: 400, rotation: 0, active: true }, diskScale: 1 });
		const ring = e.getRing(1, { x: 0, y: 0 });
		expect(ring.r).toBeCloseTo(250);
		expect(ring.out).toBeGreaterThan(ring.r);
		expect(ring).toMatchObject({ cx: 250, cy: 280 });
	});
	const rect = { x: 0, y: 0, w: 300, h: 300, rotation: 0 };
	test('图上一点在哪一方:正北在图的上边与下边各验一遍', ()=>{
		expect(gongAt(rect, 0, { x: 150, y: 10 })).toBe(1);
		expect(gongAt(rect, 0, { x: 290, y: 150 })).toBe(3);
		expect(gongAt(rect, 0, { x: 280, y: 280 })).toBe(4);
		expect(gongAt(rect, 180, { x: 150, y: 10 })).toBe(9);
		expect(gongAt(rect, 180, { x: 20, y: 20 })).toBe(4);
		expect(gongAt(rect, 0, { x: 150, y: 150 })).toBe(0);
	});
	test('画布上判的方位与叠图用的同一套', ()=>{
		const e = mk({ unitAzimuth: 10, doorImageAngle: 200, rect: { ...rect, active: true } });
		for(let a = 3; a < 360; a += 17){
			const pt = { x: 150 + 100 * Math.sin(a * Math.PI / 180), y: 150 - 100 * Math.cos(a * Math.PI / 180) };
			expect(gongAt(rect, e.getDiskRotation(), pt)).toBe(e.getSectorForPoint(pt).num);
		}
	});
	test('字牌都在外墙上、往外让,一方一块;方位与格子对得上', ()=>{
		[0, 45, 180, 200].forEach((north)=>['grid', 'fan'].forEach((split)=>{
			const tags = tagAnchors(rect, north, split);
			expect(new Set(tags.map((t)=>t.gong)).size).toBe(8);
			tags.forEach((t)=>{
				expect(Math.max(Math.abs(t.at[0] - 150), Math.abs(t.at[1] - 150))).toBeCloseTo(150, 6);
				expect((t.at[0] - 150) * t.dir[0] + (t.at[1] - 150) * t.dir[1]).toBeCloseTo(150, 6);
			});
		}));
		const cells = planGrid(rect, 180);
		tagAnchors(rect, 180, 'grid').forEach((t)=>{
			const c = cells.find((x)=>x.gong === t.gong).center;
			expect([GONG_DIR[t.gong], Math.sign(Math.round(c[0] - 150)), Math.sign(Math.round(c[1] - 150))]).toEqual([GONG_DIR[t.gong], Math.sign(Math.round(t.at[0] - 150)), Math.sign(Math.round(t.at[1] - 150))]);
		});
	});
	test('叠图:连外墙外的字牌在内都放得下', ()=>{
		[{ w: 800, h: 560 }, { w: 420, h: 700 }, { w: 1200, h: 400 }].forEach((box)=>{
			const plan = { w: 1500, h: 1100 };
			const r = { x: 150, y: 120, w: 1200, h: 860, rotation: 0 };
			const { k, pad } = overlayFit(box, plan, r, 90, 80);
			expect(plan.w * k + pad.l + pad.r).toBeLessThanOrEqual(box.w + 0.6);
			expect(plan.h * k + pad.t + pad.b).toBeLessThanOrEqual(box.h + 0.6);
			expect(r.x * k + pad.l).toBeGreaterThanOrEqual(89);
			expect(r.y * k + pad.t).toBeGreaterThanOrEqual(79);
		});
	});
});

test('字牌上的小字越长,左右两边留得越宽,但有个头', ()=>{
	expect(sideNeed({ 1: { sub: '吉' } }, false)).toBe(80);
	expect(sideNeed({ 1: { sub: '山星 7　向星 2' } }, false)).toBeGreaterThan(118);
	expect(sideNeed({ 1: { sub: '很长很长很长很长很长很长很长很长' } }, false)).toBe(148);
});

describe('结论与提示', ()=>{
	const view = houseView({ xiang: '午' });
	const vm = (x)=>({ techMode: 'naqi', imgLoaded: true, rectActive: true, unitAzimuth: null, doorImageAngle: null, baguaOrient: null, mode: 'none', naqi: { markers: [] }, bagua: { members: [], features: [] }, ...x });
	test('做到哪一步说哪一步,给的去处就是下一件工具', ()=>{
		expect(planHead(vm({ imgLoaded: false }), view)).toMatchObject({ title: '', lead: '' });   // 放图的入口就在下面,不重复写
		expect(planHead(vm({ rectActive: false }), view).todo.focus).toBe('rect');
		expect(planHead(vm({}), view).todo.focus).toBe('door');
		expect(planHead(vm({ doorImageAngle: 180 }), view)).toMatchObject({ title: '还差单元门的度数' });
		expect(planHead(vm({ doorImageAngle: 180, unitAzimuth: 0 }), view).todo.focus).toBe('marker');
		expect(planHead(vm({ techMode: 'bagua' }), view).todo.focus).toBe('north');
	});
	test('纳气:点名哪几处放错;归厨房看的水槽不算', ()=>{
		const s = (n)=>({ num: n, name: 'x' });
		const markers = [
			{ id: 1, label: '床', category: 'wind', actual: 'water', ok: false, sector: s(1) },
			{ id: 2, label: '水槽', category: 'water', actual: 'wind', ok: false, sector: s(6), kitchen: true },
			{ id: 3, label: '窗户', category: 'wind', actual: 'wind', ok: true, sector: s(9) },
		];
		const h = planHead(vm({ doorImageAngle: 1, unitAzimuth: 1, naqi: { score: 85, grade: '吉', markers } }), view);
		expect(h.phrases[0].t).toBe('85 分，吉');
		expect(h.tags.map((t)=>t.t)).toEqual(['床在水位']);
		expect(markers.map((m)=>verdictOf(m).t)).toEqual(['冲突', '归厨房看', '合适']);
		expect(FILTERS.find((f)=>f.key === 'wind-bad').test(markers[0])).toBe(true);
	});
	test('手里拿着哪件工具就提示哪件;放标记时报出名字', ()=>{
		expect(hintOf({ mode: 'none' })).toBe('');
		expect(hintOf({ mode: 'placeMarker', markerType: 'stove' })).toContain('灶台');
		['drawRect', 'drawDoorLine', 'drawBaguaNorth', 'drawStoveFacing'].forEach((mode)=>expect(hintOf({ mode })).toBeTruthy());
	});
	test('标记栏里的标记一个不少;照图填用到的类型都存在', ()=>{
		const ids = (k)=>PALETTES[k].reduce((a, g)=>a.concat(g.types.map((t)=>t.id)), []).sort();
		expect(ids('naqi')).toEqual(MARKER_TYPES.map((t)=>t.id).sort());
		expect(ids('bagua')).toEqual(BAGUA_MARKER_TYPES.map((t)=>t.id).sort());
		const all = [...MARKER_TYPES, ...BAGUA_MARKER_TYPES].map((t)=>t.id);
		Object.values(FROM_PLAN).forEach((list)=>list.forEach((id)=>expect(all).toContain(id)));
	});
});

describe('存档里图上的东西', ()=>{
	test('手改坏了的数字、认不得的标记不收;编号接着最大的往下走', ()=>{
		const s = cleanState({ rect: { x: 1, y: 2, w: 'a', h: 4 }, markers: [{ id: 5, type: 'bed', x: 1, y: 2 }, { id: 6, type: '没有这种', x: 1, y: 2 }, { id: 7, type: 'bed', x: null, y: 2 }], diskScale: 99, diskCenterMode: 'zz', unitAzimuth: '3', markerIdSeed: 2 });
		expect(s.rect.active).toBe(false);
		expect(s.markers.map((m)=>m.id)).toEqual([5]);
		expect(s).toMatchObject({ diskScale: 1.6, diskCenterMode: 'house', unitAzimuth: null, markerIdSeed: 6 });
		expect(cleanState(null).markers).toEqual([]);
	});
	test('图上的东西变没变;空画布为空', ()=>{
		expect(planSignature({ imgLoaded: false })).toBe('');
		const e = mk({ img: { width: 10, height: 10, src: 'data:abc' } });
		const a = planSignature(e);
		e.globalAlpha = 0.9; e.selectedMarkerId = 3;
		expect(planSignature(e)).toBe(a);
		e.addMarkerAt({ x: 1, y: 1 });
		expect(planSignature(e)).not.toBe(a);
	});
	test('本机那份坏了或不是图:当没有', ()=>{
		window.localStorage.setItem('horosa.fengshui.plan.v1', '{坏的');
		expect(readPlanDraft()).toBe(null);
		window.localStorage.setItem('horosa.fengshui.plan.v1', JSON.stringify({ image: 'https://x/a.png' }));
		expect(readPlanDraft()).toBe(null);
		window.localStorage.removeItem('horosa.fengshui.plan.v1');
	});
});

describe('一打开就载入事盘', ()=>{
	test('🔴 载入的那套没有户型图:本机留着的上一套的图要清掉,下次打开不会摆在这套房子底下', ()=>{
		jest.useFakeTimers();
		window.localStorage.setItem(PLAN_LS_KEY, JSON.stringify({ v: 1, image: 'data:image/png;base64,AAAA', name: '甲宅' }));
		expect(readPlanDraft().name).toBe('甲宅');
		const desk = normalizeDesk({ house: { xiang: '酉', deg: 271 } });
		upsertLocalCase({ cid: 'fs-b', caseType: 'fengshui', event: '乙宅', payload: houseCasePayload({ school: 'xuankong', desk, engine: null, snapshot: '' }) });
		const page = new FengShuiMain({});
		page.setState = (st, cb)=>{ page.state = { ...page.state, ...(typeof st === 'function' ? st(page.state) : st) }; if(cb){ cb(); } };
		page.engine = mk({ resize(){} });
		expect(page.restoreFromCase({ currentCase: { cid: { value: 'fs-b' } }, appliedCaseCid: 'fs-b', caseApplySeq: 7 })).toBe(true);
		jest.advanceTimersByTime(5000);
		expect(readPlanDraft()).toBeNull();
		jest.useRealTimers();
		window.localStorage.clear();
	});
});

describe('报告', ()=>{
	const ctx = { measureText: (t)=>({ width: `${t}`.length * 10 }) };
	test('换行:行首不出现收尾标点,数字与英文词不拆开', ()=>{
		const lines = wrapText(ctx, '坐子向午，运星九到坐方。向首 180.5° 正好', 70);
		lines.forEach((l)=>expect(l).not.toMatch(/^[，。；：、）」]/));
		expect(lines.join('')).toContain('180.5°');
		expect(lines.some((l)=>l.indexOf('180.5°') >= 0)).toBe(true);
	});
	test('断页:只在行与行之间断,头尾接得上,一行不丢', ()=>{
		const drawn = [];
		const real = document.createElement.bind(document);
		const spy = jest.spyOn(document, 'createElement').mockImplementation((n)=>(n === 'canvas' ? { getContext: ()=>({ fillRect: ()=>{}, drawImage: (...a)=>drawn.push([a[2], a[4]]) }) } : real(n)));
		try{
			const cuts = []; for(let y = 0; y < 5000; y += 30){ cuts.push(y); }
			const pages = splitPages({ width: 1080, height: 5000, reportCuts: cuts });
			expect(pages.length).toBeGreaterThan(3);
			let at = 0;
			drawn.forEach(([from, h])=>{ expect(from).toBe(at); expect(from === 0 || from % 30 === 0).toBe(true); at = from + h; });
			expect(at).toBe(5000);
		}finally{ spy.mockRestore(); }
		expect(splitPages({ width: 100, height: 100 })).toHaveLength(1);
	});
	test('从解读树取正文:卡片成节,键值、说明、引文各归各的,按钮不算', ()=>{
		const tree = <>
			{card('格局', <>{row('坐向', '坐子向午')}{row('　兼', '不兼', 'bad')}{note('**要点**在这')}<button type="button">采纳此条</button></>)}
			{quote('原文一句', '《玄机赋》')}
		</>;
		const s = readingSections(tree);
		expect(s[0]).toEqual({ title: '格局', lines: [{ k: '坐向', text: '坐子向午', tone: '' }, { k: '兼', text: '不兼', tone: 'bad' }, { text: '要点在这', tone: 'muted' }] });
		expect(s[1].lines[0].text).toBe('「原文一句」（《玄机赋》）');
		expect(textOf(<div><p>甲</p><p>乙</p></div>)).toBe('甲　乙');
	});
	test('结论里教人操作的话不进报告', ()=>{
		expect(reportHead({ title: '还没合局', lead: '先天位在兑。', more: { t: '还没填哪几方见水。点盘上一格就能填。' } })).toEqual({ title: '还没合局', lead: '先天位在兑。' });
	});
});

describe('通行的例子', ()=>{
	const at = (school, house, params)=>{ const d = normalizeDesk({ house, params }); const v = houseView(d.house); return computeLiqi(school, houseInto(d.params, v), {}); };
	test('八宅:坐北朝南是坎宅东四宅;1980 年男坤命西四、1984 年女艮命西四,都与宅不合', ()=>{
		const a = at('bazhai', { xiang: '午', zhuYear: 1980, zhuMale: true });
		expect(a.zhaiGroup).toBe('东四宅');
		const star = (r, gua)=>r.palaces.find((p)=>p.gua === gua).name;
		expect(['巽', '离', '震', '坎', '坤', '兑', '乾', '艮'].map((g)=>star(a, g))).toEqual(['生气', '延年', '天医', '伏位', '绝命', '祸害', '六煞', '五鬼']);
		expect(a.mingGua).toBe(2);
		expect(a.match.same).toBe(false);
		const b = at('bazhai', { xiang: '午', zhuYear: 1984, zhuMale: false });
		expect(b.mingGua).toBe(8);
		expect(b.mingGroup).toBe('西四命');
	});
	const pan = (r, k)=>[1, 2, 3, 4, 5, 6, 7, 8, 9].map((g)=>r.palaces.find((p)=>p.gong === g)[k]);
	test('玄空八运子山午向:运八入中,山星四顺飞、向星三逆飞,双星到向', ()=>{
		const r = at('xuankong', { xiang: '午', yun: 8 });
		expect(pan(r, 'yun')).toEqual([4, 5, 6, 7, 8, 9, 1, 2, 3]);
		expect(pan(r, 'shan')).toEqual([9, 1, 2, 3, 4, 5, 6, 7, 8]);
		expect(pan(r, 'xiang')).toEqual([7, 6, 5, 4, 3, 2, 1, 9, 8]);
		expect(r.ge).toBe('双星到向');
	});
	test('玄空九运子山午向:运九入中,山星五逆飞、向星四顺飞,双星到坐', ()=>{
		const r = at('xuankong', { xiang: '午', yun: 9 });
		expect(pan(r, 'yun')).toEqual([5, 6, 7, 8, 9, 1, 2, 3, 4]);
		expect(pan(r, 'shan')).toEqual([9, 8, 7, 6, 5, 4, 3, 2, 1]);
		expect(pan(r, 'xiang')).toEqual([9, 1, 2, 3, 4, 5, 6, 7, 8]);
		expect(r.ge).toBe('双星到坐');
	});
	test('三合:水出辰是申子辰水局,长生在申、帝旺在子、墓在辰', ()=>{
		const r = at('sanhe', { xiang: '午' }, { shuiKou: '辰' });
		expect(r.ju).toBe('水局');
		const stage = (s)=>r.ring.find((c)=>`${c.shuangshan}`.indexOf(s) >= 0).stage;
		expect([stage('申'), stage('子'), stage('辰')]).toEqual(['长生', '帝旺', '墓']);
	});
});
