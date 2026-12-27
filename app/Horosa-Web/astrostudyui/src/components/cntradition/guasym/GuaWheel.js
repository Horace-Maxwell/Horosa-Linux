// 八卦类象的主画面。圆图:外圈八卦是上卦、内圈八卦是下卦,中间是合出来的六爻;换先天 / 后天时八卦各自转到新位置。
// 方图:横排上卦、竖排下卦,六十四卦一格一卦。字与卦画按全站令牌上色,亮暗一套画法。
import React, { useRef } from 'react';
import { TRIGRAMS } from '../../commtools/calc/guaXiang';
import { useUiScriptMode } from '../../../utils/uiEnglish';
import { angleOf, DIRS, RINGS, SQUARE } from './guasymData';
import { useShortName } from './GuaReader';

const C = 260;
const BAND = { up: { r0: 156, r1: 224, glyph: 200, name: 172, w: 34 }, down: { r0: 94, r1: 156, glyph: 137, name: 112, w: 27 } };
const at = (r, deg)=>{ const a = (deg - 90) * Math.PI / 180; return `${(C + r * Math.cos(a)).toFixed(2)} ${(C + r * Math.sin(a)).toFixed(2)}`; };
const sector = ({ r0, r1 })=>`M${at(r1, -22.5)} A${r1} ${r1} 0 0 1 ${at(r1, 22.5)} L${at(r0, 22.5)} A${r0} ${r0} 0 0 0 ${at(r0, -22.5)}Z`;

// 卦画:自下而上,最下一爻朝圆心
export function Lines({ code, x, y, w, h, gap }){
	const n = code.length;
	const top = y - (n * h + (n - 1) * gap) / 2;
	return code.split('').map((c, i)=>{
		const ly = top + (n - 1 - i) * (h + gap);
		return c === '1' ? <rect key={i} x={x - w / 2} y={ly} width={w} height={h} /> : <g key={i}><rect x={x - w / 2} y={ly} width={w * .43} height={h} /><rect x={x + w * .07} y={ly} width={w * .43} height={h} /></g>;
	});
}

function Ring({ side, label, ring, value, dim, inset, onPick }){
	const ref = useRef(null);
	const b = { ...BAND[side], name: BAND[side].name - inset };
	const order = RINGS[ring];
	const key = (e, name)=>{
		if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); onPick(name); return; }
		const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
		if(!d){ return; }
		e.preventDefault();
		const to = order[(order.indexOf(name) + d + 8) % 8];
		onPick(to);
		const el = ref.current && ref.current.querySelector(`[data-gua="${to}"]`);
		if(el){ el.focus(); }
	};
	return (
		<g role="radiogroup" aria-label={label} ref={ref}>
			{TRIGRAMS.map((t)=>{
				const a = angleOf(t.name, ring);
				const on = t.name === value;
				return (
					<g key={t.name} role="radio" aria-checked={on} aria-label={`${t.name} ${t.nature}`} data-gua={t.name} tabIndex={on ? 0 : -1}
						className={`gsx-cell${on ? ' is-on' : ''}${dim && dim.indexOf(t.name) < 0 ? ' is-dim' : ''}`} style={{ transform: `rotate(${a}deg)` }} onClick={()=>onPick(t.name)} onKeyDown={(e)=>key(e, t.name)}>
						<path d={sector(b)} />
						<g className="gsx-lines"><Lines code={t.code} x={C} y={C - b.glyph} w={b.w} h={4} gap={4} /></g>
						<g className="gsx-upright" style={{ transform: `rotate(${-a}deg)`, transformOrigin: `${C}px ${C - b.name}px` }}><text x={C} y={C - b.name}>{t.name}</text></g>
					</g>
				);
			})}
		</g>
	);
}

export function GuaWheel({ ring, up, down, code, hits, onUp, onDown }){
	const en = useUiScriptMode() === 'en';   // 英文卦名三四个字母,字小一号才不碰卦画
	return (
		<svg className={`gsx-wheel horosa-plain-text-board${en ? ' is-en' : ''}`} viewBox="0 0 520 520" role="group" aria-label={ring === 'houtian' ? '后天八卦' : '先天八卦'}>
			<circle cx={C} cy={C} r="224" className="gsx-rim" />
			{DIRS.map((d, i)=>{ if(i % 2){ return null; } const [x, y] = at(243, i * 45).split(' '); return <text key={d} x={x} y={y} className="gsx-dir">{d}</text>; })}
			<Ring side="up" label="上卦" ring={ring} value={up} dim={hits} inset={en ? 4 : 0} onPick={onUp} />
			<Ring side="down" label="下卦" ring={ring} value={down} dim={hits} inset={en ? 5 : 0} onPick={onDown} />
			<g className="gsx-core" key={code}><Lines code={code} x={C} y={C} w={96} h={9} gap={8} /></g>
		</svg>
	);
}

export function GuaSquare({ code, hits, onPick }){
	const nameOf = useShortName();
	const ref = useRef(null);
	const move = (e)=>{
		const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 8, ArrowUp: -8 }[e.key];
		if(!d){ return; }
		const all = Array.from(ref.current.querySelectorAll('button'));
		const to = all[all.indexOf(document.activeElement) + d];
		if(to){ e.preventDefault(); to.focus(); }
	};
	return (
		<div className="gsx-square" ref={ref} onKeyDown={move} role="group" aria-label="六十四卦方图">
			<span className="gsx-square-corner" aria-hidden="true" />
			{SQUARE.map((u)=><span key={u.name} className="gsx-square-head">{u.name}</span>)}
			{SQUARE.map((d)=>(
				<React.Fragment key={d.name}>
					<span className="gsx-square-head">{d.name}</span>
					{SQUARE.map((u)=>{
						const c = `${d.code}${u.code}`;
						return (
							<button type="button" key={c} className={`gsx-square-cell${hits && hits.indexOf(c) < 0 ? ' is-dim' : ''}`} aria-pressed={c === code} tabIndex={c === code ? 0 : -1} onClick={()=>onPick(u.name, d.name)}>
								<svg viewBox="0 0 30 29" width="22" height="21" aria-hidden="true"><Lines code={c} x={15} y={14.500} w={28} h={2.400} gap={2.800} /></svg>
								<span>{nameOf(c)}</span>
							</button>
						);
					})}
				</React.Fragment>
			))}
		</div>
	);
}
