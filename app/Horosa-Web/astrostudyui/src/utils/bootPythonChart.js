// 开机首张盘的先行取盘:Java 后端还在起、排盘引擎(Python)已经在听的那一两秒里,直接向引擎要盘的结果先画上。
// 引擎是真正排盘的一方;Java 只多做三件事:把请求整理成引擎要的样子、补农历四柱、补「可能性」文字。
// 所以先画的这份与正式结果的星体 / 宫位 / 相位逐项相同,只缺后两样,等 Java 的正式结果一到就整份换掉。
// 约束:先画的这份只供占星主页显示 —— 不进任何缓存、不进状态里的主盘(chartObj),存档 / AI / 导出 / 其他技法都看不到它;
// 认不出的参数、引擎没应答、应答有错,一律返回 null,界面照旧等正式结果。
import { ServerRoot } from './constants';
import { backendBootReady, bootChartRoot, bootRootReady } from './backendBootGate';
import { hasPersisted } from './requestDedupe';
import { bootPythonChartEnabled } from './perfFlags';
import { PD_EXTRA_SETTING_KEYS } from './primaryDirectionSync';

const TIMEOUT_MS = 6000;

// 下面三张表是 Java ChartController.getParams 的白名单(测试从 Java 源码抽键对照,两边不一致即红)。
// 原样转交给引擎的键:
export const PASS_KEYS = [
	'_su28Rev', 'termsVariant', 'orbs', 'orbScale', 'pdaspects', 'pdtype', 'pdMethod', 'pdTimeKey', 'pdProjection', 'pdFrame',
	'pdParallel', 'pdRaptParallel', 'pdFramework', 'pdTimeKeyCustom', 'pdSignificators', 'pdPromissorTypes',
	'pdYears', 'pdDirect', 'pdConverse', 'pdAntiscia', 'pdTerms', 'siderealAyanamsa', 'trueSolarTime', 'guolaoLifeMode',
	'guolaoNodeType', 'guolaoLilithType', 'guolaoZiqiMode', 'guolaoTuibianMethod', 'guolaoGufaPrecess', 'guolaoEqTropicalAnchor',
	'westNodeType', 'sectBuffer', 'sunriseMode', 'leoBoundFirst', 'triplicity', 'lotReversal',
	'geminiBoundEmended', 'houseCuspAdvance', 'cazimiOrb', 'combustOrb', 'underBeamsOrb', 'vocMode', 'vocIncludeOuter', 'starOrb',
	'starOrbMode', 'antisciaOrb', 'viaCombustaVariant', 'lotsDocReverse', 'nodeExaltation', 'combustOwnChariotExempt',
	'westLilithType', 'topocentricMoon', 'stationMarking', 'hermeticLotsReversal', 'erosConstruction', 'lotFortuneVariant',
	'lotFatherCombustAlt', 'lotProjection', 'dignityDebilities', 'almutenTripMode', 'planetaryHourMethod', 'orbSystem',
	'luminaryOrbBonus', 'aspectIncludeCusps', 'aspectIncludeLots', 'aspectIncludeMidpoints', 'solarReturnVariant',
	'returnLatitudeMode', 'customTermsDay', 'customTermsNight', 'userAyanT0', 'userAyanDeg', 'vulcanCalc',
	'after23NewDay', 'lateZiHourUseNextDay', 'nongliTimeAlg',
	...PD_EXTRA_SETTING_KEYS,
];
// Java 不转交给引擎的键(只供后端 / 界面自用):
export const DROP_KEYS = ['cid', 'name', 'pos', 'group', 'gpsLat', 'gpsLon', 'showPdBounds'];
// 单独换算的键:
export const CORE_KEYS = ['date', 'time', 'ad', 'zone', 'lat', 'lon', 'hsys', 'zodiacal', 'doubingSu28', 'tradition',
	'strongRecption', 'virtualPointReceiveAsp', 'simpleAsp', 'southchart', 'predictive', 'includePrimaryDirection'];

