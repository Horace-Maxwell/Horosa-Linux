import { Component } from 'react';
import moment from 'moment';
import { claimTrigger, settleTrigger } from '../../utils/singleTrigger';   // 双触发收敛
import { safeLocalStorageSet } from '../../utils/safeStorage';
import request from '../../utils/request';
import * as Constants from '../../utils/constants';
import * as AstroConst from '../../constants/AstroConst';
import * as AstroText from '../../constants/AstroText';
import { sideSectionIcon } from '../../constants/sideSectionIcons';
import { seriesColorOf, seriesDashOf } from '../../constants/seriesPalette';
import { SA_KEY_OPTIONS, normalizeSaKey, solarArcOf, solarArcYears } from '../../utils/uranianSolarArc';
import { composeShort } from '../../data/uranianMeanings';
import { pointerToLocal } from '../../utils/zoomDomain';
import { yearMonthKey, parseDateParts } from '../../utils/dateStrSafe';
import { createDeferredResizeObserver } from '../../utils/deferredResizeObserver';
import { XQButton, XQDatePicker, XQSegmented, XQSelect, XQSideSection, XQState } from '../xq-ui';
import { tnpGlyph } from './UranianGlyphs';
import { Card, Empty, Field, GermanyShell, GroupHead, HitRow, Op, Pane, SwitchRow, SystemSection, Tiles, TimePlaceSection, glyphOf, factorName } from './GermanyKit';
import { norm360, tickText } from './uranianDialShared';

// 图形星历:横轴时间、竖轴黄经折叠到盘基(90° / 45° / 22.5°)。
// 行运行星折叠后随时间画成斜线(快星呈锯齿),本命点为水平参考线;两者相交≈该折叠相位(0/90/180/270)应期。
// 数据复用现成 /astroextra/ephemeris 的 dailyPositions(逐日黄经,后端封 Swiss Ephemeris),折叠纯前端算,改盘基即时重折叠不重取。

// 太阳弧生命图:横轴改成岁数,各点按太阳弧推进画成斜线,与本命横线相交 = 那一岁完成一次硬相位(纯前端,不取星历)。

// 默认行运行星:日 + 火 + 木土天海冥(月太快,90°盘约每 7.5 天绕一圈,默认不画;可勾选)。
export const DEFAULT_PLANETS = [
	AstroConst.SUN, AstroConst.MARS, AstroConst.JUPITER, AstroConst.SATURN,
	AstroConst.URANUS, AstroConst.NEPTUNE, AstroConst.PLUTO,
];
// 本命参考线:行星 + 南北交 + Asc/MC + 白羊点(TNP 移动极慢,作参考线意义小,v1 不画)。
const NATAL_LINE_IDS = new Set([
	AstroConst.SUN, AstroConst.MOON, AstroConst.MERCURY, AstroConst.VENUS, AstroConst.MARS,
	AstroConst.JUPITER, AstroConst.SATURN, AstroConst.URANUS, AstroConst.NEPTUNE, AstroConst.PLUTO,
	AstroConst.NORTH_NODE, AstroConst.SOUTH_NODE, AstroConst.ASC, AstroConst.MC,
]);

// 图形星历专用「行星配色」:全站主题色板(AstroColor)在多数主题下行星为单色(#3b3b3b/#333),
// 曲线全挤成一团难分辨。参与星取多序列分类色板(明暗成对、每色在本主题盘面底上 ≥ 3.4:1、同图两两色差 ≥ 16;
// 星 → 序号映射单源,见 constants/seriesPalette)。
// 曲线 stroke 与右侧字形 fill 共用同一映射,确保「线↔字形」永远同色。纯视觉,不动计算。
// 曲线/字形取色:优先专用色板,缺则回落全站主题色,再回落柔和文字色。
function toneOf(id, fallback){ return seriesColorOf(id) || AstroConst.AstroColor[id] || fallback || '#888'; }

const fold = (lon, base) => (((Number(lon) % base) + base) % base);
const fv = (fields, key) => { const f = fields && fields[key]; return f ? f.value : undefined; };
const fmt = (val, pattern) => ((val && typeof val.format === 'function') ? val.format(pattern) : undefined);

