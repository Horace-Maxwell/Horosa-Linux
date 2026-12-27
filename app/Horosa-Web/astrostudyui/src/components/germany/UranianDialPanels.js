// 90° 盘右栏:指针 / 中点树 / 行星图 / 相位 / 应期 / 资料。每一条都能点 —— 指针转过去、盘上亮起那几颗星。
// 只算当前页要用的(拖指针时只有「指针」那一页跟着重画),算过的按输入记住。
import { Component } from 'react';
import * as AstroConst from '../../constants/AstroConst';
import * as AstroText from '../../constants/AstroText';
import {
	midpoint, midpointTree, midpointHubs, midpointList, focusedPlanetaryPictures, spiegelContacts, extendedAxesDistinct,
	solarArcDirections, crossContacts, dialAspects,
} from '../../utils/uranianDial';
import { solarArcYears } from '../../utils/uranianSolarArc';
import { solveFormula } from '../../utils/uranianFormula';
import { matchesUserQuery } from '../../utils/scriptMode';
import { userNameClass } from '../../utils/uiEnglish';
import { factorLabel, composeShort, pairKey, FACTOR_MEANINGS, PAIR_MEANINGS, CLASSIC_PAIR_MEANINGS, PICTURE_MEANINGS, MEDICAL_MIDPOINTS } from '../../data/uranianMeanings';
import { tnpReferenceList, TNP_GROUP_LABEL } from '../../data/uranianTnpReference';
import { XQButton, XQInput, XQInputNumber, XQSegmented, XQSelect, XQTable, XQTabs } from '../xq-ui';
import UranianRectify from './UranianRectify';
import { Readout } from './dialReadout';
import { Card, Deg, Empty, FactorGlyph, GroupHead, HitRow, Op, Pane, SwitchRow, glyphOf, factorName, midpointMeaning } from './GermanyKit';
import { RING_TONE, norm360, degMinText, dialPosition } from './uranianDialShared';

const URANIAN_SET = new Set(AstroConst.LIST_URANIAN);
const TOP_PAIRS = new Set([pairKey(AstroConst.SUN, AstroConst.MOON), pairKey(AstroConst.ASC, AstroConst.MC)]);
const YEAR_MS = 86400000 * 365.2422;
const LIST_FIRST = 24;        // 长表先出这么多,其余按「再看」
const LIST_MAX = 150;
const OCTAVE = { half: '×½', double: '×2' };   // 间距减半 / 加倍后到期;照原间距到期的不标
const ARMS = [['near', '指针上'], ['far', '正对面'], ['cross', '十字横档']];
const DUE_RANGES = [{ value: 1, label: '前后一年' }, { value: 5, label: '前后五年' }, { value: 0, label: '一生' }];

const pairStars = (ring, ...ids) => ids.map((id) => [ring, id]);
const hitStars = (h) => (h.kind === 'body' ? pairStars(h.ringKey, h.id) : pairStars(h.ringKey, h.a, h.b));

export default class UranianDialPanels extends Component {
	constructor(props){
		super(props);
		this.state = { allMidpoints: false, dueRange: 1, timing: 'due', library: 'tnp', query: '' };
		this._memo = {};
		this.onTab = (key) => this.props.onPatch({ activeRightTab: key });
	}
	memo(name, deps, make){
		const last = this._memo[name];
		if (last && last.deps.length === deps.length && last.deps.every((d, i) => d === deps[i])) return last.value;
		const value = make();
		this._memo[name] = { deps, value };
		return value;
	}
	natal(){ return this.props.rings[0].points; }
	// 左栏「画线与读数」里关掉的那几张表
	isOff(key){ return (this.props.disp.offCards || []).indexOf(key) >= 0; }
	lonOf(ringKey, id){
		const ring = this.props.rings.find((r) => r.key === ringKey);
		const p = ring && ring.points.find((x) => x.id === id);
		return p ? norm360(Number(p.lon) + this.turnOf(ringKey)) : NaN;
	}
	turnOf(ringKey){ return ringKey === 'solararc' ? this.props.saArc : ((this.props.turns || {})[ringKey] || 0); }
	opts(){ const { personal, disp } = this.props; return { personal, onlyPersonal: disp.onlyPersonal, orbPersonal: disp.orbPersonal }; }
	scanOpts(){ const { personal, disp } = this.props; return { personal, uranian: URANIAN_SET, orbPersonal: disp.orbPersonal }; }

