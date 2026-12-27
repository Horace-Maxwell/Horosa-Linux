// 占星地图 · 平面看法(d3 + SVG)。画哪些线由线表定(utils/acgLineModel,地球仪照同一张画),这里只管落到平面上。
import { Component } from 'react';
import { clampChipTranslate, placeChip } from './acgLabelClamp';
import { TREASURE_ANGLE_WEIGHT, TREASURE_PLANET_WEIGHT, buildTreasureField, treasureScoreAt, treasureTint } from '../../utils/acgTreasureScore';
import { bodyName, buildAcgLines, lineChosen, ACG_ANGLES, ACG_ANGLE_CONST } from '../../utils/acgLineModel';
import { Glyph } from './acgMarks';
import { watchChartAppearance } from '../../utils/chartDrawGuard';
import * as d3 from 'd3';
import * as AstroConst from '../../constants/AstroConst';
import world from './world.geo.json';
import { pointerToLocal } from '../../utils/zoomDomain';
import { createDeferredResizeObserver } from '../../utils/deferredResizeObserver';

// Two appearance themes (follow the app's data-horosa-appearance). Planet colours stay
// recognisable but are deepened in light mode; the casing/label-chip flip so lines and
// labels read on either basemap.
// 海陆底色与地球仪(globe/tone.js)同一个色系:两种看法像同一张图。
const THEMES = {
	dark: {
		ocean: '#0e1521', land: '#1d2735', border: '#33445a', grid: '#2a384d', gridOpacity: 0.55,
		casing: 'rgba(7,11,18,0.62)',
		chipBg: '#0f141c', chipBorder: 'rgba(222,228,238,0.9)',
		geo: { equator: '#7f8a99', ecliptic: '#c9a227', tropic: '#6f7a8a', paran: '#9aa6cc', eclipse: '#ff8f6b', climes: '#6fb3a8' },
		markerFill: '#ffffff', markerStroke: 'rgba(7,11,18,0.7)',
		tipBg: 'rgba(16,20,28,0.95)', tipFg: '#f0f3f8', tipBorder: 'rgba(255,255,255,0.12)',
		colors: {
			Sun: '#F2A93B', Moon: '#A7BAE9', Mercury: '#3FB8A4', Venus: '#E676AB', Mars: '#E63931',
			Jupiter: '#8B84F3', Saturn: '#B28643', Uranus: '#2EC3D5', Neptune: '#5897E9', Pluto: '#BCC1C7',
			'North Node': '#E1884F', 'South Node': '#C9B181', Chiron: '#289630',
			'Dark Moon': '#9472B1', 'Purple Clouds': '#CC69F1',
			Ceres: '#82B16B', Pallas: '#CA99D6', Juno: '#FEBE97', Vesta: '#D57671', Eris: '#8C95A8',
		},
	},
	light: {
		ocean: '#e9eff6', land: '#f4f2ea', border: '#c6ccd5', grid: '#d4dbe3', gridOpacity: 0.85,
		casing: 'rgba(255,255,255,0.92)',
		chipBg: '#ffffff', chipBorder: 'rgba(40,46,58,0.88)',
		geo: { equator: '#7d8896', ecliptic: '#b07d14', tropic: '#798595', paran: '#5b6b86', eclipse: '#c2410c', climes: '#2f7a6f' },
		markerFill: '#222831', markerStroke: 'rgba(255,255,255,0.92)',
		tipBg: 'rgba(28,33,42,0.96)', tipFg: '#f4f6fa', tipBorder: 'rgba(0,0,0,0.18)',
		// 亮底标签字 ≥ 3:1(日 #DD8E12 / 婚神 #C48328 / 回归线 #9aa3af 旧值在白底片 2.2–2.7:1,同色相压深);
		// 同图 20 体两两 CIEDE2000 ≥ 12(压深后日 / 婚神只差 2.1、日 / 北交 8.6,线与标签分不出;婚神改偏棕、北交偏橙,合同测试看守)
		colors: {
			Sun: '#A87406', Moon: '#396CB0', Mercury: '#049886', Venus: '#CB4F8E', Mars: '#E22B07',
			Jupiter: '#594BBB', Saturn: '#7A5A27', Uranus: '#108CA0', Neptune: '#034388', Pluto: '#4D5055',
			'North Node': '#AF5504', 'South Node': '#8A7D4C', Chiron: '#1E7424',
			'Dark Moon': '#715185', 'Purple Clouds': '#A72AA7',
			Ceres: '#619347', Pallas: '#A169B7', Juno: '#AF7C59', Vesta: '#AD5349', Eris: '#697284',
		},
	},
};

// 供罗盘盘面等外部组件取同款行星色(按外观主题)。
export function acgColors(dark) { return (dark ? THEMES.dark : THEMES.light).colors; }