function fieldsToBase(fields){
	if (!fields) return null;
	return {
		date: fmt(fv(fields, 'date'), 'YYYY/MM/DD'), time: fmt(fv(fields, 'time'), 'HH:mm:ss'),
		zone: fv(fields, 'zone') || '+08:00', lat: fv(fields, 'lat'), lon: fv(fields, 'lon'),
		gpsLat: fv(fields, 'gpsLat'), gpsLon: fv(fields, 'gpsLon'),
		hsys: fv(fields, 'hsys'), zodiacal: fv(fields, 'zodiacal'), siderealAyanamsa: fv(fields, 'siderealAyanamsa'),
		// 古典设置单源接入;条件发送=默认态字节不变。
		// 有意不带古典键:唯一去处 /astroextra/ephemeris 的图形星历腿(includeTransits:false)
		// 端点纯 swe 按 jd 取位、无 push 临界区=零消费——带键只白翻缓存键(「接了后端不消费=造新死链」豁免)。
	};
}
function paramsReady(p){
	if (!p) return false;
	return ['date', 'time', 'zone', 'lat', 'lon'].every((k) => p[k] !== undefined && p[k] !== null && `${p[k]}`.trim() !== '');
}

// 本命参考点(行星/角点/白羊点)——从已排的本命盘对象取,无需额外请求。
export function natalLines(chartRoot){
	const inner = (chartRoot && chartRoot.chart) ? chartRoot.chart : (chartRoot || {});
	const out = []; const seen = new Set();
	const push = (id, lon) => { if (id && Number.isFinite(Number(lon)) && !seen.has(id)) { out.push({ id, lon: Number(lon) }); seen.add(id); } };
	(inner.objects || []).forEach((o) => { if (NATAL_LINE_IDS.has(o.id)) push(o.id, o.lon); });
	(inner.angles || []).forEach((o) => { if (NATAL_LINE_IDS.has(o.id)) push(o.id, o.lon); });
	push(AstroConst.ARIES_POINT, 0);
	return out;
}

// 页面保存的图形星历显示口径(盘基 / 含月亮);AI 快照同读,与页面同一份
export const GEPHEM_STORE_KEY = 'horosa.uranian.gephem.v1';
export function storedGephemDisp(){
	try{ const d = JSON.parse((typeof localStorage !== 'undefined' && localStorage.getItem(GEPHEM_STORE_KEY)) || '{}') || {}; return { base: [90, 45, 22.5].indexOf(d.base) >= 0 ? d.base : 90, includeMoon: !!d.includeMoon }; }catch(e){ return { base: 90, includeMoon: false }; }
}
// 行运折叠线与本命水平线的交点(纯函数,页面图上两线相交处 = 该折叠相位的应期):逐日样本里「行运 − 本命」折叠到 (−base/2, base/2]
//   后过零即一次接触,日内线性内插;跨折叠界的跳变(相邻差 > base/2)不算。aspect = 内插时刻真实角距按盘基取整(0 / 90 / 180 / 270 …),
//   retro = 当日行运黄经在减小(逆行段的接触)。按日序排。
export function graphicEphemerisCrossings(rows, planets, natal, base){
	const out = [];
	const b = Number(base) > 0 ? Number(base) : 90;
	const signed = (x)=>{ let d = ((x % b) + b) % b; if(d > b / 2){ d -= b; } return d; };
	(planets || []).forEach((pid)=>{
		(natal || []).forEach((n)=>{
			let prev = null;
			for(let i = 0; i < (rows || []).length; i++){
				const pos = rows[i] && rows[i].positions && rows[i].positions[pid];
				if(!pos || !Number.isFinite(Number(pos.lon))){ prev = null; continue; }
				const lon = Number(pos.lon);
				const d = signed(lon - n.lon);
				if(prev && Math.abs(d - prev.d) <= b / 2 && ((prev.d < 0 && d >= 0) || (prev.d > 0 && d <= 0))){
					const t = prev.d === d ? 0 : prev.d / (prev.d - d);
					let dl = lon - prev.lon; if(dl > 180){ dl -= 360; } if(dl < -180){ dl += 360; }
					const at = prev.lon + dl * t;
					const aspect = (Math.round((((at - n.lon) % 360) + 360) % 360 / b) * b) % 360;
					out.push({ planet: pid, natal: n.id, dayIndex: i - 1 + t, fromDate: rows[i - 1].date, frac: t, aspect, retro: dl < 0 });
				}
				prev = { d, lon };
			}
		});
	});
	return out.sort((x, y)=>x.dayIndex - y.dayIndex);
}

