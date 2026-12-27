// 九宫盘与叠在户型图上的那张:报告与交互网页都靠导出记号找盘,没有记号报告里就只有字没有盘
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import NinePalaceBoard from '../desk/NinePalaceBoard';
import PlanOverlay from '../desk/PlanOverlay';
import fs from 'fs';
import path from 'path';
import { findChartExportRoot, captureChartVariants, FIGURE_TAKING_ATTR } from '../../../utils/chartHtmlExport';

const DATA = { center: { main: '中' }, cells: { 1: { main: '伏位', tone: 'good' }, 9: { main: '延年', tone: 'good' }, 2: { main: '绝命', tone: 'bad' } } };
const VIEW = { zuo: '子', xiang: '午', gZuo: 1, gXiang: 9 };
let host;
beforeEach(()=>{
	host = document.createElement('div');
	document.body.appendChild(host);
	jest.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(600);
	jest.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600);
});
afterEach(()=>{ ReactDOM.unmountComponentAtNode(host); host.remove(); jest.restoreAllMocks(); });

const rootOf = (el)=>{ act(()=>{ ReactDOM.render(el, host); }); return findChartExportRoot(host); };

test('九宫盘找得到,八宫的按钮留在图里', ()=>{
	const root = rootOf(<NinePalaceBoard data={DATA} view={VIEW} size={560} />);
	expect(root).toBeTruthy();
	expect(root.firstElementChild.className).toContain('fsd-board');
	expect(root.firstElementChild.style.width).toBe('560px');   // 尺寸写在里面一层:记号那一层的宽高导出时会去掉
	expect(root.hasAttribute('data-figure-keep')).toBe(true);
	expect(root.querySelectorAll('button.fsd-cell')).toHaveLength(8);
});

test('叠在户型图上的那张也找得到', ()=>{
	const plan = { src: 'data:image/png;base64,AAAA', w: 400, h: 300, markers: [] };
	const root = rootOf(<PlanOverlay data={DATA} plan={plan} north={0} opts={{ planSplit: 'grid', planAlpha: 30 }} box={{ w: 600, h: 600 }} picked={0} hover={0} onPick={()=>{}} onHover={()=>{}} />);
	expect(root).toBeTruthy();
	expect(root.firstElementChild.className).toContain('fsd-plan');
	expect(root.hasAttribute('data-figure-keep')).toBe(true);
	expect(root.querySelectorAll('button.fsd-plan-tag').length).toBeGreaterThan(0);
});

test('点着哪一格只是屏幕上的记号:取图那一刻根上有标记,样式据此收掉;取完就撤', ()=>{
	const root = rootOf(<NinePalaceBoard data={DATA} view={VIEW} size={560} picked={9} onPick={()=>{}} />);
	const seen = [];
	const real = window.getComputedStyle;
	jest.spyOn(window, 'getComputedStyle').mockImplementation((el, ...a)=>{ seen.push(root.hasAttribute(FIGURE_TAKING_ATTR)); return real.call(window, el, ...a); });
	captureChartVariants(root);
	expect(seen).toContain(true);
	expect(root.hasAttribute(FIGURE_TAKING_ATTR)).toBe(false);
	const less = fs.readFileSync(path.join(__dirname, '../../../layouts/app/15-fengshui.less'), 'utf8');
	const picked = less.split('\n').filter((l)=>/\.is-picked[^{]*\{/.test(l));
	expect(picked).toHaveLength(3);
	picked.forEach((l)=>expect(l.startsWith(`.fsd-figure:not([${FIGURE_TAKING_ATTR}]) `)).toBe(true));
});
