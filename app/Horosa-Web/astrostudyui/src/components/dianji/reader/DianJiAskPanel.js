import React from 'react';
import { message } from 'antd';
import { XQButton, XQDropdown, XQInput, XQSelect, XQState } from '../../xq-ui';
import XQIcon from '../../xq-icons';
import { AssistantMarkdown } from '../../aianalysis/main/AssistantMarkdown';
import DianJiCiteCard from '../DianJiCiteCard';
import { DIANJI_ASK_QUESTIONS } from '../../../utils/dianjiAsk';
import { DIANJI_ASK_MAX, askInThread, closeAskThread, getAskThread, loadAskThread, stopAsk, subscribeAskThread } from '../../../utils/dianjiAskThreads';
import { inPlaceErrorText } from '../../../utils/dianjiAskInPlace';
import { parseCiteKey } from '../../../utils/dianjiCiteLinks';
import { ensureScriptConverter, scriptMatchKey } from '../../../utils/scriptMode';
import { askChoices, askChoiceText, saveAskPrefs } from '../../../utils/dianjiAskPrefs';
import { openExternalUrl } from '../../../utils/aiAnalysisDesktop';
import { encodeModelSelection, thinkingLevelEffects } from '../../../utils/aiAnalysisProviders';
import { isWebSearchEnabled } from '../../../utils/aiAgent/prefs';
import { getActiveSearchProfile } from '../../../integrations/webSearch';
import { listAnalysisTechniqueOptions } from '../../../utils/aiAnalysisContext';
import { listAnalysisSources, findAnalysisSourceById } from '../../../utils/aiAnalysisSources';
import { copyTextSmart } from '../../../utils/clipboardText';
import { createDeferredResizeObserver } from '../../../utils/deferredResizeObserver';
import { rareSafeText } from '../../../utils/rareChars';
import { defaultTechnique } from './DianJiNoteStudy';
import useAskModels, { useAskPrefs } from './useAskModels';
import DianJiAskHistory from './DianJiAskHistory';

// 右栏「AI」页:在书上点「问 AI」,问答就在正文旁边 —— 边生成边显示,可以停、接着追问、存回书上、到 AI 分析接着聊。
// 上面是这本书的问答(一问一块,新的在下面),下面固定一格输入;问答本身在 utils/dianjiAskThreads 里跑,换页签、收起右栏不打断。
// 用哪个模型、思考档、翻不翻书库、联不联网:输入框下面当场改;其余设置(接口、参数、回答的样子、带哪些内容、常用问法)点「设置」,就在这一栏里开。
// 问谁(输入框上面那一格):选中的字 / 正读着的那一段 / 这一卷 / 接着上面。命盘不带就不发;「套到当前命盘」自动带上此刻的命盘。
// 回答里的〔典N〕是芯片:悬停看原文与逐字核对的结果,点了同一卷的滚过去、别处的在下面展开那一段原文。

// 设置页与接口编辑窗:点开才取
const AskSettings = React.lazy(()=>import(/* webpackChunkName: "dianji-ask-set" */ './DianJiAskSettings'));
const SetupHost = React.lazy(()=>import(/* webpackChunkName: "ai-setup" */ '../../aianalysis/AiSetupHost'));

export function useAskThread(key){
	const [state, setState] = React.useState(()=>getAskThread(key));
	React.useEffect(()=>{ setState(getAskThread(key)); const off = subscribeAskThread(key, ()=>setState(getAskThread(key))); loadAskThread(key); return off; }, [key]);
	return state;
}

const QUESTION_LABEL = DIANJI_ASK_QUESTIONS.reduce((m, q)=>({ ...m, [q.key]: q.label }), {});
const PENDING = { search: '正在翻各书…', web: '正在联网查…', wait: '正在想…' };
const isPending = (s)=>!!PENDING[s] || s === 'stream';

