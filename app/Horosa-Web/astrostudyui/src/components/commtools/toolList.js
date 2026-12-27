// 小工具目录:十件,分三组。key 沿用旧页签的键(最近用过存的就是它们)。
export const TOOL_GROUPS = [
	{ name: '查一查', tools: [
		{ key: 'inversebazi', name: '八字反查', line: '知道四柱，倒推是哪一天、哪个时辰。', words: '四柱 反推 生辰 出生时间 干支 大运' },
		{ key: 'guasym', name: '八卦类象', line: '选上下两卦，看卦辞，也看它代表哪些人、事、物。', words: '六十四卦 易经 周易 互卦 错卦 综卦 梅花易数 乾 兑 离 震 巽 坎 艮 坤' },
		{ key: 'bazipattern', name: '八字格局', line: '给一副四柱记下你看出的格局，以后再排到就能翻出来。', words: '笔记 记录 官格 财格 印格 食神格 伤官格 从格' },
	] },
	{ name: '算一算', tools: [
		{ key: 'datecalc', name: '日期计算', line: '某一天往前、往后数多久是哪一天；两天之间隔多久。', words: '天数 间隔 倒计时 百日 农历 儒略日 公元前' },
		{ key: 'calculator', name: '计算器', line: '写一条算式，结果同时给出度分秒和落在哪个星座。', words: '算式 函数 三角 弧度 度分秒 常量 单位 公式' },
		{ key: 'azimuth', name: '地平坐标', line: '一颗星在某时某地看出去，在什么方向、多高。', words: '方位 高度 罗盘 二十四山 天空 观星' },
		{ key: 'cotrans', name: '黄赤坐标', line: '黄经黄纬和赤经赤纬互相换算。', words: '黄道 赤道 赤经 赤纬 黄经 黄纬 交角' },
	] },
	{ name: '对照表', tools: [
		{ key: 'naying', name: '纳音五行', line: '六十甲子各配什么纳音，是什么意思。', words: '六十甲子 花甲 海中金 炉中火 大林木 路旁土 剑锋金' },
		{ key: 'cuangong12', name: '十二串宫', line: '以太岁起十二颗星，看哪个干支落在哪颗。', words: '太岁 流年 青龙 白虎 丧门 吊客 病符 苏国圣 金镖门' },
		{ key: 'pithy', name: '八字规则', line: '断八字的口诀，按题目分好，能搜。', words: '口诀 从格 五行颠倒 子息 婚姻 兄弟 牢狱 流年 清浊' },
	] },
];
export const ALL_TOOLS = TOOL_GROUPS.reduce((a, g)=>a.concat(g.tools), []);
export const toolOf = (key)=>ALL_TOOLS.find((t)=>t.key === key) || null;

export const RECENT_MAX = 4;
// 最近用过的次序存在旧「上次页签」那把键里:逗号隔开,旧值(单独一个键)读出来就是一件
export function parseRecent(text){
	const seen = [];
	`${text || ''}`.split(',').forEach((k)=>{ const t = toolOf(k.trim()); if(t && seen.indexOf(t.key) < 0){ seen.push(t.key); } });
	return seen.slice(0, RECENT_MAX);
}
export function pushRecent(list, key){ return [key].concat(list.filter((k)=>k !== key)).slice(0, RECENT_MAX); }
