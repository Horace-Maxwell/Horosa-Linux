// 「放标记」拿起来以后,画布左边的一栏:先选一种,再点图上的位置;也可以直接拖到图上。
import React from 'react';
import { XQIconButton } from '../../xq-ui';
import { PALETTES } from './planKit';

export const DRAG_TYPE = 'application/x-horosa-marker';

export default function PlanPalette({ vm, engine: e, chip, onPick, onClose }){
	const groups = PALETTES[vm.techMode === 'bagua' ? 'bagua' : 'naqi'];
	const armed = vm.mode === 'placeMarker';
	const count = (vm.techMode === 'bagua' ? ((vm.bagua || {}).members || []).concat((vm.bagua || {}).features || []) : ((vm.naqi || {}).markers || [])).length;
	return (
		<div className={`fsd-palette${onPick ? ' is-over' : ''}`} role="region" aria-label="放标记">
			<header><b>放标记</b><XQIconButton iconName="close" aria-label="收起" title="收起" onClick={onClose} /></header>
			<div className="fsd-palette-list">
				{groups.map((g)=>(
					<section key={g.key}>
						<h4>{g.label}</h4>
						<div className="fsd-palette-chips">
							{g.types.map((t)=>chip(t, { active: armed && vm.markerType === t.id, onClick: ()=>{ e.setMarkerType(t.id); e.startPlaceMarker(); if(onPick){ onPick(); } }, draggable: !onPick, onDragStart: (ev)=>{ ev.dataTransfer.setData(DRAG_TYPE, t.id); ev.dataTransfer.effectAllowed = 'copy'; } }))}
						</div>
					</section>
				))}
			</div>
			<footer>
				<button type="button" className="fsd-link" disabled={!armed} title="不用鼠标点位置：先放在房屋正中，再用方向键挪" onClick={()=>e.placeMarkerAtCenter()}>放在正中</button>
				<button type="button" className="fsd-link" disabled={!count} onClick={()=>e.clearMarkers()}>清空标记</button>
			</footer>
		</div>
	);
}
