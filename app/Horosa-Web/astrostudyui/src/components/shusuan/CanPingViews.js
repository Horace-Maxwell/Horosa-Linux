// 邵子参评数 · 中栏(要目、四柱、本命顺逆两条、大运流年总表,一页铺完)与右栏细目。数全由 CanPingMain.getModel 算好,这里只画。
import React from 'react';
import { Stage, Facts, Grid, PillarGrid, Sec, Strip, Verse, VerseActs, VerseCell, thisYear } from './StageParts';
import LuckTable from './LuckTable';

const EMPTY = '（空条·主贫贱夭折/灾咎）';
const methodName = (r)=>(r.method === 'gu' ? '古法（八字日支）' : '明法（月支反向）');
const kindName = (r)=>(r.kindMain === 'female' ? '女命' : '男命');

// 大运怎么起的(随排法档实变)。baziSourced = 与八字盘同源:起运、年份逐字相同
function dayunNote(r){
	const q = r.qiyunDetail;
	const parts = [
		r.dayunRule === 'baziStyle' ? `八字大运法·${r.dayunForward ? '顺行' : '逆行'}` : '命宫顺行',
		r.baziSourced ? '与八字盘同源' : '',
		!r.baziSourced && q && q.usable ? (q.months ? `起运 ${q.years} 岁 ${q.months} 个月` : `起运 ${q.years} 岁`) : '',
		`行运自 ${r.qiyunAge} 岁起`,
	].filter(Boolean);
	return parts.map((x, i)=><React.Fragment key={x}>{i ? ' · ' : null}<span>{x}</span></React.Fragment>);
}

// ── 总表:九步大运各一段(起运前、末运之后各自成段),一岁一行到 120 岁;每一行就是当年顺、逆两条 ──
const YEAR_COLS = [{ k: 'age', label: '岁', num: true }, { k: 'year', label: '年', num: true }, { k: 'gz', label: '干支' }, { k: 'no1', label: '顺', num: true }, { k: 'shun', label: '岁运' }, { k: 'no2', label: '逆', num: true }, { k: 'ni', label: '岁运' }];
const STEP_COLS = [{ k: 'lead' }, { k: 'no1', num: true }, { k: 'shun' }, { k: 'no2', num: true }, { k: 'ni' }, { k: 'text' }];
const VerseOr = ({ text })=>(text ? <Verse text={text} /> : <span className="shus-quiet">空条</span>);
const pairCells = (v)=>({ no1: v.numShun, shun: <VerseOr text={v.textShun} />, no2: v.numNi, ni: <VerseOr text={v.textNi} /> });

// 一条的细目:两句放大,下面写怎么起的
function CanPingMore({ r, v, info, facts }){
	return (
		<>
			<div className="shus-pairmore">
				{[['顺', v.numShun, v.textShun], ['逆', v.numNi, v.textNi]].map(([k, no, text])=>(
					<div key={k}>
						<div className="shus-pair-head"><span>{k}</span><b>{no}</b></div>
						{text ? <p className="shus-yao-verse"><Verse text={text} /></p> : <p className="shus-yao-verse is-missing">{EMPTY}</p>}
						<VerseActs item={{ no: `${r.element}部 ${no}`, text, source: 'canping' }} />
					</div>
				))}
			</div>
			<Facts wide rows={[...facts, ['顺数', info.shun], ['逆数', info.ni], ['子上轮', info.ziRound]]} />
		</>
	);
}

// 分段:每步大运管的岁数;年表里的「大运支」随段写在小标题上
function luckSteps(r, rows){
	const last = r.dayun[r.dayun.length - 1];
	const end = rows.length ? rows[rows.length - 1].age : (last ? last.ageEnd : 0);
	const first = r.dayun[0];
	return [
		first && first.ageStart > 1 ? { id: 'pre', from: 1, to: first.ageStart - 1, gz: first.ganzi || first.branch, borrow: '还没起运，大运支先用第一步的。' } : null,
		...r.dayun.map((d)=>({ id: `${d.index}`, from: d.ageStart, to: d.ageEnd, gz: (r.baziSourced && d.ganzi) || d.branch, d })),
		last && end > last.ageEnd ? { id: 'post', from: last.ageEnd + 1, to: end, gz: last.ganzi || last.branch, borrow: '九步走完，大运支沿用最后一步的。' } : null,
	].filter(Boolean);
}
const spanOf = (a, b)=><span className="shus-num">{`${a}–${b} 岁`}</span>;

