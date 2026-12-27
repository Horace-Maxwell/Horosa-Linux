// 考刻:一行一刻,各刻的六亲条文并排,勾「对 / 不对」,把对得上的那一刻定下来。
// rows:[{ idx, cells:[{ id, topic, no, text, orig }] }];marks / counts 见 kaoke.js
import React from 'react';
import { XQButton } from '../xq-ui';
import { XQTextAction } from '../xq-ui/XQRowAction';
import { Verse, Sec } from './StageParts';
import { KE_LABELS, keClock, keLabel, markKey, markCounts, bestKe } from './kaoke';

function Cell({ school, idx, cell, marks, onMark }){
	const key = markKey(school, idx, cell.id);
	const val = marks[key] || 0;
	const btn = (v, text)=>(
		<button type="button" className={`shus-mark${v > 0 ? ' is-yes' : ' is-no'}${val === v ? ' is-on' : ''}`} aria-pressed={val === v}
			onClick={()=>onMark(key, val === v ? 0 : v)}>{text}</button>
	);
	return (
		<div className={`shus-ke-cell${val === -1 ? ' is-out' : ''}`}>
			{cell.topic ? <span className="shus-ke-topic"><span>{cell.topic}</span>{cell.extra ? <> <span>{cell.extra}</span></> : null}</span> : null}
			<p className="shus-ke-text"><Verse text={cell.text} orig={cell.orig !== false} /></p>
			<div className="shus-ke-mark">{btn(1, '对')}{btn(-1, '不对')}<i>{cell.no}</i></div>
		</div>
	);
}

export default function KaoKePanel({ school, branch, rows, rec, ownIdx, chosen, onChoose, onMark, onFindKe, busy, lead, elsewhere, saved }){
	const marks = rec.marks || {};
	const best = bestKe(marks, school);
	const labels = KE_LABELS[school];
	const showMissing = rows.some((r)=>r.cells.length);
	return (
		<Sec title={<span>{`${branch}时八刻，哪一刻对得上`}</span>} note={lead}>
			<div className="shus-ke-state" role="status">
				{chosen >= 0 ? (
					<>
						<span>现在用的是</span><b>{labels[chosen]}</b><span className="shus-num">{keClock(branch, chosen)}</span>
						<XQTextAction onClick={()=>onChoose(-1)}>改回按出生时间</XQTextAction>
						{saved ? null : <span className="shus-quiet">盘还没存，不会记住</span>}
					</>
				) : (
					<>{ownIdx >= 0 ? <><span>按出生时间算是</span><b>{labels[ownIdx]}</b><span className="shus-num">{keClock(branch, ownIdx)}</span></> : <span>还没定刻</span>}</>
				)}
			</div>
			{elsewhere.length ? (
				<div className="shus-ke-state">
					{elsewhere.map((x)=>(
						<React.Fragment key={x.school}>
							<span>{`${x.name}里定的是${keLabel(x.school, x.idx)}`}</span>
							<XQTextAction onClick={()=>onChoose(x.idx)}>这里也用这一刻</XQTextAction>
						</React.Fragment>
					))}
				</div>
			) : null}
			{!showMissing && !busy ? <p className="shus-quiet">这个时辰，原书没有逐刻写明的条文。</p> : null}
			<div className={`shus-ke-list${busy ? ' is-busy' : ''}`}>
				{rows.map((r)=>{
					const c = markCounts(marks, school, r.idx);
					const on = r.idx === chosen;
					return (
						<div key={r.idx} className={`shus-ke-row${on ? ' is-chosen' : ''}${r.cells.length ? '' : ' is-empty'}`}>
							<div className="shus-ke-name">
								<b>{labels[r.idx]}</b>
								<span className="shus-num">{keClock(branch, r.idx)}</span>
								{r.idx === ownIdx ? <em>出生时间在这一刻</em> : null}
								{c.yes || c.no ? <span className="shus-ke-count"><span>对</span> <b>{c.yes}</b><span>不对</span> <b>{c.no}</b></span> : null}
								{best === r.idx ? <em className="is-best">对得最多</em> : null}
							</div>
							<div className="shus-ke-cells">
								{r.cells.length ? r.cells.map((cell)=><Cell key={cell.id} school={school} idx={r.idx} cell={cell} marks={marks} onMark={onMark} />)
									: <p className="shus-quiet">{showMissing ? '这一刻原书没有条文。' : ''}</p>}
							</div>
							<div className="shus-ke-act">
								{on ? <span className="shus-ke-on">已选用</span> : <XQButton size="small" onClick={()=>onChoose(r.idx)}>用这一刻</XQButton>}
								{onFindKe ? <XQTextAction onClick={()=>onFindKe(r.idx)}>更多条文</XQTextAction> : null}
							</div>
						</div>
					);
				})}
			</div>
		</Sec>
	);
}
