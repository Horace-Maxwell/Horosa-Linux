import React from 'react';
import { bookCharText, bookSizeText } from '../../../utils/dianjiText';
import { rareSafeText } from '../../../utils/rareChars';
import { revealInScroller } from '../../../utils/revealInScroller';
import { pointerLocalRatio } from '../../../utils/zoomDomain';
import { toDisplayScript, UI_EN, UI_JA } from '../../../utils/scriptMode';
import { useUiScriptMode } from '../../../utils/uiEnglish';
import { AuthorName } from '../BookByline';
import Ic from './icons';
import { titleChunks } from './titleLines';
import { coverTitle, dynastyShort, splitTitleHit, slipLayout, slipNote, coverAuthor, clothOf, packShelves, moveOnShelf, COMPLETENESS_ICON, completenessTone } from './shelfModel';

// 书架本身:布面精装的书立在一层层架板上。书脊在左,书名横写在题签里、按词义折行,作者印在封面底下;布色按门类归成几组(全由令牌调出,亮暗随主题)。
// 朝代、篇幅与完整程度写在架板下面(作者已印在封面上,只在搜索时再写出来标命中);残本 / 片段 / 影印 / 辑录另有一枚小记号。
// 古籍文字一律加 horosa-script-keep(界面切繁体时不改原文)。样式在 dianjiShelf.less。

// 书名 / 作者里标出检索词命中的那几个字
export function Hl({ text, q }){
	if(!q){ return text; }
	return splitTitleHit(text, q).map((x, i)=>(x.hit ? <mark key={i} className="dianji-hit">{x.text}</mark> : <React.Fragment key={i}>{x.text}</React.Fragment>));
}

// 大字书名:放不下一行时在词与词之间折(样式 word-break: keep-all)
export function TitleText({ text }){
	return titleChunks(text).map((w, i)=><React.Fragment key={i}>{i ? <wbr /> : null}{w}</React.Fragment>);
}

// 完整程度:形 + 字(不只靠颜色)
export function CompState({ book }){
	return <span className={`dianji-state is-${completenessTone(book.completeness)}`} data-horosa-i18n="djcover dianji"><Ic n={COMPLETENESS_ICON[book.completeness] || 'stack'} size={13} />{book.completenessLabel}</span>;
}

// 一本书的封面。size:l 开场大书封 / m 书架 / p 详情 / s 小缩略。decor = 只是配图(旁边已写着书名),读屏跳过
export function CoverFace({ title, author, category, completeness, size = 'm', q, decor, stack, own }){
	const t = coverTitle(title);
	const lay = slipLayout(rareSafeText(t.main), q);
	const note = own ? null : slipNote(t.note);
	const by = own ? '' : coverAuthor(author);
	const mark = completenessTone(completeness) !== 'good' && completeness ? COMPLETENESS_ICON[completeness] || 'stack' : '';
	return (
		<span className={`dianji-bk is-${size} is-cloth-${own ? 'own' : clothOf(category)}${stack ? ' is-stack' : ''}`} aria-hidden={decor ? 'true' : undefined}>
			<span className="dianji-bk-spine" aria-hidden="true" />
			<span className={`dianji-cover-slip horosa-script-keep is-s-${lay.size}`}>
				<b>{lay.rows.map((row, i)=><span key={i} className="dianji-slip-row">{row.map((x, k)=>(x.hit ? <mark key={k} className="dianji-hit">{x.text}</mark> : <React.Fragment key={k}>{x.text}</React.Fragment>))}</span>)}</b>
				{note ? <small>{note.map((x, i)=><span key={i}>{rareSafeText(x)}</span>)}</small> : null}
			</span>
			{by ? <span className="dianji-bk-by horosa-script-keep">{rareSafeText(by)}</span> : null}
			{mark ? <span className="dianji-bk-mark" aria-hidden="true"><Ic n={mark} size={14} /></span> : null}
		</span>
	);
}