	// 一行:点了把指针放到 lon、亮起 stars、连上 pairs
	row(id, at, look, content){
		return <HitRow key={id} id={id} active={this.props.active} {...look} onClick={() => this.props.onPick(id, at)}>{content}</HitRow>;
	}

	// ── 指针 ──
	renderAxis({ hits, cursorLon }){
		const { disp, trueDial, rings } = this.props;
		const pos = dialPosition(cursorLon, disp.dialBase, trueDial);
		const line = (h) => {
			const id = `axis:${h.arm}:${h.ringKey}:${h.kind}:${h.id || `${h.a}+${h.b}`}`;
			const at = { lon: undefined, stars: hitStars(h), pairs: h.kind === 'mid' ? [[h.ringKey, h.a, h.ringKey, h.b]] : [] };
			const op = { sum: '＋', arc: '∠', mid: '/' }[h.kind];
			return this.row(id, at, { sep: h.sep, side: h.kind === 'mid' ? `±${h.dist.toFixed(1)}°` : null, meaning: h.kind === 'body' ? composeShort(h.id) : composeShort(h.a, h.b) }, (
				h.kind === 'body' ? <>{glyphOf(h.id)}<span>{factorName(h.id)}</span></> : <>{glyphOf(h.a)}<Op>{op}</Op>{glyphOf(h.b)}</>
			));
		};
		const sections = ARMS.filter(([arm]) => arm !== 'cross' || disp.crossPointer).map(([arm, title]) => {
			const list = hits.filter((h) => h.arm === arm);
			const groups = rings.map((r) => ({ ring: r, list: list.filter((h) => h.ringKey === r.key) })).filter((g) => g.list.length);
			return (
				<Card key={arm} title={title} extra={list.length || null}>
					{groups.length === 0 ? <Empty>容许度内没有</Empty> : groups.map((g) => (
						<div key={g.ring.key}>
							{rings.length > 1 ? <GroupHead ring={g.ring.key} count={g.list.length}><span className={g.ring.person ? userNameClass(g.ring.label) : undefined}>{g.ring.label}</span></GroupHead> : null}
							{g.list.map(line)}
						</div>
					))}
				</Card>
			);
		});
		return (
			<>
				<div className="xq-ger-axis">
					<div>
						<Deg className="xq-ger-axis-deg" text={degMinText(pos.deg)} />
						<span className="xq-ger-axis-signs">{pos.signs.map((s) => <span key={s} role="img" aria-label={AstroText.AstroMsgCN[s]} title={AstroText.AstroMsgCN[s]}>{AstroText.AstroMsg[s]}</span>)}</span>
					</div>
				</div>
				{sections}
			</>
		);
	}

