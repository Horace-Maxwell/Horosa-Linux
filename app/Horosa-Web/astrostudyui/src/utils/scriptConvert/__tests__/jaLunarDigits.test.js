import { toJa } from '../jaConverter';
import { cnDigits } from '../jaPatterns';

// 日文里旧历日期写阿拉伯数字(11月14日),不照搬「十一月十四」
describe('旧历日期写成数字', ()=>{
	test('中文数字 → 阿拉伯数字:初几、十几、廿几、卅、逐位年份、正冬腊;认不得的给 undefined(整条不套)', ()=>{
		const cases = { 初一: '1', 十: '10', 十四: '14', 二十: '20', 廿九: '29', 三十: '30', 卅: '30', 一九八四: '1984', 正: '1', 冬: '11', 腊: '12' };
		Object.keys(cases).forEach((k)=>expect([k, cnDigits(k)]).toEqual([k, cases[k]]));
		['甲', '初甲', '十甲'].forEach((k)=>expect([k, cnDigits(k)]).toEqual([k, undefined]));
	});
	test('八字页的旧历日期', ()=>{
		expect(toJa('十一月十四', 'bazi')).toBe('11月14日');
		expect(toJa('丙午年十一月十四亥时', 'bazi')).toMatch(/^丙午年11月14日 ?亥の刻$/);
	});
});

test('逐段拼出来的句子:夹在两段字之间的半角逗号 / 冒号写成全角,数字两边的不动', ()=>{
	const s = toJa('少年:情感与欲望萌发,审美、恋慕与享乐倾向', 'direction');
	expect(s).toContain('：');
	expect(s).not.toMatch(/[:,;]/);
	expect(toJa('时刻 12:30,保存', 'direction')).toContain('12:30');
});
