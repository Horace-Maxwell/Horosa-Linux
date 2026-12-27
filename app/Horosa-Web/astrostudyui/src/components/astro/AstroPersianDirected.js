import React, { Component } from 'react';
import moment from 'moment';
import { momentOfCivilDateTimeStr, civilDateAfterDays } from '../../utils/civilMoment';
import AstroDoubleChart from './AstroDoubleChart';
import * as AstroConst from '../../constants/AstroConst';
import * as AstroText from '../../constants/AstroText';
import request from '../../utils/request';
import * as Constants from '../../utils/constants';
import { ZODIAC_ASPECT_LABELS, pointName } from '../../utils/directedFigures';
import styles from '../../css/styles.less';
import { saveModuleAISnapshot, } from '../../utils/moduleAiSnapshot';
// [YB] 三段补厚共享 helper(起盘信息/当前时点/方法说明)。namespace import + typeof 守卫:
// 测试环境可能部分 mock astroAiSnapshot(只留 buildAstroSnapshotContent 等),缺函数时回 [] 保底。
import * as astroAiSnapshot from '../../utils/astroAiSnapshot';
import { SmallTable, fmtNum, natalClassicalParams, transitOrbDefault, followTransitOrb } from './AstroExtraCommon';
import { natalSourceKey, pickKeyedDerived } from '../../utils/derivedChartSource';
import { pruneStaleClassicalParams } from '../../utils/classicalChartGlobals';
import DateTime from '../comp/DateTime';
import CompactTimeField from '../comp/CompactTimeField';
import { SideColumn, SidePanelHead, SideSection, ControlGrid, ControlCol, WheelSplit, FillCard, pointGlyphName, scrollRowIntoBoxOnce, MUTED } from './progPageLayout';
import { XQSelect as Select } from '../xq-ui';
import { DIRECTION_PAGE_SETTINGS } from '../../utils/directionPageSettings';
import { createOwnAxisPrefetch } from '../../utils/ownAxisStepPrefetch';
import { TIME_LORD_YEAR_TYPES } from '../../utils/timeLordYears';

const birthHeaderLines = (c) => (typeof astroAiSnapshot.buildPredictiveBirthHeaderLines === 'function' ? astroAiSnapshot.buildPredictiveBirthHeaderLines(c) : []);
const currentMomentLines = (c, x) => (typeof astroAiSnapshot.buildCurrentMomentLines === 'function' ? astroAiSnapshot.buildCurrentMomentLines(c, x) : []);
const methodNoteLines = (k) => (typeof astroAiSnapshot.buildMethodNoteLines === 'function' ? astroAiSnapshot.buildMethodNoteLines(k) : []);

const Option = Select.Option;
const RATE = { persian: 1.0, prophected: 30.0, naibod: 0.9856473, periodic: null };
export const RATE_LABEL = { persian: '波斯 1°/年', prophected: 'Profected 30°/年', naibod: 'Naibod 59′08″/年', periodic: '七龄周期律（每星按所配年数走一周）' };
// 周期律:每星走完一圈的年数。七曜取托勒密《四书》人生七龄的年数(土星段取 30 年),天海冥取恒星周期;与 symbolicdir.PERIODIC_YEARS 同表
export const PERIODIC_YEARS = {
	[AstroConst.MOON]: 4, [AstroConst.MERCURY]: 10, [AstroConst.VENUS]: 8, [AstroConst.SUN]: 19, [AstroConst.MARS]: 15,
	[AstroConst.JUPITER]: 12, [AstroConst.SATURN]: 30, [AstroConst.URANUS]: 84, [AstroConst.NEPTUNE]: 165, [AstroConst.PLUTO]: 248,
};
// 年长(日):solar 沿用本技法一直用的回归年常数,缺省路径逐位不变;其余三档与时主类共用一张表。与 symbolicdir.YEAR_DAYS 同值
const SOLAR_YEAR_DAYS = 365.2421904;
export const PERSIAN_YEAR_LABEL = { solar: TIME_LORD_YEAR_TYPES.solar.label, sidereal: TIME_LORD_YEAR_TYPES.sidereal.label, hellenistic: TIME_LORD_YEAR_TYPES.hellenistic.label, bija: TIME_LORD_YEAR_TYPES.bija.label, bijaClassic: TIME_LORD_YEAR_TYPES.bijaClassic.label };
function persianYearDays(key){
	return (key === 'solar' || !PERSIAN_YEAR_LABEL[key]) ? SOLAR_YEAR_DAYS : TIME_LORD_YEAR_TYPES[key].days;
}
// AI 挂载「波斯向运」可调项默认（=组件初始 state / 无头默认：波斯速率 + 顺向）。不调任何项 → 输出逐字不变。
const PERSIAN_DEFAULT_OPTS = { rateKey: 'persian', direction: 'direct', persianYear: 'solar' };
const MOVERS = [AstroConst.SUN, AstroConst.MOON, AstroConst.MERCURY, AstroConst.VENUS, AstroConst.MARS, AstroConst.JUPITER, AstroConst.SATURN];
const PERIODIC_MOVERS = [...MOVERS, AstroConst.URANUS, AstroConst.NEPTUNE, AstroConst.PLUTO];
const ASPECTS = [0, 60, 90, 120, 180];

