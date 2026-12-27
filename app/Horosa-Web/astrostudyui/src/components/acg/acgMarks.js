// 占星地图 · 面板里的小图形:图符、线样、罗盘指针、四阶段、固定星、附加角、影响带。颜色由调用方给,或跟着文字(currentColor)。
import * as AstroConst from '../../constants/AstroConst';
import * as AstroText from '../../constants/AstroText';
import { signElementInk } from '../../utils/signElementInk';
import { XQPopover } from '../xq-ui';
import XQIcon from '../xq-icons';

export const glyphOf = (key)=>(AstroText.AstroMsg && AstroText.AstroMsg[key]) || '';

// 一颗星 / 一条轴 / 一个星座的图符:各占各的格子,挨着写也不会叠在一起。四轴的图符是细长的小字,画大一档
const AXIS = [AstroConst.ASC, AstroConst.DESC, AstroConst.MC, AstroConst.IC];
export function Glyph({ of, color }){
	return <span className={`acg-glyph${AXIS.indexOf(of) >= 0 ? ' is-axis' : ''}`} style={{ fontFamily: AstroConst.AstroFont, color }} aria-hidden="true">{glyphOf(of)}</span>;
}

// 线样:与图上那条线同色、同粗细、同虚实
export function LineMark({ color = 'currentColor', width = 1.6, dash, long = 30 }){
	return <svg className="acg-mark" width={long} height="10" viewBox={`0 0 ${long} 10`} aria-hidden="true"><line x1="1.5" y1="5" x2={long - 1.5} y2="5" stroke={color} strokeWidth={width} strokeDasharray={dash || undefined} strokeLinecap="round" /></svg>;
}

// 黄经 → 星座图符(元素色)+ 度数
const SIGNS = AstroConst.LIST_SIGNS;
const SIGN_CN = ['白羊', '金牛', '双子', '巨蟹', '狮子', '处女', '天秤', '天蝎', '射手', '摩羯', '水瓶', '双鱼'];
export function SignDegree({ lon }){
	const l = ((lon % 360) + 360) % 360, i = Math.floor(l / 30), ink = signElementInk(SIGNS[i]);
	return <span className="acg-sign"><Glyph of={SIGNS[i]} color={ink} /><span style={{ color: ink }}>{SIGN_CN[i]}</span> <span className="acg-num">{(l % 30).toFixed(1)}°</span></span>;
}

// 罗盘指针:上北右东,指着这颗星的方位(az 没有 = 只画盘)
export function CompassMark({ az, color }){
	const has = typeof az === 'number' && Number.isFinite(az);
	return (
		<svg className="acg-mark" width="30" height="30" viewBox="-15 -15 30 30" aria-hidden="true">
			<circle r="12.5" fill="none" stroke="var(--horosa-muted)" strokeWidth="0.8" />
			{[0, 90, 180, 270].map((d)=><line key={d} y1={d ? -12.5 : -14.5} y2={d ? -10 : -9.5} transform={`rotate(${d})`} stroke="var(--horosa-muted)" strokeWidth={d ? 1 : 1.8} strokeLinecap="round" />)}
			{has ? <g transform={`rotate(${az})`}><path d="M0,-9.5 L3.4,-2.6 L0,-4.4 L-3.4,-2.6 Z" fill={color} stroke={color} strokeWidth="0.8" strokeLinejoin="round" /><line y1="-3.6" y2="8" stroke={color} strokeWidth="1.6" strokeLinecap="round" /></g> : null}
		</svg>
	);
}

// 四阶段:地平一横,半圆是星走的路,圆点是走到哪一步(左升右落,上中天下中天)
const STAGE_AT = { rise: [-10, 0], culminate: [0, -10], set: [10, 0], lowerculminate: [0, 10] };
export function StageMark({ stage }){
	const at = STAGE_AT[stage] || [0, 0];
	return (
		<svg className="acg-mark" width="34" height="30" viewBox="-17 -15 34 30" aria-hidden="true">
			<line x1="-16" x2="16" stroke="var(--horosa-muted)" strokeWidth="1" />
			<path d="M-10,0 A10,10 0 0 1 10,0" fill="none" stroke="currentColor" strokeWidth="1.3" />
			<path d="M10,0 A10,10 0 0 1 -10,0" fill="none" stroke="currentColor" strokeWidth="1.3" strokeDasharray="2,3" />
			<circle cx={at[0]} cy={at[1]} r="3.6" fill="currentColor" stroke="var(--horosa-surface-solid)" strokeWidth="1.4" />
		</svg>
	);
}

// 固定星:四芒星,越亮的画得越大(视星等取自本库星历的恒星表)
const STAR_MAG = {
	天狼: -1.46, 老人: -0.74, 大角: -0.05, 织女一: 0.03, 五车二: 0.08, 参宿七: 0.13, 南河三: 0.37, 参宿四: 0.42, 河鼓二: 0.76,
	毕宿五: 0.86, 心宿二: 0.91, 角宿一: 0.97, 北河三: 1.14, 北落师门: 1.16, 天津四: 1.25, 轩辕十四: 1.4, 大陵五: 2.12, 昴宿六: 2.87,
};
export function StarMark({ star, color }){
	const m = STAR_MAG[star], k = (typeof m === 'number' ? 11.6 - 2 * m : 9) / 8;
	return <svg className="acg-mark" width="30" height="30" viewBox="-15 -15 30 30" aria-hidden="true"><path d="M0,-8 L1.7,-1.7 L8,0 L1.7,1.7 L0,8 L-1.7,1.7 L-8,0 L-1.7,-1.7 Z" transform={`scale(${k.toFixed(3)})`} fill={color} /></svg>;
}

