// 十三月亮历的圆盘看法:外圈二十个图腾、内圈十三个调性,眼下这一天的两格点亮,正中是 Kin。
// 点图腾 / 调性 = 走到离得最近的、轮到它的那一天。
import React from 'react';
import { DREAMSPELL_SEALS } from '../../utils/zhufangArts';
import { useUiScriptMode } from '../../utils/uiEnglish';
import { GlyphMark } from './DayGlyph';
import { dreamOf, FIRST_JDN } from './dayMath';
import { kinText } from './zhufangText';
import { dreamDate, sealTone } from './dreamText';

const R = { out: 384, mid: 270, in: 206 };
const RAD = Math.PI / 180;
const at = (r, deg)=>[r * Math.sin(deg * RAD), -r * Math.cos(deg * RAD)];
const p2 = ([x, y])=>`${x.toFixed(2)} ${y.toFixed(2)}`;
function sector(r0, r1, a0, a1){
	return `M${p2(at(r1, a0))}A${r1} ${r1} 0 0 1 ${p2(at(r1, a1))}L${p2(at(r0, a1))}A${r0} ${r0} 0 0 0 ${p2(at(r0, a0))}Z`;
}
// 从这一天往两边找,离得最近的、合条件的那一天(同样近取往后的)
function nearest(jdn, ok){
	for(let d = 0; d <= 20; d += 1){
		if(ok(dreamOf(jdn + d))){ return jdn + d; }
		if(jdn - d >= FIRST_JDN && ok(dreamOf(jdn - d))){ return jdn - d; }
	}
	return jdn;
}
const press = (fn)=>({ role: 'button', tabIndex: 0, onClick: fn, onKeyDown: (e)=>{ if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); fn(); } } });

export default function DreamWheel({ ds, jdn, onGo }){
	const mode = useUiScriptMode();
	return (
		<div className="zfx-wheel is-still">
			<svg className="horosa-plain-text-board" viewBox="-400 -400 800 800" role="group" aria-label="十三月亮历圆盘">
				{DREAMSPELL_SEALS.map((name, i)=>{
					const on = i + 1 === ds.seal;
					const [x, y] = at((R.out + R.mid) / 2, i * 18);
					return (
						<g key={name} className={`zfx-dw-seal ${sealTone(i + 1)}${on ? ' is-on' : ''}`} aria-label={name} aria-pressed={on} {...press(()=>onGo(nearest(jdn, (x2)=>x2.seal === i + 1)))}>
							<path d={sector(R.mid, R.out, i * 18 - 9, i * 18 + 9)} />
							<GlyphMark sign={i} x={x} y={y - 12} k={1.35} />
							<text x={x} y={y + 28} textAnchor="middle">{i + 1}</text>
						</g>
					);
				})}
				{Array.from({ length: 13 }, (_, i)=>{
					const on = i + 1 === ds.tone;
					const w = 360 / 13;
					const [x, y] = at((R.mid + R.in) / 2, i * w);
					return (
						<g key={i} className={`zfx-dw-tone${on ? ' is-on' : ''}`} aria-label={`调性 ${i + 1}`} aria-pressed={on} {...press(()=>onGo(nearest(jdn, (x2)=>x2.tone === i + 1)))}>
							<path d={sector(R.in, R.mid, (i - 0.5) * w, (i + 0.5) * w)} />
							<text x={x} y={y + 7} textAnchor="middle">{i + 1}</text>
						</g>
					);
				})}
				<g className="zfx-hub" textAnchor="middle">
					<text className="zfx-hub-date" y="-128">Kin</text>
					<text className="zfx-dw-kin" y="-52">{ds.kin}</text>
					<GlyphMark sign={ds.seal - 1} y={12} k={2.2} className="is-hero" />
					<text className="zfx-dw-name" y="90">{kinText(ds, mode)}</text>
					<text className="zfx-hub-date" y="126">{dreamDate(ds)}</text>
				</g>
			</svg>
		</div>
	);
}
