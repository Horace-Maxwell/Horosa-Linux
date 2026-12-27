// 天文馆 · 图层表、一键搭配与跨会话保留的显示设置(时刻、地点、选中与视线是看的过程,不保留)。
import { definePageSettings } from '../../../utils/pageSettingsStore';

export const LAYER_GROUPS = [
	{ id: 'sky', title: '天空', layers: [['atmosphere', '大气与天光', true], ['ground', '地面', true], ['milkyWay', '银河', true], ['photos', '星云星系照片', true]] },
	{ id: 'things', title: '星与天体', layers: [['stars', '恒星', true], ['starNames', '恒星的名字', true], ['bodies', '太阳系', true], ['minorPlanets', '小行星', false], ['comets', '彗星', true], ['dso', '星云星系', true], ['surfaceNames', '月面与行星地名', true], ['planetTrails', '行星轨迹', false], ['analemma', '日行迹', false]] },
	{ id: 'chart', title: '占星', layers: [['zodiacSectors', '黄道十二宫', true], ['houses', '宫位', true], ['signDegrees', '星座度数', true], ['nodes', '月亮交点', true]] },
	{ id: 'west', title: '西方星座', layers: [['constellationLines', '星座连线', true], ['constellationNames', '星座的名字', true], ['figures', '星座图画', false], ['constellationBounds', '星座边界', false]] },
	{ id: 'east', title: '中国星官', layers: [['xingguan', '全部星官', false], ['su28', '二十八宿', true], ['su28Sectors', '宿区间', true], ['threeEnclosures', '三垣', false], ['beidou', '北斗', true]] },
	{ id: 'rings', title: '圈与点', layers: [['horizon', '地平圈', true], ['meridian', '子午圈', true], ['equator', '天赤道', true], ['ecliptic', '黄道', true], ['galacticEquator', '银道', false], ['poles', '天极与天顶', true], ['eclipticPoles', '黄极', false], ['galacticPoles', '银极', false], ['precessionCircle', '岁差圈', false]] },
	{ id: 'grids', title: '坐标网格', layers: [['horizontalGrid', '地平网格', false], ['equatorialGrid', '赤道网格', false], ['eclipticGrid', '黄道网格', false], ['su28Grid', '宿度网格', false], ['galacticGrid', '银道网格', false], ['coordLabels', '坐标数字', false]] },
	{ id: 'scales', title: '圈上刻度', layers: [['azimuthScale', '方位刻度', false], ['altitudeScale', '高度刻度', false], ['raHourScale', '赤经时标', false], ['eclipticDegreeScale', '黄道度标', false], ['galacticScale', '银道度标', false]] },
];
export const DEFAULT_LAYERS = LAYER_GROUPS.reduce((m, g)=>{ g.layers.forEach(([k, , on])=>{ m[k] = on; }); return m; }, {});

const only = (...on)=>Object.keys(DEFAULT_LAYERS).reduce((m, k)=>{ m[k] = on.indexOf(k) >= 0; return m; }, {});
const BASE = ['atmosphere', 'ground', 'milkyWay', 'photos', 'stars', 'bodies', 'comets', 'surfaceNames', 'horizon'];
// 一键搭配:每一种是一套完整的图层开关
export const PRESETS = [
	{ id: 'astro', title: '占星', layers: DEFAULT_LAYERS },
	{ id: 'night', title: '肉眼星空', layers: only(...BASE, 'starNames', 'dso', 'constellationLines', 'constellationNames', 'equator', 'ecliptic') },
	{ id: 'west', title: '西方星座', layers: only(...BASE, 'starNames', 'constellationLines', 'constellationNames', 'constellationBounds', 'figures', 'ecliptic') },
	{ id: 'east', title: '中国星官', layers: only(...BASE, 'starNames', 'xingguan', 'su28', 'threeEnclosures', 'beidou', 'su28Sectors', 'equator') },
	{ id: 'chart', title: '坐标星图', layers: only('ground', 'photos', 'stars', 'starNames', 'bodies', 'comets', 'surfaceNames', 'dso', 'constellationLines', 'horizon', 'meridian', 'equator', 'ecliptic', 'galacticEquator', 'equatorialGrid', 'azimuthScale', 'altitudeScale', 'raHourScale', 'eclipticDegreeScale', 'galacticScale', 'coordLabels', 'poles', 'eclipticPoles', 'galacticPoles', 'zodiacSectors', 'signDegrees') },
	{ id: 'plain', title: '只看星', layers: only('atmosphere', 'ground', 'milkyWay', 'photos', 'stars', 'bodies', 'comets') },
];
export const presetOf = (layers)=>{ const hit = PRESETS.find((p)=>Object.keys(DEFAULT_LAYERS).every((k)=>!!layers[k] === !!p.layers[k])); return hit ? hit.id : ''; };

