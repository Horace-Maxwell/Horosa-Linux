// 八卦类象,三栏铺满:左边八卦盘与八种变法(每种旁边是它上下对调的那一卦),中间这一卦的经文与类象,右边上下两卦的类象。搜一样东西找它属哪一卦时,中间与右边换成搜到的。
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { XQSegmented, XQSpin, XQInput as Input } from '../xq-ui';
import XQIcon from '../xq-icons';
import { CopyButton, ToolActions } from '../commtools/parts';
import { swapHalves, triOf, VARIANT_KEYS, variantsOf } from '../commtools/calc/guaXiang';
import { useUiScriptMode } from '../../utils/uiEnglish';
import { buTable, halvesOf, loadAllGua, NAME_OF, readSaved, saveSel, searchGua, symbolGroups } from '../cntradition/guasym/guasymData';
import { isOnScreen, useOwnExport } from '../../utils/pageOwnExport';
import { guaXiangDoc } from '../commtools/sheetExport';
import { GuaSquare, GuaWheel } from '../cntradition/guasym/GuaWheel';
import { GuaHead, Scripture, SearchResult, SymbolTable, TakenImages, VariantGrid } from '../cntradition/guasym/GuaReader';
import '../commtools/commtools.less';
import '../cntradition/guasym/guasym.less';

const VIEWS = [{ value: 'xiantian', label: '先天' }, { value: 'houtian', label: '后天' }, { value: 'square', label: '六十四卦' }];
const TAGS = ['本卦', '互卦', '上卦与上互卦', '上卦与下互卦', '下卦与上互卦', '下卦与下互卦', '旁通卦', '覆卦'];

function guaText(rec, tris){
	const yao = (rec['爻辞'] || []).map((y, i)=>`${y}${rec['爻象'] && rec['爻象'][i] ? `\n　象曰：${rec['爻象'][i]}` : ''}`);
	return [rec.desc, rec['卦辞'], rec['彖'] ? `彖曰：${rec['彖']}` : '', rec['象'] ? `象曰：${rec['象']}` : '', ...yao, rec['文言'] ? `文言曰：${rec['文言']}` : '', ...tris].filter(Boolean).join('\n');
}

