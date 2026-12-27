// 弹窗 / 抽屉打开时锁住整页滚动(顶替 @rc-component/portal 的 useScrollLocker,由 .umirc.js 换入)。
// 原件往 <head> 插一段全页样式、关上再拿掉,量滚动条宽度时还要再插一段 —— 每次都让整页重算样式(开、关各卡一下)。
// 效果相同的写法:样式直接写在 body 自己身上,记数归零再还原。
import { useLayoutEffect, useRef } from 'react';
import { getTargetScrollBarSize } from 'rc-util/es/getScrollBarSize';
import { quietPageStylesEnabled } from './perfFlags';

let holders = 0;
let saved = null;

// 与原件同一个条件、同一把尺:整页真的溢出时才量滚动条、把宽度让出来(平时不量,量一次就是一次整页重算)
function scrollbarWidth(){
	const { body } = document;
	const overflowing = body.scrollHeight > (window.innerHeight || document.documentElement.clientHeight) && window.innerWidth > body.offsetWidth;
	return overflowing ? getTargetScrollBarSize(body).width : null;
}

export function lockPageScroll(){
	holders += 1;
	if(holders > 1){ return; }
	const { style } = document.body;
	const gap = scrollbarWidth();
	saved = { overflowY: style.overflowY, width: style.width };
	style.overflowY = 'hidden';
	if(gap !== null){ style.width = `calc(100% - ${gap}px)`; }
}

export function unlockPageScroll(){
	if(!holders){ return; }
	holders -= 1;
	if(holders || !saved){ return; }
	document.body.style.overflowY = saved.overflowY;
	document.body.style.width = saved.width;
	saved = null;
}

export default function useScrollLocker(lock){
	const mode = useRef(null);
	if(mode.current === null){ mode.current = quietPageStylesEnabled(); }
	useLayoutEffect(()=>{
		if(!lock){ return undefined; }
		if(mode.current){
			lockPageScroll();
			return unlockPageScroll;
		}
		const el = document.createElement('style');   // 关掉开关 = 原件的做法:一段全页样式
		el.textContent = 'html body { overflow-y: hidden; }';
		document.head.appendChild(el);
		return ()=>{ el.remove(); };
	}, [lock]);
}
