// 导出文档:一份快照 → 按档取舍的文档 → 译成当前语言 → 各格式。
import { readSnapshot } from './snapshotDoc';
import { profileOf } from './profiles/registry';
import { buildGenericDoc, genericSections, noteSections } from './profiles/generic';
import { pickParts } from './profiles/parts';

export const hasReportProfile = (key)=>!!profileOf(key);
// 专门版式出错或认不出这份快照 → null,由调用方退回通用版式
function ownDoc(key, text, opts){
	const p = profileOf(key);
	try{ return p.build(readSnapshot(p.read ? p.read(text) : text), opts); }catch(e){ console.error(`[aiExport] ${key} 的版式没排出来,改用通用版式:`, e); return null; }
}

// level:'curated' 精选 / 'full' 完整 / 'custom' 自定义。now 只影响「此刻」一段。
// 自定义:有专门版式的按 picked(勾中的段名)从完整档里取节,text 给未过滤的快照;别的技法 text 已按勾选滤过,原样排
// title:没有专门版式时的标题;notes:释义 / 注释段落;appendix:附在最后的段落文字(命主实况、图例)
export function buildReportDoc(key, text, { level = 'curated', picked, now = new Date(), extra, title = '', notes = '', appendix = '', headNotes = [] } = {}){
	const custom = level === 'custom';
	const make = !(custom && !picked) && profileOf(key);
	const all = make ? ownDoc(key, text, { now, level: custom ? 'full' : level, extra: extra || {} }) : null;
	const doc = all ? (custom ? pickParts(key, all, picked, readSnapshot(text).titles) : all) : buildGenericDoc(key, title || key, readSnapshot(text, { asIs: true }));
	if(!doc){ return null; }
	// sameAs = 另一节里已有同一份:那一节也在就不再列(自定义只勾了这一段时,那一节不在,照列)
	const kept = doc.sections.filter((s)=>level !== 'curated' || s.level !== 'full').filter((s, i, a)=>!s.sameAs || !a.some((x)=>x.id === s.sameAs));
	const more = noteSections(notes).concat(appendix ? genericSections(readSnapshot(appendix, { asIs: true }), 'x') : []);
	return {
		...doc, level,
		head: headNotes.map((it)=>({ k: it.k, v: { k: 'text', v: it.v, strong: true } })).concat(doc.head || []),
		sections: kept.concat(more),
	};
}
export { localizeDoc } from './localizeDoc';
export { renderMarkdown, renderPlainText } from './renderText';
export { buildReportHtml, reportCss, PAGINATOR, PAPERS, HTML_LANG } from './renderHtml';
