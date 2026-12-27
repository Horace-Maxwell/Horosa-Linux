// 整张盘:哪里是哪里。不用户型图也能看 —— 一圈圈自外而内:度数、二十四山、方位、卦与数、气位水位(或家里人);
// 点一方,旁边写这一方是什么、宜放什么、图上放了哪些。纳气与八卦两法共用一张盘,只换里圈。
import React from 'react';
import { XQSegmented } from '../../xq-ui';
import { useUiScriptMode, useUiEnglish } from '../../../utils/uiEnglish';
import { SHAN_ORDER, SHAN_CENTER_DEG } from '../fengshuiData';
import { SECTORS, WIND_NUMS, MARKER_TYPES } from '../engine/constants';
import { GUA_8 } from '../baguaData';
import { PALACE_FAMILY } from '../naqiRules';
import { ORIENTS, useStageBox } from './BoardStage';
import { card, row } from './reading';

const S = 720, C = S / 2;
const R = { tick: 318, shan: 300, dir: 258, gua: 204, kind: 156, core: 104 };
const RAD = Math.PI / 180;
const at = (r, deg)=>[C + r * Math.sin(deg * RAD), C - r * Math.cos(deg * RAD)];
const p2 = (p)=>`${p[0].toFixed(2)} ${p[1].toFixed(2)}`;
export const ringPath = (ro, ri, a, b)=>`M${p2(at(ri, a))}L${p2(at(ro, a))}A${ro} ${ro} 0 0 1 ${p2(at(ro, b))}L${p2(at(ri, b))}A${ri} ${ri} 0 0 0 ${p2(at(ri, a))}Z`;
const dirOf = (s)=>s.name.replace(/\(.\)/, '');
const guaOf = (s)=>GUA_8.find((g)=>s.name.indexOf(`(${g.gua})`) >= 0);
const ABBR = { 北: 'N', 东北: 'NE', 东: 'E', 东南: 'SE', 南: 'S', 西南: 'SW', 西: 'W', 西北: 'NW' };   // 英文盘上只写缩写,全名在旁边
const KIN = { 父: 'Father', 母: 'Mother', 长子: 'Eldest Son', 长女: 'Eldest Daughter', 次子: 'Second Son', 次女: 'Second Daughter', 三子: 'Third Son', 三女: 'Third Daughter' };   // 英文盘上按词分两行,一行写会压到分格线
const deg1 = (n)=>`${Number.isInteger(n) ? n : n.toFixed(1)}°`;
const names = (cat)=>MARKER_TYPES.filter((t)=>t.category === cat).map((t)=>t.label).join('、');

// 盘面朝向:哪个度数在上
export const topDeg = (orient, xiangDeg)=>(orient === 'north' ? 0 : (orient === 'xiang' ? xiangDeg : 180));

export function sectorFacts(num, { naqi, reversed }){
	const s = SECTORS.find((x)=>x.num === num);
	if(!s){ return null; }
	const g = guaOf(s), wind = WIND_NUMS.has(num) !== !!reversed;
	const shan = SHAN_ORDER.filter((x)=>{ const d = SHAN_CENTER_DEG[x]; return s.start > s.end ? d > s.start || d < s.end : d > s.start && d < s.end; });
	return { num, dir: dirOf(s), gua: g.gua, xing: g.xing, wuxing: g.wuxing, family: g.family, from: s.start, to: s.end, shan, wind, naqi };
}

function Facts({ num, naqi, reversed, vm }){
	const x = sectorFacts(num, { naqi, reversed });
	const here = naqi ? ((vm.naqi && vm.naqi.markers) || []).filter((m)=>m.sector && m.sector.num === num)
		: ((vm.bagua && vm.bagua.members) || []).concat((vm.bagua && vm.bagua.features) || []).filter((m)=>(m.roomGua || m.gua) === x.gua);
	return card(`${x.dir}方`, <>
		{row('卦', `${x.gua}为${x.xing}，五行属${x.wuxing}`)}
		{row('数', `${x.num}`)}
		{row('度数', `${deg1(x.from)} 到 ${deg1(x.to)}`)}
		{row('三山', x.shan.join('、'))}
		{naqi ? row(x.wind ? '气位宜放' : '水位宜放', names(x.wind ? 'wind' : 'water')) : null}
		{row('家里人', naqi ? PALACE_FAMILY[num] : x.family)}
		{here.length ? row('图上有', here.map((m)=>m.label || m.role).join('、')) : null}
	</>);
}

