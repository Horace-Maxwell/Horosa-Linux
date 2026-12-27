// 日期计算:从哪天起、往前或往后多久、是哪一天 —— 三段互相跟着变;月历点一天就算到那天。
import { useEffect, useMemo, useRef, useState } from 'react';
import * as Constants from '../../utils/constants';
import request from '../../utils/request';
import { civilJdnOfYmd, monthJdns, ymdOf } from './calc/ymd';
import DateTime from '../comp/DateTime';
import XQIcon from '../xq-icons';
import { Choices, CopyButton, DateField, Field, GanZhi, NumBox, ToolActions, UseChartButton, useKept } from './parts';
import { addMonths, dateTimeOfJdn, jdnOf, shiftBy, spanOf, weekdayOf } from './calc/dates';
import { useUiEnglish } from '../../utils/uiEnglish';
import { dateLabel, monthLabel, solarText, lunarText, spanText, weekText, WEEK_NAMES } from './calc/dayText';
import { NaYin } from '../../constants/ZWConst';

export { dateCalcTarget } from './calc/dates';

const DIRS = [{ value: 1, label: '往后' }, { value: -1, label: '往前' }];
const UNITS = [{ value: 'day', label: '天' }, { value: 'week', label: '周' }, { value: 'month', label: '月' }, { value: 'year', label: '年' }];
const QUICK = [7, 30, 49, 100, 365];
const DAY_MAX = 3700000;

// 一个月的农历 / 干支 / 节气(历法服务);只认最后一次要的那个月。查过的月份记着,单改一次当场就查,连着改的并成最后一次
const MONTHS_KEPT = 48;
const RAPID_MS = 120;
const months = new Map();
const keepMonth = (key, days)=>{ months.delete(key); months.set(key, days); if(months.size > MONTHS_KEPT){ months.delete(months.keys().next().value); } };
export const forgetLunarMonths = ()=>months.clear();
export function useLunarMonth(jdn, zone){
	const [y, m] = ymdOf(jdn);
	const key = `${y}-${m}|${zone}`;
	const [state, setState] = useState({ key: '', days: [], failed: false });
	const [again, setAgain] = useState(0);
	const askedAt = useRef(0);
	useEffect(()=>{
		if(months.has(key)){ return undefined; }
		let cancelled = false;
		const date = `${y < 0 ? '-' : ''}${`${Math.abs(y)}`.padStart(4, '0')}-${`${m}`.padStart(2, '0')}-01`;
		const load = async ()=>{
			askedAt.current = Date.now();
			const data = await request(`${Constants.ServerRoot}/calendar/month`, { body: JSON.stringify({ date, zone, lon: '120e00' }) }).catch(()=>null);
			const res = data && data[Constants.ResultKey];
			const ok = !!(res && res.days && res.days.length);
			if(ok){ keepMonth(key, res.days); }
			if(!cancelled){ setState({ key, days: ok ? res.days : [], failed: !ok }); }
		};
		const rapid = Date.now() - askedAt.current < RAPID_MS;
		const t = rapid ? setTimeout(load, RAPID_MS) : null;
		if(!rapid){ load(); }
		return ()=>{ cancelled = true; if(t){ clearTimeout(t); } };
	}, [key, again]);   // eslint-disable-line react-hooks/exhaustive-deps
	return { days: months.get(key) || (state.key === key ? state.days : []), failed: !months.has(key) && state.key === key && state.failed, retry: ()=>setAgain((n)=>n + 1) };
}

function MonthGrid({ jdn, from, days, onPick }){
	const en = useUiEnglish();
	const [y, m] = ymdOf(jdn);
	const cells = monthJdns(y, m);
	const grid = useRef(null);
	const move = (e)=>{
		const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7 }[e.key];
		if(!step){ return; }
		e.preventDefault();
		onPick(jdn + step);
		setTimeout(()=>{ const b = grid.current && grid.current.querySelector('[aria-pressed="true"]'); if(b){ b.focus(); } }, 0);
	};
	return (
		<div className="ctl-month">
			<div className="ctl-month-head">
				<button type="button" className="ctl-icon" aria-label="上个月" onClick={()=>onPick(addMonths(jdn, -1))}><XQIcon name="markLeft" /></button>
				<strong>{monthLabel(y, m, en)}</strong>
				<button type="button" className="ctl-icon" aria-label="下个月" onClick={()=>onPick(addMonths(jdn, 1))}><XQIcon name="markRight" /></button>
			</div>
			<div className="ctl-month-week" aria-hidden="true" data-horosa-i18n="weekshort">{['周日', '周一', '周二', '周三', '周四', '周五', '周六'].map((w)=><span key={w}>{w}</span>)}</div>
			<div className="ctl-month-grid" ref={grid} onKeyDown={move}>
				{cells.map((j, i)=>{
					const day = days[i];
					const sub = day ? (day.jieqi || (day.dayInt === 1 ? `${day.leap && `${day.month}`.indexOf('闰') !== 0 ? '闰' : ''}${day.month}` : day.day)) : '';
					const cls = [j === from ? 'is-from' : '', day && day.jieqi ? 'is-jieqi' : ''].join(' ').trim();
					return (
						<button key={j} type="button" aria-pressed={j === jdn} tabIndex={j === jdn ? 0 : -1} className={cls} style={i === 0 ? { gridColumnStart: weekdayOf(j) + 1 } : undefined}
							aria-label={dateLabel(j, en)} onClick={()=>onPick(j)}>
							<b>{ymdOf(j)[2]}</b><span data-horosa-i18n="calendar">{sub || '\u00a0'}</span>
						</button>
					);
				})}
			</div>
		</div>
	);
}

