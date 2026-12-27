// 紫微择日·择时工作台(派描述;交互与版式在共用壳 ZeriWorkbenchShell,九家同一套)。
// 参数只调性别 / 时间算法;其余排盘口径取自盘面左栏的紫微设置(扫描与点开的盘同一口径);
// 用事人本命区(本命命宫支);结果表「命宫·局」列;结果过期时另注本结果的排盘口径与现在的紫微设置差在哪。
// 🔴 口径注:紫微设置全缺省时 = Java 兼容三键(主页默认态所见);紫微页拨了引擎键(立春界 / 全星集 / 人盘 …),扫描随之。
import ZeriWorkbenchShell from './ZeriWorkbenchShell';
import {
	ZIWEI_CONDITION_TYPES, newZiweiLeaf, newZiweiGroup, ziweiLeafSummary,
} from '../../divination/zeri/ziweiZeriConditionTypes';
import { ziweiZeriSchemeStore } from '../../divination/zeri/schemeStore';
import { ZIWEI_ZERI_WORKBENCH_FIELDS, ziweiZeriCalibreItems } from '../ziwei/ziweiOptions';

// 工作台只调性别 / 时间算法;其余排盘口径取自盘面左栏的紫微设置(扫描与点开的盘同一口径),与缺省不同的在「口径」旁边写出来
const ziweiPageCalibre = ({ pageOptions })=>{
	const items = ziweiZeriCalibreItems(pageOptions);
	return items.map((x)=>({ key: x.key, label: x.label, text: x.value }));
};

// 命宫里两颗主星在引擎的读数里连着写(「命宫申·紫微天府」):中间加个顿号
const twoStars = (t)=>`${t || ''}`.replace(/^(命宫.·)(..)(..)$/, '$1$2、$3');
export const ZIWEI_SCHOOL = {
	key: 'ziwei',
	name: '紫微择日', tech: 'ziwei',
	title: '紫微择日·择时工作台', disclaimer: '⚠ 结果为紫微盘面的机械筛选，仅供术数研习参考；不构成任何现实决策依据，勿迷信滥用——据此行事，后果自负。',
	defaultDraftType: 'ming_zhu_xing',
	types: ZIWEI_CONDITION_TYPES, newLeaf: newZiweiLeaf, newGroup: newZiweiGroup, leafSummary: ziweiLeafSummary,
	categorySeed: ['局式', '命身', '安星', '四化', '亮度', '主宰', '会照', '本命'],
	store: ziweiZeriSchemeStore,
	reloadFromBoard: '用当前命盘的地点覆盖本面板的地点(时区按时间范围起始日求)',	// 只换地点(本家参数与命盘无关)
	params: { fields: () => ZIWEI_ZERI_WORKBENCH_FIELDS },
	pageCalibre: ziweiPageCalibre,
	natal: { label: '用事人本命(命宫)' },
	badge: { header: '命宫·局', together: '按命宫和局排', text: (row) => [twoStars(row.mingText), row.juText].filter(Boolean).join('·') || '—' },
};

export default function ZiweiZeriWorkbench(props){
	return <ZeriWorkbenchShell {...props} school={ZIWEI_SCHOOL} />;
}
