// 地球仪组件:引擎按需建、不看时停、离开时还;底部读数;不支持 3D 时报回去。
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import chart from '../../../utils/__tests__/fixtures/acgLondon1990.json';
import AcgGlobe from '../AcgGlobe';
import { GlobeEngine } from '../globe/GlobeEngine';

global.React = React;
const mockMade = [];
let mockSteps = null;                                                              // 准备工作(给了就要一步步做完才算备好)
jest.mock('../globe/GlobeEngine', ()=>({
	GlobeEngine: jest.fn(function(o){
		Object.assign(this, { ...o, phase: 1, opacity: 1, alive: true, scenes: [], text: { reset: jest.fn() }, view: { look: jest.fn() } });
		['resize', 'setAwake', 'turnInto', 'invalidate', 'paintNow', 'dispose', 'shrink', 'prime'].forEach((k)=>{ this[k] = jest.fn(); });
		this.where = ()=>({ lon: 12, lat: 34, zoom: 2 });
		this.setScene = (s)=>this.scenes.push(s);
		if(mockSteps){ this.ready = false; this.steps = ()=>mockSteps.map((f, i)=>()=>{ const more = f(); if(i === mockSteps.length - 1 && !more){ this.ready = true; } return more; }); }
		mockMade.push(this);
	}),
}));

let host, ref, off;
const draw = (props)=>act(()=>{ ReactDOM.render(<div><AcgGlobe ref={(c)=>{ if(c){ ref = c; } }} value={chart} lines={null} birth={{ lat: 51.5, lon: -0.13, name: '伦敦' }} night zoneWidth={600} {...props} /></div>, host); });
const last = ()=>mockMade[mockMade.length - 1];

beforeEach(()=>{
	jest.useFakeTimers(); mockMade.length = 0; mockSteps = null; GlobeEngine.mockClear();
	Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get(){ return 900; } });
	Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get(){ return 600; } });
	host = document.createElement('div'); document.body.appendChild(host); off = false;
});
afterEach(()=>{ if(!off){ act(()=>{ ReactDOM.unmountComponentAtNode(host); }); } host.remove(); delete HTMLElement.prototype.clientWidth; delete HTMLElement.prototype.clientHeight; jest.useRealTimers(); });

it('没打开过就不建;打开、收起、再打开用的是同一个', ()=>{
	draw({ open: false }); expect(mockMade).toHaveLength(0);
	draw({ open: true }); expect(mockMade).toHaveLength(1);
	draw({ open: false }); draw({ open: true });
	expect(mockMade).toHaveLength(1);
	expect(last().dispose).not.toHaveBeenCalled();
});

it('换回平面图满一分钟:画布缩到最小,不拆;再打开用的还是同一个', ()=>{
	draw({ open: true });
	draw({ open: false });
	act(()=>last().on.onSettle(false));
	act(()=>{ jest.advanceTimersByTime(59000); }); expect(last().shrink).not.toHaveBeenCalled();
	act(()=>{ jest.advanceTimersByTime(2000); }); expect(last().shrink).toHaveBeenCalledTimes(1);
	draw({ open: true });
	expect(mockMade).toHaveLength(1);
	expect(last().dispose).not.toHaveBeenCalled();
});

it('整页都看不见满一分钟:全部还掉;回来重建,朝着上次看的地方', ()=>{
	draw({ open: true });
	const size = (w)=>Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get(){ return w; } });
	size(0); act(()=>ref.onResize());
	act(()=>{ jest.advanceTimersByTime(61000); }); expect(last().dispose).toHaveBeenCalledTimes(1);
	size(900); act(()=>ref.onResize());
	expect(mockMade).toHaveLength(2);
	expect(last().from).toEqual({ lon: 12, lat: 34, zoom: 2 });
});

it('趁空闲先备好:一次只做一小步,不动平面图;备好后点开立刻就走', ()=>{
	const did = []; let left = 3;
	mockSteps = [()=>{ did.push('a'); }, ()=>{ did.push('b'); left -= 1; return left > 0; }, ()=>{ did.push('c'); }];
	draw({ open: false, warm: true });
	expect(mockMade).toHaveLength(1); expect(did).toEqual([]);
	act(()=>{ jest.advanceTimersByTime(3000); });
	expect(did).toEqual(['a', 'b', 'b', 'b', 'c']);
	expect(last().prime).toHaveBeenCalledTimes(1); expect(last().shrink).toHaveBeenCalledTimes(1);
	expect(last().turnInto).not.toHaveBeenCalled(); expect(last().scenes).toHaveLength(1);
	draw({ open: true, arrive: true });
	expect(last().turnInto).toHaveBeenCalledTimes(1);
	expect(last().turnInto.mock.calls[0].slice(0, 3)).toEqual([true, null, false]);
});

it('还没备好就点开:平面图照旧露着,备好了接着卷;其间量尺寸不把它变成直接切换', ()=>{
	mockSteps = [()=>{}, ()=>{}];
	draw({ open: false, warm: true });
	draw({ open: true, arrive: true });
	expect(last().turnInto).not.toHaveBeenCalled();
	expect(host.querySelector('.acg-globe').style.opacity).toBe('0');
	act(()=>ref.onResize());
	act(()=>{ jest.advanceTimersByTime(3000); });
	expect(last().turnInto).toHaveBeenCalledTimes(1);
	expect(last().turnInto.mock.calls[0][2]).toBe(false);                          // 第三个参数 = 不过渡
});

