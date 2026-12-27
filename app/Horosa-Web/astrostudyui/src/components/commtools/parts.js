// 小工具抽屉共用的零件:标题行右侧的动作、复制、用当前命盘、数字格、日期格、文字选项、四柱格。
import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import XQIcon from '../xq-icons';
import { XQPopover } from '../xq-ui';
import { copyTextSmart } from '../../utils/clipboardText';
import { toDisplayScript, matchesUserQuery } from '../../utils/scriptMode';
import { userNameClass } from '../../utils/uiEnglish';
import { SixtyJiaZi } from '../../constants/ZWConst';
import DateTime from '../comp/DateTime';
import { fitDay } from './calc/ymd';
import { parseAngle } from './calc/angle';
import { addMonths, dateTimeOfJdn, jdnOf, signedYear } from './calc/dates';
import { PILLAR_KEYS, PILLAR_NAMES, elementOf, isGanzhi, monthOptions, timeOptions, withPillar } from './calc/pillars';

// 标题行右侧的一格(抽屉给);别的宿主没有这一格时,动作排在内容最上面
export const ToolSlot = React.createContext(null);
export function ToolActions({ children }){
	const slot = useContext(ToolSlot);
	if(slot){ return createPortal(children, slot); }
	return <div className="ctl-actions is-inline">{children}</div>;
}

// 抽屉开着时,换到别的工具再回来,填过的还在(抽屉关掉就清);别的宿主没有这份,等同 useState
export const KeptStore = React.createContext(null);
export function useKept(key, init, force){
	const store = useContext(KeptStore);
	const [v, setV] = useState(()=>(force !== undefined ? force : (store && key in store ? store[key] : (typeof init === 'function' ? init() : init))));
	const set = useCallback((next)=>setV((cur)=>{
		const n = typeof next === 'function' ? next(cur) : next;
		if(store){ store[key] = n; }
		return n;
	}), [store, key]);
	return [v, set];
}

export function CopyButton({ text, label = '复制结果', disabled }){
	const [state, setState] = useState('');
	const seq = useRef(0);
	useEffect(()=>()=>{ seq.current += 1; }, []);
	const go = ()=>{
		const mySeq = seq.current + 1;
		seq.current = mySeq;
		const s = typeof text === 'function' ? text() : text;
		copyTextSmart(toDisplayScript(s)).then((ok)=>{
			if(mySeq !== seq.current){ return; }
			setState(ok ? 'done' : 'fail');
			setTimeout(()=>{ if(mySeq === seq.current){ setState(''); } }, 1600);
		});
	};
	return (
		<button type="button" className="ctl-act" onClick={go} disabled={disabled} aria-live="polite">
			<XQIcon name="copy" />
			<span>{state === 'done' ? '已复制' : (state === 'fail' ? '没能复制' : label)}</span>
		</button>
	);
}

// 「用当前命盘」:有名字就带上名字
export function UseChartButton({ fields, onUse, disabled }){
	const name = `${(fields && fields.name && fields.name.value) || ''}`.trim();
	return (
		<button type="button" className="ctl-act" onClick={onUse} disabled={disabled || !fields || !fields.date || !fields.date.value}>
			<XQIcon name="user" />
			<span>用当前命盘</span>
			{name ? <span className={`ctl-act-name ${userNameClass(name) || ''}`}>{name}</span> : null}
		</button>
	);
}

// 一排文字选项(单选):选中的加底线。方向键换项,整组一个 Tab 停顿
export function Choices({ value, options, onChange, label, className = '', scope }){
	const ref = useRef(null);
	const idx = options.findIndex((o)=>o.value === value);
	const move = (e)=>{
		const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
		if(!d){ return; }
		e.preventDefault();
		const i = (Math.max(idx, 0) + d + options.length) % options.length;
		onChange(options[i].value);
		const b = ref.current && ref.current.querySelectorAll('button')[i];
		if(b){ b.focus(); }
	};
	return (
		<div className={`ctl-choices ${className}`.trim()} role="radiogroup" aria-label={label} ref={ref} onKeyDown={move} data-horosa-i18n={scope}>
			{options.map((o, i)=>(
				<button key={`${o.value}`} type="button" role="radio" aria-checked={o.value === value} tabIndex={i === Math.max(idx, 0) ? 0 : -1} onClick={()=>onChange(o.value)}>{o.label}</button>
			))}
		</div>
	);
}

// 一个题目带一组输入(题目在上、内容在下)
export function Field({ label, children, className = '' }){
	return <div className={`ctl-field ${className}`.trim()}><div className="ctl-field-label">{label}</div><div className="ctl-field-body">{children}</div></div>;
}

