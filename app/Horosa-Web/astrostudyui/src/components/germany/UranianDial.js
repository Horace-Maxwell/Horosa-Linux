// 折叠盘(90° 盘及其余盘基):把整圈黄道按盘基折起来,同一方向上的点就是同一组硬相位。
// 本文件同时是另外两种真位盘(模数盘 / 宇宙图)的底子:指针、吸附、拖环、键盘、读数、连线都在这里,
// 那两个文件只换「度数怎么落到圆上」和外圈的画法。
import { Component } from 'react';
import * as d3 from 'd3';
import { watchChartAppearance } from '../../utils/chartDrawGuard';
import { pointerToLocal } from '../../utils/zoomDomain';
import { randomStr } from '../../utils/helper';
import * as AstroConst from '../../constants/AstroConst';
import * as AstroText from '../../constants/AstroText';
import { projectToDial, axisReadout, spreadDialAngles, antiscion } from '../../utils/uranianDial';
import { TNP_GLYPH_PATHS, appendTnpGlyphD3 } from './UranianGlyphs';
import { dialReadoutStoreEnabled } from '../../utils/perfFlags';
import { TAU, RING_TONE, norm360, polar, glyphTip, degMinText, dialPosition, dialSteps, tickText } from './uranianDialShared';

// 90° 盘的三个大区(各 30°,盘上各占三分之一圈):底色 + 分界线 + 每区第一个星座的字形,从中心到外圈一直分得清。
// rep 是星座名,经 AstroMsg[名] 取字形码、配 AstroChartFont 画出来
const SECTORS = [
	{ rep: AstroConst.ARIES, name: '基本', fill: 'rgb(214, 108, 90)' },
	{ rep: AstroConst.TAURUS, name: '固定', fill: 'rgb(96, 150, 104)' },
	{ rep: AstroConst.GEMINI, name: '变动', fill: 'rgb(92, 118, 186)' },
];
const INK = 'var(--horosa-chart-stroke, currentColor)';
const TEXT = 'var(--horosa-text)';
const SOFT = 'var(--horosa-text-soft)';
const MUTED = 'var(--horosa-muted)';
const GOLD = 'var(--horosa-accent)';
const SNAP_DEG = 1.8;        // 拖指针时离星多近就吸上去(盘面角度)
const TAP_PX = 4;            // 按下到松开没动过这么多 = 点击
const STAR_PX = 15;          // 点到离字形这么近就算点中了这颗星
const MAX_CHORDS = 14;       // 指针两侧的连线最多画几对(按误差由小到大)
const REDRAW_PROPS = ['rings', 'base', 'size', 'showTnp', 'showAntiscia', 'crossPointer', 'cusps', 'orb', 'orbPersonal', 'personal', 'showHouseFrames'];
const READ_PROPS = ['onlyPersonal', 'showSumPoints', 'showArcOpenings'];

export default class UranianDial extends Component {
	constructor(props){
		super(props);
		this.svgid = 'uradial_' + randomStr(8);
		this.cursorLon = norm360(Number(props.initialCursor) || 0);   // 指针所指的黄经(折叠盘上只有 mod 盘基有意义)
		this.turns = {};             // 每一层被转了多少(黄道度;太阳弧层由 props.saArc 给)
		this._layers = {};
		this._stars = [];
		this._drag = null;
		this.hits = [];
		this._onMove = this._onMove.bind(this);
		this._onUp = this._onUp.bind(this);
		this._onDown = this._onDown.bind(this);
		this.onKeyDown = this.onKeyDown.bind(this);
	}

	// ── 真位盘覆写这几个 ──
	isTrue(){ return false; }
	label(){ return '折叠盘指针'; }
	// 1° 盘面角 = 多少黄道度
	unit(){ return this.isTrue() ? 1 : this.props.base / 360; }
	angleOf(lon){ return this.isTrue() ? norm360(lon) : projectToDial(lon, this.props.base); }
	cursorAngle(){ return this.angleOf(this.cursorLon); }
	turnOf(key){ return key === 'solararc' ? (Number(this.props.saArc) || 0) : (this.turns[key] || 0); }

