// 「设置」:收起时只写与缺省不同的项,点「编辑设置」就地展开成一格一项(与「看盘」左栏同一套,改一处两处都变)。
import React from 'react';
import { XQButton, XQSelect, XQInput } from '../xq-ui';

const Option = XQSelect.Option;
const OptGroup = XQSelect.OptGroup;
const popupHost = (t)=>t.closest('.ant-modal-body') || t.closest('.zr-page') || document.body;

// 参数字段的当前值 / 显示文字(各家同一判据;显示值换算的键叫 selectValue —— 叫 valueOf 会撞上对象原型的 valueOf,恒真)
export function workbenchParamValue(f, o){
	const opts = o || {};
	if(f.selectValue){ return f.selectValue(opts); }
	return opts[f.key] !== undefined ? opts[f.key] : f.dv;
}
export function workbenchParamLabel(f, o){
	const opts = o || {};
	const value = workbenchParamValue(f, opts);
	const list = f.groups ? f.groups().reduce((acc, g)=>acc.concat(g.items), []) : (f.optionsFor ? f.optionsFor(opts) : (f.options || []));
	const hit = list.find((x)=>`${x.value}` === `${value}`);
	return hit ? hit.label : `${value === undefined || value === null ? '—' : value}`;
}

// 奇门的「排盘 / 起局 / 月家起局」是设置名(哪一家、怎么定局),不是动作:英日文按奇门页左栏的译法
const QIMEN_FIELDS = ['排盘', '起局', '月家起局'];
function FieldName({ children }){
	return <span data-horosa-i18n={QIMEN_FIELDS.indexOf(children) >= 0 ? 'qmfield zeri' : undefined}>{children}</span>;
}

// 与缺省不同的项:[{ key, label, text }]
export function settingDiffs(fields, opts, defaults){
	const d = defaults || {};
	return fields.filter((f)=>{
		const now = workbenchParamValue(f, opts);
		const def = workbenchParamValue(f, d);
		return `${now === undefined || now === null ? '' : now}` !== `${def === undefined || def === null ? '' : def}`;
	}).map((f)=>({ key: f.key, label: f.label, text: workbenchParamLabel(f, opts) }));
}

export function ParamControl({ f, opts, onChange }){
	const bad = typeof f.problem === 'function' && !!f.problem(opts);
	// 一项改动:字段自己会换算的(天星的黄道一项管两个键)照它,其余写自己那个键
	const write = (v)=>onChange({ ...opts, ...(typeof f.patch === 'function' ? f.patch(v, opts) : { [f.key]: v }) });
	if(f.kind === 'input'){
		return (
			<XQInput size="small" value={opts[f.key] === undefined || opts[f.key] === null ? '' : opts[f.key]} placeholder="如 168" aria-label={f.label}
				status={bad ? 'error' : undefined} aria-invalid={bad ? 'true' : undefined} onChange={(e)=>onChange({ ...opts, [f.key]: e.target.value })} />
		);
	}
	const value = workbenchParamValue(f, opts);
	const opt = (o)=>(<Option key={`${o.value}`} value={o.value} label={o.short || o.label}>{o.label}</Option>);
	return (
		<XQSelect size="small" style={{ width: '100%' }} value={value} dropdownMatchSelectWidth={false} optionLabelProp="label" aria-label={f.label}
			disabled={f.disabled ? f.disabled(opts) : false} getPopupContainer={popupHost}
			onChange={write}
			// 显示值与存值不同时(如刻家把存着的「阴盘·时间起局」显示成「拆补」),点显示着的那一档下拉不发 onChange —— 这里补发,选择才落得下
			onSelect={(v)=>{ if(f.selectValue && !f.patch && `${v}` === `${value}` && `${v}` !== `${opts[f.key]}`){ write(v); } }}>
			{f.groups
				? f.groups().map((g)=>(<OptGroup label={g.group} key={g.group}>{g.items.map(opt)}</OptGroup>))
				: (f.optionsFor ? f.optionsFor(opts) : f.options).map(opt)}
		</XQSelect>
	);
}

function problemOf(fields, opts){
	return fields.map((f)=>(typeof f.problem === 'function' ? f.problem(opts) : '')).find(Boolean) || '';
}
const Chip = ({ d })=>(<span className="zr-chip"><i><FieldName>{d.label}</FieldName></i><span>{d.text}</span></span>);

// 收起:一排胶囊,只列改过的(含「看盘」左栏里改过、扫描也跟着用的几项)
export function ZeriSettingsChips({ fields, opts, diffs, pageDiffs }){
	const all = [...diffs, ...(pageDiffs || [])];
	const problem = problemOf(fields, opts);
	return (
		<>
			{all.length ? <div className="zr-chips">{all.map((d)=><Chip key={d.key} d={d} />)}</div> : null}
			{problem ? <p className="zr-cap is-bad">{problem}</p> : null}
		</>
	);
}

// 展开:每格 = 标签 + 下拉,按可用宽自动排列;标签列定宽(长标签折两行),各格的下拉左缘对成一条线
export function ZeriSettingsGrid({ fields, opts, defaults, onChange, changed, pageDiffs }){
	const reset = ()=>{
		const next = { ...opts };
		fields.forEach((f)=>{
			const patch = typeof f.patch === 'function' ? f.patch(workbenchParamValue(f, defaults), defaults) : { [f.key]: defaults[f.key] !== undefined ? defaults[f.key] : f.dv };
			Object.assign(next, patch);
		});
		onChange(next);
	};
	const problem = problemOf(fields, opts);
	return (
		<div className="zr-setgrid">
			{fields.map((f)=>(
				<span className="zr-set" key={f.key}>
					<FieldName>{f.label}</FieldName>
					<ParamControl f={f} opts={opts} onChange={onChange} />
				</span>
			))}
			{changed && defaults ? <span className="zr-set-reset"><XQButton size="small" onClick={reset}>恢复默认</XQButton></span> : null}
			{(pageDiffs || []).length ? <div className="zr-chips is-page"><span className="zr-cap">「看盘」左栏</span>{pageDiffs.map((d)=><Chip key={d.key} d={d} />)}</div> : null}
			{problem ? <p className="zr-cap is-bad">{problem}</p> : null}
		</div>
	);
}
