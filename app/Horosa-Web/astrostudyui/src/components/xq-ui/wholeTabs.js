// 横排页签条放不下时:条上只留完整的页签,放不下的整个收进右端「···」菜单,不露半截字。
//
// 页签库自己的菜单本来就列着「没完整露出来」的那些(两端都算);这里把条上剩下的那半截藏掉,两边正好对上:
// 一个页签要么完整在条上,要么在菜单里。滚轮 / 触控板照样能横滚,滚到哪一段就显示哪一段的整颗页签。
// 藏 = 看不见、点不到,但仍能用 Tab 键停上去 —— 一停上去页签库就把它滚到完整露出来。
import React, { useEffect, useRef } from 'react';
import { createDeferredResizeObserver } from '../../utils/deferredResizeObserver';

export const CUT_ATTR = 'data-cut';

/** 哪些页签没完整露出来。tabs = [{ left, width, active }](相对页签列),shift = 页签列平移了多少,room = 看得见的宽 */
export function cutTabs(tabs, shift, room){
	if(!(room > 0)){ return tabs.map(()=>false); }   // 收起的页面量不到宽:不动
	// 正选着的那颗永远留着(窄到连它也放不全时,也得看得见自己在哪)
	return tabs.map((t)=>!t.active && (t.left + shift < -1 || t.left + shift + t.width > room + 1));
}

export function syncCutTabs(nav){
	const wrap = nav && Array.from(nav.children).find((el)=>el.classList.contains('ant-tabs-nav-wrap'));
	const list = wrap && wrap.querySelector('.ant-tabs-nav-list');
	if(!list){ return; }
	const els = Array.from(list.children).filter((el)=>el.classList.contains('ant-tabs-tab'));
	// 平移带过渡动画:按写在样式里的终值算,不取动画途中的位置
	const m = /translate\(\s*(-?[\d.]+)px/.exec(list.style.transform || '');
	const cut = cutTabs(
		els.map((el)=>({ left: el.offsetLeft, width: el.offsetWidth, active: el.classList.contains('ant-tabs-tab-active') })),
		m ? Number(m[1]) : 0,
		wrap.clientWidth,
	);
	els.forEach((el, i)=>{
		if(cut[i]){ el.setAttribute(CUT_ATTR, ''); }else if(el.hasAttribute(CUT_ATTR)){ el.removeAttribute(CUT_ATTR); }
	});
}

/** 看着一条页签条:平移、换选中、增减页签、宽度变了都重算一次。返回停止函数 */
export function watchCutTabs(nav){
	if(!nav){ return ()=>{}; }
	// 合到下一帧开头做:点页签当拍量,会逼着刚换上的整页内容先排一遍版
	let frame = 0;
	const sync = ()=>{ if(!frame){ frame = requestAnimationFrame(()=>{ frame = 0; syncCutTabs(nav); }); } };
	sync();
	const list = nav.querySelector('.ant-tabs-nav-list');
	const mo = list && typeof MutationObserver !== 'undefined' ? new MutationObserver(sync) : null;
	if(mo){ mo.observe(list, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'class'] }); }
	const ro = createDeferredResizeObserver(sync);
	if(ro){
		ro.observe(nav);
		if(list){ ro.observe(list); ro.observe(list.parentNode); }
	}
	return ()=>{ cancelAnimationFrame(frame); if(mo){ mo.disconnect(); } if(ro){ ro.disconnect(); } };
}

// 页签库原样的页签条 + 上面那一件事
export function WholeTabBar({ Bar, ...barProps }){
	const ref = useRef(null);
	useEffect(()=>watchCutTabs(ref.current), []);
	return <Bar {...barProps} ref={ref} />;
}
export const renderWholeTabBar = (barProps, Bar)=><WholeTabBar Bar={Bar} {...barProps} />;