// Basemap style presets (original designs; orthogonal to light/dark). Each only
// overrides terrain tones — geo/planet colours come from the theme.
const STYLES = {
	classic: { name: '标准', light: {}, dark: {} },
	minimal: {
		name: '简约',
		light: { land: '#eef0ed', border: '#dde0e1', grid: '#e7eaed', gridOpacity: 0.3 },
		dark: { land: '#161c26', border: '#212a38', grid: '#1b2430', gridOpacity: 0.28 },
	},
	atlas: {
		name: '政区',
		light: { ocean: '#cfe1ef', land: '#ece4d2', border: '#b6a888', grid: '#bcc8d4', gridOpacity: 0.55 },
		dark: { ocean: '#0a121f', land: '#27313f', border: '#48586f', grid: '#30404f', gridOpacity: 0.6 },
	},
	noir: {
		name: '单色',
		light: { ocean: '#ebebec', land: '#d8d8da', border: '#bcbcbf', grid: '#dedee0', gridOpacity: 0.45 },
		dark: { ocean: '#0c0c0e', land: '#1c1c20', border: '#35353b', grid: '#212125', gridOpacity: 0.45 },
	},
};

export function readAppearance() {
	if (typeof document !== 'undefined') {
		const a = document.documentElement.getAttribute('data-horosa-appearance');
		if (a === 'dark' || a === 'light') return a;
	}
	if (typeof window !== 'undefined' && window.matchMedia) {
		return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
	}
	return 'light';
}

// 某种外观 + 某种底图样式的整套配色(平面图与地球仪同一份)
export function acgTheme(appearance, mapStyle) {
	const style = STYLES[mapStyle] || STYLES.classic;
	return Object.assign({}, THEMES[appearance] || THEMES.light, style[appearance] || {});
}

// Split a lat/lon polyline at the antimeridian, INTERPOLATING the crossing so each
// segment reaches the ±180 edge — lines flow off one edge and back on the other with
// no visible gap. Returns arrays of [lon,lat].
function splitAtDateline(points) {
	const segs = [];
	let cur = [];
	let prev = null;
	for (let i = 0; i < points.length; i++) {
		const p = points[i];
		if (prev !== null && Math.abs(p.lon - prev.lon) > 180) {
			let pU = p.lon;
			if (p.lon - prev.lon > 180) pU = p.lon - 360;
			else if (p.lon - prev.lon < -180) pU = p.lon + 360;
			const edge = pU > prev.lon ? 180 : -180;
			const t = (edge - prev.lon) / (pU - prev.lon);
			const latCross = prev.lat + t * (p.lat - prev.lat);
			cur.push([edge, latCross]);
			if (cur.length > 1) segs.push(cur);
			cur = [[-edge, latCross]];
		}
		cur.push([p.lon, p.lat]);
		prev = p;
	}
	if (cur.length > 1) segs.push(cur);
	return segs;
}

// 整圈纬线:每 2° 一点(两点之间画的是大圆,点太疏会往极点方向鼓起来)
function parallelCoords(lat) {
	const out = [];
	for (let lon = -180; lon <= 180; lon += 2) out.push([lon, lat]);
	return out;
}

const REDRAW_PROPS = ['value', 'lines', 'showGeo', 'showLS', 'showParans', 'showLabels', 'paranAll', 'showAspects', 'showPoints', 'showMidpoints', 'showLots', 'showVibration', 'showRelCross',
	'showZones', 'zoneWidth', 'showCrossings', 'showGeodetic', 'showCuspLines', 'showStars', 'showStarParans', 'showTreasure', 'climes', 'climesObliquity', 'clickMarker', 'picked'];

class AcgD3Map extends Component {
	constructor(props) {
		super(props);
		this.state = { tip: null, themeName: readAppearance() };
		this.svgRef = { current: null };
		this.hostRef = { current: null };
		this.projection = null;
		this.path = null;
		this.size = { w: 0, h: 0 };
		this.theme = this.computeTheme();
		this.onResize = this.onResize.bind(this);
		this.onAppearance = this.onAppearance.bind(this);
	}

	computeTheme() { return acgTheme(this.state.themeName, this.props.mapStyle); }

	componentDidMount() {
		this.ro = createDeferredResizeObserver(this.onResize);
		if (this.ro && this.hostRef.current) this.ro.observe(this.hostRef.current);
		this._detachAppearance = watchChartAppearance(this.onAppearance);
		if (this.props.paused) this._stale = 'all'; else this.rebuild();
	}

	// 地球仪开着时(paused)这里不画,只记下欠着(底图也要换 = 'all',只是线变了 = 'lines');露出来那一刻补一次
	componentDidUpdate(prevProps, prevState) {
		const whole = prevState.themeName !== this.state.themeName || prevProps.projection !== this.props.projection || prevProps.mapStyle !== this.props.mapStyle;
		const lines = REDRAW_PROPS.some((k) => prevProps[k] !== this.props[k]);
		if (this.props.paused) { if (whole) this._stale = 'all'; else if (lines && !this._stale) this._stale = 'lines'; return; }
		if (whole || this._stale === 'all') this.rebuild(); else if (lines || this._stale) this.drawAll();
		const m = this.props.clickMarker;
		if (prevProps.paused && m && this.props.coverRight) this.show(m.lat, m.lon, { cover: this.props.coverRight, instant: true });      // 从地球仪回来:那个地方别落在面板底下
	}

