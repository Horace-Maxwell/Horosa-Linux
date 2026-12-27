// 八卦类象:上下两卦一选,本卦与七种变法排成一排;点哪个看哪个的卦辞与类象。
// 存的那份与「八卦类象」旧页同一把键、同一形状(guaData),两边互通。
import { useEffect, useMemo, useState } from 'react';
import request from '../../utils/request';
import * as Constants from '../../utils/constants';
import ExternalLink from '../common/ExternalLink';
import { XQSpin } from '../xq-ui';
import { matchesUserQuery, CLASSIC_SCOPE_CLASS } from '../../utils/scriptMode';
import { safeLocalStorageGet, safeLocalStorageSet } from '../../utils/safeStorage';
import { Choices, CopyButton, GuaGlyph, ToolActions } from './parts';
import { swapHalves, TRIGRAMS, triOf, triOfCode, VARIANT_KEYS, variantsOf } from './calc/guaXiang';

const STORE_KEY = 'guaData';
const LINES = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'];
const cache = { desc: {}, meiyi: {} };
async function fetchGua(kind, codes){
	const need = codes.filter((c)=>!cache[kind][c]);
	if(need.length){
		const data = await request(`${Constants.ServerRoot}/gua/${kind}`, { body: JSON.stringify({ name: need }) });
		const res = data && data[Constants.ResultKey];
		if(!res){ return null; }
		need.forEach((c)=>{ if(res[c]){ cache[kind][c] = res[c]; } });
	}
	const out = {};
	codes.forEach((c)=>{ out[c] = cache[kind][c] || null; });
	return codes.every((c)=>out[c]) ? out : null;
}
function readSaved(){
	let o = null;
	try{ o = JSON.parse(safeLocalStorageGet(STORE_KEY) || 'null'); }catch(e){ o = null; }
	const s = o && typeof o === 'object' ? o : {};
	const name = (x)=>(x && triOf(x.name) ? x.name : '');
	return { up: name(s.upChanged) || '乾', down: name(s.downChanged) || '乾', type: VARIANT_KEYS[s.guaType] ? Number(s.guaType) : 0 };
}

function TrigramRow({ label, value, onPick }){
	return (
		<div className="ctl-tri" role="radiogroup" aria-label={label}>
			<span className="ctl-tri-label">{label}</span>
			<div className="ctl-tri-set">{TRIGRAMS.map((t, i)=>(
				<button key={t.name} type="button" role="radio" aria-checked={t.name === value} tabIndex={t.name === value || (!value && i === 0) ? 0 : -1} onClick={()=>onPick(t.name)}
					onKeyDown={(e)=>{ const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if(!d){ return; } e.preventDefault(); const n = (i + d + 8) % 8; onPick(TRIGRAMS[n].name); e.currentTarget.parentNode.querySelectorAll('button')[n].focus(); }}>
					<GuaGlyph code={t.code} width={30} /><b>{t.name}</b><i>{t.nature}</i>
				</button>
			))}</div>
		</div>
	);
}

// 一组类象:小标题 + 一条条;有搜索词时只留对得上的
function SymbolGroups({ groups, query }){
	const shown = groups.map(([title, list])=>[title, query ? list.filter((x)=>matchesUserQuery(`${title || ''} ${x}`, query)) : list]).filter((g)=>g[1].length);
	if(!shown.length){ return <p className="ctl-empty">{query ? '没有搜到。' : '这一卦还没有类象。'}</p>; }
	return shown.map(([title, list])=>(
		<section key={title || 'all'} className={`ctl-sym${list.length > 3 && list.every((x)=>`${x}`.length <= 22) ? ' is-short' : ''}`}>
			{title ? <h4>{title}</h4> : null}
			<ul>{list.map((x, i)=><li key={i}>{x}</li>)}</ul>
		</section>
	));
}
const meiyiGroups = (rec)=>{
	const m = rec && rec['梅易'];
	return Object.keys(m || {}).filter((k)=>Array.isArray(m[k])).map((k)=>[k, m[k]]).concat(rec && Array.isArray(rec.symbolize) && rec.symbolize.length ? [['未分类', rec.symbolize]] : []);
};

