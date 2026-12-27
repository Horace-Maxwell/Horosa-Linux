// 一排可以点亮的小块(可多选)。items = [{ key, label, on, title, tone }];说明长的悬停看全文。
import React from 'react';

export default function Chips({ items, onToggle, label }){
	return (
		<div className="fsd-chips" role="group" aria-label={label}>
			{items.map((x)=>(
				<button key={x.key} type="button" title={x.title} aria-pressed={!!x.on} className={`fsd-chip${x.on ? ' is-on' : ''}`} onClick={()=>onToggle(x.key, !x.on)}>{x.label}</button>
			))}
		</div>
	);
}

// 带一句说明的选项卡片(水形、穴形、三大格这类要看着说明选的)。tone 只染名字。
export function PickCards({ title, hint, items, onToggle }){
	return (
		<section className="fsd-cards">
			<h3 className="fsd-stage-sub">{title}{hint ? <small>{hint}</small> : null}</h3>
			<div className="fsd-cards-grid" role="group" aria-label={title}>
				{items.map((x)=>(
					<button key={x.key} type="button" aria-pressed={!!x.on} className={`fsd-pick${x.on ? ' is-on' : ''}${x.tone ? ` is-${x.tone}` : ''}`} onClick={()=>onToggle(x.key, !x.on)}>
						{/* 单字的水形 / 穴形名(冲、节)另走一份译表:这两个字在别处是「冲合」「节气」 */}
						<b data-horosa-i18n="fsshape fengshui">{x.label}</b>{x.def ? <span>{x.def}</span> : null}
					</button>
				))}
			</div>
		</section>
	);
}
