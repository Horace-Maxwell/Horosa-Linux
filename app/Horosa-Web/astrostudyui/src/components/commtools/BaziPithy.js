// 八字规则:左边目录,中间口诀分栏铺开,右边当前命盘的四柱加三垣用得上哪几句;能搜。小工具抽屉与「辅助」页共用这一份。
import { useEffect, useMemo, useRef, useState } from 'react';
import request from '../../utils/request';
import * as Constants from '../../utils/constants';
import { XQSpin } from '../xq-ui';
import useBoxWidth from '../../utils/useBoxWidth';
// 「清浊」一节是《滴天髓》原文,英文界面保持原文(挂 EN_KEEP_CLASS);其余口诀照常翻译
import { EN_KEEP_CLASS, matchesUserQuery } from '../../utils/scriptMode';
import { pointerLocalRatio } from '../../utils/zoomDomain';
import { CopyButton, GanZhi, ToolActions, UseChartButton } from './parts';
import { elementOf } from './calc/pillars';
import { applies, countChars, pithySections } from './calc/pithy';
import { useChartPillars, useLiveChartPillars } from './useChartPillars';
import { isOnScreen, useOwnExport } from '../../utils/pageOwnExport';
import { pithyDoc } from './sheetExport';
import './commtools.less';

const COLS = [['year', '年柱'], ['month', '月柱'], ['day', '日柱'], ['time', '时柱'], ['tai', '胎元'], ['ming', '命宫'], ['shen', '身宫']];
const itemText = (x)=>(x.cells ? x.cells.join('，') : x.text);

