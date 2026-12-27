// 开场的一叠牌、洗牌那一下、亲手挑牌时摊开的扇面。画的都是牌背。
import React from 'react';
import { CardBack } from './CardFace';

const FAN = Array.from({ length: 9 }, (_, i)=>i - 4);
const STACK = Array.from({ length: 12 }, (_, i)=>i);

/** 开场:一手半展开的牌 */
export function HallFan(){
	return (
		<div className="trt-fan" aria-hidden="true">
			{FAN.map((k)=><span key={k} className="trt-fan-card" style={{ '--trt-k': k }}><CardBack /></span>)}
		</div>
	);
}

/** 洗牌:一叠牌左右交错两次再合拢 */
export function ShuffleStack(){
	return (
		<div className="trt-shuffle" role="status" aria-label="正在洗牌">
			{STACK.map((k)=>(
				<span key={k} className={`trt-shuffle-card ${k % 2 ? 'is-right' : 'is-left'}`} style={{ '--trt-k': k }}><CardBack /></span>
			))}
		</div>
	);
}

/**
 * 亲手挑:洗好的整副牌背面朝上摊成几道弧,点哪张就是哪张。
 * deck = [{ id, reversed }](洗好的次序);picked = 已挑的下标;need = 要几张(null = 翻到第一张逆位为止)
 */
export function FanPick({ count, picked, onPick, need, label, onCancel, onAgain }){
	const rows = count <= 40 ? 2 : 3;
	const per = Math.ceil(count / rows);
	return (
		<div className="trt-pick" aria-label="挑牌">
			<div className="trt-pick-head">
				<h2 className="xq-hall-title">凭感觉，一张一张挑</h2>
				<p className="trt-pick-next">
					{need === null
						? <span>翻到第一张逆位为止</span>
						: <><b>{picked.length + 1}</b><i>/</i><span>{need}</span><em>{label}</em></>}
				</p>
			</div>
			<div className="trt-pick-rows">
				{Array.from({ length: rows }, (_, r)=>{
					const ids = Array.from({ length: Math.min(per, count - r * per) }, (_x, k)=>r * per + k);
					const mid = (ids.length - 1) / 2;
					return (
						<div className="trt-pick-row" key={r}>
							{ids.map((i, k)=>{
								const gone = picked.indexOf(i) >= 0;
								return (
									<button
										key={i} type="button" className={`trt-pick-card${gone ? ' is-gone' : ''}`} disabled={gone}
										style={{ '--trt-turn': `${((k - mid) * 1.15).toFixed(2)}deg`, '--trt-drop': `${(((k - mid) / Math.max(1, mid)) ** 2 * 22).toFixed(1)}px` }}
										aria-label="挑这张" onClick={()=>onPick(i)}
									><CardBack /></button>
								);
							})}
						</div>
					);
				})}
			</div>
			<div className="xq-hall-links">
				<button type="button" className="xq-hall-link" onClick={onAgain}>重新洗一遍</button>
				<button type="button" className="xq-hall-link" onClick={onCancel}>不挑了</button>
			</div>
		</div>
	);
}
