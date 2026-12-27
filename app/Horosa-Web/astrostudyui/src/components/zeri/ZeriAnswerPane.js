// 择日的结果:扫描时边扫边出;一张表(一行一段),右边一格跟着鼠标画那一行那一刻的盘(ZeriChartDock)。
// 整页(big)比小窗口多两种看法:按天(日历带 + 按天排)、对照(一行一段、一列一个条件)。排序 / 判读缓存都在 useZeriAnswer 里,两边共用。
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { XQButton, XQDropdown, XQSegmented } from '../xq-ui';
import { XQToggleCaret } from '../xq-icons';
import ZeriCalendarBand from './ZeriCalendarBand';
import ZeriCompareTable from './ZeriCompareTable';
import ZeriHitTable, { OPEN_START, OPEN_END } from './ZeriHitTable';
import ZeriRowBadge from './ZeriRowBadge';
import ZeriChartDock, { createPeek } from './ZeriChartDock';
import ZeriExplain, { explainErrText } from './zeriExplainView';
import { useUiScriptMode, isUiLongLabels } from '../../utils/uiEnglish';
import { revealInScroller } from '../../utils/revealInScroller';
import { createDeferredResizeObserver } from '../../utils/deferredResizeObserver';
import { collectUiLeaves } from './zeriTreeOps';
import { rowMoment } from './zeriHostUtils';
import { groupRowsByDay, dayLevels, durationText, durationValue, rowSpanText, rowFullText, rowHasSeconds, rowOpen, rowRoom, monthTitle } from './zeriResultModel';
import { datePartOf } from '../../utils/dateStrSafe';

export { explainErrText };

// 扫描进度:百分比 · 已扫至某日 · 命中数
export function scanProgressText(p){
	if(!p){ return ''; }
	const total = Number(p.total) || 0;
	const pct = total > 0 ? Math.min(100, Math.floor((Number(p.done) || 0) / total * 100)) : 0;
	const at = p.at ? `已扫至 ${datePartOf(p.at)}` : '';
	return [`扫描中 ${pct}%`, at, `已命中 ${p.hits || 0}`].filter(Boolean).join(' · ');
}
export function scanProgressPct(p){
	const total = Number(p && p.total) || 0;
	return total > 0 ? Math.min(100, (Number(p.done) || 0) / total * 100) : 0;
}

// 整页与小窗口共用的一份:看法、排序、判读缓存、正看哪一行
export function useZeriAnswer({ epoch, onExplain }){
	const [look, setLook] = useState('table');   // table 表格 | days 按天 | compare 对照
	const [sort, setSort] = useState('time');    // time 从早到晚 | late 从晚到早 | long / short 按时长 | badge 同课同局归在一起
	const [explainMap, setExplainMap] = useState({});
	const peek = useRef(null);
	if(!peek.current){ peek.current = createPeek(); }
	const epochRef = useRef(epoch);
	epochRef.current = epoch;
	const explainFn = useRef(onExplain);
	explainFn.current = onExplain;
	const asked = useRef({});
	const batch = useRef(epoch);
	if(batch.current !== epoch){ batch.current = epoch; asked.current = {}; peek.current.reset(); }   // 当场清:放进副作用里会晚于清单那边摆第一行
	const load = useCallback((row, i, which)=>{
		const key = `${epochRef.current}:${i}${which === 'end' ? ':end' : ''}`;	// 缓存键带扫描代际:重新找一次后旧判读绝不复用
		if(asked.current[key] || typeof explainFn.current !== 'function'){ return; }
		asked.current[key] = true;
		setExplainMap((mp)=>({ ...mp, [key]: { loading: true } }));
		Promise.resolve().then(()=>explainFn.current(which === 'end' ? { ...row, pick: rowMoment(row, 'end') } : row)).then((rsp)=>{
			// 判读给不出树(本地引擎排不出盘之类)时带回原因:照样显示
			const tree0 = rsp && rsp.tree;
			setExplainMap((mp)=>({ ...mp, [key]: tree0 ? { tree: tree0 } : { err: explainErrText(rsp && rsp.err) } }));
		}).catch((e)=>{
			asked.current[key] = false;   // 没取到的下次点开再取
			setExplainMap((mp)=>({ ...mp, [key]: { err: (e && e.message) || '判读失败' } }));
		});
	}, []);
	useEffect(()=>{ setExplainMap((mp)=>{ const keep = Object.keys(mp).filter((k)=>k.startsWith(`${epoch}:`)); return keep.length === Object.keys(mp).length ? mp : keep.reduce((o, k)=>({ ...o, [k]: mp[k] }), {}); }); }, [epoch]);
	return { look, setLook, sort, setSort, explainMap, load, peek: peek.current };
}

