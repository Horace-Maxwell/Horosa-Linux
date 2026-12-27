// 比名:一名一行,四格与三才横着比;点名字在右栏看它的解读。第一行是当前的名。
import React from 'react';
import { XQButton as Button, XQInput as Input } from '../xq-ui';
import { SCRIPT_KEEP_CLASS } from '../../utils/scriptMode';
import { labelCellStyle } from '../../utils/labelCell';
import { hanOnly, GE_LABEL } from './core/xingmingEngine';
import { gradeLabel } from './xingmingSnapshot';
import { SancaiEls, gradeClass } from './XingMingBoard';

const FOUR = ['ren', 'di', 'wai', 'zong'];

function Cells({ r }){
	if(!r.ok){ return <td colSpan={6} className="horosa-xingming-quiet">{r.reason === 'unknownChar' ? `查不到笔画：${(r.unknown || []).join('、')}` : '无法剖象'}</td>; }
	const bad = FOUR.filter((k)=>r.ge[k].grade !== 'ji').length;
	return (
		<>
			{FOUR.map((k)=><td key={k}><strong className={gradeClass(r.ge[k].grade)}>{r.ge[k].value}</strong><span className={gradeClass(r.ge[k].grade)}>{gradeLabel(r.ge[k].grade)}</span></td>)}
			<td className="is-sancai">
				<SancaiEls sc={r.sancai} />
				<span><span>{r.sancai.upper.name}</span> <b className={gradeClass(r.sancai.upper.grade)}>{gradeLabel(r.sancai.upper.grade)}</b></span>
				<span><span>{r.sancai.lower.name}</span> <b className={gradeClass(r.sancai.lower.grade)}>{gradeLabel(r.sancai.lower.grade)}</b></span>
			</td>
			<td><b className={bad ? 'is-xiong' : 'is-ji'}>{bad ? `不吉 ${bad}` : '全吉'}</b></td>
		</>
	);
}

export default function BimingTable({ surname, rows, draft, preview, note, onDraft, onAdd, onRemove, onPreview, onQiming }){
	const ready = !!hanOnly(draft);
	const add = ()=>{ if(ready){ onAdd(draft); } };
	return (
		<div className="horosa-xingming-compare">
			<div className="horosa-xingming-add">
				<b className={SCRIPT_KEEP_CLASS}>{surname}</b>
				<Input value={draft} maxLength={4} placeholder="名" aria-label="候选的名，不含姓" onChange={(e)=>onDraft(e.target.value)} onPressEnter={(e)=>{ if(!(e.nativeEvent && e.nativeEvent.isComposing)){ add(); } }} />
				<Button disabled={!ready} onClick={add}>加入比名</Button>
			</div>
			<div className="horosa-xingming-cmp-scroll"><table className="horosa-xingming-cmp">
				<thead><tr><th scope="col" style={labelCellStyle('姓名')}>姓名</th>{FOUR.map((k)=><th scope="col" key={k}>{GE_LABEL[k]}</th>)}<th scope="col" className="is-sancai" style={labelCellStyle('三才')}>三才</th><th scope="col" style={labelCellStyle('四格')}>四格</th><th aria-label="移除" /></tr></thead>
				<tbody>
					{rows.map((c)=>{
						const on = c.current ? !preview : preview === c.given;
						return (
							<tr key={`${c.current ? 'cur' : 'cand'}-${c.given}`} className={on ? 'is-preview' : undefined}>
								<th scope="row">
									<button type="button" className={`horosa-xingming-cmp-name ${SCRIPT_KEEP_CLASS}`} aria-pressed={on} onClick={()=>onPreview(c.current ? '' : c.given)}>{`${surname}${c.given}`}</button>
									{c.current ? <small>当前</small> : null}
								</th>
								<Cells r={c.r} />
								<td className="is-act">{c.current ? null : <Button size="small" className="horosa-xingming-cmp-remove" aria-label={`移除 ${c.given}`} onClick={()=>onRemove(c.given)}>移除</Button>}</td>
							</tr>
						);
					})}
				</tbody>
			</table></div>
			{rows.length < 2 ? <p className="horosa-xingming-prompt"><span>还没有别的名字可比</span><button type="button" className="xq-text-action" onClick={onQiming}>去起几个</button></p> : null}
			{note ? <p className="horosa-xingming-quiet">{note}</p> : null}
		</div>
	);
}