	componentWillUnmount() {
		if (this.ro) this.ro.disconnect();
		if(this._detachAppearance){ this._detachAppearance(); this._detachAppearance = null; }
	}

	onAppearance() {
		const n = readAppearance();
		if (n !== this.state.themeName) this.setState({ themeName: n });
	}

	onResize() {
		const host = this.hostRef.current;
		if (!host) return;
		if (host.clientWidth === this.size.w && host.clientHeight === this.size.h) return;
		if (this.props.paused) { this._stale = 'all'; return; }
		this.rebuild();
	}

	makeProjection(w, h) {
		const proj = this.props.projection === 'mercator' ? d3.geoMercator().clipExtent([[0, 0], [w, h]]) : d3.geoEquirectangular();
		proj.fitSize([w, h], { type: 'Sphere' });
		return proj;
	}

	rebuild() {
		const host = this.hostRef.current;
		const svg = this.svgRef.current;
		if (!host || !svg) return;
		this.theme = this.computeTheme();
		const th = this.theme;
		const w = host.clientWidth || 960;
		const h = host.clientHeight || 480;
		this.size = { w, h };
		this.projection = this.makeProjection(w, h);
		this.path = d3.geoPath(this.projection);

		const sel = d3.select(svg);
		sel.selectAll('*').remove();
		sel.attr('width', w).attr('height', h).attr('viewBox', `0 0 ${w} ${h}`);

		const root = sel.append('g').attr('class', 'acg-zoom');
		this.root = root;

		root.append('path').datum({ type: 'Sphere' }).attr('d', this.path).attr('fill', th.ocean).attr('stroke', 'none');
		root.append('path').datum(d3.geoGraticule10()).attr('d', this.path).attr('fill', 'none')
			.attr('stroke', th.grid).attr('stroke-width', 0.4).attr('opacity', th.gridOpacity);
		root.append('g').selectAll('path').data(world.features).enter().append('path')
			.attr('d', this.path).attr('fill', th.land).attr('stroke', th.border).attr('stroke-width', 0.4);

		this.heatG = root.append('g').attr('class', 'acg-heat').style('pointer-events', 'none');
		this.zoneG = root.append('g').attr('class', 'acg-zones').style('pointer-events', 'none');
		this.geoG = root.append('g').attr('class', 'acg-geo');
		this.paranG = root.append('g').attr('class', 'acg-paran');
		this.lsG = root.append('g').attr('class', 'acg-ls');
		this.lineG = root.append('g').attr('class', 'acg-lines');
		this.labelG = root.append('g').attr('class', 'acg-labels').style('pointer-events', 'none');
		this.markerG = root.append('g').attr('class', 'acg-markers').style('pointer-events', 'none');

		this.zoomBehavior = d3.zoom().scaleExtent([1, 14]).on('zoom', (ev) => root.attr('transform', ev.transform));
		sel.call(this.zoomBehavior);
		// d3-zoom 状态存在 svg 节点(__zoom),selectAll('*').remove() 清不掉:
		// 缩放后切主题/投影/resize 重建,新 root 在原点而 zoomTransform 仍是旧值 →
		// 点击反演坐标错位 + 首个滚轮手势跳回旧缩放。重建时把旧 transform 重放到新 root。
		sel.call(this.zoomBehavior.transform, this.goal || d3.zoomTransform(svg));
		this.goal = null;

		sel.on('click', (ev) => {
			if (!this.props.onMapClick || !this.projection) return;
			const [mx, my] = d3.pointer(ev, svg);
			const t = d3.zoomTransform(svg);
			const inv = this.projection.invert([(mx - t.x) / t.k, (my - t.y) / t.k]);
			// 地图外的空白(上下留边、墨卡托极区之外)反算得出数、但那里没有地方,不当落点
			if (inv && isFinite(inv[0]) && isFinite(inv[1]) && Math.abs(inv[0]) <= 180 && Math.abs(inv[1]) <= 90) this.props.onMapClick(inv[1], inv[0]);
		});

		this.drawAll();
	}