const HitRow = React.memo(function HitRow({ row, i, dayGrain, badge, current, withDate, secs, expanded, explain, frozenLeaves, school, vocab, goBtn, onToggle, onPick }){
	useUiScriptMode();   // 逐条里的句子按界面语言选拼法
	const span = rowSpanText(row, dayGrain, secs);
	return (
		<div className={`zr-hit${current ? ' is-current' : ''}${expanded ? ' is-open' : ''}`} data-row={i} aria-current={current ? 'true' : undefined}>
			<div className="zr-hit-line">
				<button type="button" className="zr-hit-main" aria-expanded={expanded} title={row.openStart ? OPEN_START : (row.openEnd ? OPEN_END : undefined)} onClick={()=>onToggle(row, i)}>
					{dayGrain ? (
						<>
							<span className="zr-hit-time">{withDate ? rowFullText(row, dayGrain) : badge}</span>
							<span className="zr-hit-dur">{row.days > 1 ? `连着 ${row.days} 天` : ''}{current ? <em className="zr-hit-now">当前盘</em> : null}</span>
							<span className="zr-hit-badge">{withDate ? badge : (row.days > 1 ? `到 ${span.to}` : '')}</span>
						</>
					) : (
						<>
							{withDate
								? <span className="zr-hit-time">{rowFullText(row, dayGrain, secs)}</span>
								: <span className="zr-hit-time"><b>{span.from}</b><i aria-hidden="true">–</i><b>{span.to}</b></span>}
							<span className="zr-hit-dur">{rowOpen(row) ? <em>至少 </em> : null}{durationText(row, dayGrain)}{current ? <em className="zr-hit-now">当前盘</em> : null}</span>
							<span className="zr-hit-badge">{badge ? <ZeriRowBadge text={badge} /> : null}</span>
						</>
					)}
					<XQToggleCaret open={expanded} />
				</button>
				{goBtn ? <XQButton size="small" className="zr-hit-go" onClick={()=>onPick(row, i, 'start')}>{vocab.board}</XQButton> : null}
			</div>
			{expanded ? <div className="zr-explain"><ZeriExplain explain={explain} leaves={frozenLeaves} school={school} /></div> : null}
		</div>
	);
});

const DOCK_MIN = 780;   // 这一块不到这么宽:旁边放不下一张盘,改成浮在右下角、停在行上才出

