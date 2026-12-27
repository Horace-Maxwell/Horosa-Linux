// 十二串宫:太岁定在哪个支(或天干所通的支),十二颗星就顺着往下排。左边盘面每格写两家的星名,右边十二颗星两家的说法并排;
// 点盘上一格或表里一行,两边一起亮。小工具抽屉与「辅助」页共用这一份,窄时上下叠。
import { useEffect, useRef, useState } from 'react';
import { XQSpin } from '../xq-ui';
import useBoxWidth from '../../utils/useBoxWidth';
import { CopyButton, GanZhi, ToolActions, UseChartButton, useKept } from './parts';
import { branchOf, GAN10, GAN_TONG_ZHI, starIndex, ZHI12 } from './calc/gong12';
import { branchOfToday, elementOf, PILLAR_KEYS, PILLAR_NAMES } from './calc/pillars';
import { cnPunct } from '../../utils/cnPunct';
import { labelCellStyle } from '../../utils/labelCell';
import { pressable } from '../../utils/pressable';
import { splitEvent } from './calc/punct';
import { useChartPillars, useLiveChartPillars } from './useChartPillars';
import { useGong12 } from './useGong12';
import { isOnScreen, useOwnExport } from '../../utils/pageOwnExport';
import { gong12Doc } from './sheetExport';
import './commtools.less';

// 盘式排法:巳午未申在上,寅丑子亥在下,与传统地支盘同向
const CELL = { 巳: [1, 1], 午: [1, 2], 未: [1, 3], 申: [1, 4], 辰: [2, 1], 酉: [2, 4], 卯: [3, 1], 戌: [3, 4], 寅: [4, 1], 丑: [4, 2], 子: [4, 3], 亥: [4, 4] };

// 一颗星的断语;括号里的解释另起一行
function EventText({ text }){
	const { say, note } = splitEvent(text);
	return <><p>{say}</p>{note ? <p className="ctl-gong-note">{`解：${note}`}</p> : null}</>;
}

