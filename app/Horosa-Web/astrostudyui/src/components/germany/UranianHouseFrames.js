// 量化盘 · 六宫框:同一张本命盘用六种定宫法各看一遍(子午 / 上升 / 太阳 / 月亮 / 交点 / 地球)。
// 看一框 = 标准星盘(只换十二宫头,星位与字形照本命盘);六框并看 = 六张小轮,点一张就看它。
// 数据:/germany/midpoint(含 houseFrames)+ /chart。后端没给宫框时前端按等宫合成,子午局只是近似。
import React, { Component } from 'react';
import { claimTrigger, settleTrigger } from '../../utils/singleTrigger';   // 双触发收敛
import { signElementInk } from '../../utils/signElementInk';
import request from '../../utils/request';
import * as Constants from '../../utils/constants';
import * as AstroConst from '../../constants/AstroConst';
import * as AstroText from '../../constants/AstroText';
import { sideSectionIcon } from '../../constants/sideSectionIcons';
import { XQIconButton, XQSegmented, XQSideSection, XQState, XQTable } from '../xq-ui';
import AstroChart from '../astro/AstroChart';
import UranianFrameWheel from './UranianFrameWheel';
import MidpointOverlay from './MidpointOverlay';
import { equalHouseFramework, planetHouse } from '../../utils/uranianDial';
import { getStoredUranianDisplay, saveUranianDisplay, FRAME_OPTIONS } from './UranianDialStyle';
import { schoolToBackendParams } from './UranianSchools';
import { classicalBackendOverridesFromFields, chartOrbOverridesFromFields } from '../../utils/classicalChartGlobals';
import { visualFloorPx } from '../../utils/zoomDomain';   // 最小尺寸是屏幕可读意图(物理 px),壳缩放 z 下按 1/z 折算;z=1 恒等
import { createDeferredResizeObserver } from '../../utils/deferredResizeObserver';
import { Card, Field, GermanyShell, Pane, SystemSection, Tiles, TimePlaceSection, glyphOf, factorName } from './GermanyKit';
import { degMinText } from './uranianDialShared';
import { prefetchPost } from '../../utils/ownAxisStepPrefetch';

// 标准盘所需的「宫头对象」结构:{id:'House1'..'House12', lon, size, sign, signlon}。
// AstroChartCircle.desposeHouses/getHouse 消费 lon/size/sign/signlon/id;此处从框的 cusps[12] 派生。
// 导出供单测(纯函数,框→标准盘适配的核心逻辑)。
export function buildFrameHouseObjects(cusps){
	if (!Array.isArray(cusps) || cusps.length !== 12) return null;
	const norm = (x) => ((Number(x) % 360) + 360) % 360;
	return cusps.map((c, i) => {
		const lon = norm(c);
		const next = norm(cusps[(i + 1) % 12]);
		const size = norm(next - lon) || 30; // 子午局不等距同样照算;退化 0 时给 30 防除零
		const si = Math.floor(lon / 30) % 12;
		return {
			id: AstroConst.LIST_HOUSES[i],
			lon,
			size,
			sign: AstroConst.LIST_SIGNS[si],
			signlon: lon - si * 30,
		};
	});
}

// 把所选框的 cusps 嫁接到本命盘:浅克隆 chartObj + chart,只换 houses;objects/angles/lots 全用本命盘原值(保真)。
// 清掉 houseMap 记忆(getHouse 会按新 houses 重建);params 透传(界限环等沿用本命设置)。
// 导出供单测(纯函数,框→标准盘适配的核心逻辑)。
export function frameChartObjFromNatal(natalRoot, cusps){
	const root = (natalRoot && natalRoot.chart) ? natalRoot : null;
	if (!root) return null;
	const houses = buildFrameHouseObjects(cusps);
	if (!houses) return null;
	return {
		...root,
		houseMap: undefined,           // 强制 getHouse 用新 houses 重建(否则命中旧记忆)
		chart: { ...root.chart, houses },
	};
}

