// 七政择日·择时工作台(派描述;交互与版式在共用壳 ZeriWorkbenchShell,九家同一套;远端按段扫描)。
// 参数四项(宿度制两档 / 罗计取法 / 罗计南北 / 月孛取法 —— 扫描判别力有金标;主页其余宿制为显示制,不入面);
// 结果为分钟级区间(远端扫描,单请求 93 天限)。
import ZeriWorkbenchShell from './ZeriWorkbenchShell';
import {
	QIZHENG_CONDITION_TYPES, newQizhengLeaf, newQizhengGroup, qizhengLeafSummary,
} from '../../divination/zeri/qizhengZeriConditionTypes';
import { qizhengZeriSchemeStore } from '../../divination/zeri/schemeStore';

// 工作台参数表。渲染与宿主完整缺省(zeriOptionDefaults)同读这一份。
export function qizhengWorkbenchParamFields(){
	return [
		{ key: 'su28Mode', label: '宿度制', dv: 2, options: [{ value: 2, label: '回归今宿' }, { value: 3, label: '回归古制开禧' }] },
		{ key: 'nodeType', label: '罗计取法', dv: 'mean', options: [{ value: 'mean', label: '平交点' }, { value: 'true', label: '真交点' }] },
		{ key: 'nodeMode', label: '罗计南北', dv: 'northKetuSouthRahu', options: [{ value: 'northKetuSouthRahu', label: '北计南罗' }, { value: 'northRahuSouthKetu', label: '北罗南计' }] },
		{ key: 'lilithType', label: '月孛取法', dv: 'mean', options: [{ value: 'mean', label: '平远地点' }, { value: 'true', label: '真远地点' }] },
	];
}

export const QIZHENG_SCHOOL = {
	key: 'qizheng',
	name: '七政择日', continuous: true, tech: 'qizheng',
	title: '七政择日·择时工作台', disclaimer: '⚠ 结果为七政盘面的机械筛选，仅供术数研习参考；不构成任何现实决策依据，勿迷信滥用——据此行事，后果自负。',
	defaultDraftType: 'body_in_gong',
	types: QIZHENG_CONDITION_TYPES, newLeaf: newQizhengLeaf, newGroup: newQizhengGroup, leafSummary: qizhengLeafSummary,
	categorySeed: ['落宫', '落宿', '庙旺', '行度', '伏焦', '昼夜', '命宫', '会照', '化曜'],
	store: qizhengZeriSchemeStore,
	reloadFromBoard: '用当前命盘的地点覆盖本面板的地点(时区按时间范围起始日求)',	// 只换地点(本家参数与命盘无关)
	params: { fields: qizhengWorkbenchParamFields },
	natal: null,
	badge: null,
	vocab: { emptyResult: '时间范围内无满足条件的时刻。' },	// 一段能连几天,不说「时辰」
};

export default function QizhengZeriWorkbench(props){
	return <ZeriWorkbenchShell {...props} school={QIZHENG_SCHOOL} />;
}
