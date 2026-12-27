import React from 'react';
import { XQButton } from '../../xq-ui';
import { userNameClass } from '../../../utils/uiEnglish';
import { SCRIPT_KEEP_CLASS } from '../../../utils/scriptMode';
import BookByline from '../BookByline';
import { CoverFace, TitleText } from './DianJiShelf';
import { coverTitle, daysAgo } from './shelfModel';

// 书架顶上安静的开场:读到一半的书 → 接着读(大);一本都没读过 → 三本「从这里开始」(搜索框在它上面,由书架页摆)。

// 书名怎么写:书库里的书照原书写法;自己加的书是用户起的名字,各语言都不换
const titleClass = (r)=>(r.mine ? userNameClass(r.title) || undefined : SCRIPT_KEEP_CLASS);
function Ago({ ts }){
	const d = daysAgo(ts);
	if(d < 0){ return null; }
	return <span className="dianji-ago">{d === 0 ? '今天读过' : d === 1 ? '昨天读过' : `${d} 天前读过`}</span>;
}
const chapterOf = (r)=>r.chapterTitle || '';

export function StarterCards({ list, onPick }){
	if(!list.length){ return null; }
	return (
		<section className="dianji-starters" aria-label="从这里开始">
			<h2>从这里开始</h2>
			<div className="dianji-starters-l">
				{list.map(({ book })=>(
					<button type="button" key={book.id} className="dianji-starter" onClick={()=>onPick(book.id)}>
						<CoverFace title={book.title} category={book.category} size="s" decor />
						<span className="dianji-starter-t"><b className={SCRIPT_KEEP_CLASS}>{coverTitle(book.title).main}</b><span className="dianji-starter-by"><BookByline book={book} /></span></span>
					</button>
				))}
			</div>
		</section>
	);
}

// 门类页顶上的一本
export function CategoryStarter({ item, onPick }){
	if(!item){ return null; }
	const { book } = item;
	return (
		<section className="dianji-catstart" aria-label="从这里开始">
			<button type="button" className="dianji-starter" onClick={()=>onPick(book.id)}>
				<CoverFace title={book.title} category={book.category} size="s" decor />
				<span className="dianji-starter-t"><span className="dianji-eyebrow">从这里开始</span><b className={SCRIPT_KEEP_CLASS}>{coverTitle(book.title).main}</b><span className="dianji-starter-by"><BookByline book={book} /></span></span>
			</button>
		</section>
	);
}

export function ContinueReading({ recent, books, starters, onRead, onPick }){
	const bookOf = (r)=>(r.mine ? null : books.find((b)=>b.id === r.book) || null);
	const r = recent[0];
	const b = bookOf(r);
	const total = b ? b.chapterCount : 0;
	const at = Math.min(r.chapter + 1, total || r.chapter + 1);
	const more = recent.slice(1, 3);
	const seeds = starters.slice(0, Math.max(0, 3 - more.length));
	return (
		<section className="dianji-continue" aria-label="接着读">
			<div className="dianji-continue-main">
				<button type="button" className="dianji-continue-book" tabIndex={-1} aria-hidden="true" onClick={()=>onRead(r.book, r.chapter, { mine: r.mine })}><CoverFace title={r.title} author={b ? b.author : ''} category={b ? b.category : ''} own={r.mine} completeness={b ? b.completeness : ''} size="l" stack={total > 1} decor /></button>
				<div className="dianji-continue-t">
					<div className="dianji-eyebrow">接着读</div>
					<h2 className={titleClass(r)}><TitleText text={coverTitle(r.title).main} /></h2>
					{chapterOf(r) ? <p className={`dianji-continue-ch ${SCRIPT_KEEP_CLASS}`}>{r.chapterTitle}</p> : null}
					<p className="dianji-continue-at">
						{total > 1 ? <React.Fragment><span className="dianji-continue-bar" aria-hidden="true"><i style={{ width: `${Math.max(2, Math.round(at / total * 100))}%` }} /></span><span>{b.layout === 'scan' ? `第 ${at} 册，共 ${total} 册` : `第 ${at} 卷，共 ${total} 卷`}</span></React.Fragment> : null}
						<Ago ts={r.ts} />
					</p>
					<div className="dianji-continue-act">
						<XQButton type="primary" className="dianji-continue-go" onClick={()=>onRead(r.book, r.chapter, { mine: r.mine })}>接着读</XQButton>
						{r.chapter > 0 ? <button type="button" className="dianji-quiet" onClick={()=>onRead(r.book, 0, { mine: r.mine })}>从头读</button> : null}
						{b ? <button type="button" className="dianji-quiet" onClick={()=>onPick(b.id)}>看来历</button> : null}
					</div>
				</div>
			</div>
			{more.length || seeds.length ? (
				<div className="dianji-continue-side">
					{more.length ? <h3>也在读</h3> : null}
					{more.map((x)=>(
						<button type="button" key={`${x.mine ? 'm' : 'b'}:${x.book}`} className="dianji-continue-item" onClick={()=>onRead(x.book, x.chapter, { mine: x.mine })}>
							<b className={titleClass(x)}>{coverTitle(x.title).main}</b>
							<span>{chapterOf(x) ? <span className={SCRIPT_KEEP_CLASS}>{x.chapterTitle}</span> : null}{chapterOf(x) && x.ts ? ' · ' : null}<Ago ts={x.ts} /></span>
						</button>
					))}
					{seeds.length ? <h3>从这里开始</h3> : null}
					{seeds.map(({ book })=>(
						<button type="button" key={book.id} className="dianji-continue-item" onClick={()=>onPick(book.id)}>
							<b className={SCRIPT_KEEP_CLASS}>{coverTitle(book.title).main}</b>
						</button>
					))}
				</div>
			) : null}
		</section>
	);
}
