// 主限天球时间轴:拖动时摆位整份沿用、只重画亮灭变了的事件;画出来的与逐个重算逐字相同;事件表 / 缩放 / 岁数一变立即重摆
import fs from 'fs';
import path from 'path';
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import AstroPDSphere from '../AstroPDSphere';
import { natalSourceKey } from '../../../utils/derivedChartSource';
import * as sphereText from '../pdSphereText';
import { TL_TRACK_H } from '../pdTimelineModel';

global.React = React;   // 测试环境的 JSX 走 React.createElement

const ROWS = JSON.parse(fs.readFileSync(path.join(__dirname, '__fixtures__', 'pd3d.alcabitius.json'), 'utf8')).rows;
const VALUE = { params: { birth: '1990-06-15 12:00:00' } };
const inst = (patch)=>{
	const c = new AstroPDSphere({ value: VALUE, pdYears: 100 });
	c.state = { ...c.state, rows: ROWS, rowsSig: natalSourceKey(VALUE), plotW: 900, tlZoom: null, axisYears: null, ...patch };
	return c;
};
let host;
beforeEach(()=>{ localStorage.clear(); host = document.createElement('div'); });
const paint = (c, patch)=>{ c.state = { ...c.state, ...patch }; act(()=>{ ReactDOM.render(c.renderTimeline(), host); }); return host.innerHTML; };

test('有事件可画(否则下面几条全是空转)', ()=>{
	const c = inst(); paint(c); expect(c.shownRows()).toBe(ROWS); expect(host.querySelectorAll('circle').length).toBeGreaterThan(20);
});

test.each([['点档', null], ['章档', 60], ['章档更宽', 400]])('🔴 %s:沿用摆位画出来的与逐个重算逐字相同', (_, tlZoom)=>{
	const states = [{}, { hoverIdx: 3, dragAge: 21.5 }, { hoverIdx: 7, dragAge: 40 }, { hoverIdx: 7, selIdx: 7, dragAge: null }, { hoverIdx: -1, selIdx: 2 }];
	jest.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 0, 1));
	const run = ()=>{ const c = inst({ tlZoom }); ReactDOM.unmountComponentAtNode(host); return states.map((s)=>paint(c, s)); };
	const fast = run(); localStorage.setItem('horosa.perf.pdTimelineMemo', '0'); const slow = run();
	Date.now.mockRestore();
	expect(fast).toEqual(slow); expect(new Set(fast).size).toBe(states.length);
});

test('🔴 拖动一格只重画进出的两个事件;关掉开关则全部重画', ()=>{
	const spy = jest.spyOn(sphereText, 'rowSummary');
	const c = inst({ hoverIdx: 3 }); paint(c); const all = spy.mock.calls.length; expect(all).toBeGreaterThan(20);
	spy.mockClear(); paint(c, { hoverIdx: 9, dragAge: 30 }); expect(spy.mock.calls.length).toBeLessThanOrEqual(2);
	const model = c.timelineModel(); expect(c.timelineModel()).toBe(model);
	localStorage.setItem('horosa.perf.pdTimelineMemo', '0'); spy.mockClear(); paint(c, { hoverIdx: 12 }); expect(spy.mock.calls.length).toBe(all);
	spy.mockRestore();
});

test('🔴 换事件表 / 缩放 / 岁数上限:立即重摆,不留旧摆位', ()=>{
	const c = inst(); const a = c.timelineModel();
	c.state = { ...c.state, tlZoom: 60 }; const b = c.timelineModel(); expect(b).not.toBe(a); expect(b.contentW).toBeGreaterThan(a.contentW);
	c.state = { ...c.state, axisYears: 50 }; const d = c.timelineModel(); expect(d.placed.length).toBeLessThan(b.placed.length);
	c.state = { ...c.state, rows: ROWS.slice(0, 5) }; expect(c.timelineModel().placed.length).toBeLessThanOrEqual(5);
});

test('点事件 = 选中并播放那一行', ()=>{
	const c = inst(); c.selectAndPlay = jest.fn(); document.body.appendChild(host); paint(c);
	const ev = c.timelineModel().placed[4]; const nodes = [...host.querySelectorAll('circle')];
	act(()=>{ nodes[4].dispatchEvent(new MouseEvent('click', { bubbles: true })); });
	expect(c.selectAndPlay).toHaveBeenCalledWith(ev.idx); document.body.removeChild(host);
});

test.each([['点档', null], ['章档', 400]])('🔴 %s:「今」字整个在画布里,最下一条泳道的底框也在', (_, tlZoom)=>{
	const c = inst({ tlZoom }); ReactDOM.unmountComponentAtNode(host); paint(c);
	expect(c.timelineModel().lanes.chipMode).toBe(tlZoom !== null);
	const now = Array.from(host.querySelectorAll('text')).find((t)=>t.textContent === '今');
	expect(now).toBeTruthy();
	expect(Number(now.getAttribute('y')) - Number(now.getAttribute('font-size')) * 0.95).toBeGreaterThanOrEqual(0);   // 汉字字面最高到基线上 0.95 字
	const bottoms = Array.from(host.querySelectorAll('rect[rx="6"]')).map((r)=>Number(r.getAttribute('y')) + Number(r.getAttribute('height')));
	expect(bottoms).toHaveLength(2);
	expect(Math.max(...bottoms)).toBeLessThanOrEqual(TL_TRACK_H);
	expect(Number(host.querySelector('svg').getAttribute('height'))).toBe(TL_TRACK_H);
});
