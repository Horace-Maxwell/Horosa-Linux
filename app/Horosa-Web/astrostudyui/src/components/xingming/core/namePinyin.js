// 名字上方的拼音(不带声调)。读音取全站拼音表;一个字有几种读音又没有专用的姓氏读法时,两种都写,三种以上不写(不替人猜)。
import SYLLABLES from '../../../data/pinyinChars.json';

// 作姓氏时读法固定的多音字
const SURNAME_READING = { 单: 'shan', 解: 'xie', 仇: 'qiu', 曾: 'zeng', 朴: 'piao', 区: 'ou', 查: 'zha', 覃: 'qin', 翟: 'zhai', 乐: 'yue', 缪: 'miao', 沈: 'shen', 石: 'shi', 贾: 'jia', 车: 'che', 俞: 'yu', 牟: 'mu', 长: 'zhang', 澹: 'tan', 於: 'yu', 句: 'gou' };

let table = null;
function readings(ch){
	if(!table){
		table = new Map();
		Object.keys(SYLLABLES).forEach((syl)=>{ Array.from(SYLLABLES[syl]).forEach((c)=>{ if(table.has(c)){ table.get(c).push(syl); }else{ table.set(c, [syl]); } }); });
	}
	return table.get(ch) || [];
}

export function pinyinOf(ch, group){
	if(group === 'surname' && SURNAME_READING[ch]){ return SURNAME_READING[ch]; }
	const list = readings(ch);
	return list.length && list.length <= 2 ? list.join(' / ') : '';
}
