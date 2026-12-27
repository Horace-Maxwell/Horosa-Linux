// 3D 星盘 · 浑天仪(二维画布天球):图层表、一键搭配、播放档位与保存的显示设置。
import { definePageSettings } from '../../../utils/pageSettingsStore';

// 图层:键 = 存档键,label = 开关名,on = 缺省,note = 悬停说明
export const LAYER_GROUPS = [
	{ title: '星与点', rows: [
		{ key: 'stars', label: '恒星', on: true }, { key: 'milky', label: '银河', on: true },
		{ key: 'points', label: '交点与虚点', on: true, note: '南北交、福点、紫气、月孛与希腊点，画哪几个照命盘「行星」「希腊点」里的勾选' },
		{ key: 'aspects', label: '相位线', on: true }, { key: 'earth', label: '地球', on: true, note: '球心的小地球：真实海岸线与昼夜' },
		{ key: 'subPoints', label: '星下点', on: true, note: '每颗星此刻正照在地球上的哪一点' },
		{ key: 'minor', label: '小行星', on: false, note: '谷神、智神、婚神、灶神' }, { key: 'dso', label: '星云星团', on: false },
	] },
	{ title: '圈与带', rows: [
		{ key: 'zodiac', label: '黄道带', on: true }, { key: 'houses', label: '十二宫', on: true },
		{ key: 'horizon', label: '地平环', on: true }, { key: 'equator', label: '天赤道', on: true },
		{ key: 'meridian', label: '子午圈', on: true }, { key: 'vertical', label: '卯酉圈', on: false },
		{ key: 'poles', label: '天极与天顶', on: true }, { key: 'axis', label: '自转轴', on: true },
		{ key: 'galactic', label: '银道', on: false }, { key: 'precession', label: '岁差圈', on: false, note: '天极绕黄极走的圈，约两万五千八百年一周' },
	] },
	{ title: '中国星官', rows: [
		{ key: 'mansions', label: '二十八宿带', on: true }, { key: 'mansionLines', label: '宿连线', on: true },
		{ key: 'virtualMansions', label: '摇光起宿', on: false, note: '改用斗柄（摇光）定宿起点的古法' }, { key: 'dipper', label: '北斗指极', on: true },
		{ key: 'walls', label: '三垣', on: true }, { key: 'asterisms', label: '全部星官', on: false },
	] },
	{ title: '西方星座', rows: [
		{ key: 'figures', label: '星座连线', on: false }, { key: 'bounds', label: '星座边界', on: false },
	] },
	{ title: '名字与刻度', rows: [
		{ key: 'starNames', label: '星名', on: true }, { key: 'ringNames', label: '圈名', on: true },
		{ key: 'degrees', label: '行星度数', on: true, note: '行星、四轴名牌上的星座度数与逆行记号' }, { key: 'aspectMarks', label: '相位符号', on: true },
		{ key: 'ticks', label: '逐度刻度', on: true }, { key: 'numbers', label: '刻度数字', on: true },
	] },
	{ title: '经纬网', rows: [
		{ key: 'gridEcliptic', label: '黄经黄纬', on: false }, { key: 'gridEquator', label: '赤经赤纬', on: false },
		{ key: 'gridHorizon', label: '方位高度', on: false }, { key: 'gridMansion', label: '宿度', on: false },
		{ key: 'gridGalactic', label: '银经银纬', on: false },
	] },
	{ title: '轨迹', rows: [
		{ key: 'trail', label: '选中那颗的路', on: false, note: '前后各半年里它在星空走过的路' }, { key: 'analemma', label: '日行迹', on: false, note: '一年里每天同一钟点，太阳在哪' },
	] },
	{ title: '抬头看', rows: [
		{ key: 'air', label: '天光', on: true }, { key: 'land', label: '远山', on: true },
	] },
];
export const LAYER_ROWS = LAYER_GROUPS.reduce((all, g)=>all.concat(g.rows), []);
export const LAYER_DEFAULTS = LAYER_ROWS.reduce((m, r)=>{ m[r.key] = r.on; return m; }, {});

// 一键搭配:on = 只开这几层;null = 缺省全套
export const LAYER_SETS = [
	{ key: 'full', label: '全套', on: null },
	{ key: 'chart', label: '只看盘', on: 'points aspects zodiac houses horizon equator meridian axis ringNames degrees aspectMarks ticks numbers' },
	{ key: 'naked', label: '肉眼星空', on: 'stars milky dso starNames figures air land horizon' },
	{ key: 'chinese', label: '中国星官', on: 'stars milky horizon equator poles mansions mansionLines dipper walls asterisms starNames ringNames ticks numbers air land' },
	{ key: 'western', label: '西方星座', on: 'stars milky horizon zodiac figures bounds starNames ringNames air land' },
	{ key: 'atlas', label: '坐标星图', on: 'stars points zodiac equator meridian galactic poles starNames mansionLines ticks numbers ringNames gridEquator gridEcliptic horizon degrees' },
];
export function layersOfSet(key){
	const s = LAYER_SETS.find((x)=>x.key === key);
	if(!s || !s.on){ return { ...LAYER_DEFAULTS }; }
	const on = new Set(s.on.split(' '));
	return LAYER_ROWS.reduce((m, r)=>{ m[r.key] = on.has(r.key); return m; }, {});
}
export function setOfLayers(layers){
	const hit = LAYER_SETS.find((s)=>{ const want = layersOfSet(s.key); return LAYER_ROWS.every((r)=>!!layers[r.key] === want[r.key]); });
	return hit ? hit.key : null;
}