const SOFT = 'var(--horosa-text-soft)';
const lifeKey = (h) => `${h.from}>${h.to}:${h.age.toFixed(2)}`;
// 一次接触落在哪天:样本是每天零点的位置,交点在 fromDate 当天之内
function dayText(c){
	const p = parseDateParts(`${c.fromDate}`);
	const two = (n) => (n < 10 ? `0${n}` : `${n}`);
	return p ? `${two(p.month)}-${two(p.day)}` : `${c.fromDate}`;
}
// 图右侧的字形:虚星 / 可选点画手绘字形,其余走星盘字体
function PlotGlyph({ id, x, y, size, color, title }){
	const svg = tnpGlyph(id, size, color);
	const ch = id === AstroConst.ARIES_POINT ? AstroText.AstroMsg[AstroConst.ARIES] : AstroText.AstroMsg[id];
	if (svg) return <g transform={`translate(${x - size / 2},${y - size / 2})`}><title>{title}</title>{svg}</g>;
	return <text x={x} y={y} dy="0.32em" textAnchor="middle" fontSize={size} fill={color} fontFamily={ch ? AstroConst.AstroChartFont : undefined}><title>{title}</title>{ch || factorName(id)}</text>;
}

const MAX_DAYS = 366;      // 后端一次最多给这么多天
const MAX_AGE = 90;
const YEAR_MS = 86400000 * 365.2422;
const BASE_OPTIONS = [90, 45, 22.5].map((b) => ({ value: b, label: `${b}°` }));
const MARGIN = { left: 52, right: 86, top: 16, bottom: 34 };   // 右边留两列字形:内列本命、外列行运

// 右侧字形上下避让:挤在一起的顶开,再用细线连回真位
function spread(items, gap, lo, hi){
	const list = items.slice().sort((a, b) => a.y - b.y);
	let prev = -Infinity;
	list.forEach((it) => { it.labelY = Math.max(it.y, prev + gap); prev = it.labelY; });
	const over = list.length ? list[list.length - 1].labelY - hi : 0;
	if (over > 0){
		let next = hi + gap;
		for (let i = list.length - 1; i >= 0; i -= 1){ list[i].labelY = Math.max(lo, Math.min(list[i].labelY, next - gap)); next = list[i].labelY; }
	}
	return list;
}
// 折叠后的一串点 → 多段线;跨过折叠界(相邻差超过半个盘基)就断开重接
function foldedPath(samples, base){
	let d = '', prev = null;
	samples.forEach((p) => {
		if (!p){ prev = null; return; }
		d += `${prev === null || Math.abs(p.f - prev) > base / 2 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)} `;
		prev = p.f;
	});
	return d.trim();
}

