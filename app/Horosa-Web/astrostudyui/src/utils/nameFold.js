// 「是不是同一个名字」只在比对时把繁体写法折成简体(張偉 = 张伟),存着的、显示的、导出的字一律不动。
// 结果只由两个名字决定:用固定的逐字表,不随界面语言变,也不必等转换器载入;一字两读、折错会成别字的(乾 / 著 …)不折。
import { enT2s } from './scriptConvert/enT2s';

// 导入几千条时同一个名字要比几千次:折过的记着,记满就清
const seen = new Map();
const SEEN_MAX = 20000;
export function foldName(name){
	const s = `${name === undefined || name === null ? '' : name}`.trim();
	if(!s){ return ''; }
	let v = seen.get(s);
	if(v === undefined){
		if(seen.size >= SEEN_MAX){ seen.clear(); }
		v = enT2s(s);
		seen.set(s, v);
	}
	return v;
}
// 两边都有名字、折到同一字形后逐字相同
export function sameName(a, b){
	const x = foldName(a);
	return !!x && x === foldName(b);
}