	// ---------- 视野(底部按钮与键盘用;鼠标滚轮拖动由 d3 自己管)----------
	zoomBy(k) { if (this.zoomBehavior) d3.select(this.svgRef.current).transition().duration(180).call(this.zoomBehavior.scaleBy, k); }
	panBy(x, y) { if (this.zoomBehavior) d3.select(this.svgRef.current).call(this.zoomBehavior.translateBy, x / this.zoomScale(), y / this.zoomScale()); }
	resetView() { if (this.zoomBehavior) d3.select(this.svgRef.current).transition().duration(240).call(this.zoomBehavior.transform, d3.zoomIdentity); }
	zoomScale() { return this.svgRef.current ? d3.zoomTransform(this.svgRef.current).k : 1; }
	moveTo(t, ms) {
		this.goal = t;                                                          // 走到一半又重建(改了尺寸、换了外观)时直接到位
		d3.select(this.svgRef.current).transition().duration(ms).call(this.zoomBehavior.transform, t).on('end interrupt', () => { if (this.goal === t) this.goal = null; });
	}
	// 让某地看得见:放大过且 center → 移到正中;被右边的面板盖住(cover = 盖住多宽)→ 往左挪到露出来为止。本来就看得见的不动
	show(lat, lon, { cover = 0, center = false, instant = false } = {}) {
		const xy = this.zoomBehavior && this.projection && this.projection([lon, lat]);
		if (!xy || !isFinite(xy[1])) return;
		const now = this.goal || d3.zoomTransform(this.svgRef.current), room = this.size.w - cover, x = now.applyX(xy[0]), y = now.applyY(xy[1]);
		const middle = center && now.k > 1.01, hidden = cover > 0 && x > room - 40;
		if (!middle && !hidden) return;
		// 挪多少:图的右缘刚好贴着面板就够;放大过的挪到露出来的七成处;至少离面板 60px
		const edge = now.applyX(this.projection([180, 0])[0]), shift = Math.min(Math.max(room - edge, room * 0.72 - x), room - 60 - x);
		const at = d3.zoomIdentity.translate(middle ? room / 2 - xy[0] * now.k : now.x + shift, middle ? this.size.h / 2 - y + now.y : now.y).scale(now.k);
		if (hidden && !middle) this.lent = { from: this.lent && `${this.lent.to}` === `${now}` ? this.lent.from : now, to: at };
		if (instant) d3.select(this.svgRef.current).call(this.zoomBehavior.transform, at); else this.moveTo(at, 280);
	}
	// 面板收起:为它让开的那一下挪回去;其间自己拖过、缩放过就不动
	unshow() {
		const lent = this.lent;
		this.lent = null;
		if (lent && this.svgRef.current && `${this.goal || d3.zoomTransform(this.svgRef.current)}` === `${lent.to}`) this.moveTo(lent.from, 240);
	}
	// 平面图此刻的比例与原点(每弧度多少像素、0°N 0°E 落在哪):地球仪摊平时照它收尾
	placement() {
		const host = this.hostRef.current, w = host ? host.clientWidth : 0, h = host ? host.clientHeight : 0;
		if (this._stale === 'all' && w && h && (this.size.w !== w || this.size.h !== h)) { this.size = { w, h }; this.projection = this.makeProjection(w, h); }      // 藏着的时候窗口改过大小:先按新尺寸定好,图随后补画
		const xy = this.projection && this.projection([0, 0]);
		if (!xy) return null;
		const t = d3.zoomTransform(this.svgRef.current);
		return { scale: this.projection.scale() * t.k, x: xy[0] * t.k + t.x, y: xy[1] * t.k + t.y, mercator: this.props.projection === 'mercator' };
	}

	showTip(ev, g, t) {
		const host = this.hostRef.current;
		if (!host) return;
		// 提示卡绝对定位在宿主里(布局域):鼠标位移(视觉域)按「宿主布局宽 ÷ rect 宽」折回,缩放档下才贴着鼠标。
		const p = pointerToLocal(ev, host);
		this.setState({ tip: { x: p.x + 14, y: p.y + 14, g, t } });
	}
	hideTip() { this.setState({ tip: null }); }

	stroke(group, d, { color, width, dash, g, t, casing, opacity = 1, fade = 1, body }) {
		const under = casing ? group.append('path').attr('d', d).attr('fill', 'none')
			.attr('stroke', this.theme.casing).attr('stroke-width', width + 1.8)
			.attr('stroke-linecap', 'round').attr('stroke-linejoin', 'round') : null;
		const line = group.append('path').attr('d', d).attr('fill', 'none')
			.attr('stroke', color).attr('stroke-width', width).attr('stroke-dasharray', dash || null)
			.attr('stroke-linecap', 'round').attr('stroke-linejoin', 'round');
		if (t || g) {
			line.style('cursor', 'pointer')
				.on('mouseover', (ev) => { line.attr('stroke-width', width + 1.4); this.showTip(ev, g, t); })
				.on('mousemove', (ev) => this.showTip(ev, g, t))
				.on('mouseout', () => { line.attr('stroke-width', width); this.hideTip(); });
		}
		if (body && this.props.onPick) line.on('click', (ev) => { ev.stopPropagation(); this.hideTip(); this.props.onPick(body); });      // 点四角线 = 只看这颗星(与地球仪同一动作);别处照旧开落点
		if (opacity * fade < 1) line.attr('opacity', opacity * fade);
		if (under && fade < 1) under.attr('opacity', fade);
		return line;
	}

