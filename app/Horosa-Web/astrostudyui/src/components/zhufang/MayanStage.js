// 玛雅历中栏:两圈日轮共用正上方一根指针 —— 外圈卓尔金 260 日(二十个十三日组),内圈哈布 365 日(十九个月)。
// 往后一天,两圈一起往左转一格;拖任一圈、点圈上某一天、点下面七天条、按方向键都能走。
import React, { useRef, useState } from 'react';
import { TZOLKIN_NAMES, HAAB_MONTHS } from '../../utils/zhufangArts';
import { useUiScriptMode } from '../../utils/uiEnglish';
import { toDisplayScript } from '../../utils/scriptMode';
import { pointerToLocal } from '../../utils/zoomDomain';
import { GlyphMark, MayaNumMark } from './DayGlyph';
import DayGlyph from './DayGlyph';
import { DayStrip, dayText, useGlide } from './stageParts';
import { mayanOf, tzolkinSlot, haabSlot, FIRST_JDN, TZOLKIN_DAYS, HAAB_DAYS } from './dayMath';
import { LONG_UNITS } from './zhufangText';

const R = { edge: 384, tzIn: 326, hbOut: 318, hbIn: 266 };
const RAD = Math.PI / 180;
const at = (r, deg)=>[r * Math.sin(deg * RAD), -r * Math.cos(deg * RAD)];
const signCn = (i)=>TZOLKIN_NAMES[i].split(' ')[1];
const signLatin = (i)=>TZOLKIN_NAMES[i].split(' ')[0];
// 盘上的日名:英文界面照通行写法用拉丁转写(9 Ix),别的界面用意译一字(9 豹)
// 圈上一格的字多宽(圈的坐标):中日文一个字一格,拉丁字母约半格。日文的译名长短不一,先换成显示的字再量
const RING_FS = 16;
const ringWidth = (t)=>Array.from(t).reduce((s, c)=>s + (c.charCodeAt(0) > 0x2e7f ? RING_FS : RING_FS * 0.5), 0);
function SignLabel({ name, sign, on }){
	const mode = useUiScriptMode();
	const w = ringWidth(mode === 'ja' ? toDisplayScript(name, 'zhufang') : name);
	const left = -(w + 24) / 2;
	return <g className={on ? 'zfx-ring-label is-on' : 'zfx-ring-label'}><GlyphMark sign={sign} x={left + 9} k={0.66} /><text data-horosa-prose="" x={left + 24} y={5}>{name}</text></g>;
}
export function useSignName(){ return useUiScriptMode() === 'en' ? signLatin : signCn; }

function ticks(n, r0, r1){
	let d = '';
	for(let i = 0; i < n; i += 1){
		const a = (i - 0.5) * 360 / n;
		const p = at(r0, a); const q = at(r1, a);
		d += `M${p[0].toFixed(2)} ${p[1].toFixed(2)}L${q[0].toFixed(2)} ${q[1].toFixed(2)}`;
	}
	return d;
}
function sector(r0, r1, a0, a1){
	const big = a1 - a0 > 180 ? 1 : 0;
	const [x0, y0] = at(r1, a0); const [x1, y1] = at(r1, a1); const [x2, y2] = at(r0, a1); const [x3, y3] = at(r0, a0);
	return `M${x0} ${y0}A${r1} ${r1} 0 ${big} 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 ${big} 0 ${x3} ${y3}Z`;
}
const TZ_TICKS = ticks(TZOLKIN_DAYS, R.edge, R.edge - 7);
const HB_TICKS = ticks(HAAB_DAYS, R.hbOut, R.hbOut - 5);
const TZ_GROUPS = Array.from({ length: 20 }, (_, i)=>({ from: i * 13, len: 13, sign: (i * 13) % 20 }));
const HB_MONTHS = HAAB_MONTHS.map((name, i)=>({ from: i * 20, len: i === 18 ? 5 : 20, name }));
const lines = (groups, n, r0, r1)=>groups.map((g)=>{ const a = (g.from - 0.5) * 360 / n; const p = at(r0, a); const q = at(r1, a); return `M${p[0].toFixed(2)} ${p[1].toFixed(2)}L${q[0].toFixed(2)} ${q[1].toFixed(2)}`; }).join('');
const TZ_LINES = lines(TZ_GROUPS, TZOLKIN_DAYS, R.edge, R.tzIn);
const HB_LINES = lines(HB_MONTHS, HAAB_DAYS, R.hbOut, R.hbIn);

