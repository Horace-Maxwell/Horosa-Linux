// 人类图中栏:九个中心、三十六条通道、六十四门,左右各十三点。点中心、门、通道或哪一点,右栏就讲它。
import React from 'react';
import { HD_CENTER_CN, HD_POINT_CN } from '../../utils/zhufangArts';
import { useUiScriptMode } from '../../utils/uiEnglish';
import useBoxWidth from '../../utils/useBoxWidth';
import { HD_CHANNEL } from './zhufangText';
import { BOARD, CENTERS, centerLabel, gateAt, channelPoints, halfOf, pathOf } from './bodyGraph';

// 日文界面里「脑」留一个字:译名四个字,会压到两边的 17、11
const CENTER_SHORT = { ...HD_CENTER_CN, g: '自我', heart: '意志', spleen: '直觉' };
const GATES = Array.from({ length: 64 }, (_, i)=>i + 1);

export function litGates(hd){
	const out = {};
	hd.personality.forEach((r)=>{ out[r.gate] = 'per'; });
	hd.design.forEach((r)=>{ out[r.gate] = out[r.gate] && out[r.gate] !== 'des' ? 'both' : 'des'; });
	return out;
}

function Points({ title, rows, side, pick, onPick }){
	return (
		<div className={`zfx-hd-points is-${side}`}>
			<div className="zfx-hd-points-title">{title}</div>
			{rows.map((r)=>(
				<button type="button" key={r.id} className="zfx-hd-point" aria-pressed={!!pick && pick.kind === 'gate' && pick.id === r.gate} onClick={()=>onPick({ kind: 'gate', id: r.gate })}>
					<span>{HD_POINT_CN[r.id] || r.id}</span><strong>{`${r.gate}.${r.line}`}</strong>
				</button>
			))}
		</div>
	);
}

// 图上三种颜色各是什么
export function HumanDesignLegend(){
	return (
		<div className="zfx-moved zfx-hd-legend">
			<span><i className="is-per" aria-hidden="true" />个人</span>
			<span><i className="is-des" aria-hidden="true" />设计</span>
			<span><i className="is-both" aria-hidden="true" />两者都有</span>
			<span><i className="is-on" aria-hidden="true" />有定义的中心</span>
		</div>
	);
}

export default function HumanDesignStage({ hd, pick, onPick }){
	const [box, w] = useBoxWidth();
	const mode = useUiScriptMode();
	const enough = mode === 'en' || mode === 'ja' ? 680 : 560;   // 英日的星名长,两列点更占地方
	const lit = litGates(hd);
	const isPick = (kind, id)=>!!pick && pick.kind === kind && pick.id === id;
	const whole = (a, b)=>!!lit[a] && !!lit[b];
	const act = (kind, id)=>({ onClick: ()=>onPick(isPick(kind, id) ? null : { kind, id }) });
	return (
		<div className={w && w < enough ? 'zfx-hd is-narrow' : 'zfx-hd'} ref={box}>
			<Points title="设计" rows={hd.design} side="des" pick={pick} onPick={onPick} />
			<svg className="zfx-hd-board horosa-plain-text-board" viewBox={`0 0 ${BOARD.w} ${BOARD.h}`} role="group" aria-label="人类图体图">
				<g className="zfx-hd-bases">{HD_CHANNEL.map(([a, b])=><path key={`${a}-${b}`} d={pathOf(channelPoints(a, b))} />)}</g>
				{HD_CHANNEL.map(([a, b])=>{
					const pts = channelPoints(a, b);
					return [[a, true], [b, false]].map(([g, first])=>{
						const how = lit[g];
						if(!how){ return null; }
						const d = pathOf(halfOf(pts, first));
						return (
							<g key={`${a}-${b}-${g}`} className={`zfx-hd-half${whole(a, b) ? ' is-whole' : ''}`}>
								<path className={how === 'des' ? 'is-des' : 'is-per'} d={d} />
								{how === 'both' ? <path className="is-des is-dash" d={d} /> : null}
							</g>
						);
					});
				})}
				{/* 看不见的宽线接点击:通道本身只有几像素宽 */}
				{HD_CHANNEL.map(([a, b])=><path key={`hit-${a}-${b}`} className={isPick('channel', `${a}-${b}`) ? 'zfx-hd-hit is-pick' : 'zfx-hd-hit'} d={pathOf(channelPoints(a, b))} {...act('channel', `${a}-${b}`)}><title>{`${a}–${b}`}</title></path>)}
				{Object.keys(CENTERS).map((k)=>{
					const on = hd.defined.indexOf(k) >= 0;
					const [x, y] = centerLabel(k);
					return (
						<g key={k} className={`zfx-hd-center${on ? ' is-on' : ''}${isPick('center', k) ? ' is-pick' : ''}`} role="button" tabIndex={0} aria-pressed={isPick('center', k)} aria-label={HD_CENTER_CN[k]} {...act('center', k)}
							onKeyDown={(e)=>{ if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); act('center', k).onClick(); } }}>
							<path d={`${pathOf(CENTERS[k])}Z`} />
							{on ? <path className="zfx-hd-tint" d={`${pathOf(CENTERS[k])}Z`} /> : null}
							<text data-horosa-prose={k === 'ajna' ? undefined : ''} className={k === 'ajna' || k === 'heart' || mode === 'ja' ? 'is-small' : undefined} x={x} y={y + 5} textAnchor="middle">{CENTER_SHORT[k]}</text>
						</g>
					);
				})}
				{GATES.map((g)=>{
					const [x, y] = gateAt(g);
					const how = lit[g];
					return (
						<g key={g} className={`zfx-hd-gate${how ? ` is-${how}` : ''}${isPick('gate', g) ? ' is-pick' : ''}`} {...act('gate', g)}>
							<circle cx={x} cy={y} r="10.500" />
							{how === 'both' ? <path d={`M${x} ${y - 10.5}A10.5 10.5 0 0 0 ${x} ${y + 10.5}Z`} /> : null}
							<text x={x} y={y + 4} textAnchor="middle">{g}</text>
						</g>
					);
				})}
			</svg>
			<Points title="个人" rows={hd.personality} side="per" pick={pick} onPick={onPick} />
		</div>
	);
}
