// 天星择日(派描述 + 宿主状态的换接;交互与版式在共用壳 ZeriWorkbenchShell,十家同一套)。
// 天星的时间 / 地点 / 盘面平铺在一份 cfg 里(方案库、最近找过的、快照都按这个形状存),这里拆成壳要的 cfg / geo / options,改动按键并回去。
// 口径 = 黄道 + 宫制,与「看盘」左栏的盘面参数是同一套。
import { useEffect, useState } from 'react';
import ZeriWorkbenchShell from './ZeriWorkbenchShell';
import ZeriFloatPanel from './ZeriFloatPanel';
import AstroChart from '../astro/AstroChart';
import { fetchChart } from '../../services/astro';
import * as AstroConst from '../../constants/AstroConst';
import { CONDITION_TYPES, newLeaf, newGroup } from '../../divination/zeri/conditionTypes';
import { conditionSummaryText } from '../../divination/zeri/conditionGlyph';
import { tianxingSchemeStore } from '../../divination/zeri/schemeStore';
import { zeriGeoFromPick, rowMoment } from './zeriHostUtils';

// 条件分组(按占星学科目归类;注册表里新增、这里没列的类型自动进「其他」,不会静默消失)
const TIANXING_TYPE_GROUPS = [
	['星体与相位', ['aspect', 'light_dynamics', 'aspect_pattern', 'midpoint', 'antiscia', 'point_relation', 'fixed_star']],
	['落座与落宫', ['in_sign', 'in_house', 'cusp_state', 'degree_state', 'decan_state']],
	['尊贵与接纳', ['dignity_state', 'accidental_score', 'reception', 'mutual_reception', 'rulership', 'almuten_is', 'dispositor_cycle', 'sect_joy', 'royal_attendance', 'besieged']],
	['格局与盘势', ['pattern_overview', 'classical_pattern', 'chart_shape', 'distribution_state', 'temperament', 'eminence_level', 'lifespan_state']],
	['时间与天文', ['considerations', 'day_window', 'planetary_hour', 'numeric']],
];
export function tianxingTypeGroups(types){
	const seen = new Set();
	const groups = TIANXING_TYPE_GROUPS.map(([label, keys])=>{
		const items = keys.filter((k)=>types[k]);
		items.forEach((k)=>seen.add(k));
		return [label, items];
	}).filter(([, items])=>items.length);
	const rest = Object.keys(types).filter((k)=>!seen.has(k));
	if(rest.length){ groups.push(['其他', rest]); }
	return groups;
}

// 平铺 cfg 里属于「时间与地点」的键(方案只载条件时留当前的)
const TIME_KEYS = ['startDate', 'startTime', 'endDate', 'endTime'];
const PLACE_KEYS = ['gpsLat', 'gpsLon', 'lat', 'lon', 'pos', 'zone', 'zoneAuto'];
const CHART_KEYS = ['hsys', 'zodiacal', 'siderealAyanamsa'];
const pick = (o, keys)=>{
	const out = {};
	keys.forEach((k)=>{ if(o && o[k] !== undefined){ out[k] = o[k]; } });
	return out;
};

// 口径两项:黄道(一档管 zodiacal + siderealAyanamsa 两个键)与宫制
export function tianxingWorkbenchParamFields(){
	return [
		{
			key: 'zodiacal', label: '黄道',
			groups: ()=>AstroConst.groupOptions(AstroConst.buildZodiacOptions()),
			selectValue: (o)=>AstroConst.zodiacSelectValue(o.zodiacal || 0, o.siderealAyanamsa || ''),
			patch: (v)=>{ const p = AstroConst.parseZodiacSelectValue(v); return { zodiacal: p.zodiacal, siderealAyanamsa: p.siderealAyanamsa }; },
		},
		{ key: 'hsys', label: '宫制', options: AstroConst.HOUSE_SYSTEM_OPTIONS, selectValue: (o)=>Number(o.hsys || 0), patch: (v)=>({ hsys: Number(v) }) },
	];
}
export const TIANXING_CALIBRE_DEFAULTS = { hsys: 0, zodiacal: 0, siderealAyanamsa: '' };

// 结果行的小盘(盘面本体,撑满所在的格子);换到下一刻时旧盘留着,排好了再换
function TianxingMiniPan({ params, display }){
	const [chartObj, setChartObj] = useState(null);
	const [err, setErr] = useState('');
	useEffect(()=>{
		let cancelled = false;
		setErr('');
		fetchChart(params, { cache: true }).then((rsp)=>{
			const chart = (rsp && rsp.Result) ? rsp.Result : rsp;	// fetchChart 返回整包 {Result: chartObj}
			if(!cancelled){ setChartObj(chart); }
		}).catch((e)=>{ if(!cancelled){ setErr(e.message || '排盘失败'); } });
		return ()=>{ cancelled = true; };
	}, [JSON.stringify(params)]);	// eslint-disable-line react-hooks/exhaustive-deps
	const d = display || {};
	if(!chartObj || err){ return <div className="horosa-zeri-float-empty">{err || '排盘中……'}</div>; }
	return (
		<div style={{ position: 'absolute', inset: 0 }}>
			<AstroChart value={chartObj} wheelArt={d.wheelArt} chartDisplay={d.chartDisplay} planetDisplay={d.planetDisplay} lotsDisplay={d.lotsDisplay} showAstroMeaning={d.showAstroMeaning} />
		</div>
	);
}