export default class UranianGraphicEphemeris extends Component {
	constructor(props){
		super(props);
		const disp = (() => { try { return JSON.parse(localStorage.getItem(GEPHEM_STORE_KEY) || '{}') || {}; } catch (e) { return {}; } })();
		this.state = {
			base: [90, 45, 22.5].indexOf(disp.base) >= 0 ? disp.base : 90,
			mode: disp.mode === 'life' ? 'life' : 'transit',
			lifeFocus: disp.lifeFocus || AstroConst.SUN,
			lifeRate: normalizeSaKey(disp.lifeRate),
			includeMoon: !!disp.includeMoon,
			start: moment().startOf('day'),
			end: moment().add(MAX_DAYS - 2, 'days').startOf('day'),
			onlyPlanet: '',        // 右栏应期只看哪颗行运星
			rows: null, loading: false, note: null, failed: false,
			w: 0, h: 0,            // 中栏实测大小(图按像素画,字不拉伸)
			tip: null, active: null, mark: null,
		};
		this.unmounted = false;
		this.requestData = this.requestData.bind(this);
		this._measure = this._measure.bind(this);
		this.hideTip = this.hideTip.bind(this);
		this.setHost = (el) => { this._host = el; };
		// 90° 盘切流派时把该派的盘基广播过来:开着的图当场换(折叠纯前端,不重取)
		this._onEphemBase = (e) => {
			const b = e && e.detail ? e.detail.base : null;
			if (!this.unmounted && [90, 45, 22.5].indexOf(b) >= 0 && b !== this.state.base) this.setState({ base: b, active: null, mark: null });
		};
		if (this.props.hook) this.props.hook.fun = () => { if (!this.unmounted){ this.requestData(); this._measure(); } };
	}
	componentDidMount(){
		this.unmounted = false;
		this.requestData();
		this._measure();
		if (this._host){
			this._ro = createDeferredResizeObserver(this._measure);
			if (this._ro) this._ro.observe(this._host);
		}
		window.addEventListener('horosa-uranian-ephembase', this._onEphemBase);
	}
	componentWillUnmount(){
		this.unmounted = true;
		if (this._ro){ this._ro.disconnect(); this._ro = null; }
		window.removeEventListener('horosa-uranian-ephembase', this._onEphemBase);
	}
	componentDidUpdate(prev){
		if (prev.fields !== this.props.fields) this.requestData();
		if (prev.chart !== this.props.chart && this.state.active) this.setState({ active: null, mark: null });
	}
	_measure(){
		if (this.unmounted || !this._host) return;
		const w = this._host.clientWidth - 12, h = this._host.clientHeight - 12;
		if (w > 0 && h > 0 && (Math.abs(w - this.state.w) > 2 || Math.abs(h - this.state.h) > 2)) this.setState({ w, h });
	}
	// 鼠标停在线上:写出是哪颗星(鼠标位移折回中栏自己的坐标,缩放档下提示才贴着鼠标)
	showTip(e, id, text){
		if (this.unmounted || !this._host) return;
		const p = pointerToLocal(e, this._host);
		this.setState({ tip: { x: Math.min(p.x + 14, this.state.w - 130), y: p.y + 14, id, text } });
	}
	hideTip(){ if (!this.unmounted && this.state.tip) this.setState({ tip: null }); }

	saveDisp(patch, cb){
		this.setState({ active: null, mark: null, ...patch }, cb);
		try { const cur = JSON.parse(localStorage.getItem(GEPHEM_STORE_KEY) || '{}') || {}; safeLocalStorageSet(GEPHEM_STORE_KEY, JSON.stringify({ ...cur, ...patch })); } catch (e) { /* 写不进去只是下次不记得 */ }
	}
	planetSet(){ return this.state.includeMoon ? [AstroConst.MOON, ...DEFAULT_PLANETS] : DEFAULT_PLANETS; }
	birthJd(){ const d = fv(this.props.fields, 'date'); const jdn = d ? Number(d.jdn) : NaN; return Number.isFinite(jdn) && jdn !== 0 ? jdn : null; }

	// 改起止:一次最多 366 天,改哪头就把另一头挪到够得着的地方
	setRange(start, end, moved){
		let s = start.clone().startOf('day'), e = end.clone().startOf('day');
		if (moved === 'start' && (e.diff(s, 'days') > MAX_DAYS || e.diff(s, 'days') < 1)) e = s.clone().add(MAX_DAYS - 2, 'days');
		if (moved === 'end' && (e.diff(s, 'days') > MAX_DAYS || e.diff(s, 'days') < 1)) s = e.clone().subtract(MAX_DAYS - 2, 'days');
		this.setState({ start: s, end: e, active: null, mark: null }, () => this.requestData());
	}

	async requestData(){
		const base = fieldsToBase(this.props.fields);
		if (!paramsReady(base)){ if (!this.unmounted) this.setState({ note: '先在左边填好出生时间与地点', rows: null }); return; }
		const params = {
			...base,
			startDate: this.state.start.format('YYYY/MM/DD'), endDate: this.state.end.format('YYYY/MM/DD'),
			startTime: '00:00:00', endTime: '00:00:00',
			planets: this.planetSet(), includeTransits: false, tables: ['dailyPositions'],
		};
		// 双触发收敛:挂钩与 componentDidUpdate 同一次改动各进一次 → 请求参数全同的第二路跳过
		const ephemTrig = claimTrigger(this, 'requestData', JSON.stringify(params));
		if (!ephemTrig) return;
		const seq = this._seq = (this._seq || 0) + 1;
		const stale = () => this.unmounted || seq !== this._seq;
		this.setState({ loading: true, note: null, failed: false });
		try {
			const data = await request(`${Constants.ServerRoot}/astroextra/ephemeris`, { body: JSON.stringify(params), silent: true });
			const res = data && data[Constants.ResultKey] ? data[Constants.ResultKey] : null;
			if (!res) settleTrigger(this, 'requestData', ephemTrig, false);   // 取不到时 request 回空 → 同参允许重试
			if (stale()) return;
			const rows = res && Array.isArray(res.dailyPositions) ? res.dailyPositions : [];
			this.setState({ rows, loading: false, failed: !res, note: rows.length ? null : (res ? '这一段没有星历数据' : null) });
		} catch (err){
			settleTrigger(this, 'requestData', ephemTrig, false);
			if (!stale()) this.setState({ loading: false, failed: true, rows: null });
		}
	}