it('备到一半出错(着色器编不过):没打开时不作声,打开着就报给页面', ()=>{
	const gone = jest.fn();
	mockSteps = [()=>{ throw new Error('compile'); }];
	draw({ open: false, warm: true, onUnavailable: gone });
	act(()=>{ jest.advanceTimersByTime(3000); });
	expect(gone).not.toHaveBeenCalled(); expect(ref.engine).toBeNull();
	draw({ open: true, warm: true, onUnavailable: gone });
	act(()=>{ jest.advanceTimersByTime(3000); });
	expect(gone).toHaveBeenCalledTimes(1); expect(ref.engine).toBeNull();
});

it('离开页面:引擎还掉,之后到的回调都不再动它', ()=>{
	draw({ open: true });
	const e = last();
	act(()=>{ ReactDOM.unmountComponentAtNode(host); }); off = true;
	expect(e.dispose).toHaveBeenCalledTimes(1);
	expect(()=>{ e.on.onHover({ lat: 1, lon: 2 }); e.on.onSettle(false); jest.advanceTimersByTime(120000); }).not.toThrow();
	expect(e.dispose).toHaveBeenCalledTimes(1);
});

it('建不起来(没有 WebGL):报给页面,不留半成品', ()=>{
	GlobeEngine.mockImplementationOnce(()=>{ throw new Error('no webgl2'); });
	const gone = jest.fn();
	draw({ open: true, onUnavailable: gone });
	expect(gone).toHaveBeenCalledTimes(1);
	expect(ref.engine).toBeNull();
});

it('同一份设置重画页面不重送;设置变了才送', ()=>{
	const lines = new Set(['Sun:MC']);
	draw({ open: true, lines });
	const n = last().scenes.length;
	draw({ open: true, lines }); expect(last().scenes).toHaveLength(n);
	draw({ open: true, lines, showLS: true }); expect(last().scenes).toHaveLength(n + 1);
});

it('太阳那一半按那一刻的真太阳;中点合盘没有真实的一刻,不分昼夜', ()=>{
	draw({ open: true });
	const s = last().scenes.pop(), z = chart.planets.Sun.zenith, D = Math.PI / 180, u = [Math.cos(z.lat * D) * Math.cos(z.lon * D), Math.cos(z.lat * D) * Math.sin(z.lon * D), Math.sin(z.lat * D)];
	expect(Math.acos(u[0] * s.sun[0] + u[1] * s.sun[1] + u[2] * s.sun[2]) / D).toBeLessThan(0.02);
	draw({ open: true, value: { ...chart, meta: { ...chart.meta, relMode: 'composite' } } });
	expect(last().scenes.pop().sun).toBeNull();
	draw({ open: true, night: false });
	expect(last().scenes.pop().sun).toBeNull();
});

it('底部读数:空地给经纬度与最近的线,线上给线名,星下点说一句,选中后告诉怎么取消', ()=>{
	draw({ open: true });
	const text = ()=>host.querySelector('.acg-readout').textContent;
	expect(text()).toBe('');
	act(()=>last().on.onHover({ lat: 35, lon: 135, hit: null }));
	expect(text()).toMatch(/^35\.0°N 135\.0°E·最近的线.+(上升|下降|中天|天底)\d+ 公里$/);
	act(()=>last().on.onHover({ lat: 35, lon: 135, hit: { item: { text: '太阳 中天' } } }));
	expect(text()).toBe('太阳 中天·35.0°N 135.0°E');
	act(()=>last().on.onHover({ lat: 0, lon: 0, hit: { body: 'Sun', zenith: { lat: 23.44, lon: 1.2 } } }));
	expect(text()).toBe('太阳这一刻正在这里的头顶·23.4°N 1.2°E');
	act(()=>last().on.onHover(null));
	draw({ open: true, picked: 'Moon' });
	expect(text()).toBe('月亮已选中，再点一次或按 Esc 取消');
});

it('只是先把组件取好(没打开):空着的底收起来,不盖住平面图', ()=>{
	const cls = ()=>host.querySelector('.acg-globe').className;
	draw({ open: false, arrive: true });
	expect(cls()).toContain('is-gone');
	draw({ open: true, arrive: true });
	expect(cls()).toBe('acg-globe');
	draw({ open: false });
	expect(cls()).not.toContain('is-gone');                                        // 正在摊平
	act(()=>last().on.onSettle(false));
	expect(cls()).toContain('is-gone');
});

it('换外观:新颜色交到引擎手里才画;有人来取图先补画一遍(导出网页两套外观都靠这两步)', ()=>{
	const was = document.documentElement.getAttribute('data-horosa-appearance');
	document.documentElement.setAttribute('data-horosa-appearance', 'light');
	draw({ open: true });
	const e = last(), tones = [];
	e.paintNow.mockImplementation(()=>tones.push(e.scenes[e.scenes.length - 1].heat === null && e.scenes[e.scenes.length - 1].tone));
	document.documentElement.setAttribute('data-horosa-appearance', 'dark');
	const light = e.scenes[e.scenes.length - 1].tone;
	act(()=>ref.onAppearance({ now: true }));
	expect(tones).toHaveLength(1);
	expect(tones[0]).not.toEqual(light);
	const real = jest.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(()=>{ expect(tones).toHaveLength(2); return 'data:image/png;base64,ok'; });
	expect(host.querySelector('.acg-globe-gl').toDataURL('image/png')).toBe('data:image/png;base64,ok');
	expect(real).toHaveBeenCalledWith('image/png');
	real.mockRestore();
	if(was === null){ document.documentElement.removeAttribute('data-horosa-appearance'); } else{ document.documentElement.setAttribute('data-horosa-appearance', was); }
});