function CanPingTable({ m }){
	const { r, series } = m;
	const groups = React.useMemo(()=>{
		const now = thisYear();
		const rows = ((series && series.rows) || []).filter((x)=>x.year);
		return luckSteps(r, rows).map((x)=>{
			const list = rows.filter((y)=>y.age >= x.from && y.age <= x.to);
			const y0 = (x.d && x.d.startYear) || (list[0] && list[0].year);
			const y1 = (x.d && x.d.endYear) || (list.length && list[list.length - 1].year);
			const v = x.d ? x.d.verses || {} : null;
			return {
				id: x.id, jump: `${x.from}–${x.to}`, now: list.some((y)=>y.year === now), since: y0,
				cells: {
					lead: <><b>{x.gz}</b><span className="shus-lead-age">{spanOf(x.from, x.to)}</span>{y0 && y1 ? <span className="shus-lead-year shus-num">{`${y0}–${y1}`}</span> : null}</>,
					...(v ? pairCells(v) : { text: x.borrow }),
				},
				detail: v ? ()=><CanPingMore r={r} v={v} info={x.d} facts={[['大运', x.gz], ['日宫支', r.dayPalaceBranch]]} /> : null,
				rows: list.map((y)=>({
					id: y.age, now: y.year === now,
					cells: { age: y.age, year: y.year, gz: y.ganzhi, ...pairCells(y.verses) },
					detail: ()=><CanPingMore r={r} v={y.verses} info={y} facts={[['太岁', y.taisuiBranch], ['大运', y.dayunBranch]]} />,
				})),
			};
		});
	}, [r, series]);
	const dated = groups.some((g)=>g.rows.length);
	return (
		<LuckTable kind="canping" label="大运流年" cols={YEAR_COLS} stepCols={STEP_COLS} groups={groups}
			note={<><p>{dayunNote(r)}</p><p>太岁替日支，大运替时支，照本命的算法再起一次。</p>{dated ? null : <p>没有出生年份，流年不能列全</p>}</>} />
	);
}

export function CanPingCenter({ m }){
	const { r } = m;
	const bv = r.benming.verses;
	const fp = r.fourPillars;
	const verse = (id, head, no, text)=><VerseCell big key={id} item={{ head, no, text, missing: EMPTY, source: 'canping', acts: !!text }} />;
	return (
		<Stage title="邵子参评数">
			<Strip items={[['年纳音', `${r.element}（${r.partName}）`], ['命造', kindName(r)], ['取法', methodName(r)], ['日宫支', r.dayPalaceBranch], ['命宫', r.mingGong], ['子上轮', r.benming.ziRound]]} />
			<PillarGrid list={[{ label: '年柱', ganzhi: fp.yearGz }, { label: '月支', ganzhi: fp.monthBranch }, { label: '日支', ganzhi: fp.dayBranch }, { label: '时支', ganzhi: fp.hourBranch }]} />
			<Grid cols={2}>
				{verse('shun', '本命 · 顺', `${r.element}部 ${bv.numShun}`, bv.textShun)}
				{verse('ni', '本命 · 逆', `${r.element}部 ${bv.numNi}`, bv.textNi)}
			</Grid>
			<Sec title="大运与流年"><CanPingTable m={m} /></Sec>
		</Stage>
	);
}

export function CanPingDetail({ m }){
	const { r } = m;
	const fp = r.fourPillars;
	return (
		<div className="shus-detail">
			<Sec title="四柱"><Facts rows={[['年柱', fp.yearGz], ['月支', fp.monthBranch], ['日支', fp.dayBranch], ['时支', fp.hourBranch]]} /></Sec>
			<Sec title="纳音 · 取法"><Facts rows={[['年纳音', `${r.element}（${r.partName}）`], ['取法', methodName(r)], ['取哪一层', kindName(r)], ['日宫支', r.dayPalaceBranch], ['命宫', r.mingGong]]} /></Sec>
			<Sec title="起数"><Facts rows={[['顺数', r.benming.shun], ['逆数', r.benming.ni], ['子上轮', r.benming.ziRound], ['本命数·顺', r.benming.verses.numShun], ['本命数·逆', r.benming.verses.numNi]]} /></Sec>
			<Sec title="大运"><p className="shus-sec-note">{dayunNote(r)}</p></Sec>
		</div>
	);
}
