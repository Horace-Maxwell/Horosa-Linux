import { Component } from 'react';
import { Input, message } from 'antd';
import { labelMomentOfCivilDateStr, addLabelMonths } from '../../utils/civilMoment';
import { civilDateStrOfJdn, civilJdnOfDateStr } from '../../utils/dateStrSafe';
import AcgD3Map, { PickedNote, STYLES, acgColors } from './AcgD3Map';
import AcgCompassDial from './AcgCompassDial';
import AcgPointPanel from './AcgPointPanel';
import AcgPlaceSearch from './AcgPlaceSearch';
import AcgReferencePanel from './AcgReferencePanel';
import request from '../../utils/request';
import { setAcgSnapshot } from '../../utils/acgSnapshot';
import { CLIMES_MODES, CLIMES_OBLIQUITY, ECLIPSE_MODES, ECLIPSE_FILTERS } from '../../utils/acgLayers';
import DateTime from '../comp/DateTime';
import DateTimeInfo from '../comp/DateTimeInfo';
import * as Constants from '../../utils/constants';
import AstroLinesSelector from './AstroLinesSelector';
import { getAllLines, getAsteroidLines, hasAsteroidLine } from './AcgHelper';
import { definePageSettings } from '../../utils/pageSettingsStore';
import { convertLatStrToDegree, convertLonStrToDegree } from '../astro/AstroHelper';
import { dstAwareZoneAt } from '../../utils/timezone';
import { nearestLines } from '../../utils/acgLineModel';
import { fieldsAtMoment, openSkyMoment } from '../../utils/skyMoment';
import { userNameClass } from '../../utils/uiEnglish';
import { pointerLocalRatio } from '../../utils/zoomDomain';
import { createDeferredResizeObserver } from '../../utils/deferredResizeObserver';
import { afterFirstChart } from '../../utils/afterFirstChart';
import { acgSteadyMapEnabled, idleWarmQueueEnabled } from '../../utils/perfFlags';
import { whenIdle } from './globe/idle';
import { placeFromFields, timeAt, timeFromFields } from '../planetarium/sky/observer';
import { isTextEntryTarget } from '../planetarium/sky/hotkey';
import * as AstroConst from '../../constants/AstroConst';
import { XQButton, XQDatePicker, XQDrawer, XQPanel, XQSegmented, XQSelect, XQSwitch, XQSlider } from '../xq-ui';
import Hint from '../common/Hint';
import XQIcon from '../xq-icons';
import { formatPlace } from './acgFormat';
import { createMonthPlay } from './monthPlay';
import './acgGlobe.less';
import './acgPanels.less';

// 全 25 宫制(后端 HSYS_MAP 已备 23 友好名 + 单字码透传;落点报告高纬失效自动回退 Porphyry)。
const HSYS_OPTIONS = [
	['placidus', '普拉西德'], ['koch', '柯赫'], ['whole', '整宫'], ['equal', '等宫(ASC)'],
	['equalmc', '等宫(MC)'], ['vehlow', '维洛'], ['aries', '0°白羊等宫'],
	['porphyry', '波菲利'], ['regiomontanus', '雷乔蒙'], ['campanus', '坎帕努斯'],
	['alcabitius', '阿卡比特'], ['topocentric', '站心'], ['meridian', '子午宫'], ['morinus', '莫林'],
	['krusinski', '克鲁辛斯基'], ['apc', 'APC'], ['horizon', '地平宫'], ['gauquelin', '高奎林'],
	['carter', '卡特'], ['sunshine', 'Sunshine'], ['sripati', 'Sripati'],
	['pullensd', 'Pullen SD'], ['pullensr', 'Pullen SR'],
];

// 世运事件快捷(§19):选事件→后端查精确时刻→自动填入 CCG(全行运)= 事件时刻的角化线地图
const MUNDANE_EVENTS = [
	['solar_eclipse', '下次日食'], ['lunar_eclipse', '下次月食'],
	['newmoon', '下次新月'], ['fullmoon', '下次满月'],
	['aries_ingress', '春分入境'], ['cancer_ingress', '夏至入境'],
	['libra_ingress', '秋分入境'], ['capricorn_ingress', '冬至入境'],
];

// 恒星黄道 ayanamsa 读数(复用后端 47 注册表键;''=回归/tropical)。选一档→落点面板加恒星度列、
// 行星线 tooltip 显恒星黄经;物理线不变(恒星只是标注,升落/中天恒相同)。
const AYANAMSA_OPTIONS = [
	['', '回归(默认)'],
	['lahiri', 'Lahiri'], ['lahiri_icrc', 'Lahiri ICRC'], ['lahiri_1940', 'Lahiri 1940'],
	['lahiri_vp285', 'Lahiri VP285'], ['raman', 'Raman'], ['krishnamurti', 'Krishnamurti (KP)'],
	['krishnamurti_vp291', 'KP VP291'], ['yukteshwar', 'Yukteshwar'], ['jn_bhasin', 'J.N. Bhasin'],
	['ushashashi', 'Usha/Shashi'], ['deluce', 'De Luce'], ['djwhal_khul', 'Djwhal Khul'],
	['true_citra', 'True Citra'], ['true_revati', 'True Revati'], ['true_pushya', 'True Pushya'],
	['true_mula', 'True Mula'], ['true_sheoran', 'Vedic/Sheoran'],
	['ss_citra', 'SS Citra'], ['ss_revati', 'SS Revati'],
	['suryasiddhanta', 'Surya Siddhanta'], ['suryasiddhanta_msun', 'Surya Siddhanta(平日)'],
	['aryabhata', 'Aryabhata'], ['aryabhata_msun', 'Aryabhata(平日)'], ['aryabhata_522', 'Aryabhata 522'],
	['fagan_bradley', 'Fagan-Bradley'], ['hipparchos', 'Hipparchos'], ['sassanian', 'Sassanian'],
	['aldebaran_15tau', 'Aldebaran 15°Tau'], ['valens_moon', 'Vettius Valens'],
	['babyl_kugler1', '巴比伦/Kugler1'], ['babyl_kugler2', '巴比伦/Kugler2'], ['babyl_kugler3', '巴比伦/Kugler3'],
	['babyl_huber', '巴比伦/Huber'], ['babyl_etpsc', '巴比伦/ηPsc'], ['babyl_britton', '巴比伦/Britton'],
	['galcent_0sag', '银心 0°Sag'], ['galcent_rgilbrand', '银心(Gil Brand)'],
	['galcent_mula_wilhelm', '银心/Mula(Wilhelm)'], ['galcent_cochrane', '银心(Cochrane)'],
	['galequ_iau1958', '银道赤道(IAU1958)'], ['galequ_true', '银道赤道(真)'],
	['galequ_mula', '银道赤道(Mula)'], ['galequ_fiorenza', '银道赤道(Fiorenza)'],
	['galalign_mardyks', 'Skydram(Mardyks)'],
	['j2000', 'J2000'], ['j1900', 'J1900'], ['b1950', 'B1950'],
];

// B 盘时区:此前 relZone 只读不写、恒随 A 盘时区 → B 盘出生在异时区时按 A 时区钟面解释。
//   现:手填 relZone(+HH:MM)优先;否则按 B 盘经纬(relPos)+ B 盘生日推含夏令时的 UTC 偏移;皆无才随 A 盘。
export function resolveRelZone(relZone, relPos, relDate, fallbackZone){
	const manual = `${relZone || ''}`.trim();
	if(/^[+-]\d{2}:\d{2}$/.test(manual)){ return manual; }
	const pos = `${relPos || ''}`.trim().split(/\s+/);
	if(pos.length === 2 && /^\d+(?:\.\d+)?[nsNS]\d*/.test(pos[0]) && /^\d+(?:\.\d+)?[ewEW]\d*/.test(pos[1])){
		const lat = convertLatStrToDegree(pos[0]);
		const lon = convertLonStrToDegree(pos[1]);
		if(Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180){
			try{
				const ds = relDate && typeof relDate.format === 'function' ? relDate.format('YYYY-MM-DD') : undefined;
				const info = dstAwareZoneAt(lat, lon, ds);
				if(info && info.offset){ return info.offset; }
			}catch(e){ /* 推断失败 → 随 A 盘 */ }
		}
	}
	return fallbackZone;
}

// 出生资料字段 → 请求体里的那几项(页面与 AI 工具 cast_acg 同一份;关系盘对方的资料也经它)
export function fieldsToParams(fields) {
	return {
		ad: fields.date.value.ad,
		date: fields.date.value.format('YYYY/MM/DD'),
		time: fields.time.value.format('HH:mm:ss'),
		zone: fields.date.value.zone,
		lat: fields.lat.value,
		lon: fields.lon.value,
		gpsLat: fields.gpsLat.value,
		gpsLon: fields.gpsLon.value,
		name: fields.name.value,
		pos: fields.pos.value,
	};
}