// 六框的名字见 UranianDialStyle(与 90° 盘的宫头线同一份);这里是各框怎么定宫
const FRAME_LABEL = FRAME_OPTIONS.reduce((m, o) => { m[o.value] = o.label; return m; }, {});
const FRAME_DESC = {
	meridian: '东点作 1 宫头、天顶作 10 宫头，按赤道分宫，各宫不等大。',
	ascendant: '上升作 1 宫头，十二宫等大。',
	sun: '太阳作 4 宫头，十二宫等大。',
	moon: '月亮作 10 宫头，十二宫等大。',
	node: '北交点作 1 宫头，十二宫等大。',
	earth: '0° 天秤作 1 宫头、0° 巨蟹作 10 宫头，人人都一样。',
};

// 落宫表/轮盘的参与点:行星+三王+南北交+Asc/MC+8 TNP+白羊点(与后端 pts 口径一致)。
const BODY_IDS = new Set([
	AstroConst.SUN, AstroConst.MOON, AstroConst.MERCURY, AstroConst.VENUS, AstroConst.MARS,
	AstroConst.JUPITER, AstroConst.SATURN, AstroConst.URANUS, AstroConst.NEPTUNE, AstroConst.PLUTO,
	AstroConst.NORTH_NODE, AstroConst.SOUTH_NODE, AstroConst.ASC, AstroConst.MC,
]);

const fv = (fields, key) => { const f = fields && fields[key]; return f ? f.value : undefined; };
const fmt = (val, pattern) => ((val && typeof val.format === 'function') ? val.format(pattern) : undefined);

function fieldsToParams(fields){
	if (!fields) return null;
	return {
		date: fmt(fv(fields, 'date'), 'YYYY/MM/DD'), time: fmt(fv(fields, 'time'), 'HH:mm:ss'),
		zone: fv(fields, 'zone') || '+08:00', lat: fv(fields, 'lat'), lon: fv(fields, 'lon'),
		gpsLat: fv(fields, 'gpsLat'), gpsLon: fv(fields, 'gpsLon'),
		hsys: fv(fields, 'hsys'), zodiacal: fv(fields, 'zodiacal'), siderealAyanamsa: fv(fields, 'siderealAyanamsa') || '',
		tradition: false, predictive: 0, name: fv(fields, 'name') || '', pos: fv(fields, 'pos') || '',
		// 古典设置单源接入;条件发送=默认态字节不变。
		...classicalBackendOverridesFromFields(fields),
		...chartOrbOverridesFromFields(fields),
	};
}
function paramsReady(p){
	if (!p) return false;
	return ['date', 'time', 'zone', 'lat', 'lon'].every((k) => p[k] !== undefined && p[k] !== null && `${p[k]}`.trim() !== '');
}

// 从 /chart + /germany/midpoint(tnp)取参与点 [{id,lon}](行星/角点/TNP + 白羊点 0°)。
function collectPoints(chartRoot, tnpArr){
	const inner = (chartRoot && chartRoot.chart) ? chartRoot.chart : (chartRoot || {});
	const out = []; const seen = new Set();
	const push = (id, lon) => { if (id && Number.isFinite(Number(lon)) && !seen.has(id)) { out.push({ id, lon: Number(lon) }); seen.add(id); } };
	(inner.objects || []).forEach((o) => { if (BODY_IDS.has(o.id)) push(o.id, o.lon); });
	(inner.angles || []).forEach((o) => { if (BODY_IDS.has(o.id)) push(o.id, o.lon); });
	(tnpArr || []).forEach((o) => push(o.id, o.lon));
	push(AstroConst.ARIES_POINT, 0); // 白羊点固定 0°
	return out;
}

// 后端缺 houseFrames 时:用各点黄经在前端等宫合成五框;子午局无法纯前端赤道分宫,回退「上升局」近似并标注。
function degradeFrames(points){
	const lonOf = (id) => { const p = (points || []).find((x) => x.id === id); return p ? p.lon : null; };
	const asc = lonOf(AstroConst.ASC), sun = lonOf(AstroConst.SUN), moon = lonOf(AstroConst.MOON), node = lonOf(AstroConst.NORTH_NODE);
	const mk = (first) => (first === null || first === undefined ? null : equalHouseFramework(first));
	const place = (cusps) => { const m = {}; (points || []).forEach((p) => { m[p.id] = planetHouse(p.lon, cusps); }); return m; };
	const build = (first, equal) => { const cusps = mk(first); return cusps ? { cusps, equal, firstCusp: ((first % 360) + 360) % 360, tenthCusp: cusps[9], placements: place(cusps) } : null; };
	const frames = {};
	// 子午局降级:无 houses_ex → 退化为「上升局」等宫近似(equal=true),UI 提示「近似」。
	if (asc !== null) frames.meridian = { ...build(asc, true), degraded: true };
	if (asc !== null) frames.ascendant = build(asc, true);
	if (sun !== null) frames.sun = build(sun - 90, true);
	if (moon !== null) frames.moon = build(moon + 90, true);
	if (node !== null) frames.node = build(node, true);
	frames.earth = build(180, true);
	return { frames, eastPoint: asc, mc: null, asc, _degraded: true };
}

