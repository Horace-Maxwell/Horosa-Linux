import React from 'react';
import { scrollPosOf, viewLenOf, offsetAlong } from './readAxis';

// 翻到新的一卷:先画眼前这两屏的段落,其余的先占着位子(同一个外框,里头空着),随后每一帧补一批,通常两三百毫秒内补完。
// 一卷可有五百多段,一次全画出来画面要停一下。读者一有要用到后面段落的动作(滚到附近、按键、点正文 / 目录 / 右栏、选字、复制、打印),
// 当场把剩下的一次补齐,补齐后与一次全画的没有分别。
export const FILL_STEP = 48;
export const firstFill = (viewH, fontPx)=>Math.max(40, Math.ceil((viewH * 2) / (fontPx * 2.2)));   // 一段至少占两行多:两屏最多这么多段
const LATEST_MS = 1200;   // 不管怎样这么久以后一定补齐(窗口被盖住时没有帧)

// 翻卷本身的键与按钮不算「要用到后面的段落」:连着翻几卷时不必把马上要换掉的这一卷补完
const turnsOnly = (e)=>(e.type === 'keydown' ? (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Shift') && !e.metaKey && !e.ctrlKey && !e.altKey : !!(e.target && e.target.closest && e.target.closest('[data-dj-tb="turn"]')));

/** 现在画到第几段(不含);turn = 这份正文是刚翻到的一卷、从卷首读起;whole = 这会儿要整卷都在 */
export default function useChapterFill({ data, count, turn, whole, viewH, fontPx, boxRef }){
	const st = React.useRef({ data: null, hi: 0, seen: false }).current;   // seen = 眼前两屏已经画出来过
	const [, redraw] = React.useReducer((n)=>n + 1, 0);
	if(st.data !== data){ st.data = data; st.seen = false; st.hi = turn && !(typeof document !== 'undefined' && document.visibilityState === 'hidden') ? firstFill(viewH, fontPx) : count; }
	if(whole || st.hi > count){ st.hi = count; }
	const { hi } = st;
	const filling = hi < count;
	React.useEffect(()=>{
		if(!filling){ return undefined; }
		let id = 0;
		const more = ()=>{ st.hi = Math.min(count, st.hi + FILL_STEP); redraw(); };
		id = requestAnimationFrame(()=>{ if(st.seen){ more(); }else{ st.seen = true; id = requestAnimationFrame(more); } });   // 头一帧让给眼前两屏,补从下一帧起
		return ()=>cancelAnimationFrame(id);
	}, [filling, hi, count, st]);
	React.useEffect(()=>{
		if(!filling){ return undefined; }
		const all = ()=>{ if(st.hi < count){ st.hi = count; redraw(); } };
		const act = (e)=>{ if(!turnsOnly(e)){ all(); } };
		const picked = ()=>{ const s = window.getSelection ? window.getSelection() : null; if(s && !s.isCollapsed){ all(); } };
		const box = boxRef.current;
		const near = ()=>{ const el = box.querySelector(`[data-p="${st.hi}"]`), at = el ? offsetAlong(el, box) : null; if(at === null || scrollPosOf(box) + viewLenOf(box) * 2 > at){ all(); } };
		const acts = ['keydown', 'pointerdown', 'copy', 'beforeprint'];
		acts.forEach((n)=>window.addEventListener(n, act, true));
		document.addEventListener('selectionchange', picked);
		if(box){ box.addEventListener('scroll', near, { passive: true }); }
		const timer = setTimeout(all, LATEST_MS);
		return ()=>{
			acts.forEach((n)=>window.removeEventListener(n, act, true));
			document.removeEventListener('selectionchange', picked);
			if(box){ box.removeEventListener('scroll', near); }
			clearTimeout(timer);
		};
	}, [filling, data, count, st, boxRef]);
	return hi;
}
