import React from 'react';
import { XQButton, XQInput, XQSelect, XQSegmented, XQInputNumber } from '../xq-ui';
import XQIcon from '../xq-icons';
import { techniqueSpec, CASE_FIELDS, ALL_EVENT_TYPES, EVENT_SELECT_OPTIONS, eventTypeLabel, eventTypeHits } from '../../utils/verify/claimDraft';
import { predKind, predPhrase, wordsOf, wordsToRegex, wordsOfRegex, isWordRegex } from '../../utils/verify/claimText';
import { looksLikeOccupation } from '../../utils/verify/claimCatalog';
import { ClaimTitle } from './VerifySentence';
import { myChartFieldCatalog, EVENT_PREFIX } from '../../utils/verify/myCharts';

// 一列控件同一宽度,右缘对齐
const CTL_W = 252;

// 「验证」页「自己写」的编辑框、人数框与断语名。

const PRED_SOURCES = [{ value: 'technique', label: '盘面文字' }, { value: 'event', label: '生平事件' }, { value: 'field', label: '资料' }];
// 事件下拉(常见在前、其余在后)与典籍笔记卡上起断语同一份,在 claimDraft 里
const EVENT_OPTIONS = EVENT_SELECT_OPTIONS;
const ALL_EVENT_VALUES = new Set(ALL_EVENT_TYPES.map((t)=>t.value));

// 一个控件 + 下面常驻的一行说明(说明不放在占位字里:一输入就看不见了 —— 表单可用性研究:占位字不能代替标签;WCAG 3.3.2)。
// 行名与说明都挂到控件上:读屏聚焦控件时念「行名 + 说明」(aria-labelledby 只补在没有自己名字的控件上;说明 = aria-describedby)
let fieldSeq = 0;
export function Field({ label, help, children }){
	const ids = React.useRef(null);
	if(!ids.current){ fieldSeq += 1; ids.current = { label: `verify-f-${fieldSeq}`, help: `verify-f-${fieldSeq}-h` }; }
	const kids = React.Children.map(children, (ch, i)=>{
		if(i !== 0 || !React.isValidElement(ch) || typeof ch.type === 'string'){ return ch; }
		const extra = {};
		if(help){ extra['aria-describedby'] = ids.current.help; }
		if(!ch.props['aria-label'] && !ch.props['aria-labelledby']){ extra['aria-labelledby'] = ids.current.label; }
		return Object.keys(extra).length ? React.cloneElement(ch, extra) : ch;
	});
	return <div className="verify-f"><label id={ids.current.label}>{label}</label><div className="verify-f-ctl">{kids}{help ? <small id={ids.current.help}>{help}</small> : null}</div></div>;
}

const FormFoot = ({ ph, done })=>(
	// 没写完时按钮只是「先收起」(不是实心的「完成」);直接铺在选项表里时没有按钮,只留一行写成什么样
	<div className="verify-form-foot"><span>{ph.empty ? '还没写完' : ph.text}</span>{done ? (ph.empty ? <XQButton size="small" onClick={done}>先收起</XQButton> : <XQButton size="small" type="primary" onClick={done}>完成</XQButton>) : null}</div>
);

// 生平事件:下拉里有的照常选;判据里写的是下拉里没有的式子(命题文件 / 早先版本写的)时,另列一项「当前写法」,并说清它会一起数进哪几种
function EventField({ value, onChange }){
	const cur = `${value || ''}`;
	const legacy = cur && !ALL_EVENT_VALUES.has(cur);
	const hits = legacy ? eventTypeHits(cur) : [];
	const options = legacy ? [{ label: '当前写法', options: [{ value: cur, label: eventTypeLabel(cur) }] }].concat(EVENT_OPTIONS) : EVENT_OPTIONS;
	const help = hits.length > 1 ? `现在的写法会一起数进：${hits.slice(0, 6).map((h)=>h.label).join('、')}${hits.length > 6 ? ` 等 ${hits.length} 种` : ''} —— 重选一项就只算那一种` : '';
	return (
		<Field label="事件" help={help}>
			<XQSelect showSearch value={cur || undefined} onChange={(v)=>onChange({ event: { type: v || '', flags: 'i' } })} options={options} optionFilterProp="label" placeholder="选一种生平事件（可输入搜）" style={{ width: CTL_W }} aria-label="生平事件" />
		</Field>
	);
}