function norm360(v){ let n = Number(v) % 360; if(n < 0){ n += 360; } return n; }

function lonOf(obj){
	if(!obj){ return null; }
	if(obj.lon !== undefined && obj.lon !== null){ return Number(obj.lon); }
	const i = AstroConst.LIST_SIGNS.indexOf(obj.sign);
	if(i >= 0 && obj.signlon !== undefined && obj.signlon !== null){ return i * 30 + Number(obj.signlon); }
	return null;
}

function natalParams(chartObj){
	const q = chartObj ? (chartObj.params || {}) : {};
	const params = { ...q };
	if(q.birth){ const parts = q.birth.split(' '); params.date = parts[0]; params.time = parts[1]; }
	return {
		date: params.date, time: params.time, ad: params.ad ? params.ad : 1,
		zone: params.zone, dirZone: params.zone, lon: params.lon, lat: params.lat,
		gpsLat: params.gpsLat, gpsLon: params.gpsLon, hsys: params.hsys,
		zodiacal: params.zodiacal, siderealAyanamsa: params.siderealAyanamsa, tradition: params.tradition,
		// 古典口径段(单源):此前只带基础键,推运链丢古典口径。
		...natalClassicalParams(params),
	};
}

// 应期 hit-list（纯前端算术）：direct: directed_lon=natalLon+age*rate；converse: -age*rate（反向）。
export function buildPersianHits(chartObj, rateKey, maxAge, direction, persianYear){
	const chart = (chartObj && chartObj.chart) ? chartObj.chart : {};
	const objects = Array.isArray(chart.objects) ? chart.objects : [];
	const periodic = rateKey === 'periodic';
	const baseRate = RATE[rateKey] || 1.0;
	const yearDays = persianYearDays(persianYear);
	const cap = maxAge || 90;
	const converse = direction === 'converse';
	const byId = {};
	objects.forEach((o) => { const l = lonOf(o); if(l !== null){ byId[o.id] = l; } });
	const targets = [];
	// 七政命度点与上升同度、是七政盘用的点:不列,免得每条上升应期都重复一行
	Object.keys(byId).filter((id) => id !== AstroConst.LIFEMASTERDEG74).forEach((id) => targets.push({ id, lon: byId[id] }));
	// 🔴 houses 按黄经升序排,不是按宫数:宫数从 id(House1 … House12)里取
	(Array.isArray(chart.houses) ? chart.houses : []).forEach((h) => {
		const l = lonOf(h); const n = Number((/(\d+)$/.exec(`${(h && h.id) || ''}`) || [])[1]);
		if(l !== null && n >= 1 && n <= 12){ targets.push({ id: `${n}宫头`, lon: l }); }
	});
	const birth = (chartObj && chartObj.params && chartObj.params.birth)
		? momentOfCivilDateTimeStr(`${chartObj.params.birth}`)   // 民用历单源(公元前 / 公元 1–99 年 / 五位年不误读)
		: null;
	const hits = [];
	(periodic ? PERIODIC_MOVERS : MOVERS).forEach((p) => {
		const pl = byId[p];
		if(pl === undefined){ return; }
		const rate = periodic ? 360 / PERIODIC_YEARS[p] : baseRate;
		targets.forEach((t) => {
			if(t.id === p){ return; }
			ASPECTS.forEach((a) => {
				[1, -1].forEach((s) => {
					if((a === 0 || a === 180) && s === -1){ return; }
					const target = norm360(t.lon + s * a);
					const arc = converse ? norm360(pl - target) : norm360(target - pl);
					// 速率 >1°/年(Profected 30°/年)时一生可绕黄道多周:按 arc+360k 逐周取应期至 cap(此前 norm360 恒 <360° → 只列 0–12 岁)
					for(let k = 0; k < 400; k++){
						const age = (arc + 360 * k) / rate;
						if(age > cap){ break; }
						if(age > 0){
							const date = (birth && birth.isValid()) ? civilDateAfterDays(birth, age * yearDays) : '';   // 民用历日期标签
							hits.push({ age: Math.round(age * 100) / 100, promittor: p, aspect: a, significator: t.id, date });
						}
						if(rate <= 1.0){ break; }
					}
				});
			});
		});
	});
	hits.sort((x, y) => x.age - y.age);
	return hits;
}

