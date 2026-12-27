// AI 导出 · 新版式交付:同一份文档按动作出 Markdown(复制 / .md)、TXT、Word、PDF。
// 返回 { ok, message };返回 null = 排不出来,调用方走旧路。版式本身在 ./report,按下导出才载入。
import { copyTextSmart } from '../clipboardText';
import { withUtf8Bom, saveBlobSmart } from '../fileSave';
import { safeFileName, exportPdfSections } from './output';

const importDeliver = ()=>import(/* webpackChunkName: "ai-export-report" */ './report/deliver');
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
// 提示都是整句,各语言才好译
const whyNot = (label, r)=>(r && r.error ? `${label} 没有存成：${r.error}` : `${label} 没有存成。`);
const failed = (label, r)=>({ ok: false, message: r && r.cancelled ? '已取消保存。' : whyNot(label, r) });
const saved = (label, r)=>({ ok: true, message: r && r.path ? `${label} 已存到 ${r.path}` : `${label} 已导出。` });
const NAMES = ' / ';

// 只要文本:与点「复制」同一份;排不出来 → 空串,调用方用快照原文
export async function reportMarkdownOf(spec){
	if(!spec){ return ''; }
	try{ const d = await importDeliver(); const r = await d.prepareReport(spec); return r ? d.reportMarkdown(r) : ''; }catch(e){ console.error('[aiExport] 排版失败,改用快照原文:', e); return ''; }
}

export async function runReportExport(action, payload, moment = ''){
	const spec = payload && payload.reportSpec;
	if(!spec){ return null; }
	let d = null;
	let r = null;
	try{
		d = await importDeliver();
		r = await d.prepareReport(spec);
	}catch(e){ console.error('[aiExport] 排版失败,改走旧版式:', e); }
	if(!r){ return null; }
	const base = `Horosa_${safeFileName(r.doc.title)}_${payload.filenameBase.split('_').slice(-2).join('_')}`;
	const save = (ext, content, mime)=>saveBlobSmart(`${base}.${ext}`, content instanceof Blob ? content : new Blob([withUtf8Bom(content, mime)], { type: mime }));
	const opts = { chart: spec.prefs.attachScreenshot };
	const out = {
		txt: ()=>save('txt', d.reportText(r), 'text/plain;charset=utf-8'),
		md: ()=>save('md', d.reportMarkdown(r), 'text/markdown;charset=utf-8'),
		word: async ()=>save('docx', new Blob([await d.reportDocx(r, opts)], { type: DOCX }), DOCX),
		pdf: async ()=>{
			// 系统缺打印组件等排不出来时,退回页面里自己画的那一版
			const pdf = d.canRenderReportPdf() ? await d.reportPdf(r, opts).catch((e)=>{ console.error('[aiExport] 系统排版失败,改用页面内导出:', e); return null; }) : null;
			return pdf ? save('pdf', pdf, 'application/pdf')
				: exportPdfSections({ tech: r.doc.title, text: d.reportSectionText(r), content: d.reportSectionText(r), filenameBase: base });
		},
	};
	const LABEL = { txt: 'TXT', md: 'Markdown', word: 'Word', pdf: 'PDF' };
	const attempt = async (k)=>{
		try{ return (await out[k]()) || { ok: false }; }catch(e){ console.error(`[aiExport] ${k} 导出失败:`, e); return { ok: false, error: `${(e && e.message) || e || ''}` }; }
	};
	if(action === 'copy'){
		if(await copyTextSmart(d.reportMarkdown(r))){ return { ok: true, message: moment ? `已复制到剪贴板（盘面时间 ${moment}）。` : '已复制到剪贴板。' }; }
		const t = await attempt('txt');
		if(t.ok){ return { ok: true, message: t.path ? `剪贴板用不了，已改存成 TXT：${t.path}` : '剪贴板用不了，已改存成 TXT。' }; }
		return { ok: false, message: t.cancelled ? '剪贴板不可用，改为导出 TXT，但已取消保存。' : (t.error ? `剪贴板用不了，TXT 也没有存成：${t.error}` : '剪贴板用不了，TXT 也没有存成。') };
	}
	if(action === 'all'){
		let forCopy = r;
		if(payload.copySpec){ try{ forCopy = (await d.prepareReport(payload.copySpec)) || r; }catch(e){ console.error('[aiExport] 复制用的一份排版失败,改用文件的一份:', e); } }
		const copied = await copyTextSmart(d.reportMarkdown(forCopy));
		const got = [];
		const bad = [];
		// 桌面版逐个弹保存框:取消其中一个就停,已经存好的如实说
		for(const k of ['txt', 'md', 'word', 'pdf']){
			// eslint-disable-next-line no-await-in-loop
			const one = await attempt(k);
			if(one.cancelled){ return { ok: false, message: got.length ? `已导出 ${got.join(NAMES)}，其余已取消。` : '已取消保存（后续格式未导出）。' }; }
			(one.ok ? got : bad).push(LABEL[k]);
		}
		if(!got.length){ return { ok: false, message: `${bad.join(NAMES)} 没有存成。` }; }
		if(bad.length){ return { ok: true, message: `已导出 ${got.join(NAMES)}；${bad.join(NAMES)} 没有存成。` }; }
		return { ok: true, message: copied ? `已导出 ${got.join(NAMES)}，并复制到剪贴板。` : `已导出 ${got.join(NAMES)}。` };
	}
	if(!out[action]){ return { ok: false, message: '未知导出动作。' }; }
	const one = await attempt(action);
	return one.ok ? saved(LABEL[action], one) : failed(LABEL[action], one);
}
