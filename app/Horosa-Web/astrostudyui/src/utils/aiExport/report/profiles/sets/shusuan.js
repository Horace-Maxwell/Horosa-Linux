// 这一组的登记:导出键 → 版式。
import { buildShaoziDoc } from '../shaozi';
import { buildTiebanDoc } from '../tieban';
import { buildFendjingDoc } from '../fendjing';
import { buildBeijiDoc } from '../beiji';
import { buildNanjiDoc } from '../nanji';
import { buildChunziDoc } from '../chunzi';
import { buildHeluoDoc } from '../heluo';
import { buildCanpingDoc } from '../canping';
import { buildZhengchuanDoc } from '../zhengchuan';
import { nanjiNote } from '../nanjiNotes';
import { readKin } from '../shusuanKit';
import { SHUSUAN, SHUSUAN_PATTERNS, MANSION } from '../shusuanTerms';

const KEEP_LETTERS = { 屯: ['屯', '屯'], 分: ['分', '分'], 離: ['離', '離'], 石: ['Stone', '石'], 开: ['Open', '開'], 发: ['Issue', '発'], 收: ['Gather', '収'], 闭: ['Close', '閉'], 四: ['4', '四'], 五: ['5', '五'], 六: ['6', '六'], 七: ['7', '七'] };
// 蠢子数的星只是代码里的一个字(「井阳12午」),不译成星名、五行
const KEEP_STARS = Object.entries({ 阳: '陽', 阴: '陰', 龙: '龍', 气: '気', 计: '計', 罗: '羅', 巨: '巨', 紫: '紫', 孛: '孛', 文: '文', 武: '武', 金: '金', 木: '木', 水: '水', 火: '火', 土: '土' }).reduce((m, [k, v])=>({ ...m, [k]: [k, v] }), {});
// 宿名连着字一起出:危、尾、胃的拼音都是 Wei,只写拼音对不回代码
Object.entries({ ...MANSION, 昂: 'Mao', 嘴: 'Zi' }).forEach(([k, v])=>{ KEEP_STARS[`${k} ${v}`] = [`${k} ${v}`, k]; });
const one = (build)=>({ build, read: readKin, terms: SHUSUAN, patterns: SHUSUAN_PATTERNS });
export default {
	shaozi: one(buildShaoziDoc),
	tieban: one(buildTiebanDoc),
	fendjing: one(buildFendjingDoc),
	beiji: one(buildBeijiDoc),
	nanji: { ...one(buildNanjiDoc), patterns: [[/^.{3,20}$/, (m)=>nanjiNote(m[0], 0), (m)=>nanjiNote(m[0], 1)]].concat(SHUSUAN_PATTERNS) },
	chunzi: { ...one(buildChunziDoc), terms: { ...SHUSUAN, ...KEEP_STARS } },
	heluo: one(buildHeluoDoc),
	canping: one(buildCanpingDoc),
	// 声母字「離」「分」是读音,不是卦名、时间单位
	zhengchuan: { ...one(buildZhengchuanDoc), terms: { ...SHUSUAN, ...KEEP_LETTERS, 月: ['Month', '月'], 年: ['Year', '年'], 尽: ['Ended', '尽'] } },
};
