// 灵棋经报告的译法
import { LUNAR_DATE } from './xiaoshuKit';

export const LINGQI_TERMS = {
	灵棋经: ['Ling Qi Jing', '霊棋経'], '#棋势': ['The Cast', '棋の並び'], '#繇辞与断诗': ['Oracle and Verse', '繇辞と断詩'], '#课断与诸家注': ['Verdict and Commentaries', '課断と諸家の注'], '#词义': ['Terms Used', '用語'],
	所问: ['Question', '問い'], 问类: ['Subject', '問いの種類'], 仕途: ['career', '仕官・昇進'], 求财: ['wealth', '求財'], 婚姻: ['marriage', '婚姻'], 疾病: ['illness', '病気'], 行人: ['a traveler', '行人'], 官讼: ['lawsuit', '訴訟'], 家宅: ['the home', '家宅'],
	所得之卦: ['Figure', '得た卦'], 不入一百二十四卦之数: ['outside the 124 figures', '百二十四卦の数に入らない'], 棋数: ['Pieces Face Up', '表の棋'], 十二棋皆覆: ['all twelve face down', '十二の棋がすべて伏せ'], 农历: ['Lunar Date', '旧暦'], 占时: ['Day of Asking', '占う日'], '戊日。经文卷首：六戊日不宜占卜': ['a Wu day; the book opens by saying not to consult it on the six Wu days', '戊の日。経の巻頭に「六戊の日は占うべからず」とある'],
	位: ['Row', '位'], 正面: ['Face Up', '表'], 阴阳: ['Yin / Yang', '陰陽'], 所主: ['Stands For', '主るもの'], 上位: ['Upper', '上位'], 中位: ['Middle', '中位'], 下位: ['Lower', '下位'], 少阳: ['young yang', '少陽'], 少阴: ['young yin', '少陰'], 太阳: ['great yang', '太陽'], 老阴: ['old yin', '老陰'], 覆: ['face down', '伏せ'],
	君: ['ruler', '君'], 臣: ['minister', '臣'], 民: ['people', '民'], 天: ['Heaven', '天'], 人: ['Man', '人'], 地: ['Earth', '地'],
	层际: ['Between Rows', '位どうし'], '各层不成耦，也不成敌': ['no pair and no rivals', '耦も敵もない'], 格局: ['Pattern', '格局'], 阴盛者志异而乖: ['where yin prevails, aims differ and part', '陰が盛んなら志が異なって背く'], 阳多者道同而助: ['where yang prevails, they share the way and help each other', '陽が多ければ道を同じくして助け合う'],
	繇辞: ['Oracle', '繇辞'], 断诗: ['Verse', '断詩'], 又一首: ['Second verse', 'もう一首'],
	出处: ['Source', '出典'], 原文: ['Original Text', '原文'], 课断: ['Verdict', '課断'], 此卦无注: ['no note on this figure', 'この卦に注はない'], 原书小注: ['Note in the Book', '原書の小注'],
	三位: ['The three rows', '三つの位'], '上为君为天，中为臣为人，下为民为地。': ['Upper is ruler and Heaven, middle is minister and Man, lower is people and Earth.', '上は君で天、中は臣で人、下は民で地。'], 枚数: ['Pieces', '枚数'], '一为少阳，二为少阴，三为太阳，四为老阴，全覆不计。': ['One is young yang, two young yin, three great yang, four old yin; none is not counted.', '一は少陽、二は少陰、三は太陽、四は老陰。すべて伏せは数えない。'], 耦与敌: ['Pair and rivals', '耦と敵'], '少阳配少阴为耦，得耦而悦；太阳配老阴为敌，得敌而争。': ['Young yang with young yin is a pair, and brings joy; great yang with old yin are rivals, and bring strife.', '少陽と少陰は耦で、耦を得れば悦ぶ。太陽と老陰は敵で、敵を得れば争う。'],
};
const ROW = { 上: ['upper', '上'], 中: ['middle', '中'], 下: ['lower', '下'] };
const N = { 〇: 0, 一: 1, 二: 2, 三: 3, 四: 4 };
export const LINGQI_PATTERNS = [
	LUNAR_DATE,
	[/^第 (\d+) 卦$/, (m)=>`No. ${m[1]} of 124`, (m)=>`第${m[1]}卦`],
	[/^(\d) 枚$/, (m)=>m[1], (m)=>`${m[1]}枚`],
	[/^([〇一二三四])上([〇一二三四])中([〇一二三四])下$/, (m)=>`${N[m[1]]} upper, ${N[m[2]]} middle, ${N[m[3]]} lower`, (m)=>`上${N[m[1]]}・中${N[m[2]]}・下${N[m[3]]}`],
	[/^阳 (\d) 层，阴 (\d) 层$/, (m)=>`${m[1]} yang, ${m[2]} yin`, (m)=>`陽${m[1]}層、陰${m[2]}層`],
	[/^(.)(.)为(耦|敌)，得.而.$/, (m)=>(m[3] === '耦' ? `${ROW[m[1]][0]} and ${ROW[m[2]][0]} make a pair and are glad` : `${ROW[m[1]][0]} and ${ROW[m[2]][0]} are rivals and contend`), (m)=>(m[3] === '耦' ? `${m[1]}と${m[2]}は耦で、耦を得て悦ぶ` : `${m[1]}と${m[2]}は敵で、敵を得て争う`)],
];