	// ── 中点树 ──
	renderTree(){
		const { disp, personal, active, onPick } = this.props;
		const pts = this.natal();
		const { dialBase: base, orb } = disp;
		const deps = [pts, base, orb, personal, disp.onlyPersonal, disp.orbPersonal];
		const showTree = !this.isOff('tree'), showList = !this.isOff('list');
		const tree = showTree ? this.memo('tree', deps, () => midpointTree(pts, base, orb, this.opts())) : {};
		const hubs = showTree ? this.memo('hubs', deps, () => midpointHubs(pts, base, orb, this.opts())) : [];
		const top3 = new Set(hubs.slice(0, 3).map((h) => h.id));
		const all = !showList ? [] : this.memo('mids', [pts, base, personal, disp.orbPersonal], () => {
			const list = midpointList(pts, base, this.scanOpts());
			const isTop = (m) => TOP_PAIRS.has(pairKey(m.a, m.b));
			return list.filter(isTop).concat(list.filter((m) => !isTop(m)));
		});
		const keys = hubs.map((h) => h.id).filter((id) => tree[id] && tree[id].length);   // 占中点多的排前面
		const shown = all.slice(0, this.state.allMidpoints ? LIST_MAX : LIST_FIRST);
		if (!showTree && !showList) return <Empty>中点树与中点列表都关着</Empty>;
		return (
			<>
				{showTree ? <Card title="中点树" extra={keys.length || null}>
					{keys.length === 0 ? <Empty>容许度内没有中点结构</Empty> : (
						<div className="xq-ger-trees">
							{keys.map((pid) => (
								<div key={pid}>
									<button type="button" className={`xq-ger-tree-head${top3.has(pid) ? ' is-hub' : ''}`} title={composeShort(pid)} aria-pressed={active === `tree:${pid}`}
										onClick={() => onPick(`tree:${pid}`, { lon: this.lonOf('natal', pid), stars: pairStars('natal', pid), pairs: tree[pid].map((r) => ['natal', r.a, 'natal', r.b]) })}>
										{glyphOf(pid)}<span>{factorName(pid)}</span><small>{top3.has(pid) ? <span>枢纽</span> : null}{tree[pid].length}</small>
									</button>
									{tree[pid].map((r) => {
										const id = `tree:${pid}:${r.a}+${r.b}`;
										return (
											<button key={id} type="button" className={`xq-ger-tree-branch${active === id ? ' is-active' : ''}`} aria-pressed={active === id}
												title={`${midpointMeaning(r.a, r.b, pid)} · ${r.sep.toFixed(2)}°`}
												onClick={() => onPick(id, { lon: this.lonOf('natal', pid), stars: pairStars('natal', pid, r.a, r.b), pairs: [['natal', r.a, 'natal', r.b]] })}>
												<span>{glyphOf(r.a)}</span><i /><span>{glyphOf(r.b)}</span>
											</button>
										);
									})}
								</div>
							))}
						</div>
					)}
				</Card> : null}
				{showList ? <Card title="全部中点" extra={all.length || null}>
					{all.length === 0 ? <Empty>还没有点</Empty> : shown.map((m) => {
						const lon = norm360(m.lon);
						return this.row(`mid:${m.a}+${m.b}`, { lon, stars: pairStars('natal', m.a, m.b), pairs: [['natal', m.a, 'natal', m.b]] },
							{ meaning: composeShort(m.a, m.b), side: <>{degMinText(lon % 30)} <span className="xq-ger-glyph">{AstroText.AstroMsg[AstroConst.LIST_SIGNS[Math.floor(lon / 30)]]}</span></> },
							<>{glyphOf(m.a)}<Op>/</Op>{glyphOf(m.b)}{TOP_PAIRS.has(pairKey(m.a, m.b)) ? <b className="xq-ger-key">最重</b> : null}</>);
					})}
					{all.length > shown.length && !this.state.allMidpoints ? <button type="button" className="xq-ger-link xq-ger-more" onClick={() => this.setState({ allMidpoints: true })}>再看其余的</button> : null}
				</Card> : null}
			</>
		);
	}