export const STAR_LIMIT_MIN = 2, STAR_LIMIT_MAX = 8;
const LAYER_KEYS = Object.keys(DEFAULT_LAYERS).reduce((m, k)=>{ m[k] = { def: DEFAULT_LAYERS[k] }; return m; }, {});
export const PLANETARIUM_PAGE_SETTINGS = definePageSettings('horosa.planetarium.settings.v1', {
	on: { type: 'map', keys: LAYER_KEYS },
	starLimit: { def: 6, type: 'number', min: STAR_LIMIT_MIN, max: STAR_LIMIT_MAX },
	viewMode: { def: 'ground', oneOf: ['ground', 'orbit'] },
	mount: { def: 'horizon', oneOf: ['horizon', 'equator'] },
	bigDiscs: { def: true },
});

// 以前的版本把图层存在 layers 里,名字大多相同:用户当时亲手改过的那几项带过来,没动过的按现在的默认
const BEFORE = { atmosphere: true, ground: true, bodies: true, horizon: true, equator: true, ecliptic: true, zodiacSectors: true, houses: true, su28: true, su28Sectors: true, beidou: true, threeEnclosures: false, galacticEquator: false, constellationBounds: false, horizontalGrid: false, equatorialGrid: false, eclipticGrid: false, su28Grid: false, coordLabels: false, precessionCircle: false, analemma: false, xingguan: false, planetTrails: false, celestialPoles: true, eclipticPoles: false, galacticPoles: false, azimuthScale: false, altitudeScale: false, raHourScale: false, eclipticDegreeScale: false };
const RENAMED = { celestialPoles: 'poles' };
const EARLIER = definePageSettings('horosa.planetarium.settings.v1', { layers: { type: 'map', sparse: true, keys: Object.keys(BEFORE).reduce((m, k)=>{ m[k] = { def: BEFORE[k] }; return m; }, {}) }, magLimit: { def: 4, type: 'number', min: 1, max: 6.5 } });
export function loadPlanetariumSettings(){
	const now = PLANETARIUM_PAGE_SETTINGS.load();
	if(PLANETARIUM_PAGE_SETTINGS.loadSaved().on){ return now; }
	const was = EARLIER.loadSaved(), old = was.layers || {}, changed = Object.keys(old).filter((k)=>old[k] !== BEFORE[k]);
	changed.forEach((k)=>{ now.on[RENAMED[k] || k] = old[k]; });
	// 「星等上限」改过的(出厂值 4)带进现在的「画到多暗的星」;要赶在存回之前:一存回,旧键就没了
	const limit = Number.isFinite(was.magLimit) && was.magLimit !== 4 ? Math.min(STAR_LIMIT_MAX, Math.max(STAR_LIMIT_MIN, was.magLimit)) : null;
	if(limit !== null){ now.starLimit = limit; }
	if(changed.length || limit !== null){ PLANETARIUM_PAGE_SETTINGS.save({ on: now.on, ...(limit !== null ? { starLimit: limit } : {}) }); }
	return now;
}

// 流速档位(每秒走多少天);0 = 停。正反对称
export const SPEEDS = [
	[1 / 86400, '实际速度'], [60 / 86400, '每秒 1 分钟'], [360 / 86400, '每秒 6 分钟'], [1000 / 86400, '每秒 17 分钟'], [3600 / 86400, '每秒 1 小时'], [10000 / 86400, '每秒 3 小时'], [1, '每秒 1 天'], [7, '每秒 1 周'], [30, '每秒 1 个月'], [365, '每秒 1 年'],
];
export function speedAt(level){ const i = Math.abs(level); return i ? SPEEDS[Math.min(SPEEDS.length, i) - 1][0] * Math.sign(level) : 0; }
export function speedText(level){ const i = Math.abs(level); return i ? SPEEDS[Math.min(SPEEDS.length, i) - 1][1] : '已停'; }