	componentDidMount(){
		this.draw();
		this.emitReadout();
		this._detachAppearance = watchChartAppearance(() => this.draw());
	}
	componentDidUpdate(prev){
		if (REDRAW_PROPS.some((k) => prev[k] !== this.props[k])){
			this.draw();
			this.emitReadout();
			return;
		}
		if (prev.saArc !== this.props.saArc){ this.applyLayerTurn('solararc'); this._scheduleReadout(); }
		if (READ_PROPS.some((k) => prev[k] !== this.props[k])) this.emitReadout();
		if (prev.highlight !== this.props.highlight) this.drawHighlight();
	}
	componentWillUnmount(){
		if (this._detachAppearance){ this._detachAppearance(); this._detachAppearance = null; }
		if (this._raf){ cancelAnimationFrame(this._raf); this._raf = null; }
		if (this._arcRaf){ cancelAnimationFrame(this._arcRaf); this._arcRaf = null; }
		this._detach();
	}

	rings(){ return (this.props.rings && this.props.rings.length) ? this.props.rings : [{ key: 'natal', label: '本命', points: [] }]; }

	// ── 读数 ──
	emitReadout(){
		const { base, orb, personal, onlyPersonal, showSumPoints, showArcOpenings, orbPersonal, crossPointer } = this.props;
		const opts = { personal, onlyPersonal, sum: !!showSumPoints, arc: !!showArcOpenings, orbPersonal, cross: !!crossPointer };
		const out = [];
		this.rings().forEach((ring) => {
			const cursor = norm360(this.cursorLon - this.turnOf(ring.key));
			axisReadout(ring.points || [], cursor, base, orb, opts).forEach((h) => out.push({ ...h, ring: ring.label, ringKey: ring.key }));
		});
		this.hits = out;
		this.drawChords();
		if (this.props.onCursorChange) this.props.onCursorChange(out, this.cursorLon);
	}
	_scheduleReadout(){
		if (this._raf) return;
		this._raf = requestAnimationFrame(() => { this._raf = null; this.emitReadout(); });
	}

	// ── 指针 ──
	// 外面(右栏点一条)把指针放到某个黄经上
	pointTo(lon){
		if (!Number.isFinite(Number(lon))) return;
		this.setCursor(Number(lon));
		this.emitReadout();
	}
	setCursor(lon){
		this.cursorLon = norm360(lon);
		this.applyPointer();
	}
	applyPointer(){
		const A = this.cursorAngle();
		if (this._pointerG) this._pointerG.attr('transform', `rotate(${-A}, ${this._cx}, ${this._cy})`);
		if (this._foldMark){
			const f = projectToDial(this.cursorLon, this.props.base);
			this._foldMark.attr('transform', `rotate(${-f}, ${this._cx}, ${this._cy})`);
		}
		this.writeHub();
		const node = this.svgNode();
		if (node){
			const p = dialPosition(this.cursorLon, this.props.base, this.isTrue());
			node.setAttribute('aria-valuenow', `${Number((this.isTrue() ? this.cursorLon : p.dial).toFixed(2))}`);
			node.setAttribute('aria-valuetext', degMinText(this.isTrue() ? this.cursorLon : p.dial));
		}
	}
	// 每一层转回原位(指针不动)
	unturn(){
		this.turns = {};
		this.rings().forEach((r) => this.applyLayerTurn(r.key));
	}
	// 复位:指针回到 0°,每一层转回原位
	reset(){
		this.unturn();
		this.setCursor(0);
		this.emitReadout();
		this._tellTurned();
	}
	isTurned(){ return Object.keys(this.turns).some((k) => Math.abs(this.turns[k]) > 1e-6); }

	applyLayerTurn(key){
		const layer = this._layers[key];
		if (!layer) return;
		const R = this.turnOf(key) / this.unit();
		layer.group.attr('transform', `rotate(${-R}, ${this._cx}, ${this._cy})`);
		layer.labels.forEach((l) => l.node.attr('transform', `rotate(${R}, ${l.x}, ${l.y})`));
		this.drawHighlight();
	}

