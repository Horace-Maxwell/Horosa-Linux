// 占星地图 · 地球仪看法(WebGL)。属性与平面图 AcgD3Map 同名,画的是同一张线表;多出来的几项:
//   open(现在该不该是地球)、arrive(从平面图卷过来)、placement()(平面图此刻的比例与原点)、coverRight(右边被抽屉盖住多宽)、coverInner(图上盖着的面板:选择符)、
//   focus(正看着的落点:卷成球时朝着它)、birth(出生地 { lat, lon, name })、night(分不分昼夜)、onPick(选中 / 取消一颗星)、onSettle(变形走完)、onUnavailable(画不了)、
//   warm(还没打开,先趁空闲备好)、onFlat(已经摊到与平面图重合,可以把平面图露出来了)
import { Component } from 'react';
import * as AstroConst from '../../constants/AstroConst';
import { registerWebglFrameProvider } from '../../utils/pageScreenshot';
import { EXPORT_ROOT_ATTR } from '../../utils/chartHtmlExport';
import { watchChartAppearance, watchChartScript } from '../../utils/chartDrawGuard';
import { createDeferredResizeObserver } from '../../utils/deferredResizeObserver';
import { subsolarPoint, unitOf } from '../../utils/acgGeometry';
import { ACG_ANGLE_CN, ACG_BODY_CN, acgMainShapes, bodyChosen, bodyName, buildAcgLines, lineChosen, nearestLines } from '../../utils/acgLineModel';
import { currentScriptMode, toDisplayScript } from '../../utils/scriptMode';
import { isUiEnglish } from '../../utils/uiEnglish';
import { pointerLocalRatio } from '../../utils/zoomDomain';
import { AcgNotes, PickedNote, acgTheme, readAppearance } from './AcgD3Map';
import { formatPlace, formatKm } from './acgFormat';
import { GLOBE_FAR_DASH } from './acgInk';
import { GlobeEngine } from './globe/GlobeEngine';
import { globeTone } from './globe/tone';
import { runSteps, whenIdle } from './globe/idle';
import './acgGlobe.less';

const LINE_KEYS = ['value', 'lines', 'showGeo', 'showLS', 'showParans', 'showLabels', 'paranAll', 'showAspects', 'showPoints', 'showMidpoints', 'showLots', 'showVibration', 'showRelCross', 'showCrossings', 'showGeodetic', 'showCuspLines', 'showStars', 'showStarParans', 'climes', 'climesObliquity'];
const ORDER = Object.keys(ACG_BODY_CN);
const REST_MS = 60000;                                                          // 不看它一分钟:大画布缩到最小,显存还掉大半;整页都不看了才全部还掉

class AcgGlobe extends Component {
	constructor(props) {
		super(props);
		// settled:没有在变形。还没打开过(只是先取好组件)也算,不然空着的底会把平面图整张盖住
		this.state = { live: !!props.open, themeName: readAppearance(), info: null, cities: null, settled: !(props.open && props.arrive) };
		this.host = null; this.canvas = null; this.layer = null; this.engine = null;
		this.onAppearance = this.onAppearance.bind(this);
		this.onResize = this.onResize.bind(this);
	}

	componentDidMount() {
		this.ro = createDeferredResizeObserver(this.onResize);
		if (this.ro && this.host) this.ro.observe(this.host);
		this.detach = [
			watchChartAppearance(this.onAppearance),
			watchChartScript(() => { if (this.engine) { this.engine.text.reset(); this.nameCities(); } }),
			registerWebglFrameProvider(() => (this.engine && this.props.open ? this.engine.captureFrame() : null)),
		];
		if (typeof document !== 'undefined' && document.fonts && document.fonts.load) {
			document.fonts.load(`14px ${AstroConst.AstroFont}`).then(() => { if (this.engine) { this.engine.text.reset(); this.engine.invalidate(); } }, () => {});
		}
		const stale = () => !!this.gone;                                            // 只取一次,离开页面后才到的不用
		import(/* webpackChunkName: "acg-cities" */ '../../data/cities.json').then((m) => { if (stale()) return; this.cityList = m.default || m; this.nameCities(); }, () => {});
		if (this.props.open) this.start(!!this.props.arrive); else if (this.props.warm) this.warmUp();
	}

	componentDidUpdate(prev, prevState) {
		if (this.props.open !== prev.open) {
			if (this.props.open) this.start(true); else if (this.engine && this.engine.ready !== false) { this.setState({ info: null, settled: false }); this.engine.turnInto(false, this.props.placement ? this.props.placement() : null); } else this.settle(false);
		} else if (this.state.live && !prevState.live) { if (this.props.open) this.start(this.pending); else if (this.props.warm) this.warmUp(); }
		else if (this.props.warm && !prev.warm && !this.props.open) this.warmUp();
		if (this.props.open) this.sync(); else if (this.engine) this.syncSoon();     // 没在看它:等空了再换数据,不拖慢平面图
	}