// 布尔 / 整数的认法与 Java 一致;认不出(undefined 以外的怪值)抛错 → 整份不先画
function asBool(value, fallback){
	if(value === undefined || value === null){ return fallback; }
	if(value === true || value === 1 || value === '1'){ return true; }
	if(value === false || value === 0 || value === '0'){ return false; }
	throw new Error('unknown boolean');
}
function asInt(value, fallback){
	if(value === undefined || value === null){ return fallback; }
	if(value === true){ return 1; }
	if(value === false){ return 0; }
	const n = Number(value);
	if(`${value}`.trim() === '' || !Number.isInteger(n)){ throw new Error('unknown integer'); }
	return n;
}

/** 把前端的排盘参数整理成 Java 会转交给引擎的那一份;有拿不准的地方(公元前、郑式恒星制、没见过的键)返回 null。 */
export function toPythonChartBody(param){
	try{
		if(!param){ return null; }
		const text = (v)=>(v === undefined || v === null ? '' : `${v}`.trim());
		if(['date', 'time', 'zone', 'lat', 'lon'].some((k)=>!text(param[k]))){ return null; }
		if(text(param.date).charAt(0) === '-' || asInt(param.ad, 1) !== 1){ return null; }
		const su28 = asInt(param.doubingSu28, 0);
		if(su28 === 4){ return null; }
		const body = {
			date: param.date, time: param.time, zone: param.zone, lat: param.lat, lon: param.lon,
			hsys: asInt(param.hsys, 0),
			zodiacal: asInt(param.zodiacal, 0),
			doubingSu28: su28,
			tradition: asBool(param.tradition, false),
			strongRecption: asBool(param.strongRecption, false),
			virtualPointReceiveAsp: asBool(param.virtualPointReceiveAsp, false),
			simpleAsp: asBool(param.simpleAsp, false),
			southchart: asBool(param.southchart, false),
			predictive: asBool(param.predictive, true),
			includePrimaryDirection: asBool(param.includePrimaryDirection, false),
		};
		if(param.ad !== undefined && param.ad !== null){ body.ad = 1; }
		const skip = new Set([...DROP_KEYS, ...CORE_KEYS]);
		const pass = new Set(PASS_KEYS);
		const known = Object.keys(param).every((key)=>{
			if(skip.has(key) || param[key] === undefined || param[key] === null){ return true; }   // 空值 Java 当作没传
			if(!pass.has(key)){ return false; }
			body[key] = param[key];
			return true;
		});
		if(!known || (typeof body.pdaspects === 'string')){ return null; }
		return body;
	}catch(e){
		return null;
	}
}

/**
 * 先向排盘引擎要首张盘。返回盘的结果对象(与正式结果的 Result 同形,缺农历与「可能性」),或 null = 不先画。
 * @param {object} param fieldsToParams 的产物(与正式请求同一份)
 * @param {number} maxAgeMs 本机存着这么久之内的正式结果时不必先画(正式请求会直接命中)
 */
export async function fetchBootPythonChart(param, maxAgeMs){
	try{
		const root = bootChartRoot();
		if(!root || !bootPythonChartEnabled() || bootRootReady(ServerRoot)){ return null; }
		const body = toPythonChartBody(param);
		if(!body || await hasPersisted(`${ServerRoot}/chart`, JSON.stringify(param), maxAgeMs)){ return null; }
		if(!(await backendBootReady(root, { quiet: true })) || bootRootReady(ServerRoot)){ return null; }   // 引擎没起成 / Java 同时好了:只走正式请求
		const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
		const timer = setTimeout(()=>{ if(ctrl){ ctrl.abort(); } }, TIMEOUT_MS);
		try{
			const rsp = await fetch(`${root}/boot_chart`, {
				method: 'POST',
				cache: 'no-store',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(body),
				...(ctrl ? { signal: ctrl.signal } : {}),
			});
			const res = rsp.ok ? await rsp.json() : null;
			return res && !res.err && res.params && res.params.birth && res.chart ? res : null;
		}finally{
			clearTimeout(timer);
		}
	}catch(e){
		return null;
	}
}
