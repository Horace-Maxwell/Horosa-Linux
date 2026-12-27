// 新结果在路上时留住上一帧:不闪载入占位、不重挂;没有上一帧 / 失败 / 等太久 → 照实显示;报错画面不留
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import HoldFrame, { HOLD_MS, chartPerson } from '../HoldFrame';

global.React = React;
let host;
beforeEach(()=>{ jest.useFakeTimers(); localStorage.clear(); host = document.createElement('div'); });
afterEach(()=>{ ReactDOM.unmountComponentAtNode(host); jest.useRealTimers(); });
const draw = (ready, pending, text)=>{ act(()=>{ ReactDOM.render(<HoldFrame ready={ready} pending={pending}><b>{text}</b></HoldFrame>, host); }); return host.textContent; };

test('第一次没有上一帧:立即显示载入', ()=>{ expect(draw(false, true, '载入')).toBe('载入'); });
test('🔴 有过结果再换:路上留着上一帧,到了就地换,节点不重挂', ()=>{
	draw(true, false, '甲盘'); const node = host.firstChild;
	expect(draw(false, true, '载入')).toBe('甲盘'); expect(draw(true, false, '乙盘')).toBe('乙盘'); expect(host.firstChild).toBe(node);
});
test('🔴 等太久:留满时限后照实显示载入;结果到了照常,下一次又能留', ()=>{
	draw(true, false, '甲盘'); draw(false, true, '载入');
	act(()=>{ jest.advanceTimersByTime(HOLD_MS - 10); }); expect(host.textContent).toBe('甲盘');
	act(()=>{ jest.advanceTimersByTime(20); }); expect(host.textContent).toBe('载入');
	expect(draw(true, false, '乙盘')).toBe('乙盘'); expect(draw(false, true, '载入')).toBe('乙盘');
});
test('🔴 失败立即显示报错;重试时不拿报错画面当上一帧', ()=>{
	draw(true, false, '甲盘'); draw(false, true, '载入'); expect(draw(false, false, '报错')).toBe('报错'); expect(draw(false, true, '载入')).toBe('载入');
});
test('连着换:每次都有新结果时时限重新算', ()=>{
	draw(true, false, '甲'); for(let i = 0; i < 5; i += 1){ draw(false, true, '载入'); act(()=>{ jest.advanceTimersByTime(HOLD_MS - 100); }); expect(host.textContent).not.toBe('载入'); draw(true, false, `第${i}`); }
});
test('🔴 换了人:上一位的盘不留,立刻显示载入;同一个人换时间照留', ()=>{
	const put = (ready, pending, text, name)=>{ act(()=>{ ReactDOM.render(<HoldFrame ready={ready} pending={pending} who={chartPerson({ params: { name } })}><b>{text}</b></HoldFrame>, host); }); return host.textContent; };
	put(true, false, '甲的盘', '甲'); expect(put(false, true, '载入', '甲')).toBe('甲的盘'); expect(put(false, true, '载入', '乙')).toBe('载入');
	expect(put(true, false, '乙的盘', '乙')).toBe('乙的盘'); expect(put(false, true, '载入', '乙')).toBe('乙的盘');
	expect(chartPerson(null)).toBe(''); expect(chartPerson({ params: { name: null } })).toBe('');
});
test('关掉开关:回到先显示载入', ()=>{ localStorage.setItem('horosa.perf.holdFrame', '0'); draw(true, false, '甲盘'); expect(draw(false, true, '载入')).toBe('载入'); });
