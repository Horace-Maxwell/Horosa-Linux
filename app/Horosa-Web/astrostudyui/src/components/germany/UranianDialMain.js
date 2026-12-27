// 量化盘 · 90° 盘:左栏管流派 / 盘面 / 叠盘 / 读数,中间一张盘,右栏逐页列出盘上的结构;点一条盘上就亮。
import { Component } from 'react';
import moment from 'moment';
import { claimTrigger, settleTrigger } from '../../utils/singleTrigger';   // 双触发收敛
import { wrapperPropsEqual } from '../../utils/chartUpdateGuard';
import request from '../../utils/request';
import * as Constants from '../../utils/constants';
import * as AstroConst from '../../constants/AstroConst';
import * as AstroText from '../../constants/AstroText';
import { sideSectionIcon } from '../../constants/sideSectionIcons';
import { compositeChart } from '../../utils/uranianDial';
import { SA_KEY_OPTIONS, SA_MULTIPLES, SA_MULTIPLE_OPTIONS, solarArcOf, solarArcYears } from '../../utils/uranianSolarArc';
import { safeLocalStorageSet } from '../../utils/safeStorage';
import { listLocalCharts } from '../../utils/localcharts';
import { classicalBackendOverridesFromFields, classicalBackendOverridesFromPlain, chartOrbOverridesFromFields, chartOrbOverridesFromPlain } from '../../utils/classicalChartGlobals';
import { getPageLayoutHeight } from '../../utils/shellZoom';   // 页面排版视口(地板到工作区包络 960 × 560)
import { visualFloorPx } from '../../utils/zoomDomain';        // 最小尺寸是屏幕可读意图(物理 px),壳缩放 z 下按 1/z 折算;z=1 恒等
import { createDeferredResizeObserver } from '../../utils/deferredResizeObserver';
import { datePartOf, toSlashDate, formatSignedDate } from '../../utils/dateStrSafe';
import { parseDateTimeParts } from '../../utils/dateTimeParse';
import { userNameClass } from '../../utils/uiEnglish';
import DateTime from '../comp/DateTime';
import XQIcon from '../xq-icons';
import { XQButton, XQSelect, XQSideSection, XQSegmented, XQDatePicker, XQInputNumber, XQSlider, XQModal, XQTable, XQState } from '../xq-ui';
import UranianDial from './UranianDial';
import UranianModulusDial from './UranianModulusDial';
import UranianCosmogram from './UranianCosmogram';
import UranianDialPanels from './UranianDialPanels';
import { getStoredUranianDisplay, saveUranianDisplay, URANIAN_DIAL_BASES, dialBaseLabel, FRAME_OPTIONS } from './UranianDialStyle';
import { SCHOOL_OPTIONS, presetForSchool, personalSetForSchool, schoolComparisonRows, germanyMidpointRequestParams } from './UranianSchools';
import { createReadout, Readout } from './dialReadout';
import { dialReadoutStoreEnabled } from '../../utils/perfFlags';
import { GermanyShell, TimePlaceSection, SystemSection, Field, Tiles, SwitchRow, Dot } from './GermanyKit';
import { SYN_KEYS } from './uranianDialShared';
import { prefetchPost } from '../../utils/ownAxisStepPrefetch';

const DIAL_BODY_IDS = new Set([
	AstroConst.SUN, AstroConst.MOON, AstroConst.MERCURY, AstroConst.VENUS, AstroConst.MARS,
	AstroConst.JUPITER, AstroConst.SATURN, AstroConst.URANUS, AstroConst.NEPTUNE, AstroConst.PLUTO,
	AstroConst.NORTH_NODE, AstroConst.SOUTH_NODE, AstroConst.ASC, AstroConst.MC,
]);

const pad = (n) => (n < 10 ? '0' + n : '' + n);

// DateTime 无 valueOf()（之前导致太阳弧/年龄算成 NaN）；从 jdn(儒略日，JD2440587.5=Unix纪元) 取毫秒时间戳。
function birthEpochMs(birth){
	const jdn = birth ? Number(birth.jdn) : NaN;
	if (!Number.isFinite(jdn) || jdn === 0) return NaN;
	return (jdn - 2440587.5) * 86400000;
}

// 安全取 field 值（field 缺失/未填时返回 undefined，绝不抛错）。
function fv(fields, key){
	const f = fields && fields[key];
	return f ? f.value : undefined;
}
function fmt(val, pattern){
	return (val && typeof val.format === 'function') ? val.format(pattern) : undefined;
}

// 一律先校验再发请求：缺/空的 date/time/zone/lat/lon 会让后端 PerChart→GeoPos/Datetime 抛错、
// 回 {err:'param error'}，而 request() 即便 silent 仍会对抛错弹 message.error 提示——故宁可前端拦下不发。
function dialParamsError(p){
	if (!p) return '请先完善出生信息';
	const need = ['date', 'time', 'zone', 'lat', 'lon'];
	for (const k of need){
		const v = p[k];
		if (v === undefined || v === null || `${v}`.trim() === '') return '请先设置出生日期/时间与经纬度';
	}
	return null;
}

function fieldsToParams(fields){
	if (!fields) return null;
	return {
		date: fmt(fv(fields, 'date'), 'YYYY/MM/DD'), time: fmt(fv(fields, 'time'), 'HH:mm:ss'),
		zone: fv(fields, 'zone') || '+08:00', lat: fv(fields, 'lat'), lon: fv(fields, 'lon'),
		gpsLat: fv(fields, 'gpsLat'), gpsLon: fv(fields, 'gpsLon'),
		hsys: fv(fields, 'hsys'), zodiacal: fv(fields, 'zodiacal'), siderealAyanamsa: fv(fields, 'siderealAyanamsa') || '', tradition: false, predictive: 0,
		name: fv(fields, 'name') || '', pos: fv(fields, 'pos') || '',
		// 古典设置单源接入;条件发送=默认态字节不变。
		...classicalBackendOverridesFromFields(fields),
		...chartOrbOverridesFromFields(fields),
	};
}

// 合盘叠盘最多 4 人。
const SYN_MAX = 4;

