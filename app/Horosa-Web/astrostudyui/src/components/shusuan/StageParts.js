// 数算九门共用的中栏骨架:题头、一张一张的「表」(格与格只隔一道细线)、分段、名目与数值。每门的内容一页铺完,不收进页签。
import React from 'react';
import XQIcon from '../xq-icons';
import { elementOf } from '../commtools/calc/pillars';
import { WUXING_COLOR_EN } from '../../constants/wuxingColors';
import DateTime from '../comp/DateTime';
import useBoxWidth from '../../utils/useBoxWidth';
import { baziFlowYearOfDate } from '../../utils/baziLunarLocal';
import { EN_KEEP_CLASS, SCRIPT_KEEP_CLASS } from '../../utils/scriptMode';
import { useUiScriptMode } from '../../utils/uiEnglish';
import { hansShown } from '../../utils/hansDisplay';
import HansText from '../common/HansText';
import { XQTextAction } from '../xq-ui/XQRowAction';
import { loadSource, indexByNo, sourceOf } from './verseLibrary';
import { verseLines, verseWeight } from './verseText';

// 宿主给的东西:命主那一行、从条文库点来的一条、收进笔记 / 复制 / 到条文库里看(没有宿主时一律不出按钮)
export const ShuSuanActs = React.createContext(null);

const cx = (...a)=>a.filter(Boolean).join(' ');
export const has = (v)=>v !== undefined && v !== null && `${v}` !== '' && v !== '—';
// 底本与引擎给的繁体字:简体界面折成简体再画,其余界面照原字。只管页面上看到的;复制、收进笔记、存下来的与给 AI 的都拿原文
const shown = (v)=>(typeof v === 'string' ? hansShown(v) : v);

function ViewTabs({ views, view, onView }){
	const move = (e)=>{
		const dir = e.key === 'ArrowRight' ? 1 : (e.key === 'ArrowLeft' ? -1 : 0);
		if(!dir){ return; }
		e.preventDefault();
		const i = views.findIndex((v)=>v.key === view);
		const next = views[(i + dir + views.length) % views.length];
		onView(next.key);
		const el = e.currentTarget.querySelector(`[data-view="${next.key}"]`);
		if(el){ el.focus(); }
	};
	return (
		<div className="shus-views" role="tablist" aria-label="这一门的几页" onKeyDown={move}>
			{views.map((v)=>(
				<button type="button" role="tab" key={v.key} data-view={v.key} aria-selected={v.key === view} tabIndex={v.key === view ? 0 : -1}
					className={cx('shus-view', v.key === view && 'is-active')} onClick={()=>onView(v.key)}>{v.label}</button>
			))}
		</div>
	);
}

export function Stage({ title, sub, views, view, onView, className, children }){
	const [ref, w] = useBoxWidth();
	const scroll = React.useRef(null);
	const acts = React.useContext(ShuSuanActs);
	const picked = acts && acts.picked;
	const pickedId = picked ? picked.id : '';
	React.useEffect(()=>{ if(scroll.current){ scroll.current.scrollTop = 0; } }, [title, sub, view, pickedId]);
	const size = w ? ((w < 640 && 'is-narrow') || (w < 780 && 'is-mid') || (w >= 980 && 'is-wide') || (w >= 880 && 'is-roomy')) : '';
	return (
		<div ref={ref} className={cx('shus-stage', size, className)}>
			<header className="shus-head">
				<div className="shus-head-text">
					<h2>{title}{sub ? <small>{sub}</small> : null}</h2>
					{acts && acts.who ? <div className="shus-who">{acts.who}</div> : null}
				</div>
				{views && views.length > 1 ? <ViewTabs views={views} view={view} onView={onView} /> : null}
			</header>
			<div className="shus-scroll" ref={scroll}>
				<div className="shus-body">{picked ? <PickedVerse entry={picked} acts={acts} /> : children}</div>
			</div>
		</div>
	);
}

// 条文原文:繁体底本在简体界面折成简体,别的界面照原字;底本本身是简体的只在英文档保持原文
export function Verse({ text, orig = true, className }){
	useUiScriptMode();
	return (
		<span className={cx(orig ? SCRIPT_KEEP_CLASS : EN_KEEP_CLASS, className)}>
			{verseLines(shown(text)).map((l, i)=>{
				const m = /[，。；！？]+$/.exec(l);   // 句末的标点单独一格:大字居中时悬在行外,不把整行挤偏
				return <span className={cx('shus-clause', !m && 'is-bare')} key={i}>{m ? l.slice(0, m.index) : l}{m ? <span className="shus-punct">{m[0]}</span> : null}</span>;
			})}
		</span>
	);
}

