// 户型图两法的中栏:画布、浮在上面的一条工具、左边的标记栏、下面一行提示;没有图时是开始页。
// 画布节点由页面本体拿着(引擎要一直连着它),这里只管周围的东西和随主题重画。
import React from 'react';
import useBoxWidth from '../../../utils/useBoxWidth';
import { watchChartAppearance } from '../../../utils/chartDrawGuard';
import PlanToolbar from './PlanToolbar';
import PlanPalette, { DRAG_TYPE } from './PlanPalette';
import PlanStart from './PlanStart';
import { hintOf } from './planKit';

const STATUS_MS = 3600;

// 刚做完一步的回话:过几秒自己收掉
function useFading(text, stamp){
	const [shown, setShown] = React.useState('');
	React.useEffect(()=>{
		setShown(text || '');
		if(!text){ return undefined; }
		const t = setTimeout(()=>setShown(''), STATUS_MS);
		return ()=>clearTimeout(t);
	}, [text, stamp]);
	return shown;
}

export default function PlanCanvas({ vm, engine: e, canvasRef, chip, palette, onPalette, onPickImage, onBlank, busy, back, disc }){
	const [ref, width] = useBoxWidth();
	const naqi = vm.techMode !== 'bagua';
	const ready = vm.imgLoaded;
	const open = ready && palette;
	const tight = width > 0 && width < 600;   // 窄:标记栏盖在图上,拿起一种就收起来,让出图来放
	const [side, setSide] = React.useState(0);
	const status = useFading(vm.status, `${vm.mode}|${(vm.markers || []).length}|${vm.selectedMarkerId}`);
	const hint = hintOf(vm);
	React.useEffect(()=>watchChartAppearance(()=>{ if(e){ e.drawAll(); } }), [e]);
	// 工具条、标记栏、提示各占一边,图摆在剩下的地方
	React.useLayoutEffect(()=>{
		const el = open && ref.current ? ref.current.querySelector('.fsd-palette') : null;
		setSide(el && !tight ? el.offsetWidth + 20 : 0);
	}, [open, width, tight, naqi, ref]);
	React.useEffect(()=>{ if(e && ready){ e.setInset({ l: side || 14, t: 64, r: 14, b: 54 }); } }, [e, ready, side]);
	// 从标记栏拖到图上
	const over = (ev)=>{ if(Array.from(ev.dataTransfer.types || []).indexOf(DRAG_TYPE) >= 0){ ev.preventDefault(); ev.stopPropagation(); ev.dataTransfer.dropEffect = 'copy'; } };
	const drop = (ev)=>{
		const type = ev.dataTransfer.getData(DRAG_TYPE);
		if(!type || !e){ return; }
		ev.preventDefault(); ev.stopPropagation();
		e.dropMarker(type, ev);
	};
	return (
		<div className="fsd-plancanvas" ref={ref}>
			<div className="horosa-fengshui-canvas-host" onDragOver={over} onDrop={drop}>
				<canvas ref={canvasRef} data-figure-omit={ready && !disc ? undefined : ''} className="horosa-fengshui-canvas" role="img" aria-label={`户型图画布，已放 ${(vm.markers || []).length} 个标记；每个标记的方位与判断列在右边`} />
			</div>
			{ready && disc ? <div className="fsd-disc-over">{disc}</div> : null}
			{ready ? (disc ? null :
				<>
					<PlanToolbar vm={vm} engine={e} width={width} palette={open} onPalette={(v)=>{ onPalette(v); if(!v && vm.mode === 'placeMarker'){ e.cancelTool(); } }} onPickImage={onPickImage} />
					{open ? <PlanPalette vm={vm} engine={e} chip={chip} onPick={tight ? ()=>onPalette(false) : null} onClose={()=>{ onPalette(false); if(vm.mode === 'placeMarker'){ e.cancelTool(); } }} /> : null}
					<div className="fsd-hint-row" style={{ paddingLeft: side }} aria-live="polite">
						{hint ? (
							<p className="fsd-hint">
								<span>{hint}</span>
								{vm.mode === 'drawRect' ? <button type="button" className="fsd-link" onClick={()=>e.frameWholeImage()}>整张图就是房子</button> : null}
								<button type="button" className="fsd-link" onClick={()=>e.cancelTool()}>取消</button>
							</p>
						) : back ? (
							<p className="fsd-hint"><span>框好了，接着看</span><button type="button" className="fsd-link" onClick={back.onClick}>{back.label}</button></p>
						) : (status ? <p className="fsd-hint is-done"><span>{status}</span></p> : null)}
					</div>
				</>
			) : <PlanStart onPickImage={onPickImage} onBlank={onBlank} busy={busy} disc={disc} />}
		</div>
	);
}