	// ── 鼠标 / 触摸 ──
	svgNode(){ return typeof document === 'undefined' ? null : document.getElementById(this.svgid); }
	_metrics(evt){
		const node = this.svgNode();
		if (!node) return null;
		const p = pointerToLocal(evt, node);
		const k = (this.props.size || 600) / (node.clientWidth || this.props.size || 600);
		const x = p.x * k, y = p.y * k;
		const vx = x - this._cx, vy = y - this._cy;
		return { x, y, ang: norm360(Math.atan2(-vx, -vy) * 180 / Math.PI), rad: Math.hypot(vx, vy) };
	}
	_starAt(m){
		let best = null;
		this._stars.forEach((s) => {
			const [sx, sy] = polar(this._cx, this._cy, s.r, s.glyphAngle + this.turnOf(s.ring) / this.unit());
			const far = Math.hypot(sx - m.x, sy - m.y);
			if (far <= STAR_PX && (!best || far < best.far)) best = { star: s, far };
		});
		return best ? best.star : null;
	}
	_layerAt(m){
		const hit = this.rings().find((ring) => {
			const l = this._layers[ring.key];
			return ring.key !== 'natal' && l && m.rad <= l.outer && m.rad >= l.inner;
		});
		return hit ? hit.key : null;
	}
	_onDown(evt){
		if (evt.button !== undefined && evt.button > 0) return;
		const m = this._metrics(evt);
		if (!m || m.rad > this._R + 14) return;
		evt.preventDefault();
		const node = this.svgNode();
		if (node && node.focus){ try { node.focus({ preventScroll: true }); } catch (e) { node.focus(); } }
		const star = this._starAt(m);
		const layer = this._layerAt(m);
		this._drag = { star, layer, x: m.x, y: m.y, ang: m.ang, moved: false, turn0: layer ? this.turnOf(layer) : 0 };
		window.addEventListener('pointermove', this._onMove);
		window.addEventListener('pointerup', this._onUp);
		window.addEventListener('pointercancel', this._onUp);
		if (!star && !layer) this._dragPointer(m, evt);
	}
	_onMove(evt){
		const d = this._drag;
		const m = d && this._metrics(evt);
		if (!m) return;
		if (!d.moved && Math.hypot(m.x - d.x, m.y - d.y) < TAP_PX) return;
		if (!d.moved){ d.moved = true; d.last = d.ang; d.sum = 0; if (this.props.onGrab) this.props.onGrab(); }
		if (d.layer){
			// 逐段累加,转过一整圈也接得上(太阳弧能推过 90 岁)
			let step = m.ang - d.last;
			if (step > 180) step -= 360;
			if (step < -180) step += 360;
			d.sum += step; d.last = m.ang;
			const next = d.turn0 + d.sum * this.unit();
			if (d.layer === 'solararc') this._sayArc(Math.max(0, next));
			else { this.turns[d.layer] = next; this.applyLayerTurn(d.layer); this._scheduleReadout(); }
		} else this._dragPointer(m, evt);
	}
	// 太阳弧环转到多少:一帧报一次,报最后那个
	_sayArc(arc){
		if (!this.props.onSaArc) return;
		if (!dialReadoutStoreEnabled()){ this.props.onSaArc(arc); return; }
		this._arc = arc;
		if (!this._arcRaf) this._arcRaf = requestAnimationFrame(() => this._flushArc());
	}
	_flushArc(){
		if (!this._arcRaf) return;
		cancelAnimationFrame(this._arcRaf);
		this._arcRaf = null;
		this.props.onSaArc(this._arc);
	}
	_onUp(){
		const d = this._drag;
		this._drag = null;
		this._detach();
		this._flushArc();
		if (!d) return;
		if (!d.moved && d.star) this.pointTo(this._starLon(d.star));
		else if (!d.moved && d.layer){ this.setCursor(this._lonAt(d.ang)); this.emitReadout(); }
		else this.emitReadout();
		this._tellTurned();
	}
	// 哪几层被手转过、各转了多少(黄道度):接触表按转过之后的位置算
	_tellTurned(){ if (this.props.onTurned) this.props.onTurned(this.isTurned() ? { ...this.turns } : null); }
	_detach(){
		window.removeEventListener('pointermove', this._onMove);
		window.removeEventListener('pointerup', this._onUp);
		window.removeEventListener('pointercancel', this._onUp);
	}
	_lonAt(ang){ return norm360(ang) * this.unit(); }
	_starLon(s){ return norm360(s.lon + this.turnOf(s.ring)); }
	// 指针跟手;离某颗星很近就吸到它身上(按住 Option 不吸)
	_dragPointer(m, evt){
		let lon = this._lonAt(m.ang);
		if (!(evt && evt.altKey)){
			let best = null;
			this._stars.forEach((s) => {
				let far = Math.abs(this.angleOf(this._starLon(s)) - m.ang);
				if (far > 180) far = 360 - far;
				if (far <= SNAP_DEG && (!best || far < best.far)) best = { far, lon: this._starLon(s) };
			});
			if (best) lon = best.lon;
		}
		this.setCursor(lon);
		this._scheduleReadout();
	}

