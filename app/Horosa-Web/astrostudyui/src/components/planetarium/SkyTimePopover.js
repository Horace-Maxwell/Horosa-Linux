// 天文馆 · 调时刻的小框:年月日时分秒各一格,数字直接改,上下箭头、滚轮、方向键逐格走,按住连续走;天空当场跟着变。
import React, { memo, useEffect, useRef, useState } from 'react';
import XQIcon from '../xq-icons';
import { XQSegmented, XQSelect } from '../xq-ui';
import { zoneOffsetsWith, zoneOptionLabel } from '../../utils/zoneOptions';

const DATE = [['year', '年', 4], ['month', '月', 2], ['date', '日', 2]], TIME = [['hour', '时', 2], ['minute', '分', 2], ['second', '秒', 2]];
const RANGE = { year: [1, 99999], month: [1, 12], date: [1, 31], hour: [0, 23], minute: [0, 59], second: [0, 59] };
const two = (v, n)=>`${v}`.padStart(n, '0');

// 走一格:照常进位;年月变了,几号超出当月就落在月末
export function stepMoment(dt, unit, n){
	const t = dt.clone();
	if(unit === 'year' || unit === 'month'){
		const day = t.date;
		t.date = 1;
		if(unit === 'year'){ t.addYear(n); } else { t.addMonth(n); }
		t.date = Math.min(day, t.getMonthDays(t.year * t.ad, t.month));
		t.calcJdn();
	} else if(unit === 'date'){ t.addDate(n); } else if(unit === 'hour'){ t.addHour(n); } else if(unit === 'minute'){ t.addMinute(n); } else { t.addSecond(n); }
	return t;
}
// 直接写一个数:超出范围的夹住
export function writeMoment(dt, unit, value){
	const t = dt.clone(), [lo, hi] = RANGE[unit];
	let v = Math.max(lo, Math.min(hi, Math.round(value)));
	if(unit === 'year'){ t.year = v; t.date = Math.min(t.date, t.getMonthDays(t.year * t.ad, t.month)); }
	else if(unit === 'month'){ t.month = v; t.date = Math.min(t.date, t.getMonthDays(t.year * t.ad, t.month)); }
	else {
		if(unit === 'date'){ v = Math.min(v, t.getMonthDays(t.year * t.ad, t.month)); }
		t[unit] = v;
	}
	t.calcJdn();
	return t;
}