	// ── 行星图 ──
	renderPicture(){
		const { disp, personal, onPatch, onPick, active } = this.props;
		const pts = this.natal();
		const { dialBase: base, orb, formula } = disp;
		const focus = disp.focusFactor && pts.some((p) => p.id === disp.focusFactor) ? disp.focusFactor : '';
		const res = formula ? solveFormula(formula, pts, base, orb, { focus }) : null;
		const showPics = !this.isOff('pic');
		const pictures = !showPics ? [] : this.memo('pics', [pts, base, orb, personal, disp.orbPersonal, focus], () => focusedPlanetaryPictures(pts, base, orb, { ...this.scanOpts(), limit: 40 }, focus));
		return (
			<>
				<div className="xq-ger-inline">
					<span>只看含</span>
					<XQSelect size="small" aria-label="只看含哪颗星的" value={focus} onChange={(v) => onPatch({ focusFactor: v || '' })} style={{ minWidth: 130 }}
						options={[{ value: '', label: '全部' }].concat(pts.map((p) => ({ value: p.id, label: factorName(p.id) })))} />
				</div>
				<Card title="敏感点" hint="「/」取两点中点，加减求和差。">
					<div className="xq-ger-form">
						<XQInput size="small" allowClear aria-label="敏感点公式" placeholder="日+月−火、日/月、15°30′" value={formula} onChange={(e) => onPatch({ formula: `${e.target.value || ''}`.slice(0, 120) })} />
						{!formula ? null : (!res.ok ? <p className="xq-ger-error" role="alert">{res.error || '这个式子没写完'}</p> : (
							<>
								<div className="xq-ger-axis">
									<Deg className="xq-ger-axis-deg is-small" text={degMinText(res.lon % base)} />
									<XQButton size="small" onClick={() => { if (active !== 'formula') onPick('formula', { lon: res.lon, stars: [], pairs: [] }); }}>指针放到这里</XQButton>
								</div>
								{res.hits.length === 0 ? <Empty>容许度内没有星或中点落在这里</Empty> : <div>{res.hits.map((h) => (h.kind === 'mid'
									? this.row(`f:${h.a}+${h.b}`, { lon: res.lon, stars: pairStars('natal', h.a, h.b), pairs: [['natal', h.a, 'natal', h.b]] }, { sep: h.sep, meaning: composeShort(h.a, h.b) }, <>{glyphOf(h.a)}<Op>/</Op>{glyphOf(h.b)}</>)
									: this.row(`f:${h.a}`, { lon: res.lon, stars: pairStars('natal', h.a) }, { sep: h.sep, meaning: composeShort(h.a) }, <>{glyphOf(h.a)}<span>{factorName(h.a)}</span></>)))}</div>}
							</>
						))}
					</div>
				</Card>
				{showPics ? <Card title="行星图" extra={pictures.length || null}>
					{pictures.length === 0 ? <Empty>容许度内没有行星图</Empty> : pictures.map((p) => this.row(`pic:${p.a}+${p.b}-${p.c}=${p.d}`,
						{ lon: midpoint(this.lonOf('natal', p.a), this.lonOf('natal', p.b)), stars: pairStars('natal', p.a, p.b, p.c, p.d), pairs: [['natal', p.a, 'natal', p.b], ['natal', p.c, 'natal', p.d]] },
						{ sep: p.sep, meaning: composeShort(p.a, p.b), more: composeShort(p.c, p.d) },
						<>{glyphOf(p.a)}<Op>＋</Op>{glyphOf(p.b)}<Op>−</Op>{glyphOf(p.c)}<Op>＝</Op>{glyphOf(p.d)}</>))}
				</Card> : null}
			</>
		);
	}

