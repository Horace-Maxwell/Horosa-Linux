// 右栏那几张资料大表:面板打开才加载,加载不成给「重试」。
import { useEffect, useState } from 'react';
import { XQState } from '../../xq-ui';

/** load = facade 里的加载函数(引用不变)。返回 [数据, 出错没有, 重试] */
export function useTable(load){
	const [data, setData] = useState(null);
	const [err, setErr] = useState(false);
	const [tick, setTick] = useState(0);
	useEffect(()=>{
		let cancelled = false;
		load().then((m)=>{ if(!cancelled){ setData(m); setErr(false); } }).catch(()=>{ if(!cancelled){ setErr(true); } });
		return ()=>{ cancelled = true; };
	}, [load, tick]);
	return [data, err, ()=>setTick(tick + 1)];
}

export function TableError({ err, title, onRetry }){
	return err ? <XQState status="error" title={title || '原文没有载入'} onRetry={onRetry} layout="inline" /> : null;
}