	componentWillUnmount() {
		this.gone = true;
		clearTimeout(this.rest);
		clearTimeout(this.soon);
		if (this.job) this.job.stop();
		if (this.ro) this.ro.disconnect();
		(this.detach || []).forEach((off) => off());
		this.release();
	}

	// ---------- 引擎的一生 ----------
	// 建引擎;编译、算底图这些重活拆成小步交给 job。画不了 3D → null
	build() {
		if (this.engine) return this.engine;
		const birth = this.props.birth;
		try {
			this.engine = new GlobeEngine({
				stage: this.host, canvas: this.canvas, labels: this.layer, from: this.last || (birth ? { lat: birth.lat, lon: birth.lon, zoom: 1 } : null), gentle: true,
				on: {
					onGround: (lat, lon) => { if (this.props.onMapClick) this.props.onMapClick(lat, lon); },
					onPick: (body, keep) => { if (this.props.onPick) this.props.onPick(body, keep); },
					onHover: (info) => { if (!this.gone) this.setState({ info }); },
					onFlat: () => { if (!this.gone && this.props.onFlat) this.props.onFlat(); },
					onSettle: (globe) => this.settle(globe),
				},
			});
		} catch (e) { this.engine = null; return null; }
		// 显卡画布不留底:有人来取图(导出网页逐张画布取)就先补画一遍,不然取到一张空的
		this.canvas.toDataURL = (...a) => { if (this.engine) this.engine.paintNow(); return HTMLCanvasElement.prototype.toDataURL.apply(this.canvas, a); };
		const e = this.engine, steps = e.steps ? e.steps() : [];
		if (steps.length) {
			// 最后两步:把线与底图交进去,再各画一小张
			this.job = runSteps(steps.concat(() => { this.sync(); }, () => { e.prime(); }), {
				done: () => { this.job = null; if (this.props.open) this.start(this.pending); else e.shrink(); },
				fail: () => { this.job = null; this.release(); if (this.props.open && this.props.onUnavailable) this.props.onUnavailable(); },      // 着色器编不过之类:与建不起来同样处理
				stale: () => this.gone || this.engine !== e,
			});
		}
		return e;
	}

	// 趁空闲先备好(还没打开):点下去就能动
	warmUp() {
		if (this.gone || this.engine || this.props.open) return;
		if (!this.state.live) { this.setState({ live: true }); return; }             // 画布挂上后再来
		if (this.host && this.host.clientWidth) this.build();
	}

	// 鼠标移到开关上(on):画布先开到该有的尺寸、数据先换好,整块以全透明先挂上(第一帧就不用现分层);移开了就收起
	ready(on = true) {
		this.near = on;
		this.reveal();
		if (!on || this.gone || this.props.open || this.job) return;
		if (!this.engine) { this.warmUp(); return; }
		this.sync();
		this.engine.resize();
		this.sleep();
	}

	reveal() {
		if (!this.host || this.props.open || !this.state.settled) return;
		this.host.style.visibility = this.near ? 'visible' : '';
		if (this.near) this.host.style.opacity = '0';
	}

	start(morph) {
		clearTimeout(this.rest);
		if (this.host) this.host.style.visibility = '';
		if (this.gone) return;
		this.pending = morph;
		if (!this.state.live) { this.setState({ live: true }); return; }            // 画布挂上后再来
		if (!this.host || !this.host.clientWidth) return;                           // 页签还没露面:量得到尺寸时再建
		if (!this.build()) { if (this.props.onUnavailable) this.props.onUnavailable(); return; }
		if (this.job) { this.host.style.opacity = morph ? '0' : ''; this.job.hurry(); return; }      // 还没备好:平面图照旧露着,备好了接着来
		const e = this.engine;
		if (morph && e.fresh !== false) { e.phase = 0; e.opacity = 0; }
		e.fresh = false;
		if (morph && this.props.focus && !e.ground) e.view.look(this.props.focus.lon, this.props.focus.lat);      // 正看着某处的落点:翻过来就朝着那里
		e.setAwake(true);
		e.resize();
		this.sync();
		e.turnInto(true, this.props.placement ? this.props.placement() : null, !morph);
	}

	settle(globe) {
		if (this.gone) return;
		if (!globe && this.engine) { this.engine.setAwake(false); this.sleep(); }
		this.setState({ settled: true }, () => this.reveal());
		if (this.props.onSettle) this.props.onSettle(globe);
	}