	// ── 相位 ──
	renderAspect(){
		const { disp, personal, rings, decl, saArc, turns } = this.props;
		const pts = this.natal();
		const { dialBase: base, orb } = disp;
		const aspects = this.memo('aspects', [pts, base, orb, personal, disp.onlyPersonal, disp.orbPersonal], () => dialAspects(pts, base, orb, this.opts()));
		const mirror = disp.showAntiscia ? this.memo('mirror', [pts, base, orb, personal, disp.orbPersonal, disp.extendedAxes], () => spiegelContacts(pts, base, orb, { ...this.scanOpts(), extendedAxes: !!disp.extendedAxes })) : [];
		const contacts = this.memo('contacts', [rings, base, orb, saArc, turns], () => rings.slice(1).map((r) => {
			const shift = this.turnOf(r.key);
			return { ring: r, rows: crossContacts(pts, r.points.map((p) => ({ ...p, lon: norm360(Number(p.lon) + shift) })), base, orb) };
		}));
		const pairRow = (kind, x, sep, extra, mid) => this.row(`${kind}:${x.a}+${x.b}`, { lon: this.lonOf('natal', x.a), stars: pairStars('natal', x.a, x.b), pairs: [['natal', x.a, 'natal', x.b]] },
			{ sep, side: extra, meaning: composeShort(x.a, x.b) }, <>{glyphOf(x.a)}<Op>{mid}</Op>{glyphOf(x.b)}</>);
		return (
			<>
				<Card title="盘上相位" extra={aspects.length || null}>
					{aspects.length === 0 ? <Empty>容许度内没有相位</Empty> : aspects.map((x) => pairRow('asp', x, x.sep, `${Number(x.aspect.toFixed(1))}°`, '—'))}
				</Card>
				{contacts.map(({ ring, rows }) => (
					<Card key={ring.key} title={<span className={ring.person ? userNameClass(ring.label) : undefined}>{ring.label}</span>} extra={rows.length || null} hint="它的星落在本命的星或中点上。">
						{rows.length === 0 ? <Empty>容许度内没有接触</Empty> : rows.map((c) => {
							const lum = c.a2 && pairKey(c.a1, c.a2) === pairKey(AstroConst.SUN, AstroConst.MOON);
							return this.row(`con:${ring.key}:${c.b}>${c.a1}+${c.a2 || ''}`, {
								lon: this.lonOf(ring.key, c.b), stars: pairStars('natal', ...[c.a1, c.a2].filter(Boolean)).concat([[ring.key, c.b]]),
								pairs: c.a2 ? [['natal', c.a1, 'natal', c.a2]] : [['natal', c.a1, ring.key, c.b]],
							}, { sep: c.sep, meaning: c.a2 ? midpointMeaning(c.a1, c.a2, c.b) : composeShort(c.a1, c.b) },
							<><FactorGlyph id={c.b} tone={RING_TONE[ring.key]} /><Op>→</Op>{glyphOf(c.a1)}{c.a2 ? <><Op>/</Op>{glyphOf(c.a2)}</> : null}{lum ? <b className="xq-ger-key">日月轴</b> : null}</>);
						})}
					</Card>
				))}
				{disp.showAntiscia ? (
					<Card title="映点" extra={mirror.length || null} hint={disp.extendedAxes && !extendedAxesDistinct(base) ? '这个盘基上，15° 固定星座轴与基本轴重合。' : null}>
						{mirror.length === 0 ? <Empty>容许度内没有映点接触</Empty> : mirror.map((x) => this.row(`mir:${x.a}+${x.b}:${x.axis || ''}`,
							{ lon: midpoint(this.lonOf('natal', x.a), this.lonOf('natal', x.b)), stars: pairStars('natal', x.a, x.b), pairs: [['natal', x.a, 'natal', x.b]] },
							{ sep: x.sep, side: x.axis === 'fixed15' ? '15° 固定轴' : null, meaning: composeShort(x.a, x.b) }, <>{glyphOf(x.a)}<Op>↔</Op>{glyphOf(x.b)}</>))}
					</Card>
				) : null}
				{disp.showDeclination ? this.renderDeclination(decl) : null}
			</>
		);
	}
	renderDeclination(decl){
		if (!decl) return <Card title="赤纬"><Empty>还没有赤纬数据</Empty></Card>;
		const text = (v) => (Number.isFinite(Number(v)) ? `${Number(v) >= 0 ? '+' : '−'}${degMinText(Math.abs(Number(v)))}` : '—');
		const par = Array.isArray(decl.parallel) ? decl.parallel : [];
		const contra = Array.isArray(decl.contraParallel) ? decl.contraParallel : [];
		const list = (rows, kind, op) => rows.map((p) => this.row(`${kind}:${p.a}+${p.b}`, { stars: pairStars('natal', p.a, p.b), pairs: [['natal', p.a, 'natal', p.b]] },
			{ sep: Number(p.delta) || 0, meaning: composeShort(p.a, p.b), more: `${text(p.decA)} / ${text(p.decB)}` }, <>{glyphOf(p.a)}<Op>{op}</Op>{glyphOf(p.b)}</>));
		const each = decl.decls && typeof decl.decls === 'object' ? Object.keys(decl.decls).map((id) => ({ id, d: Number(decl.decls[id]) })).filter((r) => Number.isFinite(r.d)) : [];
		return (
			<>
				<Card title="平行" extra={par.length || null} hint="赤纬同度、同在赤道一侧，作用近合。">{par.length ? list(par, 'par', '∥') : <Empty>容许度内没有平行</Empty>}</Card>
				<Card title="反平行" extra={contra.length || null} hint="赤纬同度、分在赤道两侧，作用近冲。">{contra.length ? list(contra, 'anti', '⋕') : <Empty>容许度内没有反平行</Empty>}</Card>
				{each.length ? (
					<Card title="各点赤纬">
						<XQTable className="xq-ger-table" size="small" rowKey="id" pagination={false} dataSource={each} columns={[
							{ title: '星', dataIndex: 'id', key: 'id', render: (id) => <span className="xq-ger-cell">{glyphOf(id)}<span>{factorName(id)}</span></span> },
							{ title: <span title="赤道以北为正">赤纬</span>, dataIndex: 'd', key: 'd', align: 'right', sorter: (x, y) => x.d - y.d, render: text },
						]} onRow={(r) => ({ onClick: () => this.props.onPick(`dec:${r.id}`, { lon: this.lonOf('natal', r.id), stars: pairStars('natal', r.id) }) })} />
					</Card>
				) : null}
			</>
		);
	}

