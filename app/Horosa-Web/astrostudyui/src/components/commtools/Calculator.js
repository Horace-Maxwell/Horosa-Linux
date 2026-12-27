// 计算器:写算式,停手就算。同一个结果给出数字、度分秒、星座位置,以及能写回算式里的角度写法。
import { useEffect, useMemo, useRef, useState } from 'react';
import request from '../../utils/request';
import * as Constants from '../../utils/constants';
import { safeLocalStorageGet, safeLocalStorageSet } from '../../utils/safeStorage';
import { matchesUserQuery } from '../../utils/scriptMode';
import XQIcon from '../xq-icons';
import { Choices, CopyButton, ToolActions, useKept } from './parts';
import { dms360Text, dmsExpression, SIGNS, zodiacOf } from './calc/angle';
import { badVariable, binaryText, CATEGORIES, finiteValue, groupFormula, insertToken, showNumber } from './calc/formula';

const LIST_KEY = 'CalculatorFormula';
const WEEK_MS = 7 * 24 * 3600 * 1000;
const UNITS = [{ value: 'deg', label: '结果是度' }, { value: 'rad', label: '结果是弧度' }];
const EXAMPLES = [
	{ name: '度分秒化成度', expr: "(12*[deg] + 34*['] + 56*['']) * 180/pi", unit: 'deg' },
	{ name: '黄经 95 度的赤纬', expr: 'asin(sin(23.44*[deg]) * sin(95*[deg]))', unit: 'rad' },
	{ name: '一天走多少度', expr: '360 / 365.2422', unit: 'deg' },
	{ name: '解方程', expr: 'solve(x^2 - 2, x, 0, 2)', unit: 'deg' },
];

function useFormulaList(){
	const [list, setList] = useState(()=>{
		try{ const o = JSON.parse(safeLocalStorageGet(LIST_KEY) || 'null'); return o && Array.isArray(o.formula) && Date.now() - o.time < WEEK_MS ? o.formula : null; }catch(e){ return null; }
	});
	useEffect(()=>{
		if(list){ return undefined; }
		let cancelled = false;
		const load = async ()=>{
			const data = await request(`${Constants.ServerRoot}/calc/formula`, { body: '{}' }).catch(()=>null);
			if(cancelled){ return; }
			const res = data && data[Constants.ResultKey];
			if(!res || !Array.isArray(res.formula)){ return; }
			safeLocalStorageSet(LIST_KEY, JSON.stringify({ formula: res.formula, time: Date.now() }));
			setList(res.formula);
		};
		load();
		return ()=>{ cancelled = true; };
	}, [list]);
	return list;
}

