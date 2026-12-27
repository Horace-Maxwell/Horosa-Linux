// 主限法推运设置的一份纯函数:主限法表与主限天球共用(选项、预设写哪几维、提交成什么样都只有这一处写法)。
// cfg = 一套完整设置(键名与已落库的 chart.params 相同;设置项登记表那几项收在 pdExtra 里)。
// 改值只产出新的 cfg,不碰存储:提交走宿主的 onPdConfigApply(AstroDirectMain.applyPrimaryDirectionConfig),
// 主限法 / 主限法盘 / 主限天球三页读同一份 chart.params,改了一处三处都变。
import {
	SUPPORTED_PD_METHODS, SUPPORTED_PD_PROJECTIONS, SUPPORTED_PD_FRAMES, SUPPORTED_PD_FRAMEWORKS, SUPPORTED_PD_TIME_KEYS,
	DEFAULT_PD_METHOD, DEFAULT_PD_TIME_KEY, DEFAULT_PD_PROJECTION, DEFAULT_PD_FRAME,
	normalizePdType, pickPdExtraSettings, pdExtraSettingsKey, parsePdProjectionChoice,
	pdProjectionLabelWithGeometry, PD_PROJECTION_LABELS, pdTypeBaselineNote, getPdMethodLabel,
} from '../../utils/primaryDirectionSync';
import { PD_SCHOOL_PRESETS, pdPresetOf } from './pdSchoolPresets';

const oneOf = (list, v, dflt)=>(list.indexOf(v) >= 0 ? v : dflt);
const posOrNull = (v)=>{ const n = Number(v); return (v !== null && v !== undefined && v !== '' && Number.isFinite(n) && n > 0) ? n : null; };
const list = (v)=>(Array.isArray(v) ? v.slice() : []);

// 「界」开着时可换的界系(与星盘设置里的界系同一编号)
export const PD_TERMS_VARIANT_OPTIONS = [
	{ value: 0, label: '埃及界' },
	{ value: 1, label: '托勒密界·校勘本' },
	{ value: 2, label: '托勒密界·经典传本' },
	{ value: 3, label: '迦勒底界' },
	{ value: 4, label: '自定义' },
];

// 方向类型(In Zodiaco 沿黄道 / In Mundo 世俗 / Field Plane 场平面)
export const PD_TYPE_OPTIONS = [
	{ value: 0, label: 'In Zodiaco' },
	{ value: 1, label: 'In Mundo' },
	{ value: 4, label: 'Field Plane' },
];

// 两个下拉各管什么(悬停说明;主限法表与主限天球同一句)
export const PD_FIELD_HELP = {
	projection: '决定主限弧：表格 Arc 与应期日期随它变；盘面宫头不受影响。受几何口径影响的方法各列「（改进）/（经典）」两项',
	frame: '决定盘面与天球的宫头位置；In Zodiaco / Field Plane 下主限弧与应期日期不随它变。In Mundo 选 Ptolemy 弧算法时，它同时决定世俗位置按哪一法分(Alcabitius / Porphyry / Meridian / Equal 等)，弧随之变',
};

/** 宿主已落库的设置(props)→ 归一后的一套 cfg */
export function pdConfigOf(p){
	const s = p || {};
	const tv = Number(s.termsVariant);
	const pdtype = normalizePdType(s.pdtype !== undefined ? s.pdtype : s.pdType);
	return {
		pdMethod: oneOf(SUPPORTED_PD_METHODS, s.pdMethod, DEFAULT_PD_METHOD),
		pdTimeKey: oneOf(SUPPORTED_PD_TIME_KEYS, s.pdTimeKey, DEFAULT_PD_TIME_KEY),
		pdYears: s.pdYears,
		pdtype,
		pdDirect: s.pdDirect === 0 ? 0 : 1,
		pdConverse: s.pdConverse === 0 ? 0 : 1,
		pdAntiscia: s.pdAntiscia ? 1 : 0,
		pdTerms: s.pdTerms ? 1 : 0,
		pdProjection: oneOf(SUPPORTED_PD_PROJECTIONS, s.pdProjection, DEFAULT_PD_PROJECTION),
		pdFrame: oneOf(SUPPORTED_PD_FRAMES, s.pdFrame, DEFAULT_PD_FRAME),
		pdFramework: oneOf(SUPPORTED_PD_FRAMEWORKS, s.pdFramework, 'aspect'),
		pdParallel: s.pdParallel ? 1 : 0,
		pdRaptParallel: pdtype === 1 && s.pdRaptParallel ? 1 : 0,   // 急动平行只属于世俗制
		pdTimeKeyCustom: posOrNull(s.pdTimeKeyCustom),
		pdSignificators: list(s.pdSignificators),
		pdPromissorTypes: list(s.pdPromissorTypes),
		termsVariant: (Number.isFinite(tv) && tv >= 0 && tv <= 4) ? tv : 0,
		pdExtra: pickPdExtraSettings(s.pdExtra),
	};
}

