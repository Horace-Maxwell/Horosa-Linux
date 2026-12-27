// 梅花易数 · 原书占例金标。失败 = 引擎错,不得改测试将就;书里自己不合的地方在 classicCases.json 里写明,不拿引擎去迁就。
import CASES from './classicCases.json';
import { qiGua } from '../qigua';
import { linesOf } from '../bian';
import { analyzeMeihua } from '../facade';
import { quanGuaShu, chengShu } from '../yingqi';
import { gua64Name } from '../bagua';

const yaoOf = (lines, moving)=>lines.map((v, i)=>({ value: v, change: moving.indexOf(i + 1) >= 0 }));
const runGua = (c, extra)=>analyzeMeihua({ yao: yaoOf(linesOf(c.ben[0], c.ben[1]), [c.dong]), nongli: { time: `甲${c.input ? c.input.hourZhi : '子'}` }, askType: 'self', ...extra });

function expectBody(a, c){
	expect([a.ben.up, a.ben.lo]).toEqual(c.ben);
	expect(a.dong).toMatchObject({ pos: c.dong, by: 'single' });
	expect([a.hu.up, a.hu.lo]).toEqual(c.hu);
	expect([a.bian.up, a.bian.lo]).toEqual(c.bian);
	expect(a.bian.sameAsZhi).toBe(true);
	expect(a.ti.gua).toBe(c.ti);
	expect(a.rows[0].gua).toBe(c.yong);
	expect(a.rows.map((r)=>r.rel)).toEqual(c.rel);
}

describe('原书占例 · 从原始数字起卦', ()=>{
	test('十四例都在', ()=>{ expect(CASES.cast).toHaveLength(14); });
	CASES.cast.forEach((c)=>{
		test(`${c.name}（${c.src}）`, ()=>{
			const r = qiGua(c.fa, c.input);
			expect(r.error).toBeUndefined();
			expect([r.up, r.lo, r.dongYao]).toEqual([c.ben[0], c.ben[1], c.dong]);
			// 三个总数按「八以除卦、六以除爻」回推一致
			expect(r.upNum).toBe(c.sum.up % 8 || 8);
			expect(r.loNum).toBe(c.sum.lo % 8 || 8);
			expect(r.dongYao).toBe(c.sum.yao % 6 || 6);
			const cast = { fa: c.fa, xian: c.fa !== 'duanfa', cheng: c.cheng || null, steps: r.steps };
			const a = runGua(c, { cast, posture: c.posture });
			expectBody(a, c);
			expect(a.verdict.title).toBe(c.title);
			expect(a.steps).toBe(r.steps);
			if(c.quan){ expect(a.yingqi.quan.n).toBe(c.quan); }
			if(c.days){ expect(a.yingqi.cheng).toMatchObject({ base: c.cheng, n: c.days }); }
		});
	});
	test('西林寺额:四卦都比和,大字与书断不同 —— 凶从卦象来,不许为它改规则', ()=>{
		const c = CASES.cast.find((x)=>x.id === 'xilinsi');
		expect(c.book.agrees).toBe(false);
		const a = runGua(c);
		expect(a.rows.every((r)=>r.rel === '比和')).toBe(true);
		expect(a.verdict).toMatchObject({ title: '前后都顺', tone: 'good' });
		expect(c.book.verdict).toContain('祸');
	});
	test('书里不合的每一例都写明哪一句不合', ()=>{
		[...CASES.cast, ...CASES.gua].filter((c)=>!c.book.agrees).forEach((c)=>expect(c.book.note.length).toBeGreaterThan(10));
	});
	test('三家起造得出「全卦之数」的加法:本、互、变六个单卦的先天数相加', ()=>{
		expect(quanGuaShu(['坎', '巽', '离', '兑', '坤', '巽']).n).toBe(29);
		expect(quanGuaShu(['震', '离', '兑', '巽', '震', '震']).n).toBe(22);
		expect(quanGuaShu(['巽', '震', '艮', '坤', '巽', '兑']).n).toBe(31);
	});
	test('坐加倍、站照数、走取半', ()=>{
		expect(chengShu(10, 'zuo').n).toBe(20);
		expect(chengShu(10, 'li').n).toBe(10);
		expect(chengShu(10, 'xing').n).toBe(5);
		expect(chengShu(0, 'li')).toBeNull();
	});
});

describe('原书占例 · 直接给卦与动爻', ()=>{
	CASES.gua.forEach((c)=>{
		test(`${c.name}（${c.src}）`, ()=>{
			const a = runGua(c);
			expectBody(a, c);
			expect(gua64Name(a.ben.lines)).toBeTruthy();
		});
	});
});
