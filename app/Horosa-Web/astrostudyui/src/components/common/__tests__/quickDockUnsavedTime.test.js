// 底栏「这张盘还没存」:时间跟着眼前这张盘走;存过的盘写档案上的时间(拨时间不改它)。
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';

global.React = React;
let mockState = {};
const mockSubs = new Set();
jest.mock('umi', ()=>({ ...jest.requireActual('umi'), getDvaApp: ()=>({ _store: { getState: ()=>mockState, subscribe: (f)=>{ mockSubs.add(f); return ()=>mockSubs.delete(f); } } }) }));
const QuickDockBar = require('../QuickDockBar').default;
const DateTime = require('../../comp/DateTime').default;

const at = (text)=>new DateTime().parse(text, 'YYYY-MM-DD HH:mm:ss');
const flds = (text)=>({ date: { value: at(text) }, time: { value: at(text) } });
const set = (s)=>act(()=>{ mockState = s; mockSubs.forEach((f)=>f()); });
const meta = (host)=>host.querySelector('.horosa-quick-current-meta').textContent;

test('没存的盘跟着眼前这张(开机先画的那张也算);存过的写档案时间', ()=>{
	const opened = { birth: { value: at('2026-12-24 09:01:00') } };
	mockState = { user: { currentChart: opened }, astro: { fields: flds('2026-12-24 09:01:00'), bootEarly: null } };
	const host = document.createElement('div'); document.body.appendChild(host);
	act(()=>{ ReactDOM.render(<QuickDockBar page="astrochart" hasResult />, host); });
	expect(meta(host)).toBe('2026-12-24 09:01');
	set({ ...mockState, astro: { fields: flds('2026-12-24 09:01:00'), bootEarly: { fields: flds('2026-12-24 09:13:00') } } });
	expect(meta(host)).toBe('2026-12-24 09:13');
	set({ ...mockState, astro: { fields: flds('2027-01-02 23:05:00'), bootEarly: null } });
	expect(meta(host)).toBe('2027-01-02 23:05');
	set({ user: { currentChart: { cid: { value: 'c1' }, name: { value: '甲' }, birth: { value: at('1990-05-18 10:00:00') } } }, astro: mockState.astro });
	expect(meta(host)).toBe('1990-05-18 10:00');
	act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove();
});