	// ── 算 ──
	memo(name, deps, make){
		if (!this._memo) this._memo = {};
		const last = this._memo[name];
		if (last && last.deps.length === deps.length && last.deps.every((d, i) => d === deps[i])) return last.value;
		const value = make();
		this._memo[name] = { deps, value };
		return value;
	}
	natal(){ return this.memo('natal', [this.props.chart], () => (this.props.chart ? natalLines(this.props.chart) : [])); }
	crossings(){
		const { rows, base, includeMoon } = this.state;
		const natal = this.natal();
		return this.memo('cross', [rows, natal, base, includeMoon], () => graphicEphemerisCrossings(rows || [], this.planetSet(), natal, base));
	}
	// 生命图:聚焦因子推进后与各本命点相遇的岁数
	lifeHits(){
		const { base, lifeRate, lifeFocus } = this.state;
		const natal = this.natal();
		const jd = this.birthJd();
		return this.memo('life', [natal, base, lifeRate, lifeFocus, jd], () => {
			const focus = natal.find((p) => p.id === lifeFocus) || natal[0];
			const hits = [];
			if (!focus) return hits;
			natal.forEach((n) => {
				const delta = fold(n.lon - focus.lon, base);
				for (let k = 0; k * base <= 120; k += 1){
					const arc = delta + k * base;
					const age = solarArcYears(lifeRate, arc, jd);
					if (age > MAX_AGE) break;
					let aspect = Math.round(norm360(focus.lon + arc - n.lon) / base) * base % 360;
					if (aspect > 180) aspect = 360 - aspect;
					if (age >= 0.25) hits.push({ age, from: focus.id, to: n.id, aspect });
				}
			});
			return hits.sort((x, y) => x.age - y.age);
		});
	}

