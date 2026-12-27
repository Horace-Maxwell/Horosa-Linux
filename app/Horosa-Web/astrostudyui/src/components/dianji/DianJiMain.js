import React from 'react';
import { message } from 'antd';
import DataText from './DataText';
import { XQButton, XQState } from '../xq-ui';
import { fetchDianjiCatalog, fetchDianjiAbout, dianjiErrorText } from '../../services/dianji';
import { loadDianjiState, saveDianjiState, listDianjiRecent, listDianjiMarks, setDianjiMark } from '../../utils/dianjiState';
import { readableUrl } from '../../utils/dianjiText';
import { ensureNeutralMatcher } from '../../utils/scriptNeutralMatch';
import { createDeferredResizeObserver } from '../../utils/deferredResizeObserver';
import { revealInScroller } from '../../utils/revealInScroller';
import { takePendingDianjiOpen, DIANJI_OPEN_EVENT } from '../../utils/dianjiCiteLinks';
import { listDianjiNotes, subscribeDianjiNotes } from '../../utils/dianjiNotes';
import DianJiNotebook from './DianJiNotebook';
import DianJiReader from './DianJiReader';
import DianJiMine from './DianJiMine';
import DianJiLibrary from './shelf/DianJiLibrary';
import DianJiBookPanel from './shelf/DianJiBookPanel';
import DianJiMinePanel from './shelf/DianJiMinePanel';
import BookDock, { useBookClicks } from './shelf/bookDock';
import DianJiSearchBox from './DianJiSearchBox';
import DianJiSearchView from './search/DianJiSearchView';
import { openExternalUrl } from '../../utils/aiAnalysisDesktop';
import { pushDianjiUndo, undoLastDianji } from '../../utils/dianjiUndo';

// 典籍(玄学古籍书库)主页:左栏只管去哪(全部典籍 / 各门类 / 我的),右边是舞台,搜索框在舞台顶上正中(五页同一处)。
//   书架(封面 / 书目)→ 点一本,右边并排开出它的详情(书架让出宽度)→ 点进阅读器;全文检索、我的藏书、笔记(划线 / 批注 / 整段收藏)、出处与许可各一页。
//   检索结果的书目与我的藏书里点书,也是同一条右栏。
// 样式在 dianjiTheme.less(经 app.less 全局加载,只用全站令牌);古籍文字一律加 horosa-script-keep(界面切繁体时不改原文)。

const NAV = [
	{ key: 'mine', label: '我的藏书' },
	{ key: 'marks', label: '笔记' },
	{ key: 'about', label: '出处与许可' },
];
// 来源 / 许可地址:照写全文(可选中复制),另给「在浏览器打开」(只认 http / https)
function SourceUrl({ label, url }){
	const u = `${url || ''}`;
	const ok = /^https?:\/\//i.test(u);
	return (
		<div className="dianji-source-url">
			<span>{label}{ok ? <button type="button" className="dianji-source-open" onClick={()=>openExternalUrl(u)} aria-label={`在浏览器打开${label}`}>在浏览器打开 ↗</button> : null}</span>
			<code>{readableUrl(u)}</code>
		</div>
	);
}

// 量自身宽度换版式(壳缩放下视口媒体查询量的是物理宽,不准);量不到(隐藏页签)时沿用上一次的值
function useWidth(ref){
	const [w, setW] = React.useState(0);
	React.useEffect(()=>{
		const el = ref.current;
		const ro = el ? createDeferredResizeObserver((entries)=>{ const cw = entries[0] && entries[0].contentRect ? entries[0].contentRect.width : 0; if(cw > 0){ setW(Math.round(cw)); } }) : null;
		if(!ro){ return undefined; }   // 没有观察器的环境:不分窄宽,按常规版式
		ro.observe(el);
		return ()=>ro.disconnect();
	}, [ref]);
	return w;
}

// 右栏开着时检索页少掉的宽(图谱常驻不常驻按剩下的算)
const SIDE_ROOM = 440;

