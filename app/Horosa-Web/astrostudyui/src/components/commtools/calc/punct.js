// 十二串宫的一段:断语与后面括号里的解释分开
export function splitEvent(text){
	const m = /^([\s\S]*?)\s*[（(]解[:：]([\s\S]*?)[)）]?\s*$/.exec(`${text || ''}`);
	return m ? { say: m[1], note: m[2] } : { say: `${text || ''}`, note: '' };
}
