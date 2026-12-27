// 结果表:一行一段。点开始 / 结束就以那一刻起盘,「详情」展开逐条判读,「盘」弹出概览浮窗;表头点了换排序。鼠标停在哪一行,右边那一格就画那一刻的盘(ZeriChartDock)。
import { pressable } from '../../utils/pressable';   // 整行可点;键盘走行里「开始」那个按钮
import React from 'react';
import { XQButton } from '../xq-ui';
import { XQToggleCaret } from '../xq-icons';
import ZeriRowBadge from './ZeriRowBadge';
import ZeriExplain from './zeriExplainView';
import { durationText, rowOpen } from './zeriResultModel';
import { useUiScriptMode } from '../../utils/uiEnglish';
import { datePartOf } from '../../utils/dateStrSafe';

// 头或尾正好是所找范围的边:真正的起止还在外面
export const OPEN_START = '从所找时间的开头就已经符合，实际开始得更早';
export const OPEN_END = '到所找时间的末尾还符合，实际结束得更晚';

const When = React.memo(function When({ text, open, note, label, now, onClick }){
	const date = datePartOf(text);
	const time = text.slice(date.length).trim();
	return (
		<button type="button" className={`zr-when${open ? ' is-open' : ''}`} title={open ? note : label} aria-label={`${text}，${label}`} onClick={onClick}>
			<span>{date}{open && !time ? '…' : null}</span>{time ? <b>{time}{open ? <i aria-hidden="true">…</i> : null}</b> : null}
			{now ? <em className="zr-now">当前盘</em> : null}
		</button>
	);
});

const Row = React.memo(function Row({ row, i, dayGrain, vocab, badge, current, expanded, explain, leaves, school, onToggle, onPick, onEnlarge }){
	useUiScriptMode();
	return (
		<div className={`zr-tr-wrap${current ? ' is-current' : ''}${expanded ? ' is-open' : ''}`} data-row={i} role="rowgroup">
			<div className="zr-tr" role="row" aria-current={current ? 'true' : undefined} {...pressable((e)=>{ if(!e.target.closest('button')){ onPick(row, i, 'start'); } }, { role: false, tabIndex: false })}>
				<span role="cell" className="is-no">{i + 1}</span>
				<span role="cell"><When text={`${row.start}`} open={row.openStart} note={OPEN_START} label={vocab.startTitle} now={current && current !== 'end'} onClick={()=>onPick(row, i, 'start')} /></span>
				<span role="cell"><When text={`${row.end || row.start}`} open={row.openEnd} note={OPEN_END} label={vocab.endTitle} now={current === 'end'} onClick={()=>onPick(row, i, 'end')} /></span>
				<span role="cell" className="is-dur">{rowOpen(row) && !dayGrain ? <em>至少 </em> : null}{durationText(row, dayGrain)}</span>
				{badge === null ? null : <span role="cell" className="is-badge"><ZeriRowBadge text={badge} /></span>}
				<span role="cell" className="is-more"><XQButton size="small" className="zr-hit-main zr-more" aria-expanded={expanded} onClick={()=>onToggle(row, i)}>{expanded ? '收起' : '详情'}<XQToggleCaret open={expanded} /></XQButton></span>
				<span role="cell" className="is-more"><XQButton size="small" onClick={()=>onEnlarge(row)}>{vocab.previewButton}</XQButton></span>
			</div>
			{expanded ? <div className="zr-explain"><ZeriExplain explain={explain} leaves={leaves} school={school} /></div> : null}
		</div>
	);
});

function Head({ children, on, dir, onClick, sortTitle, className, arrowOnly }){
	return (
		<span role="columnheader" className={className} aria-sort={on ? (dir === 'up' ? 'ascending' : 'descending') : undefined}>
			{arrowOnly || !onClick ? children : null}
			{onClick ? <button type="button" className={`${on ? 'is-on' : ''}${arrowOnly ? ' is-arrow' : ''}`.trim() || undefined} aria-label={arrowOnly ? sortTitle : undefined} title={sortTitle} onClick={onClick}>{arrowOnly ? null : children}<i aria-hidden="true">{on ? (dir === 'up' ? '↑' : '↓') : '↕'}</i></button> : null}
		</span>
	);
}

export default function ZeriHitTable({ rows, epoch, dayGrain, badge, school, vocab, sort, onSort, openKey, explainMap, leaves, picked, onToggle, onPick, onEnlarge, tight }){
	useUiScriptMode();
	const byTime = sort === 'time' || sort === 'late';
	const byLong = sort === 'long' || sort === 'short';
	return (
		<div className={`zr-table${badge ? ' has-badge' : ''}${dayGrain ? ' is-days' : ''}${tight ? ' is-tight' : ''}`} role="table" aria-label={vocab.resultTitle} aria-rowcount={rows.length + 1}>
			<div className="zr-tr is-head" role="row">
				<Head className="is-no">#</Head>
				<Head arrowOnly on={byTime} dir={sort === 'time' ? 'up' : 'down'} sortTitle="按时间先后排" onClick={()=>onSort(sort === 'time' ? 'late' : 'time')}>{vocab.startHeader}</Head>
				<Head>{vocab.endHeader}</Head>
				<Head className="is-dur" on={byLong} dir={sort === 'short' ? 'up' : 'down'} sortTitle="按长短排" onClick={()=>onSort(sort === 'long' ? 'short' : 'long')}>{dayGrain ? '天数' : '时长'}</Head>
				{badge ? <Head className="is-badge" on={sort === 'badge'} dir="up" sortTitle="按这一列排" onClick={()=>onSort('badge')}>{badge.header}</Head> : null}
				<Head className="is-more">详情</Head>
				<Head className="is-more">{vocab.previewHeader}</Head>
			</div>
			{rows.map(({ row, i })=>{
				const key = `${epoch}:${i}`;
				const now = !!(picked && picked.epoch === epoch && picked.i === i);
				return (
					<Row key={key} row={row} i={i} dayGrain={dayGrain} vocab={vocab} badge={badge ? badge.text(row) || '' : null} school={school} leaves={leaves}
						current={now ? (picked.which === 'end' ? 'end' : 'start') : ''} expanded={openKey === key} explain={openKey === key ? explainMap[key] : undefined} onToggle={onToggle} onPick={onPick} onEnlarge={onEnlarge} />
				);
			})}
		</div>
	);
}