// 题签拆括注的写法在书阁模块里(旧引用照旧可用)
export { coverTitle } from './shelf/shelfModel';

// 全文检索在 search/DianJiSearchView.js(分布即筛选 + 结果 + 关系图谱);出处行的写法从那里转出(旧引用照旧可用)
export { hitCitation } from './search/DianJiSearchView';

function AboutView(){
	const [a, setA] = React.useState(null);
	const [err, setErr] = React.useState('');
	const load = React.useCallback(()=>{ setErr(''); fetchDianjiAbout().then(setA).catch((e)=>setErr(dianjiErrorText(e))); }, []);
	React.useEffect(()=>{ load(); }, [load]);
	return (
		<div className="dianji-main">
			<div className="dianji-scroll dianji-about">
				<div className="dianji-about-wrap">
					<h1 className="dianji-h1">出处与许可</h1>
					{err ? <XQState status="error" title="没取到" error={err} onRetry={load} /> : null}
					{!a && !err ? <XQState status="loading" title="正在取出处说明…" /> : null}
					{a ? (
						<React.Fragment>
							<p className="dianji-about-lead"><DataText text={a.statement} /></p>
							<h2 className="dianji-about-h">数字文本的来源</h2>
							{a.providers.map((p)=>(
								<section className="dianji-about-it" key={p.key} aria-label={p.name}>
									<div className="dianji-about-head"><h3><DataText text={p.name} /></h3><span>{p.books} 种 · {p.license}</span></div>
									<p><DataText text={p.note} /></p>
									<SourceUrl label="地址" url={p.url} />
								</section>
							))}
							<h2 className="dianji-about-h">怎么用这些文本</h2>
							<section className="dianji-about-it">
								<h3>许可：{a.license}（署名—相同方式共享）</h3>
								<p>可以复制、转载、改编这些数字文本，条件是写明来源，并让改编后的文本继续用同样的许可。每本书的来源地址在它的详情里。</p>
								<SourceUrl label="许可全文" url={a.licenseUrl} />
							</section>
							<section className="dianji-about-it">
								<h3>关于阅读层</h3>
								<p><DataText text={a.readingLayerNote} /></p>
							</section>
							<section className="dianji-about-it">
								<h3>你自己加的书</h3>
								<p>只存在这台电脑上，不随软件分发，也不会上传。引用到 AI 分析时，只把你选的段落发给你自己配置的模型。</p>
							</section>
						</React.Fragment>
					) : null}
				</div>
			</div>
		</div>
	);
}

// 阅读页的「返回」:回到打开这本书的那一页(书库 / 检索结果 / 我的藏书 / 笔记);检索词已清空时回书库
export function backView(reading, state){
	const from = reading && reading.from;
	if(from === 'search'){ return state && state.query ? 'search' : 'shelf'; }
	if(from === 'mine' || from === 'marks' || from === 'about'){ return from; }
	if(!from && reading && reading.mine){ return 'mine'; }
	return 'shelf';
}
export function backLabelOf(view, state){
	if(view === 'search'){ const q = `${(state && state.query) || ''}`; return `检索「${q}」`; }
	return ({ mine: '我的藏书', marks: '笔记', about: '出处与许可' })[view] || '书库';
}

