// 诸方与姓名共用的几件:中栏顶上的换法、七天条、右栏的一段一卡。
import React, { useEffect, useRef, useState } from 'react';
import { civilYmdOfJdn } from '../../utils/civilCalendar';
import useBoxWidth from '../../utils/useBoxWidth';
import { isUiEnglish, useUiLongLabels } from '../../utils/uiEnglish';
import './stageParts.less';

const pad = (n)=>`${n}`.padStart(2, '0');
export function dayText(jdn){ const p = civilYmdOfJdn(jdn); return `${`${p.year}`.padStart(4, '0')}-${pad(p.month)}-${pad(p.day)}`; }
export function monthDayText(jdn){ const p = civilYmdOfJdn(jdn); return `${pad(p.month)}-${pad(p.day)}`; }

// 中栏顶上一行名字,选中的就是这一页的标题。左右键换页,整组一个 Tab 停顿
export function StageTabs({ value, items, onChange, label, children }){
	const ref = useRef(null);
	const idx = Math.max(0, items.findIndex((t)=>t.key === value));
	const key = (e)=>{
		const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
		const to = e.key === 'Home' ? 0 : (e.key === 'End' ? items.length - 1 : (d ? (idx + d + items.length) % items.length : -1));
		if(to < 0){ return; }
		e.preventDefault();
		onChange(items[to].key);
		const b = ref.current && ref.current.querySelectorAll('[role=tab]')[to];
		if(b){ b.focus(); }
	};
	return (
		<div className="zfx-head">
			<div className="zfx-tabs" role="tablist" aria-label={label} ref={ref} onKeyDown={key}>
				{items.map((t, i)=>(
					<button key={t.key} type="button" role="tab" className="zfx-tab" aria-selected={i === idx} tabIndex={i === idx ? 0 : -1} onClick={()=>onChange(t.key)}>{t.label}</button>
				))}
			</div>
			{children}
		</div>
	);
}

const calm = ()=>typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const FAR = 400;
// 数字滑到新值:近的滑过去,太远(隔一年多)或系统要求少动时直接到。回 [眼下的值, 手动按住某个值]
export function useGlide(target){
	const [live, setLive] = useState(target);
	const ref = useRef({ v: target, stop: null });
	const put = (v)=>{ ref.current.v = v; setLive(v); };
	const halt = ()=>{ if(ref.current.stop){ ref.current.stop(); ref.current.stop = null; } };
	// 手上拖着时先停下正在滑的那一段,不然两边抢着写,盘会跳
	const hold = (v)=>{ halt(); put(v); };
	const run = ()=>{
		halt();
		const from = ref.current.v;
		const gap = target - from;
		if(!gap){ return; }
		if(Math.abs(gap) > FAR || calm() || typeof requestAnimationFrame !== 'function'){ put(target); return; }
		const ms = Math.min(620, 200 + Math.abs(gap) * 24);
		let t0 = 0;
		let raf = 0;
		const tick = (now)=>{
			if(!t0){ t0 = now; }
			const k = Math.min(1, (now - t0) / ms);
			put(k < 1 ? from + gap * (1 - Math.pow(1 - k, 3)) : target);
			if(k < 1){ raf = requestAnimationFrame(tick); }
		};
		raf = requestAnimationFrame(tick);
		// 页面在后台时动画帧会停:到点直接落位
		const done = setTimeout(()=>{ cancelAnimationFrame(raf); put(target); }, ms + 240);
		ref.current.stop = ()=>{ cancelAnimationFrame(raf); clearTimeout(done); };
	};
	// eslint-disable-next-line react-hooks/exhaustive-deps
	useEffect(()=>{ run(); return halt; }, [target]);
	return [live, hold, run];
}

const Chevron = ({ d })=><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d={d} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;

// 七天条(中栏窄时五天、三天):中间是眼下这一天,点哪天就到哪天;出生那天点一个小点
export function DayStrip({ jdn, birth, min, onGo, cell }){
	const [box, w] = useBoxWidth();
	const long = useUiLongLabels();
	const [seven, five] = !long ? [480, 330] : (isUiEnglish() ? [620, 430] : [720, 510]);   // 英 / 日文的日名长(4 Chikchan、3 トウモロコシ):同样的宽少列几天
	const side = !w || w >= seven ? 3 : (w >= five ? 2 : 1);   // 中栏窄就少列几天,日期与名字不折行
	const days = Array.from({ length: side * 2 + 1 }, (_, i)=>i - side);
	return (
		<div className="zfx-strip" ref={box} role="group" aria-label="前后几天">
			<button type="button" className="zfx-strip-step" aria-label="前一天" disabled={jdn <= min} onClick={()=>onGo(jdn - 1)}><Chevron d="m14.500 6-6 6 6 6" /></button>
			<div className="zfx-strip-days">
				{days.map((d)=>{
					const j = jdn + d;
					if(j < min){ return <span key={d} />; }
					return (
						<button type="button" key={d} className={j === birth ? 'zfx-day is-birth' : 'zfx-day'} aria-current={d === 0 ? 'date' : undefined} onClick={()=>onGo(j)}>
							<span className="zfx-day-date">{monthDayText(j)}</span>
							{cell(j)}
						</button>
					);
				})}
			</div>
			<button type="button" className="zfx-strip-step" aria-label="后一天" onClick={()=>onGo(jdn + 1)}><Chevron d="m9.500 6 6 6-6 6" /></button>
		</div>
	);
}

// 右栏:一段一张卡
export function ReadCard({ title, aside, children, className = '' }){
	return (
		<section className={`horosa-info-card zfx-card ${className}`.trim()}>
			{title ? <div className="horosa-info-card-title zfx-card-title"><span>{title}</span>{aside ? <em>{aside}</em> : null}</div> : null}
			{children}
		</section>
	);
}

// 一条:左边一个小记号(可缺),右边「名目 · 值」一行、白话一行
export function ReadRow({ mark, name, value, children, hot }){
	return (
		<div className={hot ? 'zfx-row is-hot' : 'zfx-row'}>
			{mark ? <span className="zfx-row-mark">{mark}</span> : null}
			<div className="zfx-row-main">
				<div className="zfx-row-head"><span>{name}</span><strong>{value}</strong></div>
				{children ? <div className="zfx-row-say">{children}</div> : null}
			</div>
		</div>
	);
}