export const TIANXING_SCHOOL = {
	key: 'tianxing',
	name: '天星择日', continuous: true,
	title: '天星择日·征象搜索', disclaimer: '⚠ 结果为星盘征象的机械筛选，仅供术数研习参考；不构成任何现实决策依据，勿迷信滥用——据此行事，后果自负。',
	defaultDraftType: 'aspect',
	types: CONDITION_TYPES, newLeaf, newGroup, leafSummary: conditionSummaryText,
	categorySeed: [],
	entry: '征象搜索',
	vocab: {
		action: '搜索', runLabel: '开始搜索', resultTitle: '搜索结果', recent: '计算',
		rangeTitle: '时间段·地点·设置', buildTitle: '构造征象', typeLabel: '征象类型', chosenTitle: '已选征象',
		emptyList: '尚无征象——左侧构造后点「添加到列表」。', clearAsk: (n)=>`清空全部 ${n} 条征象？清空后可点「撤销清空」恢复。`,
		countText: (n)=>`共 ${n} 个区间`, partText: (n)=>`以下 ${n} 个区间只是部分结果`, pickHint: '点击行以区间起始时刻起盘',
		startTitle: '以区间起始时刻起盘', endTitle: '以区间结束时刻起盘', emptyResult: '时间段内无满足全部条件的时刻。',
		staleText: '⚠ 征象条件已被修改：下方结果与详情对应「上一次搜索」的条件——请重新点「开始搜索」。',
	},
	typeGroups: tianxingTypeGroups,
	store: tianxingSchemeStore,
	reloadFromBoard: '用当前命盘的地点覆盖本面板的地点(时区按时间范围起始日求)',
	params: { fields: tianxingWorkbenchParamFields },
	natal: null,
	badge: null,
	pan: ({ row, props })=>(typeof props.onPreviewParams === 'function' ? <TianxingMiniPan params={props.onPreviewParams(row)} display={props.previewDisplay} /> : null),
	preview: ({ row, props, onClose })=>(
		<ZeriFloatPanel initialBox={{ x: 20, y: 124, w: 680, h: 740 }} minW={320} minH={360} onClose={onClose} title={`概览 · ${rowMoment(row)}`}>
			{TIANXING_SCHOOL.pan({ row, props })}
		</ZeriFloatPanel>
	),
	// 方案 / 最近找过的按平铺的一份存(与此前存下的同形)
	schemeIo: {
		toConfig: (props)=>({ ...props.flatCfg }),
		snapshot: (props)=>{ const prev = props.flatCfg; return ()=>props.onFlatCfgChange(prev); },
		apply: (config, mode, props)=>{
			const conf = { ...config };
			if(mode !== 'all'){ [...TIME_KEYS, ...PLACE_KEYS].forEach((k)=>{ delete conf[k]; }); }
			// 存下的时区没写 zoneAuto(旧方案 / 旧记录)= 当时定下的,不沿用会话里的「按地点自动」
			else if(conf.zone !== undefined && !Object.prototype.hasOwnProperty.call(conf, 'zoneAuto')){ conf.zoneAuto = false; }
			props.onFlatCfgChange({ ...props.flatCfg, ...conf });
		},
	},
};

// 宿主给的是平铺 flatCfg 与两个写口:onCfgPatch(只写给出的键)/ onFlatCfgChange(整份换,载入方案用)
export default function TianxingZeriWorkbench(props){
	const flat = props.flatCfg || {};
	const geo = pick(flat, PLACE_KEYS);
	const patch = props.onCfgPatch;
	return (
		<ZeriWorkbenchShell {...props} school={TIANXING_SCHOOL}
			cfg={pick(flat, TIME_KEYS)}
			onCfgChange={(cfg)=>patch(pick(cfg, TIME_KEYS))}
			geo={geo}
			onGeoChange={(rec)=>{ const next = zeriGeoFromPick(geo, rec, flat.startDate); if(next){ patch(pick(next, PLACE_KEYS)); } }}
			options={pick(flat, CHART_KEYS)}
			optionDefaults={TIANXING_CALIBRE_DEFAULTS}
			onOptionsChange={props.onCalibreChange}
		/>
	);
}
