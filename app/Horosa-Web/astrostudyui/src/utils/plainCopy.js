// 纯数据深拷贝:结果与 JSON.parse(JSON.stringify(v)) 逐项相同(值为 undefined / 函数的键略去、数组里的记 null、
// NaN 与无穷大记 null、键序不变),只是不经过文本 —— 大结果(八字一盘六十多万字符)省掉一次成文、一次解析。
// 只认对象、数组与基本值;带 toJSON 的(日期之类)照 JSON 的规矩取它给的值。
export function copyPlainData(v){
	if(v === null || typeof v !== 'object'){
		return typeof v === 'number' && !Number.isFinite(v) ? null : v;
	}
	if(typeof v.toJSON === 'function'){
		return copyPlainData(v.toJSON());
	}
	if(Array.isArray(v)){
		const out = new Array(v.length);
		for(let i = 0; i < v.length; i++){
			const item = v[i];
			out[i] = item === undefined || typeof item === 'function' ? null : copyPlainData(item);
		}
		return out;
	}
	const out = {};
	const keys = Object.keys(v);
	for(let i = 0; i < keys.length; i++){
		const item = v[keys[i]];
		if(item !== undefined && typeof item !== 'function'){
			out[keys[i]] = copyPlainData(item);
		}
	}
	return out;
}
