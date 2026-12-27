// 灵签右栏:整本签谱(可搜、可按签等筛)与存过的签。点一条 = 翻看,不动已经求得的那支。
import React, { useMemo, useState } from 'react';
import { XQInput as Input, XQSelect as Select } from '../xq-ui';
import { rareSafeText } from '../../utils/rareChars';
import { matchesUserQuery, SCRIPT_KEEP_CLASS } from '../../utils/scriptMode';
import { userNameClass } from '../../utils/uiEnglish';
import { listLocalCases } from '../../utils/localcases';
import { datePartOf } from '../../utils/dateStrSafe';
import { lingqianOrdinal, lingqianSetLabel } from './lingqianSnapshot';

const Option = Select.Option;
const haystack = (g)=>[g.no, lingqianOrdinal(g.no), g.story, ...(g.verse || [])].filter(Boolean).join(' ');

export function LotIndex({ set, current, shown, onPick }){
	const [q, setQ] = useState('');
	const [grade, setGrade] = useState('');
	const grades = useMemo(()=>{
		const n = {};
		set.signs.forEach((g)=>{ if(g.grade){ n[g.grade] = (n[g.grade] || 0) + 1; } });
		return Object.keys(n).map((k)=>({ k, n: n[k] })).sort((a, b)=>b.n - a.n);
	}, [set]);
	const active = grades.some((g)=>g.k === grade) ? grade : '';
	const word = q.trim();
	const rows = useMemo(()=>set.signs.filter((g)=>(!active || g.grade === active)
		&& (!word || `${g.no}` === word || matchesUserQuery(haystack(g), word, { anyScript: true }))), [set, active, word]);
	return (
		<div className="xq-index">
			<div className="xq-index-tools">
				<Input size="small" allowClear value={q} onChange={(e)=>setQ(e.target.value)} placeholder="找签号、签题或诗句" aria-label="在这本签谱里找" />
				{grades.length > 1 ? (
					<Select size="small" value={active} onChange={setGrade} style={{ width: 104 }} dropdownMatchSelectWidth={false} aria-label="签等">
						<Option value="">全部签等</Option>
						{grades.map((g)=><Option key={g.k} value={g.k}><span data-horosa-i18n="lqgrade cnyibu">{g.k}</span></Option>)}
					</Select>
				) : null}
			</div>
			{rows.length ? (
				<ul className="xq-index-list">
					{rows.map((g)=>(
						<li key={g.no}>
							<button type="button" aria-current={current === g.no ? 'true' : undefined} onClick={()=>onPick(g.no)} title={lingqianOrdinal(g.no)}>
								<span className="xq-index-no">{g.no}</span>
								<span className={`xq-index-main ${SCRIPT_KEEP_CLASS}`}>{rareSafeText(shown(g.verse[0] || g.story || ''))}</span>
								<span className="xq-index-side" data-horosa-i18n="lqgrade cnyibu">{g.grade || ''}</span>
								{g.story ? <span className={`xq-index-sub ${SCRIPT_KEEP_CLASS}`}>{rareSafeText(shown(g.story))}</span> : null}
							</button>
						</li>
					))}
				</ul>
			) : <div className="xq-index-empty">没有这样的签</div>}
		</div>
	);
}

const lotOf = (rec)=>{
	const p = rec && rec.payload && typeof rec.payload === 'object' ? rec.payload : {};
	return { set: p.set, no: p.no };
};
export function SavedLots({ onOpen }){
	const rows = listLocalCases({}).filter((r)=>r.caseType === 'lingqian' && lotOf(r).no);
	if(!rows.length){ return <div className="xq-index-empty">还没有存过的签</div>; }
	return (
		<ul className="xq-index-list">
			{rows.map((r)=>{
				const lot = lotOf(r);
				return (
					<li key={r.cid}>
						<button type="button" onClick={()=>onOpen(r)}>
							<span className="xq-index-no">{lot.no}</span>
							<span className={`xq-index-main ${userNameClass(r.event) || ''}`}>{r.event || '没写所问之事'}</span>
							<span className="xq-index-side">{datePartOf(r.divTime)}</span>
							<span className="xq-index-sub">{lingqianSetLabel(lot.set)}</span>
						</button>
					</li>
				);
			})}
		</ul>
	);
}