export default class UranianHouseFrames extends Component {
	constructor(props){
		super(props);
		this.state = {
			frame: getStoredUranianDisplay().houseFrame,
			overview: false,            // 六框并看
			points: [],                 // [{id,lon}]
			houseFrames: null,          // { frames:{...}, eastPoint, mc, asc }
			degraded: false,            // 后端没给宫框 → 前端等宫合成
			loading: false, note: null, failed: false,
			active: null, mark: null,
			w: 0, h: 0,
		};
		this.unmounted = false;
		this.load = this.load.bind(this);
		this._measure = this._measure.bind(this);
		this.lonOf = this.lonOf.bind(this);
		this.setHost = (el) => { this._host = el; };
		if (this.props.hook) this.props.hook.fun = () => {
			if (this.unmounted) return;
			const { houseFrame } = getStoredUranianDisplay();   // 90° 盘那边换过框,回来时跟上
			if (houseFrame !== this.state.frame) this.setState({ frame: houseFrame });
			this.load(); this._measure();
		};
	}
	componentDidMount(){
		this.unmounted = false;
		this.load();
		if (this._host){ this._ro = createDeferredResizeObserver(this._measure); if (this._ro) this._ro.observe(this._host); }
		this._measure();
	}
	componentWillUnmount(){
		this.unmounted = true;
		if (this._ro){ this._ro.disconnect(); this._ro = null; }
	}
	componentDidUpdate(prev){
		if (prev.fields !== this.props.fields) this.load();
		if (prev.chart !== this.props.chart && this.state.active) this.setState({ active: null, mark: null });
	}
	_measure(){
		if (this.unmounted || !this._host) return;
		const w = this._host.clientWidth, h = this._host.clientHeight;
		if (w > 0 && h > 0 && (Math.abs(w - this.state.w) > 2 || Math.abs(h - this.state.h) > 2)) this.setState({ w, h });
	}

	// 停在黄道 / 宫制上:要画的盘与宫框先取好(请求体与 load 逐字相同)
	warm(fields){
		const params = fieldsToParams(fields);
		if (!paramsReady(params)) return null;
		return Promise.all([
			prefetchPost('/chart', { ...params, cid: null }),
			prefetchPost('/germany/midpoint', { ...params, ...schoolToBackendParams(getStoredUranianDisplay().school), frames: true }),
		]);
	}

	async load(){
		const params = fieldsToParams(this.props.fields);
		if (!paramsReady(params)){ this.setState({ note: '先在左边填好出生时间与地点', points: [], houseFrames: null }); return; }
		const sp = schoolToBackendParams(getStoredUranianDisplay().school);   // 取数时现读:流派在 90° 盘那边随时会换
		// 双触发收敛:挂钩与 componentDidUpdate 同一次改动各进一次 → 参数与流派全同的第二路跳过
		const framesTrig = claimTrigger(this, 'load', JSON.stringify([params, sp]));
		if (!framesTrig){ return; }
		const seq = this._seq = (this._seq || 0) + 1;
		const stale = () => this.unmounted || seq !== this._seq;
		this.setState({ loading: true, note: null, failed: false });
		try {
			const [chartData, mid] = await Promise.all([
				request(`${Constants.ServerRoot}/chart`, { body: JSON.stringify({ ...params, cid: null }), silent: true }),
				request(`${Constants.ServerRoot}/germany/midpoint`, { body: JSON.stringify({ ...params, ...sp, frames: true }), silent: true }),
			]);
			// 后端响应走 {ResultCode, Result} 信封,真值在 .Result(与 UranianDialMain 同口径);兜底取原对象。
			const chartObj = (chartData && chartData[Constants.ResultKey]) ? chartData[Constants.ResultKey] : chartData;
			const m = (mid && mid[Constants.ResultKey]) ? mid[Constants.ResultKey] : mid;
			if (!chartObj || !m) { settleTrigger(this, 'load', framesTrig, false); }   // request 吞错 resolve 空 → 同参允许重试
			if (stale()) return;
			if (!chartObj || !m) { this.setState({ loading: false, failed: true }); return; }
			const tnp = (m && m.tnp) || [];
			const points = collectPoints(chartObj, tnp);
			if (m && m.houseFrames && m.houseFrames.frames){
				this.setState({ points, houseFrames: m.houseFrames, degraded: false, loading: false });
			} else {
				// 后端缺 houseFrames(老服务)→ 前端等宫降级合成(子午局近似)。
				this.setState({ points, houseFrames: degradeFrames(points), degraded: true, loading: false });
			}
		} catch (e){
			settleTrigger(this, 'load', framesTrig, false);
			if (!stale()) this.setState({ loading: false, failed: true });
		}
	}

