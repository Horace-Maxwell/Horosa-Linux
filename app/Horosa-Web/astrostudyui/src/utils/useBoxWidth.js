// 量一个盒子自己的宽(布局像素):按容器收放版面用这个,不用窗口宽 —— 媒体查询与视口单位都不跟页面缩放走。
// 用法:const [ref, w] = useBoxWidth();  <div ref={ref} className={w && w < 720 ? 'is-narrow' : ''}>;dep 变了重新认节点。
import React from 'react';
import { createDeferredResizeObserver } from './deferredResizeObserver';

export default function useBoxWidth(dep){
	const ref = React.useRef(null);
	const [w, setW] = React.useState(0);
	React.useEffect(()=>{
		const el = ref.current;
		if(!el){ return undefined; }
		setW(el.clientWidth);
		const ro = createDeferredResizeObserver(()=>{ if(ref.current){ setW(ref.current.clientWidth); } });
		if(!ro){ return undefined; }
		ro.observe(el);
		return ()=>ro.disconnect();
	}, [dep]);
	return [ref, w];
}
