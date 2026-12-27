// 不是一张盘的页(天文馆、典籍、玄学史、名人星盘库、验证、参考):导出的是页面自己的内容。
// 页面登记一个取数函数,按下导出才调:build(c) → { title, head, sections },c = 报告的单元格与块(aiExport/report/cells);
// 还没有内容就返回 null。
// 这里不引任何页面组件:导出管线在首屏就载入,页面各自懒加载。
import React from 'react';

// 还没有内容时说什么:告诉人先做哪一步
export const OWN_EXPORT_PAGES = {
	planetarium: { label: '天文馆', empty: '天文馆还没画好，等星空出来再导出。' },
	dianji: { label: '典籍', empty: '先打开一本书，再导出这一章。' },
	xuanshi: { label: '玄学史', empty: '玄学史还没载入，等内容出来再导出。' },
	astrodata: { label: '名人库', empty: '名人库还没打开，等名单出来再导出。' },
	verify: { label: '验证', empty: '先选一条断语，再导出它的结果。' },
	cntradition: { label: '参考', empty: '参考页还没载入，等内容出来再导出。' },
};
export const isOwnExportPage = (tab)=>Object.prototype.hasOwnProperty.call(OWN_EXPORT_PAGES, `${tab || ''}`);

const builders = {};   // 页 → 取数函数们;键只有上面这几页,每个挂着的子页一个,卸载即撤
// 登记 / 注销。一页有几个子页同时挂着时各登记各的,没在眼前的返回 null;问的时候从后登记的问起
export function registerOwnExport(tab, build){
	if(!isOwnExportPage(tab) || typeof build !== 'function'){ return ()=>{}; }
	builders[tab] = (builders[tab] || []).concat(build);
	return ()=>{ builders[tab] = (builders[tab] || []).filter((f)=>f !== build); };
}
// 函数组件用:每次渲染换上最新的取数函数,不重复登记
export function useOwnExport(tab, build){
	const ref = React.useRef(build);
	ref.current = build;
	React.useEffect(()=>registerOwnExport(tab, (c)=>ref.current && ref.current(c)), [tab]);
}
// 这一块在不在眼前(子页签切走后还挂着,但没有版面)
export const isOnScreen = (el)=>!!(el && el.getClientRects && el.getClientRects().length);

// 当前页是这几页之一 → { key, title, doc, text };没有内容 → { key, title, empty }。其余页 → null,照技法走
export async function readOwnExport(tab){
	if(!isOwnExportPage(tab)){ return null; }
	const page = OWN_EXPORT_PAGES[tab];
	const key = `page_${tab}`;
	try{
		const list = (builders[tab] || []).slice().reverse();
		const kit = list.length ? await import(/* webpackChunkName: "ai-export-report" */ './aiExport/report/pageKit') : null;
		for(let i = 0; i < list.length; i += 1){
			// eslint-disable-next-line no-await-in-loop
			const got = await list[i](kit.cells);
			const doc = got && kit.pageDoc(key, { ...got, title: got.title || page.label });
			if(doc){ return { key, title: typeof doc.title === 'string' ? doc.title : doc.title.v || page.label, doc, text: kit.pageText(doc) }; }
		}
	}catch(e){ console.error(`[aiExport] ${page.label} 的内容没取到:`, e); }
	return { key, title: page.label, empty: page.empty };
}
