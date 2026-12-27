import React from 'react';
import { message } from 'antd';
import { getStore } from '../../../utils/storageutil';
import { makeAnchor, DIANJI_NOTE_EXACT_MAX } from '../../../utils/dianjiNotes';
import { askBookKey, askQuestionText, withWebSources } from '../../../utils/dianjiAskThreads';
import { requestOpenDianjiAt } from '../../../utils/dianjiCiteLinks';
import { footnoteCitations } from '../../../utils/dianjiFootnotes';
import { loadDianjiState } from '../../../utils/dianjiState';
import { reanchorByHead } from '../../../utils/dianjiReanchor';
import { blockLabel } from './blocks';

// 「AI」页要的几样都从阅读器来:问的是哪一处(选中的字 / 正读着的那一段 / 这一卷 / 笔记卡那一处)、带哪段原文、
// 答里的引文点了去哪、存回书上、到 AI 分析接着问。不是 React 状态的事都在这里现算,面板只管显示。
const AROUND = 4000;       // 前后文最多带这么多字;真带多少看设置(缺省 1200)
const AROUND_BLOCKS = 40;
const WHOLE_MAX = 12000;
let nonce = 0;
// 此刻的命盘:问的那一刻现取(典籍页一直挂着,到别的页换了盘,阅读器不会跟着重画)
const currentChartId = ()=>{ const store = getStore() || {}; const cid = store.user && store.user.currentChart && store.user.currentChart.cid; return cid && cid.value !== undefined ? cid.value || '' : cid || ''; };

