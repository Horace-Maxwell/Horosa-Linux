// 名人录左栏最上面那张表:关键词;模式 / 范围;性别 / 出生年;Rodden / 排序。标签在上、控件在下,两个一排。
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { XQInput, XQSelect } from '../xq-ui';
import XQIcon from '../xq-icons';
import { ensureScriptConverter } from '../../utils/scriptMode';

const nf = (n)=>`${n}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const SCOPE_OPTIONS = [
	{ value: 'any', label: '全部', hint: '姓名、出生地、职业与简介' },
	{ value: 'name', label: '姓名', hint: '中文译名与原名' },
	{ value: 'title', label: '索引名', hint: '姓在前的写法，例如 Einstein, Albert' },
	{ value: 'place', label: '出生地' },
	{ value: 'bio', label: '简介', hint: '中英文简介里提到的都算' },
];
const MODE_OPTIONS = [{ value: 'contains', label: '包含' }, { value: 'prefix', label: '前缀' }, { value: 'exact', label: '精确' }];
const GENDERS = [{ value: '', label: '全部' }, { value: 1, label: '男' }, { value: 0, label: '女' }, { value: -1, label: '未知' }];
const GRADES = [{ value: '', label: 'A + AA' }, { value: 'AA', label: 'AA', hint: 'AA 出生证或当时的记录' }, { value: 'A', label: 'A', hint: 'A 本人、家人或报道所说' }];

export const Field = ({ label, children })=><div className="adb-field"><span className="adb-field-label">{label}</span>{children}</div>;
// 下拉:展开时每一项右边写人数,收起时只写选中的那一项
export function Pick({ options, value, onPick, label, counts, disabled }){
	return (
		<XQSelect className="adb-pick" value={value} onChange={onPick} disabled={disabled} aria-label={label} optionLabelProp="label" dropdownMatchSelectWidth={false}>
			{options.map((o, k)=>(
				<XQSelect.Option key={`${o.value}`} value={o.value} label={o.label} title={o.hint || ''}>
					<span className="adb-option"><span>{o.label}</span>{counts && counts[k] !== undefined ? <small className="adb-num">{nf(counts[k])}</small> : null}</span>
				</XQSelect.Option>
			))}
		</XQSelect>
	);
}
function CountedPick({ index, view, facet, options, value, onPick, ...rest }){
	const counts = useMemo(()=>{
		if(!index){ return null; }
		const base = index.baseFor(facet, view);
		return [base.length].concat(index.countBy(base, facet, options.slice(1).map((o)=>o.value)));
	}, [index, view, facet, options]);
	return <Pick options={options} counts={counts} value={value === undefined ? '' : value} onPick={(v)=>onPick(v === '' ? undefined : v)} {...rest} />;
}
// 年份:写满三四位数才算,停手片刻或回车就筛;写着写着不会先筛出一堆空的
export function YearInput({ facet, filters, onFilter, label, disabled }){
	const v = filters[facet];
	const set = v && v.from === v.to ? `${v.from}` : '';
	const [draft, setDraft] = useState(set);
	const timer = useRef(null);
	useEffect(()=>{ setDraft(set); }, [set]);
	useEffect(()=>()=>clearTimeout(timer.current), []);
	const commit = (t)=>{
		clearTimeout(timer.current);
		if(t === set){ return; }
		if(/^\d{3,4}$/.test(t)){ onFilter(facet, { from: +t, to: +t }); }else if(!t && set){ onFilter(facet, null); }
	};
	const type = (e)=>{
		const t = e.target.value.replace(/[０-９]/g, (c)=>`${c.charCodeAt(0) - 65296}`).replace(/\D/g, '').slice(0, 4);
		setDraft(t);
		clearTimeout(timer.current);
		timer.current = setTimeout(()=>commit(t), t.length === 4 || !t ? 120 : 700);
	};
	return <XQInput inputMode="numeric" disabled={disabled} placeholder={facet === 'born' ? '1879' : '1955'} value={draft} onChange={type} onPressEnter={()=>commit(draft)} onBlur={()=>commit(draft)} aria-label={label} />;
}

/** disabled = 库还在打开:照样摆出来,先不能用。 */
export default function RollSearch({ value = '', onChange, scope, onScope, mode, onMode, sort, sorts, onSort, busy, inputRef, index, view, filters = {}, onFilter, disabled }){
	const [draft, setDraft] = useState(value);
	const timer = useRef(null);
	useEffect(()=>{ setDraft(value); }, [value]);
	useEffect(()=>()=>clearTimeout(timer.current), []);
	const send = (v, now)=>{
		setDraft(v);
		clearTimeout(timer.current);
		if(now){ onChange(v); }else{ timer.current = setTimeout(()=>onChange(v), 220); }
	};
	return (
		<div className="adb-form">
			<Field label="关键词">
				<div className={busy ? 'adb-search is-busy' : 'adb-search'} role="search">
					<input ref={inputRef} type="text" value={draft} spellCheck={false} autoComplete="off" disabled={disabled} aria-label="找名人" placeholder="姓名 / 职业 / 出生地"
						onFocus={()=>{ ensureScriptConverter(); }} onChange={(e)=>send(e.target.value)} onKeyDown={(e)=>{ if(e.key === 'Enter' && !e.nativeEvent.isComposing){ send(e.target.value, true); } if(e.key === 'Escape' && draft){ e.stopPropagation(); send('', true); } }} />
					{draft ? <button type="button" className="adb-search-clear" aria-label="清空" onClick={()=>{ send('', true); if(inputRef.current){ inputRef.current.focus(); } }}><XQIcon name="close" /></button> : <kbd aria-hidden="true">/</kbd>}
				</div>
			</Field>
			<Field label="模式"><Pick label="模式" options={MODE_OPTIONS} value={mode} onPick={onMode} disabled={disabled} /></Field>
			<Field label="范围"><Pick label="范围" options={SCOPE_OPTIONS} value={scope} onPick={onScope} disabled={disabled} /></Field>
			<Field label="性别"><CountedPick label="性别" index={index} view={view} facet="gender" options={GENDERS} value={filters.gender} onPick={(v)=>onFilter('gender', v)} disabled={disabled} /></Field>
			<Field label="出生年"><YearInput facet="born" label="出生年份" filters={filters} onFilter={onFilter} disabled={disabled} /></Field>
			<Field label="Rodden"><CountedPick label="资料等级" index={index} view={view} facet="rodden" options={GRADES} value={filters.rodden} onPick={(v)=>onFilter('rodden', v)} disabled={disabled} /></Field>
			<Field label="排序"><Pick label="排序" options={sorts} value={sort} onPick={onSort} disabled={disabled} /></Field>
		</div>
	);
}
