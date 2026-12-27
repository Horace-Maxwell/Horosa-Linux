// 长表一行不少、又不卡:先画头一批,其余在随后几帧里分批补齐。children(rows) 收「现在画到哪」的行。
import { useEffect, useState } from 'react';

const FIRST = 200;
const STEP = 200;

export default function FilledRows({ rows, children }){
	const [state, setState] = useState({ rows, n: FIRST });
	const n = state.rows === rows ? state.n : FIRST;   // 换了一份行 → 从头一批画起
	const done = n >= rows.length;
	useEffect(()=>{
		if(done){ return undefined; }
		const timer = setTimeout(()=>setState({ rows, n: n + STEP }), 16);
		return ()=>clearTimeout(timer);
	}, [rows, n, done]);
	return children(done ? rows : rows.slice(0, n));
}