const ACG_ANGLE_CONST = { asc: AstroConst.ASC, desc: AstroConst.DESC, mc: AstroConst.MC, ic: AstroConst.IC };

// 地图设置跨会话保留(用户实报同类:设置改了之后每次重开软件都要重设)。本页此前零落盘:投影 / 样式 / 三十来个图层与口径
// 每次重开全回出厂值。不保留:CCG 目标时刻、关系盘 B 盘资料、自定义阿拉伯点、落点报告与各抽屉开合(输入 / 视图态)。
//
// 落盘方式与别的页不同 —— 本页改设置的入口有三十多个(toggle / cycle* / changeCalc / changeGeodetic / 内联 setState …),
// 且**没有任何非用户入口会改这些键**(不回灌事盘、不接受宿主下发口径:这一条由登记表合同机械看守),
// 所以在 componentDidUpdate 里统一比对「保留键」的前后值,变了就落盘;新加一个图层开关只要进 schema 就自动保留。
const bool = (def, label)=>(label ? { label, def } : { def });   // label = 页面上这一项的显示名(设置描述 / 审批卡用)
export const ACG_PAGE_SETTINGS = definePageSettings('horosa.acg.settings.v1', {
	lines: { label: '行星线选择', type: 'list', def: getAllLines(), oneOf: getAllLines().concat(getAsteroidLines()) },
	projection: { label: '地图投影', def: 'equirect', oneOf: ['equirect', 'mercator', 'orthographic'] },   // orthographic = 地球仪
	flatProjection: { label: '从地球仪切回平面时的投影', def: 'equirect', oneOf: ['equirect', 'mercator'] },             
	globeNight: bool(true, '地球仪·昼夜'),
	mapStyle: { label: '样式', def: 'classic', oneOf: Object.keys(STYLES) },
	showLabels: bool(true, '标注'),
	showGeo: bool(true, '地理参考线'),
	showLS: bool(false, '本地空间线'),
	showAspects: bool(false, '相位线 60/90/120/45/135'),
	showPoints: bool(false, '东西点·星下点·映点'),
	showMidpoints: bool(false, '中点线'),
	showLots: bool(false, '福点 / 精神点'),
	showCrossings: bool(false, '线交叉点'),
	showCuspLines: bool(false, '十二宫尖线'),
	showStars: bool(false, '固定星线(18 亮星)'),
	showStarParans: bool(false, '星曜交映纬线'),
	showTreasure: bool(false, '寻宝图评分热力'),
	showZones: bool(false, '影响带'),
	zoneWidth: { label: '影响带·带宽', def: 600, type: 'number', min: 150, max: 800 },
	showGeodetic: bool(false, '地理等价线'),
	geodetic: { label: '地理等价·流派', def: 'sepharial', oneOf: ['sepharial', 'mcrae', 'johndro'] },
	geodeticVar: { label: '地理等价·取数', def: 'longitude', oneOf: ['longitude', 'ra'] },
	geodeticZero: { label: '地理等价·白羊 0° 子午线', def: '', type: 'string', maxLen: 12 },
	hsys: { def: 'placidus', oneOf: HSYS_OPTIONS.map((o)=>o[0]) },
	orb: { def: 2, type: 'number', min: 0.5, max: 6 },
	mode: { def: 'mundo', oneOf: ['mundo', 'zodiac'] },
	coord: { label: '观测中心', def: 'geo', oneOf: ['geo', 'helio', 'topo'] },
	posType: { label: '位置类型', def: 'apparent', oneOf: ['apparent', 'true', 'j2000'] },
	horizon: { label: '地平（升落）', def: 'geometric', oneOf: ['geometric', 'apparent'] },
	nodeType: { def: 'mean', oneOf: ['mean', 'true'] },
	lilithType: { def: 'mean', oneOf: ['mean', 'true', 'intp', 'body'] },
	draconic: { label: '龙黄道 Draconic', def: 'off', oneOf: ['off', 'mean', 'true'] },
	harmonic: { label: '谐波 Harmonic', def: 1, oneOf: [1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 16] },
	showVibration: bool(false, '振动线 5/7/9'),
	midpointMode: { label: '中点口径', def: 'zodiac', oneOf: ['zodiac', 'mundo'] },
	ayanamsa: { label: '恒星黄道读数', def: '', oneOf: AYANAMSA_OPTIONS.map((o)=>o[0]) },
	lsMode: { label: '本地空间线·线型(大圆 / 等角航线)', def: 'great', oneOf: ['great', 'rhumb'] },
	paranMode: { label: '行星交映 Parans', def: 'off', oneOf: ['off', 'lum', 'all'] },
	eclipse: { label: '日食路径', def: 'off', oneOf: ECLIPSE_MODES },
	eclipseFilter: { label: '日食路径·只找中心食', def: 'any', oneOf: ECLIPSE_FILTERS },
	climes: { label: '气候带 / 纬圈', def: 'off', oneOf: CLIMES_MODES },
	climesObliquity: { label: '气候带·黄赤交角(改进 / 经典)', def: 'date', oneOf: CLIMES_OBLIQUITY },
});

// 地图状态初值(页面构造与 AI 工具 cast_acg 同一份):出厂值 + 上次亲手保存的地图设置(保留键以保存值为准)
export function acgInitialState(savedAcg){
	const saved = savedAcg || {};
	const lines = saved.lines;
	return {
		acgData: null,
		drawerVisible: false,
		lines: lines,
		linesSet: new Set(lines),
		projection: 'equirect',
		flatProjection: 'equirect',
		globeNight: true,     // 地球仪上压暗夜的一半(平面图不分昼夜)
		mapStyle: 'classic',
		showGeo: true,
		showLS: false,
		showAspects: false,   // 相位线(60/90/120/45/135 到 MC/IC)
		showPoints: false,    // 东/西点线 + 星下点 + OOB 超界标
		showMidpoints: false, // 中点线(主星两两短弧中点)
		showLots: false,      // 阿拉伯点线(福点/精神点)
		showCrossings: false, // 线交叉点(命运点)
		showCuspLines: false, // 十二宫尖线(opt-in·后端重算·依赖宫制)
		showStars: false,     // 固定星线(opt-in·后端重算·18 主要恒星 MC/IC/ASC/DSC)
		showStarParans: false, // 固定星交映 parans(纯渲染;需先开固定星)
		showTreasure: false,  // 寻宝图热力(自研透明评分·纯前端渲染层,零后端)
		showZones: false,     // 影响带(§2.5:线两侧半透明带·纯渲染;宽度可调)
		zoneWidth: 600,       // 行星线影响带宽度(英里,单侧;可调 150-800)
		lsDialOpen: false,    // 本地空间罗盘盘面(360°方位轮·顶栏按钮开/盘内关)
		ccgPlay: false,       // CCG 时间轴播放态(纯前端定时步进 ccgDate)
		ccgDate: null,        // CCG 时间地图目标日期(moment;设了即画,清除即关)
		ccgTime: '12:00:00',  // CCG 目标时刻(世运事件会带精确时刻)
		ccgMix: 'mixed',      // CCG 口径:mixed 内二推外行运(文献标准)/transit/progressed
		relMode: '',          // 关系盘:'' 关 / davison 时空中点 / composite 中点合盘 / synastry 双人叠加
		relDate: null,        // B 盘出生日期(moment)
		relTime: '12:00:00',  // B 盘出生时间
		relPos: '',           // B 盘经纬(如 39n54 116e23;空=同 A 地)
		relZone: '',          // B 盘时区(+HH:MM;空=按 B 盘经纬推断,无经纬随 A 盘)
		hsys: 'placidus',     // 落点报告十二宫尖的宫制(§15)
		showGeodetic: false,  // 地理等价线(§7)
		geodetic: 'sepharial', // 地理等价流派:sepharial/mcrae/johndro
		geodeticZero: '',     // 地理等价任意 0°♈ 子午线偏移(东经度;空=流派缺省)
		orb: 2,               // 落点分析容许度(°;线偏差≤orb 才算命中)
		geodeticVar: 'longitude', // 变体:longitude/ra
		mode: 'mundo',        // 口径:mundo 本体(默认) / zodiac 黄道度(β=0)
		coord: 'geo',         // 坐标系:geo 地心(默认) / helio 日心(仅绕日天体) / topo 站心(周日视差)
		posType: 'apparent',  // 位置类型:apparent 视位置(默认) / true 真位置(去光行差) / j2000 历元(仅读数)
		horizon: 'geometric', // 地平:geometric 几何 h=0(默认) / apparent 视地平(折射−34′,仅ASC/DSC)
		nodeType: 'mean',     // 交点:mean 平交点(默认) / true 真交点(振荡)
		lilithType: 'mean',   // 月孛/Lilith:mean 平 / true 真(振荡) / intp 插值 / body 星体(需星历)
		draconic: 'off',      // 龙黄道:off / mean / true(λ'=λ−北交黄经 刚性旋转)
		harmonic: 1,          // 谐波 H(1=关):λ_H=H·λ,β=0
		midpointMode: 'zodiac', // 中点线口径:zodiac 黄经中点(默认) / mundo 赤经中点
		lotsCustom: '',       // 自定义阿拉伯点 A,B,C[,sect]
		showVibration: false, // Cochrane 5/7/9 振动线:渲染层开关,同时下发后端 vibration 参数(页面只有这一个开关,不另存别的键)
		showRelCross: false,  // 关系盘交叉/派状渲染层
		ayanamsa: '',         // 恒星黄道读数(''=回归;选一档→面板/线加恒星度,物理线不变)
		lsMode: 'great',      // 本地空间画法:great 大圆 / rhumb 等角航线
		paranMode: 'off',
		eclipse: 'off',          // 日食路径:off / prenatal 出生前最近一次 / postnatal 出生后最近一次(后端重算)
		eclipseFilter: 'any',    // any 任何日食 / central 只找中心食(全、环、全环)
		climes: 'off',           // 气候带图层:off / klimata 七气候带 / parallels 托勒密纬圈(纯渲染)
		climesObliquity: 'date', // 纬度推算用的黄赤交角:date 出生时刻(改进,缺省)/ ptolemy 托勒密值(经典)
		showLabels: true,
		layersOpen: false,    // 「图层与设置」抽屉(3栏工作台:全部图层/流派/时间/关系盘)
		refOpen: false,       // 含义速查抽屉(右)
		pointReport: null,
		pointOpen: false,
		pointLoading: false,
		clickMarker: null,
		...saved,
	};
}

