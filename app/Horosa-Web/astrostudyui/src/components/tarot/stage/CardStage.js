// 牌桌:量中栏的实际大小,把整副牌阵放到放得下的最大;点一张翻一张,翻开的再点看这张牌。
import React from 'react';
import { createDeferredResizeObserver } from '../../../utils/deferredResizeObserver';
import { toDisplayScript } from '../../../utils/scriptMode';
import { useUiLongLabels, useUiScriptMode } from '../../../utils/uiEnglish';
import { cardImageUrl, deckHasRealArt } from '../engine/cardArt';
import { linksOf, solveLayout, textPx } from './spreadLayouts';
import CardFace, { CardBack } from './CardFace';
import { suitColorOf } from '../main/layout';

// 牌的宽高比:牌图各按原画,符号牌面 100 × 170
const RATIO = { rws: 0.573, tdm: 0.56, wirth: 0.593, egyptian: 0.533 };
export const ratioOf = (deckId, artStyle)=>(artStyle === 'image' && deckHasRealArt(deckId) && RATIO[deckId]) || 0.588;

/** 量一个盒子的内宽内高 */
function useBoxSize(){
	const ref = React.useRef(null);
	const [size, setSize] = React.useState([0, 0]);
	React.useLayoutEffect(()=>{
		const el = ref.current;
		if(!el){ return undefined; }
		const read = ()=>{
			const node = ref.current;
			if(node){ setSize((old)=>(Math.abs(old[0] - node.clientWidth) < 2 && Math.abs(old[1] - node.clientHeight) < 2 ? old : [node.clientWidth, node.clientHeight])); }
		};
		read();
		const ro = createDeferredResizeObserver(read);
		if(!ro){ return undefined; }
		ro.observe(el);
		return ()=>ro.disconnect();
	}, []);
	return [ref, size];
}

/** 一张牌:背面朝上时点一下翻开,翻开后点一下看详情 */
export function TarotCard({ card, deckId, artStyle, open, reversed, label, onPress, current, plain }){
	const cls = `trt-card${open ? ' is-open' : ''}${reversed ? ' is-reversed' : ''}${current ? ' is-current' : ''}`;
	const body = (
		<span className="trt-card-inner">
			{/* 朝下的那一面不进报告里的盘图(纸上没有翻面,不略去就把朝上的盖住) */}
			<span className="trt-side is-back" data-figure-omit={open ? '1' : undefined}><CardBack /></span>
			<span className="trt-side is-front" data-figure-omit={open ? undefined : '1'}>{open && card ? <CardFace card={card} deckId={deckId} artStyle={artStyle} /> : null}</span>
		</span>
	);
	const suit = open && card ? { '--trt-suit': suitColorOf(card) } : undefined;   // 牌框按花色上色
	if(plain){ return <span className={cls} style={suit}>{body}</span>; }
	return <button type="button" className={cls} style={suit} aria-label={label} title={open ? label : undefined} onClick={onPress}>{body}</button>;
}

function Caption({ m, cap, label, name, en, sub, orient, reversed, words, mark, open, side }){
	const beside = cap === 'side' || cap === 'left';
	const showName = open || side;
	return (
		<div className={`trt-cap ${beside ? 'is-beside' : 'is-below'}${cap === 'left' ? ' is-left' : ''}`} style={beside ? { width: m.side } : { width: m.capW, marginLeft: -m.capW / 2 }}>
			{beside && label ? <div className="trt-cap-label">{label}</div> : null}
			{showName && name ? (
				<div className="trt-cap-name">
					<b>{name}</b>
					{orient ? <i className={reversed ? 'is-reversed' : ''}>{orient}</i> : null}
				</div>
			) : null}
			{showName && name && en ? <div className="trt-cap-en">{en}</div> : null}
			{showName && sub ? <div className="trt-cap-name is-second"><b>{sub.name}</b><i>{sub.orient}</i></div> : null}
			{showName && sub && sub.en && m.en ? <div className="trt-cap-en">{sub.en}</div> : null}
			{open && words ? <div className="trt-cap-words">{words}</div> : null}
			{open && mark ? <div className="trt-cap-mark">{mark}</div> : null}
		</div>
	);
}