// 回答里的〔网1〕接上网址(点了在浏览器里开);没有这一条的编号原样留着
const urlInMd = (u)=>`${u}`.replace(/[\s()<>[\]]/g, (c)=>`%${c.charCodeAt(0).toString(16).padStart(2, '0')}`);
const linkWeb = (text, web)=>(web && web.length ? `${text}`.replace(/〔网(\d{1,2})〕/g, (m, n)=>(web[Number(n) - 1] ? `[${m}](${urlInMd(web[Number(n) - 1].url)})` : m)) : text);

const Turn = React.memo(function Turn({ t, last, busy, fold, here, plainAnswer, onJump, onOpen, onSave, onAgain, onEdit, onSetup, onElsewhere }){
	const [openCite, setOpenCite] = React.useState(0);   // 展开看哪一处原文(芯片点开的)
	const [saving, setSaving] = React.useState(false);
	const pending = isPending(t.status);
	const others = Object.keys(t.cites || {}).map(Number).filter((n)=>n > 1).sort((a, b)=>a - b);
	const used = others.filter((n)=>`${t.answer || ''}`.indexOf(`〔典${n}〕`) >= 0);
	const all = pending ? [] : (used.length ? used : others);
	// 翻了书库、回答里却没引:先只报一行「翻到几处」,点开才列(「各书怎么说」照旧全列)
	const [more, setMore] = React.useState(false);
	const tuck = t.kind !== 'compare' && !used.length && all.length > 0;
	const list = tuck && !more ? [] : all;
	const onClickCapture = (e)=>{
		const at = (q)=>(e.target && e.target.closest ? e.target.closest(q) : null);
		const web = at('a[href^="http"]');
		if(web && !at('[data-dianji-cite]')){ e.preventDefault(); e.stopPropagation(); openExternalUrl(web.getAttribute('href')); return; }
		const a = at('[data-dianji-cite]');
		if(!a){ return; }
		e.preventDefault(); e.stopPropagation();   // 不走 AI 分析那边的抽屉
		const n = Number(a.getAttribute('data-cite-n'));
		if(n > 1){ setOpenCite(n); return; }
		onJump(parseCiteKey(a.getAttribute('data-dianji-cite')), t);
	};
	const save = ()=>{ setSaving(true); Promise.resolve(onSave(t)).finally(()=>setSaving(false)); };
	const copy = ()=>copyTextSmart(plainAnswer(t)).then((ok)=>(ok === false ? message.error('没能复制') : message.success('已复制')));
	return (
		<article className="dianji-ask-turn">
			<header className="dianji-ask-q">
				<b className={t.kind === 'free' ? 'horosa-script-keep' : ''}>{t.kind === 'free' ? t.ask : QUESTION_LABEL[t.kind] || ''}</b>
				{t.exact ? <button type="button" className="dianji-ask-quote horosa-script-keep" onClick={()=>onJump({ chapter: t.chapter, paragraph: t.para }, t)}>「{rareSafeText(t.exact)}」</button> : null}
				<small>
					{t.id === t.thread ? <span>{!here(t) && t.chapterTitle ? <span className="horosa-script-keep">{t.chapterTitle} </span> : null}{t.label}</span> : null}
					{t.model ? <span>{t.model}</span> : null}
					{t.chartTitle ? <span><span className="horosa-script-keep">{t.chartTitle}</span>{t.techniqueLabel ? ` · ${t.techniqueLabel}` : ''}</span> : null}
				</small>
			</header>
			<div role="status" aria-live="polite" className="dianji-study-live">{t.status === 'done' && last ? <span className="dianji-sr-only">回答到了</span> : null}{t.status === 'error' ? <p className="dianji-warn">{t.error === 'store' ? '没问成：本机存储写不进（多半是磁盘空间不足，腾出空间后再试）' : inPlaceErrorText(t.error)}</p> : null}</div>
			{PENDING[t.status] ? <XQState status="loading" title={PENDING[t.status]} layout="inline" /> : null}
			{t.answer ? (
				<div onClickCapture={onClickCapture}>
					<AssistantMarkdown className={`dianji-ask-a${t.lang ? ' horosa-script-keep' : ''}`} content={linkWeb(t.answer, t.web)} streaming={pending} citeNos={t.cites} fold={fold} />
				</div>
			) : null}
			{t.loose && t.loose.length ? <p className="dianji-warn">给出的原文里没有：{t.loose.map((x)=><span key={x} className="horosa-script-keep">「{rareSafeText(x)}」</span>)}</p> : null}
			{tuck ? <button type="button" className="dianji-ask-more" aria-expanded={more} onClick={()=>setMore((v)=>!v)}><span>{`翻到 ${all.length} 处`}</span><XQIcon name={more ? 'chevronUp' : 'chevronDown'} /></button> : null}
			{list.length ? (
				<ul className="dianji-ask-cites">
					{list.map((n)=>{
						const c = t.cites[n];
						const on = openCite === n;
						return (
							<li key={n}>
								<button type="button" aria-expanded={on} onClick={()=>setOpenCite(on ? 0 : n)}><i>典{n}</i><span className="horosa-script-keep">{c.name}</span></button>
								{on ? <div className="dianji-ask-passage"><p className="horosa-script-keep">{rareSafeText(c.text)}</p>{c.by ? <small className="horosa-script-keep">{c.by}</small> : null}<XQButton size="small" onClick={()=>onOpen(parseCiteKey(c.key))}>打开这一处</XQButton></div> : null}
							</li>
						);
					})}
				</ul>
			) : null}
			{t.webError ? <p className="dianji-warn">联网没查成：{webErrorText(t.webError)}</p> : null}
			{!pending && t.web && t.web.length ? (
				<ul className="dianji-ask-cites">
					{t.web.map((w, i)=><li key={w.url}><button type="button" title={w.url} onClick={()=>openExternalUrl(w.url)}><i>{`网${i + 1}`}</i><span className="horosa-script-keep">{w.title}</span></button></li>)}
				</ul>
			) : null}
			{pending ? null : (
				<footer className="dianji-ask-acts">
					{t.status === 'error' && (t.error === 'no_model' || t.error === 'model_gone') ? <XQButton size="small" onClick={onSetup}>选模型</XQButton> : null}
					{t.answer && t.status === 'done' && t.subject && t.subject.anchor ? <XQButton size="small" type="text" disabled={saving} onClick={save}>存回书上</XQButton> : null}
					{t.answer ? <XQButton size="small" type="text" onClick={copy}>复制</XQButton> : null}
					{!busy && t.subject ? <XQButton size="small" type="text" onClick={()=>onAgain(t)}>再问一次</XQButton> : null}
					{!busy && t.subject && t.kind === 'free' ? <XQButton size="small" type="text" onClick={()=>onEdit(t)}>改了再问</XQButton> : null}
					{t.subject && t.subject.anchor ? <XQButton size="small" type="text" onClick={()=>onElsewhere(t)}>到 AI 分析接着问</XQButton> : null}
				</footer>
			)}
		</article>
	);
});