	// label as a small chip: rounded rect (theme bg + frame) with the glyph inside.
	// slide(px) = 沿这条线挪开 px 之后落在哪;两条线挨得近、标签叠住时用它让位
	label(lonlat, glyphText, color, slide) {
		let xy = this.projection(lonlat);
		if (!xy || !isFinite(xy[0]) || !isFinite(xy[1])) return;
		const th = this.theme;
		const g = this.labelG.append('g').attr('transform', `translate(${xy[0].toFixed(1)},${xy[1].toFixed(1)})`);
		const text = g.append('text').attr('text-anchor', 'middle').attr('dominant-baseline', 'central')
			.attr('font-family', AstroConst.AstroFont).attr('font-size', 12).attr('fill', color)
			// inline style beats the global `text { stroke }` rule that otherwise outlines the glyph
			.style('stroke', 'none').style('paint-order', 'fill').text(glyphText);
		let bb;
		try { bb = text.node().getBBox(); } catch (e) { bb = { x: -9, y: -7, width: 18, height: 14 }; }
		const px = 3.5, py = 2, high = bb.height + 2 * py + 2, half = bb.width / 2 + px;
		const clear = (p) => !this.chips.some((c) => Math.abs(c[0] - p[0]) < half + c[2] && Math.abs(c[1] - p[1]) < high - 1);
		if (slide && !clear(xy)) xy = [1, -1, 2, -2, 3].map((k) => slide(k * high)).find((p) => p && isFinite(p[0]) && isFinite(p[1]) && clear(p)) || xy;
		this.chips.push([xy[0], xy[1], half]);
		g.attr('transform', `translate(${xy[0].toFixed(1)},${xy[1].toFixed(1)})`);
		// 收进画布:投影点贴边时芯片按点居中会有一半落在画布外(svg 裁掉 3–4px);放得下时位置不变
		placeChip(g, xy, bb, { x: px, y: py }, this.size);
		g.insert('rect', 'text')
			.attr('x', (bb.x - px).toFixed(1)).attr('y', (bb.y - py).toFixed(1))
			.attr('width', (bb.width + 2 * px).toFixed(1)).attr('height', (bb.height + 2 * py).toFixed(1))
			.attr('rx', 3).attr('ry', 3)
			.attr('fill', th.chipBg).attr('stroke', th.chipBorder).attr('stroke-width', 0.9).attr('opacity', 0.97);
	}

	// 恒星名:光字不带底片,同样收进画布(与芯片同一收边函数;外框按画布坐标量,换算成相对投影点的偏移)
	starLabel(at, name, color) {
		const xy = this.projection([at.lon, at.lat]);
		if (!xy || !isFinite(xy[0]) || !isFinite(xy[1])) return;
		const tn = this.labelG.append('text').attr('x', xy[0].toFixed(1)).attr('y', xy[1].toFixed(1)).attr('text-anchor', 'middle')
			.attr('font-size', 9).attr('fill', color).style('stroke', 'none').text(name);
		let sb = null;
		try { sb = tn.node().getBBox(); } catch (e) { sb = null; }
		if (sb && sb.width > 0) {
			const c = clampChipTranslate(xy[0], xy[1], { x: sb.x - xy[0], y: sb.y - xy[1], width: sb.width, height: sb.height }, { x: 0, y: 0 }, this.size.w, this.size.h);
			if (c.x !== xy[0] || c.y !== xy[1]) tn.attr('x', c.x.toFixed(1)).attr('y', c.y.toFixed(1));
		}
	}

	// 气候带名:带底片,保证明暗两主题都读得清;相邻两带只差 3–4°,线表里已按单双号错开经度
	climeLabel(at, name) {
		const th = this.theme;
		const xy = this.projection([at.lon, at.lat]);
		if (!xy || !isFinite(xy[0]) || !isFinite(xy[1])) return;
		const g = this.labelG.append('g').attr('class', 'acg-clime-label')
			.attr('transform', `translate(${(xy[0] + 4).toFixed(1)},${xy[1].toFixed(1)})`);
		const text = g.append('text').attr('x', 0).attr('y', 0).attr('dominant-baseline', 'central').attr('font-size', 10.5)
			.attr('fill', th.geo.climes).style('stroke', 'none').style('font-weight', 600).text(name);
		let bb;
		try { bb = text.node().getBBox(); } catch (e) { bb = { x: 0, y: -7, width: 80, height: 14 }; }
		g.insert('rect', 'text')
			.attr('x', (bb.x - 3).toFixed(1)).attr('y', (bb.y - 1.5).toFixed(1))
			.attr('width', (bb.width + 6).toFixed(1)).attr('height', (bb.height + 3).toFixed(1))
			.attr('rx', 3).attr('ry', 3)
			.attr('fill', th.chipBg).attr('stroke', th.geo.climes).attr('stroke-width', 0.8).attr('opacity', 0.92);
	}

	// 沿线让位:竖线上下挪(天底线往上),曲线取高低差合适的那个点
	slideAlong(it) {
		const at = this.projection([it.label.at.lon, it.label.at.lat]);
		if (it.kind === 'meridian') return (px) => [at[0], at[1] + (it.label.at.lat < 0 ? -px : px)];
		const near = (it.pts || []).filter((p) => Math.abs(p.lon - it.label.at.lon) < 60).map((p) => this.projection([p.lon, p.lat]));
		return (px) => near.reduce((best, p) => (!best || Math.abs(p[1] - at[1] - px) < Math.abs(best[1] - at[1] - px) ? p : best), null);
	}

