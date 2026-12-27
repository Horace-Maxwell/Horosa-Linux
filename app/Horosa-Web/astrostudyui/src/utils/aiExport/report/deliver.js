// 导出文档交付:按当前界面语言译好,交出文本 / Markdown / Word / PDF。只在按下导出时载入。
import { currentScriptMode, toDisplayScript, toDisplayWhole, toDisplayClassic, SCRIPT_HANT, UI_EN, UI_JA } from '../../scriptMode';
import { aiSectionPagesOf } from '../../aiSectionI18nScope';
import { hasTauriInvoke, invokeDesktopCommand } from '../../aiAnalysisDesktop';
import { hasReportProfile, buildReportDoc, localizeDoc, renderMarkdown, renderPlainText, buildReportHtml, PAGINATOR, PAPERS, HTML_LANG } from './index';
import { buildScreenshotFontEmbedCSS } from '../../pageScreenshot';
import { RARE_FONT_FAMILY } from '../../rareFontChars';
import { captureReportFigure, figureMarkup, figurePng } from './chartFigure';
import { exportPageMark } from '../pageMark';

export function reportLang(){
	const m = currentScriptMode();
	return m === SCRIPT_HANT ? 'hant' : (m === UI_EN ? 'en' : (m === UI_JA ? 'ja' : 'hans'));
}

// 粘进来的名字、备注里夹带的控制字符:Word 的文件里有一个就整份打不开,排版前去掉
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;
export function cleanDoc(v){
	if(typeof v === 'string'){ return v.replace(CONTROL, ''); }
	if(Array.isArray(v)){ return v.map(cleanDoc); }
	if(v && Object.getPrototypeOf(v) === Object.prototype){ return Object.keys(v).reduce((o, k)=>{ o[k] = cleanDoc(v[k]); return o; }, {}); }
	return v;
}

// spec:{ key, title, doc(不是盘的页:已排好的文档), rawText, text, level, picked, now, notes, appendix, extra, headNotes, subject, prefs }
export async function prepareReport(spec){
	const lang = reportLang();
	// 有专门版式的读未过滤的快照自己取舍;通用版式照给定的正文排
	const own = hasReportProfile(spec.key) && (spec.level !== 'custom' || Array.isArray(spec.picked));
	const doc = spec.doc || buildReportDoc(spec.key, own ? spec.rawText : spec.text, { level: spec.level, picked: own ? spec.picked : undefined, title: spec.title, extra: spec.extra, notes: own ? spec.notes : '', appendix: spec.appendix, headNotes: spec.headNotes, now: spec.now });
	if(!doc || !doc.sections.length){ return null; }
	const pages = aiSectionPagesOf(spec.key);
	const at0 = (more)=>[more, pages].filter(Boolean).join(' ') || undefined;
	const tr = (s, more)=>toDisplayScript(s, at0(more));
	tr.whole = (s, more)=>toDisplayWhole(s, at0(more));
	const local = cleanDoc(localizeDoc(doc, { lang, tr, classic: toDisplayClassic }));
	const prefs = spec.prefs || {};
	const paper = PAPERS[prefs.paper] ? prefs.paper : (lang === 'en' ? 'letter' : 'a4');
	const at = local.head.map((it)=>it.v.t).find((t)=>/^-?\d{1,5}-\d\d-\d\d/.test(t)) || '';
	const brand = lang === 'en' ? 'Horosa' : (lang === 'hans' ? '星阙' : '星闕');
	return { doc: local, lang, paper, brand, foot: at.replace(/\s*\(.*$/, ''), subject: prefs.showName === false ? '' : cleanDoc(spec.subject || ''), page: spec.page };
}

export const reportMarkdown = (r)=>renderMarkdown(r.doc);
export const reportText = (r)=>renderPlainText(r.doc);
// 给旧的矢量 PDF 引擎(没有桌面壳时)用的写法:「[段名] + 正文」
export const reportSectionText = (r)=>[r.doc.head.map((it)=>`${it.k}：${it.v.t}`).join('\n')]
	.concat(renderMarkdown({ ...r.doc, head: [] }).split('\n').slice(1).map((l)=>l.replace(/^## (.+)$/, '[$1]').replace(/^### (.+)$/, '◆ $1'))).join('\n').trim();

const named = (r)=>(r.subject ? { ...r.doc, subject: r.subject } : r.doc);

// 八字的四柱表本身就是盘(ownChart),不再另放一张同样内容的图;不是盘的页只放它自己给的图
const figureFor = async (r, chart)=>{
	if(!chart || r.doc.ownChart){ return null; }
	if(!r.doc.ownPage){
		const same = ()=>r.page === undefined || r.page === exportPageMark();
		if(!same()){ return null; }
		const f = await captureReportFigure();
		return same() ? f : null;
	}
	try{ return r.doc.figure ? await r.doc.figure() : null; }catch(e){ console.warn('[report] 这一页的图没取到:', e && e.message); return null; }
};
export async function reportDocx(r, { chart = true } = {}){
	const figure = await figurePng(await figureFor(r, chart));
	const { buildReportDocx } = await import('./renderDocx');
	return buildReportDocx(named(r), { paper: r.paper, figure, brand: r.brand, foot: r.foot });
}

// 正文里有罕见字(太玄经、典籍用字)才把随软件带的那份字体放进去:排 PDF 的页面取不到外面的文件
const RARE = /[\ud840-\ud8bf]/;
async function withRareFont(make){
	const html = make('');
	if(!RARE.test(html)){ return html; }
	const all = await buildScreenshotFontEmbedCSS().catch(()=>'');
	const face = all.split('\n').find((l)=>l.indexOf(`'${RARE_FONT_FAMILY}'`) > 0);
	return face ? make(`${face}\n`) : html;
}

export const canRenderReportPdf = ()=>hasTauriInvoke();
export async function reportPdf(r, { chart = true } = {}){
	const p = PAPERS[r.paper];
	const fig = figureMarkup(await figureFor(r, chart), { maxW: p.w - 92, maxH: 620 });
	const html = await withRareFont((css)=>buildReportHtml(named(r), { paper: r.paper, figure: fig, extraCss: `${css}${fig ? fig.css : ''}`, brand: r.brand, foot: r.foot }));
	const out = await invokeDesktopCommand('render_report_pdf_command', { payload: { html, script: PAGINATOR, pageWidth: p.w, pageHeight: p.h } });
	const { mergeReportPages } = await import('./pdfMerge');
	const info = JSON.parse(out.info);
	return mergeReportPages(out.pages, { marks: info.marks, size: p.pt, title: r.doc.title, lang: HTML_LANG[r.lang], author: r.brand });
}