// opts（AI 挂载「每技法设置」）：rateKey(波斯/Profected/Naibod) + direction(direct/converse)。
// 缺省/坏值经 PERSIAN_DEFAULT_OPTS 回退 → 与现状逐字一致(守「默认即现状」)。
export function buildPersianDirectedSnapshotText(chartObj, opts){
	if(!chartObj){ return ''; }
	const o = { ...PERSIAN_DEFAULT_OPTS, ...(opts && typeof opts === 'object' ? opts : {}) };
	const rateKey = RATE[o.rateKey] !== undefined ? o.rateKey : 'persian';
	const direction = o.direction === 'converse' ? 'converse' : 'direct';
	const maxYears = (Number(o.maxYears) > 0 ? Number(o.maxYears) : 90);
	const persianYear = PERSIAN_YEAR_LABEL[o.persianYear] ? o.persianYear : 'solar';
	const hits = buildPersianHits(chartObj, rateKey, maxYears, direction, persianYear);
	if(!hits.length){ return ''; }
	const sym = (id) => (AstroText.AstroTxtMsg[id] || `${id}`);
	const asp = (deg) => (AstroText.AstroTxtMsg['Asp' + deg] || `${deg}°`);
	const lines = [];
	// [YB] 头部盘主生辰([起盘信息];无数据 helper 自返 [],不产空段头)。
	lines.push(...birthHeaderLines(chartObj));
	lines.push('[波斯向运（Persian Directed）]');
	// 速率/方向按所选写(此前写死 1°/年、每年 +1°)
	if(rateKey === 'periodic'){
		lines.push(`七龄周期律：十星各按所配年数走一周${direction === 'converse' ? '逆向(Converse)' : '顺向'}推进(月 4、金 8、水 10、木 12、火 15、日 19、土 30、天 84、海 165、冥 248 年一周；七曜取托勒密人生七龄的年数、土星取小年、三王星取恒星周期)，交点与阿拉伯点不向运，本命宫头不动；下表为向运星触及本命的应期。`);
	}else{
		lines.push(`黄经象征向运(${RATE_LABEL[rateKey] || rateKey})：所有行星/点按此速率${direction === 'converse' ? '逆向(Converse)' : '顺向'}推进，本命宫头不动；下表为向运星触及本命的应期。`);
	}
	if(persianYear !== 'solar'){ lines.push(`年长：${PERSIAN_YEAR_LABEL[persianYear]}`); }
	lines.push('');
	lines.push('| 年龄 | 日期 | 向运星 | 相位 | 本命对象 |');
	lines.push('| --- | --- | --- | --- | --- |');
	hits.slice(0, Math.max(200, maxYears * 4)).forEach((h) => {
		lines.push(`| ${h.age} | ${h.date || '-'} | ${sym(h.promittor)} | ${asp(h.aspect)} | ${sym(h.significator)} |`);
	});
	// 当前向运年龄:组件传入的推运时间优先(与页面「当前推运 X 岁」同口径 directedAgeYears);
	// 无头挂载(opts 无 datetime)按导出时刻距出生推算。无生时 → null,不聚焦(同 UI)。
	const birthStr = (chartObj && chartObj.params) ? chartObj.params.birth : '';
	const dtRaw = o.datetime;
	const dtStr = (dtRaw && dtRaw.format) ? dtRaw.format('YYYY-MM-DD HH:mm:ss') : (dtRaw ? `${dtRaw}` : '');
	const yearDays = persianYearDays(persianYear);
	let currentAge = dtStr ? directedAgeYears(birthStr, dtStr, yearDays) : null;
	let ageBasis = `按推运时间 ${dtStr}`;
	if(currentAge === null){
		currentAge = directedAgeYears(birthStr, moment().format('YYYY-MM-DD HH:mm:ss'), yearDays);
		ageBasis = '按导出时刻';
	}
	// bug 修:UI「邻近应期（距今最近）」表此前未导出 → 复用 selectNearbyPersianHits(同 UI limit 12),
	// 行格式同主表,并入本段尾 ◆ 子块。
	const nearHits = selectNearbyPersianHits(hits, currentAge, 12);
	if(nearHits.length){
		lines.push('');
		lines.push('◆ 近期命中（距今最近）');
		lines.push('| 年龄 | 日期 | 向运星 | 相位 | 本命对象 |');
		lines.push('| --- | --- | --- | --- | --- |');
		nearHits.forEach((h) => {
			lines.push(`| ${h.age} | ${h.date || '-'} | ${sym(h.promittor)} | ${asp(h.aspect)} | ${sym(h.significator)} |`);
		});
	}
	// [YB] 尾部 [当前时点]+[方法说明];定位行=当前向运年龄(directedAgeYears 推出)。
	const extraLines = [];
	if(currentAge !== null && Number.isFinite(currentAge)){
		extraLines.push(`当前向运年龄：${Math.round(currentAge * 100) / 100} 岁（${ageBasis}）`);
	}
	const tail = [...currentMomentLines(chartObj, extraLines), ...methodNoteLines('persiandirected')];
	if(tail.length){
		lines.push('');
		lines.push(...tail);
	}
	return lines.join('\n');
}

