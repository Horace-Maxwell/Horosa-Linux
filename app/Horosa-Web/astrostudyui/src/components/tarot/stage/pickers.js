// 选牌阵、选牌组的两个弹窗:都带图,点一下就换。
import React from 'react';
import { XQModal, XQInput, XQButton as Button } from '../../xq-ui';
import { matchesOptionQuery } from '../../../utils/scriptMode';
import { useUiScriptMode } from '../../../utils/uiEnglish';
import { SPREADS, SPREAD_GROUPS } from '../engine/spreads';
import { listDeckGroups, getDeck, getDeckCards } from '../engine/deckRegistry';
import SpreadDiagram from './SpreadDiagram';
import CardFace from './CardFace';
import { SPREAD_USE, DECK_USE } from './spreadNotes';

/** 按现有分组列出这副牌能用的牌阵;没进分组的归「其他」 */
export function groupedSpreads(allowed){
	const seen = {};
	const groups = SPREAD_GROUPS.map((g)=>{
		const items = g.items.filter((k)=>allowed.indexOf(k) >= 0 && SPREADS[k]);
		items.forEach((k)=>{ seen[k] = true; });
		return { group: g.group, items };
	});
	const rest = allowed.filter((k)=>!seen[k] && SPREADS[k]);
	if(rest.length){ groups.push({ group: '其他', items: rest }); }
	return groups.filter((g)=>g.items.length);
}

export const cardsNeeded = (key)=>{ const sp = SPREADS[key]; return sp ? (sp.positionCount || sp.positions.length) : 0; };

export function SpreadPicker({ open, onClose, allowed, value, onPick }){
	useUiScriptMode();   // 搜索按屏幕上的字比,切换语言要重算
	const [query, setQuery] = React.useState('');
	const bodyRef = React.useRef(null);
	React.useEffect(()=>{
		if(!open){ return undefined; }
		setQuery('');
		const t = setTimeout(()=>{
			const on = bodyRef.current && bodyRef.current.querySelector('[aria-checked="true"]');
			if(on && on.scrollIntoView){ on.scrollIntoView({ block: 'center' }); }
		}, 60);
		return ()=>clearTimeout(t);
	}, [open]);
	const q = query.trim();
	const groups = groupedSpreads(allowed).map((g)=>({
		...g,
		items: g.items.filter((k)=>!q || [SPREADS[k].label, SPREAD_USE[k] || '', g.group].concat(SPREADS[k].positions.length < 14 ? SPREADS[k].positions.map((p)=>p.label) : []).some((t)=>matchesOptionQuery(t, q))),
	})).filter((g)=>g.items.length);
	return (
		<XQModal className="trt-modal" title="选一个牌阵" visible={open} onCancel={onClose} footer={null} width={940} data-agent-ok="1">
			<XQInput className="trt-find" allowClear value={query} onChange={(e)=>setQuery(e.target.value)} placeholder="找牌阵，或写你想问的事" aria-label="找牌阵" />
			<div className="trt-modal-body" ref={bodyRef} role="radiogroup" aria-label="牌阵">
				{groups.map((g)=>(
					<section key={g.group}>
						<h3>{g.group}</h3>
						<div className="trt-spread-list">
							{g.items.map((k)=>(
								<button key={k} type="button" role="radio" aria-checked={k === value} data-key={k} className="trt-spread-row" onClick={()=>{ onPick(k); onClose(); }}>
									<SpreadDiagram type={k} width={84} height={64} />
									<span className="trt-spread-text">
										<b>{SPREADS[k].label}</b>
										<span>{SPREAD_USE[k] || SPREADS[k].meaning || ''}</span>
									</span>
								</button>
							))}
						</div>
					</section>
				))}
				{groups.length ? null : (
					<div className="trt-none">
						<p>没有对得上的牌阵。</p>
						<Button onClick={()=>setQuery('')}>看全部</Button>
					</div>
				)}
			</div>
		</XQModal>
	);
}

/** 代表一副牌的那张:有星星就用星星,没有就用第一张 */
export function deckCover(deckId){
	const cards = getDeckCards(deckId);
	return cards.find((c)=>c.sid === 'the_star') || cards.find((c)=>c.court === 'queen') || cards.find((c)=>c.sid === 'lenormand_16') || cards[0];
}

export function DeckThumb({ deckId, artStyle = 'image' }){
	const card = deckCover(deckId);
	return <span className="trt-thumb">{card ? <CardFace card={card} deckId={deckId} artStyle={artStyle} /> : null}</span>;
}

export function DeckPicker({ open, onClose, value, onPick }){
	return (
		<XQModal className="trt-modal" title="选一副牌" visible={open} onCancel={onClose} footer={null} width={940} data-agent-ok="1">
			<div className="trt-modal-body" role="radiogroup" aria-label="牌组">
				{listDeckGroups().map((g)=>(
					<section key={g.group}>
						<h3>{g.group}</h3>
						<div className="trt-spread-list">
							{g.items.map((it)=>(
								<button key={it.value} type="button" role="radio" aria-checked={it.value === value} data-key={it.value} className="trt-spread-row is-deck" onClick={()=>{ onPick(it.value); onClose(); }}>
									<DeckThumb deckId={it.value} />
									<span className="trt-spread-text">
										<b>{getDeck(it.value).title}</b>
										<span>{DECK_USE[it.value] || ''}</span>
									</span>
								</button>
							))}
						</div>
					</section>
				))}
			</div>
		</XQModal>
	);
}