	// ── 键盘:方向键微调,翻页键跳到下一颗星 ──
	onKeyDown(e){
		const step = e.shiftKey ? 1 : 0.1;
		const key = e.key;
		if (key === 'ArrowRight' || key === 'ArrowUp') this.setCursor(this.cursorLon + step);
		else if (key === 'ArrowLeft' || key === 'ArrowDown') this.setCursor(this.cursorLon - step);
		else if (key === 'Home') this.setCursor(0);
		else if (key === 'PageUp' || key === 'PageDown') this._jumpStar(key === 'PageUp' ? 1 : -1);
		else return;
		e.preventDefault();
		this._scheduleReadout();
	}
	_jumpStar(dir){
		const at = this.cursorAngle();
		let best = null;
		this._stars.forEach((s) => {
			const lon = this._starLon(s);
			const far = norm360((this.angleOf(lon) - at) * dir);
			if (far > 0.05 && far < 359.95 && (!best || far < best.far)) best = { far, lon };
		});
		if (best) this.setCursor(best.lon);
	}

	// ── 画 ──
	line(g, a, b, color, width){ return g.append('line').attr('x1', a[0]).attr('y1', a[1]).attr('x2', b[0]).attr('y2', b[1]).attr('stroke', color).attr('stroke-width', width); }
	circle(g, r, color, width){ return g.append('circle').attr('cx', this._cx).attr('cy', this._cy).attr('r', r).attr('fill', 'none').attr('stroke', color).attr('stroke-width', width); }
	text(g, x, y, str, size, color){
		return g.append('text').attr('x', x).attr('y', y).attr('text-anchor', 'middle').attr('dominant-baseline', 'central')
			.attr('font-size', size).attr('fill', color).attr('stroke', 'none').text(str);
	}
	// 大号度数:数字衬线,° ′ 用界面字体(宋体里这两个符号占一整格)
	degText(g, x, y, str, size){
		const node = this.text(g, x, y, '', size, TEXT).attr('class', 'xq-ger-hub-deg');
		`${str}`.split(/([°′])/).filter(Boolean).forEach((t) => node.append('tspan').attr('dominant-baseline', 'central').attr('class', /[°′]/.test(t) ? 'is-mark' : null).text(t));
		return node;
	}
	sign(g, x, y, id, size, color){ return this.text(g, x, y, AstroText.AstroMsg[id] || '', size, color).attr('font-family', AstroConst.AstroChartFont); }

	// 一圈刻度:r = 外沿,向里画;每度落在圆上哪个角由 toAngle 决定
	ticks(g, r, base, toAngle, len, numberR, numberSize){
		const steps = dialSteps(base);
		const perDeg = (TAU * r) / base;
		const minor = steps.minor * perDeg >= 4 ? steps.minor : (steps.mid / 5 * perDeg >= 4 ? steps.mid / 5 : steps.mid);
		const n = Math.round(base / minor);
		for (let i = 0; i < n; i += 1){
			const v = i * minor;
			const isMajor = Math.abs(v / steps.major - Math.round(v / steps.major)) < 1e-6;
			const isMid = !isMajor && Math.abs(v / steps.mid - Math.round(v / steps.mid)) < 1e-6;
			const a = toAngle(v);
			const L = isMajor ? len : (isMid ? len * 0.68 : len * 0.4);
			this.line(g, polar(this._cx, this._cy, r, a), polar(this._cx, this._cy, r - L, a), isMajor ? SOFT : MUTED, isMajor ? 1.2 : 0.7);
			if (isMajor && numberR){
				const [x, y] = polar(this._cx, this._cy, numberR, a);
				this.text(g, x, y, tickText(v), numberSize, SOFT).attr('class', 'xq-ger-num');
			}
		}
	}

