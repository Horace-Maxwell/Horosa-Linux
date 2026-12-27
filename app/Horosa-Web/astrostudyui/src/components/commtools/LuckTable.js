// 大运概略:一列一步大运,下面十格是十个流年;指到哪格,下面一行写它的值年星宿与各柱落在哪颗串宫星。
import { useState } from 'react';
import DateTime from '../comp/DateTime';
import { baziAgeText } from '../cntradition/baziAgeText';
import { birthMonthDayFromBazi, resolveStarCharger } from '../cntradition/starChargerLazy';
import { addDisplayYears } from '../../utils/dateStrSafe';
import { baziFlowYearOfDate } from '../../utils/baziLunarLocal';
import { EN_KEEP_CLASS } from '../../utils/scriptMode';
import { GanZhi } from './parts';
import { starIndex } from './calc/gong12';
import { useGong12 } from './useGong12';

const COLS = [['mainDirect', '大运'], ['year', '年柱'], ['month', '月柱'], ['day', '日柱'], ['time', '时柱'], ['tai', '胎元'], ['ming', '命宫'], ['shen', '身宫']];
const shortYear = (y)=>(Number(y) < 0 ? `前 ${-Number(y)}` : `${y}`);
const longYear = (y)=>(Number(y) < 0 ? `公元前 ${-Number(y)} 年` : `${y} 年`);
const gzOf = (x)=>`${(x && x.ganzi) || ''}`;

export default function LuckTable({ bazi, ageStyle = 'nominal' }){
	const [over, setOver] = useState(null);
	const gong = useGong12();
	const dirs = (bazi && bazi.direction) || [];
	if(!dirs.length){ return null; }
	const now = baziFlowYearOfDate(DateTime.wallClockForChart('+08:00'), '+08:00');   // 流年立春换年:元旦到立春之间仍是上一年
	const four = (bazi && bazi.fourColumns) || {};
	const yearOf = (d, i)=>addDisplayYears(d.startYear, i);
	const here = dirs.findIndex((d)=>now >= Number(d.startYear) && now <= Number(yearOf(d, 9)));
	const cur = over || (here >= 0 ? [here, now - Number(dirs[here].startYear)] : [0, 0]);
	const dir = dirs[cur[0]] || dirs[0], sub = cur[1] >= 0 ? ((dir.subDirect || [])[cur[1]] || {}) : null;
	const bmd = birthMonthDayFromBazi(bazi);
	const y = sub ? yearOf(dir, cur[1]) : null;
	const star = sub ? resolveStarCharger(sub.starCharger, sub.year != null ? sub.year : y, bmd.month, bmd.day) : {};
	const song = `${(star && star.event) || ''}`.replace(/^[吉凶]宿。/, '');   // 吉凶已写在星宿名后面
	const base = (sub ? gzOf(sub) : gzOf(dir.mainDirect)).charAt(1);   // 流年以年支为太岁,大运以运支为太岁
	const names = gong.data ? gong.data.starSu.map((s)=>s.name) : null;
	const rows = names && base ? COLS.map(([k, label])=>{ const gz = k === 'mainDirect' ? gzOf(dir.mainDirect) : gzOf(four[k]); return gz.length === 2 ? [label, names[starIndex(base, gz.charAt(0))], names[starIndex(base, gz.charAt(1))]] : null; }).filter(Boolean) : [];
	const cell = (i, j)=>({ onMouseEnter: ()=>setOver([i, j]), onFocus: ()=>setOver([i, j]), onClick: ()=>setOver([i, j]), 'aria-pressed': cur[0] === i && cur[1] === j });
	return (
		<div className="ctl-luck">
			<div className="ctl-luck-scroll">
				<div className="ctl-luck-grid" style={{ gridTemplateColumns: `repeat(${dirs.length}, minmax(64px, 1fr))` }} onMouseLeave={()=>setOver(null)}>
					{dirs.map((d, i)=>(
						<div key={i} className={`ctl-luck-col${i === here ? ' is-now' : ''}`}>
							<button type="button" className="ctl-luck-head" {...cell(i, -1)}><small>{baziAgeText(d.age, ageStyle)}</small><GanZhi gz={gzOf(d.mainDirect)} /><small className="ctl-tnum">{shortYear(d.startYear)}</small></button>
							{(d.subDirect || []).map((s, j)=><button key={j} type="button" className={`ctl-luck-year${Number(yearOf(d, j)) === now ? ' is-now' : ''}`} {...cell(i, j)}>{gzOf(s)}</button>)}
						</div>
					))}
				</div>
			</div>
			<div className="ctl-luck-note" aria-live="polite">
				<h4>{sub ? longYear(y) : '这步大运'}<GanZhi gz={sub ? gzOf(sub) : gzOf(dir.mainDirect)} /><span>{baziAgeText(sub ? Number(dir.age) + cur[1] : dir.age, ageStyle)}</span></h4>
				{star && star.name ? <p><b>值年星宿 <span data-horosa-i18n="xiu">{star.name}</span>{star.luck ? <em>{star.luck}</em> : null}</b>{song ? <span className={EN_KEEP_CLASS}>{song}</span> : null}</p> : null}
				{rows.length ? <dl className="ctl-luck-gong">{rows.map(([l, a, b])=><div key={l}><dt>{l}</dt><dd>{a}<i>·</i>{b}</dd></div>)}</dl> : null}
			</div>
		</div>
	);
}