// 《梅花易数》原文:两卦并排对着看
function MeihuaTable({ up, down, query }){
	const [src, setSrc] = useState(null);
	useEffect(()=>{
		let cancelled = false;
		import('../gua/meihua/data/leixiang').then((m)=>{ if(!cancelled){ setSrc(m); } }, ()=>{});
		return ()=>{ cancelled = true; };
	}, []);
	if(!src){ return <div className="ctl-busy"><XQSpin size="small" /></div>; }
	const cols = up === down ? [up] : [up, down];
	const rows = src.LEIXIANG_ORDER.filter((k)=>!query || cols.some((c)=>matchesUserQuery(`${k} ${src.LEIXIANG[c][k]}`, query)));
	return (
		<div className="ctl-meihua">
			<table>
				<thead><tr><th aria-label="分类" />{cols.map((c)=><th key={c} scope="col">{c}</th>)}</tr></thead>
				<tbody>{rows.map((k)=><tr key={k}><th scope="row">{k}</th>{cols.map((c)=><td key={c}>{src.LEIXIANG[c][k]}</td>)}</tr>)}</tbody>
			</table>
			{rows.length ? null : <p className="ctl-empty">没有搜到。</p>}
			<p className="ctl-note">{`《梅花易数》${src.LEIXIANG_SRC}`}</p>
		</div>
	);
}