	// ── 应期:到期表 / 校时 ──
	dateOfAge(age){
		if (!Number.isFinite(this.props.birthMs)) return '';
		const d = new Date(this.props.birthMs + age * YEAR_MS);
		const y = d.getUTCFullYear();
		return Number.isFinite(y) ? `${y}-${`${d.getUTCMonth() + 1}`.padStart(2, '0')}` : '';
	}
	renderDue(){
		const { disp, birthJd, currentAge, onPatch, onPick, onSolarAge, active } = this.props;
		const pts = this.natal();
		const target = disp.diffTargetAge;
		const all = this.memo('due', [pts, disp.dialBase, disp.saKey, target, birthJd], () => solarArcDirections(pts, disp.dialBase, {
			saKey: disp.saKey, targetAge: target, win: 1, maxAge: 120, ...(disp.saKey === 'true' ? { yearsOf: (deg) => solarArcYears('true', deg, birthJd) } : {}),
		}));
		const range = this.state.dueRange;
		const rows = range ? all.filter((r) => Math.abs(r.age - target) <= range) : all;
		const keyOf = (r) => `due:${r.a}:${r.b}:${r.type}:${r.fold || ''}`;
		const columns = [
			{ title: '岁数', dataIndex: 'age', key: 'age', width: 62, defaultSortOrder: 'ascend', sorter: (x, y) => x.age - y.age, render: (v) => v.toFixed(1) },
			{ title: '年月', dataIndex: 'age', key: 'date', width: 78, render: (v) => this.dateOfAge(v) },
			{ title: '哪两颗', key: 'pair', render: (_, r) => <span className="xq-ger-cell">{glyphOf(r.a)}<Op>→</Op>{glyphOf(r.b || AstroConst.ARIES_POINT)}</span> },
			{ title: '间距', dataIndex: 'arc', key: 'arc', width: 96, align: 'right', sorter: (x, y) => x.arc - y.arc, render: (v, r) => <span className="xq-ger-arc">{v.toFixed(1)}°<small>{OCTAVE[r.type]}</small></span> },
		];
		const choose = (r) => {
			onSolarAge(Math.round(r.age * 100) / 100);
			if (active !== keyOf(r)) onPick(keyOf(r), { lon: r.b ? midpoint(this.lonOf('natal', r.a), this.lonOf('natal', r.b)) : this.lonOf('natal', r.a), stars: pairStars('natal', ...[r.a, r.b].filter(Boolean)), pairs: r.b ? [['natal', r.a, 'natal', r.b]] : [] });
		};
		return (
			<Card title="太阳弧到期" extra={rows.length || null} hint="×2、×½：把间距加倍、减半后到期。">
				<div className="xq-ger-inline xq-ger-filter">
					<span>岁数</span>
					<XQInputNumber size="small" min={0} max={120} step={1} value={target} aria-label="看几岁" onChange={(v) => onPatch({ diffTargetAge: v === null || v === undefined ? 0 : Number(v) })} style={{ width: 78 }} />
					<XQButton size="small" disabled={currentAge === null || currentAge === target} onClick={() => onPatch({ diffTargetAge: currentAge })}>今年</XQButton>
				</div>
				<XQSegmented className="xq-ger-filter" aria-label="看多宽" value={range} options={DUE_RANGES} onChange={(e) => this.setState({ dueRange: e.target.value })} />
				{rows.length === 0 ? <Empty>这一段里没有到期的</Empty> : (
					<XQTable className="xq-ger-table" size="small" rowKey={keyOf} columns={columns} dataSource={rows}
						pagination={rows.length > 60 ? { pageSize: 50, size: 'small', showSizeChanger: false } : false}
						rowClassName={(r) => `${range !== 1 && r.due ? 'is-due' : ''}${active === keyOf(r) ? ' is-active' : ''}`.trim()} onRow={(r) => ({ onClick: () => choose(r) })} />
				)}
				<SwitchRow label="到期表一起交给 AI" checked={disp.showDiffList} onChange={(v) => onPatch({ showDiffList: v })} />
			</Card>
		);
	}
	renderTiming(){
		const { disp, birthMs, birthJd, events, onEvents } = this.props;
		const pts = this.natal();
		return (
			<>
				<XQSegmented aria-label="应期" value={this.state.timing} options={[{ value: 'due', label: '到期' }, { value: 'rectify', label: '校时' }]} onChange={(e) => this.setState({ timing: e.target.value })} />
				{this.state.timing === 'due' ? this.renderDue() : (
					<UranianRectify events={events} onChange={onEvents} birthMs={birthMs} birthJd={birthJd} natalPts={pts} mc={this.lonOf('natal', AstroConst.MC)} asc={this.lonOf('natal', AstroConst.ASC)}
						base={disp.dialBase} orb={disp.orb} saKey={disp.saKey} />
				)}
			</>
		);
	}