// 当前推运年龄（向运盘时刻相对出生的年数）。与 buildPersianHits 的 hit.age 同单位(年)，
// 黄经象征向运下「推运时间」对应的弹性年龄即 (datetime − birth)，对所有速率/顺逆都成立。
// birthStr/datetimeStr 任一无效返回 null（守「无生时不强标年龄」）。
export function directedAgeYears(birthStr, datetimeStr, yearDays = SOLAR_YEAR_DAYS){
	if(!birthStr || !datetimeStr){ return null; }
	// 两个时刻都经民用历单源(1582 以前儒略历、公元前历史纪年;现代与 moment(串, 格式) 逐值相同)
	const b = momentOfCivilDateTimeStr(`${birthStr}`);
	const d = momentOfCivilDateTimeStr(`${datetimeStr}`);
	if(!b.isValid() || !d.isValid()){ return null; }
	return d.diff(b, 'days', true) / yearDays;
}

// 距当前推运时刻最近的应期：先按 |age−currentAge| 取最近 limit 条，再按 age 重排为时间线，
// 每条加 fromNow=age−currentAge（负=已过、正=将来）。currentAge 非有限数 → []（无生时即不聚焦）。
export function selectNearbyPersianHits(hits, currentAge, limit = 12){
	// 显式挡 null/undefined/''：Number(null)===0 会被误当「年龄 0」→ 无生时仍聚焦(错)。
	if(currentAge === null || currentAge === undefined || currentAge === '' || !Array.isArray(hits) || !hits.length){ return []; }
	const ca = Number(currentAge);
	if(!Number.isFinite(ca)){ return []; }
	const withNow = hits.map((h) => ({ ...h, fromNow: Math.round((h.age - ca) * 100) / 100 }));
	withNow.sort((a, b) => Math.abs(a.age - ca) - Math.abs(b.age - ca));
	const near = withNow.slice(0, limit);
	near.sort((a, b) => a.age - b.age);
	return near;
}

