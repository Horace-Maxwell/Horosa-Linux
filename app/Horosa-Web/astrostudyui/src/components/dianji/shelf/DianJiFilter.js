import React from 'react';
import DataText from '../DataText';
import { XQPopover } from '../../xq-ui';
import { DIANJI_ERAS, eraOf, filterBooks } from '../../../utils/dianjiText';
import Ic from './icons';
import { COMPLETENESS_ICON } from './shelfModel';

// 「筛选」:一个按钮,点开三组(完整程度 / 时代 / 数字文本来源),各项带种数、点了当场生效,再点同一项回到不限;三组可叠加。
// 每一项的种数按「其余已选条件(含搜索词)都生效后」再数 —— 先选了「残本」,时代里就只数残本;数到 0 的不列,眼下选着的照样留着。
// 选了什么写在顶条下面那一行(FilterTokens),可逐个去掉。

function Group({ label, name, value, items, total, onPick }){
	return (
		<div className="dianji-fpop-g" role="group" aria-label={name}>
			<h4>{label}</h4>
			<div className="dianji-fpop-l">
				{[{ name: '', label: '不限', n: total }].concat(items).map((c)=>{
					const on = (value || '') === c.name;
					return (
						<button type="button" key={c.name || 'all'} className={`dianji-ftag${on ? ' is-on' : ''}`} aria-pressed={on} aria-label={`${c.label}，${c.n} 种`} onClick={()=>onPick(on && c.name ? '' : c.name)}>
							{c.icon ? <Ic n={c.icon} size={13} /> : null}<span><DataText text={c.label} /></span><i aria-hidden="true">{c.n}</i>
						</button>
					);
				})}
			</div>
		</div>
	);
}

export default function DianJiFilter({ catalog, pool, filt, patch }){
	const poolBut = (except)=>filterBooks(pool, { ...filt, [except]: '' });
	const countBy = (fn, except)=>poolBut(except).reduce((m, b)=>{ const k = fn(b); m[k] = (m[k] || 0) + 1; return m; }, {});
	const nComp = countBy((b)=>b.completeness, 'completeness'); const nEra = countBy((b)=>eraOf(b.dynasty), 'era'); const nProv = countBy((b)=>b.provider, 'provider');
	const active = [filt.completeness, filt.era, filt.provider].filter(Boolean).length;
	const comps = (catalog.completeness || []).filter((c)=>nComp[c.name] || c.name === filt.completeness).map((c)=>({ name: c.name, label: c.label, n: nComp[c.name] || 0, icon: COMPLETENESS_ICON[c.name] || 'stack' }));
	const eras = DIANJI_ERAS.filter((e)=>nEra[e] || e === filt.era).map((e)=>({ name: e, label: e, n: nEra[e] || 0 }));
	const provs = (catalog.providers || []).filter((c)=>nProv[c.name] || c.name === filt.provider).map((c)=>({ name: c.name, label: c.label, n: nProv[c.name] || 0 }));
	const content = (
		<div className="dianji-fpop">
			<Group label="完整程度" name="按完整程度筛选" value={filt.completeness} items={comps} total={poolBut('completeness').length} onPick={(v)=>patch({ filterCompleteness: v })} />
			<Group label="时代" name="按时代筛选" value={filt.era} items={eras} total={poolBut('era').length} onPick={(v)=>patch({ filterEra: v })} />
			<Group label="数字文本来源" name="按数字文本来源筛选" value={filt.provider} items={provs} total={poolBut('provider').length} onPick={(v)=>patch({ filterProvider: v })} />
			{active ? <button type="button" className="dianji-fpop-clear" onClick={()=>patch({ filterCompleteness: '', filterEra: '', filterProvider: '' })}>清空筛选</button> : null}
		</div>
	);
	return (
		<XQPopover content={content} ariaLabel="筛选书架" placement="bottomRight" overlayClassName="dianji-fpop-wrap" initialFocus={(root)=>root.querySelector('.dianji-ftag.is-on')}>
			<button type="button" className={`dianji-fbtn${active ? ' is-on' : ''}`} aria-label={active ? `筛选，已选 ${active} 项` : '筛选'}><Ic n="filter" size={15} /><span>筛选</span>{active ? <i aria-hidden="true">{active}</i> : null}</button>
		</XQPopover>
	);
}

// 完整程度那一排直接摆在书架顶上,带种数;另两组(时代 / 来源)在「筛选」里
export function CompletenessChips({ catalog, pool, filt, patch }){
	const seen = filterBooks(pool, { ...filt, completeness: '' }).reduce((m, b)=>{ m[b.completeness] = (m[b.completeness] || 0) + 1; return m; }, {});
	const list = (catalog.completeness || []).filter((c)=>seen[c.name] || c.name === filt.completeness);
	if(list.length < 2){ return null; }
	return (
		<div className="dianji-comps" role="group" aria-label="按完整程度筛选">
			{list.map((c)=>{ const on = filt.completeness === c.name; return <button type="button" key={c.name} className={`dianji-ftag${on ? ' is-on' : ''}`} aria-pressed={on} aria-label={`${c.label}，${seen[c.name] || 0} 种`} onClick={()=>patch({ filterCompleteness: on ? '' : c.name })}><Ic n={COMPLETENESS_ICON[c.name] || 'stack'} size={13} /><span>{c.label}</span><i aria-hidden="true">{seen[c.name] || 0}</i></button>; })}
		</div>
	);
}

// 已筛:每个条件一颗可去掉的小签 + 筛出几种 + 清空
export function FilterTokens({ catalog, filt, q, shown, total, patch, onClearQuery, onClear }){
	const labelOf = (list, k)=>((list || []).find((c)=>c.name === k) || {}).label || k;
	const compLabel = filt.completeness ? labelOf(catalog.completeness, filt.completeness) : '';
	const provLabel = filt.provider ? labelOf(catalog.providers, filt.provider) : '';
	const tokens = [
		q ? { key: 'q', body: <React.Fragment>书名 / 作者含「<b className="horosa-script-keep">{q}</b>」</React.Fragment>, off: onClearQuery, label: `去掉搜索词「${q}」` } : null,
		filt.completeness ? { key: 'c', body: <b>{compLabel}</b>, off: ()=>patch({ filterCompleteness: '' }), label: `去掉完整程度「${compLabel}」` } : null,
		filt.era ? { key: 'e', body: <b>{filt.era}</b>, off: ()=>patch({ filterEra: '' }), label: `去掉时代「${filt.era}」` } : null,
		filt.provider ? { key: 'p', body: <b><DataText text={provLabel} /></b>, off: ()=>patch({ filterProvider: '' }), label: `去掉来源「${provLabel}」` } : null,
	].filter(Boolean);
	if(!tokens.length){ return null; }
	return (
		<div className="dianji-fon">
			<span className="dianji-filters-n" role="status">筛出 {shown} 种（共 {total} 种）</span>
			{tokens.map((t)=><span key={t.key} className="dianji-ftok"><span>{t.body}</span><button type="button" onClick={t.off} aria-label={t.label}><Ic n="close" size={12} /></button></span>)}
			<button type="button" className="dianji-link dianji-fon-clear" onClick={onClear}>清空筛选</button>
		</div>
	);
}
