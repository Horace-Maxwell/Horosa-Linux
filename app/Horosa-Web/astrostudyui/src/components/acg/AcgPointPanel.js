import { memo } from 'react';

import { XQButton, XQDrawer, XQEmpty, XQSpin } from '../xq-ui';
import * as AstroConst from '../../constants/AstroConst';
import { ANGLE_NAME, PLANET_ANGLE, getInterpSegs, sensitiveMeaning } from './interpretations.zh';
import { ACG_ANGLE_CN, ACG_ANGLE_CONST, bodyName } from '../../utils/acgLineModel';
import { isUiEnglish, userNameClass } from '../../utils/uiEnglish';
import { formatKm, formatPlace } from './acgFormat';
import { lineLook, useAcgInk } from './acgInk';
import { Glyph, Hint, LineMark, PointFigure, SignDegree } from './acgMarks';

// 占星地图 · 落点分析:这是哪里、最近的线、落在哪些线内、迁移四轴、敏感点、十二宫尖。星与线的颜色、线样都与图上同一条线相同。
// 敏感点(引擎 report.sensitive 键)→ 中文名 + 含义键
const SENS_META = [
	['vertex', '宿命点 Vertex', 'vertex'], ['eastpoint', '东点 EastPoint', 'eastpoint'],
	['coasc_koch', '副上升(Koch)', 'coasc_koch'], ['coasc_munkasey', '副上升(Munkasey)', 'coasc_munkasey'],
	['polarasc', '极地上升', 'polarasc'], ['antiscia_mc', 'MC 映点', null], ['antiscia_asc', 'ASC 映点', null],
];
const SensMark = ({ of })=>(of === 'vertex' || of === 'eastpoint' ? <PointFigure kind={of} /> : <Glyph of={of === 'antiscia_mc' ? AstroConst.MC : AstroConst.ASC} />);
const ANGLE_OF = Object.keys(ACG_ANGLE_CONST).reduce((o, a)=>{ o[ACG_ANGLE_CONST[a]] = a; return o; }, {});
const AXES = ['asc', 'mc', 'desc', 'ic'];
const HSYS_NAME = { P: '普拉西德', K: '柯赫', W: '整宫', A: '等宫', D: '等宫(MC)', V: '维罗', N: '0°白羊', O: '波菲利', B: '阿卡比特', R: '雷乔蒙塔努斯', C: '坎帕努斯', T: '站心', X: '子午宫', M: '莫林', U: '克鲁辛斯基', Y: 'APC', H: '地平宫', G: '高奎林', F: '卡特', I: 'Sunshine', S: 'Sripati', L: 'Pullen SD', Q: 'Pullen SR' };

// 星 · 线样 · 角:一条线的三样记号
const LineTag = ({ body, angle, ink, onGlobe })=><span className="acg-line-tag"><Glyph of={body} color={ink.line[body]} /><LineMark color={ink.line[body]} {...lineLook(angle, onGlobe)} /><Glyph of={ACG_ANGLE_CONST[angle]} color={ink.text[body]} /></span>;
const Sidereal = ({ lon })=>(lon === undefined ? null : <span className="acg-sid"><span>恒</span> <SignDegree lon={lon} /></span>);

// 这是哪里、离得最近的几条线(地面距离,量的就是图上画出来的线);点一行 = 在图上选中那颗星
function Spot({ place, near, picked, onPick, onSky, ink, onGlobe }){
	if(!place){ return null; }
	return (
		<div className="acg-spot">
			{place.name ? <h3 className={userNameClass(place.name) || undefined}>{place.name}</h3> : <h3>选中的地方</h3>}
			<p>{formatPlace(place.lat, place.lon, 2)}</p>
			{onSky ? <XQButton size="small" style={{ marginTop: 10 }} onClick={onSky}>看这里的天空</XQButton> : null}
			{near && near.length ? (
				<div className="acg-near">
					<h4><span>离这里最近的线</span><Hint>这里量的是到图上那条线的地面距离；下面「此地落在以下行星线内」按黄经差算，两者可能不同。</Hint></h4>
					{near.map((n)=>(
						<button key={`${n.body}:${n.angle}`} type="button" aria-pressed={picked === n.body} onClick={()=>onPick && onPick(n.body)}>
							<LineTag body={n.body} angle={n.angle} ink={ink} onGlobe={onGlobe} />
							<b style={{ color: ink.text[n.body] }}><span>{bodyName(n.body)}</span> · <span>{ACG_ANGLE_CN[n.angle]}</span></b>
							<i>{formatKm(n.km, isUiEnglish())}</i>
						</button>
					))}
				</div>
			) : null}
		</div>
	);
}