	// away:整页都看不见了(切去别的页面)→ 全部还掉,回来再备;只是换回了平面图 → 缩小画布,再打开不用从头来
	sleep(away) {
		clearTimeout(this.rest);
		this.rest = setTimeout(() => {
			if (this.gone || !this.engine) return;
			if (away) { this.release(); this.setState({ live: false }); } else this.engine.shrink();
		}, REST_MS);
	}

	release() { if (this.job) { this.job.stop(); this.job = null; } if (this.engine) { this.last = this.engine.where(); this.engine.dispose(); this.engine = null; this.sent = null; } }

	syncSoon() {
		if (this.job) return;
		clearTimeout(this.soon);
		this.soon = setTimeout(() => whenIdle(() => { if (!this.gone && !this.props.open && this.engine && !this.job && this.state.settled) this.sync(); }), 500);
	}

	onResize() {
		if (this.gone || !this.host) return;
		const seen = this.host.clientWidth && this.host.clientHeight;
		if (!seen) { if (this.engine && !this.job) { this.engine.setAwake(false); this.sleep(true); } return; }     // 切到别的页签
		if (!this.props.open) { if (this.props.warm && !this.engine) this.warmUp(); else if (this.engine) this.sleep(); return; }
		clearTimeout(this.rest);
		if (this.job) return;                                                       // 正在备,备好了自己接着来
		if (!this.engine) { this.start(!!this.pending); return; }
		this.engine.setAwake(true);
		this.engine.resize();
		this.sync(true);
	}

	// 换外观:等新颜色交到引擎手里(componentDidUpdate → sync)再当场画完,不留一帧旧色;导出网页时另一套外观也靠这一步
	onAppearance() {
		const n = readAppearance();
		if (n !== this.state.themeName) this.setState({ themeName: n }, () => { if (this.engine) this.engine.paintNow(); });
	}

	nameCities() {
		const mode = currentScriptMode(), list = this.cityList || [];
		this.setState({ cities: list.slice().sort((a, b) => b.p - a.p).map((c) => ({ lat: c.lat, lon: c.lng, name: mode === 'en' ? c.en : (toDisplayScript(c.name) || c.name) })) });
	}

	// ---------- 把页面上的设置交给引擎 ----------
	items() {
		const p = this.props, key = LINE_KEYS.map((k) => p[k]).concat(p.mapStyle, this.state.themeName);
		if (!this.itemKey || key.some((v, i) => v !== this.itemKey[i])) {
			this.itemKey = key;
			this.theme = acgTheme(this.state.themeName, p.mapStyle);
			this.itemList = buildAcgLines(p, this.theme, this.state.themeName === 'dark');
			this.bodies = new Map();
			this.itemList.forEach((it) => { if (it.body && !this.bodies.has(it.body)) this.bodies.set(it.body, this.bodies.size); });
		}
		return this.itemList;
	}

	sync(force) {
		const e = this.engine, p = this.props, s = this.state;
		if (!e) return;
		const items = this.items(), now = [items, p.picked, p.clickMarker, p.birth && p.birth.lat, p.birth && p.birth.lon, p.birth && p.birth.name, p.night, p.showZones, p.zoneWidth, p.showTreasure, p.coverRight, p.coverInner, s.cities, p.mapStyle, s.themeName];
		if (!force && this.sent && now.every((v, i) => v === this.sent[i])) return;
		this.sent = now;
		const data = p.value, planets = (data && data.planets) || {}, dark = s.themeName === 'dark', colors = this.theme.colors, meta = (data && data.meta) || {};
		const zones = p.showZones ? acgMainShapes(data, p.lines).filter((z) => !p.picked || z.body === p.picked).map((z) => ({ id: `${z.body}:${z.angle}`, shape: z.shape, color: colors[z.body] || '#888888' })) : null;
		// 中点合盘没有真实的一刻,不分昼夜;其余按那一刻真太阳的星下点(不看盘里的「太阳」:日心、龙黄道、谐波各档都不是天上的位置)
		const sun = p.night && meta.relMode !== 'composite' ? subsolarPoint(meta.jd, meta.gmst) : null;
		e.setScene({
			items, bodies: this.bodies, dash: GLOBE_FAR_DASH, minor: (body) => ORDER.indexOf(body) > 9, zones, zoneWidth: p.zoneWidth || 600, zoneInk: zones ? Math.min(0.3, Math.max(0.075, 3.4 / zones.length)) : 0,      // 线多时每条淡一点,叠起来不至于糊成一片
			heat: p.showTreasure && data ? { key: `heat${dark}`, data, lines: p.lines, dark, visible: (body, angle) => lineChosen(p.lines, body, angle) } : null,
			tone: globeTone(s.themeName, p.mapStyle), theme: this.theme, sun: sun ? unitOf(sun.lat, sun.lon) : null, night: 1,
			picked: p.picked, marker: p.clickMarker, birth: p.birth, cities: s.cities, showLabels: p.showLabels !== false, inset: this.inset(),
			zeniths: Object.keys(planets).filter((k) => planets[k].zenith && bodyChosen(p.lines, k)).map((k) => ({ body: k, lat: planets[k].zenith.lat, lon: planets[k].zenith.lon, oob: !!planets[k].oob, color: colors[k] || '#888888' })),
			rank: (body) => { if (body && body === p.picked) return -1; const i = ORDER.indexOf(body); return i < 0 ? 99 : i; },
			blocked: this.covered(),
		});
	}

