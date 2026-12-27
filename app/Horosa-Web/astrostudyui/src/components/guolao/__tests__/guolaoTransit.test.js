// 七政四余 行运 golden(guolaoTransit,据古籍 §10):洞微大限/小限/月限/童限。
import { computeDongwei, computeXiaoxian, computeYuexianYear, computeTongxian } from '../guolaoTransit';
import { monthLimitBranch } from '../guolaoMoiraTables';

describe('洞微大限(《星学大成》卷三起大限、卷七洞微百六限)', () => {
	test('行限次序与年数:命、相貌、福德、官禄、迁移、疾厄、妻妾、奴仆、男女、田宅、兄弟、财帛', () => {
		const d = computeDongwei(9);
		expect(d.rows.map((r)=>r.palace)).toEqual(['命宫', '相貌', '福德', '官禄', '迁移', '疾厄', '妻妾', '奴仆', '男女', '田宅', '兄弟', '财帛']);
		expect(d.rows.slice(1).map((r)=>r.years)).toEqual([10, 11, 15, 8, 7, 11, 4.5, 4.5, 4.5, 5, 5]);
	});
	test('命宫走到出限那一岁为止,接着就是相貌(原书例:太阳宫内九度余 → 十三岁出童限,相貌到二十三岁)', () => {
		const d = computeDongwei(9);   // 10 + 9/3 = 13
		expect(d.startAge).toBe(13);
		expect([d.rows[0].fromAge, d.rows[0].toAge]).toEqual([1, 13]);
		expect([d.rows[1].fromAge, d.rows[1].toAge]).toEqual([13, 23]);
		expect([d.rows[3].fromAge, d.rows[3].toAge]).toEqual([34, 49]);
		for(let i = 1; i < 12; i++){ expect(d.rows[i].fromAge).toBe(d.rows[i - 1].toAge); }
	});
	test('出限虚岁 = 10 + 度/3 + 生月/12,不取整:早则十岁余、晚则二十岁', () => {
		expect(computeDongwei(0).startAge).toBe(10);
		expect(computeDongwei(29).startAge).toBe(19.67);
		expect(computeDongwei(2.9).startAge).toBe(10.97);
		// 太阳宫内 19.50°、八月(酉月)生 → 17 岁 2 月出限;命宫扣 16.5 年,每年约 1.82°
		const d = computeDongwei(19.5, 8);
		expect(d.startAge).toBe(17.17);
		expect(d.rows[0].years).toBe(16.5);
		expect(d.rows[0].perYearDeg).toBeCloseTo(1.82, 2);
		expect(d.rows[1].fromAge).toBe(17.17);
	});
	test('命宫按通数十五年时,各宫入限岁数与原书逐条相同(福德二十六、官禄三十七、迁移五十二、疾厄六十、妻妾六十七、奴仆七十八)', () => {
		const at = Object.fromEntries(computeDongwei(15).rows.map((r)=>[r.palace, r.fromAge + 1]));
		expect(at).toMatchObject({ 福德: 26, 官禄: 37, 迁移: 52, 疾厄: 60, 妻妾: 67, 奴仆: 78 });
	});
	test('吊度逐岁列出,相貌每年三度', () => {
		const d = computeDongwei(9);
		expect(d.rows[0].entryDeg).toBe(9);
		expect(d.rows[0].diaodu[0]).toEqual({ age: 1, deg: 9 });
		expect(d.rows[1].perYearDeg).toBe(3);
		expect(d.rows[1].diaodu.length).toBe(10);
	});
});

describe('小限(§10.2:生年支加命宫逆数)', () => {
	test('age1=命宫宫支;age2财帛;age3兄弟;逆行一宫', () => {
		// 命宫午(idx6):age1=午(命宫)、age2=巳(财帛,逆)、age3=辰(兄弟)
		expect(computeXiaoxian('午', 1)).toEqual({ age: 1, palaceZi: '午', palaceName: '命宫' });
		expect(computeXiaoxian('午', 2)).toEqual({ age: 2, palaceZi: '巳', palaceName: '财帛' });
		expect(computeXiaoxian('午', 3)).toEqual({ age: 3, palaceZi: '辰', palaceName: '兄弟' });
		// 13 岁回命宫(12 年一轮)
		expect(computeXiaoxian('午', 13).palaceZi).toBe('午');
		expect(computeXiaoxian('午', 13).palaceName).toBe('命宫');
	});
	test('命宫子(idx0):age2=亥逆', () => {
		expect(computeXiaoxian('子', 1).palaceZi).toBe('子');
		expect(computeXiaoxian('子', 2).palaceZi).toBe('亥');
	});
	test('zi 含宫后缀容错;缺数据→null', () => {
		expect(computeXiaoxian('午宫', 1).palaceZi).toBe('午');
		expect(computeXiaoxian('', 1)).toBe(null);
	});
});

describe('月限 + 童限(§10.2)', () => {
	test('月限:生月起在今年小限宫、每月逆退一宫;生月以前接去年的小限宫数,与 monthLimitBranch 逐月一致', () => {
		const rows = computeYuexianYear('午', 1, 1);
		expect([rows[0].palaceZi, rows[0].palaceName]).toEqual(['午', '命宫']);
		expect([rows[1].palaceZi, rows[1].palaceName]).toEqual(['巳', '财帛']);
		const life = 125;   // 狮子 5°(午宫)
		[1, 2, 13, 37, 60].forEach((age)=>[1, 6, 12].forEach((b)=>{
			expect(computeYuexianYear('午', age, b).map((r)=>r.palaceZi)).toEqual(Array.from({ length: 12 }, (_, x)=>monthLimitBranch(life, age, b, x + 1)));
			expect(computeYuexianYear('午', age, b)[b - 1].palaceZi).toBe(computeXiaoxian('午', age).palaceZi);
		}));
		expect(computeYuexianYear('午', 5, 0)).toEqual([]);
	});
	test('童限:命财疾妻福顺排;出限≈逆至中气三日一年+10', () => {
		const t = computeTongxian(45);   // 太阳45°:距上一中气(45=15×3)0° → 出限10岁
		expect(t.palaces).toEqual(['命宫', '财帛', '疾厄', '妻妾', '福德']);
		expect(t.exitAge).toBe(10);
		expect(t.baseVariant).toBe('tong10');   // 默认通行十年
		const t2 = computeTongxian(50);   // 50 mod 15 = 5° → 5/3+10 ≈ 11.7
		expect(t2.exitAge).toBeCloseTo(11.7, 1);
	});
	test('童限基数分歧做成选项(古9/通行10默认/虚11·早不过11晚不过20)', () => {
		// 默认零回归:缺/无效 variant 均回退 tong10(=现状)。
		expect(computeTongxian(45, 'bad').exitAge).toBe(10);
		expect(computeTongxian(45, undefined).exitAge).toBe(10);
		// gu9 古九岁:base 9。
		expect(computeTongxian(45, 'gu9').exitAge).toBe(9);
		expect(computeTongxian(50, 'gu9').exitAge).toBeCloseTo(10.7, 1);
		// xu11 虚十一:base 11 + 早不过11晚不过20 界钳。
		expect(computeTongxian(45, 'xu11').exitAge).toBe(11);   // 0/3+11=11,界钳下限
		expect(computeTongxian(50, 'xu11').exitAge).toBeCloseTo(12.7, 1);   // 5/3+11
		expect(computeTongxian(45, 'xu11').baseVariant).toBe('xu11');
	});
});