// fieldsAry(antd Form 字段数组,convertToArray(fields) 的产物)→ 可选「叠盘人」清单。
// 每条目形如 {name:'date', value:DateTime} 等;只有携带出生信息的【整盘】才有意义——这里把【整个 fieldsAry】
// 视作「当前盘」一个人(其 name 字段值=人名)。
// 返回 [{id, label, source:'current', fields}] —— id=固定 'cur'(区别于库盘 'lib:<cid>'),fields=可喂 fieldsToParams。
function fieldsAryToObject(fieldsAry){
	if (!Array.isArray(fieldsAry)) return null;
	const obj = {};
	fieldsAry.forEach((f) => {
		if (!f) return;
		// convertToArray 把对象键塞进 f.name(字符串)或保留原 name 数组;两种都兼容取键名。
		let key = null;
		if (typeof f.name === 'string') key = f.name;
		else if (Array.isArray(f.name) && f.name.length) key = f.name[f.name.length - 1];
		if (key) obj[key] = f;
	});
	return Object.keys(obj).length ? obj : null;
}
// 命盘库 id 前缀:库内每条以 'lib:<cid>' 唯一标识(避免与当前盘 'cur' 及库内同名盘相撞)。
export const LIB_PREFIX = 'lib:';
// 库记录(localcharts:{name,birth:'YYYY-MM-DD HH:mm:ss',zone,lat,lon,gpsLat,gpsLon,pos,hsys,zodiacal,siderealAyanamsa})
//   → /chart + /germany/midpoint 出参(与 fieldsToParams 同形;复用既有拉盘逻辑,不新建算法)。
//   出生信息缺失(无 birth/lat/lon)的记录返回 null,由调用方过滤。
function libraryChartParams(rec){
	if (!rec) return null;
	const birth = rec.birth ? `${rec.birth}` : '';
	// 库记录的出生串经日期串单源拆(公元前 / 公元 1–99 年 / 五位年不误读;不用 moment(串, 格式))
	const bp = birth ? parseDateTimeParts(birth.trim()) : null;
	if (!bp || bp.year === 0) return null;
	const pad2 = (n) => String(n).padStart(2, '0');
	return {
		date: toSlashDate(formatSignedDate(bp.year, bp.month, bp.day)), time: `${pad2(bp.hour)}:${pad2(bp.minute)}:${pad2(bp.second)}`,
		zone: rec.zone, lat: rec.lat, lon: rec.lon,
		gpsLat: rec.gpsLat, gpsLon: rec.gpsLon,
		hsys: rec.hsys, zodiacal: rec.zodiacal, siderealAyanamsa: rec.siderealAyanamsa || '', tradition: false, predictive: 0,
		name: rec.name || '', pos: rec.pos || '',
		// 库盘人随盘古典键保真(record 非默认捕获键平面存):FromPlain 条件发送。
		...classicalBackendOverridesFromPlain(rec),
		...chartOrbOverridesFromPlain(rec),
	};
}
// 快照/挂载链共用:从持久化 synastryPeople 解析第一位叠盘人的起盘参数。
// 仅命盘库来源('lib:<cid>')可离线解析;'cur' 当前页盘在无 fieldsAry 的快照语境不可得 → null,
// 调用方据此跳过 [组合盘]/[戴维森盘] 段(仅开启且数据可得时附)。
export function firstSynastryPartnerParams(disp){
	const firstId = disp && Array.isArray(disp.synastryPeople) ? disp.synastryPeople[0] : null;
	if (!firstId || `${firstId}`.indexOf(LIB_PREFIX) !== 0) return null;
	let lib = [];
	try { lib = listLocalCharts() || []; } catch (e) { lib = []; }
	const cid = `${firstId}`.slice(LIB_PREFIX.length);
	const rec = lib.find((r) => r && `${r.cid}` === cid);
	return rec ? libraryChartParams(rec) : null;
}

// 叠盘人候选 = 当前页盘(source:'current')∪ 命盘库(source:'library')。
//   当前盘 fields=fieldsAry 对象映射(走 fieldsToParams);库盘 record=原始记录(走 libraryChartParams)。
//   库内有出生信息的盘才入列;label 用人名,库盘缺名以出生日兜底,UI 另以 source 标注区分。
function buildPersonList(fieldsAry){
	const out = [];
	const obj = fieldsAryToObject(fieldsAry);
	if (obj){
		const nm = obj.name && obj.name.value ? `${obj.name.value}` : NO_NAME;
		out.push({ id: 'cur', label: nm, source: 'current', fields: obj });
	}
	let lib = [];
	try { lib = listLocalCharts() || []; } catch (e) { lib = []; }
	lib.forEach((rec) => {
		if (!rec || !rec.cid) return;
		if (!libraryChartParams(rec)) return; // 缺出生信息 → 不可叠盘
		const nm = rec.name ? `${rec.name}` : (rec.birth ? datePartOf(`${rec.birth}`) : '未命名');
		out.push({ id: `${LIB_PREFIX}${rec.cid}`, label: nm, source: 'library', record: rec });
	});
	return out;
}

// 流派 + 容许度 → /germany/midpoint 出参增量:与中点页、AI 无头重算同一函数(germanyMidpointRequestParams;
// 盘上 state 与显示偏好同键:school / orb / orbPersonal / showHouseFrames / showEastPoint / showDeclination / strictFactors)。
// 戴维森合盘人由调用方按开关附加。
function schoolRequestParams(state){
	return germanyMidpointRequestParams(state, null);
}

// 从盘对象（本命/行运同形）取参与点：行星+三王+北交南交+Asc/MC。(导出:AI 快照链组装伙伴盘点复用)
export function chartToPoints(chartRoot){
	const inner = (chartRoot && chartRoot.chart) ? chartRoot.chart : (chartRoot || {});
	const out = []; const seen = new Set();
	const sp = (v) => (Number.isFinite(Number(v)) ? Number(v) : null); // lonspeed:逆行标记用,缺失=null
	const push = (id, lon, speed) => { if (id && Number.isFinite(Number(lon)) && !seen.has(id)) { out.push({ id, lon: Number(lon), speed: sp(speed) }); seen.add(id); } };
	(inner.objects || []).forEach((o) => { if (DIAL_BODY_IDS.has(o.id)) push(o.id, o.lon, o.lonspeed); });
	(inner.angles || []).forEach((o) => { if (DIAL_BODY_IDS.has(o.id)) push(o.id, o.lon, o.lonspeed); });
	return out;
}