	drawAll() {
		if (!this.root || !this.path) return;
		this._stale = null;
		[this.heatG, this.zoneG, this.geoG, this.paranG, this.lsG, this.lineG, this.labelG, this.markerG].forEach((g) => g && g.selectAll('*').remove());
		this.chips = [];                                                         // 已经放下的标签 [x, y, 半宽]
		const data = this.props.value;
		const picked = this.props.picked;
		if (data && data.planets && this.props.showTreasure) this.drawTreasure(data);
		if (data && data.planets && this.props.showZones) this.drawZones(data);
		const groups = { geo: this.geoG, paran: this.paranG, ls: this.lsG, line: this.lineG };
		buildAcgLines(this.props, this.theme, this.state.themeName === 'dark').forEach((it) => {
			const group = groups[it.group];
			const fade = picked && it.body !== picked && it.group !== 'geo' ? 0.22 : 1;   // 选中一颗星:别的线退淡
			if (it.kind === 'point') { this.drawPoint(group, it, fade); return; }
			const look = { color: it.color, width: it.width, dash: it.dash, g: it.glyph, t: it.text, casing: it.casing, opacity: it.opacity, fade, body: it.shape ? it.body : null };
			const draw = (coordinates) => this.stroke(group, this.path({ type: 'LineString', coordinates }), look);
			if (it.kind === 'meridian') draw([[it.lon, -it.span], [it.lon, it.span]]);
			else if (it.kind === 'parallel') draw(parallelCoords(it.lat));
			else splitAtDateline(it.pts).forEach(draw);
			const lb = it.label;
			if (!lb || fade < 1) return;
			if (lb.kind === 'star') this.starLabel(lb.at, lb.text, it.color);
			else if (lb.kind === 'clime') this.climeLabel(lb.at, lb.text);
			else this.label([lb.at.lon, lb.at.lat], lb.glyph, it.color, this.slideAlong(it));
		});
		this.drawMarkers();
	}

	// 星下点(圆点;超界的外圈换橙)/ 交叉点(菱形)/ 食甚点(圆点,可悬停)
	drawPoint(group, it, fade) {
		const th = this.theme;
		const xy = this.projection([it.at.lon, it.at.lat]);
		if (!xy || !isFinite(xy[0]) || !isFinite(xy[1])) return;
		if (it.mark === 'crossing') {
			const s = it.size;
			group.append('path')
				.attr('d', `M${xy[0].toFixed(1)},${(xy[1] - s).toFixed(1)} L${(xy[0] + s).toFixed(1)},${xy[1].toFixed(1)} L${xy[0].toFixed(1)},${(xy[1] + s).toFixed(1)} L${(xy[0] - s).toFixed(1)},${xy[1].toFixed(1)} Z`)
				.attr('fill', it.color).attr('stroke', th.casing).attr('stroke-width', it.width).attr('opacity', it.opacity * fade)
				.append('title').text(it.text);
			return;
		}
		if (it.mark === 'eclipse') {
			group.append('circle').attr('cx', xy[0]).attr('cy', xy[1]).attr('r', 4.5)
				.attr('fill', it.color).attr('stroke', th.casing).attr('stroke-width', 1.5)
				.style('cursor', 'pointer')
				.on('mouseover', (ev) => this.showTip(ev, null, it.text))
				.on('mousemove', (ev) => this.showTip(ev, null, it.text))
				.on('mouseout', () => this.hideTip());
			return;
		}
		const c = group.append('circle').attr('cx', xy[0].toFixed(1)).attr('cy', xy[1].toFixed(1))
			.attr('r', it.oob ? 3.6 : 2.4).attr('fill', it.color)
			.attr('stroke', it.oob ? '#e0603a' : th.casing).attr('stroke-width', it.oob ? 1.6 : 0.8);
		if (fade < 1) c.attr('opacity', fade);
		c.append('title').text(it.text);
	}

	// 影响带:行星线两侧半透明带。1°纬=69mi;子午线经度宽 = halfDeg/cosφ(向极加宽)→ 多边形;
	// 升落曲线 = 粗半透明描边(px 由投影度→px 换算,离赤道远处是示意;逐点真公里数看地球仪)。仅对选中的主线绘制,组序在线下。
	drawZones(data) {
		const halfDeg = (this.props.zoneWidth || 600) / 69.0;
		const p0 = this.projection([0, 0]);
		const p10 = this.projection([10, 0]);
		const pxDeg = (p0 && p10) ? Math.abs(p10[0] - p0[0]) / 10 : 5;
		Object.keys(data.planets).forEach((pk) => {
			const L = data.planets[pk].lines || {};
			const color = this.theme.colors[pk] || '#888';
			const fade = this.props.picked && this.props.picked !== pk ? 0.22 : 1;
			ACG_ANGLES.forEach((field) => {
				if (!lineChosen(this.props.lines, pk, field)) return;
				if (field === 'mc' || field === 'ic') {
					const lon = L[field] && L[field].lon;
					if (lon === undefined || lon === null) return;
					const left = [], right = [];
					for (let la = -80; la <= 80; la += 4) {
						const w = halfDeg / Math.max(0.18, Math.cos(la * Math.PI / 180));
						left.push([lon - w, la]); right.push([lon + w, la]);
					}
					const poly = left.concat(right.reverse()); poly.push(left[0]);
					this.zoneG.append('path').attr('d', this.path({ type: 'Polygon', coordinates: [poly] }))
						.attr('fill', color).attr('opacity', 0.07 * fade).attr('stroke', 'none');
				} else {
					const pts = L[field];
					if (!pts || !pts.length) return;
					splitAtDateline(pts).forEach((seg) => {
						this.zoneG.append('path').attr('d', this.path({ type: 'LineString', coordinates: seg }))
							.attr('fill', 'none').attr('stroke', color).attr('opacity', 0.055 * fade)
							.attr('stroke-width', Math.min(120, halfDeg * 2 * pxDeg)).attr('stroke-linecap', 'round');
					});
				}
			});
		});
	}