// 判据编辑框:从哪看(盘面文字 / 生平事件 / 资料)+ 各自的两三个字段 + 一行预览
export function PredicateForm({ spec, onChange, techOptions, done, mine }){
	const kind = predKind(spec) === 'none' ? 'technique' : predKind(spec);
	const fieldDef = CASE_FIELDS.find((f)=>f.value === spec.field);
	// 样本是「我的命盘」:生平事件 = 自己记的人生事件;资料 = 性别 / 出生年 / 标签 / 备注 / 命主实况(都写成字段,三态,不详不进计数)
	const setKind = (k)=>onChange(k === 'technique' ? { technique: 'bazi', contains: '' } : (k === 'event' ? (mine ? { field: '', eq: 'yes', unknown: true } : { event: { type: '' } }) : { field: 'gender', eq: '' }));
	if(mine && kind !== 'technique'){ return <MyPredicateForm spec={spec} kind={kind} setKind={setKind} onChange={onChange} done={done} />; }
	const ph = predPhrase(spec, techOptions);
	return (
		<div className="verify-form">
			<Field label="从哪看"><XQSegmented name="verify-pred-source" aria-label="从哪看" value={kind} options={PRED_SOURCES} onChange={(e)=>setKind(e.target.value)} /></Field>
			{kind === 'technique' ? (
				<React.Fragment>
					<Field label="技法"><XQSelect value={spec.technique} onChange={(v)=>onChange(techniqueSpec({ ...spec, technique: v }))} options={techOptions} showSearch optionFilterProp="label" style={{ width: CTL_W }} aria-label="看哪个技法" /></Field>
					<Field label="只看" help="段名里含的字；空着 = 看全文"><XQInput value={spec.section || ''} onChange={(e)=>onChange(techniqueSpec({ ...spec, section: e.target.value }))} placeholder="全文" aria-label="只看哪一段（段名里含的字，空着看全文）" style={{ width: CTL_W }} /></Field>
					<Field label="含有" help="输入一个词按回车；几个词 = 都要含"><XQSelect mode="tags" value={wordsOf(spec)} onChange={(v)=>{ const w = (v || []).map((x)=>`${x}`.trim()).filter(Boolean); onChange(techniqueSpec({ ...spec, contains: w.length > 1 ? w : (w[0] || '') })); }} open={false} tokenSeparators={[' ', ',', '，', '、']} style={{ width: CTL_W }} aria-label="正文里要含的词（几个词都要含）" /></Field>
				</React.Fragment>
			) : null}
			{kind === 'event' ? <EventField value={spec.event && spec.event.type} onChange={onChange} /> : null}
			{kind === 'field' ? (
				<React.Fragment>
					<Field label="资料"><XQSelect value={spec.field} onChange={(v)=>onChange(v === 'summary' ? { field: v, regex: '', flags: 'i' } : { field: v, eq: '' })} options={CASE_FIELDS.map((f)=>({ value: f.value, label: f.label }))} style={{ width: CTL_W }} aria-label="资料字段" /></Field>
					<Field label={(fieldDef && fieldDef.op) || '是'} help={fieldDef && !fieldDef.options ? fieldDef.hint : ''}>{fieldDef && fieldDef.options
						? <XQSelect value={spec.eq || undefined} onChange={(v)=>onChange({ field: spec.field, eq: v })} options={fieldDef.options} placeholder="选一个" style={{ width: CTL_W }} aria-label="值" />
						// 简介:几个词按字面找(转义正则符号)、不分大小写 —— 写 C++、a.b 也只认这几个字;输入框不受控,打空格不会被吃掉
						: (spec.field === 'summary'
							? <XQInput key="summary" defaultValue={looksLikeOccupation(spec) || !isWordRegex(spec.regex) ? '' : wordsOfRegex(spec.regex)} onChange={(e)=>onChange({ field: 'summary', regex: wordsToRegex(e.target.value), flags: 'i' })} aria-label="简介里含的词" style={{ width: CTL_W }} />
							: <XQInput value={spec.eq === undefined ? '' : spec.eq} onChange={(e)=>onChange({ field: spec.field, eq: e.target.value })} aria-label="值" style={{ width: CTL_W }} />)}</Field>
				</React.Fragment>
			) : null}
			<FormFoot ph={ph} done={done} />
		</div>
	);
}

