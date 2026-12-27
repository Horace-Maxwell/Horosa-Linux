// 二十四山小罗盘:点一座山 = 定向首;拖外圈的指针 = 定到度。左栏「坐向」旁边弹出来用。
import React from 'react';
import { SHAN_ORDER, SHAN_CENTER_DEG } from '../fengshuiData';
import { getEffectiveScale } from '../../../utils/zoomDomain';
import { useUiScriptMode } from '../../../utils/uiEnglish';

const S = 320, C = S / 2, R1 = 138, R2 = 102, R3 = 64, RK = 150;   // 外圈轨道 RK 上走的是定度数的圆点
const pt = (r, deg)=>{ const a = (deg - 90) * Math.PI / 180; return [C + r * Math.cos(a), C + r * Math.sin(a)]; };
const f = (p)=>`${p[0].toFixed(2)} ${p[1].toFixed(2)}`;
const wedge = (deg, half, ro, ri)=>`M ${f(pt(ri, deg - half))} L ${f(pt(ro, deg - half))} A ${ro} ${ro} 0 0 1 ${f(pt(ro, deg + half))} L ${f(pt(ri, deg + half))} A ${ri} ${ri} 0 0 0 ${f(pt(ri, deg - half))} Z`;
const DIRS = [['北', 0], ['东北', 45], ['东', 90], ['东南', 135], ['南', 180], ['西南', 225], ['西', 270], ['西北', 315]];

export default function ShanDial({ view, onShan, onDeg }){
	useUiScriptMode();
	const svgRef = React.useRef(null);
	const dragging = React.useRef(false);
	const degAt = (e)=>{
		const el = svgRef.current;
		if(!el){ return null; }
		const box = el.getBoundingClientRect(), z = getEffectiveScale() || 1;
		// 指针坐标与矩形同在缩放后的坐标里,只取方向,比例不影响结果
		const dx = e.clientX - (box.left + box.width / 2), dy = e.clientY - (box.top + box.height / 2);
		if(Math.hypot(dx, dy) < 14 * z){ return null; }
		return Math.round(((Math.atan2(dx, -dy) * 180 / Math.PI) + 360) % 360 * 2) / 2 % 360;
	};
	const move = (e)=>{ if(!dragging.current){ return; } const d = degAt(e); if(d !== null){ onDeg(d); } };
	const onKeyDown = (e)=>{
		const step = e.shiftKey ? 0.1 : 0.5;
		const by = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? step : (e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -step : 0);
		if(!by){ return; }
		e.preventDefault();
		onDeg(Math.round((((view.xiangDeg + by) % 360) + 360) % 360 * 10) / 10);
	};
	const knob = pt(RK, view.xiangDeg), from = pt(R3, view.xiangDeg), to = pt(R3 + 12, view.xiangDeg);
	return (
		<div className="fsd-dial">
			<svg ref={svgRef} viewBox={`0 0 ${S} ${S}`} width={S} height={S} role="group" aria-label="二十四山，点一座山定向首">
				{SHAN_ORDER.map((s)=>{
					const deg = SHAN_CENTER_DEG[s], on = s === view.xiang, back = s === view.zuo;
					const at = pt((R1 + R2) / 2, deg);
					return (
						<g key={s} className={`fsd-dial-shan${on ? ' is-on' : ''}${back ? ' is-back' : ''}`} role="button" tabIndex={-1} aria-label={`向${s}`} onClick={()=>onShan(s)}>
							<path d={wedge(deg, 7.5, R1, R2)} />
							<text x={at[0]} y={at[1]} dy="0.36em" textAnchor="middle">{s}</text>
						</g>
					);
				})}
				{DIRS.map(([d, deg])=>{ const at = pt((R2 + R3) / 2, deg); return <text key={d} className="fsd-dial-dir" x={at[0]} y={at[1]} dy="0.36em" textAnchor="middle">{d}</text>; })}
				<circle cx={C} cy={C} r={R3} className="fsd-dial-core" />
				<line x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} className="fsd-dial-needle" />
				<circle cx={C} cy={C} r={RK} className="fsd-dial-track" />
				<g className="fsd-dial-knob" role="slider" tabIndex={0} aria-label="向首度数" aria-valuemin={0} aria-valuemax={360} aria-valuenow={view.xiangDeg} aria-valuetext={`${view.xiangDeg}°`}
					onKeyDown={onKeyDown}
					onPointerDown={(e)=>{ dragging.current = true; if(e.currentTarget.setPointerCapture){ e.currentTarget.setPointerCapture(e.pointerId); } }}
					onPointerMove={move} onPointerUp={()=>{ dragging.current = false; }} onPointerCancel={()=>{ dragging.current = false; }}>
					<circle cx={knob[0]} cy={knob[1]} r={8} />
				</g>
				<text x={C} y={C - 8} dy="0.36em" textAnchor="middle" className="fsd-dial-read">{`${view.xiangDeg}°`}</text>
				<text x={C} y={C + 16} dy="0.36em" textAnchor="middle" className="fsd-dial-sub">{view.text}</text>
			</svg>
		</div>
	);
}
