// 占星地图 · 含义速查抽屉:每颗星一组(图符与名字 = 图上那条线的颜色),四条角线各带角的图符与线样;
// 本地空间方向、派状四阶段、固定星、附加角、敏感点、合盘与食点、影响带各配各的小图形。最上面一排图符点了就跳到那颗星。
import { memo, useRef, useState } from 'react';
import { XQDrawer } from '../xq-ui';
import * as AstroConst from '../../constants/AstroConst';
import { ACG_ANGLE_CONST, bodyName } from '../../utils/acgLineModel';
import { lineLook, useAcgInk } from './acgInk';
import { CompassMark, ExtraMark, Glyph, Hint, LineMark, PointFigure, SpecialMark, StageMark, StarMark, ZoneMark } from './acgMarks';
import {
	PLANET_ANGLE, ANGLE_NAME, LS_DIRECTION, PARAN_STAGE, STAR_MEANING,
	ANGLE_EXTRA, SENSITIVE_MEANING, SPECIAL_MEANING, ZONE_MEANING,
} from './interpretations.zh';

const ANGLES = [['MC', 'mc'], ['IC', 'ic'], ['Asc', 'asc'], ['Desc', 'desc']];
const STAGES = [['rise', '升起'], ['culminate', '中天'], ['set', '落下'], ['lowerculminate', '下中天']];
const EXTRA_CN = { vertex: '宿命点线', antivertex: '反宿命点线', eastpoint: '东点线', cusp: '宫尖线', oob: '超界 OOB', antiscia: '映点线' };
const SENS_CN = { vertex: '宿命点', eastpoint: '东点', coasc_koch: '副上升(Koch)', coasc_munkasey: '副上升(Munkasey)', polarasc: '极地上升' };
const SPECIAL_CN = { davison: 'Davison 合盘地点', eclipse: '食点角化' };
const ZONE_CN = { core: '核心带 0–1°', strong: '强影响 1–3°', wide: '余韵 3–5°', paran: 'paran 纬带 ~1°' };
const BODIES = Object.keys(PLANET_ANGLE), TOTAL = BODIES.length * ANGLES.length;
const latText = (v)=>`${Math.abs(v).toFixed(1)}°${v >= 0 ? 'N' : 'S'}`;
const lonText = (v)=>`${Math.abs(v).toFixed(1)}°${v >= 0 ? 'E' : 'W'}`;

// 小节:标题 + 一行行「小图形 | 名字与释义」
const Section = ({ title, hint, extra, children })=><section className="acg-ref-section"><h3><span>{title}</span>{hint ? <Hint>{hint}</Hint> : null}{extra}</h3>{children}</section>;
const Row = ({ mark, name, color, note, children, wide })=>(
	<div className={`acg-ref-row${wide ? ' is-wide' : ''}`}>
		<span className="acg-ref-mark">{mark}</span>
		<div><b style={color ? { color } : undefined}>{name}</b>{note}<p>{children}</p></div>
	</div>
);

