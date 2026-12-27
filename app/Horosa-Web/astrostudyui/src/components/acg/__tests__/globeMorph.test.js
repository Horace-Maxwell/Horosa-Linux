// 地球 ⇄ 平面的过渡:真的摊得平、字先淡掉、落地后才交给平面图、中途折返、减弱动态时直接切换。
import { GlobeEngine } from '../globe/GlobeEngine';

jest.mock('../globe/GlobeRenderer', ()=>({ GlobeRenderer: function(){ ['resize', 'draw', 'setHover', 'setLines', 'setZones', 'setHeat', 'dispose', 'setup', 'setShore'].forEach((k)=>{ this[k] = jest.fn(); }); this.steps = ()=>[]; this.shoreSteps = ()=>[()=>{}]; } }));
jest.mock('../globe/labels', ()=>({ GlobeLabels: function(){ this.draw = jest.fn(); this.reset = jest.fn(); } }));
jest.mock('../globe/lineSet', ()=>({ LineSet: function(){ this.points = []; this.lines = []; } }));

const tone = { ocean: [0, 0, 0], deep: [0, 0, 0], land: [0, 0, 0], coast: [0, 0, 0], frontier: [0, 0, 0], grid: [0, 0, 0] };
const flatAt = { mercator: false, scale: 230, x: 610, y: 405 };
let e, on, reduce;
function make(){
	const canvas = document.createElement('canvas'), layer = document.createElement('canvas'), stage = document.createElement('div');
	layer.getContext = ()=>({ setTransform(){}, clearRect(){} });
	Object.defineProperty(layer, 'clientWidth', { value: 1200 }); Object.defineProperty(layer, 'clientHeight', { value: 800 });
	on = { onFlat: jest.fn(), onSettle: jest.fn() };
	e = new GlobeEngine({ stage, canvas, labels: layer, on, from: { lon: 100, lat: 20, zoom: 1.5 }, gentle: true });
	e.ready = true; e.invalidate = ()=>{};
	e.look = ()=>({ tone });
	e.scene = { items: [], bodies: new Map(), zeniths: [], tone: { label: {} }, night: 0 };
	e.view.resize(1200, 800);
}
const run = (max = 300)=>{ const seen = []; for(let k = 0; k < max; k += 1){ const busy = e.morph(1 / 60); seen.push([e.phase, e.opacity, e.view.flat ? e.view.flat.t : 1, e.layer.style.opacity]); if(!busy){ break; } } return seen; };

beforeEach(()=>{ reduce = false; window.matchMedia = ()=>({ matches: reduce }); make(); });

it('收成平面:一路真的在摊开,字先淡掉;摊平了才叫平面图露出来,再淡出', ()=>{
	e.turnInto(false, flatAt);
	const seen = run(), bent = seen.filter((s)=>s[2] > 0.02 && s[2] < 0.98);
	expect(bent.length).toBeGreaterThan(25);                                       // 不是站着不动再淡掉
	expect(seen[0][3]).toBe('0');
	expect(seen.length / 60).toBeLessThan(1.15);
	seen.forEach((s)=>{ if(s[0] > 0){ expect(s[1]).toBe(1); } });                 // 没摊平之前一直是实的,底下的平面图不会提前透出来
	expect(on.onFlat).toHaveBeenCalledTimes(1);
	expect(on.onSettle.mock.calls).toEqual([[false]]);
	expect(e.opacity).toBe(0);
});

it('卷成球:回到摊开之前看的地方与倍数', ()=>{
	e.turnInto(false, flatAt); run();
	e.turnInto(true, flatAt);
	const seen = run();
	expect(seen.length / 60).toBeLessThan(0.95);
	expect(on.onSettle.mock.calls.pop()).toEqual([true]);
	expect([Math.round(e.view.lon), Math.round(e.view.lat), e.view.zoom, e.view.flat]).toEqual([100, 20, 1.5, null]);
	expect(e.layer.style.opacity).toBe('');
	expect(e.ground).toBeNull();
});

it('摊到一半又点回地球:从当前位置往回,不跳;平面图不用露面', ()=>{
	e.turnInto(false, flatAt);
	const path = []; for(let k = 0; k < 22; k += 1){ e.morph(1 / 60); path.push(e.phase); }
	expect(e.phase).toBeGreaterThan(0.2); expect(e.phase).toBeLessThan(0.8);
	e.turnInto(true, flatAt);
	run().forEach((s)=>path.push(s[0]));
	path.reduce((a, b)=>{ expect(Math.abs(a - b)).toBeLessThan(0.035); return b; });
	expect(on.onFlat).not.toHaveBeenCalled();
	expect(on.onSettle.mock.calls).toEqual([[true]]);
});

it('慢了一拍(卡了 200 毫秒):只当过了一帧半,不会一下跳过去', ()=>{
	e.turnInto(false, flatAt); for(let k = 0; k < 15; k += 1){ e.morph(1 / 60); }
	const was = e.phase; e.morph(0.2);
	expect(was - e.phase).toBeLessThan(0.045);
});

it('系统设了减弱动态:一拍切完', ()=>{
	reduce = true;
	e.turnInto(false, flatAt); expect(run()).toHaveLength(1);
	expect([e.phase, e.opacity]).toEqual([0, 0]); expect(on.onFlat).toHaveBeenCalledTimes(1); expect(on.onSettle.mock.calls).toEqual([[false]]);
});

it('不看它时缩小画布,再看时按原尺寸重开', ()=>{
	e.resize(); expect(e.canvas.width).toBeDefined();
	e.shrink(); expect([e.canvas.width, e.layer.width, e.awake]).toEqual([1, 1, false]);
	e.setAwake(true); expect(e.layer.width).toBe(1200);
});
