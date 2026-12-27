import React from 'react';
import { pointerLocalRatio } from '../../../utils/zoomDomain';

// 右栏左边那条线:按住往左拖加宽、往右拖收窄,双击回到原来的宽;键盘 ← → 一次 24px(WAI-ARIA APG:Window Splitter)。
// 拖的时候只改栏的宽度(直接写在元素上),松手才记下来 —— 正文几百段不必每一帧都重画一遍。
export const SIDE_W = 340;
export const SIDE_MIN = 300;
export const clampSideWidth = (w, max)=>Math.round(Math.max(SIDE_MIN, Math.min(Math.max(SIDE_MIN, max || SIDE_W), Number(w) || SIDE_W)));

export default function SideGrip({ width, max, onWidth }){
	const ref = React.useRef(null);
	const [drag, setDrag] = React.useState(false);
	const live = React.useRef(width);
	live.current = drag ? live.current : width;
	const host = ()=>(ref.current ? ref.current.parentElement : null);
	const paint = (w)=>{ const el = host(); live.current = w; if(el){ el.style.width = `${w}px`; el.style.flexBasis = `${w}px`; } if(ref.current){ ref.current.setAttribute('aria-valuenow', `${w}`); } };
	const onDown = (e)=>{
		if(e.button){ return; }
		const el = host();
		if(!el){ return; }
		e.preventDefault();
		const { kx } = pointerLocalRatio(el);   // 界面缩放时,指针走的路折回布局里的 px
		const from = e.clientX;                 // 只看从按下起走了多远:按在线的哪一侧都不跳一下
		const grip = ref.current;
		try{ grip.setPointerCapture(e.pointerId); }catch(x){ /* 不支持:照样收窗口事件 */ }
		setDrag(true);
		let raf = 0; let last = width;
		const move = (ev)=>{ last = clampSideWidth(width + (from - ev.clientX) * kx, max); if(!raf){ raf = requestAnimationFrame(()=>{ raf = 0; paint(last); }); } };
		const up = ()=>{
			grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', up);
			if(raf){ cancelAnimationFrame(raf); }
			paint(last); setDrag(false);
			if(last !== width){ onWidth(last); }
		};
		grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
	};
	const onKey = (e)=>{
		const step = { ArrowLeft: 24, ArrowRight: -24 }[e.key];
		const to = step ? width + step : (e.key === 'Home' ? max : (e.key === 'End' ? SIDE_MIN : null));
		if(to === null){ return; }
		e.preventDefault(); e.stopPropagation();
		onWidth(clampSideWidth(to, max));
	};
	return (
		<div ref={ref} className={`dianji-side-grip${drag ? ' is-drag' : ''}`} role="separator" aria-orientation="vertical" aria-label="右栏宽度" tabIndex={0}
			aria-valuemin={SIDE_MIN} aria-valuemax={max} aria-valuenow={width} title="拖动调宽，双击还原" onPointerDown={onDown} onDoubleClick={()=>onWidth(SIDE_W)} onKeyDown={onKey} />
	);
}
