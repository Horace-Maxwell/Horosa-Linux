// 「构造条件」:选条件类型 → 填设定 → 看清这一条 → 添加到列表(动作排在下面,见 ZeriPages)。
// 小窗口里条件类型是一个下拉;「择日」整页把那个下拉铺开成左边一栏(同一份分组,带搜索),右边是设定。
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { XQSearch, XQSelect, XQCheckItem } from '../xq-ui';
import ConditionParamsForm from './ConditionParamsForm';
import { emptyNumberFieldError } from '../../divination/zeri/conditionFieldCheck';   // 空数字框统一校验
import { conditionNodes } from './conditionSummaryDisplay';
import { useUiScriptMode } from '../../utils/uiEnglish';
import { matchesUserQuery } from '../../utils/scriptMode';
import { revealInScroller } from '../../utils/revealInScroller';
import { NotMark } from './zeriGateWords';

const { Option, OptGroup } = XQSelect;

// 分类 → 条件类型(school.typeGroups 给了就照它,没给按注册表的 category)
export function conditionGroups(school, order){
	if(typeof school.typeGroups === 'function'){ return school.typeGroups(school.types); }
	return order.map((cat)=>[cat, Object.keys(school.types).filter((k)=>school.types[k].category === cat)]).filter(([, keys])=>keys.length);
}
export function draftOf(school, type){
	return { kind: 'leaf', type, params: school.newLeaf(type).params, negate: false };
}
export function draftProblem(school, draft){
	const spec = school.types[draft.type] || {};
	// 空数字框先判(与表单红框同一判据),再走各类型自校验
	return emptyNumberFieldError(spec, draft.params) || (spec.validate ? spec.validate(draft.params) : '') || '';
}

// 整页:条件类型铺开成一栏。当前这一类滚到看得见的地方(从右边点选一行载回来时)
function TypeList({ school, vocab, groups, type, onType }){
	const script = useUiScriptMode();
	const [query, setQuery] = useState('');
	const box = useRef(null);
	const q = query.trim();
	const list = useMemo(()=>(q
		? groups.map(([name, keys])=>[name, keys.filter((k)=>matchesUserQuery(school.types[k].label, q) || matchesUserQuery(name, q))]).filter(([, keys])=>keys.length)
		: groups), [groups, q, school, script]);	// eslint-disable-line react-hooks/exhaustive-deps
	useEffect(()=>{
		const el = box.current && box.current.querySelector('[aria-pressed="true"]');
		if(el){ revealInScroller(el, box.current.parentElement); }
	}, [type]);
	return (
		<div className="zr-types">
			<XQSearch placeholder={vocab.typeLabel} aria-label={vocab.typeLabel} allowClear value={query} onChange={(e)=>setQuery(e.target.value)} />
			<div className="zr-types-scroll" ref={box}>
				{list.map(([name, keys])=>(
					<section key={name} aria-label={name}>
						<h4>{name}</h4>
						{keys.map((k)=>(<button key={k} type="button" aria-pressed={type === k} onClick={()=>onType(k)}>{school.types[k].label}</button>))}
					</section>
				))}
				{list.length ? null : <p className="zr-hint" role="status">无匹配</p>}
			</div>
		</div>
	);
}

export default function ZeriConditionBuilder({ school, vocab, order, wide, draft, onDraft }){
	useUiScriptMode();
	const groups = useMemo(()=>conditionGroups(school, order), [school, order]);
	const onType = (type)=>onDraft(draftOf(school, type));
	const problem = draftProblem(school, draft);
	const negate = (
		<XQCheckItem compact checked={!!draft.negate} onClick={()=>onDraft({ ...draft, negate: !draft.negate })}>取反(NOT)</XQCheckItem>
	);
	const form = (
		<>
			<ConditionParamsForm types={school.types} type={draft.type} params={draft.params} onChange={(params)=>onDraft({ ...draft, params })} />
			<div className="zr-preview">{draft.negate ? <NotMark /> : null}<span>{conditionNodes(school, draft)}</span></div>
			{problem ? <p className="zr-cap is-bad">{problem}</p> : null}
		</>
	);
	if(wide){
		return (
			<div className="zr-build is-wide">
				<TypeList school={school} vocab={vocab} groups={groups} type={draft.type} onType={onType} />
				<div className="zr-build-body">
					<div className="zr-build-type"><b>{(school.types[draft.type] || {}).label || draft.type}</b>{negate}</div>
					{form}
				</div>
			</div>
		);
	}
	return (
		<div className="zr-build horosa-zeri-wb-cond">
			<div className="zr-build-type">
				<span className="zr-cap">{vocab.typeLabel}</span>
				<XQSelect size="small" showSearch style={{ minWidth: 150 }} value={draft.type} aria-label={vocab.typeLabel} dropdownMatchSelectWidth={false} optionLabelProp="label"
					getPopupContainer={(t)=>t.closest('.ant-modal-body') || t.parentElement} onChange={onType}
					filterOption={(text, opt)=>!!opt && opt.value !== undefined && matchesUserQuery(opt.label, text)}>
					{groups.map(([name, keys])=>(<OptGroup key={name} label={name}>{keys.map((k)=>(<Option key={k} value={k} label={school.types[k].label}>{school.types[k].label}</Option>))}</OptGroup>))}
				</XQSelect>
				{negate}
			</div>
			{form}
		</div>
	);
}