	// ── 图 ──
	// lines:斜线(行运 / 太阳弧推进);marks:竖格与横轴字;dots:金点
	renderPlot({ lines, marks, dots, endTitle }){
		const { base, w, h, mark, tip, active } = this.state;
		const W = Math.max(420, Math.round(w)), H = Math.max(300, Math.round(h));
		const plotW = W - MARGIN.left - MARGIN.right, plotH = H - MARGIN.top - MARGIN.bottom;
		const x0 = MARGIN.left, y0 = MARGIN.top;
		const X = (t) => x0 + t * plotW;
		const Y = (f) => y0 + (f / base) * plotH;
		const natal = this.natal();
		const series = lines.map((s) => {
			const samples = s.samples.map((p) => (p ? { x: X(p.t), y: Y(p.f), f: p.f } : null));
			const last = samples[samples.length - 1];
			return { id: s.id, strong: s.strong, faint: s.faint, d: foldedPath(samples, base), endY: last ? last.y : null, color: toneOf(s.id, SOFT), dash: seriesDashOf(s.id) };
		});
		const labels = [
			...spread(natal.map((p) => ({ id: p.id, y: Y(fold(p.lon, base)), kind: '本命' })), 19, y0 + 4, y0 + plotH - 4).map((l) => ({ ...l, x: x0 + plotW + 12, size: 17 })),
			...spread(series.filter((s) => s.endY !== null).map((s) => ({ id: s.id, y: s.endY, kind: endTitle })), 21, y0 + 4, y0 + plotH - 4).map((l) => ({ ...l, x: x0 + plotW + 44, size: 20 })),
		];
		return (
			<>
				<div className="xq-ger-canvas"><svg role="group" aria-label="图形星历" viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="xq-ger-plot horosa-plain-text-board">
					<rect x={x0} y={y0} width={plotW} height={plotH} className="xq-ger-plot-frame" />
					{[0, 0.25, 0.5, 0.75, 1].map((t) => (
						<g key={t}>
							<line x1={x0} x2={x0 + plotW} y1={Y(base * t)} y2={Y(base * t)} className="xq-ger-plot-grid" />
							<text x={x0 - 8} y={Y(base * t)} dy="0.32em" textAnchor="end" className="xq-ger-plot-tick">{tickText(base * t)}°</text>
						</g>
					))}
					{marks.map((m) => (
						<g key={m.key}>
							<line x1={X(m.t)} x2={X(m.t)} y1={y0} y2={y0 + plotH} className="xq-ger-plot-grid" />
							{m.label ? <text x={X(m.t)} y={y0 + plotH + 20} textAnchor="middle" className="xq-ger-plot-tick">{m.label}</text> : null}
						</g>
					))}
					{natal.map((p) => {
						const y = Y(fold(p.lon, base));
						return (
							<g key={p.id}>
								<line x1={x0} x2={x0 + plotW} y1={y} y2={y} stroke={toneOf(p.id, SOFT)} strokeWidth="1" strokeDasharray="3 4" strokeOpacity="0.6" />
								<line x1={x0} x2={x0 + plotW} y1={y} y2={y} className="xq-ger-plot-hit" strokeWidth="8" onMouseMove={(e) => this.showTip(e, p.id, '本命')} onMouseLeave={this.hideTip} />
							</g>
						);
					})}
					{series.map((s) => (
						<g key={s.id}>
							<path d={s.d} fill="none" stroke={s.color} strokeDasharray={s.dash} strokeWidth={s.strong ? 2.6 : 1.6} strokeOpacity={s.faint ? 0.45 : 1} strokeLinejoin="round" />
							{s.d ? <path d={s.d} fill="none" className="xq-ger-plot-hit" strokeWidth="10" onMouseMove={(e) => this.showTip(e, s.id, endTitle)} onMouseLeave={this.hideTip} /> : null}
						</g>
					))}
					{dots.map((h) => (
						<circle key={h.key} cx={X(h.t)} cy={Y(h.f)} r={active === h.key ? 6 : 3.6} className="xq-ger-plot-dot" onMouseMove={(e) => this.showTip(e, h.id, h.text)} onMouseLeave={this.hideTip} onClick={() => this.pick(h.key, h)} />
					))}
					{mark ? (
						<g className="xq-ger-plot-mark">
							<line x1={X(mark.t)} x2={X(mark.t)} y1={y0} y2={y0 + plotH} />
							<circle cx={X(mark.t)} cy={Y(mark.f)} r="8" />
						</g>
					) : null}
					{labels.map((l) => (
						<g key={`${l.kind}${l.id}`}>
							{Math.abs(l.labelY - l.y) > 1 ? <line x1={x0 + plotW} y1={l.y} x2={l.x - 3} y2={l.labelY} stroke={toneOf(l.id, SOFT)} strokeWidth="0.7" strokeOpacity="0.6" /> : null}
							<PlotGlyph id={l.id} x={l.x + l.size / 2} y={l.labelY} size={l.size} color={toneOf(l.id, SOFT)} title={`${factorName(l.id)}（${l.kind}）`} />
						</g>
					))}
				</svg></div>
				{tip ? <div className="xq-ger-tip" style={{ left: tip.x, top: tip.y }}><i className="xq-ger-dot" style={{ background: toneOf(tip.id, SOFT) }} /><span>{factorName(tip.id)}</span><span>{tip.text}</span></div> : null}
			</>
		);
	}
	pick(id, at){
		if (this.state.active === id){ this.setState({ active: null, mark: null }); return; }
		this.setState({ active: id, mark: { t: at.t, f: at.f } });
	}