// /location/acg 请求体(页面 genParams 与 AI 工具 cast_acg 同一份)
export function acgRequestParams(st, fields){
	const p = {
		...fieldsToParams(fields),
		mode: st.mode,
		lsMode: st.lsMode,
		geodetic: st.geodetic,
		geodeticVar: st.geodeticVar,
		geodeticZero: st.geodeticZero || '',
		cuspLines: st.showCuspLines ? '1' : '0',
		hsys: st.hsys,
		coord: st.coord,
		posType: st.posType,
		horizon: st.horizon,
		nodeType: st.nodeType,
		lilithType: st.lilithType,
		draconic: st.draconic,
		harmonic: String(st.harmonic || 1),
		vibration: st.showVibration ? '1' : '0',
		midpointMode: st.midpointMode,
		lotsCustom: st.lotsCustom || '',
		asteroids: hasAsteroidLine(st.linesSet) ? '1' : '0',
		ayanamsa: st.ayanamsa,
		stars: st.showStars ? '1' : '0',
	};
	if (st.eclipse && st.eclipse !== 'off') {   // 日食路径:开了才下发(关=零回归)
		p.eclipse = st.eclipse;
		p.eclipseFilter = st.eclipseFilter || 'any';
	}
	if (st.ccgDate) {   // CCG 时间地图:只在设了日期时下发(未设=零回归)
		p.ccgDate = st.ccgDate.format('YYYY/MM/DD');
		if (st.ccgTime) p.ccgTime = st.ccgTime;
		p.ccgMix = st.ccgMix;
	}
	if (st.relMode && st.relDate) {   // 关系盘:模式+B盘日期都有才下发
		p.relMode = st.relMode;
		p.relDate = st.relDate.format('YYYY/MM/DD');
		p.relTime = st.relTime || '12:00:00';
		p.relZone = resolveRelZone(st.relZone, st.relPos, st.relDate, p.zone);   // 手填 → 随 B 盘地点 → 随 A 盘
		const pos = (st.relPos || '').trim().split(/\s+/);
		if (pos.length === 2) { p.relLat = pos[0]; p.relLon = pos[1]; }
	}
	return p;
}

// 快照的界面层状态(纯渲染开关;页面与 cast_acg 同一份)
export function acgSnapshotUiState(st, pointReport){
	return {
		pointReport,
		paranMode: st.paranMode,
		showStarParans: st.showStars && st.showStarParans,   // 双 opt-in 口径同 AcgD3Map
		// 本地空间线 / 地理等价线 两图层是纯渲染开关(数据恒在后端响应里):开着才进快照,
		// 0°♈ 子午线自定义值不在后端 meta 里,随 uiState 带过去(空=流派缺省)。
		showLS: !!st.showLS,
		showGeodetic: !!st.showGeodetic,
		geodeticZero: st.geodeticZero || '',
		showLots: !!st.showLots,           // 阿拉伯点线:开着才进正文
		showTreasure: !!st.showTreasure,   // 寻宝图评分:开着且做了落点分析才进正文
		lines: st.linesSet ? Array.from(st.linesSet) : (Array.isArray(st.lines) ? st.lines.slice() : null),   // 评分只计选中的行星线
		climes: st.climes || 'off',
		climesObliquity: st.climesObliquity || 'date',
	};
}

class AstroAcg extends Component {
	constructor(props) {
		super(props);
		const saved = acgInitialState(ACG_PAGE_SETTINGS.load());   // 上次亲手设的地图设置(没存过 = 各键出厂值)
		const globe = saved.projection === 'orthographic';
		this.state = {
			...saved,
			flatProjection: globe ? saved.flatProjection : saved.projection,
			// 以下是这一次打开的看法,不保存:选中的星、地球仪组件(按需取)、球是不是已经摆定、平面图要不要画着(球盖住它时不画)、地球仪趁空闲先备好
			picked: null, Globe: null, globeSettled: globe, mapUp: !globe, warm: false, pointFailed: false,
		};
		this.flat = null; this.globe = null; this.stage = null;
		this.finder = { current: null };
		this.away = false;

		this.unmounted = false;

		this.requestAcg = this.requestAcg.bind(this);
		this.genParams = this.genParams.bind(this);
		this.closeDrawer = this.closeDrawer.bind(this);
		this.openDrawer = this.openDrawer.bind(this);
		this.openLayers = this.openLayers.bind(this);
		this.closeLayers = this.closeLayers.bind(this);
		this.changeLines = this.changeLines.bind(this);
		this.setView = this.setView.bind(this);
		this.loadGlobe = this.loadGlobe.bind(this);
		this.noGlobe = this.noGlobe.bind(this);
		this.pick = this.pick.bind(this);
		this.goHome = this.goHome.bind(this);
		this.goPlace = this.goPlace.bind(this);
		this.seeSky = this.seeSky.bind(this);
		this.onKey = this.onKey.bind(this);
		this.snapshotUiState = this.snapshotUiState.bind(this);
		this.syncSnapshotUi = this.syncSnapshotUi.bind(this);
		this.toggleStarParans = this.toggleStarParans.bind(this);
		this.changeHsys = this.changeHsys.bind(this);
		this.changeGeodetic = this.changeGeodetic.bind(this);
		this.toggleCuspLines = this.toggleCuspLines.bind(this);
		this.changeAyanamsa = this.changeAyanamsa.bind(this);
		this.toggleStars = this.toggleStars.bind(this);
		this.toggleVibration = this.toggleVibration.bind(this);
		this.changeCcg = this.changeCcg.bind(this);
		this.toggleCcgPlay = this.toggleCcgPlay.bind(this);
		this.changeRel = this.changeRel.bind(this);
		this.changeCalc = this.changeCalc.bind(this);
		this.pickMundane = this.pickMundane.bind(this);
		this.toggle = this.toggle.bind(this);
		this.onMapClick = this.onMapClick.bind(this);
		this.closePoint = this.closePoint.bind(this);

		if (this.props.hook) {
			this.props.hook.fun = () => {
				if (this.unmounted) return;
				const params = this.genParams();
				if (this.shows(params)) return;
				this.requestAcg(params);
			};
		}
	}

	// ---------- 平面 / 地球 ----------
	isGlobe() { return this.state.projection === 'orthographic'; }

	setView(kind) {
		const globe = kind === 'globe';
		if (globe === this.isGlobe()) return;
		const m = this.state.clickMarker, cover = this.cover();
		if (!globe && this.flat && m && cover) this.flat.show(m.lat, m.lon, { cover, instant: true });      // 摊平之前先把平面图挪好:那个地方别落在面板底下,落地时也不再动
		this.setState({ projection: globe ? 'orthographic' : this.state.flatProjection, globeSettled: false, mapUp: this.state.mapUp || globe || !this.globe });
		if (globe) this.loadGlobe(true);
	}

	// 鼠标移到「平面图 / 地球仪」开关上:点下去要用的先备好(开画布、把平面图画出来),点了就动;移开又没点就收回
	near(on) {
		this.atSwitch = on;
		if (this.globe && this.globe.ready) this.globe.ready(on);
		if (!this.isGlobe()) { if (on) this.loadGlobe(false); } else if (this.state.globeSettled && this.state.mapUp !== on) this.setState({ mapUp: on });
	}