// 附加角在盘上的位置:左边是东(上升一侧),横线是地平。宿命点在西、反宿命点在它正对面,东点正落在东边地平上,
// 宫尖是十二条辐线里的一条,映点是隔着竖轴照镜子的两点,超界是越出南北回归线那两道横线
const FIGURE = {
	vertex: ()=><><line x1="-8.2" y1="-3.7" x2="8.2" y2="3.7" strokeDasharray="2,2" /><circle cx="8.2" cy="3.7" r="3.2" fill="currentColor" stroke="none" /></>,
	antivertex: ()=><><line x1="-8.2" y1="-3.7" x2="8.2" y2="3.7" strokeDasharray="2,2" /><circle cx="-8.2" cy="-3.7" r="3.2" fill="currentColor" stroke="none" /></>,
	eastpoint: ()=><><line x1="-9" x2="9" /><circle cx="-9" r="3.2" fill="currentColor" stroke="none" /></>,
	cusp: ()=><>{[0, 30, 60, 90, 120, 150].map((d)=><line key={d} x1="-9" x2="9" transform={`rotate(${d})`} strokeWidth="0.6" />)}<line x2="9" transform="rotate(-60)" strokeWidth="2.6" /></>,
	antiscia: ()=><><line y1="-9" y2="9" strokeDasharray="2,2" /><circle cx="-5" cy="-1.5" r="2.4" fill="currentColor" stroke="none" /><circle cx="5" cy="-1.5" r="2.4" fill="currentColor" stroke="none" /></>,
	oob: ()=><><line x1="-8.4" y1="-3.2" x2="8.4" y2="-3.2" /><line x1="-8.4" y1="3.2" x2="8.4" y2="3.2" /><circle cy="-9" r="3.2" fill="currentColor" stroke="var(--horosa-decl-oob)" strokeWidth="1.8" /></>,
};
export function PointFigure({ kind }){
	return <svg className="acg-mark" width="30" height="28" viewBox="-15 -14 30 28" fill="none" stroke="currentColor" strokeWidth="1.1" aria-hidden="true"><circle r="9" strokeWidth="0.8" />{FIGURE[kind] ? FIGURE[kind]() : null}</svg>;
}
// 附加角:盘上的位置,下面是它在图上的虚线(超界不是线)
export const EXTRA_DASH = { vertex: '5,3', antivertex: '2,3', eastpoint: '1,4', cusp: '2,3', antiscia: '6,3' };
export const ExtraMark = ({ kind })=><span className="acg-extra"><PointFigure kind={kind} />{EXTRA_DASH[kind] ? <LineMark dash={EXTRA_DASH[kind]} /> : null}</span>;

// 合盘地点:两个圆的中间;食点:被遮去一块的圆
export function SpecialMark({ kind }){
	return kind === 'davison'
		? <svg className="acg-mark" width="30" height="18" viewBox="-15 -9 30 18" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true"><circle cx="-4.6" r="7.4" /><circle cx="4.6" r="7.4" /><circle r="2" fill="currentColor" stroke="none" /></svg>
		: <svg className="acg-mark" width="30" height="18" viewBox="-15 -9 30 18" aria-hidden="true"><path d="M3.1,-6.8 A7.5,7.5 0 1 0 3.1,6.8 A7,7 0 0 1 3.1,-6.8 Z" fill="currentColor" /><circle cx="6" r="7" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="1.5,2" /></svg>;
}

// 影响带:中间一竖是线,往两边由浓到淡;这一条说的是哪一段,就把那一段涂上。纬带是横的
const BANDS = [['wide', 28, 47, 0.3], ['strong', 10, 28, 0.55], ['core', 0, 10, 0.9]];
export function ZoneMark({ zone }){
	if(zone === 'paran'){
		return <svg className="acg-mark" width="96" height="18" viewBox="-48 -9 96 18" aria-hidden="true"><rect x="-47" y="-4" width="94" height="8" fill="currentColor" opacity="0.4" /><line x1="-47" x2="47" stroke="currentColor" strokeWidth="1.4" strokeDasharray="4,4" /></svg>;
	}
	return (
		<svg className="acg-mark" width="96" height="18" viewBox="-48 -9 96 18" aria-hidden="true">
			{BANDS.map(([k, a, b, o])=>[-1, 1].map((side)=><rect key={k + side} x={side < 0 ? -b : a} y="-8" width={b - a} height="16" fill="currentColor" opacity={k === zone ? o : 0.1} />))}
			<line y1="-8" y2="8" stroke="currentColor" strokeWidth="1.6" />
		</svg>
	);
}

// 标题旁的「?」:口径写在里面,点开看
export function Hint({ children }){
	return (
		<XQPopover content={<div className="xq-side-note-item">{children}</div>} ariaLabel="说明" placement="bottomRight" overlayClassName="xq-side-note-pop">
			<button type="button" className="xq-side-note-btn" aria-label="说明" title="说明"><XQIcon name="help" /></button>
		</XQPopover>
	);
}
