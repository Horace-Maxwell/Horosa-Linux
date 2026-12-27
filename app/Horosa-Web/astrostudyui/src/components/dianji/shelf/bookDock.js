import React from 'react';
import useBoxWidth from '../../../utils/useBoxWidth';
import { COVER_W, COVER_GAP } from './DianJiShelf';

// 右栏:一本书的详情与书架(检索结果 / 我的藏书)并排,书架让出宽度重新排,不被盖住。
// 只有窄到并排后书架剩不下三本宽,才改成盖住整块的一层(顶上有「返回」)。宽度量自己这一块的盒子,不看窗口。

const SIDE_MIN = 360;
const SIDE_MAX = 460;
export const LIST_KEEP_W = 3 * COVER_W + 2 * COVER_GAP + 2 * 20;   // 三本 + 两条书缝 + 两边留白
export function dockOf(w){
	if(!(w > 0)){ return { over: false, side: 420 }; }
	if(w - SIDE_MIN < LIST_KEEP_W){ return { over: true, side: w }; }
	return { over: false, side: Math.min(Math.max(SIDE_MIN, Math.min(SIDE_MAX, Math.round(w * .32))), w - LIST_KEEP_W) };
}

// panel(over):画右栏(over = 正盖着整块);没有要看的书时不给。keep 记着上次的宽,换页回来第一画就是对的排法
export default function BookDock({ keep, className = '', panel, children, ...rest }){
	const [ref, measured] = useBoxWidth();
	const w = measured || (keep && keep.current.dockW) || 0;
	React.useEffect(()=>{ if(measured && keep){ keep.current.dockW = measured; } }, [measured, keep]);
	const { over, side } = dockOf(w);
	return (
		<div {...rest} ref={ref} className={`dianji-dock ${className}${panel ? ' has-panel' : ''}${panel && over ? ' is-over' : ''}`} style={{ '--dj-side-w': `${side}px` }}>
			{children}
			{panel ? panel(over) : null}
		</div>
	);
}

// 点书的手势:点一下开右栏,双击开读。头一下之后书架已经重排(或右栏刚出来),第二下的光标底下可能是别的书或空处 —— 一律算在头一下点的那本上。
// 右栏刚出来的这一小会儿不接鼠标(armed = false),双击的第二下不会按到它里面的按钮(macOS 缺省双击间隔约 0.5 秒)
const DOUBLE_CLICK_GRACE_MS = 450;
export function useBookClicks(onOpen){
	const first = React.useRef({ id: '', at: 0 });
	const timer = React.useRef(0);
	const [armed, setArmed] = React.useState(true);
	React.useEffect(()=>()=>clearTimeout(timer.current), []);
	const onOpenRef = React.useRef(onOpen);
	onOpenRef.current = onOpen;
	const clicked = React.useCallback((id, opening)=>{
		first.current = { id, at: Date.now() };
		clearTimeout(timer.current);
		if(opening){ setArmed(false); timer.current = setTimeout(()=>setArmed(true), DOUBLE_CLICK_GRACE_MS); }else{ setArmed(true); }
	}, []);
	const onDoubleClick = React.useCallback((e)=>{
		const f = first.current;
		const recent = f.id && Date.now() - f.at < DOUBLE_CLICK_GRACE_MS + 150 ? f.id : '';
		const el = !recent && e.target.closest ? e.target.closest('[data-dianji-book], tr[data-book]') : null;
		const id = recent || (el ? el.getAttribute('data-dianji-book') || el.getAttribute('data-book') : '');
		first.current = { id: '', at: 0 };
		if(id){ onOpenRef.current(id, !!recent); }
	}, []);
	return { armed, clicked, onDoubleClick };
}