/** 一张牌的字占的框(连线要绕开):写在旁边的一整块,或牌下面的牌名 */
function textBox(it, { m, cw, ch }){
	if(it.cap === 'none'){ return null; }
	if(it.cap === 'side' || it.cap === 'left'){
		const w = m.side + m.capGap;
		return { x: it.cap === 'side' ? it.x + cw / 2 : it.x - cw / 2 - w, y: it.y - ch / 2, width: w, height: m.sideH + (m.words ? 64 : 0) };
	}
	return { x: it.x - m.capW / 2, y: it.y + ch / 2, width: m.capW, height: m.bot };
}

/**
 * draws      buildReading 的牌面
 * isOpen(i)  第 i 位翻开没有
 * textOf(d)  { name, en, orient, words, mark }:牌名、英文名、正逆、关键词、尊位
 * fixedCard  因果七杯正中那张不入抽的图钥
 */
export default function CardStage({ reading, spread, deckId, artStyle, isOpen, textOf, onPress, dealt, currentId, extraLinks, fixedCard, fixedName, fixedEn }){
	const [boxRef, [boxW, boxH]] = useBoxSize();
	const long = useUiLongLabels();
	const ratio = ratioOf(deckId, artStyle);
	const w = boxW || 880;
	const h = boxH || 760;
	const mode = useUiScriptMode();
	const draws = reading.draws;
	// 最长的牌位名 / 牌名 / 关键词在当前语言里有多宽:定每行留多高、牌之间留多宽
	const text = React.useMemo(()=>{
		const shown = (t)=>toDisplayScript(`${t || ''}`);
		const out = { label: 40, name: 40, small: 24, en: 0, words: 40, mark: 0 };
		const grow = (k, px)=>{ if(px > out[k]){ out[k] = px; } };
		draws.forEach((d)=>{
			if(!d.card){ return; }
			const t = textOf(d);
			const name = shown(t.name);
			grow('label', textPx(shown(d.position.label), 13));
			grow('name', textPx(name, 15) + (t.orient ? 6 + textPx(shown(t.orient), 12) : 0));
			grow('small', textPx(name, 12));
			grow('en', textPx(t.en, 12));
			grow('words', textPx(shown(t.words), 12));
			grow('mark', textPx(shown(t.mark), 12));
		});
		return out;
	}, [draws, mode]);   // eslint-disable-line react-hooks/exhaustive-deps
	const lay = React.useMemo(()=>solveLayout(spread, w, h, ratio, long, text), [spread, w, h, ratio, long, text]);

	// 牌图先取好,翻开那一下不闪空白
	React.useEffect(()=>{
		if(artStyle !== 'image' || typeof Image === 'undefined'){ return; }
		draws.forEach((d)=>{ const url = d.card && cardImageUrl(deckId, d.card); if(url){ const img = new Image(); img.src = url; } });
	}, [draws, deckId, artStyle]);

	const { m } = lay;
	const at = {};
	lay.items.forEach((it)=>{ at[it.i] = it; });
	const byPos = {};
	draws.forEach((d, k)=>{ byPos[d.position.i] = { d, k }; });
	const links = extraLinks || linksOf(spread.key);
	const step = Math.min(60, 620 / Math.max(1, draws.length));

	return (
		<div className="trt-table" ref={boxRef}>
			<div data-horosa-export-root="tarot" data-figure-keep="1" className={`trt-cloth${m.crowd ? ' is-crowd' : ''}`} style={{ width: lay.width, height: lay.height }}>
				{links.length ? (
					<svg className="trt-links" width={lay.width} height={lay.height} aria-hidden="true">
						{/* 线走到字那里就断开,不从牌名中间穿过去 */}
						<mask id={`trt-links-${spread.key}`} maskUnits="userSpaceOnUse" x="0" y="0" width={lay.width} height={lay.height}>
							<rect className="trt-mask-on" x="0" y="0" width={lay.width} height={lay.height} />
							{lay.items.map((it)=>textBox(it, lay)).filter(Boolean).map((b, i)=><rect key={i} className="trt-mask-off" {...b} />)}
						</mask>
						<g mask={`url(#trt-links-${spread.key})`}>
							{links.map(([a, b])=>(at[a] && at[b] ? <line key={`${a}-${b}`} x1={at[a].x} y1={at[a].y} x2={at[b].x} y2={at[b].y} /> : null))}
						</g>
					</svg>
				) : null}
				{lay.labels.map((t, i)=>(
					<div key={`t${i}`} className={`trt-headword is-${t.kind}`} style={{ left: t.x - t.w / 2, top: t.y, width: t.w }}>{t.text}</div>
				))}
				{fixedCard && lay.fixed ? (
					<div className="trt-slot is-fixed" style={{ left: lay.fixed.x - lay.cw / 2, top: lay.fixed.y - lay.ch / 2, width: lay.cw, height: lay.ch }}>
						{m.beside ? null : <div className="trt-slot-label" style={{ width: m.capW, marginLeft: -m.capW / 2 }}>图钥(不入抽)</div>}
						<TarotCard plain open card={fixedCard} deckId={deckId} artStyle={artStyle} />
						<Caption m={m} cap={m.beside ? 'side' : 'below'} label="图钥(不入抽)" open name={fixedName} en={m.en ? fixedEn : null} />
					</div>
				) : null}
				{lay.items.map((it)=>{
					const hit = byPos[it.i];
					if(!hit || !hit.d.card){ return null; }
					const { d, k } = hit;
					const pos = d.position;
					const crossing = !!pos.crossFixed;   // 横压的牌认位置自己的标记,不认牌阵名
					const open = isOpen(k);
					const t = textOf(d);
					const cap = it.cap || 'below';
					const under = cap === 'pair' && byPos[2] ? byPos[2] : null;
					const underText = under && isOpen(under.k) ? textOf(under.d) : null;
					return (
						<div
							key={`${dealt}-${pos.i}`} role="group" aria-label={pos.label}
							className={`trt-slot${crossing ? ' is-crossing' : ''}`}
							style={{ left: it.x - lay.cw / 2, top: it.y - lay.ch / 2, width: lay.cw, height: lay.ch, '--trt-dx': `${Math.round(lay.width / 2 - it.x)}px`, '--trt-dy': `${Math.round(lay.height / 2 - it.y)}px`, '--trt-delay': `${Math.round(k * step)}ms` }}
						>
							{(cap === 'below' || cap === 'pair') && !it.noLabel && !m.crowd ? <div className="trt-slot-label" style={{ width: m.capW, marginLeft: -m.capW / 2 }}>{pos.label}</div> : null}
							{m.crowd && m.top ? <div className="trt-slot-label" style={{ width: m.capW, marginLeft: -m.capW / 2 }}>{pos.label}</div> : null}
							<div className="trt-deal">
								<TarotCard
									card={d.card} deckId={deckId} artStyle={artStyle} open={open} reversed={d.isReversed}
									current={currentId !== null && currentId !== undefined && currentId === d.card.id}
									label={open ? t.name : '还没翻开'}
									onPress={()=>onPress(k)}
								/>
								{open && d.overlay && d.overlay.card ? (
									<span className="trt-overlay" style={{ width: lay.cw * 0.46, height: lay.ch * 0.46 }}>
										<TarotCard plain open card={d.overlay.card} deckId={deckId} artStyle={artStyle} reversed={d.overlay.isReversed} />
									</span>
								) : null}
							</div>
							{cap === 'none' ? null : (
								<Caption
									m={m} cap={cap === 'pair' ? 'below' : cap} open={open} side={!!underText}
									label={cap === 'side' || cap === 'left' ? (it.noLabel || m.crowd ? null : pos.label) : null}
									name={open && m.names ? t.name : null} en={open && m.en ? t.en : null} orient={m.crowd ? '' : t.orient} reversed={d.isReversed}
									sub={underText}
									words={m.words && cap !== 'pair' ? t.words : null} mark={m.words && cap !== 'pair' ? t.mark : null}
								/>
							)}
						</div>
					);
				})}
			</div>
		</div>
	);
}