function Hits({ report, lines, ink, onGlobe }){
	const all = report.hits || [];
	const hits = lines ? all.filter((h)=>lines.has(`${h.planet}:${h.angle}`)) : all, hidden = all.length - hits.length;     // 与图上、与「最近的线」同一批:只列勾选的
	return (
		<section className="acg-point-section">
			<h4><span>此地落在以下行星线内</span><i>容许度 {report.orb}°</i></h4>
			{hits.length ? hits.map((h, i)=>{
				const angle = ANGLE_OF[h.angle], text = PLANET_ANGLE[h.planet] && PLANET_ANGLE[h.planet][h.angle];
				return (
					<div key={i} className="acg-hit">
						<div>
							<LineTag body={h.planet} angle={angle} ink={ink} onGlobe={onGlobe} />
							<b style={{ color: ink.text[h.planet] }}><span>{bodyName(h.planet)}</span> <span>{ANGLE_NAME[h.angle] || h.angle}</span></b>
							<i>偏差 {h.orb}°</i>
						</div>
						{/* 没有逐格释义的星才用拼句:分段各一个节点,英文档逐段换 */}
						{text ? <p>{text}</p> : <p data-horosa-i18n="acginterp auxchart">{getInterpSegs(h.planet, h.angle).map((t, k)=><span key={k}>{t}</span>)}</p>}
					</div>
				);
			}) : <p>{hidden ? '容许度以内没有勾选的行星线经过这里。' : '容许度以内没有行星线经过这里。'}</p>}
		</section>
	);
}

function Relocated({ report }){
	const ra = report.relocAngles, sidA = report.sidAngles || {}, sidC = report.sidCusps || [], sens = report.sensitive || {};     // 恒星黄道读数(选了 ayanamsa 才有)
	return (
		<>
			{ra ? (
				<section className="acg-point-section">
					<h4><span>迁移四轴（此地起盘）</span>{report.ayanVal !== undefined ? <i>· 恒星岁差 {report.ayanVal}°</i> : null}</h4>
					{AXES.map((a)=>{
						const k = ACG_ANGLE_CONST[a];
						return <div key={a} className="acg-axis"><Glyph of={k} /><b>{ACG_ANGLE_CN[a]}</b><span>{ra[k] !== undefined ? <SignDegree lon={ra[k]} /> : '—'}<Sidereal lon={sidA[k]} /></span></div>;
					})}
				</section>
			) : null}
			{Object.keys(sens).length ? (
				<section className="acg-point-section">
					<h4><span>敏感点（此地起盘）</span></h4>
					{SENS_META.map(([k, cn, mk])=>(sens[k] === undefined ? null : (
						<div key={k} className="acg-axis">
							<SensMark of={k} /><b>{cn}</b><span><SignDegree lon={sens[k]} /></span>
							{mk && sensitiveMeaning(mk) ? <p>{sensitiveMeaning(mk)}</p> : null}
						</div>
					)))}
				</section>
			) : null}
			{report.cusps && report.cusps.length === 12 ? (
				<section className="acg-point-section">
					<h4><span>重置盘十二宫尖（{HSYS_NAME[report.hsys] || report.hsys || '整宫'}）</span></h4>
					<div className={`acg-cusps${sidC.length ? ' is-sid' : ''}`}>{report.cusps.map((c, i)=><div key={i}><b>{i + 1}宫</b><span><SignDegree lon={c} /><Sidereal lon={sidC[i]} /></span></div>)}</div>
				</section>
			) : null}
		</>
	);
}

function AcgPointPanel(props){
	const { open, onClose, loading, report, failed, lines, onGlobe } = props, ink = useAcgInk();
	return (
		<XQDrawer data-agent-ok="1" title="落点分析" width={420} placement="right" onClose={onClose} open={open}
			mask={false}   /* 不盖住地图:开着面板也能接着点别处 */
		>
			<Spot {...props} ink={ink} />
			{loading ? <div style={{ textAlign: 'center', padding: 40 }}><XQSpin /></div>
				: !report ? <XQEmpty description={failed ? '没有取到这里的落点，请再点一次' : '点击地图任意位置查看落点'} />
					: <div className="horosa-acg-point"><Hits report={report} lines={lines} ink={ink} onGlobe={onGlobe} /><Relocated report={report} /></div>}
		</XQDrawer>
	);
}

// 收着的时候不跟着页面重画(变形、拖动期间页面会重画几次)
export default memo(AcgPointPanel, (a, b)=>!a.open && !b.open);