	// 地图画好之后,趁空闲把地球仪备好(取组件、算海陆底图、编译)
	warmGlobe() {
		if (this.warming || !idleWarmQueueEnabled()) return;
		this.warming = true;
		const stale = () => this.unmounted;                                       // 只备一次,离开页面后就不备了
		afterFirstChart().then(() => { if (stale()) return; this.warmTimer = setTimeout(() => whenIdle(() => { if (stale()) return; this.loadGlobe(false); this.setState({ warm: true }); }), 700); });
	}

	setFlatProjection(v) { this.setState({ flatProjection: v, projection: this.isGlobe() ? this.state.projection : v }); }

	// 地球仪单独成包,用到才取;鼠标移到开关上就先取着。must:是这次非要不可(取不到就退回平面),不是预取
	loadGlobe(must) {
		const stale = () => this.unmounted;
		if (!this.globeLoading) {
			this.globeLoading = import(/* webpackChunkName: "acg-globe" */ './AcgGlobe').then((m) => {
				if (stale()) return;
				this.setState({ Globe: m.default });
			});
			this.globeLoading.catch(() => { this.globeLoading = null; });
		}
		if (must) this.globeLoading.catch(() => { if (!this.unmounted && this.isGlobe()) this.backToFlat('地球仪没有载入成功，请再试一次'); });
	}

	backToFlat(text) {
		this.setState({ projection: this.state.flatProjection, globeSettled: false, mapUp: true });
		message.info(text);
	}
	noGlobe() { if (!this.unmounted) this.backToFlat('这台电脑不支持 3D 画面，已改用平面地图'); }

	// 右边开着的落点面板盖住图多宽:按钮、找地点、球心都往左让
	cover() {
		const el = this.stage;
		if (!this.state.pointOpen || !el || !el.clientWidth) return 0;
		const r = el.getBoundingClientRect(), w = 420 - (window.innerWidth - r.right) * pointerLocalRatio(el, r).kx;
		return w > 0 && el.clientWidth - w > 260 ? Math.round(w) : 0;
	}

	view() { return this.isGlobe() && this.globe && this.globe.engine ? this.globe.engine : null; }

	// 选中一颗星(再点一次、点球外、按 Esc 取消):它的线提亮,别的退淡。keep:只选中,不当开关
	pick(body, keep) { this.setState((st) => ({ picked: body && (keep === true || body !== st.picked) ? body : null })); }

	zoom(k) { const e = this.view(); if (e) e.zoomBy(k); else if (this.flat) this.flat.zoomBy(k); }

	birth() {
		const b = this.state.acgData && this.state.acgData.meta && this.state.acgData.meta.birth, p = placeFromFields(this.props.fields);
		return { lat: b ? b.lat : p.lat, lon: b ? b.lon : p.lon, name: p.name };
	}

	lookAt(lat, lon, zoom) { const e = this.view(); if (e) e.flyTo(lat, lon, zoom); else if (this.flat) this.flat.show(lat, lon, { cover: this.cover(), center: true }); }
	goHome() { const b = this.birth(); this.lookAt(b.lat, b.lon); }
	goPlace(p) {
		const e = this.view();
		if (e) this.lookAt(p.lat, p.lon, Math.max(1.8, e.view.zoom)); else this.centering = true;      // 平面图等面板开了再挪(要让开它)
		this.onMapClick(p.lat, p.lon, p.name);
	}

	// 看这里的天空:同一时刻、换成落点那个地方(钟面换成当地时间),交给天文馆;当前命盘不动
	seeSky() {
		const m = this.state.clickMarker;
		if (!m) return;
		const at = timeFromFields(this.props.fields), local = at.clone();
		try {
			const z = dstAwareZoneAt(m.lat, m.lon, at.format('YYYY-MM-DD'));
			if (z && z.offset) local.zone = z.offset;
		} catch (e) { /* 推不出当地时区:沿用盘上的 */ }
		const place = m.name || formatPlace(m.lat, m.lon, 2), name = this.props.fields.name && this.props.fields.name.value;
		openSkyMoment({ name: `${name || ''}`.trim() || place, fields: fieldsAtMoment(this.props.fields, { time: timeAt(at.jdn, local), lat: m.lat, lon: m.lon, place }) });
	}