const webErrorText = (e)=>(e === 'off' ? '「联网检索」没开' : (/NOT_CONFIGURED|没有启用|无效|缺/.test(e) ? '还没配好搜索引擎' : e));

// 输入框带哪张命盘:列表头一位是此刻的命盘;事盘(六爻、奇门……起过的)也在里面
function sourceOptions(currentId){
	const all = listAnalysisSources();
	const row = (s)=>({ value: s.id, label: s.title, search: `${s.title} ${s.module || ''}` });
	const now = all.filter((s)=>s.id === currentId).map(row);
	const charts = all.filter((s)=>s.sourceType === 'chart' && s.id !== currentId).map(row);
	const cases = all.filter((s)=>s.sourceType !== 'chart' && s.id !== currentId).map(row);
	return [['此刻的命盘', now], ['命盘', charts], ['事盘', cases]].filter((g)=>g[1].length).map(([label, options])=>({ label, options }));
}

const encodeUsing = (u)=>encodeModelSelection(u.profile.id, u.model);
const sourceOf = (id)=>(id ? findAnalysisSourceById(id) || null : null);
const selKeyOf = (x)=>(x ? `${x.chapter}|${x.para}|${x.anchor ? `${x.anchor.start}-${x.anchor.end}` : ''}|${x.exact}` : '');
// 每本书的输入框:打了一半的话、带着哪张盘、看哪个技法 —— 换到别的页签再回来都还在(只在这次打开软件期间)
const KEPT = new Map();

