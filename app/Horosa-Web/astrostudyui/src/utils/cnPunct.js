// 显示用:资料正文里挨着汉字的半角标点换成全角;数字、比例、网址与外文之间的不碰。全站同一份(单测 cnPunct.test.js)。
// 英文 / 日文界面按原串整条对照译文,标点一动就对不上 —— 调用处自己决定要不要换(见 dianji/DataText)。
const HAN = /[\u3400-\u9fff\uf900-\ufaff]/;
const BEFORE = /[\u3400-\u9fff\uf900-\ufaff」』》）】〕”。]/;
const AFTER = /[\u3400-\u9fff\uf900-\ufaff「『《（【〔“]/;
const FULL = { ',': '，', ';': '；', ':': '：', '!': '！', '?': '？' };

export function cnPunct(text){
	const s = `${text === undefined || text === null ? '' : text}`.replace(/--/g, '——')
		.replace(/ ?\(([^()]*)\) ?/g, (m, inner, i, all)=>(HAN.test(inner) || BEFORE.test(all[i - 1] || '') ? `（${inner}）` : m));
	return s.replace(/ ?([,;:!?]) ?/g, (m, p, i, all)=>(BEFORE.test(all[i - 1] || '') || AFTER.test(all[i + m.length] || '') ? FULL[p] : m));
}
