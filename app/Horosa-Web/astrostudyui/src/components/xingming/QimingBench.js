// 起名的工作台:先挑名的字数、三才与想要的五行,左边是四格全吉的笔画组合,右边按笔画挑字;选齐了就在右栏看这个名。
import React from 'react';
import { XQButton as Button, XQSegmented } from '../xq-ui';
import XQIcon from '../xq-icons';
import { SCRIPT_KEEP_CLASS } from '../../utils/scriptMode';
import useBoxWidth from '../../utils/useBoxWidth';
import { charsWithStrokes, strokeBreakdown, defaultTrad, GE_LABEL } from './core/xingmingEngine';
import { SancaiEls, gradeClass, useStrokeText } from './XingMingBoard';

const FOUR = ['ren', 'di', 'wai', 'zong'];
export const WX_LIST = ['木', '火', '土', '金', '水'];
// 部首本身就是「木火土金水」这五个字的:挑字时排在前面。只看部首,不推字义
export const radicalWx = (ch)=>{ const b = strokeBreakdown(defaultTrad(ch, 'given')); return b && b.kind === 'radical' && WX_LIST.indexOf(b.radical) >= 0 ? b.radical : ''; };
// 人格或地格的数带着想要的五行
export const comboHasWx = (c, wx)=>!wx || c.sancai.ren === wx || c.sancai.di === wx;

// 三才不落凶的在前,同类里能挑的字多的在前(笔画太少太多的组合没几个字可用)
export function rankCombos(list){
	const room = (c)=>Math.min(...c.given.map((n)=>charsWithStrokes(n).length));
	return list.map((c, i)=>({ c, i, r: room(c) })).sort((x, y)=>(Number(y.c.sancaiOk) - Number(x.c.sancaiOk)) || (y.r - x.r) || (x.i - y.i)).map((x)=>x.c);
}

function CharGroup({ list, value, onPick }){
	return (
		<div className={`horosa-xingming-chips ${SCRIPT_KEEP_CLASS}`}>
			{list.map((ch)=><button type="button" key={ch} className={`horosa-xingming-chip${value === ch ? ' is-active' : ''}`} aria-pressed={value === ch} onClick={()=>onPick(ch)}>{ch}</button>)}
		</div>
	);
}

function CharPicker({ title, n, wx, value, onPick }){
	const all = charsWithStrokes(n);
	const first = wx ? all.filter((c)=>radicalWx(c) === wx) : [];
	const rest = first.length ? all.filter((c)=>first.indexOf(c) < 0) : all;
	return (
		<section className="horosa-xingming-picker">
			<h4>{title}</h4>
			{first.length ? <><div className="horosa-xingming-picker-sub">{`部首是${wx}的字`}</div><CharGroup list={first} value={value} onPick={onPick} /><div className="horosa-xingming-picker-sub">其余的字</div></> : null}
			<CharGroup list={rest} value={value} onPick={onPick} />
		</section>
	);
}

// 一个字一格:姓已定,名的格子等着填;字照原样写,不随界面换字
function Slot({ ch, state, note }){
	return <span className={`horosa-xingming-slot${state}`}><b className={SCRIPT_KEEP_CLASS}>{ch}</b><small>{note}</small></span>;
}

export default function QimingBench({ surname, surnameStrokes, list, total, sel, selIndex, pickLen, pickSancai, wx, a, b, inCands, emptyText, onLen, onSancai, onWx, onRow, onChar, onStar }){
	const [box, w] = useBoxWidth();
	const strokes = useStrokeText();
	const picked = pickLen === 1 ? a : (a && b ? `${a}${b}` : '');
	const slot = (ch, i)=><Slot key={`g${i}`} ch={ch} state={ch ? ' is-filled' : ''} note={sel ? strokes(sel.given[i]) : ''} />;
	return (
		<div className={w && w < 480 ? 'horosa-xingming-bench is-narrow' : 'horosa-xingming-bench'} ref={box}>
			<div className="horosa-xingming-filters">
				<div className="horosa-xingming-filter"><span>名的字数</span>
					<XQSegmented value={String(pickLen)} aria-label="名的字数" onChange={(e)=>onLen(Number(e.target.value))} options={[{ label: '单名', value: '1' }, { label: '双名', value: '2' }]} />
				</div>
				<div className="horosa-xingming-filter"><span>三才</span>
					<XQSegmented value={pickSancai} aria-label="三才" onChange={(e)=>onSancai(e.target.value)} options={[{ label: '不限', value: 'any' }, { label: '不落凶', value: 'noXiong' }]} />
				</div>
				<div className="horosa-xingming-filter"><span>想要的五行</span>
					<XQSegmented value={wx} aria-label="想要的五行" onChange={(e)=>onWx(e.target.value)} options={[{ label: '不限', value: '' }, ...WX_LIST.map((w)=>({ label: w, value: w }))]} />
				</div>
			</div>
			<div className="horosa-xingming-slots">
				{Array.from(surname).map((ch, i)=><Slot key={`s${i}`} ch={ch} state=" is-surname" note={strokes(surnameStrokes[i])} />)}
				{slot(a, 0)}{pickLen === 2 ? slot(b, 1) : null}
				<Button className={`horosa-xingming-star${inCands ? ' is-on' : ''}`} disabled={!picked} aria-pressed={inCands} title={inCands ? '再点一下移出候选' : undefined} onClick={()=>onStar(picked)}>
					<XQIcon name="star" /><span>{inCands ? '已在候选' : '加入候选'}</span>
				</Button>
			</div>
			{list.length ? (
				<div className="horosa-xingming-pick">
					<div className="horosa-xingming-combos" role="group" aria-label="笔画组合">
						<h4>{`四格全吉的笔画 ${total} 种`}</h4>
						<p className="horosa-xingming-quiet">{wx ? `只列人格或地格带${wx}的，能挑的字多的在前` : '三才不落凶、能挑的字多的在前'}</p>
						{list.map((c, i)=>(
							<button type="button" key={c.given.join('-')} className="horosa-xingming-combo" aria-pressed={i === selIndex} onClick={()=>onRow(i)}>
								<strong>{c.given.join(' + ')}</strong>
								<span className="horosa-xingming-combo-sc"><SancaiEls sc={c.sancai} /><b className={gradeClass(c.sancaiOk ? 'ji' : 'xiong')}>{c.sancaiOk ? '三才不落凶' : '三才有凶'}</b></span>
								<span className="horosa-xingming-combo-ge">{FOUR.map((k)=><span key={k}><span>{GE_LABEL[k]}</span> <span>{c.wuge[k]}</span></span>)}</span>
							</button>
						))}
						{total > list.length ? <p className="horosa-xingming-quiet">{`只列前 ${list.length} 种`}</p> : null}
					</div>
					<div className="horosa-xingming-chars-col">
						{sel ? <>
							<CharPicker title={`第一字 ${sel.given[0]} 画`} n={sel.given[0]} wx={wx} value={a} onPick={(ch)=>onChar('a', ch)} />
							{pickLen === 2 ? <CharPicker title={`第二字 ${sel.given[1]} 画`} n={sel.given[1]} wx={wx} value={b} onPick={(ch)=>onChar('b', ch)} /> : null}
							<p className="horosa-xingming-quiet">笔画按繁体、康熙字典数</p>
						</> : <p className="horosa-xingming-prompt">还没选笔画</p>}
					</div>
				</div>
			) : <div className="horosa-xingming-prompt" role="status">{emptyText}</div>}
		</div>
	);
}
