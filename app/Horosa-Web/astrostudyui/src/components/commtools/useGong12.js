// 十二串宫两家的星名与解说(计算服务给);整个会话只取一次。
import { useEffect, useState } from 'react';
import request from '../../utils/request';
import * as Constants from '../../utils/constants';

let cache = null;
export function useGong12(){
	const [data, setData] = useState(cache);
	const [failed, setFailed] = useState(false);
	const [again, setAgain] = useState(0);
	useEffect(()=>{
		if(cache){ return undefined; }
		let cancelled = false;
		const load = async ()=>{
			const res = await request(`${Constants.ServerRoot}/common/gong12gods`, { body: '{}' }).catch(()=>null);
			if(cancelled){ return; }
			const r = res && res[Constants.ResultKey];
			if(r && Array.isArray(r.stars) && Array.isArray(r.starSu)){ cache = r; setData(r); setFailed(false); }else{ setFailed(true); }
		};
		load();
		return ()=>{ cancelled = true; };
	}, [again]);
	return { data, failed, retry: ()=>{ setFailed(false); setAgain((n)=>n + 1); } };
}