function AcgReferencePanel({ open, onClose, activeLines, planets, onGlobe }){
	const ink = useAcgInk(), root = useRef(null), [only, setOnly] = useState(false);
	const active = new Set(Array.isArray(activeLines) ? activeLines : []);
	const isOn = (body, angle)=>active.has(`${body}:${ACG_ANGLE_CONST[angle]}`);
	const count = BODIES.reduce((n, b)=>n + ANGLES.filter(([, a])=>isOn(b, a)).length, 0), some = count > 0 && count < TOTAL, narrow = only && some;
	const shown = narrow ? BODIES.filter((b)=>ANGLES.some(([, a])=>isOn(b, a))) : BODIES;
	const jump = (body)=>{
		const box = root.current, to = box && box.querySelector(`[data-body="${body}"]`), view = box && box.closest('.ant-drawer-body');
		if(!to || !view){ return; }
		const top = to.offsetTop - box.firstChild.offsetHeight;
		const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		if(view.scrollTo){ view.scrollTo({ top, behavior: still ? 'auto' : 'smooth' }); } else { view.scrollTop = top; }
	};
	return (
		<XQDrawer data-agent-ok="1" title="含义速查" className="acg-ref-drawer" width={440} placement="right" open={!!open} onClose={onClose} maskClosable={true}>
			<div className="acg-ref" ref={root}>
				<nav className="acg-ref-index" aria-label="行星">
					{shown.map((b)=><button key={b} type="button" aria-label={bodyName(b)} title={bodyName(b)} onClick={()=>jump(b)}><Glyph of={b} color={ink.line[b]} /></button>)}
				</nav>

				{planets ? (
					<Section title="星下点（此刻这颗星正在头顶的地方）" hint="星下点的纬度就是这颗星的赤纬；脚下是地球另一面正对着的那一处。它和中天线不同：整条中天线上这颗星都过子午圈，只有星下点上它才在正头顶。OOB＝赤纬超过黄赤交角，越出南北回归线。">
						{Object.keys(planets).map((b)=>{
							const z = planets[b].zenith;
							return z ? (
								<div key={b} className="acg-ref-zenith">
									<Glyph of={b} color={ink.line[b]} />
									<b style={{ color: ink.text[b] }}>{bodyName(b)}</b>
									{planets[b].oob ? <em>OOB</em> : <span />}
									<p className="acg-num"><span>头顶 {latText(z.lat)} {lonText(z.lon)}</span> <span>脚下 {latText(-z.lat)} {lonText(z.lon > 0 ? z.lon - 180 : z.lon + 180)}</span></p>
								</div>
							) : null;
						})}
					</Section>
				) : null}

				<Section title="行星 × 四角（落地含义）" extra={some
					? <button type="button" className="acg-ref-only" aria-pressed={only} onClick={()=>setOnly(!only)}><span>当前盘已激活线</span> <i>{count} / {TOTAL}</i></button>
					: <span className="acg-ref-only"><span>当前盘已激活线</span> <i>{count} / {TOTAL}</i></span>}>
					{shown.map((b)=>(
						<article key={b} data-body={b} className="acg-ref-body">
							<h4 style={{ color: ink.text[b] }}><Glyph of={b} color={ink.line[b]} /><span>{bodyName(b)}</span></h4>
							{ANGLES.filter(([, a])=>!narrow || isOn(b, a)).map(([k, a])=>(
								<div key={k} className="acg-ref-line">
									<div>
										<span><Glyph of={ACG_ANGLE_CONST[a]} color={ink.text[b]} /><LineMark color={ink.line[b]} {...lineLook(a, onGlobe)} /></span>
										<b style={{ color: ink.text[b] }}>{ANGLE_NAME[k]}</b>
										{isOn(b, a) ? null : <i>图上未勾选</i>}
									</div>
									<p>{PLANET_ANGLE[b][k]}</p>
								</div>
							))}
						</article>
					))}
				</Section>

				<Section title="本地空间方向">
					{Object.keys(LS_DIRECTION).map((b)=>{
						const at = planets && planets[b] && planets[b].lines && planets[b].lines.lsAz;
						const az = at && typeof at.az === 'number' ? at.az : null;
						return <Row key={b} mark={<CompassMark az={az} color={ink.line[b]} />} name={<><Glyph of={b} color={ink.line[b]} /><span>{bodyName(b)}</span></>} color={ink.text[b]} note={az === null ? null : <i className="acg-num">{az.toFixed(0)}°</i>}>{LS_DIRECTION[b]}</Row>;
					})}
				</Section>

				<Section title="派状 · 人生阶段">
					{STAGES.map(([k, cn])=>(PARAN_STAGE[k] ? <Row key={k} mark={<StageMark stage={k} />} name={cn}>{PARAN_STAGE[k]}</Row> : null))}
				</Section>

				<Section title="固定星角化">
					{Object.keys(STAR_MEANING).map((s)=><Row key={s} mark={<StarMark star={s} color={ink.star} />} name={s}>{STAR_MEANING[s]}</Row>)}
				</Section>

				<Section title="附加角">
					{Object.keys(ANGLE_EXTRA).map((k)=><Row key={k} mark={<ExtraMark kind={k} />} name={EXTRA_CN[k] || k}>{ANGLE_EXTRA[k]}</Row>)}
				</Section>

				<Section title="落点敏感点">
					{Object.keys(SENSITIVE_MEANING).map((k)=><Row key={k} mark={k === 'vertex' || k === 'eastpoint' ? <PointFigure kind={k} /> : <Glyph of={AstroConst.ASC} />} name={SENS_CN[k] || k}>{SENSITIVE_MEANING[k]}</Row>)}
				</Section>

				<Section title="Davison · 食点">
					{Object.keys(SPECIAL_MEANING).map((k)=><Row key={k} mark={<SpecialMark kind={k} />} name={SPECIAL_CN[k] || k}>{SPECIAL_MEANING[k]}</Row>)}
				</Section>

				<Section title="影响带速查">
					{Object.keys(ZONE_MEANING).map((k)=><Row key={k} wide mark={<ZoneMark zone={k} />} name={ZONE_CN[k] || k}>{ZONE_MEANING[k]}</Row>)}
				</Section>
			</div>
		</XQDrawer>
	);
}

// 收着的时候不跟着页面重画(变形、拖动期间页面会重画几次)
export default memo(AcgReferencePanel, (a, b)=>!a.open && !b.open);