// 圈上的字:顺着圆周排,转到下半圈时翻过来,不倒着
function Upright({ r, deg, children }){
	const a = ((deg % 360) + 360) % 360;
	const [x, y] = at(r, a);
	return <g transform={`translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${(a > 90 && a < 270 ? a + 180 : a).toFixed(2)})`}>{children}</g>;
}

function Ring({ n, slot, groups, tickPath, linePath, out, inner, birth, label, kind }){
	const deg = (p)=>(p - slot) * 360 / n;
	const cur = groups.find((g)=>{ const s = Math.round(slot) % n; return s >= g.from && s < g.from + g.len; }) || groups[0];
	const b = birth === null ? null : at(out, deg(birth));
	return (
		<g className={`zfx-ring zfx-ring-${kind}`}>
			<path className="zfx-ring-face" d={`M0 ${-out}A${out} ${out} 0 1 1 -0.01 ${-out}ZM0 ${-inner}A${inner} ${inner} 0 1 0 0.01 ${-inner}Z`} />
			<g transform={`rotate(${(-slot * 360 / n).toFixed(3)})`}>
				<path className="zfx-ring-now" d={sector(inner, out, (cur.from - 0.5) * 360 / n, (cur.from + cur.len - 0.5) * 360 / n)} />
				<path className="zfx-ring-ticks" d={tickPath} />
				<path className="zfx-ring-lines" d={linePath} />
			</g>
			<circle className="zfx-ring-line" r={out} /><circle className="zfx-ring-line" r={inner} />
			{groups.map((g)=><Upright key={g.from} r={(out + inner) / 2 - 3} deg={deg(g.from + (g.len - 1) / 2)}>{label(g, g === cur)}</Upright>)}
			{b ? <circle className="zfx-ring-birth" cx={b[0]} cy={b[1]} r="5" /> : null}
		</g>
	);
}