export function VerseActs({ item }){
	const acts = React.useContext(ShuSuanActs);
	if(!acts || !item || !has(item.text)){ return null; }
	return (
		<div className="shus-acts">
			<XQTextAction onClick={()=>acts.onNote(item)}>收进笔记</XQTextAction>
			<XQTextAction onClick={()=>acts.onCopy(item)}>复制</XQTextAction>
			{item.source ? <XQTextAction onClick={()=>acts.onLocate(item.source, item.no, item.lid)}>在条文库里看</XQTextAction> : null}
		</div>
	);
}

// 大字条文。item:{ label, no, tags:[…], text, orig, note, source, missing, plain };plain = 上面已经写明是哪一条,不再重复号码
export function Hero({ item, before, after, children }){
	const text = item && has(item.text) ? item.text : '';
	const lines = verseLines(text);
	const size = verseWeight(text) <= 16 ? 'is-short' : (lines.length > 4 ? 'is-long' : '');
	const kicker = item && !item.plain ? [has(item.no) ? <b key="no" className="shus-no"><HansText>{item.no}</HansText></b> : null, ...(item.tags || []).filter(has).map((t, i)=><span key={i}>{t}</span>)].filter(Boolean) : [];
	return (
		<section className="shus-hero">
			{before}
			{kicker.length ? <div className="shus-kicker">{kicker}</div> : null}
			{text ? <p className={cx('shus-verse', size)}><Verse text={text} orig={item.orig !== false} /></p>
				: <p className="shus-verse is-missing">{(item && item.missing) || '这个号没有条文。'}</p>}
			{item && has(item.note) ? <p className="shus-verse-note"><span className={item.noteOrig ? SCRIPT_KEEP_CLASS : undefined}><HansText>{item.note}</HansText></span></p> : null}
			{after}
			<VerseActs item={item} />
			{children}
		</section>
	);
}

// ── 表:外圈一道细边,里面的格只隔一道细线。cols = 宽处几列(窄处自动减) ──
export function Grid({ cols = 3, label, children }){
	return <div className={cx('shus-grid', `is-c${cols}`)} role={label ? 'group' : undefined} aria-label={label}>{children}</div>;
}
export function Cell({ label, className, children }){
	return <div className={cx('shus-cell', className)}>{label ? <span className="shus-cell-label">{label}</span> : null}{children}</div>;
}
// 名目在上、值在下。items:[[名, 值]];空值写横线
export function Strip({ items, cols }){
	return (
		<Grid cols={cols}>
			{items.filter(Boolean).map((x)=><Cell key={x[0]} label={x[0]}><strong className="shus-cell-value">{has(x[1]) ? <HansText>{x[1]}</HansText> : '—'}</strong></Cell>)}
		</Grid>
	);
}
// 干支一字一色,照五行;「初一刻」这类不是干支,整个词一起出(逐字拆开就译不了)
function PillarWord({ word }){
	const chars = `${word}`.split('');
	if(!chars.some((c)=>elementOf(c))){ return word; }
	return chars.map((c, i)=>{ const el = elementOf(c); return <i key={i} data-hant-word={word} data-hant-idx={i} style={el ? { color: WUXING_COLOR_EN[el] } : undefined}>{c}</i>; });
}
// 四柱(或单个的干、支、刻)。list:[{ label, ganzhi, note }]
export function PillarGrid({ list }){
	return (
		<Grid cols={4} label="四柱">
			{(list || []).map((p)=>(
				<Cell key={p.label} label={p.label} className="is-pillar">
					<strong>{has(p.ganzhi) ? <PillarWord word={p.ganzhi} /> : '—'}</strong>
					{has(p.note) ? <em><HansText>{p.note}</HansText></em> : null}
				</Cell>
			))}
		</Grid>
	);
}
export const fourPillars = (list)=>['年柱', '月柱', '日柱', '时柱'].map((label, i)=>({ label, ganzhi: (list || [])[i] }));
// 一条条文一格。item:{ id, head, headOrig, sub, no, text, orig, note, noteOrig, missing, acts };acts = 带上「收进笔记 / 复制 / 在条文库里看」
export function VerseCell({ item, big }){
	return (
		<Cell className={cx('is-verse', big && 'is-big')}>
			<span className="shus-cell-head">
				{has(item.head) ? <b className={item.headOrig ? SCRIPT_KEEP_CLASS : undefined}><HansText>{item.head}</HansText></b> : null}
				{has(item.sub) ? <span><HansText>{item.sub}</HansText></span> : null}
				{has(item.no) ? <i><HansText>{item.no}</HansText></i> : null}
			</span>
			{has(item.text) ? <p><Verse text={item.text} orig={item.orig !== false} /></p> : <p className="shus-quiet">{item.missing || '这个号没有条文。'}</p>}
			{has(item.note) ? <em className={item.noteOrig ? SCRIPT_KEEP_CLASS : undefined}><HansText>{item.note}</HansText></em> : null}
			{item.acts ? <VerseActs item={item} /> : null}
		</Cell>
	);
}
export const VerseGrid = ({ items, cols })=><Grid cols={cols}>{items.map((x)=><VerseCell key={x.id} item={x} />)}</Grid>;

