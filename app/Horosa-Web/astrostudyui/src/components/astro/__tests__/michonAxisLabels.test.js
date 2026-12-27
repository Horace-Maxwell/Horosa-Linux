// 双环星盘:ASC / MC 两个标注落在宫位圈以内、轴线一侧,圈线与轴线都不从字上划过
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import MichonDualRing from '../MichonDualRing';

test('ASC / MC 在轴线旁边,不压圈线', ()=>{
	const size = 600;
	const host = document.createElement('div');
	host.innerHTML = renderToStaticMarkup(<MichonDualRing size={size} result={{ ayanamsa: 24, planets: [], superpositions: [],
		cusps: [124, 146, 171, 205, 240, 274, 304, 326, 351, 25, 60, 94] }} />);
	const at = (t)=>{ const n = Array.from(host.querySelectorAll('text')).find((x)=>x.textContent === t); return [Number(n.getAttribute('x')) - size / 2, Number(n.getAttribute('y')) - size / 2]; };
	const ring = (size / 2 - 14) * 0.69;
	const [ax, ay] = at('ASC');
	expect(Math.abs(ay)).toBeGreaterThan(8);          // 上升轴是水平线
	expect(ax - 18).toBeGreaterThan(-ring);           // 字的外缘在圈内
	const [mx, my] = at('MC');
	expect(Math.hypot(mx, my)).toBeLessThan(ring - 6);
	const t = Math.PI + (25 - 124) * Math.PI / 180;   // 中天轴的方向
	expect(Math.abs(mx * Math.sin(t) + my * Math.cos(t))).toBeGreaterThan(8);
});
