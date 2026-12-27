// 拖 90° 盘的指针:页面本身一次也不重画,只有读数跟着变;每一站的整页内容与「每动一下整页重画」的旧写法逐字相同
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';

jest.mock('../../../utils/request', ()=>({ __esModule: true, default: jest.fn(()=>new Promise(()=>{})) }));
global.React = React;
const UranianDialMain = require('../UranianDialMain').default;
const UranianDialPanels = require('../UranianDialPanels').default;
const { createReadout, Readout } = require('../dialReadout');

const KEY = 'horosa.perf.dialReadoutStore';
const chart = { chart: {
	objects: [['Sun', 100.2], ['Moon', 10.4], ['Mercury', 112.7], ['Venus', 55.5], ['Mars', 193.1], ['Jupiter', 281.9], ['Saturn', 32.4], ['Uranus', 145.05], ['Neptune', 326.6], ['Pluto', 238.8]].map(([id, lon])=>({ id, lon, lonspeed: 1 })),
	angles: [{ id: 'Asc', lon: 75.3 }, { id: 'MC', lon: 340.9 }],
} };
let host;
if(!window.matchMedia){ window.matchMedia = (q)=>({ matches: false, media: q, addListener(){}, removeListener(){}, addEventListener(){}, removeEventListener(){} }); }
beforeEach(()=>{ localStorage.clear(); host = document.createElement('div'); document.body.appendChild(host); });
afterEach(()=>{ act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove(); localStorage.clear(); jest.restoreAllMocks(); });

const mount = ()=>{ let inst; act(()=>{ ReactDOM.render(<UranianDialMain ref={(r)=>{ inst = r; }} chart={chart} fields={null} fieldsAry={[]} nav={{ views: [], view: 'Dial', onView(){} }} />, host); }); return inst; };
// 随机编号(盘的 id、页签的 id)与「现在」的钟点换成定字再比(两遍可能跨秒)
const page = ()=>host.innerHTML.replace(/uradial_\w+/g, 'DIAL').replace(/rc-tabs-\w+/g, 'TABS').replace(/rc_select_\w+/g, 'SEL').replace(/\d{4}-\d\d-\d\d \d\d:\d\d:\d\d/g, 'NOW');
const STOPS = [0, 10.4, 33, 55.5, 100.2, 187.77, 281.9, 359.5, 0];
const go = (inst, lon)=>act(()=>{ inst._dial.setCursor(lon); inst._dial.emitReadout(); });

describe('90° 盘拖指针', ()=>{
	it('🔴 页面与右栏外框一次都不重画,读数照变', ()=>{
		const inst = mount();
		const a = jest.spyOn(UranianDialMain.prototype, 'render'), b = jest.spyOn(UranianDialPanels.prototype, 'render');
		const seen = new Set();
		for(let i = 0; i < 40; i += 1){ go(inst, i * 9.01); seen.add(host.querySelector('.xq-ger-axis').textContent); }
		expect([a.mock.calls.length, b.mock.calls.length]).toEqual([0, 0]);
		expect(seen.size).toBeGreaterThan(30);
		expect(inst.readout.value.cursorLon).toBeCloseTo((39 * 9.01) % 360, 9);
	});
	it('🔴 每一站的整页内容与旧写法逐字相同(含「复位」钮的可用与否)', ()=>{
		const run = ()=>{ const inst = mount(), out = STOPS.map((x)=>{ go(inst, x); return page(); }); act(()=>{ ReactDOM.unmountComponentAtNode(host); }); return out; };
		const now = run();
		localStorage.setItem(KEY, '0');
		const spy = jest.spyOn(UranianDialMain.prototype, 'render');
		expect(run()).toEqual(now);
		expect(spy.mock.calls.length).toBeGreaterThan(STOPS.length);
		expect(new Set(now).size).toBeGreaterThan(5);
	});
	it('换一种盘式:指针停在原处', ()=>{
		const inst = mount();
		go(inst, 187.77);
		act(()=>{ inst.changeDialStyle('modulus'); });
		expect(inst._dial.cursorLon).toBeCloseTo(187.77, 9);
	});
	it('拖太阳弧环:一帧只报一次,松手时报的是最后那个', ()=>{
		const inst = mount(), said = [], queue = [], raf = window.requestAnimationFrame, caf = window.cancelAnimationFrame;
		window.requestAnimationFrame = (f)=>{ queue.push(f); return queue.length; }; window.cancelAnimationFrame = ()=>{};
		const dial = Object.create(inst._dial, { props: { value: { onSaArc: (v)=>said.push(v) } } });
		[1, 2, 3].forEach((v)=>dial._sayArc(v));
		expect(said).toEqual([]);
		queue.splice(0).forEach((f)=>f());
		[4, 5].forEach((v)=>dial._sayArc(v));
		dial._flushArc();
		expect(said).toEqual([3, 5]);
		window.requestAnimationFrame = raf; window.cancelAnimationFrame = caf;
	});
	it('读数仓:只要的那一点没变就不重画', ()=>{
		const store = createReadout(), draw = jest.fn((x)=><i>{`${x}`}</i>);
		act(()=>{ ReactDOM.render(<Readout from={store} pick={(r)=>r.cursorLon > 5}>{draw}</Readout>, host); });
		act(()=>{ [1, 2, 3, 6, 7, 8].forEach((x)=>store.set([], x)); });
		expect(draw).toHaveBeenCalledTimes(2);
		expect(host.textContent).toBe('true');
	});
});

it('🔴 换流派:手转过的环回原位,「复位」不亮,盘与右栏说的是同一个位置', ()=>{
	const inst = mount();
	act(()=>{ inst._dial.turns = { [inst._dial.rings()[0].key]: 30 }; inst._dial._tellTurned(); });
	expect(inst.state.turns).not.toBeNull();
	const other = inst.state.school === 'hamburg' ? 'cosmobiology' : 'hamburg';
	act(()=>{ inst.changeSchool(other); });
	expect(inst.state.turns).toBeNull();
	expect(inst._dial ? inst._dial.isTurned() : false).toBe(false);
});
