// 灵签报告的译法
import { LUNAR_DATE } from './xiaoshuKit';

const GAN = { 甲: 'Jia', 乙: 'Yi', 丙: 'Bing', 丁: 'Ding', 戊: 'Wu', 己: 'Ji', 庚: 'Geng', 辛: 'Xin', 壬: 'Ren', 癸: 'Gui' };
// 签等:上上最好,下下最坏
const GRADE = { 上上吉: 'best of all', 上大吉: 'highest, very good', 大吉: 'very good', 上上: 'best, 1st of nine grades', 上吉: 'upper, good', 中吉: 'middle, good', 下吉: 'lower, good', 吉: 'good', 上平: 'upper, fair', 中平: 'middle, fair', 下平: 'lower, fair', 平: 'fair', 上中: '2nd of nine grades', 上下: '3rd of nine grades', 上: 'upper', 中上: '4th of nine grades', 中中: '5th of nine grades', 中: 'middle', 中下: '6th of nine grades', 下上: '7th of nine grades', 下中: '8th of nine grades', 下下: 'worst, 9th of nine grades', 下: 'lower' };
export const LINGQIAN_TERMS = {
	...Object.keys(GRADE).reduce((a, k)=>{ a[k] = [GRADE[k], k]; return a; }, {}),
	灵签: ['Oracle Lots', '霊籤'], '#签诗': ['The Poem', '籤詩'], '#解签': ['Commentaries', '籤の解'], '#分类断': ['By Subject', '事柄ごとの判断'], '#典故': ['The Story Behind It', '典故'], '#签谱与底本': ['The Book of Lots', '籤譜と底本'],
	所问: ['Question', '問い'], 问类: ['Subject', '問いの種類'], 得签: ['Lot drawn', '引いた籤'], 签谱: ['Set', '籤譜'], 求签: ['How Drawn', '籤の引き方'], 农历: ['Lunar Date', '旧暦'], 按已求得的签号查得: ['looked up by a number already drawn', 'すでに得た番号で調べた'],
	关帝灵签: ['Lots of Guandi', '関帝霊籤'], 江东王灵签: ['Lots of the King of Jiangdong', '江東王霊籤'], 洪恩真君灵签: ['Lots of the Hong’en Perfected Lord', '洪恩真君霊籤'], 注生堂灵签: ['Lots of the Hall of Births', '注生堂霊籤'],
	不掷筊: ['no blocks thrown', '筊を投げず'], 一次圣筊: ['confirmed by one holy throw of the blocks', '聖筊一回で確かめ'], 连三圣筊: ['confirmed by three holy throws in a row', '聖筊三回続きで確かめ'],
	典故: ['Story', '典故'], 签次: ['Stem Pair', '籤の順'], 原书无签诗: ['The book gives no poem for this lot.', '原書に籤詩はない。'], '此谱原书只有签诗，没有解签文字。': ['This book gives only the poems, with no commentary.', 'この籤譜は籤詩だけで、解はない。'],
	出处: ['Source', '出典'], 原文: ['Original Text', '原文'], 圣意: ['Divine Message', '聖意'], 东坡解: ['Dongpo’s Reading', '東坡解'], 碧仙注: ['Bixian’s Note', '碧仙注'], 解曰: ['Summary', '解曰'], 释义: ['Explanation', '釈義'], 占验: ['Recorded Outcomes', '占験'],
	事: ['Subject', '事柄'], 断: ['Reading', '判断'], 题: ['Title', '題'], 又一说: ['another telling', '一説'], 功名: ['rank and exams', '功名'], 求财: ['money', '求財'], 婚姻: ['marriage', '婚姻'], 六甲: ['pregnancy', '懐妊'], 疾病: ['illness', '病気'], 官司: ['lawsuit', '訴訟'], 出行: ['travel', '旅立ち'], 失物: ['lost things', '失せ物'], 家宅: ['the home', '家宅'], 农牧: ['farming', '農牧'], 时运: ['luck of the times', '時運'], 生意: ['business', '商売'], 丁口: ['household', '家族'],
	原书: ['Book', '原書'], 底本: ['Edition', '底本'], 签文: ['Text', '籤文'], '照原书字形录入。': ['Kept in the characters of the original.', '原書の字形のまま。'], 解签各家: ['The commentaries', '各家の解'],
	圣意断诸事: ['Divine Message: each kind of matter', '聖意は諸事を断ずる'], 东坡解说签意: ['Dongpo’s Reading: the sense of the lot', '東坡解は籤の意を説く'], 碧仙注说签意: ['Bixian’s Note: the sense of the lot', '碧仙注は籤の意を説く'], 解曰合断: ['Summary: the lot as a whole', '解曰はまとめて断ずる'], 释义逐句解诗: ['Explanation: the poem, line by line', '釈義は詩を句ごとに解く'], 占验记前人求得此签的应验: ['Recorded Outcomes: what befell earlier askers', '占験は先人がこの籤を得たときの応を記す'],
	维基文库: ['Chinese Wikisource', 'ウィキソース（中国語版）'], 正統道藏: ['Daoist Canon of the Zhengtong Reign (正統道藏)', '『正統道蔵』'], 涵芬樓影印本: ['Hanfenlou facsimile (涵芬樓影印本)', '涵芬楼影印本'],
};
export const LINGQIAN_PATTERNS = [
	LUNAR_DATE,
	[/^第 (\d+) 签$/, (m)=>`Lot ${m[1]}`, (m)=>`第${m[1]}籤`],
	[/^共 (\d+) 签$/, (m)=>`${m[1]} lots`, (m)=>`全${m[1]}籤`],
	[/^第 (\d+) 轮得签$/, (m)=>`drawn on round ${m[1]}`, (m)=>`${m[1]}巡目で得る`],
	[/^([甲乙丙丁戊己庚辛壬癸])([甲乙丙丁戊己庚辛壬癸])$/, (m)=>`${GAN[m[1]]}-${GAN[m[2]]}`, (m)=>`${m[1]}${m[2]}`],
];