export default function MayanStage({ jdn, birth, correlation, onGo }){
	const sign = useSignName();
	const box = useRef(null);
	const drag = useRef(null);
	const [live, hold, settle] = useGlide(jdn);
	const [busy, setBusy] = useState(false);
	const shown = mayanOf(jdn, correlation);
	const drift = live - jdn;
	const head = mayanOf(Math.max(FIRST_JDN, Math.round(live)), correlation);
	const go = (j)=>onGo(Math.max(FIRST_JDN, j));

	const read = (e)=>{
		const el = box.current;
		const p = pointerToLocal(e, el);
		const x = p.x - el.offsetWidth / 2;
		const y = p.y - el.offsetHeight / 2;
		return { deg: Math.atan2(x, -y) / RAD, r: Math.hypot(x, y) * 800 / Math.min(el.offsetWidth, el.offsetHeight) };
	};
	const down = (e)=>{
		if(e.button > 0){ return; }
		const p = read(e);
		const n = p.r <= R.edge + 14 && p.r >= R.tzIn ? TZOLKIN_DAYS : (p.r < R.tzIn && p.r >= R.hbIn ? HAAB_DAYS : 0);
		if(!n){ return; }
		drag.current = { n, last: p.deg, turned: 0, from: live, x: e.clientX, y: e.clientY, moved: false };
		if(e.currentTarget.setPointerCapture){ e.currentTarget.setPointerCapture(e.pointerId); }
	};
	const move = (e)=>{
		const d = drag.current;
		if(!d){ return; }
		if(!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4){ return; }
		if(!d.moved){ d.moved = true; setBusy(true); }
		const p = read(e);
		let step = p.deg - d.last;
		if(step > 180){ step -= 360; }else if(step < -180){ step += 360; }
		d.last = p.deg;
		d.turned += step;
		hold(Math.max(FIRST_JDN, d.from - d.turned * d.n / 360));
	};
	const up = (e)=>{
		const d = drag.current;
		drag.current = null;
		if(!d){ return; }
		setBusy(false);
		if(!d.moved){ go(jdn + Math.round(read(e).deg * d.n / 360)); return; }
		const to = Math.max(FIRST_JDN, Math.round(d.from - d.turned * d.n / 360));
		if(to === jdn){ settle(); }else{ go(to); }
	};
	const cancel = ()=>{ if(drag.current){ drag.current = null; setBusy(false); settle(); } };
	const key = (e)=>{
		const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 20, PageDown: -20 }[e.key];
		if(e.key === 'Home'){ e.preventDefault(); go(birth); return; }
		if(!d){ return; }
		e.preventDefault();
		go(jdn + d);
	};

	return (
		<>
			<div className={busy ? 'zfx-wheel is-dragging' : 'zfx-wheel'} ref={box} role="slider" tabIndex={0} aria-label="玛雅日轮"
				aria-valuemin={FIRST_JDN} aria-valuemax={birth + 36500} aria-valuenow={jdn} aria-valuetext={dayText(jdn)}
				onKeyDown={key} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}>
				<svg className="horosa-plain-text-board" viewBox="-400 -400 800 800" aria-hidden="true" focusable="false">
					<Ring kind="tz" n={TZOLKIN_DAYS} slot={tzolkinSlot(shown.days) + drift} groups={TZ_GROUPS} tickPath={TZ_TICKS} linePath={TZ_LINES} out={R.edge} inner={R.tzIn}
						birth={jdn === birth ? null : tzolkinSlot(mayanOf(birth, correlation).days)}
						label={(g, on)=><SignLabel name={sign(g.sign)} sign={g.sign} on={on} />} />
					<Ring kind="hb" n={HAAB_DAYS} slot={haabSlot(shown.days) + drift} groups={HB_MONTHS} tickPath={HB_TICKS} linePath={HB_LINES} out={R.hbOut} inner={R.hbIn}
						birth={jdn === birth ? null : haabSlot(mayanOf(birth, correlation).days)}
						label={(g, on)=><text className={on ? 'zfx-ring-label is-on' : 'zfx-ring-label'} y={5} textAnchor="middle">{g.name}</text>} />
					<path className="zfx-hand" d={`M0 ${-R.edge - 2}V${-R.edge + 14}M0 ${-R.tzIn - 5}V${-R.hbOut + 12}`} />
					<path className="zfx-hand-tip" d={`M-8 ${-R.edge - 14}H8L0 ${-R.edge}Z`} />
					<g className="zfx-hub" textAnchor="middle">
						<text className="zfx-hub-date" y="-196">{dayText(Math.max(FIRST_JDN, Math.round(live)))}</text>
						<GlyphMark sign={head.tzolkin.sign} y={-130} k={2.9} className="is-hero" />
						<text className="zfx-hub-name" data-horosa-prose="" y="-38">{`${head.tzolkin.number} ${sign(head.tzolkin.sign)}`}</text>
						<text className="zfx-hub-haab" y="-4">{`${head.haab.day} ${head.haab.name}`}</text>
						<path className="zfx-hub-rule" d="M-150 26H150" />
						{head.longCount.map((n, i)=>(
							<g key={LONG_UNITS[i][1]} transform={`translate(${(i - 2) * 76} 0)`}>
								<MayaNumMark n={n} y={72} k={1.25} />
								<text className="zfx-hub-count" y="132">{n}</text>
								<text className="zfx-hub-unit" y="154">{LONG_UNITS[i][1]}</text>
							</g>
						))}
						<text className="zfx-hub-unit" data-horosa-prose="" y="192">长历</text>
					</g>
				</svg>
			</div>
			<DayStrip jdn={jdn} birth={birth} min={FIRST_JDN} onGo={go} cell={(j)=>{
				const m = mayanOf(j, correlation);
				return <><DayGlyph sign={m.tzolkin.sign} size={26} /><span className="zfx-day-name">{`${m.tzolkin.number} ${sign(m.tzolkin.sign)}`}</span><span className="zfx-day-sub">{`${m.haab.day} ${m.haab.name}`}</span></>;
			}} />
		</>
	);
}
export { signCn, signLatin };