// 书架上的一本:按钮(键盘可达)。右栏里正开着的那本有描边与 aria-current;方向键怎么走由书架统一管
// 点一下 = 右边开出详情(再点一下收起),双击开读(由书架统一接,见 bookDock);键盘:回车开详情,开着时再按回车(或 Ctrl+↓ / Ctrl+O)开读
// 悬停与朗读的整句:书名、作者照原文,朝代 / 佚名 / 完整程度 / 字数先各自译好再连(整句里夹着书名,显示层整句对不上、会一个字都不译)
const NO_AUTHOR = '佚名';
function coverLabel(parts, script){
	const say = script === UI_EN || script === UI_JA ? (x)=>toDisplayScript(x, 'dianji') : (x)=>x;
	return parts.filter((x)=>x && x[0]).map(([x, own])=>(own ? x : say(x))).join(' · ');
}
const BookCover = React.memo(function BookCover({ book, active, stop, q, row, col, last, acts, script }){
	const dn = dynastyShort(book.dynasty);
	const who = book.author ? [book.author, true] : [NO_AUTHOR];
	return (
		<button type="button" data-dianji-book={book.id} className={`dianji-cover${active ? ' is-on' : ''}${last ? ' is-last' : ''}`} style={{ gridRow: row, gridColumn: col }} tabIndex={stop ? 0 : -1} aria-current={active ? 'true' : undefined} title={coverLabel([[book.title, true], [book.dynasty], book.author || !book.dynasty ? who : null, [bookCharText(book)]], script)}
			aria-label={coverLabel([[book.title, true], who, [book.completenessLabel], [bookCharText(book)]], script)}
			onClick={(e)=>acts.pick(book.id, e.detail)}>
			<CoverFace title={book.title} author={book.author} category={book.category} completeness={book.completeness} q={q} />
			<span className="dianji-cover-cap">
				{/* 标亮只标作者(原地筛只比书名与作者,朝代里碰巧有同字不标) */}
				{q && book.author ? <span className="dianji-cover-by"><AuthorName name={book.author}><Hl text={book.author} q={q} /></AuthorName></span> : null}
				<span className="dianji-cover-size">{dn ? <span>{dn}</span> : null}<span>{dn ? <i> · </i> : null}{bookSizeText(book)}</span></span>
				{book.layout === 'scan' ? null : <CompState book={book} />}
			</span>
		</button>
	);
});

// 一层放几本:书宽 136、至少隔 28;量不到宽度时按 8 本
export const COVER_W = 136;
export const COVER_GAP = 28;
const COVER_H = 186;
export function shelfCols(width){ return width > 0 ? Math.max(2, Math.floor((width + COVER_GAP) / (COVER_W + COVER_GAP))) : 8; }

// 开读的键:Ctrl+↓ / Ctrl+O(书架与书目同一套);方向键 / Home / End 在书之间走,Tab 只停一本(整架书只占一个 Tab 位)
export function onShelfKeys(e, flat, acts, goTo){
	const el = e.target.closest ? e.target.closest('[data-dianji-book]') : null;
	const id = el ? el.getAttribute('data-dianji-book') : '';
	if(!id){ return; }
	if((e.metaKey || e.ctrlKey) && (e.key === 'ArrowDown' || `${e.key}`.toLowerCase() === 'o')){ e.preventDefault(); acts.open(id); return; }
	if(e.metaKey || e.ctrlKey || e.altKey || e.shiftKey){ return; }
	const next = moveOnShelf(flat, id, e.key);
	if(next){ e.preventDefault(); goTo(next); }
}

// bare = 只有一门(门类名已写在顶条里),不再另写门类名
export function BookShelves({ groups, width, pickedId, stopId, q, acts, goTo, bare }){
	const cols = shelfCols(width);
	const script = useUiScriptMode();
	const packed = React.useMemo(()=>packShelves(groups, cols), [groups, cols]);
	// 列位取整数像素(余下的几像素匀给前几道书缝):书脊的描金线每本一样清楚
	const tracks = React.useMemo(()=>{
		const room = Math.max(COVER_GAP * (cols - 1), (width || 0) - COVER_W * cols);
		const gap = Math.floor(room / (cols - 1)); const extra = Math.floor(room - gap * (cols - 1));
		return Array.from({ length: cols }, (_, i)=>`${COVER_W + (i < cols - 1 ? gap + (i < extra ? 1 : 0) : 0)}px`).join(' ');
	}, [cols, width]);
	// 层高:这一层上有门类名的高一点,没有的收紧
	const rows = React.useMemo(()=>Array.from({ length: packed.lines }, (_, i)=>{
		const named = !bare && packed.groups.some((g)=>g.line === i);
		return `${i ? (named ? 104 : 78) : (named ? 58 : 26)}px ${COVER_H}px`;
	}).join(' '), [packed, bare]);
	const stop = packed.flat.some((c)=>c.id === stopId) ? stopId : (packed.flat[0] || {}).id;
	return (
		<div className="dianji-shelves" style={{ gridTemplateColumns: tracks, gridTemplateRows: rows }} onKeyDown={(e)=>onShelfKeys(e, packed.flat, acts, goTo)}>
			{packed.groups.map((g)=>(
				<section className="dianji-row" key={g.name} aria-label={`${g.name} ${g.books.length} 种`}>
					{bare ? null : <h2 className="dianji-row-title" style={{ gridRow: g.line * 2 + 1, gridColumn: `${g.col + 1} / span ${g.span}` }}><span>{g.name}</span><i>{g.books.length} 种</i></h2>}
					{g.books.map((b, i)=><BookCover key={b.id} book={b} q={q} active={b.id === pickedId} stop={b.id === stop} row={g.cells[i].line * 2 + 2} col={g.cells[i].col + 1} last={g.cells[i].col === cols - 1} acts={acts} script={script} />)}
				</section>
			))}
			{Array.from({ length: packed.lines }, (_, i)=><i key={i} className="dianji-board" style={{ gridRow: i * 2 + 2 }} aria-hidden="true" />)}
		</div>
	);
}

