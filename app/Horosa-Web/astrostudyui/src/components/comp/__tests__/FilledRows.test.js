// 长表分批画:头一批立即出、随后补齐到一行不少;换一份行从头画;短表一次画完
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import FilledRows from '../FilledRows';

global.React = React;
let host;
beforeEach(()=>{ jest.useFakeTimers(); host = document.createElement('div'); });
afterEach(()=>{ ReactDOM.unmountComponentAtNode(host); jest.useRealTimers(); });
const rowsOf = (n, tag)=>Array.from({ length: n }, (_, i)=>`${tag}${i}`);
const draw = (rows)=>{ act(()=>{ ReactDOM.render(<FilledRows rows={rows}>{(list)=><ul>{list.map((r)=><li key={r}>{r}</li>)}</ul>}</FilledRows>, host); }); return host.querySelectorAll('li').length; };
const wait = ()=>{ for(let i = 0; i < 30; i += 1){ act(()=>{ jest.advanceTimersByTime(20); }); } return host.querySelectorAll('li').length; };

test('🔴 1894 行:头一批先出,随后一行不少且次序不变', ()=>{
	const rows = rowsOf(1894, 'a'); const first = draw(rows); expect(first).toBeGreaterThan(50); expect(first).toBeLessThan(500);
	expect(wait()).toBe(1894); expect([...host.querySelectorAll('li')].map((e)=>e.textContent)).toEqual(rows);
});
test('短表一次画完;没有行也不报错', ()=>{ expect(draw(rowsOf(30, 'b'))).toBe(30); expect(draw([])).toBe(0); });
test('换一份行:从头一批画起,再补齐', ()=>{ draw(rowsOf(900, 'a')); wait(); expect(draw(rowsOf(700, 'c'))).toBeLessThan(500); expect(wait()).toBe(700); expect(host.querySelector('li').textContent).toBe('c0'); });
