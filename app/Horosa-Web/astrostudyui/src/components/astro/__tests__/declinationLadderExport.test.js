// 赤纬图:星的符号、度数、图例和两列列名是叠在线图上的网页字,导出时要连它们一起取(只取线图就成了没有名字的线)
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import AstroDeclinationLadder from '../AstroDeclinationLadder';
import { findChartExportRoot } from '../../../utils/chartHtmlExport';

let host;
beforeEach(()=>{ host = document.createElement('div'); document.body.appendChild(host); });
afterEach(()=>{ act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove(); });

const draw = (height)=>act(()=>{
	ReactDOM.render(<AstroDeclinationLadder height={height}
		natalDeclinations={[{ id: 'Sun', decl: 19.5 }, { id: 'Moon', decl: -11.2 }]}
		progressedDeclinations={[{ id: 'Mars', decl: 24.1 }]}
		parallels={[]} />, host);
});

test('要导出的那一块里有度数、图例和列名,不只是线', ()=>{
	draw(600);
	const root = host.querySelector('[data-horosa-export-root]');
	expect(root).toBeTruthy();
	['+19.5°', '-11.2°', '+24.1°', '赤纬图', '本命', '推运', '反平行'].forEach((t)=>expect(root.textContent).toContain(t));
	expect(root.querySelector('svg')).toBeTruthy();
	expect(typeof findChartExportRoot).toBe('function');
});

test('图高时字跟着放大,矮时不缩', ()=>{
	const size = ()=>parseFloat(Array.from(host.querySelectorAll('span')).find((n)=>/^\+19\.5°$/.test(n.textContent)).style.fontSize);
	draw(600); expect(size()).toBe(11);
	draw(1260); expect(size()).toBeCloseTo(19.8, 1);
});