// 「我的命盘」样本的判据编辑:生平事件 = 人生事件类型;资料 = 基本资料 + 命主实况
const MY_BASIC_FIELDS = [{ value: 'gender', label: '性别' }, { value: 'birthYear', label: '出生年' }, { value: '标签', label: '标签里含', text: true }, { value: '备注', label: '备注里含', text: true }, { value: '事件记录', label: '人生事件记录里含', text: true }];
function MyPredicateForm({ spec, kind, setKind, onChange, done }){
	const cat = React.useMemo(()=>myChartFieldCatalog(), []);
	const ph = predPhrase(spec, []);
	const f = `${spec.field || ''}`;
	const factOpt = cat.facts.reduce((hit, g)=>hit || g.options.find((o)=>o.value === f), null);
	const basic = MY_BASIC_FIELDS.find((x)=>x.value === f);
	const fieldOptions = [{ label: '基本资料', options: MY_BASIC_FIELDS.map((x)=>({ value: x.value, label: x.label })) }].concat(cat.facts.map((g)=>({ label: g.label, options: g.options.map((o)=>({ value: o.value, label: o.label })) })));
	const pickField = (v)=>{
		const b = MY_BASIC_FIELDS.find((x)=>x.value === v);
		if(b && b.text){ onChange({ field: v, regex: '' }); return; }
		if(v === 'gender' || v === 'birthYear'){ onChange({ field: v, eq: '' }); return; }
		const fo = cat.facts.reduce((hit, g)=>hit || g.options.find((o)=>o.value === v), null);
		onChange(fo && fo.numeric ? { field: v, gte: 1, unknown: true } : { field: v, eq: 'yes', unknown: true });
	};
	let valueCtl = null;
	if(kind === 'field' && f){
		if(basic && basic.text){ valueCtl = <Field label={f === '标签' ? '是' : '含'} help={f === '标签' ? '几个标签之间用空格隔开 = 带其中任一个（按整个标签比）' : '几个词之间用空格隔开 = 含其中任一个（按字面找）'}><XQInput key={f} defaultValue={isWordRegex(spec.regex) ? wordsOfRegex(spec.regex) : ''} onChange={(e)=>onChange({ field: f, regex: wordsToRegex(e.target.value, f === '标签') })} aria-label={f === '标签' ? '标签' : '含的词'} style={{ width: CTL_W }} /></Field>; }
		else if(f === 'gender'){ valueCtl = <Field label="是"><XQSelect value={spec.eq || undefined} onChange={(v)=>onChange({ field: f, eq: v })} options={CASE_FIELDS[0].options} placeholder="选一个" style={{ width: CTL_W }} aria-label="性别" /></Field>; }
		else if(f === 'birthYear'){ valueCtl = <Field label="是"><XQInput value={spec.eq || ''} onChange={(e)=>onChange({ field: f, eq: e.target.value })} aria-label="出生年" style={{ width: CTL_W }} /></Field>; }
		else if(factOpt && factOpt.numeric){ valueCtl = <Field label="至少" help="不详的人不进计数"><XQInputNumber min={0} value={spec.gte} onChange={(v)=>onChange(v === null || v === undefined || `${v}`.trim() === '' || !Number.isFinite(Number(v)) ? { field: f, unknown: true } : { field: f, gte: Number(v), unknown: true })} aria-label="至少多少" style={{ width: 140 }} /></Field>; }
		else if(factOpt){ valueCtl = <Field label="是" help="答「不详」的人不进计数"><XQSegmented name="verify-fact-eq" aria-label="是或否" value={spec.eq === 'no' ? 'no' : 'yes'} options={[{ value: 'yes', label: '是' }, { value: 'no', label: '否' }]} onChange={(e)=>onChange({ field: f, eq: e.target.value, unknown: true })} /></Field>; }
	}
	return (
		<div className="verify-form">
			<Field label="从哪看"><XQSegmented name="verify-pred-source" aria-label="从哪看" value={kind} options={PRED_SOURCES} onChange={(e)=>setKind(e.target.value)} /></Field>
			{kind === 'event' ? (
				<Field label="事件" help={cat.events.length ? '给命盘记的人生事件；一条都没记的人不进计数' : '这一版没有人生事件记录'}>
					<XQSelect showSearch value={f.indexOf(EVENT_PREFIX) === 0 && f.length > EVENT_PREFIX.length ? f : undefined} onChange={(v)=>onChange({ field: v, eq: 'yes', unknown: true })} options={cat.events.map((g)=>({ label: g.label, options: g.options }))} optionFilterProp="label" placeholder="选一类人生事件（可输入搜）" style={{ width: CTL_W }} aria-label="人生事件" />
				</Field>
			) : null}
			{kind === 'field' ? <Field label="资料"><XQSelect showSearch value={f || undefined} onChange={pickField} options={fieldOptions} optionFilterProp="label" placeholder="选一项资料或命主实况" style={{ width: CTL_W }} aria-label="资料" /></Field> : null}
			{valueCtl}
			<FormFoot ph={ph} done={done} />
		</div>
	);
}

