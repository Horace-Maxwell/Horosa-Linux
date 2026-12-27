// 结果的「对照」看法:一行一个时辰、一列一个条件,格里写这一刻实际是什么;不合的(「或者」里没用上的那条)淡一档并写明。
// 读数逐行取:滚到哪里取到哪里,同时最多 4 行。
import React, { useEffect, useRef } from 'react';
import { conditionNodes } from './conditionSummaryDisplay';
import { readingNodes } from './zeriExplainActual';
import { durationText, rowSpanText, monthDayOf, weekdayOfJdn } from './zeriResultModel';
import { useUiScriptMode, isUiPhraseMode } from '../../utils/uiEnglish';
import { civilJdnOfDateStr, datePartOf } from '../../utils/dateStrSafe';
import { NotMark } from './zeriGateWords';

const AT_ONCE = 4;

// 判读树的叶子按先序排开,与条件的列一一对应;「取反」套着的那一层并进叶子
export function explainLeaves(tree){
	const out = [];
	const walk = (node, not, pass)=>{
		if(!node){ return; }
		const kids = node.children || [];
		if(node.kind !== 'group'){ out.push({ node, not, pass: pass === undefined ? !!node.pass : pass }); return; }
		if(node.op === 'not' && kids.length === 1){ walk(kids[0], !not, !!node.pass); return; }
		kids.forEach((k)=>walk(k, false));
	};
	walk(tree, false);
	return out;
}

export default function ZeriCompareTable({ rows, epoch, dayGrain, badge, school, vocab, leaves, explainMap, onNeed, onPick, picked }){
	useUiScriptMode();
	const bodyRef = useRef(null);
	const need = useRef(onNeed);
	need.current = onNeed;
	const seen = useRef(new Set());
	const busy = Object.keys(explainMap).filter((k)=>explainMap[k].loading).length;
	const pump = ()=>{
		let left = AT_ONCE - Object.keys(explainMap).filter((k)=>explainMap[k].loading).length;
		rows.forEach(({ row, i })=>{
			if(left > 0 && seen.current.has(i) && !explainMap[`${epoch}:${i}`]){ left -= 1; need.current(row, i); }
		});
	};
	const pumpRef = useRef(pump);
	pumpRef.current = pump;
	useEffect(()=>{
		const body = bodyRef.current;
		if(!body){ return undefined; }
		const trs = Array.from(body.querySelectorAll('tr'));
		if(typeof IntersectionObserver === 'undefined'){
			trs.slice(0, 20).forEach((tr)=>seen.current.add(Number(tr.dataset.row)));
			pumpRef.current();
			return undefined;
		}
		const io = new IntersectionObserver((list)=>{
			list.forEach((x)=>{ const i = Number(x.target.dataset.row); if(x.isIntersecting){ seen.current.add(i); }else{ seen.current.delete(i); } });
			pumpRef.current();
		}, { root: body.closest('.zr-answer-scroll'), rootMargin: '240px 0px' });
		trs.forEach((tr)=>io.observe(tr));
		return ()=>io.disconnect();
	}, [rows, epoch]);
	useEffect(()=>{ pumpRef.current(); }, [busy]);

	const first = rows.map(({ i })=>explainMap[`${epoch}:${i}`]).find((x)=>x && x.tree);
	const shape = first ? explainLeaves(first.tree) : [];
	return (
		<table className="zr-compare">
			<thead>
				<tr>
					<th scope="col" className="is-when">{dayGrain ? '日子' : '时间'}</th>
					<th scope="col">{dayGrain ? '天数' : '时长'}</th>
					{badge ? <th scope="col">{badge.header}</th> : null}
					{leaves.map((ui, k)=>(
						<th key={k} scope="col" className="is-cond">
							{ui.negate || (shape[k] && shape[k].not) ? <NotMark /> : null}{conditionNodes(school, ui)}
						</th>
					))}
				</tr>
			</thead>
			<tbody ref={bodyRef}>
				{rows.map(({ row, i })=>{
					const ex = explainMap[`${epoch}:${i}`];
					const got = ex && ex.tree ? explainLeaves(ex.tree) : null;
					const date = datePartOf(row.start);
					const jdn = civilJdnOfDateStr(date);
					const span = rowSpanText(row, dayGrain);
					const current = !!(picked && picked.epoch === epoch && picked.i === i);
					return (
						<tr key={i} data-row={i} className={current ? 'is-current' : undefined} aria-current={current ? 'true' : undefined}>
							<th scope="row" className="is-when">
								<button type="button" className="zr-hit-main" onClick={()=>onPick(row, i, 'start')} title={vocab.board}>
									<b>{monthDayOf(date)}</b> <span>{Number.isFinite(jdn) ? weekdayOfJdn(jdn) : ''}</span>
									<small>{dayGrain ? (span.to ? `到 ${span.to}` : '') : `${span.from} – ${span.to}`}</small>
								</button>
							</th>
							<td className="is-dur">{durationText(row, dayGrain)}</td>
							{badge ? <td className="is-badge">{badge.text(row) || ''}</td> : null}
							{ex && ex.err ? <td colSpan={leaves.length || 1} className="zr-problem">{ex.err}</td> : leaves.map((ui, k)=>{
								const g = got && got[k];
								return (
									<td key={k} className={g ? (g.pass ? 'is-ok' : 'is-no') : 'is-wait'}>
										{g ? <>{readingNodes(school, ui, g.node.actual, isUiPhraseMode(), g.node.seen)}{g.pass ? null : <small role="img" aria-label="不符合">✗</small>}</> : <span aria-hidden="true">…</span>}
									</td>
								);
							})}
						</tr>
					);
				})}
			</tbody>
		</table>
	);
}