	// ── 寻宝图(Treasure Map)自研透明评分热力 ────────────────────────────────
	// 评分 = Σ 行星权重 × 角点系数 × exp(−½(d/σ)²);d=该点到线的角距(经差×cosφ 近似),
	// σ=2.5°、8°截断(1°≈70mi/111km 衰减锚);只计当前选中的行星线(可自行"定主题")。
	// 权重(古典吉凶,完全公开):木/金+2 日/月+1 水+0.5 | 土−2 火−1.5 冥−1 天/海−0.5;
	// MC/ASC×1、IC/DSC×0.75。金色=有利集中带,蓝色=压力集中带。纯渲染层:不改任何后端数据。
	drawTreasure(data) {
		if (!this.heatG || !this.projection || !data || !data.planets) return;
		const { w, h } = this.size;
		if (!w || !h || typeof document === 'undefined') return;
		const dark = this.state.themeName === 'dark';
		const key = `${this.props.projection}|${w}x${h}|${dark}`;
		if (!(this._heatUrl && this._heatData === data && this._heatLines === this.props.lines && this._heatKey === key)) {
			// 权重、建场、逐点评分 = utils/acgTreasureScore.js(与文字版落点评分同一份)
			const field = buildTreasureField(data, (pk, f) => lineChosen(this.props.lines, pk, f));
			if (!field.meridians.length && !field.curves.length) return;
			const scale = 3;
			const gw = Math.ceil(w / scale), gh = Math.ceil(h / scale);
			const canvas = document.createElement('canvas');
			canvas.width = gw; canvas.height = gh;
			const ctx = canvas.getContext && canvas.getContext('2d');
			if (!ctx) return;   // SSR/jsdom 无 canvas → 静默跳过
			const img = ctx.createImageData(gw, gh);
			for (let y = 0; y < gh; y++) {
				for (let x = 0; x < gw; x++) {
					const inv = this.projection.invert([x * scale + scale / 2, y * scale + scale / 2]);
					if (!inv || !isFinite(inv[0]) || !isFinite(inv[1])) continue;
					const lon = inv[0], lat = inv[1];
					if (lat > 85 || lat < -85) continue;
					const tint = treasureTint(treasureScoreAt(field, lat, lon), dark);
					if (tint) img.data.set(tint, (y * gw + x) * 4);
				}
			}
			ctx.putImageData(img, 0, 0);
			let url;
			try { url = canvas.toDataURL(); } catch (e) { return; }
			this._heatData = data; this._heatLines = this.props.lines; this._heatKey = key; this._heatUrl = url;
		}
		this.heatG.append('image')
			.attr('href', this._heatUrl).attr('xlink:href', this._heatUrl)
			.attr('x', 0).attr('y', 0).attr('width', w).attr('height', h)
			.attr('preserveAspectRatio', 'none').attr('opacity', 0.9);
	}

	drawMarkers() {
		if (!this.markerG) return;
		const data = this.props.value;
		const th = this.theme;
		if (data && data.meta && data.meta.birth) {
			const b = data.meta.birth;
			const xy = this.projection([b.lon, b.lat]);
			if (xy && isFinite(xy[0])) {
				this.markerG.append('circle').attr('cx', xy[0]).attr('cy', xy[1]).attr('r', 4)
					.attr('fill', th.markerFill).attr('stroke', th.markerStroke).attr('stroke-width', 2);
			}
		}
		const m = this.props.clickMarker;
		if (m && typeof m.lat === 'number') {
			const xy = this.projection([m.lon, m.lat]);
			if (xy && isFinite(xy[0])) {
				const g = this.markerG.append('g');
				g.append('circle').attr('cx', xy[0]).attr('cy', xy[1]).attr('r', 6)
					.attr('fill', 'none').attr('stroke', '#ff5d5d').attr('stroke-width', 2.4);
				g.append('line').attr('x1', xy[0] - 9).attr('y1', xy[1]).attr('x2', xy[0] + 9).attr('y2', xy[1])
					.attr('stroke', '#ff5d5d').attr('stroke-width', 1.4);
				g.append('line').attr('x1', xy[0]).attr('y1', xy[1] - 9).attr('x2', xy[0]).attr('y2', xy[1] + 9)
					.attr('stroke', '#ff5d5d').attr('stroke-width', 1.4);
			}
		}
	}