// 十颗行星的名字短,字形与名字不拆成两行;中点、宫头这些长名照旧折行
const PLANETS_10 = new Set(['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto']);
class AstroPersianDirected extends Component{
	constructor(props){
		super(props);
		const np = natalParams(props.value);
		const dt = DateTime.nowForChart(np.zone);   // 「此刻」按本盘时区
		dt.addDate(1);
		this.state = { params: { ...np, datetime: dt, asporb: transitOrbDefault(), nodeRetrograde: false, rateKey: DIRECTION_PAGE_SETTINGS.load().persianRateKey, persianYear: DIRECTION_PAGE_SETTINGS.load().persianYear, direction: DIRECTION_PAGE_SETTINGS.load().persianDirection, maxYears: DIRECTION_PAGE_SETTINGS.load().persianMaxYears }, dirChart: null };
		this.requestDirection = this.requestDirection.bind(this);
		this.changeMaxYears = this.changeMaxYears.bind(this);
		this.requestData = this.requestData.bind(this);
		this.changeRate = this.changeRate.bind(this);
		this.changeDirection = this.changeDirection.bind(this);
		this.changeYear = this.changeYear.bind(this);
		this.handleTimeChanged = this.handleTimeChanged.bind(this);
		// 本页自己的时间轴:步进后先备好前后几步(请求体与真点同一个函数出)
		this.stepAhead = createOwnAxisPrefetch(()=>({
			datetime: this.state.params.datetime,
			path: '/predict/persianchart',
			taskAt: (dt)=>(this.props.value ? this.timedParams({ ...this.state.params, datetime: dt }) : null),
		}));
		this.handleSnapshotRefreshRequest = this.handleSnapshotRefreshRequest.bind(this);
		this.getCurrentAge = this.getCurrentAge.bind(this);
		this.captureAnchorRow = this.captureAnchorRow.bind(this);
	}

	componentDidMount(){
		this._mounted = true;
		this._detachTransitOrb = followTransitOrb(this);
		this.requestData();
		this.saveSnapshot();
		if(typeof window !== 'undefined'){
			window.addEventListener('horosa:refresh-module-snapshot', this.handleSnapshotRefreshRequest);
		}
	}

	componentDidUpdate(prevProps){
		if(prevProps.value !== this.props.value){
			this.requestData();
			this.saveSnapshot();
		}
	}

	componentWillUnmount(){
		this._mounted = false;
		if(this._detachTransitOrb){ this._detachTransitOrb(); }
		if(typeof window !== 'undefined'){
			window.removeEventListener('horosa:refresh-module-snapshot', this.handleSnapshotRefreshRequest);
		}
	}

	// 当前向运年龄 = (推运时间 − 出生)。供「邻近应期」聚焦与长表定位，二者同口径。
	getCurrentAge(){
		const birthStr = this.props.value && this.props.value.params ? this.props.value.params.birth : '';
		const curDt = this.state.params.datetime;
		const curStr = (curDt && curDt.format) ? curDt.format('YYYY-MM-DD HH:mm:ss') : `${curDt || ''}`;
		return directedAgeYears(birthStr, curStr, persianYearDays(this.state.params.persianYear));
	}

	// 长表里当前推运年龄那一行:只在它换了的那一次滚到可见处,之后不跟用户的手动滚动打架
	captureAnchorRow(node, row, idx){
		if(node && idx === this.anchorIdx){ scrollRowIntoBoxOnce(this, 'hits', `${idx}|${row.age}`, node); }
	}

	saveSnapshot(){
		const txt = buildPersianDirectedSnapshotText(this.props.value, this.state.params);
		saveModuleAISnapshot('persiandirected', txt, { tab: 'persiandirected' });
		return txt;
	}

	handleSnapshotRefreshRequest(evt){
		if(!evt || !evt.detail || evt.detail.module !== 'persiandirected'){ return; }
		const txt = this.saveSnapshot();
		if(txt){ evt.detail.snapshotText = txt; }
	}

	requestData(){
		// 每次请求都从当前 props.value 重算本命参数(date/time/lat/lon/zone…)。
		// 否则组件构造时绑定的旧盘会把内圈本命冻结成错误日期：换盘后 componentDidUpdate
		// 只重新请求、不重算 natalParams，内圈本命会被后端按旧 date 起盘(实测对不上选择的盘)。
		const np = natalParams(this.props.value);
		// 增量 merge 粘滞剔除:非默认改回默认后 np 不带古典键,旧值不得残留。
		const params = pruneStaleClassicalParams({ ...this.state.params, ...np }, np);
		params.datetime = params.datetime.format ? params.datetime.format('YYYY-MM-DD HH:mm') : params.datetime;
		if(this.props.value){ this.requestDirection(params); }
	}

