// 「进阶」设置页的共用上下文:搜索词(整页)、命中计数(行 → 组 → 分类逐层上报)、总闸(关着时行变灰)、当前项说明(右栏)。
// 面板单独渲染(没有外层页面)时全部是空实现:不搜索、不上报、不变灰,照常可用。
import React from 'react';
import { matchesOptionQuery } from '../../../utils/scriptMode';
import ADV_ALIASES from './advAliases.json';   // 设置行的键 → 用户可能会输入的另一种叫法(只用来比对,不显示)

const noop = ()=>{};
// query = 搜索词;band = 宽度档;onHits(分类 id, 命中数 | null);onStatus(分类 id, { text, on, tone })
export const AdvPageContext = React.createContext({ query: '', band: '', onHits: noop, onStatus: noop });
// report(行 id, 命中 | null = 行撤掉了);all = 上层标题本身命中,下面的行全部显示
export const AdvHitContext = React.createContext({ report: noop, all: false });
// 总闸:true = 上层总开关关着
export const AdvGateContext = React.createContext(false);
// 当前项说明:{ get, set, subscribe }(分类自己的小存储,悬停换说明时只重画说明栏);没有说明栏时为 null
export const AdvInspectContext = React.createContext(null);

export function createInspectStore(){
	let item = null;
	const subs = new Set();
	return {
		get: ()=>item,
		set: (next)=>{ if(next === item || (next && item && next.k === item.k && next.label === item.label && next.help === item.help && next.def === item.def)){ return; } item = next; subs.forEach((fn)=>fn()); },
		subscribe: (fn)=>{ subs.add(fn); return ()=>{ subs.delete(fn); }; },
	};
}

export function queryTokens(query){ return `${query || ''}`.trim().split(/\s+/).filter(Boolean); }

// 每个词都要在某一段文字里找得到(屏幕上的字、源文字、别名都算)
export function matchesAdv(tokens, texts){
	return tokens.length > 0 && tokens.every((t)=>texts.some((x)=>x && matchesOptionQuery(`${x}`, t)));
}

let seq = 0;
export function useSeqId(){
	const ref = React.useRef(0);
	if(!ref.current){ seq += 1; ref.current = seq; }
	return ref.current;
}

// 一行(或一个列表项)是否命中;k = 别名表里的键
export function useAdvHit(texts, k){
	const { query } = React.useContext(AdvPageContext);
	const { report, all } = React.useContext(AdvHitContext);
	const id = useSeqId();
	const tokens = queryTokens(query);
	const own = tokens.length > 0 && matchesAdv(tokens, k && ADV_ALIASES[k] ? texts.concat(ADV_ALIASES[k]) : texts);
	const hit = !tokens.length || all || own;
	React.useLayoutEffect(()=>{ report(id, hit); }, [report, id, hit]);
	React.useLayoutEffect(()=>()=>{ report(id, null); }, [report, id]);
	return { hit, own };
}

// 容器(组 / 分类)数自己里面有几行命中,并把每行原样转报给上一层
export function useHitCounter(title){
	const { query } = React.useContext(AdvPageContext);
	const parent = React.useContext(AdvHitContext);
	const map = React.useRef(null);
	if(!map.current){ map.current = new Map(); }
	const alive = React.useRef(true);
	const [count, setCount] = React.useState(0);
	React.useLayoutEffect(()=>{ alive.current = true; return ()=>{ alive.current = false; }; }, []);
	const parentReport = parent.report;
	const report = React.useCallback((id, hit)=>{
		if(hit === null){ map.current.delete(id); }else{ map.current.set(id, !!hit); }
		let n = 0;
		map.current.forEach((v)=>{ if(v){ n += 1; } });
		if(alive.current){ setCount(n); }
		parentReport(id, hit);
	}, [parentReport]);
	const tokens = queryTokens(query);
	const own = matchesAdv(tokens, [title]);
	const all = parent.all || own;
	const value = React.useMemo(()=>({ report, all }), [report, all]);
	return { value, count, own, searching: tokens.length > 0, hidden: tokens.length > 0 && !all && count === 0 };
}
