// 右栏条文库:按号翻、按字搜、按类看、按刻看。点一条,中栏放大看它。
import React from 'react';
import { XQInput, XQSegmented, XQState, XQSelect } from '../xq-ui';
import { XQTextAction } from '../xq-ui/XQRowAction';
import { ensureScriptConverter, scriptQueryVariants, SCRIPT_KEEP_CLASS } from '../../utils/scriptMode';
import HansText from '../common/HansText';
import { verseInline } from './verseText';
import { librariesFor, sourceOf, loadSource, filterEntries, locateNo } from './verseLibrary';

const PAGE = 40;
const KE_OPTIONS = ['初刻', '一刻', '二刻', '三刻', '四刻', '五刻', '六刻', '七刻'];

function useEntries(key, retry){
	const [st, setSt] = React.useState({ key: '', list: null, error: false });
	React.useEffect(()=>{
		let cancelled = false;
		if(!key){ return undefined; }
		loadSource(key).then((list)=>{ if(!cancelled){ setSt({ key, list, error: false }); } })
			.catch(()=>{ if(!cancelled){ setSt({ key, list: null, error: true }); } });
		return ()=>{ cancelled = true; };
	}, [key, retry]);
	return st.key === key ? st : { key, list: null, error: false };
}

// 查的字换出繁简日各种写法(转换表按需载入,没到之前先按原字查)
function useWords(q){
	const [ready, setReady] = React.useState(false);
	React.useEffect(()=>{
		let cancelled = false;
		Promise.resolve(ensureScriptConverter()).then(()=>{ if(!cancelled){ setReady(true); } }).catch(()=>{ /* 载不到就按原字查 */ });
		return ()=>{ cancelled = true; };
	}, []);
	return React.useMemo(()=>`${q || ''}`.trim().split(/[\s,，、]+/).filter(Boolean)
		.map((w)=>[w, ...(ready ? scriptQueryVariants(w, { anyScript: true }) : [])]), [q, ready]);
}

export default function VerseLibraryPanel({ service, school, picked, onPick, jump }){
	const books = librariesFor(service, school);
	const bookSig = books.join('|');
	const [book, setBook] = React.useState(books[0] || '');
	const [q, setQ] = React.useState('');
	const [cat, setCat] = React.useState('');
	const [ke, setKe] = React.useState(-1);
	const [start, setStart] = React.useState(0);
	const [retry, setRetry] = React.useState(0);
	const listRef = React.useRef(null);
	React.useEffect(()=>{ setBook(books[0] || ''); setQ(''); setCat(''); setKe(-1); setStart(0); }, [bookSig]);   // eslint-disable-line react-hooks/exhaustive-deps
	const src = sourceOf(book);
	const { list, error } = useEntries(src ? book : '', retry);
	// 外面点「在条文库里看」/「更多讲这一刻的条文」:换到那一本、那一条
	const seenJump = React.useRef(0);
	React.useEffect(()=>{
		if(!jump || !jump.at || jump.at === seenJump.current || books.indexOf(jump.source) < 0){ return; }
		if(jump.source !== book){ setBook(jump.source); return; }
		if(!list){ return; }
		seenJump.current = jump.at;
		setCat('');
		if(jump.ke !== undefined && jump.ke >= 0){ setQ(''); setKe(jump.ke); setStart(0); return; }
		setKe(-1); setQ('');
		const i = locateNo(list, `${jump.no}`, jump.id);
		setStart(i > 2 ? i - 2 : 0);
	}, [jump, book, list]);   // eslint-disable-line react-hooks/exhaustive-deps
	const isNo = /^\d{1,6}$/.test(q.trim());
	const words = useWords(isNo ? '' : q);
	const shown = React.useMemo(()=>(list ? filterEntries(list, { words, cat, ke }) : []), [list, words, cat, ke]);
	const reset = (fn)=>(v)=>{ fn(v); setStart(0); };
	const changeQ = (v)=>{
		setQ(v);
		const s = v.trim();
		if(list && /^\d{1,6}$/.test(s)){ const i = locateNo(filterEntries(list, { cat, ke }), s); setStart(i > 0 ? i : 0); return; }
		setStart(0);
	};
	React.useEffect(()=>{ if(listRef.current){ listRef.current.scrollTop = 0; } }, [start, cat, ke, book]);
	if(!src){
		return <div className="shus-lib-empty">这一派只推出号码与结论，原书没有留下条文库。</div>;
	}
	const page = shown.slice(start, start + PAGE);
	const chosen = (c)=>(cat === c ? '' : c);
	return (
		<div className="shus-lib">
			{books.length > 1 ? (
				<XQSegmented value={book} options={books.map((k)=>({ value: k, label: sourceOf(k).label }))} aria-label="翻哪一本" onChange={(e)=>{ setBook(e.target.value); setCat(''); setKe(-1); setQ(''); setStart(0); }} />
			) : null}
			<div className="shus-lib-tools">
				<XQInput allowClear value={q} placeholder="搜条文里的字，或输入号码" aria-label="搜条文" onChange={(e)=>changeQ(e.target.value)} />
				{src.hasKe ? (
					<XQSelect value={ke} dropdownMatchSelectWidth={false} aria-label="按刻看" onChange={reset(setKe)}>
						<XQSelect.Option value={-1}>不分刻</XQSelect.Option>
						{KE_OPTIONS.map((label, i)=><XQSelect.Option key={label} value={i}>{label}</XQSelect.Option>)}
					</XQSelect>
				) : null}
			</div>
			<div className="shus-lib-cats" role="group" aria-label="按类看">
				{src.cats.map((c)=>(
					<button type="button" key={c.key} aria-pressed={cat === c.key} className={cat === c.key ? 'is-active' : ''} onClick={()=>{ setCat(chosen(c.key)); setStart(0); }}>{c.label}</button>
				))}
			</div>
			{error ? <XQState status="error" subject="条文库" error="条文库没有载入。" onRetry={()=>setRetry(retry + 1)} /> : null}
			{!error && !list ? <XQState status="loading" title="条文库载入中" /> : null}
			{list ? (
				<>
					<div className="shus-lib-count" role="status">{`共 ${shown.length} 条`}</div>
					<ul className="shus-lib-list" ref={listRef}>
						{page.map((e)=>(
							<li key={e.id}>
								<button type="button" aria-pressed={!!(picked && picked.id === e.id)} className={picked && picked.id === e.id ? 'is-active' : ''} onClick={()=>onPick(e, book)}>
									<span className={`shus-lib-no ${SCRIPT_KEEP_CLASS}`}><HansText>{e.no}</HansText></span>
									<span className={`shus-lib-text ${SCRIPT_KEEP_CLASS}`}><HansText>{verseInline(e.text)}</HansText></span>
									{e.sub ? <span className={`shus-lib-sub${e.subOrig ? ` ${SCRIPT_KEEP_CLASS}` : ''}`}><HansText>{verseInline(e.sub)}</HansText></span> : null}
								</button>
							</li>
						))}
						{!page.length ? <li className="shus-lib-empty">没有找到</li> : null}
					</ul>
					{shown.length > PAGE ? (
						<div className="shus-lib-pager">
							<XQTextAction disabled={start <= 0} onClick={()=>setStart(Math.max(0, start - PAGE))}>前面的</XQTextAction>
							<span className="shus-num">{`${start + 1}–${Math.min(shown.length, start + PAGE)}`}</span>
							<XQTextAction disabled={start + PAGE >= shown.length} onClick={()=>setStart(start + PAGE)}>后面的</XQTextAction>
						</div>
					) : null}
				</>
			) : null}
		</div>
	);
}