/** 两套设置是否相同(同值同键序) */
export function pdConfigKey(cfg){
	const c = pdConfigOf(cfg);
	return JSON.stringify({ ...c, pdExtra: pdExtraSettingsKey(c.pdExtra) });
}

/** 流派预设一次写哪几维(未知档返 null;相位点黄纬住在设置项登记表里,随预设一起写) */
export function pdPresetPatch(preset, extra){
	const p = PD_SCHOOL_PRESETS[preset];
	if(!p){ return null; }
	return {
		pdProjection: p.pdProjection,
		pdFrame: p.pdFrame,
		pdtype: p.pdtype,
		pdDirect: p.pdDirect,
		pdConverse: p.pdConverse,
		pdTimeKey: p.pdTimeKey,
		pdFramework: p.pdFramework,
		pdParallel: p.pdParallel,
		pdExtra: pickPdExtraSettings({ ...(extra || {}), pdPromAspectLat: p.pdPromAspectLat || 0 }),
	};
}

export function pdPresetOfConfig(cfg){
	return pdPresetOf({ ...cfg, pdPromAspectLat: (cfg.pdExtra || {}).pdPromAspectLat });
}

/** 「弧算法」下拉选中项 → 改哪几维(同时定几何口径) */
export function pdProjectionPatch(choice, extra){
	const { pdProjection, pdGeometry } = parsePdProjectionChoice(choice);
	return { pdProjection, pdExtra: pickPdExtraSettings({ ...(extra || {}), pdGeometry }) };
}

/** 顺推 / 逆推勾选:至少留一个,两个都关的那一下不算(返 null) */
export function pdMotionPatch(cfg, key, on){
	const other = key === 'pdDirect' ? 'pdConverse' : 'pdDirect';
	if(!on && cfg[other] !== 1){ return null; }
	return { [key]: on ? 1 : 0 };
}

export function pdProjectionContextOf(cfg){
	return { pdtype: cfg.pdtype, pdProjection: cfg.pdProjection, pdFrame: cfg.pdFrame, pdParallel: cfg.pdParallel };
}

/** 「当前不起作用」规则(pdSettingInertReason)要的上下文 */
export function pdInertContextOf(cfg){
	return { pdtype: cfg.pdtype, projection: cfg.pdProjection, geometry: (cfg.pdExtra || {}).pdGeometry, timeKey: cfg.pdTimeKey, values: cfg.pdExtra };
}

/** cfg → onPdConfigApply 的参数 */
export function pdApplyArgs(cfg){
	return [cfg.pdMethod, cfg.pdTimeKey, cfg.pdYears, {
		pdtype: cfg.pdtype,
		direct: cfg.pdDirect === 1,
		converse: cfg.pdConverse === 1,
		antiscia: cfg.pdAntiscia === 1,
		terms: cfg.pdTerms === 1,
		projection: cfg.pdProjection,
		frame: cfg.pdFrame,
		framework: cfg.pdFramework,
		parallel: cfg.pdParallel === 1,
		raptParallel: cfg.pdRaptParallel === 1,
		timeKeyCustom: cfg.pdTimeKeyCustom,
		significators: cfg.pdSignificators,
		promissorTypes: cfg.pdPromissorTypes,
		termsVariant: cfg.termsVariant,
		extra: cfg.pdExtra,
	}];
}

/** cfg → buildPrimaryDirectionRequest 的 override:设置刚改、还没落库时就按新设置取数 */
export function pdRequestOverrideOf(cfg){
	return {
		pdMethod: cfg.pdMethod, pdTimeKey: cfg.pdTimeKey, pdYears: cfg.pdYears,
		pdtype: cfg.pdtype, pdDirect: cfg.pdDirect, pdConverse: cfg.pdConverse, pdAntiscia: cfg.pdAntiscia, pdTerms: cfg.pdTerms,
		pdProjection: cfg.pdProjection, pdFrame: cfg.pdFrame, pdFramework: cfg.pdFramework,
		pdParallel: cfg.pdParallel, pdRaptParallel: cfg.pdRaptParallel,
		...(cfg.pdTimeKeyCustom ? { pdTimeKeyCustom: cfg.pdTimeKeyCustom } : {}),
		pdSignificators: cfg.pdSignificators, pdPromissorTypes: cfg.pdPromissorTypes,
		termsVariant: cfg.termsVariant, pdExtra: cfg.pdExtra,
	};
}

/** 当前弧算法的名字:受几何口径影响的带「（改进）/（经典）」,与下拉同名;(投影,分宫)自由组合没有单维方法名,按投影表回显 */
export function pdMethodNameOf(cfg){
	const proj = cfg.pdProjection;
	if(!proj || !PD_PROJECTION_LABELS[proj]){ return getPdMethodLabel(cfg.pdMethod); }
	return pdProjectionLabelWithGeometry(pdProjectionContextOf(cfg), (cfg.pdExtra || {}).pdGeometry)
		+ pdTypeBaselineNote(cfg.pdtype, proj, cfg.pdFrame);
}
