// 按拼音找中文:输入「zwds」「ziwei」「ziweids」都能找到「紫微斗数」。
// 逐字配:每个字可以打全拼,也可以只打声母首字母(zh / ch / sh 打一个或两个字母都行),最后一个字可以只打一半;多音字每个读音都算。
// 表 = src/data/pinyinChars.json(构建期生成,见 scripts/build-pinyin-chars.js),第一次用到时才展开成「字 → 读音」。
import SYLLABLES from '../data/pinyinChars.json';

let READINGS = null;
function readingsOf(ch){
	if(!READINGS){
		READINGS = new Map();
		Object.keys(SYLLABLES).forEach((syl)=>{ Array.from(SYLLABLES[syl]).forEach((c)=>{ const had = READINGS.get(c); if(had){ had.push(syl); }else{ READINGS.set(c, [syl]); } }); });
	}
	return READINGS.get(ch);
}

export const isPinyinQuery = (q)=>/^[a-z][a-z' ]*$/i.test(`${q || ''}`.trim());

// 从 chars[i] 起能不能把 q 从 pos 起吃完;能 = 回用到第几个字(不含),不能 = -1
function eat(chars, i, q, pos){
	if(pos >= q.length){ return i; }
	if(i >= chars.length){ return -1; }
	const c = chars[i];
	const list = readingsOf(c);
	if(!list){
		const low = c.toLowerCase();
		if(/[a-z0-9]/.test(low)){ return q[pos] === low ? eat(chars, i + 1, q, pos + 1) : -1; }
		return eat(chars, i + 1, q, pos);   // 标点 / 空格 / 点号跳过
	}
	const rest = q.length - pos;
	for(let k = 0; k < list.length; k += 1){
		const syl = list[k];
		if(rest <= syl.length && syl.startsWith(q.slice(pos))){ return i + 1; }
		if(q.startsWith(syl, pos)){ const end = eat(chars, i + 1, q, pos + syl.length); if(end >= 0){ return end; } }
	}
	for(let k = 0; k < list.length; k += 1){
		const syl = list[k];
		if(q.startsWith(syl.slice(0, 2), pos) && /^[zcs]h/.test(syl)){ const end = eat(chars, i + 1, q, pos + 2); if(end >= 0){ return end; } }
		if(q[pos] === syl[0]){ const end = eat(chars, i + 1, q, pos + 1); if(end >= 0){ return end; } }
	}
	return -1;
}

/** 中文 text 里按拼音找 query:回 [起, 止)(按字符下标),找不到回 null。只从汉字起配 */
export function pinyinSpan(text, query){
	const q = `${query || ''}`.toLowerCase().replace(/[^a-z]/g, '');
	if(!q || !isPinyinQuery(query)){ return null; }
	const chars = Array.from(`${text || ''}`);
	for(let i = 0; i < chars.length; i += 1){
		if(!readingsOf(chars[i])){ continue; }
		const end = eat(chars, i, q, 0);
		if(end > i){ return [i, end]; }
	}
	return null;
}
