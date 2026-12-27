// 一张牌的两面:正面(有公有领域牌图的用牌图,其余画线描的符号牌面)与牌背。
// 尺寸跟着外层盒子走;颜色全走全站令牌,亮暗随主题。
import React from 'react';
import { AstroFont } from '../../../constants/AstroConst';
import { AstroMsg } from '../../../constants/AstroText';
import { getDeck } from '../engine/deckRegistry';
import { cardNumber, isTrumpArcana, deckNameKey } from '../engine/cardSchema';
import { cardImageUrl } from '../engine/cardArt';
import { suitGlyph, courtGlyph, emblemOf, star } from './glyphs';

const ROMAN = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
const roman = (v)=>{ let n = v; let out = ''; ROMAN.forEach(([k, t])=>{ while(n >= k){ out += t; n -= k; } }); return out; };
const POKER = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' };
const POKER_SUIT = ['hearts', 'spades', 'diamonds', 'clubs'];

// 点牌怎么排(牌面 100 × 170,坐标是图案中心)
const L = 32; const C = 50; const R = 68;
const PIPS = {
	1: [[C, 85]],
	2: [[C, 57], [C, 113]],
	3: [[C, 48], [C, 85], [C, 122]],
	4: [[L, 57], [R, 57], [L, 113], [R, 113]],
	5: [[L, 52], [R, 52], [C, 85], [L, 118], [R, 118]],
	6: [[L, 48], [R, 48], [L, 85], [R, 85], [L, 122], [R, 122]],
	7: [[L, 48], [R, 48], [C, 66], [L, 85], [R, 85], [L, 122], [R, 122]],
	8: [[L, 48], [R, 48], [C, 66], [L, 85], [R, 85], [C, 104], [L, 122], [R, 122]],
	9: [[L, 42], [R, 42], [L, 70], [R, 70], [C, 85], [L, 100], [R, 100], [L, 128], [R, 128]],
	10: [[L, 42], [R, 42], [C, 56], [L, 70], [R, 70], [L, 100], [R, 100], [C, 114], [L, 128], [R, 128]],
};
const pipSize = (n)=>(n === 1 ? 50 : (n <= 6 ? 25 : 21));

/** 图案:x、y 是中心,size 是边长 */
function Glyph({ g, x, y, size }){
	if(!g){ return null; }
	return (
		<g transform={`translate(${x - size / 2} ${y - size / 2}) scale(${size / 100})`}>
			{(g.f || []).map((d, i)=><path key={`f${i}`} d={d} className="trt-ink-fill" />)}
			{(g.s || []).map((d, i)=><path key={`s${i}`} d={d} />)}
			{(g.c || []).map((c, i)=><circle key={`c${i}`} cx={c[0]} cy={c[1]} r={c[2]} />)}
			{(g.x || []).map((d, i)=><path key={`x${i}`} d={d} className="trt-ink-thin" />)}
			{(g.dot || []).map((c, i)=><circle key={`d${i}`} cx={c[0]} cy={c[1]} r={c[2]} className="trt-ink-fill" />)}
		</g>
	);
}

function Frame(){
	return (
		<>
			<rect className="trt-face-paper" x="0" y="0" width="100" height="170" />
			<rect className="trt-face-tint" x="0" y="0" width="100" height="170" />
			<rect className="trt-face-line" x="4.5" y="4.5" width="91" height="161" rx="3" />
			<rect className="trt-face-line is-thin" x="7" y="7" width="86" height="156" rx="2" />
		</>
	);
}

/** 扑克角标:左上一枚、右下倒着一枚 */
function Corners({ text, suit }){
	const one = (
		<>
			<text className="trt-face-index" x="16" y="25" textAnchor="middle">{text}</text>
			<Glyph g={suitGlyph(suit)} x={16} y={34} size={11} />
		</>
	);
	return <><g>{one}</g><g transform="rotate(180 50 85)">{one}</g></>;
}