// 书架这一栏的滚动:从阅读页回来滚回原先的位置;之后换门类 / 换看法 / 换排序 / 改筛选与搜索词回到顶端(resetKey 变了)。
// reveal(id):把那一本滚进看得见的地方(顶条吸在上面、作者一行写在书下面,两头各留出来)。
// hold(id):右栏要开 / 要收、书架马上重排之前记下这一本现在在屏上多高;重排后(layoutKey 变了)滚到同一高度 —— 点的那本不跑。
//          那一本不在屏上(收起时已滚去别处)就记眼前的第一本;停在最顶上时什么也不记,顶上那一块照旧在眼前
const CAP_H = 56;
const HOLD_MS = 500;
const barOf = (sc)=>{ const b = sc.querySelector('.dianji-desk:not(.is-lead)') || sc.querySelector('.dianji-bar'); return (b ? b.offsetHeight : 64) + 14; };
export function useShelfScroll(scrollRef, keep, resetKey, layoutKey){
	const firstRun = React.useRef(true);
	const held = React.useRef(null);
	React.useLayoutEffect(()=>{
		const el = scrollRef.current;
		if(!el){ return; }
		if(firstRun.current){ firstRun.current = false; el.scrollTop = keep.current.shelfTop || 0; return; }
		el.scrollTop = 0; keep.current.shelfTop = 0;
	}, [scrollRef, keep, resetKey]);
	React.useLayoutEffect(()=>{
		const sc = scrollRef.current; const h = held.current;
		if(!sc || !h || Date.now() > h.until){ return; }
		const el = sc.querySelector(`[data-dianji-book="${h.id}"]`);
		if(!el){ return; }
		const r = el.getBoundingClientRect(); const s = sc.getBoundingClientRect();
		if(!r.height){ return; }
		const { ky } = pointerLocalRatio(sc, s);
		const top = Math.max(barOf(sc) / ky, Math.min(h.y, s.height - r.height - CAP_H / ky));
		sc.scrollTop += (r.top - s.top - top) * ky;
	}, [scrollRef, layoutKey]);
	const hold = React.useCallback((id)=>{
		const sc = scrollRef.current;
		if(!sc || !sc.getBoundingClientRect){ return; }
		const s = sc.getBoundingClientRect();
		const seen = (el)=>{ const r = el.getBoundingClientRect(); return r.height > 0 && r.bottom > s.top + barOf(sc) && r.top < s.bottom; };
		const own = id ? sc.querySelector(`[data-dianji-book="${id}"]`) : null;
		const el = own && seen(own) ? own : sc.scrollTop < 120 ? null : Array.from(sc.querySelectorAll('[data-dianji-book]')).find(seen);
		held.current = el ? { id: el.getAttribute('data-dianji-book'), y: el.getBoundingClientRect().top - s.top, until: Date.now() + HOLD_MS } : null;
	}, [scrollRef]);
	const reveal = React.useCallback((id)=>{
		const sc = scrollRef.current;
		const el = sc && id ? sc.querySelector(`[data-dianji-book="${id}"]`) : null;
		if(!el || !el.getBoundingClientRect){ return; }
		const r = el.getBoundingClientRect(); const s = sc.getBoundingClientRect();
		const bar = barOf(sc);
		const up = r.top < s.top + bar; const down = r.bottom + CAP_H > s.bottom;
		if(!r.height || (!up && !down)){ return; }
		revealInScroller(el.closest('tr') || el, sc.parentElement);   // stopAt 本身不滚:传书架滚动栏的外层,滚的就是这一栏
		sc.scrollTop += up ? -bar : CAP_H;
	}, [scrollRef]);
	return { reveal, hold };
}
