// 八字反查:四柱选齐就找。每一个找到的时刻都按你的日界 / 晚子时设置重排过一遍,四柱全对才列出来。
import { useEffect, useMemo, useRef, useState } from 'react';
import { fetchBaziDirectCached } from '../cntradition/BaZi';
import { XQSpin } from '../xq-ui';
import { safeLocalStorageGet, safeLocalStorageSet } from '../../utils/safeStorage';
import { chartDayBoundary } from '../../utils/dayBoundaryResolve';
import { storedBaziOptValue } from '../../utils/baziStoredOpt';
import DateTime from '../comp/DateTime';
import { fieldsAtMoment } from '../../utils/skyMoment';
import { convertLatStrToDegree, convertLonStrToDegree } from '../astro/AstroHelper';
import { Choices, CopyButton, Field, NumBox, PillarRow, ToolActions, UseChartButton, useKept } from './parts';
import { clockForChart, findMoments, findMomentsFar, geoOfFields, hm, PILLAR_KEYS, pillarsOfResult, pillarsReady } from './calc/pillars';
import { dayParts, weekdayOf } from './calc/dates';
import { useUiEnglish } from '../../utils/uiEnglish';
import { dateLabel, lunarText, solarText, WEEK_NAMES } from './calc/dayText';
import { useChartPillars } from './useChartPillars';
import { useLunarMonth } from './DateCalc';
import LuckTable from './LuckTable';
import { civilJdnOfYmd, ymdOf } from './calc/ymd';

const STORE_KEY = 'baziInverse';
const DIRS = [{ value: 1, label: '往以前找' }, { value: 0, label: '往以后找' }];
const GENDERS = [{ value: 1, label: '男' }, { value: 0, label: '女' }];
const COUNTS = [1, 2, 3, 5, 10].map((n)=>({ value: n, label: `${n}` }));
const EMPTY = { year: null, month: null, day: null, time: null };
// 界面写的年份没有公元 0 年;往回算用天文年(公元前 1 年 = 0)
const toAstro = (y)=>(y < 0 ? y + 1 : y);

function readSaved(){
	try{ const o = JSON.parse(safeLocalStorageGet(STORE_KEY) || '{}'); return o && typeof o === 'object' ? o : {}; }catch(e){ return {}; }
}

function HitRow({ hit, zone, on, alone, onPick, onOpen }){
	const en = useUiEnglish();
	const month = useLunarMonth(hit.jdn, zone);
	const [y, m] = ymdOf(hit.jdn);
	const lunar = lunarText(month.days[hit.jdn - civilJdnOfYmd(y, m, 1)]);
	return (
		<li className={on && !alone ? 'is-on' : ''}>
			<button type="button" className="ctl-hit" aria-pressed={on} onClick={onPick}>
				<span className="ctl-hit-date">{dateLabel(hit.jdn, en)}</span>
				<span className="ctl-hit-time ctl-tnum">{`${hm(hit.from)} – ${hm(hit.to)}`}</span>
				<span className="ctl-hit-sub">{[WEEK_NAMES[weekdayOf(hit.jdn)], lunar].filter(Boolean).map((t)=><span key={t}>{t}</span>)}{hit.cut ? <span>这个时辰里交节，只有这一段对得上</span> : null}{hit.more.map((x)=><span key={x.from}>{`${hm(x.from)} – ${hm(x.to)} 也是`}</span>)}</span>
			</button>
			<button type="button" className="ctl-link" onClick={onOpen}>排这一刻的盘</button>
		</li>
	);
}

