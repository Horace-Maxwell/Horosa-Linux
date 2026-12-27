// 后端直出 / 古法沿用的繁体字(七政相位「會 衝」、策天飞星整盘、太乙纪元……)怎么露面:
//   简体界面折成简体再显示;繁体 / 英文 / 日文界面原样交出去 —— 繁体本来就对,英日的对照表查之前自己会折。
// 只管显示:查表、比对、存档、做 key 一律用原字。典籍页的原文有自己的简繁开关,不走这里;数算各门的条文没有开关,走这里。
import { enT2s } from './scriptConvert/enT2s';
import { currentScriptMode, SCRIPT_HANS } from './scriptMode';

export function hansShown(text){
	return typeof text === 'string' && currentScriptMode() === SCRIPT_HANS ? enT2s(text) : text;
}

// 整份数据拿去画(整张盘、整段表):逐层折,对象的键也折(星名常当键用)。只在简体界面另造一份,其余界面原对象交出去
export function hansDeep(data){
	return currentScriptMode() === SCRIPT_HANS ? fold(data) : data;
}
function fold(v){
	if(typeof v === 'string'){ return enT2s(v); }
	if(Array.isArray(v)){ return v.map(fold); }
	if(v && typeof v === 'object' && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null)){
		const out = {};
		Object.keys(v).forEach((k)=>{ out[enT2s(k)] = fold(v[k]); });
		return out;
	}
	return v;
}
