// 太乙择日·择时工作台(派描述;交互与版式在共用壳 ZeriWorkbenchShell,九家同一套)。
// 参数一项(古法公式,档名复用主太乙页);无本命区(太乙候选时刻盘无本命关系语义);结果表「局·太乙」列。
import ZeriWorkbenchShell from './ZeriWorkbenchShell';
import {
	TAIYI_CONDITION_TYPES, newTaiyiLeaf, newTaiyiGroup, taiyiLeafSummary,
} from '../../divination/zeri/taiyiZeriConditionTypes';
import { taiyiZeriSchemeStore } from '../../divination/zeri/schemeStore';
import { TAIYI_ACCUM_OPTIONS } from '../taiyi/core/TaiYiCore';

// 工作台参数(与太乙页同枚举同默认;档名复用主太乙页 TAIYI_ACCUM_OPTIONS)。出厂值住在宿主缺省对象(taiyiZeriDefaultOptions)。
// 渲染与宿主完整缺省(zeriOptionDefaults)同读这一份。
export function taiyiWorkbenchParamFields(){
	return [
		{ key: 'tn', label: '古法公式', options: TAIYI_ACCUM_OPTIONS.map((o)=>({ value: o.value, label: o.label })) },
	];
}

export const TAIYI_SCHOOL = {
	key: 'taiyi',
	name: '太乙择日', tech: 'taiyi',
	title: '太乙择日·择时工作台', disclaimer: '⚠ 结果为太乙盘面的机械筛选，仅供术数研习参考；不构成任何现实决策依据，勿迷信滥用——据此行事，后果自负。',
	defaultDraftType: 'geju_kind',
	types: TAIYI_CONDITION_TYPES, newLeaf: newTaiyiLeaf, newGroup: newTaiyiGroup, leafSummary: taiyiLeafSummary,
	categorySeed: ['局式', '落宫', '格局', '算数', '大将', '十六宫', '门户'],
	store: taiyiZeriSchemeStore,
	reloadFromBoard: '用当前命盘的地点覆盖本面板的地点(时区按时间范围起始日求)',	// 只换地点(本家参数与命盘无关)
	params: { fields: taiyiWorkbenchParamFields },
	pageCalibre: { technique: 'taiyi', keys: ['yearBound', 'after23NewDay'], table: { key: 'school', prefix: 'school_' } },
	natal: null,	// 太乙候选时刻盘无本命关系语义
	badge: { header: '局·太乙', together: '按局排', text: (row) => (row.juText ? `${row.juText}·${row.taiyiText || ''}` : '') },
};

export default function TaiyiZeriWorkbench(props){
	return <ZeriWorkbenchShell {...props} school={TAIYI_SCHOOL} />;
}
