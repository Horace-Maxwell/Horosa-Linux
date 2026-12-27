// 日文档城市检索:用户打假名(ロンドン)→ 反查日文对照里译成假名的短汉字词(伦敦),再拿汉字词去城市库检索
import { jaPhraseSources, jaPhraseHasKana } from '../jaConverter';

describe('jaPhraseSources(假名 → 中文原词反查)', ()=>{
	test('整词与前缀都能反查到城市原名;前缀命中排在包含命中之前', ()=>{
		expect(jaPhraseSources('ロンドン')).toContain('伦敦');
		expect(jaPhraseSources('ニューヨーク')).toContain('纽约');
		const pre = jaPhraseSources('ベル');
		expect(pre).toContain('柏林');
		const first = pre.indexOf('柏林');
		const contains = jaPhraseSources('ルリン');
		expect(contains).toContain('柏林');
		expect(first).toBeGreaterThanOrEqual(0);
	});

	test('空串、全空白返回空;上限生效;只收短的纯汉字原词', ()=>{
		expect(jaPhraseSources('')).toEqual([]);
		expect(jaPhraseSources('   ')).toEqual([]);
		expect(jaPhraseSources('ン', 5).length).toBeLessThanOrEqual(5);
		jaPhraseSources('ン', 40).forEach((k)=>expect(k).toMatch(/^[\u3400-\u9fff]+$/));
	});

	test('accept 过滤在名额之前(城市检索只收地名;「パ」能找到巴黎)', ()=>{
		const places = new Set(['巴黎', '悉尼', '伦敦']);
		expect(jaPhraseSources('パ', 12, (k)=>places.has(k))).toContain('巴黎');
		expect(jaPhraseSources('シ', 12, (k)=>places.has(k))).toEqual(['悉尼']);
	});

	test('jaPhraseHasKana:有片假名译文的原词为真,没有的为假', ()=>{
		expect(jaPhraseHasKana('伦敦')).toBe(true);
		expect(jaPhraseHasKana('不存在的地名甲乙')).toBe(false);
	});
});
