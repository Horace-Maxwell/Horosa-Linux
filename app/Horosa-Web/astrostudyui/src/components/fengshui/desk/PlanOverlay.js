// 九宫结果叠在用户自己的户型图上:屋里只淡淡染吉凶两色(平的不染),字牌一律挂在外墙外面,不盖房间;中宫写在正中。
// 点一方 = 右栏看这一方。图上放过的标记(门、灶、床 …)一并画出来,好对着看。
import React from 'react';
import { CellFace } from './NinePalaceBoard';
import { planGrid, planFan, tagAnchors, GONG_DIR } from './boardGeom';
import { toDisplayScript } from '../../../utils/scriptMode';
import { useUiScriptMode } from '../../../utils/uiEnglish';

const GAP = 13;   // 字牌离外墙多远:压在墙上的门窗标记(半径十像素)露得全
const toneOf = (c)=>{
	if(!c){ return ''; }
	if(c.tone === 'good' || c.tone === 'bad'){ return c.tone; }
	return '';
};
// 左右两边的字牌要留多宽:按小字那一行最长的估(一个汉字约 13 像素,数字字母减半),字牌自己最宽 132
export function sideNeed(cells, pair){
	const wide = (t)=>`${t || ''}`.split('').reduce((n, ch)=>n + (ch.charCodeAt(0) > 0x2e7f ? 13 : 7), 0);
	const need = Math.max(0, ...Object.keys(cells).map((g)=>wide(cells[g].sub))) + 20;
	return Math.max(pair ? 90 : 80, Math.min(132, need) + GAP + 3);
}
// 图放多大:图连同外墙外的字牌都放得下
export function overlayFit(box, plan, rect, side, cap){
	const w = plan.w || 1, h = plan.h || 1;
	const W = Math.max(240, box.w || 560), H = Math.max(200, box.h || 520);
	const a = (Number(rect.rotation) || 0) * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
	const hw = (rect.w * c + rect.h * s) / 2, hh = (rect.w * s + rect.h * c) / 2;
	const cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2;
	let k = Math.min(W / w, H / h), pad = { l: 0, t: 0, r: 0, b: 0 };
	for(let i = 0; i < 8; i += 1){
		pad = { l: Math.max(0, side - (cx - hw) * k), r: Math.max(0, side - (w - cx - hw) * k), t: Math.max(0, cap - (cy - hh) * k), b: Math.max(0, cap - (h - cy - hh) * k) };
		k = Math.max(0.01, Math.min((W - pad.l - pad.r) / w, (H - pad.t - pad.b) / h));
	}
	return { k, pad };
}

export default function PlanOverlay({ data, plan, north, opts, box, picked, hover, onPick, onHover }){
	const mode = useUiScriptMode(), en = mode === 'en';   // 日文字牌与标记都是汉字,宽窄同中文(mode 为 'ja' 时走中文那一支)
	const w = plan.w || 1, h = plan.h || 1;
	const rect = plan.rect || { x: 0, y: 0, w, h, rotation: 0 };
	const cells = data.cells || {};
	const pair = Object.keys(cells).some((g)=>cells[g].mains);
	const { k, pad } = overlayFit(box, plan, rect, en ? 150 : sideNeed(cells, pair), pair ? 82 : 80);
	const fan = opts.planSplit === 'fan';
	const parts = fan ? planFan(rect, north) : planGrid(rect, north);
	const tags = tagAnchors(rect, north, opts.planSplit);
	const middle = [rect.x + rect.w / 2, rect.y + rect.h / 2];
	const px = (p)=>({ left: pad.l + p[0] * k, top: pad.t + p[1] * k });
	const live = (g)=>({ onMouseEnter: ()=>onHover(g), onMouseLeave: ()=>onHover(0) });
	return (
		<div data-horosa-export-root="fengshui" data-figure-keep="1" className="fsd-figure">
		<div className="fsd-plan" style={{ width: Math.round(w * k + pad.l + pad.r), height: Math.round(h * k + pad.t + pad.b) }}>
			<img src={plan.src} alt="户型图" draggable={false} style={{ left: pad.l, top: pad.t, width: w * k, height: h * k }} />
			<svg className="fsd-plan-layer" style={{ left: pad.l, top: pad.t, width: w * k, height: h * k, '--fsd-alpha': opts.planAlpha }} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
				{parts.map((p)=>{
					const tone = p.gong === 5 ? '' : toneOf(cells[p.gong]);
					const points = p.poly.map((q)=>q.map((n)=>n.toFixed(1)).join(',')).join(' ');
					return <polygon key={p.gong} className={`fsd-plan-part${tone ? ` is-${tone}` : ''}${picked === p.gong ? ' is-picked' : ''}${hover === p.gong ? ' is-hover' : ''}`} points={points} vectorEffect="non-scaling-stroke"
						{...(p.gong !== 5 || (data.center && data.center.pick) ? { onClick: ()=>onPick(p.gong), ...live(p.gong) } : null)} />;
				})}
			</svg>
			{opts.planMarks ? (plan.markers || []).map((m)=>(
				<i key={m.id} className="fsd-plan-mark" title={m.label} style={{ ...px([m.x, m.y]), '--chip': m.color }}>{en ? toDisplayScript(m.label, 'fengshui') : m.short}</i>
			)) : null}
			{data.center ? <div className="fsd-plan-tag is-center" style={px(middle)}><CellFace cell={{ ...data.center, lines: [] }} /></div> : null}
			{tags.map((t)=>{
				const c = cells[t.gong] || {}, tone = toneOf(c), at = px(t.at);
				const [dx, dy] = t.dir;
				return (
					<button type="button" key={t.gong} className={`fsd-plan-tag${tone ? ` is-${tone}` : ''}${picked === t.gong ? ' is-picked' : ''}${hover === t.gong ? ' is-hover' : ''}`} aria-pressed={picked === t.gong}
						style={{ ...at, transform: `translate(calc(-50% + ${(dx * 50).toFixed(1)}% + ${(dx * GAP).toFixed(1)}px), calc(-50% + ${(dy * 50).toFixed(1)}% + ${(dy * GAP).toFixed(1)}px))` }}
						onClick={()=>onPick(t.gong)} {...live(t.gong)}>
						<span className="fsd-plan-dir">{GONG_DIR[t.gong]}</span>
						<CellFace cell={{ ...c, lines: [] }} />
					</button>
				);
			})}
		</div>
		</div>
	);
}