	// 一层星:外沿点真位、引线到避让后的字形;整组可转,字形反向转回来保持正立
	drawLayer(root, ring, rInner, rOuter){
		const tone = RING_TONE[ring.key] || TEXT;
		const g = root.append('g');
		const labels = [];
		const visible = (ring.points || []).filter((p) => this.props.showTnp || !AstroText.isUranian(p.id) || p.id === AstroConst.ARIES_POINT);
		const depth = rOuter - rInner;
		const px = Math.max(13, Math.min(24, depth * 0.36));
		const rGlyph = rOuter - Math.max(px * 0.95, depth * 0.48);
		const minGap = Math.min(20, (px * 1.32) / Math.max(40, rGlyph) * 180 / Math.PI);
		const placed = spreadDialAngles(visible.map((p) => ({ p, displayAngle: this.angleOf(p.lon) })), minGap, { center: true });
		placed.forEach(({ p, displayAngle, glyphAngle }) => {
			const main = !!this.props.personal && this.props.personal.has(p.id);
			const at = polar(this._cx, this._cy, rOuter, displayAngle);
			const nearGlyph = polar(this._cx, this._cy, rGlyph + px * 0.62, glyphAngle);
			const [x, y] = polar(this._cx, this._cy, rGlyph, glyphAngle);
			this.line(g, at, nearGlyph, tone, 0.8).attr('stroke-opacity', 0.5);
			g.append('circle').attr('cx', at[0]).attr('cy', at[1]).attr('r', main ? 3 : 2).attr('fill', tone);
			if (depth > 30) this.line(g, polar(this._cx, this._cy, rInner, displayAngle), polar(this._cx, this._cy, rInner + 5, displayAngle), tone, 1);
			const size = main ? px * 1.12 : px;
			const node = this.glyph(g, p.id, x, y, size, tone);
			node.append('title').text(`${ring.label} · ${glyphTip(p.id)}`);
			labels.push({ node, x, y });
			if (p.speed !== null && p.speed !== undefined && p.speed < 0){
				// 逆行记号写在字形的内侧(朝盘心),左右挤着别的星时也不会叠上去
				const [rx, ry] = polar(this._cx, this._cy, rGlyph - size * 0.95, glyphAngle);
				labels.push({ node: this.text(g, rx, ry, '℞', Math.max(11, size * 0.52), tone).style('pointer-events', 'none'), x: rx, y: ry });
			}
			this._stars.push({ ring: ring.key, id: p.id, lon: Number(p.lon), displayAngle, glyphAngle, r: rGlyph, px: size });
		});
		this._layers[ring.key] = { group: g, labels, inner: rInner, outer: rOuter };
	}
	// 虚星与可选点直插手绘字形;白羊点取白羊座字形;其余走星盘字体,没有字形的退缩写
	glyph(g, id, x, y, px, tone){
		if (TNP_GLYPH_PATHS[id]) return appendTnpGlyphD3(g, id, x, y, px * 1.02, tone);
		const ch = id === AstroConst.ARIES_POINT ? AstroText.AstroMsg[AstroConst.ARIES] : AstroText.AstroMsg[id];
		const node = this.text(g, x, y, ch || AstroText.uranianGlyph(id), ch ? px : px * 0.72, tone);
		return ch ? node.attr('font-family', AstroConst.AstroChartFont) : node.attr('font-weight', 600);
	}