export default function DateCalc({ fields }){
	const en = useUiEnglish();
	const [start, setStart] = useKept('dates.start', ()=>new DateTime());
	const [dir, setDir] = useKept('dates.dir', 1);
	const [num, setNum] = useKept('dates.num', 0);
	const [unit, setUnit] = useKept('dates.unit', 'day');
	const a = jdnOf(start);
	const b = shiftBy(a, unit, dir * num);
	const target = useMemo(()=>dateTimeOfJdn(b, start), [b, start]);
	const month = useLunarMonth(b, start.zone);
	const [ty, tm] = ymdOf(b);
	const day = month.days[b - civilJdnOfYmd(ty, tm, 1)] || null;
	const span = spanOf(a, b);
	// 直接给目标日:换成相差的整天数
	const setTarget = (jdn)=>{ setUnit('day'); setDir(jdn < a ? -1 : 1); setNum(Math.abs(jdn - a)); };
	// 「用当前命盘」:从出生那天算到今天
	const useBirth = ()=>{
		const d = fields.date.value.clone(), birth = jdnOf(d), now = jdnOf(DateTime.nowInZone(d.zone));
		setStart(d);
		setUnit('day');
		setDir(now < birth ? -1 : 1);
		setNum(Math.abs(now - birth));
	};
	const relation = b === a ? '同一天' : `${b > a ? '之后' : '之前'}第 ${span.days} 天`;
	const lunar = lunarText(day);
	const text = ()=>[
		`${solarText(a)}　${WEEK_NAMES[weekdayOf(a)]}`,
		b === a ? '同一天' : `${b > a ? '往后' : '往前'} ${span.days} 天（${spanText(span)}，${weekText(span)}）`,
		`${solarText(b)}　${WEEK_NAMES[weekdayOf(b)]}${lunar ? `　${lunar}` : ''}${day && day.ganzi ? `　${day.ganzi}` : ''}`,
	].join('\n');
	const dayGz = day ? (`${day.dayGanZi || ''}`.trim() || `${day.ganzi || ''}`.trim()) : '';
	return (
		<div className="ctl-dates">
			<ToolActions>
				<UseChartButton fields={fields} onUse={useBirth} />
				<CopyButton text={text} />
			</ToolActions>
			<div className="ctl-dates-in">
				<Field label="从这天">
					<DateField label="从这天" value={start} onChange={setStart} />
				</Field>
				<Field label="隔多久">
					<div className="ctl-dates-step">
						<Choices label="往前还是往后" value={dir} options={DIRS} onChange={setDir} />
						<div className="ctl-dates-n">
							<NumBox label="多久" value={num} size={4} min={0} max={unit === 'day' ? DAY_MAX : (unit === 'week' ? 520000 : (unit === 'month' ? 120000 : 9999))} onCommit={setNum} />
							<Choices label="单位" value={unit} options={UNITS} onChange={setUnit} scope="stepunit commtools" />
						</div>
						<div className="ctl-quick" role="group" aria-label="常用天数">{QUICK.map((n)=><button key={n} type="button" className="ctl-link" onClick={()=>{ setUnit('day'); setNum(n); }}>{`${n} 天`}</button>)}</div>
					</div>
				</Field>
				<Field label="到这天">
					<DateField label="到这天" value={target} onChange={(dt)=>setTarget(jdnOf(dt))} />
				</Field>
			</div>
			<div className="ctl-split is-dates">
				<div className="ctl-result" aria-live="polite">
					<div className="ctl-big">{dateLabel(b, en)}</div>
					<div className="ctl-result-line"><span>{WEEK_NAMES[weekdayOf(b)]}</span><span>{relation}</span></div>
					<dl className="ctl-kv">
						{b === a ? null : <div><dt>相隔</dt><dd>{spanText(span)}</dd></div>}
						{span.days >= 7 ? <div><dt>按周算</dt><dd>{weekText(span)}</dd></div> : null}
						{lunar ? <div><dt>农历</dt><dd>{lunar.replace(/^农历/, '')}</dd></div> : null}
						{day && `${day.yearJieqi || ''}`.trim() ? <div><dt>干支</dt><dd className="ctl-gzs"><GanZhi gz={`${day.yearJieqi}`.trim()} /><GanZhi gz={`${day.monthGanZi || ''}`.trim()} /><GanZhi gz={dayGz} /></dd></div> : null}
						{NaYin[dayGz] ? <div><dt>日柱纳音</dt><dd>{NaYin[dayGz]}</dd></div> : null}
						{day && day.jieqi ? <div><dt>节气</dt><dd>{day.jieqi}</dd></div> : null}
						<div><dt>儒略日</dt><dd className="ctl-tnum">{b}</dd></div>
					</dl>
					{month.failed ? <p className="ctl-quiet">没取到这个月的农历。<button type="button" className="ctl-link" onClick={month.retry}>再试一次</button></p> : null}
				</div>
				<MonthGrid jdn={b} from={a} days={month.days} onPick={setTarget} />
			</div>
		</div>
	);
}