	async requestDirection(params){
		// 只认最后一次:换速率 / 改时刻 / 换盘连发时,先发的晚回不许盖掉后发的
		const seq = ++this._reqSeq || (this._reqSeq = 1);
		const dirChartSig = natalSourceKey(params);   // 本次结果出自哪位命主(读时与当前盘比,见 shownDirChart)
		try{
			const data = await request(`${Constants.ServerRoot}/predict/persianchart`, { body: JSON.stringify(params) });
			if(!this._mounted || seq !== this._reqSeq){ return; }
			if(!data){ return; }   // 空载荷守卫:request() 吞错 resolve undefined(网络层失败),此次不更新、重试即恢复
			const result = data[Constants.ResultKey];
			const tm = new DateTime();
			const dt = tm.parse(params.datetime, 'YYYY-MM-DD HH:mm:ss');
			if(params.dirZone){ dt.setZone(params.dirZone); }
			if(!this._mounted) return;
			this.setState({ dirChart: result, dirChartSig, params: { ...params, datetime: dt } }, ()=>this.stepAhead.settled());
		}catch(e){ /* ignore */ }
	}

	changeRate(v){
		DIRECTION_PAGE_SETTINGS.save({ persianRateKey: v });
		const params = { ...this.state.params, rateKey: v };
		this.setState({ params }, () => {
			const p = { ...params, datetime: params.datetime.format ? params.datetime.format('YYYY-MM-DD HH:mm') : params.datetime };
			if(this.props.value){ this.requestDirection(p); }
			// persiandirected 是「简单模块」，AI 导出读已存模块快照 → 改速率须重存，否则导出取旧快照。
			this.saveSnapshot();
		});
	}

	changeDirection(v){
		DIRECTION_PAGE_SETTINGS.save({ persianDirection: v });
		const params = { ...this.state.params, direction: v };
		this.setState({ params }, () => {
			const p = { ...params, datetime: params.datetime.format ? params.datetime.format('YYYY-MM-DD HH:mm') : params.datetime };
			if(this.props.value){ this.requestDirection(p); }
			this.saveSnapshot();
		});
	}

	changeYear(v){
		DIRECTION_PAGE_SETTINGS.save({ persianYear: v });
		const params = { ...this.state.params, persianYear: v };
		this.setState({ params }, () => {
			const p = { ...params, datetime: params.datetime.format ? params.datetime.format('YYYY-MM-DD HH:mm') : params.datetime };
			if(this.props.value){ this.requestDirection(p); }
			this.saveSnapshot();
		});
	}

	// 应期表计算年数(右侧长表不再固定 90 年):仅影响 hits 计算与快照,无需重算左盘。
	// 同步重存模块快照 → AI 导出按所选年数输出（挂载另由 record.maxYears 经 aiAnalysisContext 透传）。
	changeMaxYears(v){
		DIRECTION_PAGE_SETTINGS.save({ persianMaxYears: v });
		this.setState({ params: { ...this.state.params, maxYears: v } }, () => { this.saveSnapshot(); });
	}

	handleTimeChanged(val){
		if(!val || !val.time){ return; }
		const next = val.time instanceof DateTime ? val.time : val.time.time;
		if(!next){ return; }
		const params = { ...this.state.params, datetime: next.clone ? next.clone() : next };
		this.stepAhead.note(val.step);
		this.setState({ params }, () => {
			if(this.props.value){ this.requestDirection(this.timedParams(params)); }
		});
	}

	// 页面参数 → 请求体(时刻只到分)
	timedParams(params){
		return { ...params, datetime: params.datetime.format ? params.datetime.format('YYYY-MM-DD HH:mm') : params.datetime };
	}

	// 派生盘只与它出自的那张命盘配对:换盘后新盘在途、或新盘取盘失败时,state 里仍是上一位命主的结果 → 当没有
	shownDirChart(){
		return pickKeyedDerived(this.state.dirChart, this.state.dirChartSig, natalSourceKey(this.props.value));
	}

