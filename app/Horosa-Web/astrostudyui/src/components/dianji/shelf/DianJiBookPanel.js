import React from 'react';
import { message } from 'antd';
import DataText, { EditionText } from '../DataText';
import { XQButton, XQState } from '../../xq-ui';
import { fetchDianjiBook, dianjiErrorText } from '../../../services/dianji';
import { readableUrl, charCountText, bookSizeText, dianjiReadingStatusText } from '../../../utils/dianjiText';
import { openExternalUrl } from '../../../utils/aiAnalysisDesktop';
import { copyTextSmart } from '../../../utils/clipboardText';
import { useEscapeClose } from '../../../utils/useEscapeClose';
import DianJiFigurePack from '../DianJiFigurePack';
import BookByline from '../BookByline';
import Ic from './icons';
import { CoverFace, CompState, TitleText } from './DianJiShelf';
import { completenessTone, coverTitle, readingShort, urlSegments } from './shelfModel';

// 一本书的详情,与书架并排的右栏(怎么并排、几时改成盖住整块见 bookDock):书封与书名、开始读、来历(完整程度 / 数字文本 / 底本 / 句读 / 注意 / 来源地址)、卷目。
// 点别的书当场换成那一本,栏不关;Esc、× 或再点同一本收起。

// 来历每行行首的记号:好 = 圈中打勾、要留意 = 实底「!」、说明 = 圈中「i」;要留意的另给读屏一句
function Mark({ tone }){
	if(tone === 'good'){ return <span className="dianji-mk is-good" aria-hidden="true"><Ic n="tick" size={11} /></span>; }
	if(tone === 'warn'){ return <React.Fragment><span className="dianji-mk is-warn" aria-hidden="true">!</span><span className="dianji-sr-only">需留意：</span></React.Fragment>; }
	if(tone === 'info'){ return <span className="dianji-mk is-info" aria-hidden="true">i</span>; }
	return null;
}
function Url({ url }){
	return urlSegments(readableUrl(url)).map((s, i)=>(
		<React.Fragment key={i}>{s.keep ? <span className="dianji-url-seg">{s.text}</span> : s.text}<wbr /></React.Fragment>
	));
}

// 取这本书的详情:连点几本只认最后点的那本的回包
function useBookDetail(id){
	const [st, setSt] = React.useState({ detail: null, error: '', loading: false });
	const seq = React.useRef(0);
	const load = React.useCallback(()=>{
		const mySeq = (seq.current += 1);
		const stale = ()=>mySeq !== seq.current;
		setSt({ detail: null, error: '', loading: true });
		fetchDianjiBook(id).then((d)=>{ if(!stale()){ setSt({ detail: d, error: '', loading: false }); } })
			.catch((e)=>{ if(!stale()){ setSt({ detail: null, error: dianjiErrorText(e), loading: false }); } });
	}, [id]);
	React.useEffect(()=>{ load(); return ()=>{ seq.current += 1; }; }, [load]);
	return { ...st, load };
}

function Origin({ detail, book }){
	const reading = readingShort(detail.readingStatus);
	const rows = [
		['完整程度', completenessTone(detail.completeness || book.completeness), `${detail.completenessLabel || book.completenessLabel}${detail.missingFigureCount ? `；原书有 ${detail.missingFigureCount} 处图在来源里就缺` : ''}${detail.figureCount ? `；原书图 ${detail.figureCount} 幅（图版是可选数据，见下）` : ''}`],
		['数字文本', '', <React.Fragment><DataText text={detail.source.name} /> <span className="dianji-nowrap">· {detail.source.license}</span></React.Fragment>],
		['取得日期', '', detail.source.retrieved || '未登记'],
		detail.edition ? ['底本', '', <EditionText text={detail.edition} />] : null,
		['句读', reading.tone, <React.Fragment><b className={`dianji-rel-k is-${reading.tone}`}>{reading.label}</b><DataText text={dianjiReadingStatusText(detail.readingStatus).replace(/^[^:：]*[:：]/, '').replace(/。$/, '')} /></React.Fragment>],
	].filter(Boolean);
	const copyUrl = ()=>{ copyTextSmart(detail.source.url).then((ok)=>{ if(ok){ message.success('来源地址已复制'); }else{ message.error('没能复制：本机剪贴板不让写，请在地址上选中后手动复制'); } }); };
	const openOk = /^https?:\/\//i.test(`${detail.source.url || ''}`);
	return (
		<section className="dianji-panel-sec" aria-label="来历">
			<h3>来历</h3>
			<table className="dianji-rel"><tbody>
				{rows.map(([k, tone, v])=>(<tr key={k}><th scope="row">{k}</th><td><span className="dianji-rel-v">{v}</span>{tone ? <Mark tone={tone} /> : null}</td></tr>))}
			</tbody></table>
			{detail.editionNote ? <div className="dianji-book-blk"><h4>版本说明</h4><p><DataText text={detail.editionNote} /></p></div> : null}
			{(detail.caveats || []).length ? <div className="dianji-book-blk"><h4>注意</h4>{detail.caveats.length === 1 ? <p><DataText text={detail.caveats[0]} /></p> : <ol className="dianji-caveats">{detail.caveats.map((c, i)=><li key={i}><DataText text={c} /></li>)}</ol>}</div> : null}
			<div className="dianji-book-blk dianji-book-src">
				<div className="dianji-book-srch"><h4>来源地址</h4>
					<span>
						<button type="button" className="dianji-quiet" onClick={copyUrl}><Ic n="copy" size={13} />复制</button>
						{openOk ? <button type="button" className="dianji-quiet" onClick={()=>openExternalUrl(detail.source.url)} aria-label="在浏览器打开来源地址">在浏览器打开<Ic n="ext" size={13} /></button> : null}
					</span>
				</div>
				<code><Url url={detail.source.url} /></code>
			</div>
		</section>
	);
}

