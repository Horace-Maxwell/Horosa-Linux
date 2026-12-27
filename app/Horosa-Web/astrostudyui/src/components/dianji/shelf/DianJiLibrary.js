import React from 'react';
import { XQSegmented } from '../../xq-ui';
import { searchDianji } from '../../../services/dianji';
import { charCountText, filterBooks } from '../../../utils/dianjiText';
import { createDeferredResizeObserver } from '../../../utils/deferredResizeObserver';
import { useUiLongLabels } from '../../../utils/uiEnglish';
import Ic from './icons';
import { BookShelves, useShelfScroll } from './DianJiShelf';
import DianJiCatalog from './DianJiCatalog';
import DianJiBookPanel from './DianJiBookPanel';
import BookDock, { useBookClicks } from './bookDock';
import DianJiFilter, { FilterTokens, CompletenessChips } from './DianJiFilter';
import { ContinueReading, StarterCards, CategoryStarter } from './DianJiOpening';
import { startersFor } from './starters';
import { matchesTitleQuery, sortShelfBooks } from './shelfModel';

// 典籍页的书架页(左栏之外的整块),从上到下一条滚动区:
//   顶条(吸顶:门类名与种数 · 搜索框 · 筛选 · 封面 / 书目)→ 开场(接着读;门类页是「从这里开始」一本)→ 已筛 → 书架或书目。
//   一本都没读过时:先是居中的大搜索框、三本「从这里开始」,顶条跟在后面;滚下去搜索框与顶条吸成同一行。
// 搜索框里打的字(书名 / 作者)在这里原地筛,繁简都认、命中字标亮;正文里的命中只给一句「正文里也有 N 本 · N 段」和去全文检索的入口。
// 单击一本 = 右边开出详情一栏,书架让出宽度重新排、点的那本留在原来的高度(bookDock / useShelfScroll.hold);再点同一本、× 或 Esc 收起。
// 双击、或开着时再按回车 / Ctrl+↓ / Ctrl+O 开读;方向键在书之间走,右栏跟着换。

// 搜索词在正文里的命中:一句话 + 命中最多的几本(点一本 = 去全文检索并只看那本),不在书架上铺摘录
const FULLTEXT_DELAY_MS = 350;
function FullTextHint({ q, titleHits, category, onSearchAll }){
	const [r, setR] = React.useState(null);
	React.useEffect(()=>{
		let cancelled = false;
		setR(null);
		const t = setTimeout(()=>{
			Promise.resolve(searchDianji({ q, limit: 1, perBook: 1 }))
				.then((res)=>{ if(!cancelled){ const x = res || {}; setR({ paras: x.totalParas || 0, books: x.bookHits || 0, list: ((x.facets && x.facets.book) || []).slice(0, 8) }); } })
				.catch(()=>{ if(!cancelled){ setR({ err: true }); } });
		}, FULLTEXT_DELAY_MS);
		return ()=>{ cancelled = true; clearTimeout(t); };
	}, [q]);
	let line;
	// 找的是哪个词,搜索框与上面的筛选签都写着,这里只说「这个词」
	if(!r){ line = <span>正在数正文里的命中…</span>; }
	else if(r.err){ line = <span>正文里的命中没数出来</span>; }
	else if(!r.paras){ line = <span>{category ? '全部典籍的正文里也没有这个词' : '正文里也没有这个词'}</span>; }
	else{ line = <React.Fragment><span>{titleHits ? (category ? '全部典籍的正文里也有这个词' : '正文里也有这个词') : (category ? '全部典籍的正文里有这个词' : '正文里有这个词')}</span><b>{`${r.books} 本书 · ${r.paras} 段`}</b></React.Fragment>; }
	return (
		<div className="dianji-fulltext" role="status">
			<div className="dianji-fulltext-h">{line}<button type="button" className="dianji-quiet" onClick={()=>onSearchAll(q)}>去全文检索<Ic n="enter" size={14} /></button></div>
			{r && r.list && r.list.length ? (
				<p className="dianji-fulltext-l">{r.list.map((b)=>(
					<button type="button" key={b.id} className="dianji-fulltext-b" onClick={()=>onSearchAll(q, b.id)} aria-label={`去全文检索，只看《${b.title}》里的 ${b.count} 段`}><span className="horosa-script-keep">{b.title}</span><i>{b.count} 段</i></button>
				))}</p>
			) : null}
		</div>
	);
}