export default function WholeDisc({ vm, view, orient, onOrient }){
	const naqi = vm.techMode !== 'bagua', reversed = vm.periodMode === 'reversed';
	useUiScriptMode();
	const en = useUiEnglish();
	const [ref, box] = useStageBox();
	const [num, setNum] = React.useState(0);
	const top = topDeg(orient, view.xiangDeg);
	const on = (deg)=>deg - top;
	const wide = box.w > 540;   // 盘(至少 300)在左、说明在右,放得下就并排
	const size = Math.max(300, Math.min(680, Math.min(box.w - (wide ? 236 : 0), box.h) || 480));
	// 方位与家里人是说明字:日文界面照日文说法写(南西、次男),卦名山名只换字形
	const text = (r, deg, t, cls, key, prose)=>{ const p = at(r, on(deg)); return <text key={key || t} data-horosa-prose={prose ? '' : undefined} x={p[0]} y={p[1]} dy="0.36em" textAnchor="middle" className={cls}>{t}</text>; };
	const ticks = [];
	for(let d = 0; d < 360; d += 5){ const long = d % 15 === 0; ticks.push(`M${p2(at(R.tick, on(d)))}L${p2(at(R.tick + (long ? 12 : 7), on(d)))}`); }
	return (
		<div className="fsd-whole">
			<div className="fsd-whole-scroll" ref={ref}><div className={`fsd-whole-in${wide ? ' is-wide' : ''}`}>
				<svg className={`fsd-disc${num ? ' has-pick' : ''}`} viewBox={`0 0 ${S} ${S}`} width={size} height={size} role="group" aria-label={naqi ? '纳气盘，八方各是什么' : '八卦方位盘，八方各是什么'}>
					<circle cx={C} cy={C} r={R.tick} className="fsd-disc-ground" />
					<path d={ticks.join('')} className="fsd-disc-tick" />
					{[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((d)=>text(R.tick + 26, d, `${d}`, 'fsd-disc-deg', `d${d}`))}
					{SHAN_ORDER.map((s)=>{
						const d = SHAN_CENTER_DEG[s], role = s === view.zuo ? ' is-zuo' : (s === view.xiang ? ' is-xiang' : '');
						return <g key={s} className={`fsd-disc-shan${role}`}><path d={ringPath(R.tick, R.dir + 22, on(d - 7.5), on(d + 7.5))} />{text(R.shan - 2, d, s)}</g>;
					})}
					{SECTORS.map((s)=>{
						const a = s.start, b = s.end < s.start ? s.end + 360 : s.end, mid = (a + b) / 2, g = guaOf(s);
						const wind = WIND_NUMS.has(s.num) !== reversed;
						const flat = en && Math.abs(Math.sin(on(mid) * RAD)) > 0.9, kp = at(flat ? 180 : R.kind - 8, on(mid));   // 英文左右两方横着排不下:那一行放到数的下面
						const pick = ()=>setNum(num === s.num ? 0 : s.num);
						return (
							<g key={s.num} className={`fsd-disc-part${naqi ? (wind ? ' is-wind' : ' is-water') : (g.sex === 'M' ? ' is-yang' : ' is-yin')}${num === s.num ? ' is-on' : ''}`} role="button" tabIndex={0} aria-pressed={num === s.num} aria-label={`${dirOf(s)} ${g.gua}`}
								onClick={pick} onKeyDown={(e)=>{ if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); pick(); } }}>
								<path d={ringPath(R.dir + 22, R.core, on(a), on(b))} />
								{text(R.dir - 2, mid, en ? ABBR[dirOf(s)] : dirOf(s), 'fsd-disc-dir', '', true)}
								{text(R.gua, mid, en ? `${s.num}` : `${g.gua}${s.num}`, 'fsd-disc-gua')}
								{en && !naqi ? KIN[g.family].split(' ').map((w, k, all)=>(
									<text key={w} x={kp[0]} y={kp[1] + (flat ? 38 : 0) + (k - (all.length - 1) / 2) * 17} dy="0.36em" textAnchor="middle" className="fsd-disc-kind">{w}</text>
								)) : <text data-horosa-prose="" x={kp[0]} y={kp[1] + (flat ? 32 : 0)} dy="0.36em" textAnchor="middle" className="fsd-disc-kind">{naqi ? (en ? (wind ? 'Qi' : 'Water') : (wind ? '气位' : '水位')) : g.family}</text>}
							</g>
						);
					})}
					<circle cx={C} cy={C} r={R.core} className="fsd-disc-core" />
					<text data-horosa-prose="" x={C} y={C - 12} dy="0.36em" textAnchor="middle" className="fsd-disc-title">{naqi ? '纳气盘' : '八卦盘'}</text>
					<text data-horosa-prose="" x={C} y={C + 18} dy="0.36em" textAnchor="middle" className="fsd-disc-sub">{naqi ? (reversed ? '2044–2124' : '1964–2044') : view.text}</text>
				</svg>
				<div className="fsd-whole-side">
						{num ? <Facts num={num} naqi={naqi} reversed={reversed} vm={vm} /> : card(naqi ? '气位与水位' : '八方与家里人', <>
							{naqi ? <>{row('气位宜放', names('wind'))}{row('水位宜放', names('water'))}</>
								: SECTORS.map((s)=>{ const g = guaOf(s); return row(dirOf(s), `${g.gua}，${g.family}`, '', `w-${s.num}`); })}
						</>)}
				</div>
			</div></div>
			<div className="fsd-whole-bar"><XQSegmented aria-label="盘的朝向" value={orient} options={ORIENTS} onChange={(e)=>onOrient(e.target.value)} /></div>
		</div>
	);
}