	// 键盘:只在焦点落在本页时收;打字、单选按钮、滑块上的按键归它们自己
	onKey(e) {
		if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || !e.currentTarget.contains(e.target) || isTextEntryTarget(e.target)) return;
		const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key], own = e.target.closest && e.target.closest('input, [role="slider"], [role="radio"], [role="combobox"], [role="listbox"]'), g = this.view();
		if (arrows) {
			if (own || !(g || this.flat)) return;
			const step = e.shiftKey ? 2 : 10;
			if (g) g.turn(arrows[0] * step, arrows[1] * step); else this.flat.panBy(-arrows[0] * step * 6, arrows[1] * step * 6);
		} else if (e.key === '+' || e.key === '=') this.zoom(1.35);
		else if (e.key === '-' || e.key === '_') this.zoom(1 / 1.35);
		else if (e.key === '0') { if (g) g.whole(); else if (this.flat) this.flat.resetView(); }
		else if (e.key === 'h' || e.key === 'H') this.goHome();
		else if ((e.key === 'n' || e.key === 'N') && g) g.upright();
		else if (e.key === '/') { if (this.finder.current) this.finder.current.focus(); }
		else if (e.key === 'Escape') { if (this.state.pointOpen) this.closePoint(); else if (this.state.picked) this.pick(null); else return; }
		else return;
		e.preventDefault();
	}

	// AI 导出 uiState:落点报告 + 交映开关(交映是纯渲染开关、不触发后端重算,须写进快照,导出才知道开没开)
	snapshotUiState(pointReport) {
		return acgSnapshotUiState(this.state, pointReport);
	}

	// 纯前端交映开关变更后重发快照:数据(后端响应)不变,仅刷新 uiState;acgData 未就绪时无事可发
	syncSnapshotUi() {
		if (this.state.acgData) setAcgSnapshot(this.state.acgData, this.snapshotUiState(this.state.pointReport));
	}

	// 星曜交映纬线开关(纯渲染):切换后同步 AI 快照的交映 uiState
	toggleStarParans() {
		this.setState({ showStarParans: !this.state.showStarParans }, this.syncSnapshotUi);
	}

	toggle(key) {
		// 纯渲染图层开关切换后同步 AI 快照:会进正文的(本地空间线 / 地理等价线 / 福点 / 寻宝图)此前有两个漏了,导出的还是切换前的
		const sync = ['showLS', 'showGeodetic', 'showLots', 'showTreasure'].includes(key) ? this.syncSnapshotUi : undefined;
		this.setState({ [key]: !this.state[key] }, sync);
	}

	changeLines(vals) {
		// 主体线切换=纯前端显示过滤(不重算);但小行星启用/关闭状态变化 → 需后端重算出/撤线。
		const hadAst = hasAsteroidLine(this.state.linesSet);
		const nowAst = hasAsteroidLine(vals);
		const linesSet = new Set(vals), picked = this.state.picked && vals.some((l) => l.startsWith(`${this.state.picked}:`)) ? this.state.picked : null;
		this.setState({ lines: vals, linesSet, picked }, () => {
			if (hadAst !== nowAst) this.requestAcg(this.genParams()); else this.syncSnapshotUi();   // 寻宝图评分与线距只计选中的线:快照跟着换
		});
	}

	closeDrawer() { this.setState({ drawerVisible: false }); }
	openDrawer() { this.setState({ drawerVisible: true }); }
	openLayers() { this.setState({ layersOpen: true }); }
	closeLayers() { this.setState({ layersOpen: false }); }
	// 关掉后焦点交回地图:留在已经收起的面板里,接着按方向键、Esc 就都没反应
	closePoint() {
		this.setState({ pointOpen: false }, () => {
			const at = document.activeElement;
			if (this.stage && (!at || at === document.body || (at.closest && at.closest('.ant-drawer')))) this.stage.focus({ preventScroll: true });
		});
	}

	// 图上画着的就是按这份参数算的,也没有正在算的:回到这一页不必重取重画
	shows(params) {
		return !!this.state.acgData && !this.state.acgLoading && acgSteadyMapEnabled() && this._acgKey === JSON.stringify(params);
	}

	async requestAcg(params) {
		// 竞态守卫:快速连切开关时,慢响应(如宫尖线 ~0.6s)可能后到;只认最后一次请求
		const seq = (this._acgSeq = (this._acgSeq || 0) + 1);
		// 计算中角标:开日食路径首次要算食带包络(约 2 秒),此前地图没有任何动静
		if (!this.unmounted) { this.setState({ acgLoading: true }); }
		let data;
		try {
			data = await request(`${Constants.ServerRoot}/location/acg`, { body: JSON.stringify(params) });
		} finally {
			if (!this.unmounted && seq === this._acgSeq) { this.setState({ acgLoading: false }); }
		}
		if (this.unmounted || seq !== this._acgSeq) return;
		if(!data){ return; }   // 空载荷守卫:request() 吞错 resolve undefined(网络层失败),此次不更新、重试即恢复
		const acgData = data[Constants.ResultKey];
		this._acgKey = JSON.stringify(params);
		this.setState({ acgData });
		this.warmGlobe();
		// AI 导出真值:发布"最近一次地图状态"(单一真值源=后端响应,导出时拼【占星地图】段)
		setAcgSnapshot(acgData, this.snapshotUiState(this.state.pointReport));
		this.refreshPoint();   // 换了盘或口径:还留着的落点报告是旧盘的,跟着重算
	}

	// 落点报告用到的参数(时间地图、关系盘不影响落点,不算在内):换了盘或换了口径,已开着的落点要重算
	pointParams(m) {
		const p = { ...this.genParams(), clickLat: m.lat, clickLon: m.lon, orb: this.state.orb, hsys: this.state.hsys };
		return { p, key: JSON.stringify(Object.keys(p).filter((k) => !/^(ccg|rel|eclipse)/.test(k)).sort().map((k) => [k, p[k]])) };
	}

	refreshPoint() {
		const m = this.state.clickMarker;
		if (m && (this.state.pointReport || this.state.pointLoading) && this.pointParams(m).key !== this._pointKey) this.askPoint(m);      // 正在算的那一次也是旧口径的
	}

	onMapClick(lat, lon, name) {
		const old = this.state.clickMarker, same = old && old.lat === lat && old.lon === lon;
		const marker = { lat, lon, name: name || (same ? old.name : '') || '' };
		this.setState({ clickMarker: marker, pointOpen: true });
		return this.askPoint(marker);
	}

	async askPoint(m) {
		const seq = (this._pointSeq = (this._pointSeq || 0) + 1), stale = () => this.unmounted || seq !== this._pointSeq;   // 连点两处时慢的那次不许盖掉快的
		const { p, key } = this.pointParams(m);
		const failed = () => { this._pointKey = null; this.setState({ pointReport: null, pointLoading: false, pointFailed: true }); };   // 没取到:不能留着上一处的报告冒充这里的
		this._pointKey = key;
		this.setState({ pointLoading: true, pointFailed: false });
		try {
			const data = await request(`${Constants.ServerRoot}/location/acgpoint`, { body: JSON.stringify(p) });
			if (stale()) return;
			if(!data){ failed(); return; }   // 空载荷守卫:request() 吞错 resolve undefined(网络层失败)
			const pointReport = data[Constants.ResultKey];
			this.setState({ pointReport, pointLoading: false });
			if (this.state.acgData) setAcgSnapshot(this.state.acgData, this.snapshotUiState(pointReport));
		} catch (e) {
			if (!stale()) failed();
		}
	}

	genParams() {
		return acgRequestParams(this.state, this.props.fields);
	}

	// 关系盘变更(模式/B盘日期/时间/经纬):重请求
	changeRel(patch) {
		this.setState(patch, () => this.requestAcg(this.genParams()));
	}

	// 通用"改口径即重算"(mode/coord/lsMode 等后端参数;抽屉 Segmented 用)
	changeCalc(patch) {
		this.setState(patch, () => this.requestAcg(this.genParams()));
	}

	// 世运事件快捷:查事件精确时刻→填入 CCG 全行运 = 事件时刻角化线地图(§19)
	async pickMundane(kind) {
		if (!kind) return;
		const seq = (this._eventSeq = (this._eventSeq || 0) + 1), stale = () => this.unmounted || seq !== this._eventSeq;
		try {
			// zone 随本命时区下发:后端把事件时刻换算成该时区钟面再回(T-49:此前回 UT、前端原样当本命钟面写进 CCG,事件地图偏移时区小时数)
			const _fp = fieldsToParams(this.props.fields);
			// 从今天往后找;图上已经停在某一天的,从那天的后一天接着找(同一项连点几次就一次次往后跳)。曾从命盘日期找起,给出的是几十年前的食与朔望
			const from = this.state.ccgDate ? civilDateStrOfJdn(civilJdnOfDateStr(this.state.ccgDate.format('YYYY/MM/DD')) + 1, '/') : DateTime.nowForChart(_fp.zone).format('YYYY/MM/DD');
			const params = { kind, direction: 'next', fromDate: from, zone: _fp.zone };
			const data = await request(`${Constants.ServerRoot}/location/acgevent`, { body: JSON.stringify(params) });
			if (stale()) return;
			if(!data){ return; }   // 空载荷守卫:request() 吞错 resolve undefined(网络层失败),此次不更新、重试即恢复
			const ev = data[Constants.ResultKey];
			if (!ev || !ev.date) return;
			const ccgDate = labelMomentOfCivilDateStr(`${ev.date}`);   // 后端民用历日期标签 → 日期控件的标签 moment(不交给引擎解析)
			if (!ccgDate.isValid()) return;   // 日期控件装不下的标签(儒略独有的 2 月 29 日等):与查找失败同样不动主图
			this.setState({
				ccgDate,
				ccgTime: ev.time || '12:00:00',
				ccgMix: 'transit',
			}, () => this.requestAcg(this.genParams()));
		} catch (e) { /* graceful:事件查找失败不影响主图 */ }
	}

	// CCG 日期/口径变更:重请求(清除日期=后端 ccg=None=不画)
	changeCcg(patch) {
		this.setState(patch, () => this.requestAcg(this.genParams()));
	}

	// CCG 时间轴播放(§19.5):定时步进 ccgDate(月)→ 重算角化线地图;_acgSeq 守卫防竞态。
	toggleCcgPlay() {
		if (this.state.ccgPlay) {
			this.stopCcgPlay();
			this.setState({ ccgPlay: false });
			return;
		}
		if (!this.state.ccgDate) return;
		this.setState({ ccgPlay: true });
		if (acgSteadyMapEnabled()) { this.startMonthPlay(); return; }
		this._ccgTimer = setInterval(() => {
			if (this.unmounted || !this.state.ccgDate) {
				clearInterval(this._ccgTimer); this._ccgTimer = null;
				this.setState({ ccgPlay: false });
				return;
			}
			if (this.away) return;                                                     // 切去别的页面:停在这一月,回来接着走
			const next = addLabelMonths(this.state.ccgDate, 1);   // 标签按月步进(跨公元元年不出现 0 年)
			this.setState({ ccgDate: next }, () => this.requestAcg(this.genParams()));
		}, 850);
	}

	stopCcgPlay() {
		if (this._ccgTimer) { clearInterval(this._ccgTimer); this._ccgTimer = null; }
		if (this._monthPlay) { this._monthPlay.stop(); this._monthPlay = null; }
	}

	// 后面几个月先取好、按节拍换(见 monthPlay);参数与逐月请求的完全相同
	startMonthPlay() {
		this._monthPlay = createMonthPlay({
			clock: () => performance.now(), frame: (fn) => requestAnimationFrame(fn), unframe: (id) => cancelAnimationFrame(id),
			now: () => this.state.ccgDate, next: (m) => addLabelMonths(m, 1),
			paused: () => this.away,
			gone: () => { if (!this.unmounted && this.state.ccgDate) return false; this.stopCcgPlay(); if (!this.unmounted) this.setState({ ccgPlay: false }); return true; },
			paramsOf: (m) => acgRequestParams({ ...this.state, ccgDate: m }, this.props.fields),
			fetch: async (p) => { const data = await request(`${Constants.ServerRoot}/location/acg`, { body: JSON.stringify(p) }); return data ? data[Constants.ResultKey] : null; },
			waiting: (on) => { if (!this.unmounted) this.setState({ acgLoading: on }); },
			show: (m, acgData, key) => {
				if (!acgData) { this.setState({ ccgDate: m }); return; }        // 没取到:日期照走,图留着上一份
				this._acgSeq = (this._acgSeq || 0) + 1;                          // 还没回来的旧请求作废
				this._acgKey = key;
				this.setState({ ccgDate: m, acgData, acgLoading: false });
				setAcgSnapshot(acgData, this.snapshotUiState(this.state.pointReport));
				this.refreshPoint();
			},
		});
	}

	// 固定星线开关:opt-in 后端重算(约 0.1s);关时零开销
	toggleStars() {
		this.setState({ showStars: !this.state.showStars }, () => this.requestAcg(this.genParams()));
	}

	// 振动线开关(opt-in·后端算 Cochrane 5/7/9 → 需重算)
	toggleVibration() {
		this.setState({ showVibration: !this.state.showVibration }, () => this.requestAcg(this.genParams()));
	}

	// 恒星黄道读数切换(后端重算 ayanamsa 度数;''=回归)
	changeAyanamsa(v) {
		this.setState({ ayanamsa: v }, () => {
			this.requestAcg(this.genParams());
			this.refreshPoint();   // 已选点则刷新落点面板恒星列
		});
	}

	changeGeodetic(patch) {
		this.setState(patch, () => this.requestAcg(this.genParams()));
	}

	// 宫尖线开关:opt-in 后端重算(约 0.6s),关时零开销;开时会带上当前宫制
	toggleCuspLines() {
		this.setState({ showCuspLines: !this.state.showCuspLines }, () => this.requestAcg(this.genParams()));
	}

	changeHsys(v) {
		this.setState({ hsys: v }, () => {
			// 宫尖线开着时主图依赖 hsys(后端 _cuspLines 用),必须重算主图
			if (this.state.showCuspLines) this.requestAcg(this.genParams());
			this.refreshPoint();   // 已选点则按新宫制重算落点宫尖
		});
	}

	// 保留键前后值一比,变了就落盘(见文件头 ACG_PAGE_SETTINGS 注)。lines 是数组,每次改都换新引用,引用比较即可。
	componentDidUpdate(prevProps, prevState) {
		if (prevState === this.state) return;
		const patch = {};
		ACG_PAGE_SETTINGS.fields.forEach((k) => { if (prevState[k] !== this.state[k]) patch[k] = this.state[k]; });
		if (Object.keys(patch).length) ACG_PAGE_SETTINGS.save(patch);
		this.keepSpotInView(prevState);
	}

	// 平面图:刚点的(刚搜到的)地方被落点面板盖住时把图挪开一点,面板收起再挪回去;地球仪自己会让
	keepSpotInView(prev) {
		const { pointOpen, clickMarker: m } = this.state;
		if (this.isGlobe() || !this.flat) return;
		if (pointOpen && m && (m !== prev.clickMarker || !prev.pointOpen)) this.flat.show(m.lat, m.lon, { cover: this.cover(), center: !!this.centering });
		else if (!pointOpen && prev.pointOpen) this.flat.unshow();
		this.centering = false;
	}

	componentDidMount() {
		this.unmounted = false;
		this.requestAcg(this.genParams());
		if (this.isGlobe()) this.loadGlobe(true);
		// 图变宽变窄:落点面板盖住多少要重量。切去别的页签(宽成 0):面板先收着,别挂在人家页面上,回来再现
		this.onStage = () => {
			if (this.unmounted || !this.stage) return;
			const away = !this.stage.clientWidth;
			const fit = away ? this.fit : (this.stage.clientWidth < 1140 ? 'tight' : this.stage.clientWidth < 1200 ? 'snug' : '');      // 图多宽:顶栏一行放不放得下、底部说明让不让开角上的钮
			if (away !== this.away || fit !== this.fit || this.state.pointOpen) { this.away = away; this.fit = fit; this.forceUpdate(); }
		};
		this.ro = createDeferredResizeObserver(this.onStage);
		if (this.ro && this.stage) this.ro.observe(this.stage);
	}

	componentWillUnmount() { this.unmounted = true; clearTimeout(this.warmTimer); if (this.ro) this.ro.disconnect(); this.stopCcgPlay(); }

	render() {
		const fields = this.props.fields;
		// 纵向 flex:工具条按内容定高,地图吃剩余空间(宿主 100%,地图自带尺寸观察直接量宿主),任何缩放 / 窗高零常数
		const height = '100%';
		const s = this.state, globe = this.isGlobe(), birth = this.birth(), Globe = s.Globe;
		const dt = fields.date && fields.time ? timeFromFields(fields) : null;   // 日期取日期栏、钟点取时间栏(此前只看日期栏,钟点常显示成 00:00)
		const map = {
			value: s.acgData, fields, height, lines: s.linesSet, mapStyle: s.mapStyle, picked: s.picked, clickMarker: s.clickMarker, onMapClick: this.onMapClick,
			showGeo: s.showGeo, showLS: s.showLS, showAspects: s.showAspects, showPoints: s.showPoints, showMidpoints: s.showMidpoints, showLots: s.showLots, showVibration: s.showVibration, showRelCross: s.showRelCross,
			showZones: s.showZones, zoneWidth: s.zoneWidth, showCrossings: s.showCrossings, showCuspLines: s.showCuspLines, showStars: s.showStars, showStarParans: s.showStarParans, showTreasure: s.showTreasure, showGeodetic: s.showGeodetic,
			climes: s.climes, climesObliquity: s.climesObliquity, showParans: s.paranMode !== 'off', paranAll: s.paranMode === 'all', showLabels: s.showLabels,
		};
		const cover = this.cover(), left = cover ? this.stage.clientWidth - cover : Infinity;      // 落点面板没盖住的那一截有多宽:顶栏按它排
		const clear = { background: 'transparent' };                             // 行星线、图层两个抽屉不压暗后面的图:一边改一边看得见真颜色;点抽屉外仍是收起
		const near = s.pointOpen && s.clickMarker ? nearestLines(s.acgData, s.linesSet, s.clickMarker.lat, s.clickMarker.lon, 5) : [];
		const tool = (label, onClick, active) => <button type="button" className="acg-tool" aria-pressed={!!active} onClick={onClick}>{label}</button>;
		const pick = (label, value, options, onChange) => (
			<XQSelect size="small" className="acg-pick" aria-label={label} value={value} onChange={onChange} dropdownMatchSelectWidth={false}>
				{options.map(([v, cn]) => (<XQSelect.Option key={v} value={v}>{cn}</XQSelect.Option>))}
			</XQSelect>
		);
		const icon = (name, label, onClick, pressed) => <button type="button" className="acg-icon" aria-label={label} title={label} aria-pressed={pressed} onClick={onClick}><XQIcon name={name} /></button>;
		// 「图层与设置」抽屉:设置面板化——每组一张 xq-panel 卡片,行式「标签左·控件右」,
		// 开关用 XQSwitch(一行一个,名字写得全)、互斥项用 XQSegmented(Radio.Group,取 e.target.value)。
		const sec = (title, hint, children) => (
			<XQPanel key={title} style={{ padding: '12px 16px 10px', marginBottom: 14 }}>
				<div style={{ marginBottom: 6 }}>
					<div style={{ fontWeight: 600, fontSize: 14, letterSpacing: '0.02em', display: 'flex', alignItems: 'center', gap: 4 }}><span>{title}</span>{hint ? <Hint>{hint}</Hint> : null}</div>
				</div>
				{children}
			</XQPanel>
		);
		const row = (label, control) => (
			<div key={label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 36, padding: '3px 0' }}>
				<span style={{ fontSize: 13, opacity: 0.82, minWidth: 0 }}>{label}</span>
				<span style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>{control}</span>
			</div>
		);
		const flip = (label, on, onChange) => row(label, <XQSwitch size="small" aria-label={label} checked={on} onChange={onChange} />);
		const seg = (value, opts, onPatch) => (
			<XQSegmented value={value} options={opts} onChange={(e) => onPatch(e.target.value)} />
		);

		return (
			<div className={`horosa-acg-page xq-chart-renderer xq-chart-renderer-locastro${globe ? ' is-globe' : ''}`} onKeyDown={this.onKey}>
				<header className={`acg-bar${this.fit === 'tight' || left < 840 ? ' is-tight' : left < 1000 ? ' is-snug' : ''}`} style={cover ? { paddingRight: cover + 14 } : undefined}>
					<div className="acg-when">
						<DateTimeInfo value={dt} />
						<span className={userNameClass(birth.name) || undefined}>{birth.name || formatPlace(birth.lat, birth.lon, 2)}</span>
					</div>
					<div className="acg-switch" onPointerEnter={() => this.near(true)} onPointerLeave={() => this.near(false)}>
						<XQSegmented name="acg-view" aria-label="地图或地球仪" size="middle" value={globe ? 'globe' : 'flat'} options={[{ value: 'flat', label: '平面图' }, { value: 'globe', label: '地球仪' }]} onChange={(e) => this.setView(e.target.value)} />
					</div>
					<div className="acg-tools">
						{tool('本地空间盘', () => this.setState({ lsDialOpen: !s.lsDialOpen }), s.lsDialOpen)}
						{tool('标注', () => this.toggle('showLabels'), s.showLabels)}
						{pick('投影', s.flatProjection, [['equirect', '等距投影'], ['mercator', '墨卡托']], (v) => this.setFlatProjection(v))}
						{pick('样式', s.mapStyle, Object.keys(STYLES).map((k) => [k, `样式·${STYLES[k].name}`]), (v) => this.setState({ mapStyle: v }))}
						{pick('宫制', s.hsys, HSYS_OPTIONS.map(([v, cn]) => [v, `宫制·${cn}`]), this.changeHsys)}
						<AcgPlaceSearch onGo={this.goPlace} inputRef={this.finder} />
						{tool('行星线', this.openDrawer, s.drawerVisible)}
						{tool('图层', this.openLayers, s.layersOpen)}
						{tool('释义', () => this.setState({ refOpen: true }), s.refOpen)}
					</div>
				</header>
				<div className={`acg-stage${this.fit ? ' is-snug' : ''}`} ref={(el) => { this.stage = el; }} tabIndex={0} role="group" aria-label="占星地图。方向键移动，加号减号缩放，0 看全图，H 回到出生地">
					{s.acgLoading ? <div className="horosa-acg-loading acg-over" role="status">计算中…</div> : null}
					<AcgD3Map {...map} ref={(c) => { this.flat = c; }} projection={globe ? s.flatProjection : s.projection} paused={!s.mapUp} covered={globe && s.globeSettled} onPick={this.pick} coverRight={cover} />
					{!globe && s.picked ? <div className="acg-readout acg-over" style={cover ? { left: `calc(50% - ${cover / 2}px)` } : undefined}><PickedNote body={s.picked} /></div> : null}
					{Globe ? (
						<Globe {...map} ref={(c) => { this.globe = c; }} open={globe} arrive={!s.globeSettled} night={s.globeNight} birth={birth} focus={s.pointOpen ? s.clickMarker : null}
							coverRight={cover} coverInner={s.lsDialOpen ? '.horosa-acg-dial-panel' : ''}
							placement={() => (this.flat ? this.flat.placement() : null)} onPick={this.pick} onUnavailable={this.noGlobe}
							warm={s.warm} onFlat={() => { if (!this.unmounted && !this.state.mapUp) this.setState({ mapUp: true }); }}
							onSettle={(on) => { if (!this.unmounted && on === this.isGlobe()) this.setState({ globeSettled: on, mapUp: !on || !!this.atSwitch }); }} />
					) : (globe && s.globeSettled ? <div className="acg-wait">正在打开地球仪…</div> : null)}
					<div className="acg-viewbar acg-over" style={cover ? { right: cover + 12 } : undefined}>
						{globe ? icon('theme', '昼夜', () => this.toggle('globeNight'), s.globeNight) : null}
						{icon('minus', '缩小', () => this.zoom(1 / 1.35))}
						{icon('plus', '放大', () => this.zoom(1.35))}
						{icon('locastro', '回到出生地', this.goHome)}
						{icon('globe', '看全图', () => { const g = this.view(); if (g) g.whole(); else if (this.flat) this.flat.resetView(); })}
					</div>
					{s.lsDialOpen && s.acgData && s.acgData.planets ? (
						<AcgCompassDial
							planets={s.acgData.planets}
							lineVisible={(pk, field) => s.linesSet.has(`${pk}:${ACG_ANGLE_CONST[field]}`)}   /* 罗盘随行星线选择(与线表 lineChosen 同键形) */
							height={height}
							colors={acgColors(typeof document !== 'undefined' && document.documentElement.getAttribute('data-horosa-appearance') === 'dark')}
							onClose={() => this.setState({ lsDialOpen: false })}
						/>
					) : null}
				</div>

				<XQDrawer data-agent-ok="1"
					title="行星线选择"
					width={540}
					placement="left"
					onClose={this.closeDrawer}
					maskClosable={true}
					maskStyle={clear}
					open={s.drawerVisible}
					style={{ height: 'calc(100% - 0px)', overflow: 'auto', paddingBottom: 53, backgroundColor: 'transparent' }}
				>
					<AstroLinesSelector value={s.lines} onChange={this.changeLines} />
				</XQDrawer>

				<XQDrawer data-agent-ok="1"
					title="图层与设置"
					className="horosa-acg-drawer"
					width={440}
					placement="left"
					onClose={this.closeLayers}
					maskClosable={true}
					maskStyle={clear}
					open={s.layersOpen}
					style={{ height: 'calc(100% - 0px)', overflow: 'auto', paddingBottom: 53, backgroundColor: 'transparent' }}
				>
					{sec('画法', null, (
						<>
							{row('平面投影', seg(s.flatProjection, [
								{ value: 'equirect', label: '等距' }, { value: 'mercator', label: '墨卡托' },
							], (v) => this.setFlatProjection(v)))}
							{row('样式', seg(s.mapStyle, Object.keys(STYLES).map((k) => ({ value: k, label: STYLES[k].name })), (v) => this.setState({ mapStyle: v })))}
							{flip('标注', s.showLabels, () => this.toggle('showLabels'))}
							{flip('昼夜（地球仪）', s.globeNight, () => this.toggle('globeNight'))}
						</>
					))}
					{sec('口径与坐标系', '改这里，图上所有的线都会重算', (
						<>
							{row('投影口径', seg(s.mode, [
								{ value: 'mundo', label: '本体' }, { value: 'zodiac', label: '黄道度' },
							], (v) => this.changeCalc({ mode: v })))}
							{row('观测中心', seg(s.coord, [
								{ value: 'geo', label: '地心' }, { value: 'helio', label: '日心' }, { value: 'topo', label: '站心' },
							], (v) => this.changeCalc({ coord: v })))}
							{row('位置类型', seg(s.posType, [
								{ value: 'apparent', label: '视位置' }, { value: 'true', label: '真位置' }, { value: 'j2000', label: 'J2000' },
							], (v) => this.changeCalc({ posType: v })))}
							{row('地平（升落）', seg(s.horizon, [
								{ value: 'geometric', label: '几何' }, { value: 'apparent', label: '折射−34′' },
							], (v) => this.changeCalc({ horizon: v })))}
							{row('恒星黄道读数', (
								<XQSelect size="small" value={s.ayanamsa} onChange={this.changeAyanamsa} dropdownMatchSelectWidth={false} style={{ width: 176 }}>
									{AYANAMSA_OPTIONS.map(([v, cn]) => (<XQSelect.Option key={v || 'trop'} value={v}>{cn}</XQSelect.Option>))}
								</XQSelect>
							))}
						</>
					))}
					{sec('天体选项', '交点和月孛怎么算；小行星的线在「行星线选择」里勾', (
						<>
							{row('交点', seg(s.nodeType, [
								{ value: 'mean', label: '平交点' }, { value: 'true', label: '真交点' },
							], (v) => this.changeCalc({ nodeType: v })))}
							{/* 这里的「平 / 真」是平均 / 真实月孛,英文档分区 lilith(全站的「平」是另一个意思) */}
							{row('月孛 / Lilith', <span data-horosa-i18n='lilith' style={{ display: 'contents' }}>{seg(s.lilithType, [
								{ value: 'mean', label: '平' }, { value: 'true', label: '真' },
								{ value: 'intp', label: '插值' }, { value: 'body', label: '星体' },
							], (v) => this.changeCalc({ lilithType: v }))}</span>)}
							{row('龙黄道 Draconic', seg(s.draconic, [
								{ value: 'off', label: '关' }, { value: 'mean', label: '平交点' }, { value: 'true', label: '真交点' },
							], (v) => this.changeCalc({ draconic: v })))}
							{row('谐波 Harmonic', (
								<XQSelect size="small" value={s.harmonic} onChange={(v) => this.changeCalc({ harmonic: v })} dropdownMatchSelectWidth={false} style={{ width: 90 }}>
									{[1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 16].map((h) => (<XQSelect.Option key={h} value={h}>{h === 1 ? '关' : 'H' + h}</XQSelect.Option>))}
								</XQSelect>
							))}
						</>
					))}
					{sec('参考与本地空间', null, (
						<>
							{flip('地理参考线', s.showGeo, () => this.toggle('showGeo'))}
							{flip('本地空间线', s.showLS, () => this.toggle('showLS'))}
							{s.showLS ? row('空间线画法', seg(s.lsMode, [
								{ value: 'great', label: '大圆' }, { value: 'rhumb', label: '等角航线' },
							], (v) => this.changeCalc({ lsMode: v }))) : null}
							{flip('本地空间盘', s.lsDialOpen, () => this.setState({ lsDialOpen: !s.lsDialOpen }))}
							{row('行星交映 Parans', seg(s.paranMode, [
								{ value: 'off', label: '关' }, { value: 'lum', label: '日月' }, { value: 'all', label: '全部' },
							], (v) => this.setState({ paranMode: v }, this.syncSnapshotUi)))}
							{flip('影响带', s.showZones, () => this.toggle('showZones'))}
							{s.showZones ? row('带宽', (
								<span style={{ display: 'flex', alignItems: 'center', gap: 8, width: 200 }}>
									<XQSlider min={150} max={800} step={50} value={s.zoneWidth} onChange={(v) => this.setState({ zoneWidth: v })} style={{ flex: 1 }} />
									<span style={{ fontSize: 12, opacity: 0.7, minWidth: 44 }}>{`${s.zoneWidth} 英里`}</span>
								</span>
							)) : null}
						</>
					))}
					{sec('衍生线型', '只画已经勾了主线的行星', (
						<>
							{flip('相位线 60/90/120/45/135', s.showAspects, () => this.toggle('showAspects'))}
							{flip('东西点·星下点·映点', s.showPoints, () => this.toggle('showPoints'))}
							{flip('线交叉点', s.showCrossings, () => this.toggle('showCrossings'))}
							{flip('十二宫尖线', s.showCuspLines, this.toggleCuspLines)}
							{flip('振动线 5/7/9', s.showVibration, this.toggleVibration)}
							{flip('中点线', s.showMidpoints, () => this.toggle('showMidpoints'))}
							{s.showMidpoints ? row('中点口径', seg(s.midpointMode, [
								{ value: 'zodiac', label: '黄经' }, { value: 'mundo', label: '赤经' },
							], (v) => this.changeCalc({ midpointMode: v }))) : null}
							{flip('福点 / 精神点', s.showLots, () => this.toggle('showLots'))}
							{s.showLots ? row('自定义点 A+B−C', (
								<XQSelect size="small" value={s.lotsCustom || ''} onChange={(v) => this.changeCalc({ lotsCustom: v })} dropdownMatchSelectWidth={false} style={{ width: 176 }}>
									<XQSelect.Option value="">无</XQSelect.Option>
									<XQSelect.Option value="asc,venus,sun,sect">爱欲(ASC+♀−☉)</XQSelect.Option>
									<XQSelect.Option value="asc,mars,sun,sect">勇气(ASC+♂−☉)</XQSelect.Option>
									<XQSelect.Option value="asc,jupiter,saturn">信誉(ASC+♃−♄)</XQSelect.Option>
									<XQSelect.Option value="asc,mc,sun">名望(ASC+MC−☉)</XQSelect.Option>
								</XQSelect>
							)) : null}
						</>
					))}
					{sec('固定星与寻宝图', null, (
						<>
							{flip('固定星线(18 亮星)', s.showStars, this.toggleStars)}
							{s.showStars ? flip('星曜交映纬线', s.showStarParans, this.toggleStarParans) : null}
							{flip('寻宝图评分热力', s.showTreasure, () => this.toggle('showTreasure'))}
						</>
					))}
					{sec('日食与气候带', '日食路径取离出生最近的一次；气候带按一年里最长的白天推纬度', (
						<>
							{row('日食路径', seg(s.eclipse, [
								{ value: 'off', label: '关' }, { value: 'prenatal', label: '生前' }, { value: 'postnatal', label: '生后' },
							], (v) => this.changeCalc({ eclipse: v })))}
							{s.eclipse !== 'off' ? row('食型', seg(s.eclipseFilter, [
								{ value: 'any', label: '任何日食' }, { value: 'central', label: '只找中心食' },
							], (v) => this.changeCalc({ eclipseFilter: v }))) : null}
							{row('气候带', seg(s.climes, [
								{ value: 'off', label: '关' }, { value: 'klimata', label: '七带' }, { value: 'parallels', label: '纬圈' },
							], (v) => this.setState({ climes: v }, this.syncSnapshotUi)))}
							{s.climes !== 'off' ? row('黄赤交角', seg(s.climesObliquity, [
								{ value: 'date', label: '改进' }, { value: 'ptolemy', label: '经典' },
							], (v) => this.setState({ climesObliquity: v }, this.syncSnapshotUi))) : null}
						</>
					))}
					{sec('地理等价', '把黄道度数直接对应到地理经度，与时刻无关', (
						<>
							{flip('地理等价线', s.showGeodetic, () => this.toggle('showGeodetic'))}
							{s.showGeodetic ? row('流派', seg(s.geodetic, [
								{ value: 'sepharial', label: '塞法里尔' }, { value: 'mcrae', label: '麦克雷' }, { value: 'johndro', label: '约翰德罗' },
							], (v) => this.changeGeodetic({ geodetic: v }))) : null}
							{s.showGeodetic ? row('取数', seg(s.geodeticVar, [
								{ value: 'longitude', label: '黄经法' }, { value: 'ra', label: '赤经法' },
							], (v) => this.changeGeodetic({ geodeticVar: v }))) : null}
							{s.showGeodetic ? row('白羊 0° 子午线', (
								<Input size="small" value={s.geodeticZero} placeholder="流派缺省(东经度)" style={{ width: 220 }}
									onChange={(e) => this.setState({ geodeticZero: e.target.value })}
									onBlur={() => this.changeGeodetic({})} />
							)) : null}
						</>
					))}
					{sec('落点分析', '点地图上任意一处，看那里靠近哪些线；离线多远算靠近由容许度定', (
						<>
							{row('宫制', (
								<XQSelect size="small" value={s.hsys} onChange={this.changeHsys} dropdownMatchSelectWidth={false} style={{ width: 176 }}>
									{HSYS_OPTIONS.map(([v, cn]) => (<XQSelect.Option key={v} value={v}>{cn}</XQSelect.Option>))}
								</XQSelect>
							))}
							{row('容许度', (
							<span style={{ display: 'flex', alignItems: 'center', gap: 8, width: 180 }}>
								<XQSlider min={0.5} max={6} step={0.5} value={s.orb} onChange={(v) => this.setState({ orb: v })}
									onAfterChange={() => this.refreshPoint()}   /* 改容许度即重算已选落点(与宫制/恒星读数同律);面板收着就不弹出来 */
									style={{ flex: 1 }} />
								<span style={{ fontSize: 12, opacity: 0.7, minWidth: 28 }}>{s.orb}°</span>
							</span>
						))}
						</>
					))}
					{sec('时间地图 CCG / 世运', '换成某一天的行星线；清掉日期就回到出生时', (
						<>
							{row('目标日期', (
								<XQDatePicker size="small" value={s.ccgDate} placeholder="选择日期" allowClear
									onChange={(m) => this.changeCcg({ ccgDate: m })} style={{ width: 176 }} />
							))}
							{s.ccgDate ? row('推运口径', seg(s.ccgMix, [
								{ value: 'mixed', label: '混合' }, { value: 'transit', label: '全行运' }, { value: 'progressed', label: '全二推' },
							], (v) => this.changeCcg({ ccgMix: v }))) : null}
							{s.ccgDate ? row('时间轴', (
								<XQButton size="small" onClick={this.toggleCcgPlay}>{s.ccgPlay ? <><XQIcon name="pause" /> 暂停</> : <><XQIcon name="play" /> 播放(每月步进)</>}</XQButton>
							)) : null}
							{row('世运事件', (
								<XQSelect size="small" value="" onChange={this.pickMundane} dropdownMatchSelectWidth={false} style={{ width: 176 }}>
									<XQSelect.Option value="">选择事件…</XQSelect.Option>
									{MUNDANE_EVENTS.map(([v, cn]) => (<XQSelect.Option key={v} value={v}>{cn}</XQSelect.Option>))}
								</XQSelect>
							))}
						</>
					))}
					{sec('关系盘', 'B 盘的时刻和地点不填，就跟 A 盘一样', (
						<>
							{row('模式', seg(s.relMode, [
								{ value: '', label: '关' }, { value: 'davison', label: '戴维森' }, { value: 'composite', label: '中点合盘' }, { value: 'synastry', label: '叠加' },
							], (v) => this.changeRel({ relMode: v })))}
							{s.relMode ? row('B 盘生日', (
								<XQDatePicker size="small" value={s.relDate} placeholder="选择日期" allowClear
									onChange={(m) => this.changeRel({ relDate: m })} style={{ width: 176 }} />
							)) : null}
							{s.relMode ? row('B 盘时刻', (
								<Input size="small" value={s.relTime} placeholder="HH:mm:ss" style={{ width: 120 }}
									onChange={(e) => this.setState({ relTime: e.target.value })}
									onBlur={() => this.requestAcg(this.genParams())} />
							)) : null}
							{s.relMode ? row('B 盘经纬', (
								<Input size="small" value={s.relPos} placeholder="如 40n43 74w00" style={{ width: 176 }}
									onChange={(e) => this.setState({ relPos: e.target.value })}
									onBlur={() => this.requestAcg(this.genParams())} />
							)) : null}
							{s.relMode ? row('B 盘时区', (
								<Input size="small" value={s.relZone} placeholder="留空=按 B 盘经纬推断" title="格式 +HH:MM(如 -05:00)；留空则按 B 盘经纬与生日推断(含夏令时)，无经纬时随 A 盘" style={{ width: 176 }}
									onChange={(e) => this.setState({ relZone: e.target.value })}
									onBlur={() => this.requestAcg(this.genParams())} />
							)) : null}
							{s.relMode === 'synastry' ? flip('关系交叉 / 派状', s.showRelCross, () => this.setState({ showRelCross: !s.showRelCross })) : null}
						</>
					))}
				</XQDrawer>

				<AcgPointPanel
					open={s.pointOpen && !this.away}
					loading={s.pointLoading}
					failed={s.pointFailed}
					report={s.pointReport}
					place={s.clickMarker}
					near={near}
					lines={s.linesSet}
					picked={s.picked}
					onPick={this.pick}
					onGlobe={globe}
					onSky={this.seeSky}
					onClose={this.closePoint}
				/>
				<AcgReferencePanel
					open={s.refOpen}
					activeLines={Array.from(s.linesSet)}
					planets={s.acgData && s.acgData.planets}
					onGlobe={globe}
					onClose={() => this.setState({ refOpen: false })}
				/>
			</div>
		);
	}
}

export default AstroAcg;