	// 映点:本命层外沿上的空心圈 = 该点以 0° 巨蟹—摩羯为轴翻过去的位置
	drawAntiscia(root, r){
		if (!this.props.showAntiscia) return;
		const g = root.append('g');
		(this.rings()[0].points || []).forEach((p) => {
			const [x, y] = polar(this._cx, this._cy, r, this.angleOf(antiscion(p.lon)));
			g.append('circle').attr('cx', x).attr('cy', y).attr('r', 3.2).attr('fill', 'none').attr('stroke', MUTED).attr('stroke-width', 1.1)
				.append('title').text(`映点 · ${glyphTip(p.id)}`);
		});
	}

	// 指针:一根贯穿盘心的金针 + 两端容许度的淡扇;横档标在与指针垂直的方向。rIn / rOut = 扇的内外沿,rHub = 盘心圆半径
	drawPointer(root, rHub, rIn, rOut){
		const g = root.append('g').attr('class', 'xq-ger-pointer');
		this._pointerG = g;
		const wide = Math.min(20, (Number(this.props.orb) || 1) / this.unit());
		const fan = (deg, strength) => {
			const arc = d3.arc().innerRadius(rIn).outerRadius(rOut).startAngle((deg - wide) / 360 * TAU).endAngle((deg + wide) / 360 * TAU);
			g.append('path').attr('transform', `translate(${this._cx},${this._cy})`).attr('d', arc()).attr('fill', GOLD).attr('fill-opacity', strength);
		};
		const R = this._R;
		const arms = this.pointerArms();
		arms.forEach(({ deg, kind }) => {
			if (kind === 'main') fan(deg, 0.2);
			else if (kind === 'far') fan(deg, 0.1);
			// 针身停在星圈外沿,外圈的数字与星座露出来;刻度环上再点一小段
			const width = kind === 'main' ? 1.8 : 1.1;
			const ln = this.line(g, polar(this._cx, this._cy, rHub, deg), polar(this._cx, this._cy, rOut, deg), GOLD, width);
			if (kind === 'cross') ln.attr('stroke-dasharray', '2 5');
			if (kind === 'far') ln.attr('stroke-opacity', 0.75);
			if (kind !== 'main') this.line(g, polar(this._cx, this._cy, R, deg), polar(this._cx, this._cy, R - 12, deg), GOLD, 1.6);
		});
		// 折叠盘:两头的指针左右各 22.5° 再标一道短线
		if (!this.isTrue()){
			[22.5, -22.5, 157.5, 202.5].forEach((deg) => this.line(g, polar(this._cx, this._cy, R, deg), polar(this._cx, this._cy, R - 12, deg), GOLD, 1.2).attr('stroke-opacity', 0.7).attr('data-part', 'near-mark'));
		}
		// 不开十字指针时,垂直方向也留两道短记号(那里是 1/4 盘基)
		if (!this.props.crossPointer && !this.isTrue()){
			[90, 270].forEach((deg) => this.line(g, polar(this._cx, this._cy, R, deg), polar(this._cx, this._cy, R - 12, deg), GOLD, 1.4));
		}
		const tip = polar(this._cx, this._cy, R + 5, 0);
		g.append('polygon').attr('points', `${tip[0]},${tip[1]} ${tip[0] - 7},${tip[1] + 19} ${tip[0] + 7},${tip[1] + 19}`).attr('fill', GOLD);
	}
	pointerArms(){
		const arms = [{ deg: 0, kind: 'main' }, { deg: 180, kind: 'far' }];
		if (this.props.crossPointer) arms.push({ deg: 90, kind: 'cross' }, { deg: 270, kind: 'cross' });
		return arms;
	}

	// 盘心:指针所指的度数(大字)+ 落在哪几个座
	drawHub(root, r){
		const g = root.append('g').style('pointer-events', 'none');
		g.append('circle').attr('cx', this._cx).attr('cy', this._cy).attr('r', r).attr('fill', 'var(--horosa-surface-solid)').attr('stroke', GOLD).attr('stroke-width', 1).attr('stroke-opacity', 0.55);
		this._hub = { r, g, body: g.append('g') };
	}
	writeHub(){
		if (!this._hub) return;
		const { body, r } = this._hub;
		body.selectAll('*').remove();
		const { base } = this.props;
		const pos = dialPosition(this.cursorLon, base, this.isTrue());
		const big = Math.max(17, Math.min(30, r * 0.4));
		const small = Math.max(12, big * 0.56);
		const two = pos.signs.length > 0;
		this.degText(body, this._cx, two ? this._cy - big * 0.42 : this._cy, degMinText(pos.deg), big);
		if (two){
			const gap = small * 1.35;
			const x0 = this._cx - gap * (pos.signs.length - 1) / 2;
			pos.signs.forEach((s, i) => this.sign(body, x0 + gap * i, this._cy + big * 0.52, s, small * 1.05, GOLD));
		}
	}