	frameData(key){
		const hf = this.state.houseFrames;
		return hf && hf.frames && hf.frames[key] ? hf.frames[key] : null;
	}
	// 「八颗虚星」关了就都不列(与 90° 盘同一个开关)
	points(){
		const all = this.state.points || [];
		if (getStoredUranianDisplay().showTnp !== false) return all;
		if (this._shown && this._shown.all === all) return this._shown.list;
		this._shown = { all, list: all.filter((p) => !AstroText.isUranian(p.id) || p.id === AstroConst.ARIES_POINT) };
		return this._shown.list;
	}
	lonOf(id){ const p = (this.state.points || []).find((x) => x.id === id); return p ? Number(p.lon) : NaN; }
	tableRows(key){
		const f = this.frameData(key);
		return this.points().map((p) => ({ id: p.id, lon: p.lon, house: f ? (f.placements && f.placements[p.id]) || planetHouse(p.lon, f.cusps) : 0 }))
			.sort((a, b) => (a.house - b.house) || (a.lon - b.lon));
	}
	chooseFrame(frame){
		this.setState({ frame, overview: false, active: null, mark: null });
		saveUranianDisplay({ houseFrame: frame });
	}
	pick(id){
		if (this.state.active === id) this.setState({ active: null, mark: null });
		else this.setState({ active: id, mark: { ids: [id], lon: NaN } });
	}
	openDrawer(key){ if (this.props.dispatch) this.props.dispatch({ type: 'astro/openDrawer', payload: { key } }); }