	render() {
		const height = this.props.height || 600;
		const tip = this.state.tip;
		const th = THEMES[this.state.themeName] || THEMES.light;
		return (
			<div className="horosa-acg-d3-map" aria-hidden={this.props.paused || this.props.covered ? true : undefined}
				ref={(el) => { this.hostRef.current = el; }}
				style={{ position: 'absolute', top: 0, left: 0, width: '100%', height, overflow: 'hidden', background: th.ocean, visibility: this.props.paused ? 'hidden' : undefined }}
			>
				<svg role="group" aria-label="占星地图" ref={(el) => { this.svgRef.current = el; }} style={{ display: 'block', width: '100%', height: '100%' }} />
				{this.props.paused || this.props.covered ? null : <AcgNotes value={this.props.value} showTreasure={this.props.showTreasure} themeName={this.state.themeName} right={this.props.coverRight || 0} />}
				{tip && !this.props.paused ? (
					<div style={{
						position: 'absolute', left: tip.x, top: tip.y, pointerEvents: 'none',
						background: th.tipBg, color: th.tipFg, padding: '3px 9px', borderRadius: 5,
						whiteSpace: 'nowrap', zIndex: 5, border: `1px solid ${th.tipBorder}`,
						display: 'flex', alignItems: 'center', gap: 6, fontSize: 13,
					}}>
						{tip.g ? <span style={{ fontFamily: AstroConst.AstroFont, fontSize: 15 }}>{tip.g}</span> : null}
						{tip.t ? <span>{tip.t}</span> : null}
					</div>
				) : null}
			</div>
		);
	}
}

// 选中一颗星之后底部的那句话(平面图与地球仪同一份)
export const PickedNote = ({ body }) => <><b>{bodyName(body)}</b><span>已选中，再点一次或按 Esc 取消</span></>;

// 寻宝图的权重按数值归组:{ 星: 权重 } → [[权重, [星…]]…],由高到低
function weightGroups(table) {
	const by = new Map();
	Object.keys(table).forEach((k) => by.set(table[k], (by.get(table[k]) || []).concat(k)));
	return Array.from(by).sort((a, b) => b[0] - a[0]);
}

// 图上的附注(平面图与地球仪同一份):右上角这是哪种关系盘、时间地图走到哪一刻;左下角寻宝图的图例与权重
export function AcgNotes({ value, showTreasure, themeName, bottom = 6, right = 0, maxWidth = '64%' }) {
	const rm = value && value.meta && value.meta.relMode, dv = rm && value.meta.davison, cg = value && value.ccg, ink = acgColors(themeName === 'dark');
	// 两个色点取自寻宝图本身的颜色,字一律用页面的字色,亮暗两套都读得清
	const dot = (score) => { const c = treasureTint(score, themeName === 'dark'); return <i aria-hidden="true" style={{ display: 'inline-block', width: 8, height: 8, marginRight: 4, borderRadius: '50%', background: `rgb(${c[0]},${c[1]},${c[2]})` }} />; };
	return (
		<>
			{rm || cg ? (
				<div className="acg-notes" style={{ right: right + 8, top: 6 }}>
					{rm ? (
						<div>
							关系盘 · {{ davison: '戴维森时空中点盘', composite: '中点合盘', synastry: '双人叠加' }[rm] || rm}{dv ? ` · ${dv.date} ${dv.time} UT @ ${dv.lat}°,${dv.lon}°` : ''}
						</div>
					) : null}
					{cg ? <div><span>时间地图</span> · <span>{{ mixed: '混合', transit: '全行运', progressed: '全二推' }[cg.mix] || ''}</span> · <span>{`${cg.date}`.replace(/\//g, '-')} {cg.time}</span></div> : null}
				</div>
			) : null}
			{showTreasure ? (
				<div className="acg-notes" style={{ left: 8, bottom, maxWidth }}>
					<div>
						<b>寻宝图</b> {dot(1)}<span>金色一带偏顺</span> {dot(-1)}<span>蓝色一带偏吃力</span>
						<div>只算勾选的行星线</div>
						<div className="acg-weights">
							{weightGroups(TREASURE_PLANET_WEIGHT).map(([w, keys]) => <span key={w}>{keys.map((k) => <Glyph key={k} of={k} color={ink[k]} />)}{w > 0 ? '+' : '−'}{Math.abs(w)}</span>)}
							{weightGroups(TREASURE_ANGLE_WEIGHT).map(([w, keys]) => <span key={`a${w}`}>{keys.map((k) => <Glyph key={k} of={ACG_ANGLE_CONST[k]} />)}×{w}</span>)}
							<span>离线 2.5° 剩六成，8° 以外不计（1° 约 111 公里）</span>
						</div>
					</div>
				</div>
			) : null}
		</>
	);
}

export default AcgD3Map;
export { STYLES };
