// 「当前是谁 / 最近打开过谁」的共用小件:底栏的「当前盘 ▾」与天文馆左上角的「谁的天空 ▾」同一份读法、同一种菜单项。
import React from 'react';
import { getDvaApp } from 'umi';
import { parseDateTimeParts, parseLocalDateTimeMs } from '../../utils/dateTimeParse';
import { userNameClass } from '../../utils/uiEnglish';

export const dvaState = ()=>{ try{ const app = getDvaApp(); return app && app._store ? app._store.getState() : null; }catch(e){ return null; } };

// 订阅 dva 状态里的一小块(当前命盘 / 当前事盘 / 当前页):换盘、换页时底栏跟着重画
export function useDvaSlice(pick){
	const read = ()=>{ const st = dvaState(); try{ return st ? pick(st) : undefined; }catch(e){ return undefined; } };
	const [val, setVal] = React.useState(read);
	React.useEffect(()=>{
		let app = null;
		try{ app = getDvaApp(); }catch(e){ app = null; }
		const store = app && app._store;
		if(!store || typeof store.subscribe !== 'function'){ return undefined; }
		const sync = ()=>{ const next = read(); setVal((prev)=>(prev === next ? prev : next)); };
		sync();
		return store.subscribe(sync);
	// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);
	return val;
}

const pad2 = (n)=>(n < 10 ? `0${n}` : `${n}`);
// 记录里的时间字串 → 「年-月-日 时:分」(认不出原样给)
export function shortTime(text){
	const p = parseDateTimeParts(`${text || ''}`);
	if(!p){ return `${text || ''}`; }
	return `${p.year}-${pad2(p.month)}-${pad2(p.day)}${p.hasTime ? ` ${pad2(p.hour)}:${pad2(p.minute)}` : ''}`;
}
export const fieldVal = (obj, k)=>(obj && obj[k] && obj[k].value !== undefined && obj[k].value !== null ? obj[k].value : '');
export const fmtDt = (v)=>(v && typeof v.format === 'function' ? v.format('YYYY-MM-DD HH:mm') : shortTime(v));
// 最近打开在前(足迹 lastOpenedAt;没有的按最近改动),最多 n 条
export function recentFirst(list, n, skipCid){
	const keyOf = (r)=>parseLocalDateTimeMs(`${r.lastOpenedAt || r.updateTime || ''}`) || 0;
	return list.filter((r)=>r && r.cid && r.cid !== skipCid).sort((a, b)=>keyOf(b) - keyOf(a)).slice(0, n);
}
export const RECENT_MAX = 6;

// 菜单里的一条:名字 + 时间
export function recentLabel(name, meta){
	return (
		<span className="horosa-quick-recent">
			<span className={`horosa-quick-recent-name${name ? ` ${userNameClass(name)}` : ''}`}>{name || '未命名'}</span>
			{meta ? <span className="horosa-quick-recent-meta">{meta}</span> : null}
		</span>
	);
}