// ask = { nonce, kind, subject } 书上点「问 AI」来的:认一次就问(「自己问」只把焦点给输入框);
// selection / reading / whole = 三种可问的对象(见 useAskColumn);category = 这本书的门类(决定默认看哪个技法);
// currentChartId() = 此刻的命盘(现问现取:典籍页开着时到别的页换了盘,回来就是新的那张)
export default function DianJiAskPanel({ bookKey, category, ask, onAskTaken, selection, reading, whole, chapter, currentChartId, chapterNotes, onJump, onOpen, onSave, onElsewhere, plainAnswer }){
	const thread = useAskThread(bookKey);
	const { turns, busy } = thread;
	const prefs = useAskPrefs();
	const models = useAskModels(prefs);
	const [view, setView] = React.useState('');                // '' = 问答;'set' = 设置;'hist' = 这本书以前的问答
	const [setup, setSetup] = React.useState(null);            // 接口编辑 / 联网配置窗
	const openSetup = React.useCallback((r)=>setSetup((o)=>({ ...r, nonce: (o ? o.nonce : 0) + 1 })), []);
	const lastTurn = turns.length ? turns[turns.length - 1] : null;
	const kept = KEPT.get(bookKey) || {};
	const [text, setText] = React.useState(kept.text || '');
	const [target, setTarget] = React.useState('');            // '' = 自动:选了字就问选的;这一卷里问过就接着;否则问正读着的那一段
	const [picked, setPicked] = React.useState(null);          // 从书上「自己问」带来的那一处(选区随后会收掉)
	const techOptions = React.useMemo(()=>listAnalysisTechniqueOptions(), []);
	const [asked, setAsked] = React.useState('');              // 刚问过的那处选区:还选着也不再当新的一问,接着打字就是追问
	const [sourceId, setSourceId] = React.useState(kept.sourceId || '');
	const [technique, setTechnique] = React.useState(()=>kept.technique || defaultTechnique(category, techOptions));
	const autoRef = React.useRef(kept.auto || '');              // 自动带上的那张(不是读者自己挑的):当前命盘换了,再点「套到当前命盘」就跟着换
	React.useEffect(()=>{ KEPT.set(bookKey, { text, sourceId, technique, auto: autoRef.current }); }, [bookKey, text, sourceId, technique]);
	const [needChart, setNeedChart] = React.useState(null);    // 点了「套到命盘」却还没有命盘:先选
	const [chartOpen, setChartOpen] = React.useState(false);
	const [fold, setFold] = React.useState(null);
	const cbs = React.useRef({});
	cbs.current = { onJump, onOpen, onSave, onElsewhere, plainAnswer: plainAnswer || ((t)=>t.answer) };
	const acts = React.useMemo(()=>['onJump', 'onOpen', 'onSave', 'onElsewhere', 'plainAnswer'].reduce((m, k)=>({ ...m, [k]: (...a)=>cbs.current[k](...a) }), {}), []);   // 引用不变:生成时只重画正在写的那一问
	const inputRef = React.useRef(null);
	const scrollRef = React.useRef(null);
	React.useEffect(()=>{ let dead = false; Promise.resolve().then(()=>ensureScriptConverter()).then(()=>{ if(!dead){ setFold(()=>(t)=>scriptMatchKey(t, { anyScript: true })); } }).catch(()=>{}); return ()=>{ dead = true; }; }, []);
	React.useEffect(()=>{ setTarget(''); setPicked(null); setNeedChart(null); setView(''); }, [bookKey]);

	const sel = (picked && picked.redo ? picked : selection) || picked;
	const selKey = selKeyOf(selection);
	React.useEffect(()=>{ setAsked((v)=>(v && v !== selKey ? '' : v)); }, [selKey]);
	const auto = sel && !(selection && asked === selKey) ? 'sel' : (lastTurn && lastTurn.subject && lastTurn.chapter === chapter ? 'follow' : 'para');
	const mode = target && (target !== 'sel' || sel) && (target !== 'follow' || lastTurn) ? target : auto;
	const subjectOf = (m)=>(m === 'sel' ? sel : (m === 'whole' ? whole() : reading()));
	const NAMES = { sel: sel && !sel.exact ? sel.label || '这一处' : '选中的字', follow: '接着上面', para: reading.label || '这一段', whole: '这一卷' };
	const src0 = sourceOf(sourceId);   // 选着的那张盘在别处删了:当没带
	const nowId = currentChartId();
	// 打开清单时重列;边生成边画时不必每次都把全部命盘过一遍
	const options = React.useMemo(()=>sourceOptions(nowId), [nowId, sourceId, chartOpen]);   // eslint-disable-line react-hooks/exhaustive-deps
	const techLabel = (techOptions.find((o)=>o.value === technique) || {}).label || '';

	// 新的一问在最下面:滚到底,看得见它开始答
	const toBottom = ()=>setTimeout(()=>{ const el = scrollRef.current; if(el){ el.scrollTop = el.scrollHeight; } }, 0);
	const notesText = (s)=>(prefs.notes && chapterNotes ? chapterNotes(s && Number.isInteger(s.chapter) ? s.chapter : undefined) : '');   // 问的是哪一卷,就带那一卷的批注
	// 回 true = 问出去了(没问成的,输入框里的字要留着)
	const send = (kind, extra = {})=>{
		if(getAskThread(bookKey).busy){ return false; }
		let src = extra.source === undefined ? sourceOf(sourceId) : extra.source;
		if(kind === 'chart' && (!src || (extra.source === undefined && sourceId === autoRef.current))){
			src = sourceOf(currentChartId()) || src;
			// 先选一张盘;这会儿关掉清单不选了,书上带来的那几个字还记着
			if(!src){ if(extra.subject){ setPicked(extra.subject); } setNeedChart({ subject: extra.subject || null }); setChartOpen(true); return false; }
			autoRef.current = src.id;
			setSourceId(src.id);
		}
		const follow = extra.subject ? null : (mode === 'follow' ? lastTurn : (mode === 'sel' && sel && sel.redo && sel.follow) || null);
		const subject = extra.subject || (follow ? null : subjectOf(mode));
		if(!follow && (!subject || !subject.paragraph)){ return false; }
		if(!extra.subject && mode === 'sel' && selection){ setAsked(selKey); }
		setNeedChart(null); setChartOpen(false); setPicked(null); setTarget('');
		const isChart = !!src && src.sourceType === 'chart';
		askInThread(bookKey, { kind, free: extra.free || '', subject, follow, source: src, techniqueKeys: isChart ? [technique] : [], sourceLabel: isChart ? techLabel : '', notes: notesText(follow ? follow.subject : subject) });
		toBottom();
		return true;
	};
	// 现成的问法与自己写的常用问法(后者按「自己问」发出)
	const sendChoice = (key, extra)=>{ const own = askChoiceText(prefs, key); return own ? send('free', { ...extra, free: own }) : send(key, extra); };
	const submit = ()=>{ const q = text.trim(); if(q && !busy && send('free', { free: q })){ setText(''); } };

	// 书上点来的:认一次
	React.useEffect(()=>{
		if(!ask || !thread.ready){ return; }
		onAskTaken(ask.nonce);
		if(ask.kind === 'settings'){ setView('set'); return; }
		setView('');
		if(ask.kind === 'free'){ setPicked(ask.subject); setTarget('sel'); setTimeout(()=>{ const el = inputRef.current; if(el && el.focus){ el.focus({ preventScroll: true }); } }, 0); return; }
		if(getAskThread(bookKey).busy){ message.info('上一问还没答完'); setPicked(ask.subject); return; }
		sendChoice(ask.kind, { subject: ask.subject });
	}, [ask, thread.ready]);   // eslint-disable-line react-hooks/exhaustive-deps

	// 一开始停在最近一问;生成时读者停在底部就跟着往下走,往上翻过就不抢
	const stick = React.useRef(true);
	const onScroll = ()=>{ const el = scrollRef.current; stick.current = !!el && el.scrollHeight - el.scrollTop - el.clientHeight < 48; };
	const innerRef = React.useRef(null);
	const toEnd = React.useCallback(()=>{ const el = scrollRef.current; if(el && stick.current){ el.scrollTop = el.scrollHeight; } }, []);
	React.useLayoutEffect(toEnd, [turns, busy, toEnd]);
	// 答完才多出来的一行按钮、右栏拖宽后重新折行、字体晚到,都会改高度:高度一变就再对一次底
	React.useEffect(()=>{ const ro = createDeferredResizeObserver(toEnd); if(ro){ [innerRef.current, scrollRef.current].forEach((n)=>n && ro.observe(n)); } return ()=>{ if(ro){ ro.disconnect(); } }; }, [toEnd]);

	// 原来是接着上面问的,重问也接着上面
	const followOf = (t)=>(t.id !== t.thread ? { ...t, cites: t.kind === 'compare' ? { 1: t.cites[1] } : t.cites } : null);
	// 再问一次:照那一次的盘与技法;那张盘已经不在了,「套到命盘」就按此刻的盘重来(没有就先选)
	const againRef = React.useRef(null);
	againRef.current = (t)=>{
		const src = sourceOf(t.chartId);
		if(t.kind === 'chart' && !src){ send('chart', { subject: t.subject, source: null }); return; }
		const isChart = !!src && src.sourceType === 'chart';
		const keys = t.techniqueKeys && t.techniqueKeys.length ? t.techniqueKeys : [technique];
		askInThread(bookKey, { kind: t.kind, free: t.ask, subject: t.subject, follow: followOf(t), source: src, techniqueKeys: isChart ? keys : [], sourceLabel: isChart ? t.techniqueLabel || techLabel : '', notes: notesText(t.subject) });
		toBottom();
	};
	const again = React.useCallback((t)=>againRef.current(t), []);
	// 改了再问:原来那句放回输入框,问的还是那一处
	const edit = React.useCallback((t)=>{ setText(t.ask); setPicked({ ...t.subject, redo: true, follow: followOf(t) }); setTarget('sel'); setTimeout(()=>{ const el = inputRef.current; if(el && el.focus){ el.focus({ preventScroll: true }); } }, 0); }, []);
	const openSettings = React.useCallback(()=>setView('set'), []);
	const here = React.useCallback((t)=>t.chapter === chapter, [chapter]);
	const targets = ['sel', 'follow', 'para', 'whole'].filter((k)=>(k === 'sel' ? !!sel : (k === 'follow' ? !!(lastTurn && lastTurn.subject) : true)));

	const choices = askChoices(prefs);
	const levels = models.using ? thinkingLevelEffects(models.using.profile.providerType, models.using.model, models.using.profile.providerOptions || {}) : [];
	const thinks = levels.some((l)=>l.value !== 'off' && !l.sameAs);   // 这个型号有没有思考档可选
	const noModel = models.ready && !models.groups.length;
	const toggleWeb = ()=>{
		if(prefs.web){ saveAskPrefs({ web: false }); return; }
		saveAskPrefs({ web: true });
		getActiveSearchProfile().then((p)=>{ if(!p || !isWebSearchEnabled()){ openSetup({ kind: 'web' }); } }).catch(()=>{});
	};
	const setBtnRef = React.useRef(null);
	const histBtnRef = React.useRef(null);
	const viewRef = React.useRef('');
	if(view){ viewRef.current = view; }
	// 回到问答:焦点交回打开它的那个按钮(落在页面上的话,左右键就成了翻卷)
	const back = React.useCallback(()=>{ setView(''); setTimeout(()=>{ toEnd(); const b = (viewRef.current === 'hist' ? histBtnRef : setBtnRef).current; if(b && b.focus){ b.focus({ preventScroll: true }); } }, 0); }, [toEnd]);
	// 设置 / 历史里按 Esc:回到问答(正开着的下拉、气泡先收它自己)
	const onViewKey = (e)=>{
		if(e.key !== 'Escape' || (e.nativeEvent && e.nativeEvent.isComposing) || e.defaultPrevented){ return; }
		if(document.querySelector('.ant-select-open, .ant-dropdown:not(.ant-dropdown-hidden), .ant-popover:not(.ant-popover-hidden)')){ return; }
		e.preventDefault(); e.stopPropagation(); back();
	};
	const onKeyDown = (e)=>{
		if((e.nativeEvent && e.nativeEvent.isComposing) || e.keyCode === 229 || e.key !== 'Enter'){ return; }
		if(prefs.send === 'mod' ? (e.metaKey || e.ctrlKey) : !e.shiftKey){ e.preventDefault(); submit(); }
	};

	// 开着设置 / 历史时问答仍挂着(只是不显示):滚到哪、打了一半的字、正生成着的都不动
	const chat = (
		<div className="dianji-ask-view" hidden={!!view}>
			<div className="dianji-ask-bar">
				<XQButton size="small" type="text" className="dianji-ask-new" disabled={!turns.length} onClick={()=>closeAskThread(bookKey)}><XQIcon name="plus" />新对话</XQButton>
				<span className="dianji-ask-bar-end">
					<XQButton ref={histBtnRef} size="small" type="text" onClick={()=>setView('hist')}><XQIcon name="history" />历史</XQButton>
					<XQButton ref={setBtnRef} size="small" type="text" onClick={openSettings}><XQIcon name="settings" />设置</XQButton>
				</span>
			</div>
			<div className="dianji-ask-list" ref={scrollRef} onScroll={onScroll} role="log" aria-label="问答" tabIndex={0}>
				<div ref={innerRef}>{turns.map((t, i)=><Turn key={t.id} t={t} last={i === turns.length - 1} busy={busy} fold={fold} here={here} onAgain={again} onEdit={edit} onSetup={openSettings} {...acts} />)}</div>
			</div>
			<div className="dianji-ask-box">
				<div className="dianji-ask-subject">
					<XQDropdown trigger={['click']} menu={{ selectable: true, selectedKeys: [mode], items: targets.map((k)=>({ key: k, label: NAMES[k] })), onClick: ({ key })=>setTarget(key) }}>
						<button type="button" className="dianji-ask-target" aria-label={`问的是：${NAMES[mode]}`}>{NAMES[mode]}<XQIcon name="chevronDown" /></button>
					</XQDropdown>
					{mode === 'sel' && sel && sel.exact ? <span className="dianji-ask-picked horosa-script-keep" title={sel.exact}>「{rareSafeText(sel.exact)}」</span> : null}
				</div>
				{choices.length ? (
					<div className="dianji-ask-presets" role="group" aria-label="现成的问法">
						{choices.map((q)=><button key={q.key} type="button" className={`dianji-chipbtn${q.text ? ' horosa-script-keep' : ''}`} title={q.text} disabled={busy} onClick={()=>sendChoice(q.key)}>{q.label}</button>)}
					</div>
				) : null}
				<div className={`dianji-ask-chart${needChart ? ' is-need' : ''}`}>
					<XQSelect size="small" allowClear showSearch optionFilterProp="search" value={src0 ? sourceId : undefined} placeholder={needChart ? '先选一张盘' : '不带命盘'} aria-label="带上哪张盘" open={chartOpen} dropdownMatchSelectWidth={260}
						options={options} onDropdownVisibleChange={(v)=>{ setChartOpen(v); if(!v){ setNeedChart(null); } }}
						onChange={(v)=>{ autoRef.current = ''; setSourceId(v || ''); if(v && needChart){ send('chart', { source: sourceOf(v), ...(needChart.subject ? { subject: needChart.subject } : {}) }); } }} />
					{src0 && src0.sourceType === 'chart' ? <XQSelect size="small" showSearch optionFilterProp="label" value={technique} onChange={setTechnique} options={techOptions} aria-label="看哪个技法" dropdownMatchSelectWidth={220} /> : null}
				</div>
				<XQInput.TextArea ref={inputRef} value={text} maxLength={DIANJI_ASK_MAX} autoSize={{ minRows: 2, maxRows: 8 }} aria-label="问 AI" placeholder={mode === 'follow' ? '接着问' : '问点什么'}
					onChange={(e)=>setText(e.target.value)} onKeyDown={onKeyDown} />
				<div className="dianji-ask-foot">
					<div className="dianji-ask-pick">
					{noModel ? <XQButton size="small" onClick={()=>openSetup({ kind: 'provider', profile: null })}>配一个模型</XQButton> : (
						<XQSelect size="small" className="dianji-ask-model" showSearch optionFilterProp="search" loading={!models.ready} aria-label="用哪个模型" dropdownMatchSelectWidth={280} placeholder="选择模型" status={prefs.model && models.ready && !models.using ? 'error' : undefined}
							value={models.using ? encodeUsing(models.using) : undefined} options={models.groups} onChange={(v)=>saveAskPrefs({ model: v })} title={models.using ? `${models.using.profile.name || ''} · ${models.using.model}` : undefined} />
					)}
					{thinks ? <XQSelect size="small" className="dianji-ask-think" aria-label="思考档" value={prefs.thinking} dropdownMatchSelectWidth={150} onChange={(v)=>saveAskPrefs({ thinking: v })} options={levels.map((l)=>({ value: l.value, disabled: !!l.sameAs && l.value !== prefs.thinking, label: `思考 ${l.label}` }))} /> : null}
					</div>
					<div className="dianji-ask-go">
					<button type="button" className={`dianji-chipbtn${prefs.library ? ' is-on' : ''}`} aria-pressed={prefs.library} title="每一问都先到各书里找" onClick={()=>saveAskPrefs({ library: !prefs.library })}>翻书库</button>
					<button type="button" className={`dianji-chipbtn${prefs.web ? ' is-on' : ''}`} aria-pressed={prefs.web} title="每一问都先联网查" onClick={toggleWeb}>联网</button>
					{busy ? <XQButton size="small" className="dianji-ask-send" onClick={()=>stopAsk(bookKey)}>停下</XQButton> : <XQButton size="small" type="primary" className="dianji-ask-send" disabled={!text.trim()} onClick={submit} title={prefs.send === 'mod' ? 'Ctrl + 回车发出，回车换行' : '回车发出，Shift + 回车换行'}>问</XQButton>}
					</div>
				</div>
			</div>
		</div>
	);
	return (
		<div className={`dianji-ask is-size-${prefs.size}`}>
			{view ? (
				<div className="dianji-ask-view" onKeyDown={onViewKey}>
					{view === 'set' ? <React.Suspense fallback={<XQState status="loading" title="正在打开…" layout="inline" />}><AskSettings prefs={prefs} models={models} onSetup={openSetup} onBack={back} /></React.Suspense> : <DianJiAskHistory bookKey={bookKey} currentId={thread.conversationId} onBack={back} />}
				</div>
			) : null}
			{chat}
			{setup ? <React.Suspense fallback={null}><SetupHost request={setup} /></React.Suspense> : null}
			<DianJiCiteCard />
		</div>
	);
}
