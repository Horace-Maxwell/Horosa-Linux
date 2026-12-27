// 灵签的两样画面:签筒(摇签时晃,落签后升起一支)与一对筊杯(平面朝上画空、凸面朝上画实)。
import React from 'react';

// 竹签两排:后排七支压暗,前排六支;中间高两边低,向外微斜
const BACK = [-3, -2, -1, 0, 1, 2, 3].map((k)=>({ k: `b${k}`, x: k * 11.6, turn: k * 2.5, top: 26 + Math.abs(k) * 6 + (k & 1 ? 5 : 0) }));
const FRONT = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((k, i)=>({ k: `f${i}`, x: k * 13.4, turn: k * 3, top: 40 + Math.abs(k) * 5 + (i & 1 ? 9 : 0) }));
const DRAWN = 'f3';

function Stick({ s, drawn }){
	const x = 110 + s.x - 3.5;
	return (
		<g transform={`rotate(${s.turn} 110 236)`}>
			<g className={drawn ? 'horosa-lot-stick is-drawn' : 'horosa-lot-stick'}>
				<rect className="horosa-lot-stick-body" x={x} y={s.top} width="7" height={128 - s.top} rx="2.4" />
				<path className="horosa-lot-stick-tip" d={`M${x} ${s.top + 15}V${s.top + 2.4}a2.4 2.4 0 0 1 2.4-2.4h2.2a2.4 2.4 0 0 1 2.4 2.4v12.6z`} />
			</g>
		</g>
	);
}

export function LotTube({ shaking }){
	return (
		<svg className={`horosa-lot-tube${shaking ? ' is-shaking' : ''}`} viewBox="0 0 220 262" aria-hidden="true" focusable="false" data-figure-omit="1">
			<defs>
				<linearGradient id="horosa-lot-sheen" x1="0" x2="1">
					<stop offset="0" stopOpacity="0.06" /><stop offset="0.26" stopOpacity="0.34" /><stop offset="0.48" stopOpacity="0.14" /><stop offset="0.82" stopOpacity="0.05" /><stop offset="1" stopOpacity="0.2" />
				</linearGradient>
			</defs>
			<ellipse className="horosa-lot-ground" cx="110" cy="249" rx="66" ry="5" />
			<g className="horosa-lot-sway">
				<ellipse className="horosa-lot-mouth" cx="110" cy="116" rx="52" ry="9.5" />
				<g className="horosa-lot-back">{BACK.map((s)=><Stick key={s.k} s={s} />)}</g>
				{FRONT.map((s)=><Stick key={s.k} s={s} drawn={s.k === DRAWN} />)}
				<path className="horosa-lot-body" d="M58 116c0 5.2 23.3 9.5 52 9.5s52-4.3 52-9.5l-3.6 121c-.2 5-21.900 9-48.400 9s-48.200-4-48.400-9z" />
				<path className="horosa-lot-sheen" d="M58 116c0 5.2 23.3 9.5 52 9.5s52-4.3 52-9.5l-3.6 121c-.2 5-21.900 9-48.400 9s-48.200-4-48.400-9z" />
				<path className="horosa-lot-line" d="M58.300 125c2 5 24 9.200 51.700 9.200s49.700-4.200 51.700-9.200M58.500 129.500c2 5 24 9.200 51.500 9.200s49.500-4.200 51.500-9.200M61.200 224c2.400 4.800 23 8.800 48.800 8.800s46.400-4 48.800-8.800M61.300 228.500c2.400 4.800 23 8.800 48.700 8.800s46.300-4 48.700-8.800" />
				<rect className="horosa-lot-plaque" x="92" y="152" width="36" height="58" rx="1.500" />
				<rect className="horosa-lot-plaque-line" x="95" y="155" width="30" height="52" rx="0.500" />
				<text x="110" y="191" textAnchor="middle" className="horosa-script-keep">籤</text>
			</g>
		</svg>
	);
}

const HALF = 'M2 27C4 11 17 2 32 2s28 9 30 25c-8-8-18-11-30-11S10 19 2 27z';
const EDGE = 'M9 20C14 12 22 8.500 32 8.500S50 12 55 20';
const FLAT_UP = { sheng: [true, false], xiao: [true, true], yin: [false, false] };
export function JiaoPair({ face }){
	const [a, b] = FLAT_UP[face] || FLAT_UP.sheng;
	const half = (flat, at)=>(
		<g transform={at}>
			<path className={flat ? 'is-flat' : 'is-round'} d={HALF} />
			<path className={flat ? 'is-flat-edge' : 'is-round-edge'} d={EDGE} />
		</g>
	);
	return (
		<svg className={`horosa-lot-jiao is-${face}`} viewBox="0 0 150 52" aria-hidden="true" focusable="false">
			{half(a, 'translate(6 12) rotate(-13 32 14)')}
			{half(b, 'translate(80 11) rotate(11 32 14)')}
		</svg>
	);
}