// 卷目:每卷一行,字数右对齐,底下一条极细的线按本书最长那卷定长 —— 哪卷厚哪卷薄一眼看出
function Volumes({ detail, book, unit, onRead }){
	const scan = book.layout === 'scan';
	const chapters = detail.chapters || [];
	const vals = chapters.map((c)=>(scan ? (((detail.scans || [])[c.idx] || {}).pages || 0) : (c.charCount || 0)));
	const max = Math.max(1, ...vals);
	return (
		<section className="dianji-panel-sec" aria-label="卷目">
			<h3>卷目 <i>{chapters.length} {unit}</i></h3>
			<ol className="dianji-toc dianji-book-toc">
				{chapters.map((c, i)=>(
					<li key={c.idx}><button type="button" onClick={()=>onRead(book.id, c.idx)}>
						<span className="dianji-toc-title horosa-script-keep">{c.title}</span>
						<span className="dianji-toc-n">{scan ? `${vals[i]} 页` : charCountText(c.charCount)}</span>
						{chapters.length > 1 ? <span className="dianji-book-bar" aria-hidden="true"><i style={{ width: `${Math.max(2, Math.round(vals[i] / max * 100))}%` }} /></span> : null}
					</button></li>
				))}
			</ol>
		</section>
	);
}

// 右栏的外壳:顶上一行收起(盖着整块时另有「返回」),换书时滚回顶上。自己加的书也用它(DianJiMinePanel)
export function BookSide({ id, label, armed = true, over, backLabel, onClose, children }){
	const ref = React.useRef(null);
	useEscapeClose(onClose, true, ref);
	React.useEffect(()=>{ if(ref.current){ ref.current.scrollTop = 0; } }, [id]);
	// 盖着整块时底下那一页看不见也走不到:焦点交给「返回」
	React.useEffect(()=>{ const b = over && ref.current ? ref.current.querySelector('.dianji-book-back') : null; if(b){ b.focus({ preventScroll: true }); } }, [over]);
	return (
		<aside className={`dianji-panel dianji-book${over ? ' is-cover' : ''}${armed ? '' : ' is-arriving'}`} ref={ref} aria-label={label}>
			<div className="dianji-book-close">
				{over ? <button type="button" className="dianji-book-back" onClick={onClose}><Ic n="back" size={15} />{backLabel}</button> : null}
				<button type="button" className="dianji-panel-close" onClick={onClose} aria-label="收起详情" title="收起（Esc）"><Ic n="close" size={15} /></button>
			</div>
			<div className="dianji-book-in">{children}</div>
		</aside>
	);
}

export default function DianJiBookPanel({ book, recent, armed, over, backLabel, onRead, onClose }){
	const { detail, error, loading, load } = useBookDetail(book.id);
	const got = detail && detail.id === book.id ? detail : null;
	const continued = recent.find((r)=>!r.mine && r.book === book.id);
	const unit = book.layout === 'scan' ? '册' : '卷';
	const first = got && got.chapters && got.chapters[0] ? got.chapters[0].title : '';
	const t = coverTitle(book.title);
	return (
		<BookSide id={book.id} label={`《${book.title}》详情`} armed={armed} over={over} backLabel={backLabel} onClose={onClose}>
			<div className="dianji-book-top">
				<CoverFace title={book.title} author={book.author} category={book.category} completeness={book.completeness} size="p" decor stack={book.chapterCount > 1} />
				<div className="dianji-book-id">
					<h2 className="dianji-panel-title horosa-script-keep" aria-label={book.title}><TitleText text={t.main} />{t.note ? <small>{t.note}</small> : null}</h2>
					<div className="dianji-panel-by"><BookByline book={book} /></div>
					<div className="dianji-book-meta"><span>{book.category}</span><span>{bookSizeText(book)}</span>{book.layout === 'scan' ? null : <CompState book={book} />}</div>
				</div>
			</div>
			<div className="dianji-panel-actions">
				<XQButton type="primary" className="dianji-book-read" onClick={()=>onRead(book.id, continued ? continued.chapter : 0)}>{continued ? '接着读' : '开始阅读'}</XQButton>
				{continued ? <button type="button" className="dianji-quiet" onClick={()=>onRead(book.id, 0)}>从头读</button> : null}
			</div>
			{continued ? <p className="dianji-book-hint">上次读到：<span className={continued.chapterTitle ? 'horosa-script-keep' : undefined}>{continued.chapterTitle || `第 ${continued.chapter + 1} ${unit}`}</span></p>
				: first ? <p className="dianji-book-hint">开卷：<span className="horosa-script-keep">{first}</span></p> : null}
			{loading ? <XQState status="loading" title="正在取这本书的资料…" layout="inline" /> : null}
			{error ? <XQState status="error" title="这本书的资料没取到" error={error} onRetry={load} layout="inline" /> : null}
			{got ? (
				<React.Fragment>
					<Origin detail={got} book={book} />
					{got.figureCount ? <DianJiFigurePack figureCount={got.figureCount} /> : null}
					<Volumes detail={got} book={book} unit={unit} onRead={onRead} />
				</React.Fragment>
			) : null}
		</BookSide>
	);
}