// 角度的「度 / 分」标这个分区,英文界面写成 ° ′(时间的「分」不能跟着变)
export const ARC_UNIT = 'geounit commtools';
// 数字格:一条底线上的数字,可直接改;上下键与右侧小箭头走一步;失焦 / 回车才算数
export function NumBox({ value, onCommit, onStep, step = 1, min, max, decimals = 0, angle, label, unit, unitScope, size = 4, className = '' }){
	const [draft, setDraft] = useState(null);
	const shown = draft === null ? `${value === null || value === undefined ? '' : value}` : draft;
	const put = (n)=>{ let v = n; if(min !== undefined && v < min){ v = min; } if(max !== undefined && v > max){ v = max; } onCommit(Number(v.toFixed(decimals))); };
	const flush = ()=>{
		if(draft === null){ return; }
		const t = draft.replace(/[０-９．－]/g, (c)=>'０１２３４５６７８９．－'.indexOf(c) < 10 ? `${'０１２３４５６７８９'.indexOf(c)}` : (c === '．' ? '.' : '-')).replace(/−/g, '-').trim();
		setDraft(null);
		const n = angle ? parseAngle(t) : Number(t);
		if(t !== '' && n !== null && Number.isFinite(n) && n !== Number(value)){ put(decimals ? n : Math.trunc(n)); }
	};
	const go = (d)=>{ setDraft(null); if(onStep){ onStep(d); }else{ put((Number(value) || 0) + d * step); } };
	const key = (e)=>{
		if(e.key === 'Enter'){ e.preventDefault(); flush(); }
		else if(e.key === 'ArrowUp'){ e.preventDefault(); go(1); }
		else if(e.key === 'ArrowDown'){ e.preventDefault(); go(-1); }
	};
	return (
		<span className={`ctl-num ${className}`.trim()}>
			<span className="ctl-num-box">
				<input type="text" inputMode={decimals ? 'decimal' : 'numeric'} title={angle ? '可以写成 12.5 或 12°30′' : undefined} aria-label={label} value={shown} style={{ width: `${Math.max(size, shown.length)}ch` }}
					onChange={(e)=>setDraft(e.target.value)} onBlur={flush} onKeyDown={key} onFocus={(e)=>e.target.select()} />
				<span className="ctl-num-step" aria-hidden="true">
					<button type="button" tabIndex={-1} aria-label="加一" onClick={()=>go(1)}><XQIcon name="chevronUp" /></button>
					<button type="button" tabIndex={-1} aria-label="减一" onClick={()=>go(-1)}><XQIcon name="chevronDown" /></button>
				</span>
			</span>
			{unit ? <span className="ctl-unit" data-horosa-i18n={unitScope}>{unit}</span> : null}
		</span>
	);
}

const ERA = [{ value: 1, label: '公元' }, { value: -1, label: '公元前' }];
// 日期格:公元 / 公元前 + 年月日;走一步会进位(12 月再加一月到明年一月,31 号换月落到月底)
export function DateField({ value, onChange, label = '', today = '今天' }){
	const y = signedYear(value), jdn = jdnOf(value);
	const put = (year, month, day)=>{
		onChange(new DateTime({ ad: year < 0 ? -1 : 1, year: Math.abs(year), month, date: fitDay(year, month, Math.max(1, day)), hour: value.hour, minute: value.minute, second: value.second, zone: value.zone }));
	};
	const toJdn = (j)=>onChange(dateTimeOfJdn(j, value));
	return (
		<div className="ctl-date" role="group" aria-label={label || undefined}>
			<div className="ctl-date-top">
				<Choices label="纪年" value={value.ad < 0 ? -1 : 1} options={ERA} onChange={(v)=>put(v * value.year, value.month, value.date)} />
				<button type="button" className="ctl-link" onClick={()=>onChange(DateTime.nowInZone(value.zone))}>{today}</button>
			</div>
			<div className="ctl-date-row">
				<NumBox label="年" unit="年" size={4} min={1} max={9999} value={value.year} onCommit={(n)=>put(value.ad < 0 ? -n : n, value.month, value.date)} onStep={(d)=>toJdn(addMonths(jdn, d * 12))} />
				<NumBox label="月" unit="月" size={2} min={1} max={12} value={value.month} onCommit={(n)=>put(y, n, value.date)} onStep={(d)=>toJdn(addMonths(jdn, d))} />
				<NumBox label="日" unit="日" size={2} min={1} max={31} value={value.date} onCommit={(n)=>put(y, value.month, n)} onStep={(d)=>toJdn(jdn + d)} />
			</div>
		</div>
	);
}

