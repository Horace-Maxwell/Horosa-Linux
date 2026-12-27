// 风水导出用的字:一小段一小段换成界面语言(与屏上逐段换的一样),西文相接处补空格
import { toDisplayScript } from '../../../utils/scriptMode';
import { isUiPhraseMode } from '../../../utils/uiEnglish';
import { plainText, plainZh } from './reading';

const bare = (t)=>`${t}`.replace(/\*\*/g, '').trim();
// 英文 / 日文与右栏同一条路:先按原文查(对照表按原文登记),查不到再拆开逐截查;都没有才照中文说法整段换
export const say = (t)=>{
	const raw = `${t}`.trim();
	const plain = plainZh(raw);
	if(raw && isUiPhraseMode()){ const r = plainText(raw); if(r !== raw && r !== plain){ return bare(r); } }
	const s = bare(plain); return s ? toDisplayScript(s, 'fengshui') : s;
};
export const glue = (a, b)=>(/[A-Za-z0-9.,;:!?)%°]$/.test(a) && /^[A-Za-z0-9(“"]/.test(b) ? `${a} ${b}` : a + b);
export const colon = (k, v)=>(/[A-Za-z0-9)]$/.test(k) ? `${k}: ${v}` : `${k}：${v}`);
// 一份报告的全部文字
export const sayReport = (doc)=>({
	...doc, title: say(doc.title), lead: say(doc.lead || ''),
	sections: doc.sections.map((s)=>({ ...s, title: say(s.title), lines: s.lines.map((l)=>({ ...l, k: l.k ? say(l.k) : l.k, text: say(l.text) })) })),
});
export const sayDay = (d)=>say(`${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`);