export default function BaziPithy({ fields, fill }){
	const [pithy, setPithy] = useState(null);
	const [failed, setFailed] = useState(false);
	const [again, setAgain] = useState(0);
	const [q, setQ] = useState('');
	const [on, setOn] = useState('');
	const asked = useChartPillars(fields);
	const [askedBazi, setAskedBazi] = useState(null);
	const live = useLiveChartPillars(fields, !!fill);   // 辅助页上跟着当前命盘走;抽屉里点「用当前命盘」才对
	const bazi = fill ? live.bazi : askedBazi;
	const four = bazi && bazi.fourColumns;
	const counts = useMemo(()=>(four ? countChars(four) : null), [four]);
	const [box, w] = useBoxWidth();
	const list = useRef(null);
	useEffect(()=>{
		let cancelled = false;
		const load = async ()=>{
			const data = await request(`${Constants.ServerRoot}/common/pithy`, { body: '{}' }).catch(()=>null);
			if(cancelled){ return; }
			const res = data && data[Constants.ResultKey];
			setPithy((res && res.pithy) || null);
			setFailed(!res || !res.pithy);
		};
		load();
		return ()=>{ cancelled = true; };
	}, [again]);
	const all = useMemo(()=>pithySections(pithy), [pithy]);
	const query = q.trim();
	const shown = query ? all.map((s)=>({ ...s, items: s.items.filter((x)=>matchesUserQuery(`${s.title} ${x.head || ''} ${itemText(x)}`, query)) })).filter((s)=>s.items.length) : all;
	useEffect(()=>{ if(list.current){ list.current.scrollTop = 0; } setOn(''); }, [query]);
	const jump = (id)=>{
		const el = list.current.querySelector(`[data-sec="${id}"]`);
		if(el){
			const box = list.current.getBoundingClientRect();
			list.current.scrollTop += (el.getBoundingClientRect().top - box.top) * pointerLocalRatio(list.current, box).ky - 12;
			el.classList.remove('is-found'); void el.offsetWidth; el.classList.add('is-found');
		}
		setOn(id);
	};
	const fromChart = ()=>asked.load((c)=>setAskedBazi(c.bazi || null));
	const mine = counts ? all.filter((s)=>['gan', 'zhi', 'gan4'].indexOf(s.kind) >= 0).reduce((a, s)=>a.concat(s.items.filter((x)=>applies(s.kind, x.head, counts))), []) : [];
	useOwnExport('cntradition', (c)=>(fill && pithy && isOnScreen(list.current) ? pithyDoc(c, { sections: shown, columns: four ? COLS.filter(([k])=>four[k] && four[k].ganzi).map(([k, label])=>[label, four[k].ganzi]) : [], mine }) : null));
	const text = ()=>shown.map((s)=>`${s.title}\n${s.items.map(itemText).join('\n')}`).join('\n\n');
	if(!pithy){
		return <div data-horosa-i18n="commtools cntradition" className={`ctl-pithy-wait${fill ? ' is-fill' : ''}`}>{failed ? <p className="ctl-empty">没取到口诀。<button type="button" className="ctl-link" onClick={()=>{ setFailed(false); setAgain((n)=>n + 1); }}>再试一次</button></p> : <div className="ctl-busy"><XQSpin size="small" /></div>}</div>;
	}
	const groups = Array.from(new Set(shown.map((s)=>s.group)));
	const many = counts ? Object.keys(counts).filter((c)=>counts[c] >= 2).sort((a, b)=>counts[b] - counts[a]) : [];
	const mineBox = four || asked.note ? (
		<aside className="ctl-pithy-mine">
			{asked.note && !fill ? <p className="ctl-note">{asked.note}</p> : null}
			{four ? (
				<>
					<h4>四柱加三垣</h4>
					<dl>{COLS.filter(([k])=>four[k] && four[k].ganzi).map(([k, label])=><div key={k}><dt>{label}</dt><dd><GanZhi gz={four[k].ganzi} /></dd></div>)}</dl>
					{many.length ? <p className="ctl-pithy-many">{many.map((c)=><span key={c}><b className={`ctl-el-${elementOf(c)}`}>{c}</b>{`${counts[c]} 个`}</span>)}</p> : null}
					<h4>用得上的口诀</h4>
					{mine.length ? <ul>{mine.map((x)=><li key={x.text}><b className={`ctl-el-${elementOf(x.head)}`}>{x.head}</b><span>{x.text}</span></li>)}</ul> : <p className="ctl-quiet">没有哪个字出现三次</p>}
				</>
			) : null}
		</aside>
	) : null;
	const section = (s)=>(
		<section key={s.id} data-sec={s.id} className={`is-${s.kind}`}>
			<h3>{s.title}{s.sub ? <small>{s.sub}</small> : null}</h3>
			{s.kind === 'flip' ? (
				<table><tbody>{s.items.map((x, i)=><tr key={i} className={x.head ? '' : 'is-sum'}>{x.cells.map((c)=><td key={c}>{x.head ? <><span className={`ctl-el-${elementOf(x.head)}`}>{c.charAt(0)}</span>{c.slice(1)}</> : c}</td>)}</tr>)}</tbody></table>
			) : (
				<ul className={s.id === '清浊' ? EN_KEEP_CLASS : undefined}>{s.items.map((x, i)=><li key={i} className={counts && applies(s.kind, x.head, counts) ? 'is-mine' : ''}>{x.head ? <b className={`ctl-el-${elementOf(x.head)}`}>{x.head}</b> : null}<span>{x.text}</span></li>)}</ul>
			)}
		</section>
	);
	return (
		<div data-horosa-i18n="commtools cntradition" className={`ctl-pithy${fill ? ' is-fill' : ''}${w && w < 860 ? ' is-stack' : ''}`} ref={box}>
			<div className="ctl-pithy-bar">
				<input type="text" className="ctl-q" value={q} placeholder="搜口诀" aria-label="搜口诀" onChange={(e)=>setQ(e.target.value)} />
				<ToolActions>
					{fields && !fill ? <UseChartButton fields={fields} onUse={fromChart} /> : null}
					<CopyButton text={text} label={query ? '复制搜到的' : '复制全部'} />
				</ToolActions>
			</div>
			<div className={`ctl-pithy-cols${mineBox ? ' has-mine' : ''}`}>
				<nav className="ctl-pithy-nav" aria-label="目录">
					{groups.map((g)=>(
						<div key={g}><h4>{g}</h4>{shown.filter((s)=>s.group === g).map((s)=><button key={s.id} type="button" aria-current={on === s.id} onClick={()=>jump(s.id)}>{s.title}</button>)}</div>
					))}
				</nav>
				<div className="ctl-pithy-text" ref={list}>
					{groups.map((g)=><div key={g} className="ctl-pithy-group"><h2>{g}</h2><div>{shown.filter((s)=>s.group === g).map(section)}</div></div>)}
					{shown.length ? null : <p className="ctl-empty">没有搜到。</p>}
				</div>
				{mineBox}
			</div>
		</div>
	);
}