// 可选点(缺省关):东点 = 赤道上升、宿命点 = Vertex,黄经随 /germany/midpoint 的六宫框回包(houseFrames.eastPoint / vertex)带回。
// 开关开着且回包真有该黄经才入点集 —— 90° 盘与 AI 快照同一规则(空值不当 0°:Number(null) 是 0)。
const finiteLon = (v) => (v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null);
// 六宫框回包 → 页面存的东点 / 宿命点黄经(没给 / 空值 = null,不当 0°;与 uranianOptionalPoints 同一判据)
export function uranianFramesLons(frames){
	const hf = frames || {};
	return { natalEastPoint: finiteLon(hf.eastPoint), natalVertex: finiteLon(hf.vertex) };
}
export function uranianOptionalPoints(disp, frames){
	const d = disp || {}; const hf = frames || {};
	const out = [];
	const east = finiteLon(hf.eastPoint); const vertex = finiteLon(hf.vertex);
	if (d.showEastPoint && east !== null) out.push({ id: AstroConst.EAST_POINT, lon: east });
	if (d.showVertex && vertex !== null) out.push({ id: AstroConst.VERTEX, lon: vertex });
	return out;
}

// 全链路 TNP 过滤：showTnp=false 时一并从盘绘制+指针读数+中点树剔除（用户验收口径,2026-06-02）。
function filterByTnp(points, showTnp){
	if (showTnp) return points;
	return (points || []).filter((p) => !AstroText.isUranian(p.id) || p.id === AstroConst.ARIES_POINT);
}

// 数字解析：空串/非数→null（视为「跟本命同地点」）。
function parseNum(v){
	if (v === undefined || v === null || v === '') return null;
	const n = Number(v);
	return Number.isFinite(n) ? n : null;
}

const DIALS = { folded: UranianDial, modulus: UranianModulusDial, cosmogram: UranianCosmogram };
const QUICK_BASES = [360, 90, 45, 22.5];
const NO_NAME = '当前盘';   // 没起名字的那张盘:这是软件的叫法,照常翻译;起了名字的按人名原样显示
const STEP_OPTIONS = [{ value: 'day', label: '一天' }, { value: 'month', label: '一个月' }, { value: 'year', label: '一年' }];
const STEP_NOTE = { day: '一步一天', month: '一步一月', year: '一步一年' };
const YEAR_MS = 86400000 * 365.2422;
const FULL_LIFE = 110;      // 当前年龄超过它(历史人物)就不拿「现在」当太阳弧的默认岁数
const RESULT_OF = (data) => (data && data[Constants.ResultKey] ? data[Constants.ResultKey] : null);
const speedOf = (v) => (v !== null && v !== undefined && Number.isFinite(Number(v)) ? Number(v) : null);
const tnpPoints = (list) => (Array.isArray(list) ? list : []).map((t) => ({ id: t.id, lon: t.lon, speed: speedOf(t.lonspeed) }));

export default class UranianDialMain extends Component {
	// 渲染守卫:宿主无关 dispatch 不再全树重渲(nextState 引用变照常放行;
	// 开关 horosa.perf.chartSCU,语义详 chartUpdateGuard.wrapperPropsEqual)。
	shouldComponentUpdate(nextProps, nextState){
		if (nextState !== this.state) return true;
		return !wrapperPropsEqual(this.props, nextProps);
	}

	constructor(props){
		super(props);
		const disp = getStoredUranianDisplay();
		this.state = {
			...disp,
			natalTnp: [], natalDecl: null, natalFrames: null, davisonData: null,
			transitPoints: null, transitTime: null, transitStep: 'day',
			transitLat: null, transitLon: null,   // 行运地点(null = 同本命);太阳弧是地心黄经,不需要地点
			progressedPoints: null, progressedDate: null, progTime: null,
			synastryPeople: disp.synastryPeople.slice(0, SYN_MAX), synastryPersonPoints: {},
			// 校时事件:存的是日期串,页面里用 moment
			rectifyEvents: disp.rectifyEvents.map((e) => ({ label: e && e.label ? `${e.label}` : '', type: e && e.type ? `${e.type}` : 'other', date: e && e.date ? moment(e.date) : null })),
			saAge: null,           // 太阳弧推到哪一岁(null = 现在的岁数)
			turns: null,
			active: null, highlight: null,
			dataNote: null, schoolTableOpen: false,
			boardW: 0, boardH: 0,
		};
		this._memo = {};
		this.unmounted = false;
		this._measure = this._measure.bind(this);
		this.saveDisp = this.saveDisp.bind(this);
		this.requestNatalTnp = this.requestNatalTnp.bind(this);
		this.changeSynastryPeople = this.changeSynastryPeople.bind(this);
		this.onRectifyEventsChange = this.onRectifyEventsChange.bind(this);
		// 指针读数不放页面状态里:拖指针每帧都变,只让写着读数的那几处(<Readout>)重画
		this.readout = createReadout();
		this.onReadout = (hits, cursorLon) => {
			if (this.unmounted) return;
			const alone = dialReadoutStoreEnabled();
			this.readout.set(hits, cursorLon, !alone);
			if (!alone) this.setState({});
		};
		this.onSaArc = this.onSaArc.bind(this);
		this.onTurned = (turns) => this.setState({ turns });
		this.onGrab = () => { if (this.state.active) this.setState({ active: null, highlight: null }); };
		this.pick = this.pick.bind(this);
		this.setSolarAge = (age) => this.setState({ saAge: age });
		this.showSolarAge = (age) => { this.setState({ saAge: age }); if (!this.state.showSolarArc) this.saveDisp({ showSolarArc: true }); };
		this.setHost = (el) => { this._host = el; };
		this.setDial = (el) => { this._dial = el; };
		if (this.props.hook) this.props.hook.fun = () => { if (!this.unmounted) { this.requestAll(); this._measure(); } };
	}

	componentDidMount(){
		this.unmounted = false;
		this.requestAll();
		this.loadSynastryCharts(false);
		// 盘跟着中栏的实际大小走(页签由隐藏变显示时从 0 变成真实尺寸)
		if (this._host){
			this._ro = createDeferredResizeObserver(this._measure);
			if (this._ro) this._ro.observe(this._host);
		}
		this._measure();
	}
	componentWillUnmount(){
		this.unmounted = true;
		if (this._ro){ this._ro.disconnect(); this._ro = null; }
	}
	componentDidUpdate(prev, prevState){
		if (prev.fields !== this.props.fields){
			// 换了本命:行运地点回到「同本命」、太阳弧回到现在的岁数,点亮的那条也清掉
			this.setState({ saAge: null, transitLat: null, transitLon: null, active: null, highlight: null });
			this.requestAll();
		}
		if (prev.fields !== this.props.fields || prev.fieldsAry !== this.props.fieldsAry){
			this.setState({ synastryPersonPoints: {} }, () => this.loadSynastryCharts(true));
		} else if (prevState && prevState.school !== this.state.school) this.loadSynastryCharts(true);
	}
	_measure(){
		if (this.unmounted || !this._host) return;
		const w = this._host.clientWidth, h = this._host.clientHeight;
		if (w > 0 && h > 0 && (Math.abs(w - this.state.boardW) > 2 || Math.abs(h - this.state.boardH) > 2)) this.setState({ boardW: w, boardH: h });
	}