export default function GuaSymDesc(){
	const [sel, setSel] = useState(readSaved);
	const [view, setView] = useState('xiantian');
	const [swapped, setSwapped] = useState(false);
	const [q, setQ] = useState('');
	const [all, setAll] = useState(null);
	const [mei, setMei] = useState(null);
	const [failed, setFailed] = useState(false);
	const [again, setAgain] = useState(0);
	const read = useRef(null);
	const root = useRef(null);
	useEffect(()=>{
		let cancelled = false;
		loadAllGua().catch(()=>null).then((x)=>{ if(!cancelled){ setAll(x); setFailed(!x); } });
		import('./meihua/data/leixiang').then((m)=>{ if(!cancelled){ setMei(m); } }, ()=>{});
		return ()=>{ cancelled = true; };
	}, [again]);
	useEffect(()=>{ if(all){ saveSel(sel, all); } }, [all, sel]);

	const codes = useMemo(()=>variantsOf(triOf(sel.up).code, triOf(sel.down).code), [sel.up, sel.down]);
	const base = codes.gua64;
	const picked = codes[VARIANT_KEYS[sel.type]];
	const code = swapped ? swapHalves(picked) : picked;
	useEffect(()=>{ if(read.current){ read.current.scrollTop = 0; } }, [code, q]);
	const query = q.trim();
	const mode = useUiScriptMode();
	const asIs = mode === 'en' || mode === 'ja';
	const found = useMemo(()=>(query ? searchGua(query, all, mei, asIs) : null), [query, all, mei, asIs]);
	const triHits = found ? found.tris.map((x)=>x.tri.name) : null;
	const guaHits = found ? found.guas.map((g)=>g.code) : null;

	const put = (next)=>{ setSwapped(false); setSel((s)=>({ ...s, type: 0, ...next })); };
	const putCode = (c)=>{ const h = halvesOf(c); put({ up: h.up.name, down: h.down.name }); };
	const rec = all ? all.desc[code] : null;
	const { up, down } = halvesOf(code);
	const tag = `${TAGS[sel.type]}${swapped ? '，上下对调' : ''}`;
	useOwnExport('cntradition', (c)=>{
		if(!rec || !isOnScreen(root.current)){ return null; }
		const cols = up.name === down.name ? [up] : [up, down];
		const groups = cols.map((t)=>symbolGroups(t, all.meiyi[t.code], asIs));
		const bu = buTable();
		return guaXiangDoc(c, {
			rec, code, tag, name: NAME_OF[code], cols, wheel: root.current.querySelector('.gsx-wheel'),
			variants: VARIANT_KEYS.map((k, i)=>({ label: TAGS[i], name: NAME_OF[codes[k]], other: NAME_OF[swapHalves(codes[k])] })),
			modern: [{ kind: '卦德', cells: cols.map((t)=>[all.meiyi[t.code].desc].filter(Boolean)) }].concat(groups[0].map((g)=>({ kind: g.kind, cells: groups.map((l)=>(l.find((x)=>x.kind === g.kind) || {}).list || []) }))),
			taken: cols.map((t)=>({ name: t.name, list: all.meiyi[t.code].symbolize || [] })),
			mei: mei ? mei.LEIXIANG_ORDER.map((k)=>({ kind: k, cells: cols.map((t)=>mei.LEIXIANG[t.name][k]) })) : [],
			books: bu ? bu.BU_ORDER.map((k)=>({ kind: k, cells: cols.map((t)=>bu.BU_BOOKS.filter((b)=>(bu.BU[b.key][t.name] || {})[k]).map((b)=>({ book: `〔${b.short}〕`, text: bu.BU[b.key][t.name][k] }))) })) : [],
		});
	});
	const text = ()=>guaText(rec, [up, down].map((t)=>`${t.name}：${(all.meiyi[t.code].symbolize || []).join('；')}`));

	const pickVariant = (type, sw)=>{ setSwapped(sw); setSel((s)=>({ ...s, type })); };

	return (
		<div className="gsx" ref={root} data-horosa-i18n="guasym cntradition commtools">
			<div className="gsx-bar">
				<XQSegmented className="gsx-views" value={view} options={VIEWS} aria-label="八卦怎么排" onChange={(e)=>setView(e.target.value)} />
				<Input className="gsx-search" value={q} allowClear prefix={<XQIcon name="search" />} aria-label="搜类象或卦名" placeholder="马、南方、眼睛属哪一卦" onChange={(e)=>setQ(e.target.value)} />
				<ToolActions><CopyButton text={text} disabled={!rec || !!found} label="复制这一卦" /></ToolActions>
			</div>
			<div className="gsx-stage">
				{view === 'square'
					? <GuaSquare code={base} hits={guaHits} onPick={(u, d)=>{ setQ(''); put({ up: u, down: d }); }} />
					: <GuaWheel ring={view} up={sel.up} down={sel.down} code={base} hits={triHits} onUp={(name)=>put({ up: name })} onDown={(name)=>put({ down: name })} />}
				<VariantGrid codes={codes} type={sel.type} swapped={swapped} up={sel.up} down={sel.down} onPick={pickVariant} />
			</div>
			{!all ? (
				<div className="gsx-read is-wide">
					{failed
						? <p className="gsx-empty">没取到卦辞。<button type="button" className="xq-text-action" onClick={()=>{ setFailed(false); setAgain((n)=>n + 1); }}>再试一次</button></p>
						: <div className="gsx-busy"><XQSpin size="small" /></div>}
				</div>
			) : null}
			{all && found ? <div className="gsx-read is-wide" ref={read} aria-live="polite"><SearchResult found={found} onTri={(side, name)=>{ setQ(''); put({ [side]: name }); }} onGua={(c)=>{ setQ(''); putCode(c); }} /></div> : null}
			{all && !found ? (
				<>
					<div className="gsx-read" ref={read} aria-live="polite">
						<GuaHead rec={rec} code={code} tag={tag} onSettle={code === base ? null : ()=>putCode(code)} />
						<Scripture rec={rec} key={code} />
						{rec.symbolize && rec.symbolize.length ? <TakenImages label="这一卦的类象" list={rec.symbolize} /> : null}
					</div>
					<div className="gsx-read">
						<SymbolTable up={up} down={down} all={all} mei={mei} asIs={asIs} />
						{(up.name === down.name ? [up] : [up, down]).map((t)=><TakenImages key={t.name} label={`${t.name}卦取的象`} list={all.meiyi[t.code].symbolize} />)}
					</div>
				</>
			) : null}
		</div>
	);
}