	renderLeft(){
		const { frame, overview } = this.state;
		return (
			<>
				<TimePlaceSection chart={this.props.chart} fields={this.props.fields} onChange={this.props.onChange} />
				<XQSideSection iconName={sideSectionIcon('houses')} title="六宫框" storageKey="germany.frames" className="horosa-side-input-section">
					<Field label="怎么看"><XQSegmented aria-label="怎么看" value={overview ? 'six' : 'one'} options={[{ value: 'one', label: '看一框' }, { value: 'six', label: '六框并看' }]} onChange={(e) => this.setState({ overview: e.target.value === 'six', active: null, mark: null })} /></Field>
					<Field label="哪一框"><Tiles label="哪一框" value={frame} options={FRAME_OPTIONS} onChange={(v) => this.chooseFrame(v)} /></Field>
				</XQSideSection>
				<SystemSection fields={this.props.fields} onChange={this.props.onChange} onWarm={(f) => this.warm(f)} />
			</>
		);
	}
	renderTable(){
		const { frame, active, degraded } = this.state;
		const rows = this.tableRows(frame);
		const f = this.frameData(frame);
		const columns = [
			{ title: '宫', dataIndex: 'house', key: 'house', width: 52, render: (n) => <span className={`xq-ger-house${n % 3 === 1 ? ' is-corner' : ''}`} title={n % 3 === 1 ? '角宫' : undefined}>{n || '—'}</span> },
			{ title: '星', dataIndex: 'id', key: 'id', render: (id) => <span className="xq-ger-cell">{glyphOf(id)}<span>{factorName(id)}</span></span> },
			{ title: '黄经', dataIndex: 'lon', key: 'lon', align: 'right', width: 104, render: (lon) => {
				const at = ((lon % 360) + 360) % 360, sign = AstroConst.LIST_SIGNS[Math.floor(at / 30) % 12];
				return <span className="xq-ger-cell"><span>{degMinText(at % 30)}</span><span className="xq-ger-glyph" style={{ color: signElementInk(sign) }} title={AstroText.AstroMsgCN[sign]}>{AstroText.AstroMsg[sign]}</span></span>;
			} },
		];
		const note = f && f.degraded ? '这次没有取到赤道分宫，子午局先按上升等宫近似。' : (degraded ? '这次没有取到宫框，先按等宫合成。' : null);
		return (
			<Pane>
				<Card title={`${FRAME_LABEL[frame]}落宫`} note={note} hint={FRAME_DESC[frame]}>
					<XQTable className="xq-ger-table" size="small" rowKey="id" columns={columns} dataSource={rows} pagination={false} locale={{ emptyText: this.state.note || '还没有数据' }}
						rowClassName={(r) => (active === r.id ? 'is-active' : '')} onRow={(r) => ({ onClick: () => this.pick(r.id) })} />
				</Card>
			</Pane>
		);
	}
	renderBoard(){
		const { overview, frame, note, failed, loading, w, h } = this.state;
		const current = this.frameData(frame);
		if (failed) return <XQState status="error" subject="六宫框" error="没有取到宫框" onRetry={this.load} />;
		if (!current) return <XQState status={loading ? 'loading' : 'empty'} title={note || undefined} />;
		if (overview){
			const size = Math.round(Math.max(visualFloorPx(180), Math.min((w - 60) / 3, (h - 90) / 2)));
			return (
				<div className="xq-ger-six">
					{FRAME_OPTIONS.map((o) => {
						const f = this.frameData(o.value);
						return (
							<button key={o.value} type="button" className={o.value === frame ? 'is-active' : ''} aria-label={o.label} onClick={() => this.chooseFrame(o.value)}>
								<span>{o.label}</span>
								{f ? <UranianFrameWheel cusps={f.cusps} points={this.points()} size={size} frameKey={o.value} label={o.label} /> : null}
							</button>
						);
					})}
				</div>
			);
		}
		const chart = this.frameChart(current);
		if (!chart) return <UranianFrameWheel cusps={current.cusps} points={this.points()} size={Math.round(Math.max(visualFloorPx(300), Math.min(w, h) - 24))} frameKey={frame} label={FRAME_LABEL[frame]} />;
		return (
			<>
				{/* 换框 = 换一套宫头:重建盘面,不沿用上一框的画法记忆 */}
				<AstroChart key={`frame-${frame}`} value={chart} wheelArt={this.props.wheelArt} chartStyle={this.props.chartStyle} chartDisplay={this.props.chartDisplay || AstroConst.CHART_DEFAULTOPTS}
					planetDisplay={this.props.planetDisplay} lotsDisplay={this.props.lotsDisplay} showAstroMeaning={this.props.showAstroMeaning} height="100%" />
				<MidpointOverlay mark={this.state.mark} lonOf={this.lonOf} asc={this.lonOf(AstroConst.ASC)} />
				<div className="horosa-chart-floating-tools">
					<XQIconButton size="small" iconName="chartPanel" tooltip="星盘设置" onClick={() => this.openDrawer('selectchartdisplay')} />
					<XQIconButton size="small" iconName="aspectGeo" tooltip="相位设置" onClick={() => this.openDrawer('selectasp')} />
				</div>
			</>
		);
	}
	// 把这一框的宫头嫁接到本命盘上;输入没变就给同一个对象,盘面不重画
	frameChart(f){
		const { chart } = this.props;
		if (!this._chart || this._chart.chart !== chart || this._chart.cusps !== f.cusps) this._chart = { chart, cusps: f.cusps, value: frameChartObjFromNatal(chart, f.cusps) };
		return this._chart.value;
	}

	render(){
		return (
			<GermanyShell {...this.props.nav} left={this.renderLeft()} right={this.renderTable()} boardRef={this.setHost} className={this.state.overview ? 'is-six' : 'is-wheel'}>
				{this.renderBoard()}
			</GermanyShell>
		);
	}
}
