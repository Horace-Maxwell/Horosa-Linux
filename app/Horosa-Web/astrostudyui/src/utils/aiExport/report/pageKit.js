// 不是盘的页(典籍、天文馆……)导出用:页面拿 cells 直接排成文档块,这里补齐成一份导出文档,并给一份简体文字(旧版式与核对用)。
import * as base from './cells';
import { domSections } from './domBlocks';
import { localizeDoc } from './localizeDoc';
import { renderMarkdown } from './renderText';
import { captureReportFigure } from './chartFigure';

// 页面取数函数收到的就是这一套:单元格、块,外加「照眼前内容取」
export const cells = {
	...base, domSections,
	// 盘图:页面上的某一块;或一张现成的位图(frame = { dataUrl, width, height })
	figureOf: (el)=>(el ? captureReportFigure(`${el.localName}` === 'svg' ? el.parentElement : el) : null),
	pictureOf: (frame)=>(frame && frame.dataUrl ? { w: frame.width / 2, h: frame.height / 2, css: '', html: `<img alt="" src="${frame.dataUrl}" style="display:block;width:${frame.width / 2}px;height:${frame.height / 2}px">`, png: frame } : null),
};
// got = { title, head:[{ k, v }], sections:[cells.section(...)], figure?: ()=>盘图(cells.figureOf / pictureOf) }
export function pageDoc(key, got){
	const pages = (got && got.pages) || key.replace(/^page_/, '');
	const sections = ((got && got.sections) || []).filter(Boolean).map((s)=>(s.pages ? s : { ...s, pages }));   // 译文先查这一页的词
	if(!sections.length){ return null; }
	return { key, tech: got.title, title: got.title, pages, level: 'full', ownPage: true, figure: got.figure || null, head: (got.head || []).filter((it)=>it && !cells.isBlankCell(it.v)), sections };
}
export function pageText(doc){
	const plain = localizeDoc(doc, { lang: 'hans', tr: (s)=>s, classic: (s)=>s });
	return renderMarkdown(plain).split('\n').slice(2).map((l)=>l.replace(/^## (.+)$/, '[$1]').replace(/^### (.+)$/, '◆ $1')).join('\n').trim();
}
