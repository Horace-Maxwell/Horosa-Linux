// 人物关系图滚轮缩放:一帧只画一次;字号没变(只平移、放大到 1 以上)时一个名字也不改;每一帧结束时视野与每个名字的字号 / 描边与逐个事件重写的相同
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';

const G = { nodes: Array.from({ length: 12 }, (_, i)=>({ id: `人${i}`, weight: 1 + i * 3 })), edges: [{ source: '人1', target: '人2', weight: 4 }, { source: '人3', target: '人9', weight: 2 }] };
jest.mock('../../../services/xuanshi', ()=>({ __esModule: true, fetchPersonsGraph: jest.fn() }));
import { fetchPersonsGraph } from '../../../services/xuanshi';
import * as zoomDomain from '../../../utils/zoomDomain';
import XuanShiPersons from '../XuanShiPersons';

global.React = React;
Object.defineProperty(SVGElement.prototype, 'viewBox', { configurable: true, get(){ return { baseVal: { x: 0, y: 0, width: 1400, height: 800 } }; } });
const KEY = 'horosa.perf.personsZoomFrame';
let host; let frames; let page;
const runFrame = ()=>{ const q = frames; frames = []; q.forEach((f)=>f()); };
beforeEach(()=>{
	window.localStorage.clear(); frames = []; fetchPersonsGraph.mockResolvedValue(G);
	jest.spyOn(window, 'requestAnimationFrame').mockImplementation((f)=>{ frames.push(f); return frames.length; });
	jest.spyOn(window, 'cancelAnimationFrame').mockImplementation((id)=>{ frames[id - 1] = ()=>{}; });
});
afterEach(()=>{ act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove(); jest.restoreAllMocks(); });
const mount = async ()=>{
	host = document.createElement('div'); document.body.appendChild(host);
	await act(async ()=>{ ReactDOM.render(<XuanShiPersons ref={(c)=>{ if(c){ page = c; } }} />, host); });
	await act(async ()=>{ runFrame(); });
	page._sim.stop(); frames = [];
};
const svg = ()=>page._svgRef.current;
const wheel = (dy)=>svg().dispatchEvent(new WheelEvent('wheel', { deltaY: dy, clientX: 300, clientY: 200, bubbles: true, cancelable: true, view: window }));
const drag = (xs)=>{ svg().dispatchEvent(new MouseEvent('mousedown', { button: 0, clientX: 100, clientY: 100, bubbles: true, view: window })); xs.forEach((x)=>window.dispatchEvent(new MouseEvent('mousemove', { clientX: x, clientY: 110, view: window }))); };
const drop = (x)=>window.dispatchEvent(new MouseEvent('mouseup', { clientX: x, clientY: 110, view: window }));
const look = ()=>[svg().querySelector('g').getAttribute('transform'), ...Array.from(svg().querySelectorAll('text')).map((t)=>`${t.getAttribute('font-size')}/${t.style.strokeWidth}`)];
const SCRIPT = [()=>{ wheel(120); wheel(160); wheel(90); }, ()=>{ wheel(200); wheel(30); }, ()=>drag([120, 150, 190]), ()=>drop(190), ()=>{ wheel(-900); wheel(-400); }, ()=>{ wheel(-100); wheel(-60); }, ()=>{ wheel(1200); }];
const run = async (sw, z)=>{
	window.localStorage.setItem(KEY, sw);
	if(z){ jest.spyOn(zoomDomain, 'getDeclaredZoom').mockReturnValue(z); }
	await mount();
	const writes = []; const real = SVGElement.prototype.setAttribute; let n = 0;
	const spy = jest.spyOn(SVGElement.prototype, 'setAttribute').mockImplementation(function set(k, v){ if(k === 'font-size'){ n += 1; } return real.call(this, k, v); });
	const out = SCRIPT.map((f)=>{ n = 0; f(); runFrame(); writes.push(n); return look(); });
	spy.mockRestore();
	act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove();
	return { out, writes };
};

[['界面 1 档', 0], ['界面放大档', 1.5]].forEach(([name, z])=>{
	test(`🔴 ${name}:每一帧结束时的视野、字号、描边与旧写法相同`, async ()=>{
		const a = await run('1', z), b = await run('0', z);
		expect(a.out).toEqual(b.out);
		expect(new Set(a.out.map((x)=>x[0])).size).toBeGreaterThan(4);
		expect(a.writes.every((n)=>n <= G.nodes.length)).toBe(true);
		if(!z){ expect(a.writes[2]).toBe(0); expect(a.writes[5]).toBe(0); }     // 只平移、放大到 1 以上再放大:一个名字也不改
		expect(b.writes[0]).toBe(G.nodes.length * 3);
	});
});

test('离开页面时攒着的那一下作废', async ()=>{
	await mount();
	wheel(100); act(()=>{ ReactDOM.unmountComponentAtNode(host); });
	expect(()=>runFrame()).not.toThrow();
});
