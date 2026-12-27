// 八卦类象的各块:一卦的经文、它的八种变法(各带上下对调的一卦)、上下两卦的类象对着看、取的象;搜索时换成「哪一卦有它」。
import React, { useState } from 'react';
import ExternalLink from '../../common/ExternalLink';
import { CLASSIC_SCOPE_CLASS, EN_KEEP_CLASS, toDisplayScript } from '../../../utils/scriptMode';
import { useUiScriptMode } from '../../../utils/uiEnglish';
import { labelCellStyle } from '../../../utils/labelCell';
import { Choices, GuaGlyph } from '../../commtools/parts';
import { swapHalves } from '../../commtools/calc/guaXiang';
import { buTable, halvesOf, NAME_OF, symbolGroups } from './guasymData';

// 小格子里的卦名:英文是「Tai (Earth over Heaven)」,格子里只放头一个词,全名留给大标题
export function useShortName(){
	const en = useUiScriptMode() === 'en';
	return (code)=>(en ? `${toDisplayScript(NAME_OF[code], 'guasym cntradition')}`.replace(/\s*\(.*$/, '') : NAME_OF[code]);
}

const LINES = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'];

export function VariantGrid({ codes, type, swapped, up, down, onPick }){
	const nameOf = useShortName();
	const box = React.useRef(null);
	const labels = ['本卦', '互卦', `${up}与上互卦`, `${up}与下互卦`, `${down}与上互卦`, `${down}与下互卦`, '旁通卦', '覆卦'];
	const keys = Object.keys(codes);
	const move = (e)=>{
		const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
		if(!d){ return; }
		e.preventDefault();
		const all = Array.from(box.current.querySelectorAll('button'));
		const b = all[(all.indexOf(document.activeElement) + d + all.length) % all.length];
		if(b){ b.focus(); b.click(); }
	};
	const one = (code, i, sw)=>{
		const on = i === type && sw === swapped;
		return (
			<button type="button" role="radio" aria-checked={on} aria-label={`${labels[i]}${sw ? '，上下对调' : ''} ${NAME_OF[code]}`} title={sw ? '上下对调' : undefined} tabIndex={on ? 0 : -1} onClick={()=>onPick(i, sw)}>
				<GuaGlyph code={code} width={24} /><b>{nameOf(code)}</b>
			</button>
		);
	};
	return (
		<div className="gsx-vars" ref={box} role="radiogroup" aria-label="看哪一种变法" onKeyDown={move}>
			{keys.map((k, i)=>{
				const other = swapHalves(codes[k]);
				return <div key={k}><span>{labels[i]}</span>{one(codes[k], i, false)}{other === codes[k] ? <i /> : one(other, i, true)}</div>;
			})}
		</div>
	);
}

export function Scripture({ rec }){
	const wen = rec['文言'];
	return (
		<div className={`gsx-script ${CLASSIC_SCOPE_CLASS}`}>
			<p className="is-lead">{rec['卦辞']}</p>
			<ol>
				{(rec['爻辞'] || []).map((y, i)=>({ y, i })).reverse().map(({ y, i })=>(
					<li key={i} aria-label={LINES[i]}><p>{y}</p>{rec['爻象'] && rec['爻象'][i] ? <small>{rec['爻象'][i]}</small> : null}</li>
				))}
			</ol>
			{rec['彖'] ? <p className="is-wing"><b>彖</b><span>{rec['彖']}</span></p> : null}
			{rec['象'] ? <p className="is-wing"><b>象</b><span>{rec['象']}</span></p> : null}
			{wen ? <p className="is-wing"><b>文言</b><span>{wen}</span></p> : null}
		</div>
	);
}

// 上卦在左、下卦在右,一类一行;两卦相同时只列一份
export function SymbolTable({ up, down, all, mei, asIs }){
	const [src, setSrc] = useState('jin');
	const en = useUiScriptMode() === 'en';   // 英文的类名长,头一列放宽
	const cols = up.name === down.name ? [up] : [up, down];
	const bu = buTable();
	const old = src === 'mei' && mei;
	const other = src === 'bu' && bu;
	const groups = old || other ? null : cols.map((t)=>symbolGroups(t, all.meiyi[t.code], asIs));
	const kinds = old ? mei.LEIXIANG_ORDER : (other ? bu.BU_ORDER.filter((k)=>bu.BU_BOOKS.some((b)=>cols.some((t)=>(bu.BU[b.key][t.name] || {})[k]))) : groups[0].map((g)=>g.kind));
	const cell = (i, k)=>(old ? [mei.LEIXIANG[cols[i].name][k]] : ((groups[i].find((g)=>g.kind === k) || {}).list || []));
	const books = (i, k)=>bu.BU_BOOKS.filter((b)=>(bu.BU[b.key][cols[i].name] || {})[k]).map((b)=><p key={b.key}><small className="gsx-book" title={b.name}>{b.short}</small><span className={EN_KEEP_CLASS}>{bu.BU[b.key][cols[i].name][k]}</span></p>);
	return (
		<>
			<div className="gsx-from">
				<Choices label="用哪一份类象" value={src} options={[{ value: 'jin', label: '现代说法' }, { value: 'mei', label: '《梅花易数》原文' }, ...(bu ? [{ value: 'bu', label: '别书所载' }] : [])]} onChange={setSrc} />
			</div>
			<table className={`gsx-table${cols.length === 1 ? ' is-one' : ''}${en ? ' is-en' : ''}`}>
				<colgroup><col className="gsx-table-kind" />{cols.map((t)=><col key={t.name} />)}</colgroup>
				<thead><tr><th aria-label="分类" />{cols.map((t, i)=><th scope="col" key={t.name}><div><GuaGlyph code={t.code} width={24} /><b>{t.name}</b><small>{cols.length === 1 ? '上卦、下卦都是它' : (i ? '下卦' : '上卦')}</small></div></th>)}</tr></thead>
				<tbody>
					{old || other ? null : <tr><th scope="row" style={labelCellStyle('卦德')}>卦德</th>{cols.map((t)=><td key={t.name}>{all.meiyi[t.code].desc || <span className="gsx-quiet">没有录</span>}</td>)}</tr>}
					{kinds.map((k)=>(
						<tr key={k}><th scope="row">{k}</th>{cols.map((t, i)=><td key={t.name}>{other ? books(i, k) : cell(i, k).map((x, j)=><p key={j} className={old ? EN_KEEP_CLASS : undefined}>{x}</p>)}</td>)}</tr>
					))}
				</tbody>
			</table>
			{old ? <p className="gsx-quiet">{`《梅花易数》${mei.LEIXIANG_SRC}`}</p> : null}
			{other ? <ul className="gsx-books">{bu.BU_BOOKS.filter((b)=>b.short !== b.name).map((b)=><li key={b.key}><b>{b.short}</b>{b.name}</li>)}</ul> : null}
		</>
	);
}

// 乾为天、为圆……:一条条短句,全列
export function TakenImages({ list, label }){
	if(!list || !list.length){ return null; }
	const short = list.filter((x)=>`${x}`.length <= 14).length >= list.length * .8;
	return (
		<div className="gsx-taken">
			{label ? <h4>{label}</h4> : null}
			<ul className={short ? 'is-short' : undefined}>{list.map((x, i)=><li key={i}>{x}</li>)}</ul>
		</div>
	);
}

export function GuaHead({ rec, code, tag, onSettle }){
	const { up, down } = halvesOf(code);
	return (
		<header className="gsx-gua">
			<GuaGlyph code={code} width={72} gap={8} />
			<div>
				<p className="gsx-gua-tag">{tag}</p>
				<h2><ExternalLink href={rec.url}>{NAME_OF[code]}</ExternalLink></h2>
				<p className="gsx-gua-sub">{`上${up.name}为${up.nature}，下${down.name}为${down.nature}`}</p>
				{onSettle ? <p className="gsx-gua-acts"><button type="button" className="xq-text-action" onClick={onSettle}>放到盘上</button></p> : null}
			</div>
		</header>
	);
}

const SHOWN = 4;
function Hit({ tri, lines, onUp, onDown }){
	const [open, setOpen] = useState(false);
	const list = open ? lines : lines.slice(0, SHOWN);
	return (
		<section className="gsx-hit">
			<div className="gsx-hit-gua"><GuaGlyph code={tri.code} width={36} /><b>{tri.name}</b></div>
			<div className="gsx-hit-main">
				{list.map((x, i)=><p key={i}><em>{x.kind}</em><span><span className={x.mei || x.src ? EN_KEEP_CLASS : undefined}>{x.text}</span>{x.mei ? <small>《梅花易数》</small> : null}{x.src ? <small>{x.src}</small> : null}</span></p>)}
				<div className="gsx-hit-acts">
					<button type="button" className="xq-text-action" onClick={onUp}>放作上卦</button>
					<button type="button" className="xq-text-action" onClick={onDown}>放作下卦</button>
					{lines.length > SHOWN ? <button type="button" className="xq-text-action" aria-expanded={open} onClick={()=>setOpen(!open)}>{open ? '收起' : `再看 ${lines.length - SHOWN} 条`}</button> : null}
				</div>
			</div>
		</section>
	);
}

export function SearchResult({ found, onTri, onGua }){
	const nameOf = useShortName();
	const none = !found.tris.length && !found.guas.length;
	if(none){ return <p className="gsx-empty">没有找到</p>; }
	return (
		<div className="gsx-found">
			{found.guas.length ? (
				<section className="gsx-found-guas">
					<h3>卦名里有它的</h3>
					<div>{found.guas.map((g)=><button type="button" key={g.code} onClick={()=>onGua(g.code)}><GuaGlyph code={g.code} width={26} /><span>{nameOf(g.code)}</span></button>)}</div>
				</section>
			) : null}
			{found.tris.length ? <><h3>类象里有它的</h3>{found.tris.map((x)=><Hit key={x.tri.name} {...x} onUp={()=>onTri('up', x.tri.name)} onDown={()=>onTri('down', x.tri.name)} />)}</> : null}
		</div>
	);
}