export default function ZeriAnswerPane({
	school, vocab, cfg, results, scanning, progress, truncated, cancelled, scanErr, stale, staleNote, scanEpoch, answer, panProps, panPage,
	picked, frozenTree, onPick, onEnlarge, onCancelScan, canRun, onExtend, onCsv, onReport, onCalendar, active, big, onBack,
}){
	const script = useUiScriptMode();
	const dayGrain = !!school.dayGrain;
	const badge = school.badge;
	const { look: chosenLook, setLook, sort, setSort, explainMap, load, peek } = answer;
	const look = big ? chosenLook : 'table';
	const [openKey, setOpenKey] = useState('');
	const scrollRef = useRef(null);
	const bodyRef = useRef(null);
	const watchRef = useRef(null);
	const [room, setRoom] = useState({ all: 0, list: 0 });   // 这一块 / 清单这一栏能用的宽
	const measureRef = useRef(null);
	measureRef.current = ()=>{
		const all = bodyRef.current ? bodyRef.current.clientWidth : 0;
		const list = scrollRef.current ? scrollRef.current.clientWidth - 44 : 0;   // 44 = 左右留白
		if(all > 0){ setRoom((r)=>(Math.abs(r.all - all) < 4 && Math.abs(r.list - list) < 4 ? r : { all, list })); }
	};
	const setBody = useCallback((el)=>{
		bodyRef.current = el;
		if(watchRef.current){ watchRef.current.disconnect(); watchRef.current = null; }
		if(!el){ return; }
		const run = ()=>measureRef.current();
		run();
		const ro = createDeferredResizeObserver(run);
		if(ro){ ro.observe(el); watchRef.current = ro; }
	}, []);
	const epoch = scanEpoch || 0;
	const rows = results || [];
	const secs = useMemo(()=>rows.some(rowHasSeconds), [results]);	// eslint-disable-line react-hooks/exhaustive-deps
	const groups = useMemo(()=>{
		if(look !== 'days'){ return []; }
		const list = groupRowsByDay(rows);
		return sort === 'late' ? list.reverse().map((g)=>({ ...g, rows: g.rows.slice().reverse() })) : list;
	}, [results, sort, script, look]);	// eslint-disable-line react-hooks/exhaustive-deps
	const levels = useMemo(()=>dayLevels(rows, dayGrain), [results, dayGrain]);	// eslint-disable-line react-hooks/exhaustive-deps
	const frozenLeaves = useMemo(()=>collectUiLeaves(frozenTree, []), [frozenTree]);
	const flat = useMemo(()=>{
		if(sort === 'time' || sort === 'late'){ return null; }
		const list = rows.map((row, i)=>({ row, i }));
		if(sort === 'long' || sort === 'short'){ const dir = sort === 'long' ? -1 : 1; list.sort((a, b)=>dir * (durationValue(a.row, dayGrain) - durationValue(b.row, dayGrain)) || a.i - b.i); }
		else{ list.sort((a, b)=>`${badge.text(a.row) || ''}`.localeCompare(`${badge.text(b.row) || ''}`, 'zh-Hans-CN') || a.i - b.i); }
		return list;
	}, [results, sort, dayGrain]);	// eslint-disable-line react-hooks/exhaustive-deps
	const ordered = useMemo(()=>flat || (sort === 'late' ? rows.map((row, i)=>({ row, i })).reverse() : rows.map((row, i)=>({ row, i }))), [flat, results, sort]);	// eslint-disable-line react-hooks/exhaustive-deps
	useEffect(()=>{ setOpenKey(''); }, [epoch]);
	useEffect(()=>{ measureRef.current(); });

	const toggle = useCallback((row, i)=>{
		const key = `${epoch}:${i}`;
		setOpenKey((k)=>(k === key ? '' : key));
		load(row, i);
	}, [load, epoch]);
	const pickRef = useRef(onPick);
	pickRef.current = onPick;
	const pick = useCallback((row, i, which)=>pickRef.current(row, i, which), []);

	const found = rows.length;
	const beside = found > 0;
	const over = beside && room.all > 0 && room.all < DOCK_MIN;
	const [hovering, setHovering] = useState(false);   // 浮着的那种:停在行上才出

	// 正看哪一行:先摆第一行(刚看过的那一行优先);鼠标、键盘焦点停到哪行就换哪行。赶在旁边那格挂好之前摆好(布局副作用先于它的副作用),第一张盘不等停稳那一下
	useLayoutEffect(()=>{
		if(found && (peek.get() < 0 || peek.get() >= found)){ peek.set(picked && picked.epoch === epoch ? picked.i : ordered[0].i); }
	}, [found, epoch]);	// eslint-disable-line react-hooks/exhaustive-deps
	const mark = useCallback((i)=>{
		const box = scrollRef.current;
		if(!box){ return; }
		const old = box.querySelector('[data-peek]');
		if(old){ old.removeAttribute('data-peek'); }
		const el = box.querySelector(`[data-row="${i}"]`);
		if(el){ el.setAttribute('data-peek', ''); }
	}, []);
	useEffect(()=>peek.subscribe(mark), [peek, mark]);
	useEffect(()=>{ mark(beside ? peek.get() : -1); });
	const onPeek = (e)=>{
		const el = e.target && e.target.closest ? e.target.closest('[data-row]') : null;
		if(el){ peek.set(Number(el.dataset.row)); }
		if(over && !!el !== hovering){ setHovering(!!el); }
	};
	// 上下键一行一行地看
	const onKeys = (e)=>{
		if((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || !e.target.closest || !e.target.closest('[data-row]') || e.target.closest('input, [role=combobox]')){ return; }
		const all = Array.from(scrollRef.current.querySelectorAll('[data-row] .zr-hit-main'));
		const cur = all.indexOf(e.target.closest('[data-row]').querySelector('.zr-hit-main'));
		const next = all[cur + (e.key === 'ArrowDown' ? 1 : -1)];
		if(next){ e.preventDefault(); next.focus(); }
	};

	const scrollTo = (el)=>{
		const box = scrollRef.current;
		if(!el || !box){ return; }
		revealInScroller(el, box.parentElement, { align: 'start' });
		box.scrollTop -= 12;
	};
	const pickDay = (jdn, first)=>{
		if(flat){ setSort('time'); }
		setTimeout(()=>{
			const box = scrollRef.current;
			if(!box){ return; }
			const el = box.querySelector(`[data-jdn="${jdn}"]`) || box.querySelector(`[data-row="${first}"]`);
			scrollTo(el);
			const btn = el && el.querySelector('.zr-hit-main');
			if(btn){ btn.focus({ preventScroll: true }); }
		}, 0);
	};
	// 从看盘回来:焦点放回刚看的那一行(滚动位置本来就没动);在看盘那边翻过几个、已经翻出这一屏的带到看得见的地方
	useEffect(()=>{
		if(!active || !picked || !scrollRef.current){ return; }
		const el = scrollRef.current.querySelector(`[data-row="${picked.i}"] .zr-hit-main`);
		if(!el){ return; }
		el.focus({ preventScroll: true });
		revealInScroller(el, scrollRef.current.parentElement);
	}, [active]);	// eslint-disable-line react-hooks/exhaustive-deps

	const fit = (isFlat, isLong)=>{ const r = rowRoom(room.list, { flat: isFlat, long: isLong, longLabels: isUiLongLabels(), secs }); return r ? ` is-tight${r === 'narrow' ? ' is-narrow' : ''}` : ''; };
	const renderRow = (row, i, withDate)=>{
		const key = `${epoch}:${i}`;
		return (
			<HitRow key={key} row={row} i={i} dayGrain={dayGrain} badge={badge ? badge.text(row) || '' : ''} withDate={withDate} secs={secs} school={school} vocab={vocab} goBtn={!beside || over}
				current={!!(picked && picked.epoch === epoch && picked.i === i)} expanded={openKey === key} explain={openKey === key ? explainMap[key] : undefined} frozenLeaves={frozenLeaves}
				onToggle={toggle} onPick={pick} />
		);
	};
	const cancelledAt = cancelled && cancelled.at ? `${cancelled.at}` : '';
	// 有跨到后天以后的(七政、印度、天星一段能连几天),起止那一列放宽,整页对齐
	const longSpan = look === 'days' && rows.some((r)=>/日/.test(rowSpanText(r, dayGrain).to.replace('次日', '')));
	const sortItems = [
		{ key: 'time', label: '从早到晚' }, { key: 'late', label: '从晚到早' },
		{ key: 'long', label: dayGrain ? '天数从多到少' : '时长从长到短' }, { key: 'short', label: dayGrain ? '天数从少到多' : '时长从短到长' },
		...(badge ? [{ key: 'badge', label: badge.together || '按盘面排' }] : []),
	];
	const ready = !scanning && found > 0;
	return (
		<section className={`zr-answer${stale ? ' is-stale' : ''}`} aria-label={vocab.resultTitle} aria-busy={!!scanning}>
			<header className="zr-answer-head">
				<XQButton size="small" onClick={onBack} disabled={!!scanning}>← 返回条件</XQButton>
				<h3>{vocab.resultTitle}</h3>
				{scanning ? <span role="status" className="zr-cap">{progress ? scanProgressText(progress) : '扫描中…'}</span> : null}
				{scanning ? <XQButton size="small" onClick={onCancelScan}>取消</XQButton> : null}
				<span className="zr-push">
					{!scanning && results ? (cancelled ? (
						<span role="status" className="zr-cap is-warn horosa-zeri-cancelled">
							<span>{[cancelled.broke ? '中途断了' : (cancelled.running ? '存下时还没搜完' : '已取消'), cancelledAt ? `只扫到 ${cancelledAt}` : ''].filter(Boolean).join(' · ')}</span><span>{found ? vocab.partText(found) : '此前没有命中'}</span>
						</span>
					) : (
						<span role="status" className="zr-cap"><span>{vocab.countText(found)}</span>{truncated ? <span>已达上限截断，请缩小时间段</span> : null}{found ? <span>{vocab.pickHint}</span> : null}</span>
					)) : null}
					{ready && big ? (
						<XQSegmented size="small" name={`zr-look-${school.key}`} aria-label={vocab.resultTitle} value={look} options={[{ value: 'table', label: '表格' }, { value: 'days', label: '按天' }, { value: 'compare', label: '对照' }]} onChange={(e)=>setLook(e.target.value)} />
					) : null}
					{ready && found > 1 && look !== 'table' ? (
						<XQDropdown trigger={['click']} menu={{ selectedKeys: [sort], items: sortItems, onClick: ({ key })=>setSort(key) }}>
							<XQButton size="small" aria-label={`排序：${sortItems.find((x)=>x.key === sort).label}`}>{sortItems.find((x)=>x.key === sort).label}<XQToggleCaret open={false} /></XQButton>
						</XQDropdown>
					) : null}
					{ready ? <XQButton size="small" onClick={onCalendar} disabled={!!stale} title={stale ? '条件改过了，先重新搜一次再存' : '存成日历文件，双击就能加进系统日历或手机日历'}>存进日历</XQButton> : null}
					{ready ? <XQButton size="small" onClick={onCsv} title="把结果表存成 CSV(表格软件可打开)">导出 CSV</XQButton> : null}
					{ready && onReport ? (
						<XQDropdown trigger={['click']} placement="bottomRight" menu={{ items: [{ key: 'pdf', label: '存 PDF' }, { key: 'word', label: '存 Word' }], onClick: ({ key })=>onReport(key) }}>
							<XQButton size="small" aria-haspopup="menu" title="条件、入选时刻与选中时刻的盘排成一份报告">导出报告<XQToggleCaret open={false} /></XQButton>
						</XQDropdown>
					) : null}
				</span>
			</header>
			{scanning ? <div className="zr-progress" role="progressbar" aria-label="扫描中" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(scanProgressPct(progress))}><i style={{ width: `${scanProgressPct(progress)}%` }} /></div> : null}
			{!scanning && scanErr ? <p className="zr-cap is-bad" role="alert">{scanErr}</p> : null}
			{stale ? (
				<div className="zr-stale" role="status">{vocab.staleText}{staleNote ? <p className="horosa-zeri-stale-calibre">{staleNote}</p> : null}</div>
			) : null}
			<div className={`zr-answer-body${beside && !over ? ' has-dock' : ''}`} ref={setBody}>
				<div className={`zr-answer-scroll is-${look}`} ref={scrollRef} onMouseOver={onPeek} onFocus={onPeek} onMouseLeave={()=>{ if(hovering){ setHovering(false); } }} onKeyDown={onKeys}>
					{!scanning && !found && !scanErr ? (
						<div className="zr-none">
							<p>{results ? (cancelled ? '已取消，取消之前没有命中。' : vocab.emptyResult) : null}</p>
							{big && results && !cancelled ? <XQButton size="small" disabled={!canRun} onClick={()=>onExtend(dayGrain ? 91 : 30)}>{dayGrain ? '往后再找三个月' : '往后再找 30 天'}</XQButton> : null}
						</div>
					) : null}
					{found && look === 'days' ? <ZeriCalendarBand startDate={cfg.startDate} endDate={cfg.endDate} levels={levels} onPickDay={pickDay} /> : null}
					{found && look === 'table' ? (
						<ZeriHitTable rows={ordered} epoch={epoch} dayGrain={dayGrain} badge={badge} school={school} vocab={vocab} sort={sort} onSort={setSort} openKey={openKey} explainMap={explainMap} leaves={frozenLeaves}
							picked={picked} onToggle={toggle} onPick={pick} onEnlarge={onEnlarge} tight={room.list > 0 && room.list < (badge ? 800 : 690)} />
					) : null}
					{found && look === 'compare' ? (
						<ZeriCompareTable rows={ordered} epoch={epoch} dayGrain={dayGrain} badge={badge} school={school} vocab={vocab} leaves={frozenLeaves}
							explainMap={explainMap} onNeed={load} onPick={pick} picked={picked} />
					) : null}
					{found && look === 'days' ? (flat
						? <div className={`zr-days is-flat${secs ? ' is-secs' : ''}${fit(true, false)}`}>{flat.map(({ row, i })=>renderRow(row, i, true))}</div>
						: (
							<div className={`zr-days${longSpan && !dayGrain ? ' is-long' : ''}${secs ? ' is-secs' : ''}${fit(false, longSpan && !dayGrain)}`}>
								{groups.map((g, k)=>{
									const prev = k ? groups[k - 1] : null;
									const newMonth = !prev || prev.month !== g.month || prev.year !== g.year;
									return (
										<React.Fragment key={g.date}>
											{newMonth ? <h3 className="zr-month-head">{monthTitle(g.year, g.month, true)}</h3> : null}
											<div className="zr-dayrow" data-jdn={g.jdn}>
												<div className="zr-daycell">
													<b>{g.day}</b>
													<span>{g.weekday}</span>
													<small>{g.lunar ? <span>{g.lunar}</span> : null}<span>{`${g.ganzhi}日`}</span></small>
												</div>
												<div className="zr-dayhits">{g.rows.map(({ row, i })=>renderRow(row, i, false))}</div>
											</div>
										</React.Fragment>
									);
								})}
							</div>
						)) : null}
				</div>
				{beside && (!over || hovering) ? (
					<div className={`zr-dock-slot${over ? ' is-over' : ''}`}>
						<ZeriChartDock school={school} peek={peek} rows={rows} epoch={epoch} dayGrain={dayGrain} vocab={vocab} panProps={panProps} page={panPage} leaves={frozenLeaves} explainMap={explainMap}
							onNeed={load} onPick={pick} onEnlarge={onEnlarge} />
					</div>
				) : null}
			</div>
		</section>
	);
}
