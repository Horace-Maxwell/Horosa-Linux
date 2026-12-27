// 择日十门共用的几个词,与条件、读数的译法。英文多半由全站对照译好(「日柱时柱支六合」一类上万种组合),这里只补缺的;
// 日文的全站对照只换字形,条件里的「在、入、临、与」要换成日文的说法,句式收在 zeriJa.js。
import { ZERI_JA, ZERI_JA_LAST } from './zeriJa';
import { SKY_PATTERNS } from './zeriSkyTerms';

// 太乙择日条件里只写一个字的格局(「格局:掩/迫」)
const GEJU_CHAR = { 掩: 'Yan', 迫: 'Po', 关: 'Guan', 囚: 'Qiu', 格: 'Ge', 对: 'Dui', 提: 'Ti', 挟: 'Xie', 击: 'Ji' };
export const ZERI_TERMS = {
	合日伏焦: ['Conjunct Sun: Hidden / Scorched', '合日伏焦'], 搜索口径: ['Search Settings', '探索の設定'],
	搜索范围: ['Period searched', '探索期間'], 用事人本命: ['Natal chart used', '用事者の本命'], 入选日子: ['Days found', '該当する日'], 入选时刻: ['Times found', '該当する時刻'],
	'#入选时刻': ['Times Found', '該当する時刻'], '#入选日子': ['Days Found', '該当する日'], '#择日条件': ['Conditions', '択日の条件'], '#选中时刻': ['Selected Moment', '選択中の時刻'], '#逐条核对': ['Conditions Checked, Time by Time', '条件の照合（時刻ごと）'], '#搜索口径': ['Search Settings', '探索の設定'],
	盘中要目: ['Plate Details', '盤の要目'], 编号: ['No.', '番号'], 连接: ['Logic', '接続'], 条件: ['Condition', '条件'], 设定: ['Required', '指定'], 各段实际: ['Actual, in every period', '実際（全区間）'], 实际: ['Actual', '実際'],
	次: ['#', '番'], 开始: ['Start', '開始'], 结束: ['End', '終了'], 长短: ['Length', '長さ'], 每段长短: ['Each lasts', '各区間の長さ'], 次日: ['next day', '翌日'], 说明: ['Note', '備考'],
	入选: ['Found', '該当'], 最长一段: ['Longest', '最長'], 结果: ['Result', '結果'], 清单: ['List', '一覧'],
	'搜索到了上限，清单不完整': ['The search reached its limit, so the list is incomplete', '探索が上限に達したため、一覧は途中まで'],
	尚未择时或无命中: ['No search run yet, or nothing found', '未探索、または該当なし'], 尚未择吉或无命中: ['No search run yet, or nothing found', '未探索、または該当なし'], '尚未找局。': ['No search run yet', '未探索'], 尚未执行搜索: ['No search run yet', '未探索'],
	'时间段内无满足条件的时辰。': ['Nothing in the period meets the conditions', '期間内に条件を満たす時辰はない'], '时间段内无满足全部条件的时刻。': ['Nothing in the period meets every condition', '期間内にすべての条件を満たす時刻はない'],
	与入选时刻: ['Among the times found', '該当時刻との関係'], 不在入选的时刻里: ['Not one of the times found', '該当する時刻に含まれない'], 没有判读的: ['Not checked', '未照合'], 结合次序: ['How they combine', '結合の順序'], 分组: ['Group', 'グループ'],
	且: ['and', 'かつ'], 或: ['or', 'または'], 异或: ['xor', '排他的に'], 非: ['not', '否定'],
	天星择日: ['Tian Xing Electional', '天星択日'], 老黄历择日: ['Traditional Almanac Electional', '老黄暦択日'], 留: ['stationary', '留'], 部分在场: ['not all of them', '一部のみ'], 未出现: ['absent', 'なし'], 无: ['none', 'なし'], 天芮天禽: ['Tian Rui with Tian Qin', '天芮・天禽'],
	'Tithi 月相日': ['Tithi', 'ティティ'], 星期: ['Weekday', '曜日'], 月宿: ['Nakshatra', 'ナクシャトラ'], 无忌: ['no dosha', '忌みなし'], 星宿: ['Xing Mansion', '星宿'], 命宫主星: ['Main stars in the Life Palace', '命宮の主星'], 年干四化: ['Year-stem transformations', '年干の四化'], 六壬课体: ['Liu Ren pattern', '六壬の課体'], 奇门局: ['Qi Men Ju', '奇門の局'], 太乙局: ['Tai Yi Ju', '太乙の局'], 课体: ['Pattern', '課体'],
	搜索盘面: ['Chart used for the search', '探索に使う盤'], 盘别: ['Chart type', '盤の種類'], 起局: ['Ju method', '起局法'], 排法: ['Plate method', '布盤法'], 紫微设置: ['Zi Wei settings', '紫微斗数の設定'], 与本盘相同: ['Same as this chart', 'この盤と同じ'], 搜索用: ['search:', '探索：'], 本盘用: ['this chart:', 'この盤：'],
	主火: ['governs Fire', '火を主る'], 主水: ['governs Water', '水を主る'], 亢旱: ['drought', '旱魃'], 阴疫: ['epidemic', '疫病'], 主大灾: ['great disaster', '大災を主る'],
	年干: ['Year Stem', '年干'], 月干: ['Month Stem', '月干'], 日干: ['Day Stem', '日干'], 时干: ['Hour Stem', '時干'],
	年支: ['Year Branch', '年支'], 月支: ['Month Branch', '月支'], 日支: ['Day Branch', '日支'], 时支: ['Hour Branch', '時支'],
	年支藏: ['Year Branch holds', '年支の蔵干'], 月支藏: ['Month Branch holds', '月支の蔵干'], 日支藏: ['Day Branch holds', '日支の蔵干'], 时支藏: ['Hour Branch holds', '時支の蔵干'],
};
const S = (n, one)=>`${n} ${one}${Number(n) === 1 ? '' : 's'}`;
export const ZERI_PATTERNS = [
	[/^(\d+) 段$/, (m)=>S(m[1], 'period'), (m)=>`${m[1]}区間`],
	[/^(年计)?第(.)纪第(.)元$/, (m)=>`${m[1] ? 'Year Count: ' : ''}Ji ${'一二三四五六'.indexOf(m[2]) + 1}, Yuan ${'一二三四五'.indexOf(m[3]) + 1}`, (m)=>`${m[1] ? '年計' : ''}第${m[2]}紀第${m[3]}元`],
	[/^格局[:：](.+)$/, (m, t)=>`Patterns: ${m[1].split(/([/、])/).map((x)=>(x === '/' ? ' / ' : (x === '、' ? ', ' : (GEJU_CHAR[x] || t(x))))).join('')}`, null],
	[/^(上|下)弦第 (\d+) 日$/, (m)=>`${m[1] === '上' ? 'Shukla' : 'Krishna'} ${m[2]}`, (m)=>`${m[1] === '上' ? '白分' : '黒分'}第${m[2]}日`],
	[/^(\S+)在第 (\d) 足$/, (m, t)=>`${t(m[1])} in pada ${m[2]}`, (m, t)=>`${t(m[1])}は第${m[2]}パーダ`],
	[/^(\S+)落第 (\d+) 宫$/, (m, t)=>`${t(m[1])} in house ${m[2]}`, (m, t)=>`${t(m[1])}は第${m[2]}ハウス`],
	[/^Panchaka 余 (\d)（(.+)）$/, (m, t)=>`Panchaka remainder ${m[1]} (${t(m[2])})`, (m, t)=>`パンチャカ 余り${m[1]}（${t(m[2])}）`],
	// 七政:「金:寅宫·房宿·速+1°04′42″·态:庙/旺」
	[/^(.):(.)宫·(.)宿·速([+-]?[\d.]+(?:°\d+′[\d.]+″)?)(?:·态:(.+))?$/, (m, t)=>`${t(m[1])} in ${t(m[2])}, ${t(`${m[3]}宿`)}, ${m[4]} a day${m[5] ? `; ${m[5] === '无' ? 'none of the seven states' : m[5].split('/').map(t).join(', ')}` : ''}`, null],
	[/^超神满(\d+)天[即才]闰(?:（(从宽|从严)）)?$/, (m)=>`intercalate once Chao Shen reaches ${m[1]} days${m[2] ? ` (${m[2] === '从宽' ? 'lenient' : 'strict'})` : ''}`, (m)=>`超神が${m[1]}日に達したら閏を置く${m[2] ? `（${m[2] === '从宽' ? '緩い基準' : '厳しい基準'}）` : ''}`],
	[/^(\d+) 天$/, (m)=>S(m[1], 'day'), (m)=>`${m[1]}日`],
	[/^以下为前 (\d+) 段$/, (m)=>`the first ${m[1]} are listed`, (m)=>`以下は最初の${m[1]}区間`],
	[/^在第 (\d+) 段内$/, (m)=>`Inside no. ${m[1]}`, (m)=>`${m[1]}番の区間に含まれる`],
	[/^(?:择时|择吉|找局|搜索)(中途断了|还没搜完|中途取消)(?:，只扫到 (.+?))?：(以上只是部分结果|.+没有命中)$/,
		(m)=>`${{ 中途断了: 'The search was cut off', 还没搜完: 'The search is still running', 中途取消: 'The search was cancelled' }[m[1]]}${m[2] ? ` at ${m[2]}` : ''}; ${/部分/.test(m[3]) ? 'the list is partial' : 'nothing found up to there'}`,
		(m)=>`${{ 中途断了: '探索が途中で切れた', 还没搜完: '探索の途中', 中途取消: '探索を途中で中止' }[m[1]]}${m[2] ? `（${m[2]}まで）` : ''}。${/部分/.test(m[3]) ? '一覧は一部のみ' : 'そこまでに該当なし'}`],
	// 「君基算=39(重阳数(主火·亢旱)、长数)」
	[/^(..)算=(\d+)\((.+)\)$/, (m, t)=>`${t(m[1])} count ${m[2]}: ${m[3].split('、').map((x)=>{ const k = x.match(/^(.+?)\((.+)\)(?:·(.+))?$/); return k ? `${t(k[1])} (${k[2].split('·').concat(k[3] || []).map(t).join(', ')})` : x.split('·').map(t).join(', '); }).join('; ')}`, null],
	[/^([禄权科忌])([\u4e00-\u9fff]{2})$/, (m, t)=>`${t(m[2])}: ${t(`化${m[1]}`)}`, (m, t)=>`${t(`化${m[1]}`)} ${t(m[2])}`],
	[/^冲(.)\((..)\)·煞(.)$/, (m, t)=>`clashes with ${t(m[1])} (${m[2]}); Sha in the ${{ 东: 'east', 南: 'south', 西: 'west', 北: 'north' }[m[3]] || t(m[3])}`, (m, t)=>`冲：${t(m[1])}（${m[2]}）・殺：${t(m[3])}`],
	[/^([年月日时])柱空亡 (..)$/, (m, t)=>`${t(`${m[1]}柱`)} void: ${t(m[2].charAt(0))}, ${t(m[2].charAt(1))}`, (m)=>`${m[1] === '时' ? '時' : m[1]}柱の空亡：${m[2]}`],
].concat(ZERI_JA.map(([re, fn])=>[re, null, fn]));
// 天星的条件与读数是另一套话
export const SKY_ZERI_PATTERNS = ZERI_PATTERNS.concat(SKY_PATTERNS);
// 放在母技法的词表之后:母技法认不出的「名目:取值」才走这里
export const ZERI_LAST = ZERI_JA_LAST;
// 中文版:条件表的紧凑记法写成话(「天乙贵人@月」→「天乙贵人（月柱）」),半角冒号换全角
export const zeriZh = (s)=>s.replace(/@([年月日时]+)(?=$|\()/, '（$1柱）').replace(/([\u4e00-\u9fff）]):(?=[\u4e00-\u9fff])/g, '$1：').replace(/^([A-Z][a-z]+):(?=\S)/, '$1：').replace(/^月亮空亡 VOC[（(]([^（()）]+)(?:[（(](\d+)[)）])?[）)]$/, (x, a, b)=>`月亮空亡（${a}${b ? `·${b}` : ''}）`);