// 书架这一栏多宽:量到之前先用上次的(从阅读页回来第一画就是原来的排法,滚回原位才准)。
// sideOpen 变了(右栏开 / 收)当场再量一次:书架与右栏同一画排好,不先画一帧旧排法
function useColumnWidth(ref, keep, sideOpen){
	const [w, setW] = React.useState(()=>keep.current.shelfW || 0);
	React.useLayoutEffect(()=>{
		const el = ref.current;
		if(!el){ return undefined; }
		const put = (v)=>{ if(v > 0){ keep.current.shelfW = Math.floor(v); setW(Math.floor(v)); } };
		put(el.clientWidth);
		const ro = createDeferredResizeObserver((entries)=>{ put(entries[0] && entries[0].contentRect ? entries[0].contentRect.width : 0); });
		if(!ro){ return undefined; }
		ro.observe(el);
		return ()=>ro.disconnect();
	}, [ref, keep, sideOpen]);
	return w;
}

// 书目多窄开始收列(英文 / 日文的门类名、完整程度、字数都比中文长,门槛提前)
const CATALOG_TIGHT_W = 860;
const CATALOG_TIGHTER_W = 580;
const CATALOG_TIGHT_W_LONG = 1060;
const CATALOG_TIGHTER_W_LONG = 700;
// 顶条多窄开始不写种数
const BAR_SLIM_W = 900;
const BAR_SLIM_W_LONG = 1080;
// 再窄,顶条分两行:门类名与按钮一行、搜索框一行
const BAR_TINY_W = 600;
const BAR_TINY_W_LONG = 760;
// 「接着读」右边那一列排不下,挪到下面横着排
const SIDE_LIST_BELOW_W = 1000;