export default function DianJiMain(){
	const rootRef = React.useRef(null);
	const width = useWidth(rootRef);
	// 重新打开典籍页时照离开时的样子:停在哪、右边的详情开着没有,都照旧
	const [state, setState] = React.useState(loadDianjiState);
	const [catalog, setCatalog] = React.useState(null);
	const [err, setErr] = React.useState('');
	const [recent, setRecent] = React.useState(listDianjiRecent);
	const [marks, setMarks] = React.useState(listDianjiMarks);
	// 「笔记」旁的数 = 批注 + 整段收藏(与笔记页标题里的两个数同一口径;别处改了跟着变)
	const [noteTotal, setNoteTotal] = React.useState(()=>listDianjiNotes().length);
	React.useEffect(()=>subscribeDianjiNotes(()=>setNoteTotal(listDianjiNotes().length)), []);
	// 搜索框里的字:停在检索页时带回上次检索的词;停在书架上时空着(书架上的字是原地筛书,上回的检索词不该一打开就把书架筛掉)
	const [draft, setDraft] = React.useState(()=>(state.view === 'search' ? state.query : ''));
	const [reading, setReading] = React.useState(null);   // { book, chapter, mine, highlight }
	const keep = React.useRef({ shelfTop: 0, search: null });   // 进阅读页再回来要留住的:书架滚到哪、检索结果与位置
	const patch = React.useCallback((p)=>setState(saveDianjiState(p)), []);
	const railShown = state.view !== 'reader';
	// 左栏书架:下面还有门类没露出来时才给底边淡出(放得下就不淡出,末行不被切掉半行)
	const navRef = React.useRef(null);
	React.useEffect(()=>{
		const el = navRef.current;
		if(!el){ return undefined; }
		const sync = ()=>{ el.classList.toggle('is-more', el.scrollHeight - el.scrollTop - el.clientHeight > 1); };
		sync();
		el.addEventListener('scroll', sync, { passive: true });
		const ro = createDeferredResizeObserver(sync);
		if(ro){ ro.observe(el); }
		return ()=>{ el.removeEventListener('scroll', sync); if(ro){ ro.disconnect(); } };
	}, [catalog, railShown]);
	const load = React.useCallback(()=>{ setErr(''); fetchDianjiCatalog().then(setCatalog).catch((e)=>setErr(dianjiErrorText(e))); }, []);
	React.useEffect(()=>{ load(); ensureNeutralMatcher().catch(()=>{}); }, [load]);
	// Ctrl+Z 撤回最近一件删除 / 移出(不在输入框里时;输入框里的 Ctrl+Z 归输入框自己)
	React.useEffect(()=>{
		const onKey = (e)=>{
			const t = e.target;
			if(!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey || `${e.key}`.toLowerCase() !== 'z'){ return; }
			if(t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)){ return; }
			const root = rootRef.current;
			if(!root || root.offsetParent === null){ return; }   // 本页不在前台
			const r = undoLastDianji();
			if(!r){ return; }
			e.preventDefault();
			if(r.ok){ message.success(`已撤销：${r.label}放回去了`); }else{ message.error(`没能撤销${r.label}：本机存储写不进（多半是磁盘空间不足，腾出空间后再试）`); }
		};
		window.addEventListener('keydown', onKey);
		return ()=>window.removeEventListener('keydown', onKey);
	}, []);
	// 「/」(不在输入框里时)或 Ctrl+F 聚焦搜索框;阅读页没有搜索框,两个键都留给阅读器(Ctrl+F 是本卷查找)
	React.useEffect(()=>{
		const onKey = (e)=>{
			const t = e.target;
			const cmdF = (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && `${e.key}`.toLowerCase() === 'f';
			const slash = e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !(t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable));
			if(!cmdF && !slash){ return; }
			const root = rootRef.current;
			if(!root || root.offsetParent === null){ return; }   // 本页不在前台
			const el = root.querySelector('.dianji-searchbox input');
			if(!el){ return; }   // 阅读页里没有搜索框:「/」与 Ctrl+F 照常给阅读器(不吞掉)
			e.preventDefault();
			el.focus(); el.select();
		};
		window.addEventListener('keydown', onKey);
		return ()=>window.removeEventListener('keydown', onKey);
	}, []);
	// 打开一本书:记下从哪一页来的(返回回到那里,按钮写明去处 —— 不再按残留的检索词猜)
	const viewRef = React.useRef(state.view);
	viewRef.current = state.view;
	const draftRef = React.useRef(draft);
	draftRef.current = draft;
	const panelRef = React.useRef(state.panelOpen);
	panelRef.current = state.panelOpen;
	const openBook = React.useCallback((book, chapter, opts)=>{
		const o = opts || {};
		const cur = viewRef.current;
		// 回来时焦点还给打开它的那个控件(封面 / 书目行 / 检索结果 / 我的藏书里那本):记下它的定位属性;
		// 调用方可以用 opts.back 直接写明回来落到哪(关系图谱的卡 → 那个节点;WebKit 点按钮不给按钮焦点,不能只看当时焦点在哪)
		if(cur !== 'reader' && typeof document !== 'undefined'){
			const a = document.activeElement;
			const hit = o.back || (a && a.getAttribute ? (a.getAttribute('data-dianji-hit') ? `[data-dianji-hit="${a.getAttribute('data-dianji-hit')}"]` : (a.getAttribute('data-dianji-book') ? `[data-dianji-book="${a.getAttribute('data-dianji-book')}"]` : '')) : '');
			keep.current.focusBack = { view: cur, sel: hit || `[data-dianji-book="${book}"]` };
			// 从书架开的书:书架上正生效的书名 / 作者筛选(搜索框里的字)记下,读完回书架时写回(滚动位置是在筛过的书架上量的)
			keep.current.shelfQuery = cur === 'shelf' ? draftRef.current : '';
		}
		setReading((r)=>({ book, chapter: chapter || 0, mine: !!o.mine, highlight: o.highlight || null, from: cur === 'reader' ? ((r && r.from) || 'shelf') : cur }));
		// 书架的右栏开没开,读完回来照旧,重开软件也照旧(o.panel:双击开读的,头一下带出来的右栏不算)
		if(cur === 'shelf'){ keep.current.shelfPanel = o.panel === undefined ? panelRef.current : o.panel; }
		patch({ view: 'reader', ...(cur === 'shelf' ? { panelOpen: keep.current.shelfPanel } : {}), ...(o.mine ? { mineBookId: book } : { bookId: book, chapter: chapter || 0, mineBookId: '' }) });
	}, [patch]);
	const fullTextRef = React.useRef(()=>{});   // 从搜索框点「在典籍全文里找」进来:去全文检索(函数在下面定义)
	// 从 AI 分析的回答里点了引过的书名:落到引的那一段(典籍页第一次打开时取记下的那一处;已打开时收事件)
	React.useEffect(()=>{
		const go = ()=>{ const at = takePendingDianjiOpen(); if(at && at.search){ fullTextRef.current(at.search); }else if(at){ openBook(at.book, at.chapter, { mine: at.mine, highlight: Number.isInteger(at.paragraph) ? { paragraph: at.paragraph, queries: [], ...(at.text ? { text: at.text } : {}) } : null }); } };
		go();
		window.addEventListener(DIANJI_OPEN_EVENT, go);
		return ()=>window.removeEventListener(DIANJI_OPEN_EVENT, go);
	}, [openBook]);
	// 记住上次读到哪:重开页面时回到那本书(自己的藏书按「最近读过」里那一卷;藏书已删时阅读页如实说并可返回)
	React.useEffect(()=>{
		if(state.view !== 'reader' || reading){ return; }
		if(state.mineBookId){ const r = listDianjiRecent().find((x)=>x.mine && x.book === state.mineBookId); setReading({ book: state.mineBookId, chapter: r ? r.chapter : 0, mine: true, highlight: null, from: 'mine' }); }
		else if(state.bookId){ setReading({ book: state.bookId, chapter: state.chapter, mine: false, highlight: null, from: 'shelf' }); }
		else{ patch({ view: 'shelf' }); }
	}, [state.view, reading, state.bookId, state.mineBookId, state.chapter, patch]);
	const refocus = React.useRef(false);   // 从书架回车进检索页(或清空后回书架):搜索框换了地方,焦点跟过去
	const submitSearch = (v)=>{ const q = `${v || ''}`.trim(); setDraft(q); setSide(null); const a = typeof document !== 'undefined' ? document.activeElement : null; refocus.current = !!(a && a.closest && a.closest('.dianji-searchbox')); patch({ query: q, view: q ? 'search' : (state.view === 'search' ? 'shelf' : state.view) }); };
	// 书阁「正文里也有」那一句:去全文检索;点了某一本 = 检索页开出来就只看那一本
	const searchAll = (v, bookId)=>{ const q = `${v || ''}`.trim(); if(!q){ return; } keep.current.search = null; keep.current.searchCarry = bookId ? { q, books: [bookId] } : null; submitSearch(q); };
	fullTextRef.current = (q)=>{ setReading(null); searchAll(q); };
	const narrow = width > 0 && width < 980;
	// 去笔记 / 藏书 / 出处,或从别的页回书架:搜索框清空(留着上次的词会让人以为这一页被它筛过);回到检索页时框里写回那次的词。
	// 书架上换门类时留着:框里的字就是书架上正生效的书名 / 作者筛选(「已筛」条里写着,可去掉)
	// 从阅读页按「返回」回书架:写回开书前书架上的搜索词(从书架开的才有;点左栏门类回书架照旧清空)
	const go = (view, extra)=>{
		setReading(null);
		if(view === 'shelf' && state.view === 'reader' && !extra){ setDraft(keep.current.shelfQuery || ''); }
		else if(view !== 'search' && !(view === 'shelf' && state.view === 'shelf')){ setDraft(''); }
		if(state.view !== 'reader'){ setSide(null); }
		patch({ view, ...(view === 'shelf' && state.view === 'reader' && !extra && keep.current.shelfPanel ? { panelOpen: true } : {}), ...(extra || {}) });
	};
	// 检索结果的书目、我的藏书里点一本:右栏给它的详情,那一页照旧在左边。只在当前这一页有效,换页就收;进书读完回来还在
	const [side, setSide] = React.useState(null);   // { view, id, rec }
	const sideNow = side && side.view === state.view ? side : null;
	const readMine = (id, chapter)=>{ const r = listDianjiRecent().find((x)=>x.mine && x.book === id); openBook(id, Number.isInteger(chapter) ? chapter : (r ? r.chapter : 0), { mine: true }); };
	const { armed: sideArmed, clicked: sideClicked, onDoubleClick: onSideDouble } = useBookClicks((id)=>{ if(state.view === 'mine'){ readMine(id); }else if(state.view === 'search'){ openBook(id, 0); } });
	const pickSide = (view, id, rec, clicks)=>{
		if(clicks > 1){ return; }
		if(clicks){ sideClicked(id, !sideNow); }
		setSide(sideNow && sideNow.id === id ? null : { view, id, rec: rec || null });
	};
	const closeSide = ()=>{
		const id = sideNow ? sideNow.id : '';
		setSide(null);
		setTimeout(()=>{ const root = rootRef.current; const el = root && id ? root.querySelector(`[data-dianji-book="${id}"]`) : null; if(el && el.focus){ el.focus({ preventScroll: true }); } }, 0);
	};
	React.useEffect(()=>{ if(state.view === 'search'){ setDraft(state.query || ''); } }, [state.view, state.query]);
	// 从阅读页回来:焦点落回打开这本书的那个控件(找不到就落到这一页的标题),不掉到页面顶层(WCAG 2.4.3)
	const prevView = React.useRef(state.view);
	React.useEffect(()=>{
		const was = prevView.current;
		prevView.current = state.view;
		if(was !== 'reader' || state.view === 'reader'){ return undefined; }
		const fb = keep.current.focusBack;
		const id = setTimeout(()=>{
			const root = rootRef.current;
			if(!root){ return; }
			const el = (fb && fb.view === state.view && fb.sel && root.querySelector(fb.sel)) || root.querySelector('.dianji-h1');
			if(el && el.focus){
				if(el.classList && el.classList.contains('dianji-h1') && !el.hasAttribute('tabindex')){ el.setAttribute('tabindex', '-1'); }
				el.focus({ preventScroll: true });
				// 滚动位置已按离开时恢复;焦点那一条若不在看得见的地方(列表高度变了、来自图谱卡),再把它滚进来(只动它所在的那一栏)
				revealInScroller(el, root);
			}
		}, 60);
		return ()=>clearTimeout(id);
	}, [state.view]);   // eslint-disable-line react-hooks/exhaustive-deps
	const pickTitle = (id)=>{ setDraft(''); go('shelf', { bookId: id, category: '', panelOpen: true, query: '' }); };
	const onShelf = state.view === 'shelf';
	const searchBox = catalog ? <DianJiSearchBox value={draft} onChange={setDraft} onSubmit={submitSearch} books={catalog.books} onShelf={onShelf} onPickBook={pickTitle} autoFocus={refocus.current} /> : null;
	React.useEffect(()=>{ refocus.current = false; });

	let body = null;
	if(err){ body = <div className="dianji-main"><XQState status="error" title="书库没打开" error={err} onRetry={load} /></div>; }
	else if(!catalog){ body = <div className="dianji-main"><XQState status="loading" title="正在打开书库…" /></div>; }
	else if(state.view === 'reader' && reading){
		body = (
			<DianJiReader key={`${reading.mine ? 'm' : 'b'}:${reading.book}`} bookId={reading.book} mine={reading.mine} chapter={reading.chapter} highlight={reading.highlight} width={width}
				layer={state.layer} typo={state} showParaNo={state.showParaNo} showPages={state.showPages} sideTab={state.sideTab} zhupi={state.zhupi} meipi={state.meipi} citeFormat={state.citeFormat} entities={state.entities} sidePanel={state.sidePanel} sideWidth={state.sideWidth} paraActs={state.paraActs} paraHint={state.paraHint} catalogBook={catalog.books.find((b)=>b.id === reading.book) || null}
				onPrefs={patch} onBack={()=>go(backView(reading, state))} backLabel={backLabelOf(backView(reading, state), state)}
				onChapter={(idx, para, queries, noteId, text)=>{ setReading((r)=>({ ...r, chapter: idx, highlight: Number.isInteger(para) ? { paragraph: para, queries: Array.isArray(queries) ? queries : [], ...(noteId ? { noteId } : {}), ...(text ? { text } : {}) } : null })); if(!reading.mine){ patch({ chapter: idx }); } }}
				onRecent={()=>setRecent(listDianjiRecent())} marks={marks} onMarks={setMarks}
				onSearchAll={(q)=>submitSearch(q)} onOpenBook={(id)=>openBook(id, 0)} />
		);
	}
	else if(state.view === 'search'){ body = <DianJiSearchView key={state.query} catalog={catalog} state={state} keep={keep} narrow={narrow} width={sideNow ? width - SIDE_ROOM : width} sideId={sideNow ? sideNow.id : ''} onSearch={submitSearch} onOpenHit={(book, it, queries, back)=>openBook(book, it.chapter, { highlight: { paragraph: it.paragraph, queries }, back })} onOpenBook={(id, clicks)=>pickSide('search', id, null, clicks)} onReadBook={(id, back)=>openBook(id, 0, { back })} />; }
	else if(state.view === 'mine'){ body = <DianJiMine onOpen={(id)=>readMine(id)} sideId={sideNow ? sideNow.id : ''} onPick={(rec, clicks)=>pickSide('mine', rec.id, rec, clicks)} onSide={(rec)=>setSide((x)=>(x && x.view === 'mine' ? (rec ? { ...x, rec } : null) : x))} onOpenCite={(at)=>openBook(at.book, at.chapter, { mine: at.mine, highlight: Number.isInteger(at.paragraph) ? { paragraph: at.paragraph, queries: [], ...(at.text ? { text: at.text } : {}) } : null })} />; }
	else if(state.view === 'marks'){ body = <DianJiNotebook keep={keep} marks={marks} onOpenNote={(n)=>openBook(n.book, n.chapter, { mine: n.mine, highlight: { paragraph: n.anchor ? n.anchor.para : null, noteId: n.id, queries: [] } })} onOpenMark={(m)=>openBook(m.book, m.chapter, { mine: m.mine, highlight: { paragraph: m.paragraph, queries: [], text: m.text } })} onDropMark={(m)=>{
		const r = setDianjiMark(m, false);
		if(r.ok === false){ message.error('没能移出：本机存储写不进（多半是磁盘空间不足，腾出空间后再试）'); return; }
		setMarks(r.list);
		const undo = pushDianjiUndo({ label: '移出的整段收藏', undo: ()=>{ const u = setDianjiMark(m, true); if(u.ok !== false){ setMarks(u.list); } return u.full ? { ok: false } : u; } });
		const key = `dianji-unmark-${m.book}-${m.chapter}-${m.paragraph}`;
		message.open({ key, type: 'success', duration: 8, content: <span>已移出整段收藏 <XQButton size="small" type="link" onClick={()=>{ undo(); message.destroy(key); }}>撤销（Ctrl+Z）</XQButton></span> });
	}} />; }
	else if(state.view === 'about'){ body = <AboutView />; }
	else{ body = <DianJiLibrary catalog={catalog} state={state} patch={patch} recent={recent} onRead={openBook} keep={keep} query={draft} onClearQuery={()=>setDraft('')} onSearchAll={searchAll} searchBox={searchBox} />; }

	const inReader = state.view === 'reader' && !!reading;
	const sideBook = sideNow && !sideNow.rec && catalog ? catalog.books.find((b)=>b.id === sideNow.id) : null;
	const sidePanel = !sideNow ? null : sideNow.rec
		? (over)=><DianJiMinePanel rec={sideNow.rec} recent={recent} armed={sideArmed} over={over} backLabel="返回我的藏书" onRead={readMine} onClose={closeSide} />
		: sideBook ? (over)=><DianJiBookPanel book={sideBook} recent={recent} armed={sideArmed} over={over} backLabel="返回检索结果" onRead={openBook} onClose={closeSide} /> : null;
	return (
		<div className={`dianji-app${narrow ? ' is-narrow' : ''}${inReader ? ' is-reading' : ''}`} ref={rootRef} style={{ height: '100%', minHeight: 0 }}>
			{inReader ? null : (
				<nav className="dianji-rail" aria-label="典籍">
					{/* 书架(全部 + 各门类)一个滚动区;「我的」钉在栏底始终看得见,两组之间留出间距并隔一道细线(同系统文件管理器 / 邮件侧栏的分组) */}
					<div className="dianji-nav-scroll" ref={navRef}>
						<button type="button" className={`dianji-nav is-all${state.view === 'shelf' && !state.category ? ' is-on' : ''}`} aria-current={state.view === 'shelf' && !state.category ? 'page' : undefined} onClick={()=>go('shelf', { category: '', panelOpen: false })}><span>全部典籍</span><i>{catalog ? catalog.totals.books : ''}</i></button>
						{(catalog ? catalog.categories : []).map((c)=>(
							<button type="button" key={c.name} className={`dianji-nav${state.view === 'shelf' && state.category === c.name ? ' is-on' : ''}`} aria-current={state.view === 'shelf' && state.category === c.name ? 'page' : undefined} onClick={()=>go('shelf', { category: c.name, panelOpen: false })}><span>{c.name}</span><i>{c.count}</i></button>
						))}
					</div>
					<div className="dianji-nav-mine">
						<div className="dianji-nav-group">我的</div>
						{NAV.map((n)=>(
							<button type="button" key={n.key} className={`dianji-nav${state.view === n.key ? ' is-on' : ''}`} aria-current={state.view === n.key ? 'page' : undefined} onClick={()=>go(n.key)}><span>{n.label}</span>{n.key === 'marks' && (marks.length + noteTotal) ? <React.Fragment><i aria-hidden="true">{marks.length + noteTotal}</i><span className="dianji-sr-only">{`（${noteTotal} 条划线与批注、${marks.length} 段整段收藏）`}</span></React.Fragment> : null}</button>
						))}
					</div>
				</nav>
			)}
			<div className="dianji-stage">
				{inReader || onShelf || !catalog ? body : (
					<BookDock keep={keep} onDoubleClick={onSideDouble} panel={sidePanel}>
						<div className="dianji-dock-main"><div className="dianji-topbar">{searchBox}</div>{body}</div>
					</BookDock>
				)}
			</div>
		</div>
	);
}