export function SymbolFace({ card, deck }){
	const poker = POKER_SUIT.indexOf(card.suit) >= 0;
	const emblem = emblemOf(card);
	let body;
	if(emblem){
		const no = isTrumpArcana(card.arcana) ? cardNumber(card, deck) : card.number;
		const head = no === null || no === undefined || card.arcana === 'blank' ? ''
			: (isTrumpArcana(card.arcana) ? (no === 0 ? (deckNameKey(deck) === 'tdm' ? '' : '0') : roman(no)) : `${no}`);
		body = (
			<>
				{head ? <text className="trt-face-no" x="50" y="27" textAnchor="middle">{head}</text> : null}
				{emblem.sign
					? <text className="trt-face-sign" x="50" y="108" textAnchor="middle" style={{ fontFamily: AstroFont }}>{AstroMsg[emblem.sign]}</text>
					: <Glyph g={emblem.glyph} x={50} y={90} size={74} />}
				{card.playingCard ? <text className="trt-face-inset" x="50" y="154" textAnchor="middle">{card.playingCard}</text> : null}
			</>
		);
	}else if(card.court){
		body = (
			<>
				{poker ? <Corners text={POKER[card.number] || ''} suit={card.suit} /> : null}
				<Glyph g={courtGlyph(card.court)} x={50} y={70} size={52} />
				<Glyph g={suitGlyph(card.suit)} x={50} y={122} size={30} />
			</>
		);
	}else{
		const n = Math.min(10, Math.max(1, card.number || 1));
		body = (
			<>
				{poker ? <Corners text={POKER[n] || `${n}`} suit={card.suit} />
					: <text className="trt-face-no is-small" x="50" y="22" textAnchor="middle">{n === 1 ? 'A' : roman(n)}</text>}
				{(PIPS[n] || []).map(([x, y], i)=><Glyph key={i} g={suitGlyph(card.suit)} x={poker ? 50 + (x - 50) * 0.84 : x} y={y} size={pipSize(n) * (poker && n > 1 ? 0.86 : 1)} />)}
			</>
		);
	}
	return (
		<svg className={`trt-face-svg ${card.suit === 'hearts' || card.suit === 'diamonds' ? 'is-red' : (poker ? 'is-black' : '')}`} viewBox="0 0 100 170" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
			<Frame />
			<g className="trt-ink">{body}</g>
		</svg>
	);
}

/** 正面。牌图取不到(离线缺文件)就退回符号牌面 */
export default function CardFace({ deckId, card, artStyle }){
	const url = artStyle === 'image' ? cardImageUrl(deckId, card) : null;
	const [badUrl, setBadUrl] = React.useState('');
	if(url && badUrl !== url){
		// 牌图还没读到时先露出一张空白牌纸,读到就盖住
		return (
			<>
				<svg className="trt-face-svg" viewBox="0 0 100 170" preserveAspectRatio="none" aria-hidden="true" focusable="false"><Frame /></svg>
				<img className="trt-face-img" src={url} alt="" draggable={false} onError={()=>setBadUrl(url)} />
			</>
		);
	}
	return <SymbolFace card={card} deck={getDeck(deckId)} />;
}

// ── 牌背 ──
const LATTICE = (()=>{
	// 斜格线,裁在 10–90 × 10–160 的框里
	const x0 = 10; const x1 = 90; const y0 = 10; const y1 = 160; const step = 10;
	const r = (v)=>Math.round(v * 10) / 10;
	let d = '';
	for(let k = x0 - (y1 - y0) + step / 2; k < x1; k += step){   // 左上 → 右下
		const ax = Math.max(x0, k); const ay = y0 + (ax - k);
		const bx = Math.min(x1, k + (y1 - y0)); const by = y0 + (bx - k);
		if(bx > ax){ d += `M${r(ax)} ${r(ay)}L${r(bx)} ${r(by)}M${r(x0 + x1 - ax)} ${r(ay)}L${r(x0 + x1 - bx)} ${r(by)}`; }
	}
	return d;
})();
const BACK_STAR = star(50, 85, 17, 6, 8);
const BACK_STAR_IN = star(50, 85, 9, 4.4, 8, 22.5);
const BACK_SMALL = [[50, 40], [50, 130]].map(([x, y])=>star(x, y, 5.4, 2.1, 4)).join('');

export const CardBack = React.memo(function CardBack(){
	return (
		<svg className="trt-back-svg" viewBox="0 0 100 170" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
			<rect className="trt-face-paper" x="0" y="0" width="100" height="170" />
			<rect className="trt-back-tint" x="0" y="0" width="100" height="170" />
			<path className="trt-back-lattice" d={LATTICE} />
			<rect className="trt-back-line" x="4.5" y="4.5" width="91" height="161" rx="3" />
			<rect className="trt-back-line is-thin" x="8" y="8" width="84" height="154" rx="2" />
			<path className="trt-back-well" d="M50 26L64 40L50 54L36 40ZM50 116L64 130L50 144L36 130Z" />
			<circle className="trt-back-well" cx="50" cy="85" r="25" />
			<circle className="trt-back-line is-thin" cx="50" cy="85" r="21.5" />
			<path className="trt-back-mark" d={BACK_STAR} />
			<path className="trt-back-mark is-in" d={BACK_STAR_IN} />
			<path className="trt-back-mark" d={BACK_SMALL} />
		</svg>
	);
});