	renderTransit(){
		const { rows, base, loading, note, failed } = this.state;
		const natal = this.natal();
		if (note && !natal.length) return <XQState status="empty" title={note} />;
		if (failed) return <XQState status="error" subject="图形星历" error="没有取到星历" onRetry={this.requestData} />;
		if (!rows) return <XQState status="loading" subject="图形星历" />;
		if (!rows.length) return <XQState status={loading ? 'loading' : 'empty'} title={note || undefined} />;
		const n = rows.length;
		const at = (i) => (n <= 1 ? 0 : i / (n - 1));
		const marks = [];
		let month = null;
		rows.forEach((r, i) => {
			const ym = yearMonthKey(r.date);   // 'YYYY-MM'(公元前前导负号、五位年不切错位)
			if (ym && ym !== month){ month = ym; marks.push({ key: ym, t: at(i), label: marks.length % 2 === 0 && at(i) < 0.97 ? ym.replace('-', '/') : '' }); }
		});
		return this.renderPlot({
			marks, dots: [], endTitle: '行运',
			lines: this.planetSet().map((id) => ({ id, samples: rows.map((r, i) => {
				const pos = r.positions && r.positions[id];
				return pos && Number.isFinite(Number(pos.lon)) ? { t: at(i), f: fold(pos.lon, base) } : null;
			}) })),
		});
	}
	renderLife(){
		const { base, lifeRate, lifeFocus } = this.state;
		const natal = this.natal();
		if (!natal.length) return <XQState status="empty" title="先在左边填好出生时间与地点" />;
		const jd = this.birthJd();
		const arcs = this.memo('arcs', [lifeRate, jd], () => Array.from({ length: MAX_AGE * 2 + 1 }, (_, i) => solarArcOf(lifeRate, i / 2, jd)));
		const focus = natal.some((p) => p.id === lifeFocus) ? lifeFocus : natal[0].id;
		const lonOf = (id) => natal.find((p) => p.id === id).lon;
		return this.renderPlot({
			marks: Array.from({ length: 10 }, (_, i) => ({ key: `a${i}`, t: i / 9, label: `${i * 10}` })),
			dots: this.lifeHits().map((h) => ({ key: lifeKey(h), t: h.age / MAX_AGE, f: fold(lonOf(h.to), base), id: h.to, text: `${h.age.toFixed(1)} 岁` })),
			endTitle: '推进',
			lines: natal.map((p) => ({ id: p.id, strong: p.id === focus, faint: p.id !== focus, samples: arcs.map((a, i) => ({ t: i / 2 / MAX_AGE, f: fold(p.lon + a, base) })) })),
		});
	}

	// ── 左栏 ──
	renderLeft(){
		const s = this.state;
		const life = s.mode === 'life';
		const natal = this.natal();
		const shift = (n) => this.setRange(s.start.clone().add(n, 'years'), s.end.clone().add(n, 'years'), 'start');
		return (
			<>
				<TimePlaceSection chart={this.props.chart} fields={this.props.fields} onChange={this.props.onChange} />
				<SystemSection fields={this.props.fields} onChange={this.props.onChange} />
				<XQSideSection iconName={sideSectionIcon('direction')} title="画什么" storageKey="germany.gephem" className="horosa-side-input-section">
					<Field label="看哪一种">
						<XQSegmented aria-label="看哪一种" value={s.mode} onChange={(e) => this.saveDisp({ mode: e.target.value })} options={[{ value: 'transit', label: '行运' }, { value: 'life', label: '太阳弧一生' }]} />
					</Field>
					<Field label="盘基"><Tiles label="盘基" columns={3} value={s.base} options={BASE_OPTIONS} onChange={(v) => this.saveDisp({ base: v })} /></Field>
					{life ? (
						<>
							<Field label="推哪颗星">
								<XQSelect size="small" style={{ width: '100%' }} aria-label="推哪颗星" value={natal.some((p) => p.id === s.lifeFocus) ? s.lifeFocus : undefined} onChange={(v) => this.saveDisp({ lifeFocus: v })}
									options={natal.map((p) => ({ value: p.id, label: factorName(p.id) }))} />
							</Field>
							<Field label="太阳弧换算"><Tiles label="太阳弧换算" value={s.lifeRate} options={SA_KEY_OPTIONS} onChange={(v) => this.saveDisp({ lifeRate: v })} /></Field>
						</>
					) : (
						<>
							<Field label="从哪天">
								<XQDatePicker size="small" style={{ width: '100%' }} allowClear={false} aria-label="从哪天" value={s.start} onChange={(v) => { if (v) this.setRange(v, s.end, 'start'); }} />
							</Field>
							<Field label="到哪天（最多一年）">
								<XQDatePicker size="small" style={{ width: '100%' }} allowClear={false} aria-label="到哪天" value={s.end} onChange={(v) => { if (v) this.setRange(s.start, v, 'end'); }} />
							</Field>
							<div className="xq-ger-pair xq-ger-after"><XQButton size="small" onClick={() => shift(-1)}>前一年</XQButton><XQButton size="small" onClick={() => shift(1)}>后一年</XQButton></div>
							<SwitchRow label="把月亮也画上" checked={s.includeMoon} onChange={(v) => this.saveDisp({ includeMoon: v }, this.requestData)} />
						</>
					)}
				</XQSideSection>
			</>
		);
	}

