// 农历页「奇门年卦：X」一行:64 卦在英文、日文界面都是卦名本身(「否」不是 No、「家人」不是家族、「解」不是解说)
import { toEn } from '../scriptConvert/enConverter';
import { toHant, toHantClassic } from '../scriptConvert/hantConverter';
import { toJa, setKanjiBase } from '../scriptConvert/jaConverter';

const PINYIN = {
	噬嗑: 'Shi He', 井: 'Jing', 随: 'Sui', 蛊: 'Gu', 无妄: 'Wu Wang', 升: 'Sheng', 明夷: 'Ming Yi', 讼: 'Song',
	贲: 'Bi', 困: 'Kun', 既济: 'Ji Ji', 未济: 'Wei Ji', 家人: 'Jia Ren', 解: 'Xie', 丰: 'Feng', 涣: 'Huan',
	离: 'Li', 坎: 'Kan', 革: 'Ge', 蒙: 'Meng', 同人: 'Tong Ren', 师: 'Shi', 临: 'Lin', 遁: 'Dun',
	损: 'Sun', 咸: 'Xian', 节: 'Jie', 旅: 'Lü', 中孚: 'Zhong Fu', 小过: 'Xiao Guo', 归妹: 'Gui Mei', 渐: 'Jian',
	睽: 'Kui', 蹇: 'Jian', 兑: 'Dui', 艮: 'Gen', 履: 'Lü', 谦: 'Qian', 泰: 'Tai', 否: 'Pi',
	大畜: 'Da Chu', 萃: 'Cui', 需: 'Xu', 晋: 'Jin', 小畜: 'Xiao Chu', 豫: 'Yu', 大壮: 'Da Zhuang', 观: 'Guan',
	大有: 'Da You', 比: 'Bi', 夬: 'Guai', 剥: 'Bo', 乾: 'Qian', 坤: 'Kun', 姤: 'Gou', 复: 'Fu',
	大过: 'Da Guo', 颐: 'Yi', 鼎: 'Ding', 屯: 'Zhun', 恒: 'Heng', 益: 'Yi', 巽: 'Xun', 震: 'Zhen',
};
const NAMES = Object.fromEntries(Object.keys(PINYIN).map((g)=>[`奇门年卦：${g}`, `Qi Men year hexagram: ${PINYIN[g]}`]));
const LINES = Object.keys(NAMES);

test('🔴 英文:每一卦都译成拼音卦名,不留汉字', ()=>{
	expect(LINES.length).toBe(64);
	LINES.forEach((t)=>expect([t, toEn(t, 'calendar glyphtext')]).toEqual([t, NAMES[t]]));
	expect(toEn('奇门年卦：否', 'calendar glyphtext')).toBe('Qi Men year hexagram: Pi');
	expect(toEn('奇门年卦：家人', 'calendar glyphtext')).toBe('Qi Men year hexagram: Jia Ren');
});

test('🔴 日文:卦名照汉字写,不当普通词译', ()=>{
	setKanjiBase(toHant, toHantClassic);
	LINES.forEach((t)=>expect(Array.from(toJa(t, 'calendar')).length).toBe(Array.from(t).length));
	expect(toJa('奇门年卦：家人', 'calendar')).toBe('奇門年卦：家人');
	expect(toJa('奇门年卦：解', 'calendar')).toBe('奇門年卦：解');
});
