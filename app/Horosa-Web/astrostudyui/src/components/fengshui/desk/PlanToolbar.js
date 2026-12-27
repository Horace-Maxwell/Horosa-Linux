// 画布上浮着的一条工具:换图、框房屋、画门(或正北)、放标记、撤销重做、缩放、拖动、吸附。拿着哪一件,那一件就亮着。
import React from 'react';
import { Tooltip } from 'antd';
import PlanIcon from './planIcons';
import { useUiLongLabels } from '../../../utils/uiEnglish';

function Tool({ icon, label, title, on, disabled, onClick, bare }){
	const name = bare ? label : undefined;
	const btn = (
		<button type="button" className={`fsd-tool${on ? ' is-on' : ''}${bare ? ' is-bare' : ''}`} aria-pressed={on === undefined ? undefined : !!on} aria-label={name} title={disabled ? title || name : undefined} disabled={disabled} onClick={onClick}>
			<PlanIcon name={icon} />{bare ? null : <span>{label}</span>}
		</button>
	);
	// 点不了的不套悬浮提示(组件库会另包一层,样子就变了),用系统自带的
	return !disabled && (title || bare) ? <Tooltip title={title || label} mouseEnterDelay={0.5} placement="bottom">{btn}</Tooltip> : btn;
}

export default function PlanToolbar({ vm, engine: e, width, palette, onPalette, onPickImage }){
	const long = useUiLongLabels();
	const naqi = vm.techMode !== 'bagua';
	const room = width > 0 ? width : 9999;
	const tight = room < (long ? 860 : 680);
	const tiny = room < (long ? 740 : 645);
	const snug = room < 490 || (long && room < 800);
	const arm = (mode, start)=>()=>{ if(vm.mode === mode){ e.cancelTool(); } else { start(); } };
	return (
		<div className={`fsd-toolbar${snug ? ' is-snug' : ''}${room < 450 ? ' is-tiny' : ''}`} role="toolbar" aria-label="图上的工具">
			<Tool icon="image" label="换图" bare={tight} title={tight ? '换一张户型图' : ''} onClick={onPickImage} />
			<i className="fsd-tool-gap" aria-hidden="true" />
			<Tool icon="frame" label="框房屋" bare={tiny} on={vm.mode === 'drawRect'} onClick={arm('drawRect', ()=>e.startDrawRect())} />
			{naqi
				? <Tool icon="door" label="画入户门" bare={tiny} on={vm.mode === 'drawDoorLine'} onClick={arm('drawDoorLine', ()=>e.startDrawDoor())} />
				: <Tool icon="north" label="画正北" bare={tiny} on={vm.mode === 'drawBaguaNorth'} onClick={arm('drawBaguaNorth', ()=>e.startBaguaNorth())} />}
			<Tool icon="marker" label="放标记" bare={tiny} on={palette} onClick={()=>onPalette(!palette)} />
			<i className="fsd-tool-gap" aria-hidden="true" />
			<Tool icon="undo" label="撤销" bare title="撤销（Ctrl+Z）" disabled={!vm.canUndo} onClick={()=>e.undo()} />
			<Tool icon="redo" label="重做" bare title="重做（Ctrl+Shift+Z）" disabled={!vm.canRedo} onClick={()=>e.redo()} />
			<i className="fsd-tool-gap" aria-hidden="true" />
			<Tool icon="minus" label="缩小" bare onClick={()=>e.zoomOut()} />
			<span className="fsd-tool-zoom">{`${vm.zoomPct}%`}</span>
			<Tool icon="plus" label="放大" bare onClick={()=>e.zoomIn()} />
			<Tool icon="fit" label="适合窗口" bare onClick={()=>e.resetView()} />
			<i className="fsd-tool-gap" aria-hidden="true" />
			<Tool icon="hand" label="拖动画面" bare on={vm.panMode} onClick={()=>e.togglePan()} />
			<Tool icon="snap" label="吸附到墙和中线" bare on={vm.snapEnabled} onClick={()=>e.toggleSnap()} />
		</div>
	);
}