	// 连线用:某颗星(某一层)在盘面上的角度与半径
	_spot(ringKey, id){
		const s = this._stars.find((x) => x.ring === ringKey && x.id === id);
		const l = this._layers[ringKey];
		if (!s || !l) return null;
		const ang = s.displayAngle + this.turnOf(ringKey) / this.unit();
		return { ang, at: polar(this._cx, this._cy, this._rChord, ang), glyph: polar(this._cx, this._cy, s.r, s.glyphAngle + this.turnOf(ringKey) / this.unit()), px: s.px };
	}
	// 指针两侧等距的两颗星连一条线:线与指针垂直,越准越亮。只连本命层
	drawChords(){
		if (!this._chordG) return;
		this._chordG.selectAll('*').remove();
		const orb = Number(this.props.orb) || 1;
		this.hits.filter((h) => h.kind === 'mid' && h.ringKey === 'natal' && h.arm !== 'cross')
			.sort((a, b) => a.sep - b.sep).slice(0, MAX_CHORDS).forEach((h) => {
				const a = this._spot('natal', h.a), b = this._spot('natal', h.b);
				if (!a || !b) return;
				const tight = Math.max(0, 1 - h.sep / Math.max(orb, 0.1));
				this.line(this._chordG, a.at, b.at, GOLD, 0.8 + tight * 0.7).attr('stroke-opacity', 0.22 + tight * 0.4);
			});
	}
	// 右栏点中的那一条:星上套金圈,成对的连粗线
	drawHighlight(){
		if (!this._hiG) return;
		this._hiG.selectAll('*').remove();
		const hl = this.props.highlight;
		if (!hl) return;
		(hl.pairs || []).forEach(([ka, a, kb, b]) => {
			const p = this._spot(ka, a), q = this._spot(kb, b);
			if (p && q) this.line(this._hiG, p.at, q.at, GOLD, 2.4);
		});
		(hl.stars || []).forEach(([k, id]) => {
			const p = this._spot(k, id);
			if (p) this._hiG.append('circle').attr('cx', p.glyph[0]).attr('cy', p.glyph[1]).attr('r', p.px * 0.82).attr('fill', 'none').attr('stroke', GOLD).attr('stroke-width', 1.8);
		});
	}

	begin(){
		const size = this.props.size || 600;
		this._cx = size / 2; this._cy = size / 2;
		this._R = size / 2 - 14;
		this._layers = {}; this._stars = []; this._hub = null; this._foldMark = null;
		const svg = d3.select('#' + this.svgid);
		svg.selectAll('*').remove();
		return svg.append('g');
	}
	// 各层从外往里排:叠加的几层在外、本命在最里;返回本命层的内沿
	stackLayers(root, rTop, rFloor, maxDepth){
		const rings = this.rings();
		const depth = Math.min(maxDepth, (rTop - rFloor) / rings.length);
		for (let i = rings.length - 1; i >= 0; i -= 1){
			const outer = rTop - (rings.length - 1 - i) * depth;
			this.circle(root, outer, i === rings.length - 1 ? INK : (RING_TONE[rings[i].key] || INK), 0.8).attr('stroke-opacity', 0.55);
			this.drawLayer(root, rings[i], outer - depth, outer);
		}
		return rTop - rings.length * depth;
	}
	finish(root){
		root.append('circle').attr('cx', this._cx).attr('cy', this._cy).attr('r', this._R + 12).attr('fill', 'transparent').style('pointer-events', 'all').style('cursor', 'pointer')
			.node().addEventListener('pointerdown', this._onDown);
		this.rings().forEach((r) => this.applyLayerTurn(r.key));
		this.applyPointer();
		this.drawChords();
		this.drawHighlight();
	}