// ready = 手里的正文就是这一卷的;换卷途中(新的一卷还没到)不给「这一段 / 这一卷」,免得把上一卷的原文记成这一卷的
export default function useAskColumn({ book, mine, idx, ready = true, chapterTitle, blocks, nums, texts, plainTexts, sel, readPara, study, notes, openSideAt, jumpPara, onChapter, pageOf }){
	const [ask, setAsk] = React.useState(null);
	const bookKey = askBookKey(book ? book.id : '', !!mine);
	const base = { book: book ? book.id : '', category: book ? book.category || '' : '', mine: !!mine, title: book ? book.title : '', chapter: idx, chapterTitle };
	const none = { ...base, para: -1, label: '', exact: '', paragraph: '' };
	// 一处原文:这一段 + 前后文(供理解)+ 书上的锚点(存回书上用)
	const at = (para, start, end)=>{
		const full = texts[para] || '';
		if(!full.trim()){ return none; }
		const whole = start === undefined;
		const a = whole ? 0 : start;
		const b = whole ? Math.min(full.length, DIANJI_NOTE_EXACT_MAX) : end;
		return { ...base, para, label: blockLabel(blocks[para], nums[para] || 0), exact: whole ? '' : full.slice(a, b), paragraph: plainTexts[para] || '',
			before: plainTexts.slice(Math.max(0, para - AROUND_BLOCKS), para).join('\n').slice(-AROUND), after: plainTexts.slice(para + 1, para + 1 + AROUND_BLOCKS).join('\n').slice(0, AROUND),
			anchor: makeAnchor(full, para, a, b), page: pageOf(para, a), texts: plainTexts };
	};
	const selection = sel ? at(sel.para, sel.start, sel.end) : null;
	const reading = ()=>(ready ? at(Math.max(0, readPara)) : none);
	// 整卷:从正读着的那一段前后取一截(一卷可有几十万字,带不完就照实只带这一截)
	const whole = ()=>{
		if(!ready){ return none; }
		const p = Math.max(0, readPara);
		let from = p; let to = p; let n = (plainTexts[p] || '').length;
		while((from > 0 || to < plainTexts.length - 1) && n < WHOLE_MAX){
			if(to < plainTexts.length - 1){ to += 1; n += (plainTexts[to] || '').length; }
			if(from > 0 && n < WHOLE_MAX){ from -= 1; n += (plainTexts[from] || '').length; }
		}
		const all = from === 0 && to >= plainTexts.length - 1;
		return { ...base, para: -1, label: all ? '这一卷' : `${blockLabel(blocks[from], nums[from] || 0)}到${blockLabel(blocks[to], nums[to] || 0)}`, exact: '', paragraph: plainTexts.slice(from, to + 1).join('\n').slice(0, WHOLE_MAX + 4000), texts: plainTexts };
	};
	const start = (kind, subject)=>{ nonce += 1; setAsk({ nonce, kind, subject }); openSideAt('ai'); };
	// 笔记卡上「套到当前命盘 / 各书怎么说」:别的卷的笔记按需取那一卷的正文
	const askNote = async (n, kind)=>{
		let p = null;
		try{ p = await study.passageOf(n); }catch(e){ message.error(e && e.message === 'gone' ? '这一卷已经不在书里了（书库更新后卷目变了）' : '没取到那一卷的正文：稍后再试'); return; }
		if(!p){ message.error('原处找不到这段原文了：书库更新后段落变了'); return; }
		start(kind, { ...base, chapter: n.chapter, chapterTitle: p.chapterTitle, para: p.para, label: p.label, exact: n.anchor.exact, paragraph: p.paragraph, before: p.texts.slice(Math.max(0, p.para - AROUND_BLOCKS), p.para).join('\n').slice(-AROUND), after: p.texts.slice(p.para + 1, p.para + 1 + AROUND_BLOCKS).join('\n').slice(0, AROUND), anchor: n.anchor, page: n.page || '', texts: p.texts, noteId: n.id });
	};
	const noteOf = (t)=>({ id: '', book: t.subject.book, mine: !!t.subject.mine, chapter: t.subject.chapter, title: t.subject.title, chapterTitle: t.subject.chapterTitle, page: t.subject.page || '', anchor: t.subject.anchor });
	const jump = (to, t)=>{
		if(!to){ return; }
		const chapter = Number.isInteger(to.chapter) ? to.chapter : t.chapter;
		const para = Number.isInteger(to.paragraph) && to.paragraph >= 0 ? to.paragraph : null;   // 问的是一整卷:没有段,只到那一卷
		const text = para !== null && t.subject ? t.subject.paragraph : undefined;
		if(chapter !== idx){ onChapter(chapter, para, [], undefined, text); return; }
		if(para === null){ return; }
		// 以前问的那一处,书库更新后段号可能变了:按原文找回(与换卷跳段同一判法)
		const r = text ? reanchorByHead(plainTexts, para, text) : null;
		jumpPara(r && r.status === 'moved' ? r.para : para);
	};
	const withNotes = (t)=>footnoteCitations(withWebSources(t.answer, t.web), (n)=>(t.cites || {})[n], loadDianjiState().citeFormat);
	const stable = {
		bookKey, category: book ? book.category || '' : '', ask, selection, chapter: idx, whole,
		reading: Object.assign(reading, { label: readPara >= 0 ? blockLabel(blocks[readPara], nums[readPara] || 0) : '' }),
		currentChartId,
		chapterNotes: (ch = idx)=>(notes || []).filter((n)=>n.chapter === ch && n.anchor && (n.note || n.anchor.exact)).map((n)=>`「${n.anchor.exact}」${n.note ? `：${n.note}` : ''}`).join('\n'),
		onAskTaken: (k)=>setAsk((a)=>(a && a.nonce === k ? null : a)),
		onJump: jump,
		onOpen: (to)=>{ if(!to){ return; } if(book && to.book === book.id && !!to.mine === !!mine){ jump(to, { chapter: to.chapter }); }else{ requestOpenDianjiAt({ book: to.book, chapter: to.chapter, mine: !!to.mine, paragraph: to.paragraph }); } },
		// 离开这一栏的回答:〔典N〕是这一问自己的编号,别处对不上,换成注号、末尾列出处
		plainAnswer: withNotes,
		onSave: (t)=>study.saveAnswer(noteOf(t), withNotes(t), askQuestionText({ kind: t.kind, free: t.ask, exact: t.exact, label: t.label }).replace(/〔典1〕/g, '')),
		onElsewhere: (t)=>study.askElsewhere(noteOf(t), t.kind, t.answer || t.ask ? { question: t.answer ? askQuestionText({ kind: t.kind, free: t.ask, exact: t.exact, label: t.label }).replace(/〔典1〕/g, '') : t.ask, answer: withWebSources(t.answer, t.web) } : null),
	};
	return { panel: stable, start, askNote, subjectAt: at, openSettings: ()=>start('settings', null) };
}