export default function DianJiLibrary({ catalog, state, patch, recent, onRead, keep, query, onClearQuery, onSearchAll, searchBox }){
	const scrollRef = React.useRef(null);
	const colRef = React.useRef(null);
	const longLabels = useUiLongLabels();
	const q = `${query || ''}`.trim();
	const picked = catalog.books.find((b)=>b.id === state.bookId) || null;
	const pickedId = picked ? picked.id : '';
	const panelShown = !!(state.panelOpen && picked);
	const shownId = panelShown ? pickedId : '';
	const width = useColumnWidth(colRef, keep, panelShown);
	const { reveal, hold } = useShelfScroll(scrollRef, keep, [state.category, state.listMode, state.filterCompleteness, state.filterEra, state.filterProvider, state.shelfSort, state.shelfSortDir, q].join('\u0000'), `${width}|${panelShown}`);

	// 先按门类,再按搜索词(书名 / 作者),再按三项筛选;筛选的计数也在「门类 + 搜索词」这一池里数
	const inCategory = React.useMemo(()=>(state.category ? catalog.books.filter((b)=>b.category === state.category) : catalog.books), [catalog, state.category]);
	const pool = React.useMemo(()=>(q ? inCategory.filter((b)=>matchesTitleQuery(b, q)) : inCategory), [inCategory, q]);
	const filt = { completeness: state.filterCompleteness, era: state.filterEra, provider: state.filterProvider };
	const filtering = !!(filt.completeness || filt.era || filt.provider);
	const books = React.useMemo(()=>filterBooks(pool, { completeness: state.filterCompleteness, era: state.filterEra, provider: state.filterProvider }), [pool, state.filterCompleteness, state.filterEra, state.filterProvider]);
	const groups = React.useMemo(()=>(state.category ? [{ name: state.category }] : catalog.categories).map((c)=>({ name: c.name, books: books.filter((b)=>b.category === c.name) })).filter((g)=>g.books.length), [books, catalog, state.category]);
	const sortKey = state.shelfSort || 'cat'; const sortDir = state.shelfSortDir === 'desc' ? 'desc' : 'asc';
	const sorted = React.useMemo(()=>sortShelfBooks(books, sortKey, sortDir), [books, sortKey, sortDir]);
	const grouped = sortKey === 'cat' && !state.category;
	const tableGroups = React.useMemo(()=>(grouped ? (sortDir === 'desc' ? groups.slice().reverse() : groups).map((g)=>({ name: g.name, books: sorted.filter((b)=>b.category === g.name) })) : []), [grouped, sortDir, groups, sorted]);
	const clearFilters = ()=>patch({ filterCompleteness: '', filterEra: '', filterProvider: '' });
	const clearAll = ()=>{ clearFilters(); if(q){ onClearQuery(); } };

	// 从书架开一本书:读过的接着读到的那一卷(读到哪一段由阅读器按记下的位置落回)。
	// 读完回来照离开时的样子:双击开读的,头一下带出来的右栏不算
	const beforeClick = React.useRef(null);
	const openContinue = (id, byDoubleClick)=>{
		const r = recent.find((x)=>!x.mine && x.book === id);
		const was = byDoubleClick ? beforeClick.current : null;
		if(was){ keep.current.shelfTop = was.top; keep.current.shelfW = was.w; }
		onRead(id, r ? r.chapter : 0, was ? { panel: was.panel } : undefined);
	};
	const { armed, clicked, onDoubleClick } = useBookClicks(openContinue);
	const focusBook = (id)=>{ const root = scrollRef.current; const el = root && id ? root.querySelector(`[data-dianji-book="${id}"]`) : null; if(el && el.focus){ el.focus({ preventScroll: true }); } };
	const show = (id)=>{ hold(id); setStopId(id); patch({ bookId: id, panelOpen: true }); };
	// 从顶上的「从这里开始 / 看来历」打开:人还看着顶上这一块,不滚去书架里那一本
	const stay = React.useRef('');
	const showFromTop = (id)=>{ stay.current = id; setStopId(id); patch({ bookId: id, panelOpen: true }); };
	const closePanel = ()=>{ const id = pickedId; hold(id); patch({ panelOpen: false }); setTimeout(()=>focusBook(id), 0); };
	// clicks = 鼠标点的第几下(键盘回车是 0):第二下归双击;键盘在开着的那本上再按回车 = 开读
	const pick = (id, clicks)=>{
		if(clicks > 1){ return; }
		if(!clicks){ if(id === shownId){ openContinue(id); }else{ show(id); } return; }
		beforeClick.current = { top: scrollRef.current ? scrollRef.current.scrollTop : 0, w: width, panel: panelShown };
		clicked(id, !panelShown);
		if(id === shownId){ closePanel(); }else{ show(id); setTimeout(()=>focusBook(id), 0); }
	};
	const live = React.useRef({});
	live.current = { pick, open: openContinue };
	const acts = React.useMemo(()=>({ pick: (id, clicks)=>live.current.pick(id, clicks), open: (id)=>live.current.open(id) }), []);
	// 方向键走到哪一本:焦点跟过去、滚进视野;详情开着就跟着换成那一本
	const [stopId, setStopId] = React.useState('');
	const goTo = (id)=>{ setStopId(id); if(panelShown){ patch({ bookId: id }); } setTimeout(()=>{ focusBook(id); reveal(id); }, 0); };
	// 从搜索框直达一本书、换看法之后:选中的那本若不在看得见的地方,滚进来
	React.useEffect(()=>{
		if(!panelShown || !pickedId || stay.current === pickedId){ stay.current = ''; return undefined; }
		const id = setTimeout(()=>reveal(pickedId), 60);
		return ()=>clearTimeout(id);
	}, [panelShown, pickedId, state.listMode, reveal]);
	// 换一列排:字数 / 卷数先从大到小(想看的多半是大部头),其余从头排;再点同一列换方向
	const onSort = (k)=>{ if(k === sortKey){ patch({ shelfSortDir: sortDir === 'desc' ? 'asc' : 'desc' }); }else{ patch({ shelfSort: k, shelfSortDir: k === 'chars' || k === 'vol' ? 'desc' : 'asc' }); } };

	const readIds = recent.filter((r)=>!r.mine).map((r)=>r.book);
	const plain = !q && !filtering;
	const welcome = !recent.length && !state.category && !filtering;   // 一本都没读过:大搜索框(打字时不换版式)
	const starters = plain ? startersFor(catalog.books, state.category, readIds) : [];
	const scans = books.filter((b)=>b.layout === 'scan').length;
	const tightW = longLabels ? CATALOG_TIGHT_W_LONG : CATALOG_TIGHT_W;
	const tighterW = longLabels ? CATALOG_TIGHTER_W_LONG : CATALOG_TIGHTER_W;

	let list;
	if(!books.length){
		list = (
			<div className="dianji-empty">
				{q && !pool.length ? <p>{state.category ? `「${state.category}」的书名、作者里没有这个词` : '书名、作者里没有这个词'}</p> : <p>{state.category ? `「${state.category}」里没有符合这几项筛选的书` : '书库里没有符合这几项筛选的书'}</p>}
				<ul>
					{filtering ? <li><button type="button" className="dianji-link" onClick={clearFilters}>清空筛选</button></li> : null}
					{q && state.category ? <li><button type="button" className="dianji-link" onClick={()=>patch({ category: '' })}>在全部典籍里找</button></li> : null}
				</ul>
			</div>
		);
	}else if(state.listMode === 'table'){
		list = <DianJiCatalog books={sorted} groups={tableGroups} grouped={grouped} sortKey={sortKey} sortDir={sortDir} pickedId={shownId} stopId={stopId || pickedId} q={q} tight={width && width < tighterW ? 'tighter' : width && width < tightW ? 'tight' : ''} onSort={onSort} acts={acts} goTo={goTo} />;
	}else{
		list = <BookShelves groups={groups} width={width} pickedId={shownId} stopId={stopId || pickedId} q={q} acts={acts} goTo={goTo} bare={!!state.category} />;
	}
	const under = (w)=>!!width && width < w;
	return (
		<BookDock className="dianji-shelf" keep={keep} onDoubleClick={onDoubleClick}
			panel={panelShown ? (over)=><DianJiBookPanel book={picked} recent={recent} armed={armed} over={over} backLabel="返回书架" onRead={onRead} onClose={closePanel} /> : null}>
			<div className="dianji-lib" ref={scrollRef} onScroll={(e)=>{ keep.current.shelfTop = e.currentTarget.scrollTop; }}>
				<div className={`dianji-lib-in${under(longLabels ? BAR_SLIM_W_LONG : BAR_SLIM_W) ? ' is-slim' : ''}${under(longLabels ? BAR_TINY_W_LONG : BAR_TINY_W) ? ' is-tiny' : ''}${under(SIDE_LIST_BELOW_W) ? ' is-below' : ''}`} ref={colRef}>
					{/* 搜索框的 key 不变:换版式时同一个输入框挪位置,不重挂(打着的字与输入法组字不丢) */}
					<div key="desk" className={`dianji-desk${welcome ? ' is-lead' : ''}`}>
						{welcome ? <div key="veil" className="dianji-veil" aria-hidden="true" /> : null}
						<div key="seek" className="dianji-seek">{searchBox}</div>
						{welcome ? <StarterCards key="starters" list={starters} onPick={showFromTop} /> : null}
						<div key="bar" className="dianji-bar">
							<div className="dianji-bar-t">
								<h1 className="dianji-h1">{state.category || '全部典籍'}</h1>
								<div className="dianji-sub" title="单击看来历，双击开读；键盘用方向键走、回车选中、再按回车开读">{`${books.length} 种 · ${charCountText(books.reduce((n, b)=>n + b.charCount, 0))}`}{scans ? ` · 其中影印本 ${scans} 种` : ''}</div>
							</div>
							<div className="dianji-bar-r">
								<DianJiFilter catalog={catalog} pool={pool} filt={filt} patch={patch} />
								<XQSegmented name="dianji-listmode" aria-label="书架显示方式" value={state.listMode} options={[{ value: 'spines', label: '封面' }, { value: 'table', label: '书目' }]} onChange={(e)=>patch({ listMode: e.target.value })} />
							</div>
						</div>
					</div>
					{recent.length && plain && !state.category ? <ContinueReading recent={recent} books={catalog.books} starters={starters} onRead={onRead} onPick={showFromTop} /> : null}
					{state.category && plain ? <CategoryStarter item={starters[0]} onPick={showFromTop} /> : null}
					<CompletenessChips catalog={catalog} pool={pool} filt={filt} patch={patch} />
					<FilterTokens catalog={catalog} filt={filt} q={q} shown={books.length} total={inCategory.length} patch={patch} onClearQuery={onClearQuery} onClear={clearAll} />
					{list}
					{q ? <FullTextHint q={q} titleHits={pool.length > 0} category={state.category} onSearchAll={onSearchAll} /> : null}
				</div>
			</div>
		</BookDock>
	);
}
