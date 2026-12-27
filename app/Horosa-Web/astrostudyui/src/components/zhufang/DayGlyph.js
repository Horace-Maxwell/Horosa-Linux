// 二十日名的线条图形:以原点为心、约 ±14 见方,取各字的本象(叶、气口、夜屋、玉米粒、蛇眼……)简画。
// 玛雅历的日名与十三月亮历的图腾同一次序,两页共用。
import React from 'react';

const PATHS = [
	'M-12 4q12-12 24 0M-9 4v9M-3 1v12M3 1v12M9 4v9M-4-7a4 4 0 1 0 8 0a4 4 0 1 0-8 0',
	'M-12-12H12V-5H4V13H-4V-5H-12Z',
	'M-13 13V0L0-13L13 0V13ZM-6 13V4H6V13M0-6v3',
	'M-12 0a12 12 0 0 1 24 0V6q0 7-7 7H-5q-7 0-7-7ZM-12 0H12M-6 0v7M0 0v9M6 0v7',
	'M-12 10Q-14-12 2-12Q14-11 12 0Q9 9 0 7Q-7 4-3-3Q2-7 5-1M-12 10H10',
	'M-12-2a12 11 0 0 1 24 0V4H6V12H-6V4H-12ZM-8-3h5M3-3h5M-2 8v4M2 8v4',
	'M-9 2V-8M-4 2V-12M1 2V-13M6 2V-11M-13 2H7Q12 1 12-6M-13 2Q-12 12-3 12H3Q12 11 12-6',
	'M0-13L4-4L13 0L4 4L0 13L-4 4L-13 0L-4-4ZM-9-9h0.1M9-9h0.1M-9 9h0.1M9 9h0.1',
	'M-13 0a13 13 0 1 0 26 0a13 13 0 1 0-26 0M-6 0a6 6 0 1 0 12 0a6 6 0 1 0-12 0M0-0.1V0.1',
	'M-10 13V-1Q-10-11 1-11Q13-11 13 2Q13 8 7 8H2V13ZM-10-4L-13-12L-3-10M4-3h0.1',
	'M-12 9Q2 15 9 4Q14-9 1-12Q-10-12-8-3Q-5 4 2 1Q6-3 1-5',
	'M-13-9H13M-13-9L-9 0L-4-9L0 0L4-9L9 0L13-9M-13 9H-5M-2 9H6M9 9H13',
	'M-6 13V-4M6 13V-4M-13-4H13M-6-4Q-13-7-10-13M6-4Q13-7 10-13M-6 5H6',
	'M-13-12L-6-6H6L13-12V3Q12 13 0 13Q-12 13-13 3ZM-5 0h0.1M5 0h0.1M-3 7Q0 9 3 7',
	'M-10 12Q-14-12 2-13Q13-12 14-2L4-1Q7 6 1 12ZM2-7h0.1',
	'M12-9Q-13-19-13 1Q-12 13 0 13Q11 12 11 2Q10-6 1-5Q-6-3-3 3Q0 7 4 3',
	'M-13-11H-2Q9-11 9-2Q8 6 1 6Q-5 5-4-1Q-2-4 1-2M-13 12H13M-9 5v2M-9-3v2',
	'M-13-13H13V13H-13ZM-13-13L0 0L-13 13M13-13L0 0L13 13',
	'M-12-3a5 5 0 1 0 10 0a5 5 0 1 0-10 0M2-3a5 5 0 1 0 10 0a5 5 0 1 0-10 0M-5 7a5 5 0 1 0 10 0a5 5 0 1 0-10 0M-13-12H13',
	'M-13 0a13 13 0 1 0 26 0a13 13 0 1 0-26 0M-6-4h0.1M6-4h0.1M-3 6a3 3 0 1 0 6 0a3 3 0 1 0-6 0M0-13V-6',
];

// 放进别的 svg 里(以 x, y 为心,k 为放大倍数)
export function GlyphMark({ sign, x = 0, y = 0, k = 1, className = '' }){
	return <path className={`zfx-glyph ${className}`.trim()} d={PATHS[sign]} transform={`translate(${x} ${y}) scale(${k})`} />;
}

export default function DayGlyph({ sign, size = 36, className = '' }){
	return <svg className={`zfx-glyph-svg ${className}`.trim()} width={size} height={size} viewBox="-17 -17 34 34" aria-hidden="true" focusable="false"><GlyphMark sign={sign} /></svg>;
}

// 点横记数:一点为一、一横为五、贝形为零;点在上、横在下,以 x, y 为心
export function MayaNumMark({ n, x = 0, y = 0, k = 1 }){
	const bars = Math.floor(n / 5);
	const dots = n % 5;
	if(!n){
		return <g className="zfx-num" transform={`translate(${x} ${y}) scale(${k})`}><path className="zfx-num-shell" d="M-13 0Q0-11 13 0Q0 11-13 0ZM-6-3.500Q-3 0-6 3.500M0-5.300V5.300M6-3.500Q3 0 6 3.500" /></g>;
	}
	const rows = bars + (dots ? 1 : 0);
	const top = -((rows - 1) * 8) / 2;
	return (
		<g className="zfx-num" transform={`translate(${x} ${y}) scale(${k})`}>
			{Array.from({ length: dots }, (_, i)=><circle key={`d${i}`} cx={(i - (dots - 1) / 2) * 8} cy={top} r="2.800" />)}
			{Array.from({ length: bars }, (_, i)=><rect key={`b${i}`} x="-15" y={top + (dots ? 8 : 0) + i * 8 - 2.4} width="30" height="4.800" rx="1.600" />)}
		</g>
	);
}
