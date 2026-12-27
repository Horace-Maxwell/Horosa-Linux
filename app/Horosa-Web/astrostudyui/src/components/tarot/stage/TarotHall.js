// 开场:一叠牌、一句话、写所问的横线、常用牌阵一排、洗牌。
import React from 'react';
import { XQButton as Button, XQSelect as Select } from '../../xq-ui';
import { HallFan } from './DeckArt';
import SpreadDiagram from './SpreadDiagram';
import { COMMON_SPREADS, SPREAD_SHORT } from './spreadNotes';

const { Option } = Select;
const SHOWN = 6;

/** 摆在外面的几个牌阵:常用的先,不够再按这副牌自己的次序补;现在选着的总在里面 */
export function hallSpreads(allowed, current){
	const list = COMMON_SPREADS.filter((k)=>allowed.indexOf(k) >= 0);
	allowed.forEach((k)=>{ if(list.length < SHOWN && list.indexOf(k) < 0){ list.push(k); } });
	const out = list.slice(0, SHOWN);
	if(out.indexOf(current) < 0 && allowed.indexOf(current) >= 0){ out[out.length - 1] = current; }
	return out;
}

export default function TarotHall({
	question, onQuestion, spreads, allowed, spreadType, onSpread, onMore, actLabel, onAct, blocked,
	sigValue, sigOptions, onSig, links,
}){
	const shown = hallSpreads(allowed, spreadType);
	return (
		<div className="xq-hall trt-hall">
			<div className="xq-hall-inner">
				<HallFan />
				<h2 className="xq-hall-title">想好一件事，再洗牌</h2>
				<input
					className="xq-hall-ask" value={question} onChange={(e)=>onQuestion(e.target.value)}
					onKeyDown={(e)=>{ if(e.key === 'Enter' && !(e.nativeEvent && e.nativeEvent.isComposing) && !blocked){ onAct(); } }}
					placeholder="写下想问的事，不写也可以" aria-label="所问之事" maxLength={200}
				/>
				<div className="trt-hall-spreads" role="radiogroup" aria-label="牌阵">
					{shown.map((k)=>(
						<button key={k} type="button" role="radio" aria-checked={k === spreadType} className="trt-spread-tile" onClick={()=>onSpread(k)}>
							<SpreadDiagram type={k} width={72} height={48} />
							<span>{SPREAD_SHORT[k] || spreads[k].label}</span>
						</button>
					))}
				</div>
				{allowed.length > shown.length ? (
					<button type="button" className="xq-hall-link trt-hall-more" onClick={onMore}><span>全部牌阵</span> <span>{allowed.length}</span></button>
				) : null}
				{sigOptions ? (
					<div className="trt-hall-sig">
						<span>先选一张代表自己的牌</span>
						<Select value={sigValue || undefined} onChange={onSig} placeholder="选一张宫廷牌" aria-label="代表自己的牌">
							{sigOptions.map((o)=><Option key={o.value} value={o.value}>{o.label}</Option>)}
						</Select>
					</div>
				) : null}
				<Button type="primary" className="xq-hall-act" disabled={blocked} onClick={onAct}>{actLabel}</Button>
				<div className="xq-hall-links">
					{links.map((l)=><button key={l.key} type="button" className="xq-hall-link" onClick={l.onClick}>{l.label}</button>)}
				</div>
			</div>
		</div>
	);
}
