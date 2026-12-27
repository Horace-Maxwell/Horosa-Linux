// 阅读器这一卷 → 导出文档:出处、原文(照登,不译)、我的划线与批注。c = 报告的单元格与块(utils/pageOwnExport)
import { blockPlain } from './blocks';

// view:阅读器里切了简 / 繁时的换字函数(没切就是 null),导出与眼前看到的同一种字
export function chapterExport(c, { book, mine, chapterTitle, idx, blocks, nums, notes, paraNoOf, view }){
	const show = (t)=>(typeof view === 'function' ? view(t) || t : t);
	const texts = (blocks || []).map(blockPlain);
	if(!book || !texts.some((t)=>t.trim())){ return null; }
	const src = book.source || {};
	const head = [
		{ k: '书名', v: c.quoteText(show(book.title)), top: true },
		{ k: '作者', v: c.quoteText(show([book.dynasty, book.author].filter(Boolean).join(' '))), top: true },
		{ k: '卷', v: c.quoteText(show(chapterTitle)) },
		{ k: '版本', v: c.quoteText(show(book.edition || '')) },
		{ k: '来源', v: mine ? '自己加的书' : c.raw([src.name, src.license].filter(Boolean).join(' · ')) },
		{ k: '字数', v: c.num(texts.join('').replace(/\s/g, '').length) },
	];
	// 篇名起一段,底下的正文带段号(引用写「第几段」用同一编号)
	const body = [];
	let lines = [];
	const flush = ()=>{ if(lines.length){ body.push(c.quote(lines)); lines = []; } };
	(blocks || []).forEach((b, i)=>{
		const t = show(texts[i]).trim();
		if(!t){ return; }
		if(b.k === 'h'){ if(t !== show(chapterTitle).trim()){ flush(); body.push(c.subhead(c.quoteText(t))); } return; }
		lines.push(nums[i] ? `${nums[i]}　${t}` : t);
	});
	flush();
	const mark = (notes || []).filter((n)=>n.chapter === idx && n.anchor && (n.note || n.anchor.exact)).sort((a, b)=>(a.anchor.para || 0) - (b.anchor.para || 0));
	return {
		title: c.quoteText(`《${show(book.title)}》${chapterTitle && chapterTitle !== book.title ? show(chapterTitle) : ''}`),
		head,
		sections: [
			c.section('text', 'source', '原文', body),
			c.section('notes', 'detail', '划线与批注', [c.table(['段', '原文', '批注', '标签'], mark.map((n)=>[c.num(paraNoOf ? paraNoOf(n) || '' : n.paraNo || ''), c.quoteText(show(n.anchor.exact)), c.raw(n.note || ''), c.raw((n.tags || []).join('、'))]))].map(c.trimTable)),
		],
	};
}