	render(){
		const chartObj = { natualChart: this.props.value, dirChart: this.shownDirChart() };
		const rateKey = this.state.params.rateKey;
		const direction = this.state.params.direction || 'direct';
		const maxYears = (Number(this.state.params.maxYears) > 0 ? Number(this.state.params.maxYears) : 90);
		const persianYear = this.state.params.persianYear || 'solar';
		const hits = buildPersianHits(this.props.value, rateKey, maxYears, direction, persianYear);
		let birthDt = null;
		try{
			const b = this.props.value && this.props.value.params ? this.props.value.params.birth : '';
			if(b){ const d = new DateTime(); d.parse(`${b}`, 'YYYY-MM-DD HH:mm:ss'); birthDt = d; }
		}catch(e){ birthDt = null; }
		const curDt = this.state.params.datetime;
		// 当前向运年龄 → 「邻近应期」聚焦 + 长表锚点定位（随推运时间重算）。
		const currentAge = this.getCurrentAge();
		const nearbyHits = selectNearbyPersianHits(hits, currentAge, 12);
		// 长表上限 800：应期已被「应期年数」maxYears 约束；persian 速率即便 200 年也不到 800，
		// 故年数对长表「真生效」；仅退化速率(prophected 全挤 12 年内)才触发上限并提示。
		const fullHits = hits.length > 800 ? hits.slice(0, 800) : hits;
		let anchorIdx = -1;
		if(currentAge != null && fullHits.length){
			anchorIdx = fullHits.findIndex((h) => h.age >= currentAge);
			if(anchorIdx < 0){ anchorIdx = fullHits.length - 1; }
		}
		this.anchorIdx = anchorIdx;
		// 星名 / 相位与星运其它带盘页同一种写法:字形 + 名字、相位写名;宫头没有字形,只写名字
		const point = (id) => (/宫头$/.test(`${id}`) ? <span>{pointName(id)}</span>
			: <span data-horosa-i18n='astropt' style={PLANETS_10.has(id) ? { whiteSpace: 'nowrap' } : undefined}>{pointGlyphName(id, this.props.showAstroMeaning)}</span>);
		const asp = (deg) => <span data-horosa-i18n='astropt' style={{ whiteSpace: 'nowrap' }}>{ZODIAC_ASPECT_LABELS[Math.round(Number(deg))] || `${deg}°`}</span>;
		const pair = [
			{ key: 'promittor', title: '向运', render: point },
			{ key: 'aspect', title: '相位', render: asp },
			{ key: 'significator', title: '本命', render: point },
		];
		const fullColumns = [
			{ key: 'age', title: '年龄', align: 'right' },
			{ key: 'date', title: '日期', render: (v) => <span style={{ whiteSpace: 'nowrap' }}>{v || '-'}</span> },
			...pair,
		];
		const nearbyColumns = [
			{ key: 'age', title: '年龄', align: 'right' },
			{ key: 'fromNow', title: '距今', align: 'right', render: (v) => (v > 0 ? `+${v}` : `${v}`) },
			...pair,
		];
		// 当前向运年龄 ±1 年内的应期行加中性高亮（非术数语义色，明暗双主题安全）。
		const fullRowStyle = (row) => ((currentAge != null && Math.abs(row.age - currentAge) <= 1) ? { background: 'var(--horosa-direction-node-highlight, rgba(154,106,37,0.14))' } : undefined);
		const height = this.props.height ? this.props.height : 760;
		// 右栏改 flex 列:终生应期表吃余高(不再写死 maxHeight 320)→ 放得下时只有表自己一条滚动条;放不下(小窗/放大档)才由列滚动。
		return (
			<div>
				{/* 盘大小与右栏宽度与星运其它带盘页同一套算法(progPageLayout.WheelSplit) */}
				<WheelSplit style={{ height: height - 10 }} renderWheel={(wheelSize, wheelH)=>(
					<div style={{ width: wheelSize, height: wheelH }}>
							<AstroDoubleChart value={chartObj} height={wheelH}
								planetDisplay={this.props.planetDisplay} lotsDisplay={this.props.lotsDisplay}
								chartDisplay={this.props.chartDisplay} showAstroMeaning={this.props.showAstroMeaning} />
					</div>
				)} side={(
					<React.Fragment>
							{/* 右栏与星运其它带盘页同一个件:固定头(时间选择 + 设置,不随滚动)+ 下半两张应期表按右栏统一的高度分配、卡内滚动;顶部留安全距离 */}
							<SideColumn style={{ height: '100%' }} head={(
								<div>
								<SidePanelHead title={rateKey === 'periodic' ? '周期向运' : '波斯向运'} sub={currentAge != null ? `当前推运 ${fmtNum(currentAge, 2)} 岁` : ''} desc={rateKey === 'periodic' ? '左侧双盘：内圈本命、外圈向运(宫头固定本命)。十星各按所配年数走完一圈：月 4 年、金 8、水 10、木 12、火 15、日 19、土 30、天 84、海 165、冥 248(七曜取托勒密人生七龄的年数，土星取小年 30，三王星取恒星周期)。与本命点成相位即为应期。' : '左侧双盘：内圈本命、外圈向运(宫头固定本命)。向运星按所选速率在黄道上均匀推进，与本命点成相位即为应期；调时间即推运左盘。'} />
								<SideSection title="时间选择" extra="驱动左盘 · 时区随本命" />
								<CompactTimeField
									inline
									label={null}
									value={curDt}
									startTime={birthDt || undefined}
									needZone={false}
									showZone={false}      /* 请求只到分、时区随本命:时区/秒两列此前是死下拉(拨了零后果且回弹),不再渲染 */
									showSeconds={false}
									onChange={this.handleTimeChanged}
									onStepSelect={this.stepAhead.select}   /* 本页时间轴 = 向运时刻:备本页自己的结果,不走全局那套本命盘预取 */
								/>
								<SideSection title={rateKey === 'periodic' ? '周期向运设置' : '波斯向运设置'}>
									<ControlGrid>
										<ControlCol label="向运速率">
											<Select value={rateKey} onChange={this.changeRate} style={{ width: '100%' }}>
												{Object.keys(RATE).map((k) => <Option value={k} key={k}>{RATE_LABEL[k]}</Option>)}
											</Select>
										</ControlCol>
										<ControlCol label="向运方向">
											<Select value={direction} onChange={this.changeDirection} style={{ width: '100%' }} optionLabelProp="label">
												<Option value="direct" label="顺向 Direct">Direct（逆时针，黄经 +°/年）</Option>
												<Option value="converse" label="逆向 Converse">Converse（顺时针，黄经 −°/年）</Option>
											</Select>
										</ControlCol>
										<ControlCol label="应期年数">
											<Select value={maxYears} onChange={this.changeMaxYears} style={{ width: '100%' }}>
												{[50, 90, 120, 150, 200].map((y) => <Option value={y} key={y}>{y} 年</Option>)}
											</Select>
										</ControlCol>
										<ControlCol label="年长">
											<Select value={persianYear} onChange={this.changeYear} style={{ width: '100%' }}>
												{Object.keys(PERSIAN_YEAR_LABEL).map((k) => <Option value={k} key={k}>{PERSIAN_YEAR_LABEL[k]}</Option>)}
											</Select>
										</ControlCol>
									</ControlGrid>
								</SideSection>
								</div>
							)}>
								<FillCard title="邻近应期" extra="离当前推运年龄最近">
									{nearbyHits.length
										? <SmallTable fill scrollClassName={styles.scrollbar} rowKey={(r, i) => `n${i}`} i18nScope='dirhead direction' rows={nearbyHits} columns={nearbyColumns} />
										: <div style={{ ...MUTED, fontSize: 12, padding: '6px 4px' }}>没有出生时间，或所选年数里没有应期。</div>}
								</FillCard>
								<FillCard grow title="终生应期" extra="向运 → 本命"
									hint="底色行 = 当前推运年龄前后一年。"
									note={hits.length > fullHits.length ? `应期过多，已显示前 ${fullHits.length} 条（调小「应期年数」以聚焦）。` : null}>
									<SmallTable fill scrollClassName={styles.scrollbar} rowKey={(r, i) => i} rows={fullHits}
										rowStyle={fullRowStyle} rowRef={this.captureAnchorRow} i18nScope='dirhead direction' columns={fullColumns} />
								</FillCard>
							</SideColumn>
					</React.Fragment>
				)} />
			</div>
		);
	}
}

export default AstroPersianDirected;