// 人数:打字时不夹值(打「500」的「5」不该当场变成 10);合法的整数随打随生效,失焦 / 回车时夹到 10–2000
export const LIMIT_MIN = 10; export const LIMIT_MAX = 2000;
export function LimitInput({ value, onCommit }){
	const [v, setV] = React.useState(value);
	React.useEffect(()=>{ setV(value); }, [value]);
	const ok = (x)=>Number.isInteger(x) && x >= LIMIT_MIN && x <= LIMIT_MAX;
	const commit = ()=>{ const n = Math.round(Number(v)); const c = Number.isFinite(n) ? Math.max(LIMIT_MIN, Math.min(LIMIT_MAX, n)) : value; setV(c); if(c !== value){ onCommit(c); } };
	return <XQInputNumber value={v} onChange={(x)=>{ setV(x); if(ok(x) && x !== value){ onCommit(x); } }} onBlur={commit} onPressEnter={commit} aria-label={`至多几人（${LIMIT_MIN}–${LIMIT_MAX}）`} addonAfter="人" style={{ width: 116 }} />;
}

// 断语名:平时是标题字,点一下才变成输入框;回车 / 失焦存下,Esc 还原。
//   改名直接存在这一条上(不进命题、不改指纹:只改名不该让已锁定的结果作废、也不算「没存的改动」);导出命题文件时写进命题的 title。
//   输入法选字时的回车 / Esc 归输入法(isComposing / keyCode 229,同 useEscapeClose 的约定)。
export function TitleEdit({ value, onCommit, btnRef: outerRef }){
	const [editing, setEditing] = React.useState(false);
	const [text, setText] = React.useState(value);
	const innerRef = React.useRef(null);
	const btnRef = outerRef || innerRef;
	const doneRef = React.useRef(false);
	const finish = (commit)=>{
		if(doneRef.current){ return; }
		doneRef.current = true;
		const t = `${text}`.trim();
		if(commit && t && t !== value){ onCommit(t); }
		setEditing(false);
		setTimeout(()=>{ if(btnRef.current){ btnRef.current.focus(); } }, 0);
	};
	if(editing){
		return <XQInput autoFocus className="verify-title-input horosa-script-keep" value={text} onChange={(e)=>setText(e.target.value)} onBlur={()=>finish(true)}
			onKeyDown={(e)=>{ if(e.nativeEvent.isComposing || e.keyCode === 229){ return; } if(e.key === 'Enter'){ e.preventDefault(); finish(true); } else if(e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); finish(false); } }}
			aria-label="断语名" placeholder="给这条断语起个名" maxLength={120} />;
	}
	return (
		<h2 className="verify-title">
			<button ref={btnRef} type="button" className={`verify-title-btn${value ? '' : ' is-empty'}`} onClick={()=>{ doneRef.current = false; setText(value); setEditing(true); }} aria-label={value ? `断语名：「${value}」（点开修改）` : '断语名：还没起（点开修改）'}>
				{value ? <ClaimTitle title={value} /> : <span>给这条断语起个名</span>}<XQIcon name="edit" className="verify-title-pen" />
			</button>
		</h2>
	);
}