	// 右边被抽屉 / 面板盖住多宽:球挪到剩下的正中。剩下的太窄就不挪(整页都被盖住时挪也没用)
	inset() {
		const host = this.host, p = this.props;
		if (!host || !host.clientWidth) return 0;
		const r = host.getBoundingClientRect(), k = pointerLocalRatio(host, r).kx, panel = p.coverInner && host.parentNode ? host.parentNode.querySelector(p.coverInner) : null;
		const w = Math.max(p.coverRight || 0, panel ? (r.right - panel.getBoundingClientRect().left) * k : 0);
		return host.clientWidth - w < 260 ? 0 : w;
	}

	// 盖在图上的按钮与说明占住的地方:星符与地名不往那里放
	covered() {
		if (!this.host || !this.host.parentNode) return [];
		const host = this.host.getBoundingClientRect(), k = pointerLocalRatio(this.host, host).kx;
		return Array.from(this.host.parentNode.querySelectorAll('.acg-over')).map((el) => { const r = el.getBoundingClientRect(); return r.width ? [(r.left - host.left) * k - 4, (r.top - host.top) * k - 4, (r.right - host.left) * k + 4, (r.bottom - host.top) * k + 4] : null; }).filter(Boolean);
	}

	// ---------- 底部的一行字 ----------
	readout() {
		const p = this.props, info = this.state.info, hit = info && info.hit, sep = <i>·</i>;
		if (!info) {
			return p.picked ? <PickedNote body={p.picked} /> : null;
		}
		if (hit && hit.zenith) return <><b>{bodyName(hit.body)}</b><span>这一刻正在这里的头顶</span>{sep}<span className="is-num">{formatPlace(hit.zenith.lat, hit.zenith.lon)}</span></>;
		if (hit) return <><b>{hit.item.text}</b>{sep}<span className="is-num">{formatPlace(info.lat, info.lon)}</span></>;
		const near = nearestLines(p.value, p.lines, info.lat, info.lon, 1)[0];
		return (
			<>
				<span className="is-num">{formatPlace(info.lat, info.lon)}</span>
				{near ? <>{sep}<span>最近的线</span><b>{bodyName(near.body)}</b><b>{ACG_ANGLE_CN[near.angle]}</b><span className="is-num">{formatKm(near.km, isUiEnglish())}</span></> : null}
			</>
		);
	}

	render() {
		const s = this.state, p = this.props, on = p.open, mark = on ? { [EXPORT_ROOT_ATTR]: '' } : {}, line = on ? this.readout() : null;
		return (
			<>
				<div className={`acg-globe${on ? '' : ' is-away'}${s.settled && !on ? ' is-gone' : ''}`} ref={(el) => { this.host = el; }} {...mark}>
					{s.live ? <canvas className="acg-globe-gl" ref={(el) => { this.canvas = el; }} aria-hidden="true" /> : null}
					{s.live ? <canvas className="acg-globe-ink" ref={(el) => { this.layer = el; }} role="img" aria-label="地球仪：行星线投在地球上的样子" /> : null}
				</div>
				{on ? <div className="acg-readout acg-over" style={p.coverRight ? { left: `calc(50% - ${p.coverRight / 2}px)` } : undefined}>{line}</div> : null}
				{on ? <AcgNotes value={p.value} showTreasure={p.showTreasure} themeName={s.themeName} bottom={44} right={p.coverRight || 0} maxWidth={p.coverInner ? 'calc(min(30%, 100% - 840px) - 24px)' : 'max(260px, 26%)' /* 窄一点、多几行:让开球的下沿 */} /> : null}
			</>
		);
	}
}

export default AcgGlobe;
