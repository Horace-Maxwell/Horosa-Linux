// 天文馆调时刻的小框:两位的格子写满就跳下一格,写进去的是两位整数,不是头一位。
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import DateTime from '../../comp/DateTime';
import { SkyTimePopover } from '../SkyTimePopover';

let host, now;
const Box = ()=>{ const [t, set] = React.useState(now); now = t; return <SkyTimePopover time={t} onChange={(x)=>{ now = x; set(x); }} onNow={()=>{}} />; };
const cell = (unit)=>host.querySelector(`input[data-cell="${unit}"]`);
const setValue = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
const typeInto = (unit, text)=>{ for(let i = 1; i <= text.length; i += 1){ act(()=>{ const el = cell(unit); setValue.call(el, text.slice(0, i)); el.dispatchEvent(new Event('input', { bubbles: true })); }); } };

beforeEach(()=>{
	if(!window.matchMedia){ window.matchMedia = (q)=>({ matches: false, media: q, addListener(){}, removeListener(){}, addEventListener(){}, removeEventListener(){} }); }
	now = new DateTime().parse('2026-03-05 04:06:07', 'YYYY-MM-DD HH:mm:ss');
	now.zone = '+08:00';
	host = document.createElement('div'); document.body.appendChild(host);
	act(()=>{ ReactDOM.render(<Box />, host); });
});
afterEach(()=>{ act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove(); });

test('🔴 月、日、时、分、秒逐格写两位:写成的就是那两位,焦点跟到下一格', ()=>{
	const order = [['month', '12'], ['date', '28'], ['hour', '23'], ['minute', '45'], ['second', '31']];
	order.forEach(([unit, text], i)=>{
		act(()=>{ cell(unit).focus(); });
		typeInto(unit, text);
		expect([unit, now[unit], cell(unit).value]).toEqual([unit, Number(text), text]);
		if(order[i + 1]){ expect(document.activeElement).toBe(cell(order[i + 1][0])); }
	});
	expect(now.format('YYYY-MM-DD HH:mm:ss')).toBe('2026-12-28 23:45:31');
});

test('只写一位就离开:照那一位写;年份等离开那一格再写', ()=>{
	act(()=>{ cell('month').focus(); });
	typeInto('month', '7');
	expect(now.month).toBe(3);
	act(()=>{ cell('year').focus(); });
	expect(now.month).toBe(7);
	typeInto('year', '1066');
	expect(now.year).toBe(2026);
	act(()=>{ cell('hour').focus(); });
	expect(now.year).toBe(1066);
});