// 干支两字,按五行上色
export function GanZhi({ gz, className = '' }){
	if(!gz){ return null; }
	return <span className={`ctl-gz ${className}`.trim()}>{gz.split('').map((c, i)=><span key={i} data-hant-word={gz} data-hant-idx={i} className={`ctl-el-${elementOf(c)}`}>{c}</span>)}</span>;
}

function moveInGrid(e, cols){
	const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
	if(!d){ return; }
	const all = Array.from(e.currentTarget.querySelectorAll('button:not(:disabled)'));
	const next = all[all.indexOf(document.activeElement) + d];
	if(next){ e.preventDefault(); next.focus(); }
}

function PillarPicker({ options, value, onPick, search }){
	const [q, setQ] = useState('');
	const hits = q.trim() ? options.filter((x)=>matchesUserQuery(x, q.trim())) : options;
	return (
		<div className={`ctl-pick${search ? '' : ' is-small'}`} data-horosa-i18n="commtools cntradition">
			{search ? (
				<input type="text" className="ctl-pick-q" value={q} placeholder="输入干支" aria-label="输入干支" onChange={(e)=>setQ(e.target.value)}
					onKeyDown={(e)=>{ if(e.key === 'Enter' && hits.length){ e.preventDefault(); onPick(hits[0]); } }} />
			) : null}
			<div className={`ctl-pick-grid ${search ? 'is-60' : 'is-12'}`} onKeyDown={(e)=>moveInGrid(e, search ? 10 : 4)}>
				{options.map((gz)=>(
					<button key={gz} type="button" aria-pressed={gz === value} className={hits.indexOf(gz) >= 0 ? '' : 'is-dim'} onClick={()=>onPick(gz)}><GanZhi gz={gz} /></button>
				))}
			</div>
		</div>
	);
}

// 四柱格:四个大字格,点开选;选完一柱自动打开下一个空着的
export function PillarRow({ value, onChange }){
	const [open, setOpen] = useState(null);
	const optsOf = (k)=>(k === 'month' ? monthOptions(value.year) : (k === 'time' ? timeOptions(value.day) : SixtyJiaZi));
	const pick = (k, gz)=>{
		const next = withPillar(value, k, gz);
		onChange(next);
		const after = PILLAR_KEYS.slice(PILLAR_KEYS.indexOf(k) + 1).find((x)=>!next[x]);
		setOpen(after || null);
	};
	return (
		<div className="ctl-pillars" role="group" aria-label="四柱">
			{PILLAR_KEYS.map((k)=>{
				const gz = isGanzhi(value[k]) ? value[k] : '';
				const opts = optsOf(k), wait = !opts.length;
				const slot = (
					<button type="button" className={`ctl-pillar${gz ? '' : ' is-empty'}${open === k ? ' is-open' : ''}`} disabled={wait} aria-label={gz ? `${PILLAR_NAMES[k]} ${gz}` : PILLAR_NAMES[k]}>
						<span className="ctl-pillar-name">{PILLAR_NAMES[k]}</span>
						{gz ? <GanZhi gz={gz} className="is-stack" /> : <span className="ctl-pillar-blank">{wait ? (k === 'month' ? '先选年柱' : '先选日柱') : '选'}</span>}
					</button>
				);
				return wait ? <React.Fragment key={k}>{slot}</React.Fragment> : (
					<XQPopover key={k} trigger="click" placement="bottomLeft" ariaLabel={PILLAR_NAMES[k]} overlayClassName="ctl-pop" open={open === k} onOpenChange={(v)=>setOpen(v ? k : (open === k ? null : open))}
						initialFocus={(root)=>root.querySelector('.ctl-pick-q') || root.querySelector('[aria-pressed="true"]')}
						content={<PillarPicker options={opts} value={gz} search={k === 'year' || k === 'day'} onPick={(x)=>pick(k, x)} />}>
						{slot}
					</XQPopover>
				);
			})}
		</div>
	);
}

// 卦画:三爻或六爻,自下而上
export function GuaGlyph({ code, width = 44, gap, className = '' }){
	const n = code.length, h = n === 6 ? 6 : 7, g = gap || (n === 6 ? 5 : 7);
	const H = n * h + (n - 1) * g;
	return (
		<svg className={`ctl-gua ${className}`.trim()} viewBox={`0 0 60 ${H}`} width={width} height={width * H / 60} aria-hidden="true">
			{code.split('').map((c, i)=>{
				const y = H - h - i * (h + g);
				return c === '1' ? <rect key={i} x="0" y={y} width="60" height={h} /> : <g key={i}><rect x="0" y={y} width="26" height={h} /><rect x="34" y={y} width="26" height={h} /></g>;
			})}
		</svg>
	);
}
