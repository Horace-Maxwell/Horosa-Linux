// 显示用:数据与 AI 快照正文里的半角逗号、冒号、分号、括号,上界面时换成全角。只动挨着汉字的,数字与外文之间的不碰。
const HAN = '[\\u3400-\\u9fff\\uf900-\\ufaff「」《》“”（）、。]';
const MAP = { ',': '，', ';': '；', ':': '：' };
const BEFORE = new RegExp(`(${HAN})\\s*([,;:])\\s*`, 'g');
const AFTER = new RegExp(`([0-9A-Za-z)%°])\\s*([,;:])\\s*(?=${HAN})`, 'g');
export function cnPunct(text){
	return `${text === undefined || text === null ? '' : text}`
		.replace(/\s*\(([^()]*[\u3400-\u9fff][^()]*)\)\s*/g, '（$1）')
		.replace(BEFORE, (m, a, p)=>`${a}${MAP[p]}`)
		.replace(AFTER, (m, a, p)=>`${a}${MAP[p]}`);
}