	// 依赖逐项全等就用上次的结果(拖指针每帧都会重画,盘的点集不能跟着换引用)
	memo(name, deps, make){
		const last = this._memo[name];
		if (last && last.deps.length === deps.length && last.deps.every((d, i) => d === deps[i])) return last.value;
		const value = make();
		this._memo[name] = { deps, value };
		return value;
	}

	saveDisp(patch, cb){ this.setState(patch, cb); saveUranianDisplay(patch); }

	// ── 取数 ──
	requestAll(){
		this.requestNatalTnp();
		if (this.state.showTransit) this.requestTransit();
		if (this.state.showProgressed) this.requestProgressed();
	}

	// 戴维森盘:开着且选了叠盘人才附第二人的出生参数
	natalRequest(params){
		const dav = this.state.showDavison ? this.davisonPartnerParams() : null;
		return { ...params, ...schoolRequestParams(this.state), ...(dav ? { davison: dav } : {}) };
	}

	// 停在黄道 / 宫制上:本命那份虚星与宫框先取好
	warmNatal(fields){
		const params = fieldsToParams(fields);
		return dialParamsError(params) ? null : prefetchPost('/germany/midpoint', this.natalRequest(params));
	}

	async requestNatalTnp(){
		const params = fieldsToParams(this.props.fields);
		const perr = dialParamsError(params);
		if (perr){ if (!this.unmounted) this.setState({ dataNote: perr }); return; }
		if (!this.unmounted && this.state.dataNote) this.setState({ dataNote: null });
		// 双触发收敛:挂钩与 componentDidUpdate 同一次改动各进一次 → 请求体全同的第二路跳过
		let natalBody = null;
		try {
			natalBody = JSON.stringify(this.natalRequest(params));
		} catch (e) { return; }
		const natalTrig = claimTrigger(this, 'requestNatalTnp', natalBody);
		if (!natalTrig) return;
		const seq = this._natalSeq = (this._natalSeq || 0) + 1;
		const stale = () => this.unmounted || seq !== this._natalSeq;
		try {
			const result = RESULT_OF(await request(`${Constants.ServerRoot}/germany/midpoint`, { body: natalBody, silent: true }));
			if (!result){ settleTrigger(this, 'requestNatalTnp', natalTrig, false); return; }
			if (stale()) return;
			const frames = result.houseFrames && typeof result.houseFrames === 'object' ? result.houseFrames : null;
			this.setState({
				...(Array.isArray(result.tnp) ? { natalTnp: result.tnp } : {}),
				natalDecl: result.declination && typeof result.declination === 'object' ? result.declination : null,
				davisonData: result.davison && typeof result.davison === 'object' ? result.davison : null,
				natalFrames: frames && frames.frames ? frames.frames : null,
				...uranianFramesLons(result.houseFrames),
			});
		} catch (e){ settleTrigger(this, 'requestNatalTnp', natalTrig, false); }
	}

	// 一张盘的点集:行星 / 三王 / 交点 / 四轴 + 虚星(行运与叠盘人共用)
	async fetchPoints(params){
		const [chartData, mpData] = await Promise.all([
			request(`${Constants.ServerRoot}/chart`, { body: JSON.stringify({ ...params, cid: null }), silent: true }),
			request(`${Constants.ServerRoot}/germany/midpoint`, { body: JSON.stringify({ ...params, ...schoolRequestParams(this.state) }), silent: true }),
		]);
		const mp = RESULT_OF(mpData);
		return chartToPoints(RESULT_OF(chartData)).concat(tnpPoints(mp && mp.tnp));
	}

	// 「此刻」按本盘时区的钟面(与随请求下发的本盘时区配套);选了时刻就用选的
	momentParts(picked, base){
		if (picked) return { date: picked.format('YYYY/MM/DD'), time: picked.format('HH:mm:ss') };
		const n0 = DateTime.wallClockForChart(base.zone);
		return { date: `${n0.getFullYear()}/${pad(n0.getMonth() + 1)}/${pad(n0.getDate())}`, time: `${pad(n0.getHours())}:${pad(n0.getMinutes())}:00` };
	}

	async requestTransit(){
		const base = fieldsToParams(this.props.fields);
		if (dialParamsError(base)) return;   // 缺出生地经纬度等 → 不发
		const { transitLat: lat, transitLon: lon } = this.state;
		const loc = lat !== null && lon !== null ? { lat, lon, gpsLat: lat, gpsLon: lon } : {};
		const seq = this._transitSeq = (this._transitSeq || 0) + 1;
		const stale = () => this.unmounted || seq !== this._transitSeq;
		try {
			const points = await this.fetchPoints({ ...base, ...loc, ...this.momentParts(this.state.transitTime, base) });
			if (!stale() && points.length) this.setState({ transitPoints: points });
		} catch (e){ /* 取不到就保持上一次的行运环 */ }
	}

