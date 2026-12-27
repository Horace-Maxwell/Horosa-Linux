// 奇门择日·找局工作台(派描述;交互与版式在共用壳 ZeriWorkbenchShell,九家同一套)。
// 条件本地求值;参数区 = 奇门参数里对盘面生效的子集。地点旁「用左栏的」= 取「看盘」左栏的起盘选项;
// 结果表「局」列;概览浮窗 = 奇门迷你盘(宿主给出扫描时冻结的地点 / 参数 / 种子)。
import ZeriWorkbenchShell from './ZeriWorkbenchShell';
import QimenMiniBoardPopup, { QimenMiniBoard } from './QimenMiniBoardPopup';
import {
	PAIPAN_OPTIONS, QIJU_METHOD_SHIJIA_OPTIONS, SCHOOL_OPTIONS, ZHISHI_OPTIONS,
	KONG_MODE_OPTIONS, MA_MODE_OPTIONS, TIME_ALG_OPTIONS, DAY_SWITCH_OPTIONS,
	qijuMethodOptionsFor, qijuMethodSelectValue,
} from '../dunjia/DunJiaCalc';
import { QIMEN_ZHIRUN_LEAP_FIELD, QIMEN_YUEJIA_QIJU_FIELD, QIMEN_SHIFT_PALACE_FIELD, shuziReportProblem } from './qimenWorkbenchFields';
import {
	QIMEN_CONDITION_TYPES, newQimenLeaf, newQimenGroup, qimenLeafSummary,
} from '../../divination/zeri/qimenConditionTypes';
import { qimenZeriSchemeStore } from '../../divination/zeri/schemeStore';

// 排盘体例缺省 = 时家;起局法档位 / 回显随它(与奇门页、三式合一页同一判据:非时家刻家只有「本家默认 / 阴盘」)
const paiPanOf = (o)=>(o.paiPanType === undefined || o.paiPanType === null || o.paiPanType === '' ? 3 : o.paiPanType);

// 晚子时干(奇门页不设此控件,始终随全局,这里给择日扫描单独选);写法与八字 / 六壬 / 三式择日同。
const LATE_ZI_OPTIONS = [
	{ value: 1, label: '次日干' },
	{ value: 0, label: '当日干' },
];

// 参数区描述表(值/标签全取 DunJiaCalc 官方常量,置灰联动复刻 DunJiaMain 左栏三条)。
// 死开关裁剪:性别/盘类/封局/相关人员与扫描判定无关,不入本区。
export const QIMEN_WORKBENCH_PARAM_FIELDS = [
	{ key: 'paiPanType', label: '排盘', options: PAIPAN_OPTIONS },
	{ key: 'qijuMethod', label: '起局', options: QIJU_METHOD_SHIJIA_OPTIONS, optionsFor: (o)=>qijuMethodOptionsFor(paiPanOf(o)), selectValue: (o)=>qijuMethodSelectValue(paiPanOf(o), o.qijuMethod) },
	// 置闰天数 / 月家起局:与三式择日工作台同一份描述(qimenWorkbenchFields)
	QIMEN_ZHIRUN_LEAP_FIELD,
	{ key: 'shuziReportNumber', label: '报数', kind: 'input', when: (o)=>o.qijuMethod === 'shuzi', problem: (o) => shuziReportProblem(o.shuziReportNumber) },
	{ key: 'school', label: '盘式', options: SCHOOL_OPTIONS },
	{ key: 'zhiShiType', label: '值使', options: ZHISHI_OPTIONS, disabled: (o)=>o.school !== '转盘' },
	QIMEN_YUEJIA_QIJU_FIELD,
	{ key: 'kongMode', label: '空亡', options: KONG_MODE_OPTIONS },
	{ key: 'yimaMode', label: '驿马', options: MA_MODE_OPTIONS },
	QIMEN_SHIFT_PALACE_FIELD,
	{ key: 'timeAlg', label: '时间算法', options: TIME_ALG_OPTIONS },
	{ key: 'after23NewDay', label: '日界', options: DAY_SWITCH_OPTIONS },
	{ key: 'lateZiHourUseNextDay', label: '晚子时干', options: LATE_ZI_OPTIONS },
];

export const QIMEN_SCHOOL = {
	key: 'qimen',
	name: '奇门择日',
	title: '奇门择日·找局工作台', disclaimer: '⚠ 结果为盘面条件的机械筛选，仅供术数研习参考；不构成任何现实决策依据，勿迷信滥用——据此行事，后果自负。',
	defaultDraftType: 'pattern_ji',
	types: QIMEN_CONDITION_TYPES, newLeaf: newQimenLeaf, newGroup: newQimenGroup, leafSummary: qimenLeafSummary,
	categorySeed: ['格局', '盘面', '纲要', '四柱'],
	store: qimenZeriSchemeStore,
	params: {
		fields: () => QIMEN_WORKBENCH_PARAM_FIELDS,
	},
	reloadFromBoard: '用左栏「起盘选项」当前值覆盖本面板的地点与参数',	// 「从主盘重载」的提示
	natal: null,
	badge: { header: '局', together: '按局排', text: (row) => row.juText },
	vocab: {
		action: '找局', runLabel: '找局', resultTitle: '找局结果', recent: '找局',
		staleText: '⚠ 条件/设置/时间范围已被修改：下方结果对应「上一次找局」——请重新点「找局」。',
	},
	// 小盘 = 奇门盘本体(宿主给出扫描时冻结的地点 / 参数 / 种子)
	panHeight: 'auto',
	pan: ({ row, props, w }) => (props.previewCtx ? (
		<div className="horosa-qimen-mini-board zr-pan-center"><QimenMiniBoard row={row} geoParams={props.previewCtx.geoParams} options={props.previewCtx.options} seeds={props.previewCtx.seeds} w={w} /></div>
	) : null),
	preview: ({ row, props, onClose }) => (props.previewCtx ? (
		<QimenMiniBoardPopup row={row} geoParams={props.previewCtx.geoParams} options={props.previewCtx.options} seeds={props.previewCtx.seeds} onClose={onClose} />
	) : null),
};

export default function QimenZeriWorkbench(props){
	return <ZeriWorkbenchShell {...props} school={QIMEN_SCHOOL} />;
}