export default function CuanGong12({ fields, fill }){
	const [thisBranch] = useState(()=>branchOfToday());   // 立春换年:立春前还是去年那一支
	const [base, setBase] = useKept('gong.base', ()=>thisBranch);
	const [pick, setPick] = useState(null);
	const [over, setOver] = useState(null);
	const { data, failed, retry } = useGong12();
	const asked = useChartPillars(fields);
	const live = useLiveChartPillars(fields, !!fill);   // 辅助页上当前命盘的四柱直接标在盘上;抽屉里点「用当前命盘」才标
	const chart = fill ? live : asked;
	const [box, w] = useBoxWidth();
	const table = useRef(null);
	useOwnExport('cntradition', (c)=>(fill && data && isOnScreen(table.current) ? gong12Doc(c, { base, data, pillars: chart.pillars }) : null));
	const chosen = pick || base;
	useEffect(()=>{
		const row = pick && table.current && table.current.querySelector('tr.is-on');
		if(row && row.scrollIntoView){ row.scrollIntoView({ block: 'nearest' }); }
	}, [pick]);
	if(!data){
		return <div data-horosa-i18n="commtools cntradition" className={`ctl-gong${fill ? ' is-fill' : ''}`}>{failed ? <p className="ctl-empty">没取到十二串宫。<button type="button" className="ctl-link" onClick={retry}>再试一次</button></p> : <div className="ctl-busy"><XQSpin size="small" /></div>}</div>;
	}
	const at = (c)=>starIndex(base, c);
	const lit = at(over || chosen);
	const marks = {};
	if(chart.pillars){ PILLAR_KEYS.forEach((k)=>chart.pillars[k].split('').forEach((c)=>{ (marks[c] = marks[c] || []).push(k); })); }
	const cell = (c, extra)=>{
		const i = at(c);
		return (
			<button key={c} type="button" {...extra} className={[branchOf(base) === c ? 'is-base' : '', i === lit ? 'is-lit' : ''].filter(Boolean).join(' ')} aria-pressed={chosen === c}
				onMouseEnter={()=>setOver(c)} onFocus={()=>setOver(c)} onBlur={()=>setOver(null)} onClick={()=>setPick(c)}>
				<b className={`ctl-el-${elementOf(c)}`}>{c}</b><span>{data.starSu[i].name}</span><span className="is-jin">{data.stars[i].name}</span>
				{chart.pillars ? <span className="ctl-gong-tag">{(marks[c] || []).map((k)=><i key={k}>{PILLAR_NAMES[k]}</i>)}</span> : null}
			</button>
		);
	};
	const setTaiSui = (c)=>{ setBase(c); setPick(null); setOver(null); };
	const text = ()=>[`太岁在${base}　苏国圣　金镖门`].concat(ZHI12.concat(GAN10).map((z)=>`${z}　${data.starSu[at(z)].name}　${data.stars[at(z)].name}`)).join('\n');
	const types = data.starTypeSu || {};
	const say = (s)=><td><b>{s.name}</b><EventText text={s.event} />{s.mind ? <p className="ctl-quiet">{`性情：${s.mind}`}</p> : null}</td>;
	return (
		<div data-horosa-i18n="commtools cntradition" className={`ctl-gong${fill ? ' is-fill' : ''}${w && w < 860 ? ' is-stack' : ''}`} ref={box}>
			<div className="ctl-gong-base">
				<span className="ctl-field-label">太岁在</span>
				<div className="ctl-gong-picks" role="group" aria-label="太岁在哪一支">{ZHI12.map((z)=><button key={z} type="button" className={`ctl-el-${elementOf(z)}`} aria-pressed={base === z} onClick={()=>setTaiSui(z)}>{z}</button>)}</div>
				<div className="ctl-gong-picks is-gan" role="group" aria-label="太岁在哪一干">{GAN10.map((g)=><button key={g} type="button" className={`ctl-el-${elementOf(g)}`} aria-pressed={base === g} onClick={()=>setTaiSui(g)}>{g}</button>)}</div>
				<button type="button" className="ctl-link" onClick={()=>setTaiSui(thisBranch)}>{`今年 ${thisBranch}`}</button>
				{asked.note && !fill ? <span className="ctl-quiet">{asked.note}</span> : null}
				<ToolActions>
					{fields && !fill ? <UseChartButton fields={fields} onUse={()=>asked.load()} /> : null}
					<CopyButton text={text} label="复制这张表" />
				</ToolActions>
			</div>
			<div className="ctl-gong-cols">
				<div className="ctl-gong-left" onMouseLeave={()=>setOver(null)}>
					<div className="ctl-gong-board">
						{ZHI12.map((z)=>cell(z, { style: { gridRow: CELL[z][0], gridColumn: CELL[z][1] } }))}
						<div className="ctl-gong-center"><small>太岁</small><GanZhi gz={base} />{GAN_TONG_ZHI[base] ? <small>{`通${GAN_TONG_ZHI[base]}`}</small> : null}<p><span>苏国圣</span><span className="is-jin">金镖门</span></p></div>
					</div>
					<div className="ctl-gong-gans">{GAN10.map((g)=>cell(g))}</div>
					{Object.keys(types).length ? (
						<section className="ctl-gong-types">
							<h3>看什么事，找哪颗星</h3>
							<dl>{Object.keys(types).map((k)=><div key={k}><dt>{k}</dt><dd>{cnPunct(types[k])}</dd></div>)}</dl>
						</section>
					) : null}
				</div>
				<div className="ctl-gong-right" ref={table}>
					<table>
						<thead><tr><th scope="col" style={labelCellStyle('落在')}>落在</th><th scope="col" style={labelCellStyle('苏国圣')}>苏国圣</th><th scope="col" style={labelCellStyle('金镖门')}>金镖门</th></tr></thead>
						<tbody>
							{data.starSu.map((s, i)=>{
								const zhi = ZHI12.find((z)=>at(z) === i), gans = GAN10.filter((g)=>at(g) === i);
								return (
									<tr key={i} className={i === lit ? 'is-on' : ''} {...pressable(()=>setPick(zhi), { role: false })}>
										<th scope="row"><b className={`ctl-el-${elementOf(zhi)}`}>{zhi}</b>{gans.map((g)=><span key={g} className={`ctl-el-${elementOf(g)}`}>{g}</span>)}</th>
										{say(s)}{say(data.stars[i])}
									</tr>
								);
							})}
						</tbody>
					</table>
				</div>
			</div>
		</div>
	);
}