function Cell({ unit, label, digits, value, onStep, onWrite }){
	const [draft, showDraft] = useState(null);
	const typed = useRef(null);                                                  // 正打着的字:写满就跳格时失焦与这次改动在同一批里,读 state 还是旧的
	const setDraft = (v)=>{ typed.current = v; showDraft(v); };
	const input = useRef(null), hold = useRef(null), wheel = useRef(0), act = useRef(onStep);
	act.current = onStep;
	const stop = ()=>{ clearTimeout(hold.current); hold.current = null; };
	useEffect(()=>stop, []);
	// 滚轮要拦住页面滚动,只能用原生的非被动监听
	useEffect(()=>{
		const el = input.current;
		if(!el){ return undefined; }
		const roll = (e)=>{ e.preventDefault(); wheel.current += e.deltaY; if(Math.abs(wheel.current) >= 24){ act.current(unit, wheel.current > 0 ? -1 : 1); wheel.current = 0; } };
		el.addEventListener('wheel', roll, { passive: false });
		return ()=>el.removeEventListener('wheel', roll);
	}, [unit]);
	const press = (n)=>(e)=>{
		if(e.button){ return; }
		e.preventDefault();
		setDraft(null);
		act.current(unit, n);
		let gap = 360;
		const again = ()=>{ act.current(unit, n); gap = Math.max(45, gap * 0.78); hold.current = setTimeout(again, gap); };
		stop();
		hold.current = setTimeout(again, gap);
	};
	const settle = ()=>{ const text = typed.current; setDraft(null); if(text !== null && text !== '' && Number(text) !== value){ onWrite(unit, Number(text)); } };
	const next = ()=>{ const all = Array.from(input.current.closest('.sky-clockset').querySelectorAll('input[data-cell]')), i = all.indexOf(input.current); if(all[i + 1]){ all[i + 1].focus(); all[i + 1].select(); } };
	const type = (e)=>{
		const text = e.target.value.replace(/\D/g, '').slice(0, unit === 'year' ? 5 : 2);
		setDraft(text);
		// 两位的格子写满就落定并跳到下一格;年份可能有五位,等回车或离开再落
		if(unit !== 'year' && text.length === 2){ setDraft(null); onWrite(unit, Number(text)); next(); }
	};
	const key = (e)=>{
		if(e.key === 'ArrowUp' || e.key === 'ArrowDown'){ e.preventDefault(); setDraft(null); onStep(unit, e.key === 'ArrowUp' ? 1 : -1); }
		else if(e.key === 'Enter'){ e.preventDefault(); settle(); input.current.select(); }
	};
	return (
		<div className={`sky-clockset-cell is-${unit}`}>
			<button type="button" tabIndex={-1} aria-hidden="true" onPointerDown={press(1)} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}><XQIcon name="chevronUp" /></button>
			<input
				ref={input} data-cell={unit} type="text" inputMode="numeric" autoComplete="off" role="spinbutton" aria-label={label} aria-valuenow={value} aria-valuemin={RANGE[unit][0]} aria-valuemax={RANGE[unit][1]}
				value={draft === null ? two(value, digits) : draft} onChange={type} onFocus={(e)=>e.target.select()} onBlur={settle} onKeyDown={key}
			/>
			<button type="button" tabIndex={-1} aria-hidden="true" onPointerDown={press(-1)} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}><XQIcon name="chevronDown" /></button>
			<span aria-hidden="true" data-horosa-i18n="skyclock">{label}</span>
		</div>
	);
}

// 播放时时间每秒变十来次:钟面真变了才重画
export const SkyTimePopover = memo(function SkyTimePopover({ time, onChange, onNow }){
	const live = useRef(time);
	live.current = time;
	const send = (t)=>{ live.current = t; onChange(t); };                        // 按住连走时,下一格从刚走到的那一刻算起
	const stepBy = (unit, n)=>send(stepMoment(live.current, unit, n));
	const write = (unit, v)=>send(writeMoment(live.current, unit, v));
	const era = (e)=>{ const t = live.current.clone(); t.ad = e.target.value === 'bc' ? -1 : 1; t.date = Math.min(t.date, t.getMonthDays(t.year * t.ad, t.month)); t.calcJdn(); send(t); };
	const zone = (z)=>{ const t = live.current.clone(); t.zone = z; t.calcJdn(); send(t); };
	const row = (cells)=>cells.map(([unit, label, digits])=><Cell key={unit} unit={unit} label={label} digits={digits} value={time[unit]} onStep={stepBy} onWrite={write} />);
	return (
		<div className="sky-clockset">
			<div className="sky-clockset-row">{row(DATE)}</div>
			<div className="sky-clockset-row">{row(TIME)}</div>
			<div className="sky-clockset-foot">
				<XQSegmented aria-label="纪元" value={time.ad < 0 ? 'bc' : 'ad'} onChange={era} options={[{ value: 'ad', label: '公元' }, { value: 'bc', label: '公元前' }]} />
				<XQSelect aria-label="时区" value={time.zone} onChange={zone} dropdownMatchSelectWidth={false}>
					{zoneOffsetsWith(time.zone).map((z)=><XQSelect.Option key={z} value={z}>{zoneOptionLabel(z)}</XQSelect.Option>)}
				</XQSelect>
				<button type="button" className="sky-link" onClick={onNow}>此刻</button>
			</div>
		</div>
	);
}, (a, b)=>a.time.format('YYYYMMDDHHmmss') === b.time.format('YYYYMMDDHHmmss') && a.time.zone === b.time.zone && a.time.ad === b.time.ad);
