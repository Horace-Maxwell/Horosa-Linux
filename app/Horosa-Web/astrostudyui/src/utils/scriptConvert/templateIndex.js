import { PackedTable } from './packedTable';

// 句式按「写死的汉字里最少见的那一个」分组:一段字里没有这个字,就不可能是这条句式。没写死汉字的归在 '' 组(只给 rowsOf 用)
const CJK = /[\u3400-\u9fff\uf900-\ufaff\u{20000}-\u{3FFFF}]/u;
const rowKey = ([zh, , only])=>`${zh}\u0000${(only || []).join(' ')}`;
export const bareOf = (zh)=>zh.replace(/\{[^}]*\}|\s/g, '');
const hanOf = (zh)=>[...new Set([...bareOf(zh)].filter((ch)=>CJK.test(ch)))];

export function groupTemplates(rows){
	const seen = new Set();
	const freq = new Map();
	const list = [];
	rows.forEach((row, i)=>{
		if(!Array.isArray(row) || typeof row[0] !== 'string' || typeof row[1] !== 'string' || seen.has(rowKey(row))){ return; }
		seen.add(rowKey(row));
		const han = hanOf(row[0]);
		han.forEach((ch)=>freq.set(ch, (freq.get(ch) || 0) + 1));
		list.push([han, [i, ...row]]);
	});
	const groups = new Map();
	list.forEach(([han, row])=>{
		const key = han.reduce((a, b)=>(a === '' || freq.get(b) < freq.get(a) ? b : a), '');
		if(!groups.has(key)){ groups.set(key, []); }
		groups.get(key).push(row);
	});
	return groups;
}

// sources:先写的优先(手写的在生成的前面),同一句式只认先写的那条;每个是句式数组或排好的表
export function makeTemplateIndex(sources, wrap){
	const groups = sources.map((s)=>(s instanceof PackedTable ? s : groupTemplates(s)));
	const taken = new Set();
	sources.slice(0, -1).forEach((s)=>s.forEach((row)=>taken.add(rowKey(row))));
	const lists = new Map();
	const rowsAt = (key)=>{
		const out = [];
		groups.forEach((g, n)=>{
			const hit = g.get(key);
			const rows = typeof hit === 'string' ? JSON.parse(hit) : (hit || []);
			rows.forEach(([i, ...row])=>{ if(n < groups.length - 1 || !taken.has(rowKey(row))){ out.push([n * 1e6 + i, row]); } });
		});
		return out;
	};
	return {
		// 可能对得上这一个字的句式
		of(ch){
			let l = lists.get(ch);
			if(!l){ l = rowsAt(ch).map(([i, row])=>wrap(row, i)); lists.set(ch, l); }
			return l;
		},
		// 中文写法就是 zh 的句式,按书写先后
		rowsOf(zh){
			const found = [''].concat(hanOf(zh)).reduce((all, ch)=>all.concat(rowsAt(ch).filter(([, row])=>row[0] === zh)), []);
			return found.sort((a, b)=>a[0] - b[0]).map(([, row])=>row);
		},
	};
}