export default function GuaXiang(){
	const [sel, setSel] = useState(readSaved);
	const [swapped, setSwapped] = useState(false);
	const [tab, setTab] = useState('gua');
	const [q, setQ] = useState('');
	const [data, setData] = useState({ key: '', desc: null, meiyi: null, failed: false });
	const [again, setAgain] = useState(0);
	const up = triOf(sel.up), down = triOf(sel.down);
	const ready = !!up && !!down;
	const key = ready ? `${down.code}${up.code}` : '';
	const codes = useMemo(()=>(ready ? variantsOf(up.code, down.code) : null), [ready, up, down]);

	useEffect(()=>{
		if(!codes){ return undefined; }
		let cancelled = false;
		const load = async ()=>{
			const six = VARIANT_KEYS.map((k)=>codes[k]);
			const all = Array.from(new Set(six.concat(six.map(swapHalves))));
			const tri = Array.from(new Set([up.code, down.code, codes.huGua.slice(3), codes.huGua.slice(0, 3)]));
			const [desc, meiyi] = await Promise.all([fetchGua('desc', all).catch(()=>null), fetchGua('meiyi', tri).catch(()=>null)]);
			if(cancelled){ return; }
			setData({ key, desc, meiyi, failed: !desc || !meiyi });
		};
		load();
		return ()=>{ cancelled = true; };
	}, [codes, key, up, down, again]);

	const now = data.key === key && data.desc && data.meiyi ? data : null;
	useEffect(()=>{
		if(!now || !codes){ return; }
		const out = { upChanged: now.meiyi[up.code], downChanged: now.meiyi[down.code], huGuaUp: now.meiyi[codes.huGua.slice(3)], huGuaDown: now.meiyi[codes.huGua.slice(0, 3)], guaType: sel.type };
		VARIANT_KEYS.forEach((k)=>{ out[k] = now.desc[codes[k]]; out[`${k}Inverse`] = now.desc[swapHalves(codes[k])]; });
		safeLocalStorageSet(STORE_KEY, JSON.stringify(out));
	}, [now, codes, up, down, sel.type]);

	const labels = ready ? ['本卦', '互卦', `${up.name}与上互卦`, `${up.name}与下互卦`, `${down.name}与上互卦`, `${down.name}与下互卦`, '旁通卦', '覆卦'] : [];
	const picked = codes ? codes[VARIANT_KEYS[sel.type]] : '';
	const code = picked && swapped ? swapHalves(picked) : picked;
	const rec = now && code ? now.desc[code] : null;
	const huUp = codes ? triOfCode(codes.huGua.slice(3)) : null, huDown = codes ? triOfCode(codes.huGua.slice(0, 3)) : null;
	const tabs = ready ? [{ value: 'gua', label: '这一卦' }, { value: 'up', label: `上卦 ${up.name}` }].concat(up.name === down.name ? [] : [{ value: 'down', label: `下卦 ${down.name}` }], [{ value: 'huUp', label: `上互 ${huUp.name}` }, { value: 'huDown', label: `下互 ${huDown.name}` }, { value: 'meihua', label: '梅花易数' }]) : [];
	const on = tabs.some((t)=>t.value === tab) ? tab : 'gua';
	const tri = { up, down, huUp, huDown }[on];
	const triRec = now && tri ? now.meiyi[tri.code] : null;
	const text = ()=>{
		if(!rec){ return ''; }
		const yao = (rec['爻辞'] || []).map((y, i)=>`${y}${rec['爻象'] && rec['爻象'][i] ? `\n　象曰：${rec['爻象'][i]}` : ''}`);
		return [rec.desc, rec['卦辞'], rec['彖'] ? `彖曰：${rec['彖']}` : '', rec['象'] ? `象曰：${rec['象']}` : ''].concat(yao, rec['文言'] ? [`文言曰：${rec['文言']}`] : [], ['', '类象'], rec.symbolize || []).filter((x, i)=>x || i > 3).join('\n');
	};
	const pickTri = (side)=>(name)=>{ setSwapped(false); setSel((s)=>({ ...s, [side]: name })); };
	return (
		<div className="ctl-guaxiang">
			<ToolActions><CopyButton text={text} disabled={!rec} label="复制这一卦" /></ToolActions>
			<div className="ctl-tris">
				<TrigramRow label="上卦" value={sel.up} onPick={pickTri('up')} />
				<TrigramRow label="下卦" value={sel.down} onPick={pickTri('down')} />
			</div>
			{!ready ? <p className="ctl-empty">还没选上下卦</p> : (
				<>
					<div className="ctl-vars" role="radiogroup" aria-label="看哪一种卦">
						{VARIANT_KEYS.map((k, i)=>(
							<button key={k} type="button" role="radio" aria-checked={i === sel.type} onClick={()=>{ setSwapped(false); setTab('gua'); setSel((s)=>({ ...s, type: i })); }}>
								<GuaGlyph code={codes[k]} width={34} />
								<b>{now ? now.desc[codes[k]].name : '\u00a0'}</b>
								<span>{labels[i]}</span>
							</button>
						))}
					</div>
					<div className="ctl-gua-main">
						<div className="ctl-gua-head">
							<GuaGlyph code={code} width={76} />
							<div>
								<div className="ctl-big">{rec ? <ExternalLink href={rec.url}>{rec.desc}</ExternalLink> : '\u00a0'}</div>
								<div className="ctl-gua-tools">
									<button type="button" className="ctl-link" aria-pressed={swapped} onClick={()=>setSwapped(!swapped)}>{swapped ? '换回来' : '上下对调'}</button>
								</div>
							</div>
						</div>
						<div className="ctl-bar">
							<Choices label="看什么" value={on} options={tabs} onChange={setTab} />
							<input type="text" className="ctl-q" value={q} placeholder="在类象里搜" aria-label="在类象里搜" onChange={(e)=>setQ(e.target.value)} />
						</div>
						{!now ? (data.key === key && data.failed ? <p className="ctl-empty">没取到卦辞。<button type="button" className="ctl-link" onClick={()=>setAgain((n)=>n + 1)}>再试一次</button></p> : <div className="ctl-busy"><XQSpin size="small" /></div>) : null}
						{now && on === 'gua' && rec ? (
							<>
								{q.trim() ? null : (
									<div className={`ctl-scripture ${CLASSIC_SCOPE_CLASS}`}>
										<p className="is-lead">{rec['卦辞']}</p>
										{rec['彖'] ? <p><b>彖</b>{rec['彖']}</p> : null}
										{rec['象'] ? <p><b>象</b>{rec['象']}</p> : null}
										<ol>{(rec['爻辞'] || []).map((y, i)=>({ y, i })).reverse().map(({ y, i })=><li key={i} aria-label={LINES[i]}><p>{y}</p>{rec['爻象'] && rec['爻象'][i] ? <small>{rec['爻象'][i]}</small> : null}</li>)}</ol>
										{rec['文言'] ? <p><b>文言</b>{rec['文言']}</p> : null}
									</div>
								)}
								<SymbolGroups groups={[['类象', rec.symbolize || []]]} query={q.trim()} />
							</>
						) : null}
						{now && triRec ? <><p className="ctl-lead">{triRec.desc}</p><SymbolGroups groups={meiyiGroups(triRec)} query={q.trim()} /></> : null}
						{now && on === 'meihua' ? <MeihuaTable up={up.name} down={down.name} query={q.trim()} /> : null}
					</div>
				</>
			)}
		</div>
	);
}
