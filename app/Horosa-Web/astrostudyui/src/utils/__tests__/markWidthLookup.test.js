// 整句对照不计标点宽度:中文源句改过标点、旧存档仍是改之前的写法、后端给的是另一种写法,都认同一条译文
import { widenMarks, byMarkWidth } from '../scriptConvert/markWidth';
import { toEn } from '../scriptConvert/enConverter';
import { toJa } from '../scriptConvert/jaConverter';

describe('标点宽度', ()=>{
	it('只换跟在汉字或右括号后面的;时刻、千分位、英文里的不碰', ()=>{
		expect(widenMarks('庙旺,空亡;(留)!共 1,000 条, 12:30 起')).toBe('庙旺，空亡；(留)！共 1,000 条， 12:30 起');
		expect(widenMarks('Moon: full, 3;4')).toBe('Moon: full, 3;4');
	});
	it('两边写法不同都找得到;表里两种都有时不混;没有 → undefined,明写不译 → null', ()=>{
		const a = { '甲句，乙句': 'A', '丙句;丁句': 'B', '戊句,己句': 'half', '戊句，己句': 'full', '庚句，辛句': null };
		expect(byMarkWidth('甲句,乙句', [a])).toBe('A');
		expect(byMarkWidth('丙句；丁句', [a])).toBe('B');
		expect(byMarkWidth('戊句，己句', [a])).toBeUndefined();   // 原样那条由调用方先查到
		expect(byMarkWidth('庚句,辛句', [a])).toBeNull();
		expect(byMarkWidth('没有这一句,真的', [a])).toBeUndefined();
	});
	it('英文与日文:半角、全角、繁体三种写法译成同一句', ()=>{
		['寅午戌三宫为得地，科甲之宿', '寅午戌三宫为得地,科甲之宿', '寅午戌三宮為得地,科甲之宿'].forEach((s)=>{
			expect(toEn(s, 'mingother')).toBe(toEn('寅午戌三宫为得地，科甲之宿', 'mingother'));
			expect(toJa(s, 'mingother')).toBe(toJa('寅午戌三宫为得地，科甲之宿', 'mingother'));
		});
		expect(toEn('寅午戌三宫为得地,科甲之宿', 'mingother')).not.toMatch(/[一-鿿]/);
	});
	it('行星速度:两种标点、带不带逆行都是一项读数', ()=>{
		expect(toEn('0.553度；平均')).toBe('0.553°/day; average');
		expect(toEn('-0.04度；逆行；平均')).toBe('-0.04°/day; retrograde; average');
		expect(toJa('0.553度；平均')).toBe('0.553°/日；平均');
		expect(toJa('-0.04度；逆行；平均')).toBe('-0.04°/日；逆行；平均');
	});
});
