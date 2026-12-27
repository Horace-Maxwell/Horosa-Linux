// 流速都收在一个弹层里,一按就换;一下子来很多新名字时分几帧画完,不顿;星表重取时只认最后一回。
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { SpeedMenu, StarCount } from '../../PlanetariumParts';
import { SPEEDS } from '../settings';
import { LabelStage } from '../labels';

const ctx = ()=>new Proxy({}, { get: (t, k)=>(k in t ? t[k] : (k === 'measureText' ? (s)=>({ width: `${s}`.length * 9 }) : ()=>{})), set: (t, k, v)=>{ t[k] = v; return true; } });
global.React = React;                                                             // 测试里的 JSX 按旧写法编译,要有全局 React
let host = null;
beforeEach(()=>{ host = document.createElement('div'); document.body.appendChild(host); });
afterEach(()=>{ ReactDOM.unmountComponentAtNode(host); host.remove(); jest.restoreAllMocks(); });

test('流速正反各十档都在弹层里,按哪个就是哪一档', ()=>{
	const got = [];
	act(()=>{ ReactDOM.render(<SpeedMenu level={-9} onSpeed={(n)=>got.push(n)} />, host); });
	const all = Array.from(host.querySelectorAll('button')), by = (t)=>all.find((b)=>b.textContent === t);
	expect(all).toHaveLength(20);
	['1×', '60×', '360×', '1000×', '3600×', '10000×', '日进', '周进', '月进', '年进', '日退', '周退', '月退', '年退', '−1×', '−10000×'].forEach((t)=>expect(by(t)).toBeTruthy());
	expect(by('月退').getAttribute('aria-pressed')).toBe('true');
	expect(all.filter((b)=>b.getAttribute('aria-pressed') === 'true')).toHaveLength(1);
	['1×', '日进', '月进', '年进', '−60×', '年退'].forEach((t)=>act(()=>{ by(t).click(); }));
	expect(got).toEqual([1, 7, 9, 10, -2, -10]);
	// 按钮说的就是那一档的快慢
	const rate = (n)=>SPEEDS[n - 1][0];
	expect(rate(7) / rate(1)).toBeCloseTo(86400, 3);
	expect(rate(9) / rate(7)).toBeCloseTo(30, 6);
	expect(rate(2) / rate(1)).toBeCloseTo(60, 6);
});

test('恒星数跟着引擎报的数走', ()=>{
	const engine = { on: {}, toldStars: 0, tellStars: jest.fn() };
	act(()=>{ ReactDOM.render(<dl><StarCount engine={engine} /></dl>, host); });
	expect(engine.tellStars).toHaveBeenCalled();
	expect(host.textContent).toBe('');
	act(()=>{ engine.on.onStars(4100); });
	expect(host.textContent).toContain('4,100');
});

const names = (n)=>Array.from({ length: n }, (x, i)=>({ key: `a${i}`, text: `星${i}`, x: 60 + i % 10 * 120, y: 20 + Math.floor(i / 10) * 24, size: 12, font: '400 12px x', look: 'x', color: 'rgba(1,1,1,1)', shade: 'rgba(0,0,0,1)', blur: 3, pr: 5 }));
const put = (stage, c, whole)=>stage.draw(c, names(60), { taken: [], width: 1400, height: 400, dpr: 2, now: 0, calm: false, still: true, whole });

test('一下子来六十个新名字:每帧只画一部分,几帧之内画全;导出附图时一张就要齐', ()=>{
	jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(ctx);
	let t = 0;
	jest.spyOn(performance, 'now').mockImplementation(()=>{ t += 0.4; return t; });
	const stage = new LabelStage(), c = ctx();
	expect(put(stage, c, false)).toBe(true);
	const first = stage.sheet.map.size;
	expect(first).toBeGreaterThan(3); expect(first).toBeLessThan(60);
	let frames = 1;
	while(stage.sheet.map.size < 60 && frames < 30){ put(stage, c, false); frames += 1; }
	expect(stage.sheet.map.size).toBe(60);
	const other = new LabelStage();
	put(other, c, true);
	expect(other.sheet.map.size).toBe(60);
});