	// ── 右栏:应期逐条列出,点一条图上就标出来 ──
	renderRight(){
		const s = this.state;
		const life = s.mode === 'life';
		if (life){
			const birth = this.birthJd();
			const dateOf = (age) => (birth === null ? '' : moment((birth - 2440587.5) * 86400000 + age * YEAR_MS).format('YYYY-MM'));
			const hits = this.lifeHits();
			const natal = this.natal();
			return (
				<Pane>
					<Card title="哪一岁碰上" extra={hits.length || null} hint="推进的那颗星与本命各点成硬相位的岁数。">
						{hits.length === 0 ? <Empty>还没有本命盘</Empty> : hits.map((h) => (
							<HitRow key={lifeKey(h)} id={lifeKey(h)} active={s.active} meaning={composeShort(h.from, h.to)} side={<>{dateOf(h.age)}<b className="xq-ger-age">{h.age.toFixed(1)} 岁</b></>}
								onClick={() => this.pick(lifeKey(h), { t: h.age / MAX_AGE, f: fold(natal.find((p) => p.id === h.to).lon, s.base) })}>
								{glyphOf(h.from)}<Op>{tickText(h.aspect)}°</Op>{glyphOf(h.to)}
							</HitRow>
						))}
					</Card>
				</Pane>
			);
		}
		const all = this.crossings();
		const list = s.onlyPlanet ? all.filter((c) => c.planet === s.onlyPlanet) : all;
		const natal = this.natal();
		const count = (s.rows || []).length;
		const months = [];
		list.forEach((c) => {
			const ym = yearMonthKey(c.fromDate) || '';
			const cur = months[months.length - 1];
			if (cur && cur.ym === ym) cur.list.push(c); else months.push({ ym, list: [c] });
		});
		return (
			<Pane>
				<div className="xq-ger-inline">
					<span>只看</span>
					<XQSelect size="small" aria-label="只看哪颗行运星" style={{ minWidth: 130 }} value={s.onlyPlanet} onChange={(v) => this.setState({ onlyPlanet: v || '', active: null, mark: null })}
						options={[{ value: '', label: '全部' }].concat(this.planetSet().map((id) => ({ value: id, label: factorName(id) })))} />
				</div>
				<Card title="应期" extra={list.length || null} hint="行运星与本命各点成硬相位的日子，即图上两线相交处。">
					{list.length === 0 ? <Empty>{s.loading ? '正在取星历' : '这一段里没有'}</Empty> : months.map((m) => (
						<div key={m.ym}>
							<GroupHead count={m.list.length}>{m.ym.replace('-', '/')}</GroupHead>
							{m.list.map((c) => {
								const key = `${c.planet}>${c.natal}:${c.dayIndex.toFixed(3)}`;
								let aspect = c.aspect; if (aspect > 180) aspect = 360 - aspect;
								return (
									<HitRow key={key} id={key} active={s.active} meaning={composeShort(c.planet, c.natal)} side={dayText(c)}
										onClick={() => this.pick(key, { t: count > 1 ? c.dayIndex / (count - 1) : 0, f: fold(natal.find((p) => p.id === c.natal).lon, s.base) })}>
										{glyphOf(c.planet)}{c.retro ? <Op>℞</Op> : null}<Op>{tickText(aspect)}°</Op>{glyphOf(c.natal)}
									</HitRow>
								);
							})}
						</div>
					))}
				</Card>
			</Pane>
		);
	}

	renderFoot(){
		return (
			<div className="xq-ger-legend">
				<span><i className="xq-ger-line" />{this.state.mode === 'life' ? '太阳弧推进' : '行运'}</span>
				<span><i className="xq-ger-line is-dash" />本命</span>
				{this.state.mode === 'life' ? <span>横轴：岁数</span> : null}
			</div>
		);
	}

	render(){
		return (
			<GermanyShell {...this.props.nav} left={this.renderLeft()} right={this.renderRight()} foot={this.renderFoot()} boardRef={this.setHost} className="is-plot">
				{this.state.mode === 'life' ? this.renderLife() : this.renderTransit()}
			</GermanyShell>
		);
	}
}
