// 天文馆 · 这一夜的高度曲线:正午到次日正午,选中的天体有多高。底色越亮天越亮;按住拖动就在这一夜里走时间。
import { useCallback, useMemo, useRef } from 'react';
import { pointerToLocal } from '../../utils/zoomDomain';
import { clock, dayStart, zoneDays } from './sky/observer';

const W = 284, H = 96, TOP = 14, BASE = 70, LOW = -14;
const yOf = (alt)=>BASE - Math.max(LOW, Math.min(90, alt)) / 90 * (BASE - TOP);
const glow = (sun)=>Math.max(0, Math.min(1, (sun + 18) / 17));

export function NightCurve({ track, jd, base, name, onGo }){
	const box = useRef(null), from = track[0].t, to = track[track.length - 1].t;
	const xOf = useCallback((t)=>(t - from) / (to - from) * W, [from, to]);
	const drawn = useMemo(()=>{
		// 地平线上下分开画:在天上的实、在地下的淡
		const up = [], down = [];
		let run = null;
		track.forEach((p, i)=>{
			const above = p.alt >= 0, at = `${xOf(p.t).toFixed(1)} ${yOf(p.alt).toFixed(1)}`;
			if(run && run.above !== above){
				const q = track[i - 1], k = q.alt / (q.alt - p.alt), x = `${xOf(q.t + (p.t - q.t) * k).toFixed(1)} ${yOf(0).toFixed(1)}`;
				run.pts.push(x); run = null;
				(above ? up : down).push(run = { above, pts: [x] });
			}
			if(!run){ (above ? up : down).push(run = { above, pts: [] }); }
			run.pts.push(at);
		});
		const path = (list)=>list.map((r)=>`M${r.pts.join('L')}`).join('');
		return { up: path(up), down: path(down), sky: track.filter((p, i)=>i % 2 === 0).map((p)=>[(p.t - from) / (to - from), glow(p.sun)]), top: track.reduce((m, p)=>(p.alt > m.alt ? p : m)) };
	}, [track, from, to, xOf]);
	const now = Math.max(from, Math.min(to, jd)), i = Math.min(track.length - 2, Math.floor((now - from) / (to - from) * (track.length - 1))), a = track[i], b = track[i + 1], alt = a.alt + (b.alt - a.alt) * (now - a.t) / (b.t - a.t);
	const go = (t)=>onGo(Math.max(from, Math.min(to - 1 / 1440, t)));
	const pick = (ev)=>{ const el = box.current; go(from + pointerToLocal(ev, el).x / el.clientWidth * (to - from)); };
	const key = (ev)=>{ const d = { ArrowLeft: -10, ArrowDown: -10, ArrowRight: 10, ArrowUp: 10, PageDown: -60, PageUp: 60 }[ev.key]; if(d){ ev.preventDefault(); go(now + d / 1440); } };
	const midnight = dayStart(from + 1, zoneDays(base)), marks = [[midnight - 0.25, '18:00'], [midnight, '0:00'], [midnight + 0.25, '6:00']];
	const peak = xOf(drawn.top.t), side = peak < 24 ? 'start' : (peak > W - 24 ? 'end' : 'middle');
	return (
		<div ref={box} className="sky-curve" role="slider" tabIndex={0} aria-label={`${name}在这一夜里的高度，拖动改时刻`} aria-valuemin={0} aria-valuemax={1440} aria-valuenow={Math.round((now - from) * 1440)} aria-valuetext={`${clock(now, base)}，${Math.round(alt)}°`} onKeyDown={key}
			onPointerDown={(ev)=>{ if(ev.button){ return; } if(ev.currentTarget.setPointerCapture){ ev.currentTarget.setPointerCapture(ev.pointerId); } pick(ev); }}
			onPointerMove={(ev)=>{ if(ev.buttons & 1){ pick(ev); } }}>
			<svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
				<defs><linearGradient id="sky-curve-day">{drawn.sky.map(([k, v])=><stop key={k} offset={k.toFixed(4)} stopOpacity={(v * 0.22).toFixed(3)} />)}</linearGradient></defs>
				<rect x="0" y="0" width={W} height={yOf(LOW)} rx="6" fill="url(#sky-curve-day)" />
				<path className="sky-curve-grid" d={[30, 60].map((h)=>`M0 ${yOf(h).toFixed(1)}H${W}`).join('')} />
				<path className="sky-curve-ground" d={`M0 ${yOf(0)}H${W}`} />
				<path className="sky-curve-down" d={drawn.down} /><path className="sky-curve-up" d={drawn.up} />
				{drawn.top.alt > 0 ? <text className="sky-curve-top" x={peak} y={Math.max(11, yOf(drawn.top.alt) - 6)} textAnchor={side}>{`${Math.round(drawn.top.alt)}°`}</text> : null}
				<path className="sky-curve-now" d={`M${xOf(now).toFixed(1)} 0V${yOf(LOW)}`} />
				<circle className="sky-curve-dot" cx={xOf(now)} cy={yOf(alt)} r="4.5" />
				{marks.map(([t, text])=><text key={text} className="sky-curve-hour" x={xOf(t)} y={H - 2} textAnchor="middle">{text}</text>)}
			</svg>
		</div>
	);
}
