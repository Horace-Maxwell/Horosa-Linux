import React from 'react';
import { XQButton } from '../../xq-ui';
import { splitUserBook, charCountText } from '../../../utils/dianjiText';
import { datePartOf } from '../../../utils/dateStrSafe';
import { SCRIPT_KEEP_CLASS } from '../../../utils/scriptMode';
import { CoverFace, TitleText } from './DianJiShelf';
import { BookSide } from './DianJiBookPanel';

// 自己加的书的详情:与书库的书同一条右栏 —— 书封、书名、篇幅与加进来的日子、开始读、卷目。改名与管理的按钮在书下面。
const plainLen = (t)=>`${t || ''}`.replace(/\s+/g, '').length;

export default function DianJiMinePanel({ rec, recent, armed, over, backLabel, onRead, onClose }){
	const name = rec.name || rec.fileName || '未命名';
	const vols = React.useMemo(()=>splitUserBook(rec.extractedText).map((c, idx)=>({ idx, title: c.title, chars: plainLen(c.text) })), [rec]);
	const total = plainLen(rec.extractedText);
	const max = Math.max(1, ...vols.map((v)=>v.chars));
	const continued = recent.find((r)=>r.mine && r.book === rec.id);
	return (
		<BookSide id={rec.id} label={`《${name}》详情`} armed={armed} over={over} backLabel={backLabel} onClose={onClose}>
			<div className="dianji-book-top">
				<CoverFace title={name} own size="p" decor stack={vols.length > 1} />
				<div className="dianji-book-id">
					<h2 className={`dianji-panel-title ${SCRIPT_KEEP_CLASS}`}><TitleText text={name} /></h2>
					<div className="dianji-book-meta">{rec.kind ? <span>{`${rec.kind}`.toUpperCase()}</span> : null}<span>{`${charCountText(total)} · ${vols.length} 卷`}</span>{rec.createdAt ? <span>{datePartOf(rec.createdAt)}</span> : null}</div>
				</div>
			</div>
			<div className="dianji-panel-actions">
				<XQButton type="primary" className="dianji-book-read" onClick={()=>onRead(rec.id, continued ? continued.chapter : 0)}>{continued ? '接着读' : '开始阅读'}</XQButton>
				{continued ? <button type="button" className="dianji-quiet" onClick={()=>onRead(rec.id, 0)}>从头读</button> : null}
			</div>
			{continued ? <p className="dianji-book-hint">上次读到：<span className={continued.chapterTitle ? SCRIPT_KEEP_CLASS : undefined}>{continued.chapterTitle || `第 ${continued.chapter + 1} 卷`}</span></p> : null}
			<section className="dianji-panel-sec" aria-label="卷目">
				<h3>卷目 <i>{vols.length} 卷</i></h3>
				<ol className="dianji-toc dianji-book-toc">
					{vols.map((v)=>(
						<li key={v.idx}><button type="button" onClick={()=>onRead(rec.id, v.idx)}>
							<span className={`dianji-toc-title ${SCRIPT_KEEP_CLASS}`}>{v.title}</span>
							<span className="dianji-toc-n">{charCountText(v.chars)}</span>
							{vols.length > 1 ? <span className="dianji-book-bar" aria-hidden="true"><i style={{ width: `${Math.max(2, Math.round(v.chars / max * 100))}%` }} /></span> : null}
						</button></li>
					))}
				</ol>
			</section>
		</BookSide>
	);
}