export default function InverseBazi({ fields, dispatch }){
	const saved = useMemo(readSaved, []);
	const [pillars, setPillars] = useState({ year: saved.year || null, month: saved.month || null, day: saved.date || null, time: saved.time || null });
	const [gender, setGender] = useState(saved.gender === 0 ? 0 : 1);
	const [past, setPast] = useState(saved.desc === 0 ? 0 : 1);
	const [count, setCount] = useState(COUNTS.some((c)=>c.value === saved.count) ? saved.count : 1);
	const [from, setFrom] = useKept('inverse.from', ()=>new Date().getFullYear());
	const [found, setFound] = useState({ hits: [], next: null, busy: false, done: false });
	const [pick, setPick] = useState(0);
	const [luck, setLuck] = useState(null);
	const chart = useChartPillars(fields);
	const findSeq = useRef(0);
	const ready = pillarsReady(pillars);
	const geo = useMemo(()=>geoOfFields(fields), [fields]);
	const rule = useMemo(()=>chartDayBoundary(fields), [fields]);   // 与「排这一刻的盘」同一套日界,排出来四柱不变

	const run = (startAt, want, before)=>{
		const mySeq = findSeq.current + 1;
		findSeq.current = mySeq;
		const isStale = ()=>mySeq !== findSeq.current;
		setFound({ hits: before, next: null, busy: true, done: false });
		const ask = (date, minute, y)=>fetchBaziDirectCached({ date, time: `${hm(minute)}:00`, ad: y < 0 ? -1 : 1, ...geo, gender, timeAlg: 1, ...rule }).then(pillarsOfResult).catch(()=>null);
		setTimeout(async ()=>{
			if(isStale()){ return; }
			let hits = [], next = startAt;
			if(next >= 1 || !past){
				const near = findMoments({ pillars, fromYear: next, past: !!past, count: want, geo, rule });
				hits = near.hits;
				next = near.nextYear === null ? near.stopYear : near.nextYear;
			}
			if(hits.length < want && next < 1){
				const far = await findMomentsFar({ pillars, fromYear: next, past: !!past, count: want - hits.length, check: ask, isStale });
				if(isStale() || !far){ return; }
				hits = hits.concat(far.hits);
				next = far.nextYear;
				if(!past && next !== null && hits.length < want){
					const near = findMoments({ pillars, fromYear: next, past: false, count: want - hits.length, geo, rule });
					hits = hits.concat(near.hits);
					next = near.nextYear;
				}
			}
			if(next !== null && next > 9999){ next = null; }
			setFound({ hits: before.concat(hits), next, busy: false, done: true });
		}, 0);
	};
	useEffect(()=>()=>{ findSeq.current += 1; }, []);
	useEffect(()=>{
		safeLocalStorageSet(STORE_KEY, JSON.stringify({ year: pillars.year, month: pillars.month, date: pillars.day, time: pillars.time, gender, desc: past, count }));
	}, [pillars, gender, past, count]);
	useEffect(()=>{
		setPick(0);
		if(!ready){ findSeq.current += 1; setFound({ hits: [], next: null, busy: false, done: false }); return; }
		run(toAstro(from), count, []);
	}, [pillars, past, count, from]);   // eslint-disable-line react-hooks/exhaustive-deps

	const hit = found.hits[pick] || null;
	useEffect(()=>{
		setLuck(null);
		if(!hit){ return undefined; }
		let cancelled = false;
		const y = ymdOf(hit.jdn)[0];
		fetchBaziDirectCached({ date: hit.date, time: `${hit.time}:00`, ad: y < 0 ? -1 : 1, ...geo, gender, timeAlg: 1, ...rule }).then((r)=>{ if(!cancelled){ setLuck((r && r.bazi) || null); } }, ()=>{});
		return ()=>{ cancelled = true; };
	}, [hit, gender, geo, rule]);

	const fromChart = ()=>chart.load((c)=>{ setGender(c.gender); setPillars(c.pillars); });
	// 第一次来还没选过四柱:先放当前命盘的,看得见结果长什么样
	useEffect(()=>{ if(!PILLAR_KEYS.some((k)=>pillars[k]) && fields && fields.date){ fromChart(); } }, []);   // eslint-disable-line react-hooks/exhaustive-deps
	const open = (h)=>{
		if(!dispatch){ return; }
		const at = clockForChart(h, pillars, fields);
		const time = new DateTime({ ...dayParts(at.jdn), hour: Math.floor(at.minute / 60), minute: at.minute % 60, second: 0, zone: geo.zone });
		const next = fieldsAtMoment(fields, { time, lat: convertLatStrToDegree(geo.lat), lon: convertLonStrToDegree(geo.lon), place: fields && fields.pos ? fields.pos.value : '' });
		next.gender = { ...(next.gender || { name: ['gender'] }), value: gender };
		window.dispatchEvent(new CustomEvent('horosa:navigate', { detail: { key: 'bazi' } }));
		dispatch({ type: 'astro/nowChart', payload: { fields: next, asNewChart: true } });
	};
	const text = ()=>[PILLAR_KEYS.map((k)=>pillars[k]).join(' ')].concat(found.hits.map((h)=>`${solarText(h.jdn)} ${hm(h.from)} – ${hm(h.to)}`)).join('\n');
	const ruleText = `${rule.after23NewDay === 0 ? '24 点换日' : '23 点换日'}，晚子时的时柱按${rule.lateZiHourUseNextDay === 0 ? '当天' : '第二天'}日干起，用钟表时间，不做真太阳时修正。`;
	return (
		<div className="ctl-inverse">
			<ToolActions>
				<UseChartButton fields={fields} onUse={fromChart} />
				<CopyButton text={text} disabled={!found.hits.length} />
			</ToolActions>
			<PillarRow value={pillars} onChange={setPillars} />
			<div className="ctl-bar is-wide">
				<Field label="从哪一年"><NumBox label="从哪一年" unit="年" size={5} min={-5000} max={9999} value={from} onCommit={(n)=>setFrom(n === 0 ? -1 : n)} /></Field>
				<Field label="方向"><Choices label="方向" value={past} options={DIRS} onChange={setPast} /></Field>
				<Field label="找几个"><Choices label="找几个" value={count} options={COUNTS} onChange={setCount} /></Field>
				<Field label="性别"><Choices label="性别" value={gender} options={GENDERS} onChange={setGender} /></Field>
				{PILLAR_KEYS.some((k)=>pillars[k]) ? <button type="button" className="ctl-link" onClick={()=>setPillars(EMPTY)}>重新选四柱</button> : null}
			</div>
			{chart.note ? <p className="ctl-note">{chart.note}</p> : null}
			{!ready ? <p className="ctl-empty">四柱还没选齐</p> : (
				<section className="ctl-hits" aria-live="polite">
					{found.hits.length ? <ol>{found.hits.map((h, i)=><HitRow key={h.jdn} hit={h} zone={geo.zone} on={i === pick} alone={found.hits.length === 1} onPick={()=>setPick(i)} onOpen={()=>open(h)} />)}</ol> : null}
					{found.busy ? <div className="ctl-busy"><XQSpin size="small" /><span>正在找</span></div> : null}
					{found.done && !found.hits.length ? <p className="ctl-empty">{past ? '从这一年往以前，找不到这样的四柱。' : '从这一年往以后，找不到这样的四柱。'}</p> : null}
					{found.done && found.next !== null ? <button type="button" className="ctl-link" onClick={()=>run(found.next, Math.max(count, 1), found.hits)}>{past ? '再往以前找' : '再往以后找'}</button> : null}
					<p className="ctl-note">{ruleText}</p>
				</section>
			)}
			{luck ? <section className="ctl-sec"><h3>大运概略</h3><LuckTable bazi={luck} ageStyle={storedBaziOptValue('ageStyle') || 'nominal'} /></section> : null}
		</div>
	);
}