	// 次限推运:与星运「推运」页同一出口(一天当一年),取推运后的行星与四轴
	async requestProgressed(){
		const base = fieldsToParams(this.props.fields);
		if (dialParamsError(base)) return;
		const at = this.momentParts(this.state.progTime, base);
		const seq = this._progSeq = (this._progSeq || 0) + 1;
		const stale = () => this.unmounted || seq !== this._progSeq;
		try {
			const res = RESULT_OF(await request(`${Constants.ServerRoot}/astroextra/progressions`, {
				body: JSON.stringify({ ...base, targetDate: at.date.replace(/\//g, '-'), targetTime: at.time, orb: 1.5 }), silent: true, timeoutMs: 45000,
			}));
			if (stale()) return;
			const sec = res && Array.isArray(res.methods) ? res.methods.find((m) => m.method === 'secondary') : null;
			// 只取盘上用的那组点:推运出口另带小行星、福点、下降 / 天底等,别的几层都没有
			const pts = sec && Array.isArray(sec.positions) ? tnpPoints(sec.positions.filter((p) => p && DIAL_BODY_IDS.has(p.id) && Number.isFinite(Number(p.lon)))).map((p) => ({ ...p, lon: Number(p.lon) })) : [];
			this.setState({ progressedPoints: pts.length ? pts : null, progressedDate: sec && sec.progressedDate ? sec.progressedDate.date || null : null });
		} catch (e){ /* 取不到就保持上一次的推运环 */ }
	}

	personParams(id){
		const p = buildPersonList(this.props.fieldsAry).find((x) => x.id === id);
		if (!p) return null;
		const params = p.source === 'library' ? libraryChartParams(p.record) : fieldsToParams(p.fields);
		return params && !dialParamsError(params) ? params : null;
	}
	// 戴维森盘第二人 = 第一位叠盘人
	davisonPartnerParams(){ return this.personParams((this.state.synastryPeople || [])[0]); }

	async requestPersonChart(id, params){
		if (!this._personSeq) this._personSeq = {};
		const seq = this._personSeq[id] = (this._personSeq[id] || 0) + 1;
		const stale = () => this.unmounted || seq !== this._personSeq[id];
		try {
			const points = await this.fetchPoints(params);
			if (!stale() && points.length) this.setState((s) => ({ synastryPersonPoints: { ...s.synastryPersonPoints, [id]: points } }));
		} catch (e){ /* 取不到就不画这位的环 */ }
	}
	// 拉已选、还没取到点的叠盘人(换人 / 换流派 / 换本命后调)
	loadSynastryCharts(force){
		(this.state.synastryPeople || []).forEach((id) => {
			if (!force && this.state.synastryPersonPoints[id]) return;
			const params = this.personParams(id);
			if (params) this.requestPersonChart(id, params);
		});
	}
	changeSynastryPeople(vals){
		const next = (Array.isArray(vals) ? vals : []).slice(0, SYN_MAX);
		const refetch = this.state.showDavison && next[0] !== this.state.synastryPeople[0];
		this.saveDisp({ synastryPeople: next }, () => { this.loadSynastryCharts(false); if (refetch) this.requestNatalTnp(); });
	}

	onRectifyEventsChange(events){
		const evs = Array.isArray(events) ? events : [];
		this.setState({ rectifyEvents: evs });
		saveUranianDisplay({ rectifyEvents: evs.map((e) => ({
			label: e && e.label ? `${e.label}` : '', type: e && e.type ? `${e.type}` : 'other',
			date: e && e.date && typeof e.date.format === 'function' ? e.date.format('YYYY-MM-DD') : null,
		})) });
	}

	// ── 太阳弧 ──
	birthJd(){
		const d = this.props.fields && this.props.fields.date ? this.props.fields.date.value : null;
		const jdn = d ? Number(d.jdn) : NaN;
		return Number.isFinite(jdn) && jdn !== 0 ? jdn : null;
	}
	currentAgeYears(){
		const ms = birthEpochMs(this.props.fields && this.props.fields.date ? this.props.fields.date.value : null);
		if (!Number.isFinite(ms)) return null;
		return Math.max(0, Math.round((Date.now() - ms) / YEAR_MS * 10) / 10);
	}
	solarAge(){
		if (this.state.saAge !== null) return this.state.saAge;
		const now = this.currentAgeYears();
		return now !== null && now <= FULL_LIFE ? now : this.state.diffTargetAge;
	}
	solarArc(){ return solarArcOf(this.state.saKey, this.solarAge(), this.birthJd()) * SA_MULTIPLES[this.state.saMul]; }
	// 太阳弧环被拖动 → 反推岁数
	onSaArc(arc){
		const age = solarArcYears(this.state.saKey, arc / SA_MULTIPLES[this.state.saMul], this.birthJd());
		if (Number.isFinite(age)) this.setState({ saAge: Math.min(150, Math.round(age * 100) / 100) });
	}
	ageDate(age){
		const jd = this.birthJd();
		if (jd === null || !Number.isFinite(age)) return '';
		const ms = birthEpochMs(this.props.fields.date.value) + age * YEAR_MS;
		const m = moment(ms);
		return m.isValid() ? m.format('YYYY-MM-DD') : '';
	}

	// ── 点集与各层 ──
	natalPoints(){
		const s = this.state;
		return this.memo('natal', [this.props.chart, s.natalTnp, s.natalEastPoint, s.natalVertex, s.showEastPoint, s.showVertex, s.showTnp], () => {
			const pts = chartToPoints(this.props.chart).concat(tnpPoints(s.natalTnp));
			if (!pts.length) return pts;
			pts.push({ id: AstroConst.ARIES_POINT, lon: 0 });   // 白羊点 = 世界轴
			return filterByTnp(pts.concat(uranianOptionalPoints(s, { eastPoint: s.natalEastPoint, vertex: s.natalVertex })), s.showTnp);
		});
	}
	compositePoints(natal){
		const pts = this.state.synastryPersonPoints[(this.state.synastryPeople || [])[0]];
		return Array.isArray(pts) && pts.length ? compositeChart(natal, filterByTnp(pts, this.state.showTnp)) : [];
	}
	davisonPoints(){
		const d = this.state.davisonData;
		if (!d || !Array.isArray(d.points) || !d.points.length) return [];
		const pts = tnpPoints(d.points);
		Object.keys(d.angles || {}).forEach((id) => { if (Number.isFinite(Number(d.angles[id]))) pts.push({ id, lon: Number(d.angles[id]) }); });
		return filterByTnp(pts.concat([{ id: AstroConst.ARIES_POINT, lon: 0 }]), this.state.showTnp);
	}
	// 叠盘人 id → 唯一显示名(盘上 / 图例 / 右栏同一份);同名的加序号
	personLabelMap(list){
		const byId = {}, used = {};
		list.forEach((p) => {
			const base = p.source === 'current' && p.label !== NO_NAME ? `${p.label}（当前）` : `${p.label}`;
			let label = base, n = 2;
			while (used[label]){ label = `${base} ·${n}`; n += 1; }
			used[label] = true;
			byId[p.id] = label;
		});
		return byId;
	}
	buildRings(){
		const s = this.state;
		const natal = this.natalPoints();
		return this.memo('rings', [natal, s.showTnp, s.showTransit, s.transitPoints, s.showProgressed, s.progressedPoints, s.showSolarArc, s.synastryPeople, s.synastryPersonPoints, s.showComposite, s.showDavison, s.davisonData], () => {
			const rings = [{ key: 'natal', label: '本命', points: natal }];
			const add = (key, label, points, person) => { if (points && points.length) rings.push({ key, label, points, person }); };
			if (s.showTransit) add('transit', '行运', filterByTnp(s.transitPoints, s.showTnp));
			if (s.showProgressed) add('progressed', '次限推运', s.progressedPoints);
			if (s.showSolarArc) add('solararc', '太阳弧', natal);
			if ((s.synastryPeople || []).length){
				const names = this.personLabelMap(buildPersonList(this.props.fieldsAry));
				s.synastryPeople.forEach((id, i) => add(SYN_KEYS[i], names[id] || id, filterByTnp(s.synastryPersonPoints[id], s.showTnp), names[id] !== NO_NAME));
				if (s.showComposite) add('composite', '组合盘', this.compositePoints(natal));
				if (s.showDavison) add('davison', '戴维森盘', this.davisonPoints());
			}
			return rings;
		});
	}

	// ── 右栏点一条:指针转过去、盘上亮;再点一次熄 ──
	pick(id, at){
		if (this.state.active === id){ this.setState({ active: null, highlight: null }); return; }
		this.setState({ active: id, highlight: { stars: at.stars || [], pairs: at.pairs || [] } });
		if (this._dial && Number.isFinite(at.lon)) this._dial.pointTo(at.lon);
	}

	// ── 流派:一次套上该派的默认,之后可逐项改 ──
	changeSchool(school){
		const p = presetForSchool(school);
		const patch = {
			school, dialBase: p.dialBase, showTnp: p.includeTnp, orb: p.orbMidpoint, orbPersonal: p.orbPersonal,
			crossPointer: p.crossPointer, showHouseFrames: p.showHouseFrames, cosmogram: !!p.cosmogramDefault,
			extendedAxes: !!p.extendedAxes, strictFactors: !!p.strictFactors,
			// 宇宙生物学默认宇宙图;其余流派若正停在宇宙图就回到折叠盘
			dialStyle: p.cosmogramDefault ? 'cosmogram' : (this.state.dialStyle === 'cosmogram' ? 'folded' : this.state.dialStyle),
		};
		if (this._dial) { this._dial.unturn(); }   // 盘没换样式就还是原来那张:手转过的环一起回原位
		this.setState({ turns: null });
		this.saveDisp(patch, () => this.requestAll());
		// 该派的图形星历盘基一并写过去;图形星历开着就当场换
		try {
			const cur = JSON.parse(localStorage.getItem('horosa.uranian.gephem.v1') || '{}') || {};
			safeLocalStorageSet('horosa.uranian.gephem.v1', JSON.stringify({ ...cur, base: p.ephemBase }));
			window.dispatchEvent(new CustomEvent('horosa-uranian-ephembase', { detail: { base: p.ephemBase } }));
		} catch (e){ /* 写不进去只是图形星历不跟着换 */ }
	}

	changeDialStyle(dialStyle){
		this.setState({ turns: null });   // 换一种盘 = 重新画一张,手转过的环也回原位
		this.saveDisp({ dialStyle, cosmogram: dialStyle === 'cosmogram' });
	}

	// ── 左栏 ──
	layer(key, label, info, on, toggle, body, disabled){
		return (
			<div className="xq-ger-layer" key={key}>
				<SwitchRow dot={key} label={label} hint={info} checked={on} disabled={disabled} onChange={toggle} />
				{on && body ? <div className="xq-ger-layer-body">{body}</div> : null}
			</div>
		);
	}
	// 一个时刻:选时刻(清空 = 此刻)+ 往前 / 往后一步;middle = 两个箭头中间写明一步多大;above = 可选的步长,另起一行
	stepper(stateKey, unit, label, middle, onCommit, above){
		const value = this.state[stateKey];
		const set = (v) => this.setState({ [stateKey]: v }, onCommit);
		const shift = (n) => {
			const now = DateTime.wallClockForChart(fv(this.props.fields, 'zone') || '+08:00');
			set((value ? value.clone() : moment(now)).add(n, unit));
		};
		return (
			<>
				<XQDatePicker size="small" showTime format="YYYY-MM-DD HH:mm" style={{ width: '100%' }} value={value} placeholder="此刻" aria-label={label} onChange={set} />
				{above || null}
				<div className="xq-ger-stepper">
					<XQButton size="small" aria-label="往前一步" onClick={() => shift(-1)}><XQIcon name="prev" /></XQButton>
					{middle}
					<XQButton size="small" aria-label="往后一步" onClick={() => shift(1)}><XQIcon name="next" /></XQButton>
				</div>
			</>
		);
	}
	renderLocOverride(){
		const set = (key) => (v) => this.setState({ [key]: parseNum(v) }, () => {
			const { transitLat: a, transitLon: b } = this.state;
			if ((a === null) === (b === null)) this.requestTransit();   // 两格都填好(或都清空)才重算
		});
		const cell = (key, name) => (
			<XQInputNumber size="small" controls={false} step={0.001} style={{ width: '100%' }} aria-label={name} placeholder={name} value={this.state[key]} onChange={set(key)} />
		);
		return <Field label="行运地点（空着就用出生地）"><div className="xq-ger-pair">{cell('transitLat', '纬度')}{cell('transitLon', '经度')}</div></Field>;
	}
	renderLayers(){
		const s = this.state;
		const people = buildPersonList(this.props.fieldsAry);
		const names = this.personLabelMap(people);
		const full = s.synastryPeople.length >= SYN_MAX;
		const optionsOf = (source) => people.filter((p) => p.source === source).map((p) => ({ label: p.label, value: p.id, disabled: full && s.synastryPeople.indexOf(p.id) < 0 }));
		const groups = [{ label: NO_NAME, options: optionsOf('current') }, { label: '命盘库', options: optionsOf('library') }].filter((g) => g.options.length);
		const synReady = !!s.synastryPersonPoints[s.synastryPeople[0]];
		const age = this.solarAge();
		return (
			<XQSideSection iconName={sideSectionIcon('planets')} title="叠盘" storageKey="germany.layers" className="horosa-side-input-section">
				{this.layer('transit', '行运', null, s.showTransit, (v) => this.saveDisp({ showTransit: v }, v ? () => this.requestTransit() : undefined), (
					<>
						{this.stepper('transitTime', s.transitStep, '行运时刻', <span className="xq-ger-step">{STEP_NOTE[s.transitStep]}</span>, () => this.requestTransit(),
							<XQSegmented aria-label="每一步走多少" value={s.transitStep} options={STEP_OPTIONS} onChange={(e) => this.setState({ transitStep: e.target.value })} />)}
						{this.renderLocOverride()}
					</>
				))}
				{this.layer('solararc', '太阳弧', null, s.showSolarArc, (v) => this.saveDisp({ showSolarArc: v }), (
					<>
						<div className="xq-ger-inline">
							<span>岁数</span>
							<XQInputNumber size="small" min={0} max={150} step={1} style={{ width: 66 }} aria-label="太阳弧推到几岁" value={Number(age.toFixed(2))} onChange={(v) => { if (Number.isFinite(Number(v)) && v !== null) this.setSolarAge(Number(v)); }} />
							<XQButton size="small" disabled={s.saAge === null} onClick={() => this.setSolarAge(null)}>今年</XQButton>
						</div>
						<div className="xq-ger-inline"><span>弧 <b>{this.solarArc().toFixed(2)}°</b></span><span>{this.ageDate(age)}</span></div>
						<Tiles label="太阳弧换算" value={s.saKey} options={SA_KEY_OPTIONS} onChange={(v) => this.saveDisp({ saKey: v })} />
						<XQSegmented aria-label="弧的倍数" value={s.saMul} options={SA_MULTIPLE_OPTIONS} onChange={(e) => this.saveDisp({ saMul: e.target.value })} />
					</>
				))}
				{this.layer('progressed', '次限推运', null, s.showProgressed, (v) => this.saveDisp({ showProgressed: v }, v ? () => this.requestProgressed() : undefined), (
					<>
						{this.stepper('progTime', 'year', '推运到哪一刻', <span className="xq-ger-step">一步一年</span>, () => this.requestProgressed())}
						{s.progressedDate ? <div className="xq-ger-inline"><span>推运日</span><b>{s.progressedDate}</b></div> : null}
					</>
				))}
				<div className="xq-ger-layer">
					<Field label="合盘（最多四人）">
						<XQSelect mode="multiple" size="small" allowClear style={{ width: '100%' }} optionFilterProp="label" maxTagCount={2} aria-label="选要叠上来的人"
							placeholder={groups.length ? '选要叠上来的人' : '命盘库里还没有盘'} value={s.synastryPeople} onChange={this.changeSynastryPeople} options={groups} />
					</Field>
					{s.synastryPeople.length ? (
						<div className="xq-ger-legend">
							{s.synastryPeople.map((id, i) => <span key={id}><Dot ring={SYN_KEYS[i]} /><b className={names[id] === NO_NAME ? undefined : userNameClass(names[id] || id)}>{names[id] || id}</b></span>)}
						</div>
					) : null}
				</div>
				{this.layer('composite', '组合盘', synReady ? null : '先选一位合盘的人', s.showComposite, (v) => this.saveDisp({ showComposite: v }), null, !synReady)}
				{this.layer('davison', '戴维森盘', synReady ? null : '先选一位合盘的人', s.showDavison, (v) => this.saveDisp({ showDavison: v }, v ? () => this.requestNatalTnp() : undefined), null, !synReady)}
			</XQSideSection>
		);
	}
	renderSettings(){
		const s = this.state;
		const { chart, fields, onChange } = this.props;
		// refetch:'on' = 打开时要重取(关着时数据没带回来);'both' = 开关都要重取(后端点集不同)
		const sw = (key, label, hint, refetch) => (
			<SwitchRow key={key} label={label} hint={hint} checked={s[key]}
				onChange={(v) => this.saveDisp({ [key]: v }, refetch === 'both' || (refetch === 'on' && v) ? () => this.requestNatalTnp() : undefined)} />
		);
		// 右栏的三张表各有开关:关掉的那张不算也不列
		const off = s.offCards;
		const card = (key, label, hint) => (
			<SwitchRow key={key} label={label} hint={hint} checked={off.indexOf(key) < 0}
				onChange={(v) => this.saveDisp({ offCards: v ? off.filter((k) => k !== key) : off.concat(key) })} />
		);
		return (
			<>
				<TimePlaceSection chart={chart} fields={fields} onChange={onChange} />
				<SystemSection fields={fields} onChange={onChange} onWarm={(f) => this.warmNatal(f)} title="流派与盘制">
					<div className="horosa-field-block">
						<div className="horosa-field-label xq-ger-field-head"><span>流派</span><button type="button" className="xq-ger-link" onClick={() => this.setState({ schoolTableOpen: true })}>四派对照</button></div>
						<Tiles label="流派" value={s.school} options={SCHOOL_OPTIONS} onChange={(v) => this.changeSchool(v)} />
					</div>
				</SystemSection>
				<XQSideSection iconName={sideSectionIcon('chartStyle')} title="盘面" storageKey="germany.dial" className="horosa-side-input-section">
					<Field label="盘式">
						<XQSegmented aria-label="盘式" value={s.dialStyle} onChange={(e) => this.changeDialStyle(e.target.value)}
							options={[{ value: 'folded', label: '折叠盘' }, { value: 'modulus', label: '模数盘' }, { value: 'cosmogram', label: '宇宙图' }]} />
					</Field>
					<Field label="盘基">
						<Tiles label="盘基" columns={4} value={s.dialBase} options={QUICK_BASES.map((b) => ({ value: b, label: `${b}°` }))} onChange={(v) => this.saveDisp({ dialBase: v })} />
						<XQSelect size="small" className="xq-ger-after" style={{ width: '100%' }} aria-label="全部盘基" value={s.dialBase} onChange={(v) => this.saveDisp({ dialBase: Number(v) })}
							options={URANIAN_DIAL_BASES.map((b) => ({ value: b, label: dialBaseLabel(b) }))} />
					</Field>
				</XQSideSection>
				{this.renderLayers()}
				<XQSideSection iconName={sideSectionIcon('switches')} title="参与的点" storageKey="germany.points" className="horosa-side-input-section">
					<SwitchRow label="八颗虚星" hint={this.state.school === 'cosmo' ? '宇宙生物学不用虚星' : null} disabled={this.state.school === 'cosmo'} checked={s.school !== 'cosmo' && s.showTnp} onChange={(v) => this.saveDisp({ showTnp: v })} />
					{sw('showEastPoint', '东点', '赤道上升', 'on')}
					{sw('showVertex', '宿命点', null, 'on')}
					{sw('strictFactors', '严格因子集', '去掉黑月、紫气', 'both')}
					{sw('onlyPersonal', '只看含个人点的')}
				</XQSideSection>
				<XQSideSection iconName={sideSectionIcon('display')} title="画线与读数" storageKey="germany.display" className="horosa-side-input-section">
					{sw('crossPointer', '十字指针', '四分之一盘基')}
					{sw('showAntiscia', '映点')}
					{sw('extendedAxes', '扩展映点轴', '15° 固定星座')}
					{sw('showHouseFrames', '六宫框', null, 'on')}
					{s.showHouseFrames ? (
						<div className="xq-ger-layer-body" title={s.dialStyle === 'folded' ? '宫头线画在模数盘和宇宙图上；折叠盘上是六等分虚线' : undefined}>
							<Tiles label="盘上画哪一框" columns={3} value={s.houseFrame} options={FRAME_OPTIONS} onChange={(v) => this.saveDisp({ houseFrame: v })} />
						</div>
					) : null}
					{card('tree', '中点树扫描')}
					{card('list', '中点列表')}
					{card('pic', '行星图解算', 'A＋B−C＝D')}
					{sw('showDeclination', '赤纬', '平行、反平行', 'on')}
					{sw('showSumPoints', '和点读数', 'A＋B')}
					{sw('showArcOpenings', '差距读数', 'A∠B')}
				</XQSideSection>
				<XQSideSection iconName={sideSectionIcon('target')} title="容许度" storageKey="germany.orb" className="horosa-side-input-section">
					<Field label={<span className="xq-ger-field-head"><span>一般</span><b>{s.orb}°</b></span>}><XQSlider min={0.5} max={3} step={0.5} value={s.orb} onChange={(v) => this.saveDisp({ orb: v })} /></Field>
					<Field label={<span className="xq-ger-field-head"><span>含个人点</span><b>{s.orbPersonal}°</b></span>}><XQSlider min={0.5} max={6} step={0.5} value={s.orbPersonal} onChange={(v) => this.saveDisp({ orbPersonal: v })} /></Field>
				</XQSideSection>
			</>
		);
	}

	renderFoot(rings){
		const s = this.state;
		const info = {
			transit: s.transitTime ? s.transitTime.format('YYYY-MM-DD HH:mm') : '此刻',
			solararc: `${this.solarAge().toFixed(1)} 岁`,
			progressed: s.progTime ? s.progTime.format('YYYY-MM-DD') : '此刻',
		};
		return (
			<>
				<div className="xq-ger-legend" title={rings.length > 1 ? '外面几层可以拖着转' : undefined}>
					{rings.map((r) => <span key={r.key}><Dot ring={r.key} /><span className={r.person ? userNameClass(r.label) : undefined}>{r.label}</span>{info[r.key] ? <span>{info[r.key]}</span> : null}</span>)}
				</div>
				<div className="xq-ger-actions">
					<Readout from={this.readout} pick={(r) => Math.abs(r.cursorLon) < 1e-6}>
						{(home) => <button type="button" className="xq-ger-link" disabled={!s.turns && home && !(s.showSolarArc && s.saAge !== null)} onClick={() => { this.onGrab(); this.setSolarAge(null); if (this._dial) this._dial.reset(); }}>复位</button>}
					</Readout>
				</div>
			</>
		);
	}

	renderSchoolTable(){
		const cols = [{ title: '设置项', dataIndex: 'k', key: 'k', width: 150 }].concat(SCHOOL_OPTIONS.map((o) => ({ title: o.label, dataIndex: o.value, key: o.value })));
		return (
			<XQModal data-agent-ok="1" className="xq-ger-schools" open={this.state.schoolTableOpen} onCancel={() => this.setState({ schoolTableOpen: false })} footer={null} width={700} title="四派对照">
				<XQTable size="small" pagination={false} rowKey="k" columns={cols} dataSource={schoolComparisonRows()} />
			</XQModal>
		);
	}

	render(){
		const s = this.state;
		const rings = this.buildRings();
		const natal = rings[0].points;
		const saArc = this.solarArc();
		const room = Math.min(s.boardW || 0, s.boardH || 0) - 12;
		const size = Math.round(Math.max(visualFloorPx(300), room > 0 ? room : Math.min(720, getPageLayoutHeight() - 260)));
		const personal = this.memo('personal', [s.school], () => personalSetForSchool(s.school));
		const frame = s.showHouseFrames && s.natalFrames ? s.natalFrames[s.houseFrame] : null;
		const Dial = DIALS[s.dialStyle] || UranianDial;
		const birthMs = birthEpochMs(this.props.fields && this.props.fields.date ? this.props.fields.date.value : null);
		const right = (
			<UranianDialPanels
				tab={s.activeRightTab} onPatch={this.saveDisp} disp={s} trueDial={s.dialStyle !== 'folded'}
				rings={rings} readout={this.readout} saArc={saArc} turns={s.turns} personal={personal}
				active={s.active} onPick={this.pick} decl={s.natalDecl}
				birthMs={birthMs} birthJd={this.birthJd()} currentAge={this.currentAgeYears()} onSolarAge={this.showSolarAge}
				events={s.rectifyEvents} onEvents={this.onRectifyEventsChange}
			/>
		);
		return (
			<GermanyShell {...this.props.nav} left={this.renderSettings()} right={right} foot={natal.length ? this.renderFoot(rings) : null} boardRef={this.setHost}>
				{natal.length ? (
					<Dial ref={this.setDial} key={s.dialStyle} size={size} rings={rings} base={s.dialBase} orb={s.orb} orbPersonal={s.orbPersonal}
						personal={personal} onlyPersonal={s.onlyPersonal} showTnp={s.showTnp} showAntiscia={s.showAntiscia} crossPointer={s.crossPointer} showHouseFrames={s.showHouseFrames}
						cusps={frame ? frame.cusps : null} showSumPoints={s.showSumPoints} showArcOpenings={s.showArcOpenings}
						saArc={saArc} highlight={s.highlight} initialCursor={this.readout.value.cursorLon}
						onCursorChange={this.onReadout} onSaArc={this.onSaArc} onTurned={this.onTurned} onGrab={this.onGrab} />
				) : <XQState status="empty" title={s.dataNote || '还没有本命盘'} />}
				{this.renderSchoolTable()}
			</GermanyShell>
		);
	}
}