// 名目与数值:一行一项,细线隔开。rows:[[名, 值, { orig }]];orig:true = 照原字(简体界面折成简体,别的语言不换),'verse' = 只在英文档保持原文
export function Facts({ rows, wide }){
	useUiScriptMode();
	const list = (rows || []).filter((r)=>r && has(r[1]));
	if(!list.length){ return null; }
	return (
		<dl className={cx('shus-facts', wide && 'is-wide')}>
			{list.map((r, i)=>(
				<div key={i}>
					<dt>{shown(r[0])}</dt>
					<dd className={r[2] && r[2].orig ? (r[2].orig === 'verse' ? EN_KEEP_CLASS : SCRIPT_KEEP_CLASS) : undefined}>{shown(r[1])}</dd>
				</div>
			))}
		</dl>
	);
}

export function Sec({ title, note, extra, children }){
	return (
		<section className="shus-sec">
			{title ? <div className="shus-sec-head"><h3>{title}</h3>{extra}</div> : null}
			{note ? <p className="shus-sec-note">{note}</p> : null}
			{children}
		</section>
	);
}

// 推算过程:一步一行「第几步 · 做什么 · 输入 → 查哪张表 → 得什么」
export function Steps({ steps }){
	return (
		<ol className="shus-steps">
			{(steps || []).map((s, i)=>(
				<li key={i}>
					<b>{s.label}</b>
					<span>{s.input !== undefined ? s.input : s.detail}</span>
					{has(s.table) ? <em>{s.table}</em> : null}
					<strong>{s.output !== undefined ? s.output : s.value}</strong>
				</li>
			))}
		</ol>
	);
}

// 取库里的原文(后端回来的条文已统一成简体)。ready 前先不画正文,免得字形跳一下;载不到就照后端的字
export function useOriginals(source){
	const [st, setSt] = React.useState({ source: '', ready: !source, map: null });
	React.useEffect(()=>{
		let cancelled = false;
		if(!source){ return undefined; }
		loadSource(source).then((list)=>{ if(!cancelled){ setSt({ source, ready: true, map: indexByNo(list) }); } })
			.catch(()=>{ if(!cancelled){ setSt({ source, ready: true, map: null }); } });
		return ()=>{ cancelled = true; };
	}, [source]);
	const mine = st.source === source || !source;
	return { ready: mine && st.ready, find: (no)=>(mine && st.map ? st.map[no] || null : null) };
}

// 翻到的条文:从条文库点来的,前后翻着看,一步回到自己的条文
function PickedVerse({ entry, acts }){
	const src = sourceOf(entry.source);
	const item = {
		no: entry.no, lid: entry.id, text: entry.text, source: entry.source, orig: true, tags: [src ? src.label : ''],
		note: entry.sub, noteOrig: entry.subOrig,
	};
	return (
		<>
			<div className="shus-back">
				<XQTextAction onClick={acts.onBack}><XQIcon name="back" /><span>回到我的条文</span></XQTextAction>
				<span className="shus-back-step">
					<XQTextAction onClick={()=>acts.onStep(-1)}>前一条</XQTextAction>
					<XQTextAction onClick={()=>acts.onStep(1)}>后一条</XQTextAction>
				</span>
			</div>
			<Hero item={item} />
		</>
	);
}

// 六画卦:从上爻画到初爻。yuan = 元堂所在爻(1–6)
export function GuaLines({ lines, yuan, big }){
	return (
		<div className={cx('shus-gua', big && 'is-big')} aria-hidden="true">
			{[6, 5, 4, 3, 2, 1].map((p)=>(
				<i key={p} className={cx(lines[p - 1] === 1 ? 'is-yang' : 'is-yin', yuan === p && 'is-yuan')}>{lines[p - 1] === 1 ? null : <><b /><b /></>}</i>
			))}
		</div>
	);
}

// 今年(总表里提亮的一行)
// 「今年」按立春换:元旦到立春之间仍是上一年(与四柱、流年同一口径)。立春是同一个瞬间,用哪个时区的钟面算都一样
export const thisYear = ()=>baziFlowYearOfDate(DateTime.wallClockForChart('+08:00'), '+08:00');
