// 黄历择日·择吉工作台(派描述;交互与版式在共用壳 ZeriWorkbenchShell,九家同一套)。
// 日粒度:时间范围只到日、预设按月年;黄历日课与地点 / 时刻无关,无地点区与参数区;逐日判定,连续吉日并为一段;
// 结果表「日课」列(建除·宿·黄黑道);概览 = 黄历日卡浮窗。
import ZeriWorkbenchShell from './ZeriWorkbenchShell';
import HuangliDayPopup, { HuangliDayPane } from './HuangliDayPopup';
import {
	HUANGLI_CONDITION_TYPES, newHuangliLeaf, newHuangliGroup, huangliLeafSummary,
} from '../../divination/zeri/huangliZeriConditionTypes';
import { huangliZeriSchemeStore } from '../../divination/zeri/schemeStore';

export const HUANGLI_SCHOOL = {
	key: 'huangli',
	name: '黄历择日',
	title: '黄历择日·择吉工作台', disclaimer: '⚠ 结果为通书条目的机械筛选，仅供术数研习参考；不构成任何现实决策依据，勿迷信滥用——据此行事，后果自负。',
	defaultDraftType: 'yi_has',
	types: HUANGLI_CONDITION_TYPES, newLeaf: newHuangliLeaf, newGroup: newHuangliGroup, leafSummary: huangliLeafSummary,
	categorySeed: ['用事', '神煞', '历法', '时辰'],
	store: huangliZeriSchemeStore,
	rangeNote: '黄历日课与地点/时刻无关；逐日判定，连续吉日自动并为一段。',
	dayGrain: true,	// 日粒度:无时刻 / 无地点·参数区(黄历零参数,「从主盘重载」无意义故无)
	params: null,
	natal: null,
	badge: { header: '日课(起日)', together: '按日课排', text: (row) => row.badge },	// 建除·宿·黄黑道
	vocab: {
		action: '择吉', runLabel: '择吉', resultTitle: '择吉结果', recent: '择吉',
		rangeTitle: '时间范围(日粒度)',
		countText: (n)=>`共 ${n} 个日段`, partText: (n)=>`以下 ${n} 个日段只是部分结果`, pickHint: '点击行即跳该日日课',
		startHeader: '起日(点击=跳该日)', endHeader: '止日(点击=跳该日)', startTitle: '跳到该日(黄历页选中)', endTitle: '跳到该日(黄历页选中)',
		emptyResult: '时间范围内无满足条件的日子。', previewHeader: '日卡', previewButton: '卡', allLoadLabel: '连时间范围载入',
		staleText: '⚠ 条件/时间范围已被修改：下方结果对应「上一次择吉」——请重新点「择吉」。',
		// 都是「今天起 N 天」(此前叫「本月」实为今天起 30 天、「三月」易读成三月份):按实际跨度命名
		presets: [['30天', 30], ['三个月', 91], ['半年', 183], ['一年', 365]],
		board: '看黄历',
	},
	panHeight: 'auto',
	pan: ({ row }) => (<HuangliDayPane row={row} />),
	preview: ({ row, onClose }) => (<HuangliDayPopup row={row} onClose={onClose} />),
};

export default function HuangliZeriWorkbench(props){
	return <ZeriWorkbenchShell {...props} school={HUANGLI_SCHOOL} />;
}