	// ── 资料:虚星 / 词典 ──
	renderTnp(){
		return (
			<Card title="八颗虚星" hint="盘上的位置按现值推算；旧值与初估只列出来对照。">
				{tnpReferenceList().map((r) => (
					<div className="xq-ger-entry" key={r.id}>
						<div className="xq-ger-entry-name">{glyphOf(r.id)}<span>{r.label}</span><small>{TNP_GROUP_LABEL[r.group]}</small></div>
						<div>{r.keyword}</div>
						<dl className="xq-ger-orbit">
							{[['公转周期（年）', r.periodB], ['旧值', r.periodA], ['初估', r.periodC], ['离太阳（天文单位）', r.au], ['每年走', r.motionA]].filter((x) => x[1] !== null && x[1] !== undefined).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
						</dl>
						<div>字形：{r.glyphDesc}</div>
					</div>
				))}
			</Card>
		);
	}
	lexicon(){
		const q = this.state.query.trim();
		return this.memo('lexicon', [q], () => {
			const hit = (texts) => !q || texts.some((t) => t && matchesUserQuery(`${t}`, q, { ci: false }));   // 界面是繁体时照屏幕输入繁体也能命中
			const pairName = (key) => key.split('|').map((id) => factorLabel(id)).join('/');
			const group = (name, table, texts, make) => ({ name, rows: Object.keys(table).filter((k) => hit(texts(k, table[k]))).map((k) => ({ key: k, ...make(k, table[k]) })) });
			return [
				group('因子基义', FACTOR_MEANINGS, (k, e) => [factorLabel(k), e.keyword], (k, e) => ({ name: <>{glyphOf(k)}<span>{factorLabel(k)}</span></>, lines: [e.keyword] })),
				group('个人点轴义', PAIR_MEANINGS, (k, e) => [pairName(k), e], (k, e) => ({ name: pairName(k), lines: [e] })),
				group('经典中点判语', CLASSIC_PAIR_MEANINGS, (k, e) => [pairName(k), e.principle, e.psych && e.psych.plus, e.psych && e.psych.minus, e.bio, e.socio], (k, e) => ({
					name: pairName(k),
					lines: [`原理：${e.principle}`].concat(e.psych ? [`心理 ＋:${e.psych.plus} ／ −:${e.psych.minus}`] : [], e.bio ? [`生理：${e.bio}（仅为体质倾向参考，不替代医疗诊断）`] : [], e.socio ? [`社会：${e.socio}`] : [],
						Object.keys(e.occupants || {}).map((c) => `＝${factorLabel(c)}:${e.occupants[c]}`)),
				})),
				group('含虚星图样例', PICTURE_MEANINGS, (k, e) => [pairName(k), e], (k, e) => ({ name: pairName(k), lines: [e] })),
				group('医学四液中点', MEDICAL_MIDPOINTS, (k, e) => [pairName(k), e.temperament, e.note], (k, e) => ({ name: `${pairName(k)} · ${e.temperament}`, lines: [e.note] })),
			].filter((g) => g.rows.length);
		});
	}
	renderReference(){
		const groups = this.state.library === 'lexicon' ? this.lexicon() : [];
		return (
			<>
				<XQSegmented aria-label="资料" value={this.state.library} options={[{ value: 'tnp', label: '虚星' }, { value: 'lexicon', label: '含义词典' }]} onChange={(e) => this.setState({ library: e.target.value })} />
				{this.state.library === 'tnp' ? this.renderTnp() : (
					<>
						<XQInput size="small" allowClear aria-label="查词典" placeholder="查一颗星、一对中点或一个词" value={this.state.query} onChange={(e) => this.setState({ query: e.target.value })} />
						{groups.length === 0 ? <Empty>没有找到</Empty> : groups.map((g) => (
							<Card key={g.name} title={g.name} extra={g.rows.length}>
								{g.rows.map((r) => <div className="xq-ger-entry" key={r.key}><div className="xq-ger-entry-name">{r.name}</div>{r.lines.map((t, i) => <div key={i}>{t}</div>)}</div>)}
							</Card>
						))}
					</>
				)}
			</>
		);
	}

	render(){
		const { tab } = this.props;
		const ready = this.natal().length > 0;
		const pages = [
			['axis', '指针', () => <Readout from={this.props.readout}>{(now) => this.renderAxis(now)}</Readout>], ['tree', '中点树', () => this.renderTree()], ['picture', '行星图', () => this.renderPicture()],
			['aspect', '相位', () => this.renderAspect()], ['timing', '应期', () => this.renderTiming()], ['reference', '资料', () => this.renderReference()],
		];
		return (
			<XQTabs className="horosa-inspector-tabs horosa-content-tabs xq-ger-tabs" size="small" activeKey={tab} onChange={this.onTab}>
				{pages.map(([key, label, draw]) => (
					<XQTabs.TabPane tab={label} key={key}><Pane>{tab !== key ? null : (ready || key === 'reference' ? draw() : <Empty>还没有本命盘</Empty>)}</Pane></XQTabs.TabPane>
				))}
			</XQTabs>
		);
	}
}