// 播放快慢:屏幕上一秒 = 天上多少小时
export const SPEEDS = [
	{ key: 'real', label: '实际快慢', hours: 1 / 3600 }, { key: 'minute', label: '一秒一分钟', hours: 1 / 60 }, { key: 'six', label: '一秒六分钟', hours: 0.1 },
	{ key: 'half', label: '一秒半小时', hours: 0.5 }, { key: 'two', label: '一秒两小时', hours: 2 }, { key: 'day', label: '一秒一天', hours: 24 },
	{ key: 'week', label: '一秒一周', hours: 168 }, { key: 'month', label: '一秒一月', hours: 730.5 }, { key: 'year', label: '一秒一年', hours: 8766 },
];
export const speedHours = (key)=>(SPEEDS.find((s)=>s.key === key) || SPEEDS[3]).hours;
// 进一步 / 退一步走多少
export const STEPS = [
	{ key: 'four', label: '四分钟', hours: 4 / 60 }, { key: 'ten', label: '十分钟', hours: 1 / 6 }, { key: 'hour', label: '一小时', hours: 1 }, { key: 'day', label: '一天', hours: 24 },
	{ key: 'sidereal', label: '一恒星日', hours: 23.9344696 }, { key: 'week', label: '一周', hours: 168 }, { key: 'month', label: '一个月', months: 1 }, { key: 'year', label: '一年', months: 12 },
];
export const stepOf = (key)=>STEPS.find((s)=>s.key === key) || STEPS[2];

export const VIEWS = [{ value: 'globe', label: '天外看' }, { value: 'dome', label: '抬头看' }];
export const UPS = [{ value: 'zenith', label: '头顶' }, { value: 'pole', label: '北天极' }, { value: 'ecliptic', label: '黄极' }];
export const BACKDROPS = [{ value: 'night', label: '夜蓝' }, { value: 'warm', label: '暖黑' }, { value: 'theme', label: '随主题' }];
export const SPREADS = [{ value: 'far', label: '按远近' }, { value: 'even', label: '等距摆' }];
export const HOUSE_LABELS = [{ value: 'name', label: '命财兄' }, { value: 'number', label: '数字' }];
export const BODY_COLORS = [{ value: 'element', label: '按五行' }, { value: 'own', label: '本色' }, { value: 'sign', label: '随星座' }];

export const COLOR_KEYS = [
	{ key: 'back', label: '背景' }, { key: 'line', label: '线条' }, { key: 'text', label: '文字' }, { key: 'glow', label: '日晕' }, { key: 'star', label: '恒星' },
];
const color = { def: '', maxLen: 9 };

export const SLIDERS = [
	{ key: 'textSize', label: '字的大小', min: 0.8, max: 1.5, step: 0.05, fmt: (v)=>`${Math.round(v * 100)}%` },
	{ key: 'bodySize', label: '行星大小', min: 0.6, max: 2, step: 0.05, fmt: (v)=>`${Math.round(v * 100)}%` },
	{ key: 'starLimit', label: '恒星画到几等', min: 2, max: 6.5, step: 0.1, fmt: (v)=>v.toFixed(1) },
	{ key: 'starSize', label: '恒星大小', min: 0.5, max: 2.5, step: 0.05, fmt: (v)=>`${Math.round(v * 100)}%` },
	{ key: 'starLight', label: '恒星亮度', min: 0.2, max: 1.6, step: 0.05, fmt: (v)=>`${Math.round(v * 100)}%` },
	{ key: 'starShell', label: '恒星远近', min: 1, max: 1.35, step: 0.01, fmt: (v)=>`${v.toFixed(2)}` },
	{ key: 'glow', label: '日晕亮度', min: 0, max: 2, step: 0.05, fmt: (v)=>`${Math.round(v * 100)}%` },
];

export const SKYBALL_PAGE_SETTINGS = definePageSettings('horosa.astro3d.skyball.v1', {
	layers: { type: 'map', keys: LAYER_ROWS.reduce((m, r)=>{ m[r.key] = { def: r.on }; return m; }, {}) },
	view: { def: 'globe', oneOf: VIEWS.map((x)=>x.value) },
	up: { def: 'zenith', oneOf: UPS.map((x)=>x.value) },
	spin: { def: false },
	spread: { def: 'far', oneOf: SPREADS.map((x)=>x.value) },
	backdrop: { def: 'night', oneOf: BACKDROPS.map((x)=>x.value) },
	houseLabel: { def: 'name', oneOf: HOUSE_LABELS.map((x)=>x.value) },
	bodyColor: { def: 'own', oneOf: BODY_COLORS.map((x)=>x.value) },
	chartOrbs: { def: true },
	orb: { def: 6, min: 1, max: 10 },
	speed: { def: 'half', oneOf: SPEEDS.map((x)=>x.key) },
	step: { def: 'hour', oneOf: STEPS.map((x)=>x.key) },
	textSize: { def: 1, min: 0.8, max: 1.5 },
	bodySize: { def: 1, min: 0.6, max: 2 },
	starLimit: { def: 5.2, min: 2, max: 6.5 },
	starSize: { def: 1, min: 0.5, max: 2.5 },
	starLight: { def: 1, min: 0.2, max: 1.6 },
	starShell: { def: 1, min: 1, max: 1.35 },
	glow: { def: 1, min: 0, max: 2 },
	colors: { type: 'map', keys: COLOR_KEYS.reduce((m, c)=>{ m[c.key] = { ...color }; return m; }, {}) },
});