	draw(){
		if (!this.svgNode()) return;
		const { base } = this.props;
		const size = this.props.size || 600;
		const root = this.begin();
		const R = this._R;
		const numSize = Math.max(12, Math.min(15, size * 0.018));
		const tickLen = Math.max(12, size * 0.02);
		const rNum = R - tickLen - numSize * 0.95;
		const rTop = rNum - numSize * 1.05;
		const rHub = Math.max(44, size * 0.088);
		const under = root.append('g').attr('data-part', 'zones');
		this.circle(root, R, INK, 1.4);
		this.ticks(root, R, base, (v) => v / base * 360, tickLen, rNum, numSize);
		if (base === 90){
			SECTORS.forEach((s, i) => {
				under.append('path').attr('transform', `translate(${this._cx},${this._cy})`).attr('fill', s.fill).attr('fill-opacity', 0.13)
					.attr('d', d3.arc().innerRadius(rHub).outerRadius(R).startAngle(-i * TAU / 3).endAngle(-(i + 1) * TAU / 3)());
				this.line(under, polar(this._cx, this._cy, rHub, i * 120), polar(this._cx, this._cy, R - tickLen, i * 120), INK, 1.1).attr('stroke-opacity', 0.5);
				this.line(root, polar(this._cx, this._cy, R, i * 120), polar(this._cx, this._cy, R - tickLen, i * 120), INK, 2);
				const [x, y] = polar(this._cx, this._cy, rNum, i * 120 + 60);
				this.sign(root, x, y, s.rep, numSize * 1.25, GOLD).text(AstroText.AstroMsg[s.rep]).append('title').text(s.name);
			});
		}
		this._chordG = root.append('g').attr('stroke-linecap', 'round');
		this._rChord = this.stackLayers(root, rTop, rHub + size * 0.08, size * 0.112);
		this.circle(under, this._rChord, INK, 0.8).attr('stroke-opacity', 0.4);
		if (base === 90) this.drawZoneSigns(under, rHub, this._rChord);
		if (this.props.showHouseFrames) this.drawFrames(under, rHub, rTop);
		this.drawAntiscia(root, this._layers.natal ? this._layers.natal.outer : rTop);
		this.drawPointer(root, rHub, this._rChord, rTop);
		this.drawHub(root, rHub);
		this._hiG = root.append('g').attr('stroke-linecap', 'round');
		this.finish(root);
	}
	// 三个大区正中的大符号(本色),垫在连线下面
	drawZoneSigns(g, rIn, rOut){
		const room = rOut - rIn;
		const px = Math.max(20, Math.min(46, room * 0.36));
		const colors = AstroConst.AstroColor || {};
		SECTORS.forEach((s, i) => {
			const [x, y] = polar(this._cx, this._cy, rIn + room / 2, i * 120 + 60);
			this.sign(g, x, y, s.rep, px, colors[s.rep] || SOFT).attr('fill-opacity', 0.62).attr('data-part', 'zone-sign').append('title').text(s.name);
		});
	}
	// 六宫框:六条等分的虚线,从盘心圆画到星圈外沿
	drawFrames(g, rIn, rOut){
		for (let i = 0; i < 6; i += 1){
			this.line(g, polar(this._cx, this._cy, rIn, i * 60), polar(this._cx, this._cy, rOut, i * 60), INK, 0.9).attr('stroke-dasharray', '3 4').attr('stroke-opacity', 0.38).attr('data-part', 'frame');
		}
	}

	render(){
		const size = this.props.size || 600;
		const max = this.isTrue() ? 360 : this.props.base;
		// liga / dlig 打开后,星盘字体才会把星座名连成符号(与全站星盘一致)
		return (
			<div className="xq-ger-canvas">
				<svg id={this.svgid} width={size} height={size}
					role="slider" tabIndex={0} aria-label={this.label()} aria-valuemin={0} aria-valuemax={Number(max.toFixed(2))} aria-valuenow={0}
					onKeyDown={this.onKeyDown}
					className="xq-ger-dial horosa-plain-text-board xq-chart-renderer xq-chart-renderer-astro" />
			</div>
		);
	}
}
