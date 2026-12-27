// 当前命盘的四柱:按八字页同一套设置起盘,与八字页走同一个取数入口(公元前 / 万年以后由它问计算服务)。
import { useEffect, useRef, useState } from 'react';
import { fetchBaziDirectCached } from '../cntradition/BaZi';
import { baziParamsOfFields, genderOfFields, pillarsOfResult } from './calc/pillars';

export async function chartBazi(fields){
	const params = baziParamsOfFields(fields);
	return params ? fetchBaziDirectCached(params).catch(()=>null) : null;
}

// load(cb):取一次四柱,取到后回调 { pillars, gender, bazi };note 是取不到时的一句话
export function useChartPillars(fields){
	const [state, setState] = useState({ pillars: null, note: '' });
	const loadSeq = useRef(0);
	useEffect(()=>()=>{ loadSeq.current += 1; }, []);
	const load = async (cb)=>{
		const mySeq = loadSeq.current + 1;
		loadSeq.current = mySeq;
		const res = await chartBazi(fields);
		if(mySeq !== loadSeq.current){ return; }
		const pillars = pillarsOfResult(res);
		setState({ pillars, note: pillars ? '' : '没取到当前命盘的四柱' });
		if(pillars && typeof cb === 'function'){ cb({ pillars, gender: genderOfFields(fields), bazi: res.bazi }); }
	};
	return { ...state, load };
}

// 页面用:不用点,跟着当前命盘走(命盘、时间或八字设置一变就重取);counts 所需的整份八字结果在 bazi 里
export function useLiveChartPillars(fields, on = true){
	const [state, setState] = useState({ pillars: null, bazi: null });
	const key = on && fields ? JSON.stringify(baziParamsOfFields(fields) || null) : 'null';
	useEffect(()=>{
		if(key === 'null'){ setState({ pillars: null, bazi: null }); return undefined; }
		let cancelled = false;
		chartBazi(fields).then((res)=>{ if(!cancelled){ const pillars = pillarsOfResult(res); setState({ pillars, bazi: pillars ? res.bazi : null }); } });
		return ()=>{ cancelled = true; };
	}, [key]);   // eslint-disable-line react-hooks/exhaustive-deps
	return state;
}
