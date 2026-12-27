// 日子馆:这一年逐日算过了 → 拨选项当场出榜,不垫「计算中」;没算过的年份照旧先出「计算中」。结果与旧路逐项相同。
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import RiziMain from '../RiziMain';
import DateTime from '../../comp/DateTime';
import { isYearScanReady } from '../yearAuspicious';

global.React = React;
const FLAG = 'horosa.perf.riziWarmDirect';
let host;
window.matchMedia = window.matchMedia || (()=>({ matches: false, addListener(){}, removeListener(){}, addEventListener(){}, removeEventListener(){} }));

function mount(){
	let inst;
	act(()=>{ ReactDOM.render(<RiziMain ref={(r)=>{ inst = r || inst; }} height="100%" />, host); });
	return inst;
}
const run = (ms)=>act(()=>{ jest.advanceTimersByTime(ms); });

beforeEach(()=>{ jest.useFakeTimers(); host = document.createElement('div'); document.body.appendChild(host); window.localStorage.removeItem(FLAG); });
afterEach(()=>{ act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove(); jest.useRealTimers(); window.localStorage.removeItem(FLAG); });

it('没算过的年份:先「计算中」,下一拍才算;算过之后换事项 / 换命主当场出榜,全程没有「计算中」', ()=>{
	const inst = mount();
	act(()=>{ inst.onChange({ year: 2031 }); });
	expect(inst.state.computing).toBe(true);
	run(20);
	expect(inst.state.computing).toBe(false);
	expect(isYearScanReady(2031)).toBe(true);
	const seen = [];
	const set = inst.setState.bind(inst); inst.setState = (p, cb)=>{ seen.push(typeof p === 'function' ? 'fn' : p.computing); return set(p, cb); };
	const before = inst.state.result;
	act(()=>{ inst.onChange({ event: 'open' }); });
	expect(inst.state.result).not.toBe(before);
	expect(inst.state.result.event).toBe('open');
	act(()=>{ inst.onPersonChange('self', { gender: 0 }); });
	expect(seen).not.toContain(true);
	expect(inst._recomputeTimer).toBe(null);
	act(()=>{ inst.onChange({ year: 2033 }); });
	expect(inst.state.computing).toBe(true);   // 又换到没算过的年份:照旧
	act(()=>{ inst.onChange({ year: 2031 }); });   // 还没算就切回算过的年份:当场出,旧的那次作废
	expect(inst.state.computing).toBe(false);
	expect(inst.state.result.list.every((d)=>d.ymd.indexOf('2031') === 0)).toBe(true);
	run(50);
	expect(inst.state.result.list.every((d)=>d.ymd.indexOf('2031') === 0)).toBe(true);
});

it('每一步的榜、选中与页面文字,开关两档逐字相同', ()=>{
	const play = (flag)=>{
		window.localStorage.setItem(FLAG, flag);
		const inst = mount(); run(50); const out = [];
		const birth = new DateTime().parse('1990-05-18 10:00:00', 'yyyy-MM-dd HH:mm:ss');
		act(()=>{ inst.onPersonChange('self', { date: birth }); }); run(50);   // 先定生辰:缺省生辰是开页那一刻,两档的秒数不同
		[()=>inst.onChange({ year: 2027 }), ()=>inst.onChange({ event: 'open' }), ()=>inst.onPersonChange('self', { gender: 0 }), ()=>inst.toggleShowAll(), ()=>inst.onChange({ event: 'marriage' }), ()=>inst.onChange({ year: 2026 }), ()=>inst.onChange({ year: 2027 }), ()=>inst.toggleShowAll()].forEach((f)=>{
			act(()=>{ f(); }); run(50);
			out.push([JSON.stringify(inst.state.result), inst.state.selectedYmd, inst.state.computing, host.textContent]);
		});
		act(()=>{ ReactDOM.unmountComponentAtNode(host); });
		return out;
	};
	const now = play('1');
	expect(now).toEqual(play('0'));
	expect(new Set(now.map((x)=>x[0])).size).toBeGreaterThan(4);
});