export default function Calculator(){
	const [expr, setExpr] = useKept('calc.expr', EXAMPLES[0].expr);
	const [vars, setVars] = useKept('calc.vars', '');
	const [unit, setUnit] = useKept('calc.unit', 'deg');
	const [out, setOut] = useState({ value: null, state: 'idle' });
	const [cat, setCat] = useState('common');
	const [q, setQ] = useState('');
	const box = useRef(null);
	const calcSeq = useRef(0);
	const list = useFormulaList();
	const groups = useMemo(()=>groupFormula(list), [list]);
	const bad = badVariable(vars);

	const run = async ()=>{
		const mySeq = calcSeq.current + 1;
		calcSeq.current = mySeq;
		if(!expr.trim()){ setOut({ value: null, state: 'idle' }); return; }
		if(bad){ setOut({ value: null, state: 'vars' }); return; }
		setOut((o)=>({ ...o, state: 'busy' }));
		const data = await request(`${Constants.ServerRoot}/calc/calculate`, { body: JSON.stringify({ expression: expr.replace(/\n/g, ' '), vars: vars.trim() ? vars : null }), silent: true }).catch(()=>null);
		if(mySeq !== calcSeq.current){ return; }
		const res = data && data[Constants.ResultKey];
		const v = finiteValue(res && res.value);
		setOut(v === null ? { value: null, state: data ? 'bad' : 'down' } : { value: v, state: 'ok' });
	};
	const runRef = useRef(run);
	runRef.current = run;
	useEffect(()=>{ const t = setTimeout(()=>runRef.current(), 450); return ()=>clearTimeout(t); }, [expr, vars]);
	useEffect(()=>{ if(box.current){ box.current.focus({ preventScroll: true }); box.current.select(); } return ()=>{ calcSeq.current += 1; }; }, []);
	useEffect(()=>{ const el = box.current; if(el){ el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight + 1, 180)}px`; } }, [expr]);

	const put = (item)=>{
		const el = box.current;
		const s = el ? el.selectionStart : expr.length, e = el ? el.selectionEnd : expr.length;
		const r = insertToken(expr, s, e, item);
		setExpr(r.text);
		setTimeout(()=>{ if(el){ el.focus(); el.setSelectionRange(r.start, r.end); } }, 0);
	};
	const deg = out.value === null ? null : (unit === 'rad' ? out.value * 180 / Math.PI : out.value);
	const z = deg === null ? null : zodiacOf(deg);
	const signText = z ? `${SIGNS[z.sign]} ${z.text}` : '';
	const query = q.trim();
	const cats = CATEGORIES.filter(([k])=>groups[k] && groups[k].length);
	const rows = query ? cats.reduce((a, [k])=>a.concat(groups[k]), []).filter((x)=>matchesUserQuery(`${x.show} ${x.name} ${(x.also || []).join(' ')}`, query)).slice(0, 80) : (groups[cat] || []);
	const message = { idle: '', busy: '', vars: bad ? `变量「${bad}」写得不对，要写成 名=值，几个变量用逗号隔开。` : '', bad: '这条算式还算不出来，看看括号、函数名和变量。', down: '没算成，计算服务没有回应。' }[out.state];
	const text = ()=>[`${expr} = ${showNumber(out.value)}`, `度分秒 ${dms360Text(deg)}`, `黄道位置 ${signText}`].join('\n');
	return (
		<div className="ctl-calc">
			<ToolActions><CopyButton text={text} disabled={out.value === null} /></ToolActions>
			<div className="ctl-calc-line">
			<textarea ref={box} rows={1} className="ctl-calc-expr" value={expr} spellCheck={false} autoComplete="off" placeholder="写一条算式" aria-label="算式" onChange={(e)=>setExpr(e.target.value)}
				onKeyDown={(e)=>{ if(e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing){ e.preventDefault(); run(); } }} />
			{expr ? <button type="button" className="ctl-icon" aria-label="清空算式" title="清空算式" onClick={()=>{ setExpr(''); box.current.focus(); }}><XQIcon name="close" /></button> : null}
			</div>
			<div className="ctl-calc-tools">
				<div className="ctl-calc-egs" role="group" aria-label="例子"><span className="ctl-field-label">例子</span>{EXAMPLES.map((x)=><button key={x.name} type="button" className="ctl-link" onClick={()=>{ setExpr(x.expr); setUnit(x.unit); }}>{x.name}</button>)}</div>
				<Choices label="结果的单位" value={unit} options={UNITS} onChange={setUnit} />
			</div>
			<div className="ctl-calc-vars-row">
				<span className="ctl-field-label">变量</span>
				<textarea rows={Math.min(4, vars.split('\n').length)} className="ctl-calc-vars" value={vars} spellCheck={false} placeholder="x=1, y=2.5" aria-label="变量" onChange={(e)=>setVars(e.target.value)} />
				{vars ? <button type="button" className="ctl-link" onClick={()=>setVars('')}>清空变量</button> : null}
			</div>
			<div className="ctl-calc-out" aria-live="polite">
				<div>
					<div className="ctl-field-label">结果</div>
					<div className={`ctl-big${out.value === null ? ' ctl-calc-none' : ''}`}>{out.value === null ? '—' : showNumber(out.value)}</div>
					{message ? <p className="ctl-note">{message}</p> : null}
				</div>
				<dl className="ctl-kv">
					<div><dt>度分秒</dt><dd className="ctl-tnum">{deg === null ? '—' : dms360Text(deg)}</dd></div>
					<div><dt>黄道位置</dt><dd className="ctl-tnum">{signText || '—'}</dd></div>
					<div><dt>算式写法</dt><dd>{deg === null ? '—' : <code>{dmsExpression(deg)}</code>}</dd></div>
					<div><dt>二进制</dt><dd>{out.value === null ? '—' : <code>{binaryText(out.value)}</code>}</dd></div>
					<div><dt>十六进制</dt><dd>{out.value === null ? '—' : <code>{`${out.value < 0 ? '-' : ''}0x${Math.abs(out.value).toString(16)}`}</code>}</dd></div>
				</dl>
			</div>
			<div className="ctl-calc-lib">
				<div className="ctl-calc-cats" role="group" aria-label="记号分类">{cats.map(([k, name])=><button key={k} type="button" aria-pressed={!query && cat === k} onClick={()=>{ setQ(''); setCat(k); }}>{name}</button>)}</div>
				<div className="ctl-calc-list">
					<input type="text" className="ctl-q is-full" value={q} placeholder="搜函数、常数、单位" aria-label="搜函数、常数、单位" onChange={(e)=>setQ(e.target.value)} />
					<ul>{rows.map((x)=><li key={`${x.show}${x.name}`}><button type="button" title={x.also && x.also.length ? `也可以写 ${x.also.join('、')}` : undefined} onMouseDown={(e)=>e.preventDefault()} onClick={()=>put(x)}><code>{x.show}</code><span>{x.name}</span></button></li>)}</ul>
					{rows.length ? null : <p className="ctl-empty">没有搜到。</p>}
				</div>
			</div>
		</div>
	);
}
