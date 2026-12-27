// 3D 星盘 · 场景常量与显示选项的缺省 / 迁移
// 从 Astro3D.js 按职责拆出(门面保留原导入路径与对外导出;读源码的检查读「子模块 + 门面」全集,见 scripts/source-sets.json)。
import * as THREE from 'three';

// 补间共用 Y 轴(黄道北极方向);setFromAxisAngle 不修改轴向量,可安全共享
export const Y_AXIS = new THREE.Vector3(0, 1, 0);

export const ChartOptKey = 'chart3dOpt';
// 相机与球心距离是「半径倍数」:与画布尺寸、缩放档无关,取景处处一致
export const CAM_DIST_RATIO_DEFAULT = 3.25;
export const CAM_DIST_RATIO_MIN = 0.4;

// 光照两档:滑杆上限 = 缺省 = 满亮,往下拖渐暗
export const SUN_INTENSITY_DEFAULT = 6.5;
export const AMBIENT_INTENSITY_DEFAULT = 0.3;

// 外圈黄道盘的几处半径(天球半径的倍数):度数刻度内沿、盘内沿、盘外沿、四轴伸出、恒星壳
export const RING = { tick: 1.06, inner: 1.1, outer: 1.25, axis: 1.32, star: 1.4, earth: 0.17 };

export const LOOK_VERSION = 4;

// 两种画法:简洁(细线、宫位、黄道圈与星体)与浑天仪(玻璃球、黄铜盘、星空、地球)
export const STYLE_PLAIN = 'plain';
export const STYLE_ARMILLARY = 'armillary';
export const STYLE_OPTIONS = [{ value: STYLE_PLAIN, label: '简洁' }, { value: STYLE_ARMILLARY, label: '浑天仪' }];
const ringOfPlain = { tick: 1.026, inner: 1, outer: 1.15, axis: 1.2 };
export function ringOf(style){ return style === STYLE_ARMILLARY ? RING : ringOfPlain; }

// 随画法走的开关与缺省:切画法时各记各的,切回来还是上次的样子
const STYLE_DEFAULTS = {
	[STYLE_PLAIN]: { '经纬网': false, '地平圈': false, '赤道圈': true, '隐藏地球': true, '隐藏28宿距星': false, '隐藏北极和北斗': false, '隐藏其它恒星': true, '摄像机与球心距离': 2.95 },
	[STYLE_ARMILLARY]: { '经纬网': false, '地平圈': true, '赤道圈': true, '隐藏地球': false, '隐藏28宿距星': false, '隐藏北极和北斗': false, '隐藏其它恒星': false, '摄像机与球心距离': CAM_DIST_RATIO_DEFAULT },
};
// 没选过画法的先出浑天仪;选过的照选的
export function styleOf(opt){ return opt && opt['样式'] === STYLE_PLAIN ? STYLE_PLAIN : STYLE_ARMILLARY; }

/** 换画法:当前画法的开关存起来,换上另一画法上次的(没有就用它的缺省) */
export function switchStyle(opt, style){
	const now = styleOf(opt), next = style === STYLE_ARMILLARY ? STYLE_ARMILLARY : STYLE_PLAIN;
	if(now === next){ return opt; }
	const kept = { ...(opt['画法存档'] || {}) };
	kept[now] = {};
	Object.keys(STYLE_DEFAULTS[now]).forEach((k)=>{ kept[now][k] = opt[k]; });
	return { ...opt, ...STYLE_DEFAULTS[next], ...(kept[next] || {}), '样式': next, '画法存档': kept };
}

/** 本机存着的画法(引擎还没起来时,页头的切换按它显示) */
export function savedStyle(){
	try{ return styleOf(JSON.parse(localStorage.getItem(ChartOptKey) || 'null')); }catch(e){ return STYLE_ARMILLARY; }
}

/** 显示选项缺省。颜色为 null = 跟主题;经度为 null = 与平面盘同向(上升在左、天顶在上) */
export function defaultChartOpt(style = STYLE_PLAIN){
	return {
		look: LOOK_VERSION,
		'样式': style,
		'画法存档': null,
		'黄道盘': true,
		'经纬网': true,
		'宫位线': true,
		'地平圈': true,
		'赤道圈': true,
		'子午圈': false,
		'卯酉圈': false,
		'天顶朝上': false,
		'星名': false,
		'地球自转轴': false,
		'隐藏地球': false,
		'隐藏地球附近星体': true,
		'星盘背景': null,
		'天球线条颜色': null,
		'文本颜色': null,
		'太阳光颜色': '#ffffff',
		'太阳光强度': SUN_INTENSITY_DEFAULT,
		'环境光颜色': '#ffffff',
		'环境光强度': AMBIENT_INTENSITY_DEFAULT,
		'恒星距离行星圈': 50,
		'恒星半径': 1.5,
		'使用虚拟28宿': false,
		'隐藏28宿距星': false,
		'隐藏北极和北斗': false,
		'隐藏其它恒星': false,
		'显示斗柄连线': false,
		'摄像机视野': 45,
		'摄像机旋转': false,
		'摄像机天球经度': null,
		'摄像机天球纬度': 34,
		'摄像机与球心距离': CAM_DIST_RATIO_DEFAULT,
		...STYLE_DEFAULTS[style],
	};
}

/** 存量选项 → 现行选项:旧版的缺省配色 / 机位不算用户的选择,换成新缺省;用户改过的保留;已取消的项丢掉 */
export function migrateChartOpt(saved){
	const next = defaultChartOpt(styleOf(saved));
	if(!saved || typeof saved !== 'object'){ return next; }
	const styled = saved['样式'] !== undefined && saved.look === LOOK_VERSION;   // 没选过画法、或画法的缺省换过版:随画法走的开关一律用缺省
	const old = !(Number(saved.look) >= 2);
	const isHex = (v, hex)=>toHexString(v) === hex;
	Object.keys(next).forEach((k)=>{
		if(k === 'look' || k === '样式' || (k === '画法存档' && !styled) || saved[k] === undefined || (!styled && STYLE_DEFAULTS[STYLE_PLAIN][k] !== undefined)){ return; }
		const v = saved[k];
		if(old){
			if(k === '星盘背景' && isHex(v, '#000000')){ return; }
			if(k === '天球线条颜色' && isHex(v, '#ff0000')){ return; }
			if(k === '文本颜色' && isHex(v, '#ffffff')){ return; }
			if(k === '摄像机天球经度' && Number(v) === 0 && Number(saved['摄像机天球纬度']) === 45){ return; }
			if(k === '摄像机天球纬度' && Number(v) === 45){ return; }
			if(k === '摄像机与球心距离' && (!(Number(v) <= 30) || Math.abs(Number(v) - 3.5) < 1e-6)){ return; }
		}
		next[k] = typeof next[k] === 'boolean' ? !!v : v;
	});
	return next;
}

/** 取色器值('#rrggbb' 字符串 / 数值)→ '#rrggbb' */
export function toHexString(v){
	if(typeof v === 'number' && Number.isFinite(v)){ return `#${v.toString(16).padStart(6, '0')}`; }
	return typeof v === 'string' ? v.toLowerCase() : null;
}

/** 取色器值 → 数值色 */
export function colorToHex(v){
	if(typeof v === 'string'){ return parseInt(v.replace('#', ''), 16); }
	return v;
}
