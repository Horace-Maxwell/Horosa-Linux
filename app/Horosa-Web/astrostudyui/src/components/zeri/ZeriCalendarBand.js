// 答案上头的日历带:一月一小格,颜色越深那天合适的时辰越多;点一天,下面的清单跳到那一天。
// 一屏放几个月按宽度算,放不下就翻页;起止之外的日子只留淡字。
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { XQIconButton } from '../xq-ui';
import { monthsBetween, monthTitle, weekdayOfJdn } from './zeriResultModel';
import { civilDateStrOfJdn } from '../../utils/dateStrSafe';
import { SCRIPT_KEEP_CLASS, currentScriptMode } from '../../utils/scriptMode';
import { useUiScriptMode } from '../../utils/uiEnglish';
import { createDeferredResizeObserver } from '../../utils/deferredResizeObserver';

const MONTH_W = 190;   // 一个月七列 + 间隔
// 单字放进译文表认不准(「日」是太阳还是星期日),各语言自己写
const WEEK_HEAD = { en: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'], ja: ['月', '火', '水', '木', '金', '土', '日'] };
const WEEK_HAN = ['一', '二', '三', '四', '五', '六', '日'];

export default function ZeriCalendarBand({ startDate, endDate, levels, onPickDay }){
	useUiScriptMode();
	const boxRef = useRef(null);
	const [fit, setFit] = useState(4);
	const months = useMemo(()=>monthsBetween(startDate, endDate), [startDate, endDate]);
	const [page, setPage] = useState(0);
	useEffect(()=>{
		const el = boxRef.current;
		const ro = el && createDeferredResizeObserver(()=>{ if(el.clientWidth){ setFit(Math.max(1, Math.floor((el.clientWidth - 72) / MONTH_W))); } });
		if(!ro){ return undefined; }
		ro.observe(el);
		return ()=>ro.disconnect();
	}, []);
	useEffect(()=>{ setPage(0); }, [startDate, endDate]);
	if(!months.length){ return null; }
	const pages = Math.max(1, Math.ceil(months.length / fit));
	const at = Math.min(page, pages - 1);
	const shown = months.slice(at * fit, at * fit + fit);
	const showYear = months[0].year !== months[months.length - 1].year;
	return (
		<div className="zr-band" ref={boxRef}>
			<div className={`zr-band-months${fit < 3 ? ' is-few' : ''}`} style={{ gridTemplateColumns: `repeat(${fit}, 162px)` }}>
				{shown.map((m)=>(
					<div className="zr-month" key={`${m.year}-${m.month}`} role="group" aria-label={monthTitle(m.year, m.month, true)}>
						<div className="zr-month-title">{monthTitle(m.year, m.month, showYear)}</div>
						<div className="zr-month-grid">
							{(WEEK_HEAD[currentScriptMode()] || WEEK_HAN).map((w)=>(<i key={w} className={SCRIPT_KEEP_CLASS} aria-hidden="true">{w}</i>))}
							{m.cells.map((c, i)=>{
								if(!c){ return <span key={`b${i}`} />; }
								const hit = levels.get(c.jdn);
								if(!hit){ return <span key={c.jdn} className={`zr-day${c.inRange ? '' : ' is-out'}`}>{c.day}</span>; }
								return (
									<button key={c.jdn} type="button" className={`zr-day is-hit l${hit.level}`}
										aria-label={`${civilDateStrOfJdn(c.jdn)} ${weekdayOfJdn(c.jdn)}，有 ${hit.count} 段合适`} onClick={()=>onPickDay(c.jdn, hit.first)}>{c.day}</button>
								);
							})}
						</div>
					</div>
				))}
			</div>
			{pages > 1 ? (
				<span className="zr-band-turn">
					<XQIconButton type="text" iconName="markLeft" aria-label="前几个月" title="前几个月" disabled={at === 0} onClick={()=>setPage(at - 1)} />
					<XQIconButton type="text" iconName="markRight" aria-label="后几个月" title="后几个月" disabled={at >= pages - 1} onClick={()=>setPage(at + 1)} />
				</span>
			) : null}
		</div>
	);
}
