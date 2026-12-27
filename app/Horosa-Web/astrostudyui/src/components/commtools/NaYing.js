// 纳音五行:六十甲子分六旬,两柱一音共三十格。指到哪格,右边说它是什么意思、是哪几年;能把当前命盘四柱标在格上。
import { useMemo, useRef, useState } from 'react';
import { NaYin, SixtyJiaZi } from '../../constants/ZWConst';
import { nayinPlain } from '../../data/plainGloss';
import { matchesUserQuery } from '../../utils/scriptMode';
import { Choices, CopyButton, GanZhi, ToolActions, UseChartButton, useKept } from './parts';
import { elementOf, PILLAR_KEYS, PILLAR_NAMES } from './calc/pillars';
import { cnPunct } from '../../utils/cnPunct';
import { useChartPillars } from './useChartPillars';

const PAIRS = SixtyJiaZi.filter((_, i)=>i % 2 === 0).map((gz, i)=>({ i, gz: [gz, SixtyJiaZi[i * 2 + 1]], name: NaYin[gz], el: elementOf(NaYin[gz].charAt(2)) }));
const EL_OPTIONS = [{ value: '', label: '全部' }].concat([['metal', '金'], ['wood', '木'], ['water', '水'], ['fire', '火'], ['earth', '土']].map(([value, label])=>({ value, label })));
// 离今年最近的几个这样的年份(公元 4 年甲子)
export function yearsOf(gz, now, n = 3){
	const idx = SixtyJiaZi.indexOf(gz);
	const last = now - ((((now - 4) % 60 + 60) % 60 - idx + 60) % 60);
	return Array.from({ length: n }, (_, k)=>last - (n - 2 - k) * 60);
}

export default function NaYing({ fields, seed }){
	const start = seed ? PAIRS.find((p)=>p.gz.indexOf(seed) >= 0) : null;
	const [pick, setPick] = useKept('nayin.pick', 0, start ? start.i : undefined);
	const [over, setOver] = useState(null);
	const [el, setEl] = useKept('nayin.el', '');
	const [q, setQ] = useState('');
	const chart = useChartPillars(fields);
	const grid = useRef(null);
	const query = q.trim();
	const hit = (p)=>(!el || p.el === el) && (!query || matchesUserQuery(p.name, query) || p.gz.some((g)=>matchesUserQuery(g, query)));
	const cur = PAIRS[over === null ? pick : over];
	const year = new Date().getFullYear();
	const tags = useMemo(()=>{
		const m = {};
		if(chart.pillars){ PILLAR_KEYS.forEach((k)=>{ const p = PAIRS.find((x)=>x.gz.indexOf(chart.pillars[k]) >= 0); if(p){ (m[p.i] = m[p.i] || []).push(k); } }); }
		return m;
	}, [chart.pillars]);
	const search = (v)=>{
		setQ(v);
		const s = v.trim();
		const p = s ? PAIRS.find((x)=>x.gz.some((g)=>matchesUserQuery(g, s)) || matchesUserQuery(x.name, s)) : null;
		if(p){ setPick(p.i); setOver(null); }
	};
	const move = (e)=>{
		const d = { ArrowDown: 1, ArrowUp: -1, ArrowRight: 5, ArrowLeft: -5 }[e.key];
		if(!d){ return; }
		e.preventDefault();
		const n = pick + d;
		if(PAIRS[n]){ setPick(n); setOver(null); const b = grid.current.querySelector(`[data-i="${n}"]`); if(b){ b.focus(); } }
	};
	const copyAll = ()=>PAIRS.map((p)=>`${p.gz.join(' ')}　${p.name}`).join('\n');
	const copyOne = ()=>`${cur.gz.join(' ')}　${cur.name}\n${cnPunct(nayinPlain(cur.name))}${chart.pillars ? `\n${PILLAR_KEYS.map((k)=>`${PILLAR_NAMES[k]} ${chart.pillars[k]} ${NaYin[chart.pillars[k]]}`).join('\n')}` : ''}`;
	return (
		<div className="ctl-nayin">
			<ToolActions>
				<UseChartButton fields={fields} onUse={chart.load} />
				<CopyButton text={copyOne} />
				<CopyButton text={copyAll} label="复制全表" />
			</ToolActions>
			<div className="ctl-bar">
				<input type="text" className="ctl-q" value={q} placeholder="输入干支或纳音名" aria-label="输入干支或纳音名" onChange={(e)=>search(e.target.value)} />
				<Choices label="五行" value={el} options={EL_OPTIONS} onChange={setEl} />
				{chart.note ? <span className="ctl-quiet">{chart.note}</span> : null}
			</div>
			<div className="ctl-split">
				<div className="ctl-nayin-grid" ref={grid} onKeyDown={move} onMouseLeave={()=>setOver(null)}>
					{PAIRS.map((p)=>(
						<button key={p.i} type="button" data-i={p.i} tabIndex={p.i === pick ? 0 : -1} aria-pressed={p.i === pick} className={hit(p) ? '' : 'is-dim'}
							onMouseEnter={()=>setOver(p.i)} onClick={()=>{ setPick(p.i); setOver(null); }}>
							<span className="ctl-nayin-gz"><span>{p.gz[0]}</span><span>{p.gz[1]}</span></span>
							<span className={`ctl-nayin-name ctl-el-${p.el}`}>{p.name}</span>
							{chart.pillars ? <span className="ctl-nayin-tag">{(tags[p.i] || []).map((k)=><i key={k}>{PILLAR_NAMES[k]}</i>)}</span> : null}
						</button>
					))}
				</div>
				<aside className="ctl-aside" aria-live="polite">
					<h3 className={`ctl-aside-title ctl-el-${cur.el}`}>{cur.name}</h3>
					<p className="ctl-aside-text">{cnPunct(nayinPlain(cur.name))}</p>
					<dl className="ctl-kv">
						{cur.gz.map((g)=><div key={g}><dt><GanZhi gz={g} /></dt><dd>{yearsOf(g, year).join(' · ')}</dd></div>)}
						{(tags[cur.i] || []).map((k)=><div key={k}><dt>{PILLAR_NAMES[k]}</dt><dd><GanZhi gz={chart.pillars[k]} /></dd></div>)}
					</dl>
				</aside>
			</div>
		</div>
	);
}
