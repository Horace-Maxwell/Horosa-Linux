// 太乙数 JS 旁路 ↔ Python 引擎 对齐(防 TaiYiCore.js 与后端 kintaiyi 漂移):
//   ① 主客定算立成表 findCal 已固定;② 五福/大游/小游 按「年」落宫(宫数 1-9)。
// 真值与后端回归测试(test_taiyi_kintaiyi_golden.py)同源;失败=重核真值,勿改测试将就。
import { findCal, getWufu, getBigYo, getSmallYo, getKingBase, getFlyFu, getJing } from '../core/TaiYiCore';

describe('太乙 主客定算立成表 findCal(已固定)', ()=>{
	test('阳局关键行 == 后端', ()=>{
		expect(findCal('阳', 1)).toEqual([7, 13, 13]);
		expect(findCal('阳', 42)).toEqual([27, 12, 34]);
		expect(findCal('阳', 49)).toEqual([24, 25, 25]);
	});
	test('阴局关键行 == 后端', ()=>{
		expect(findCal('阴', 1)).toEqual([5, 29, 7]);
	});
	test('全 72 局 × 阴阳:返回 [主算,客算,定算]、值域 [1,40]', ()=>{
		['阳', '阴'].forEach((yy)=>{
			for(let n = 1; n <= 72; n++){
				const row = findCal(yy, n);
				expect(Array.isArray(row) && row.length === 3).toBe(true);
				row.forEach((v)=>{ expect(v >= 1 && v <= 40).toBe(true); });
			}
		});
	});
});

describe('太乙 游神(五福/大游/小游)按年落宫', ()=>{
	test('724 → 五福艮(3)·大游巽(9)·小游乾(1)', ()=>{
		expect(getWufu(724)).toBe(3);
		expect(getBigYo(724)).toBe(9);
		expect(getSmallYo(724)).toBe(1);
	});
	test('634 → 五福中(5)', ()=>{
		expect(getWufu(634)).toBe(5);
	});
	test('不变量:五福恒 ∈ {乾艮巽坤中}=(1,3,9,7,5);大游/小游不入中(5)', ()=>{
		for(let y = 1; y < 2200; y += 7){
			expect([1, 3, 9, 7, 5]).toContain(getWufu(y));
			expect(getBigYo(y)).not.toBe(5);
			expect(getSmallYo(y)).not.toBe(5);
		}
	});
	test('负年(公元前)零年修正不崩、值域合法', ()=>{
		[-1, -100, -213].forEach((y)=>{
			expect([1, 3, 9, 7, 5]).toContain(getWufu(y));
			expect(getBigYo(y)).toBeGreaterThanOrEqual(1);
			expect(getSmallYo(y)).toBeGreaterThanOrEqual(1);
		});
	});
});

// 与后端 test_taiyi_spirits_classic_examples.py 同一批古籍实例与原文次序:前后端各写一份式子,两边都对着书核
describe('太乙诸神落宫:书里写明年份与宫位的实例', ()=>{
	const acc = (y)=>10153917 + y;
	const seqOf = (name, n, yin)=>Array.from({ length: n }, (_, i)=>getJing(name, i + 1, yin));
	test('君基:嘉靖甲申入酉、甲寅入戌、万历甲申入亥;住满三十年才换', ()=>{
		expect([1524, 1554, 1584].map((y)=>getKingBase(acc(y)))).toEqual(['酉', '戌', '亥']);
		expect([1523, 1553, 1583].map((y)=>getKingBase(acc(y)))).toEqual(['申', '酉', '戌']);
	});
	test('五福:雍熙甲申入巽、天圣己巳入坤、熙宁甲寅入中;大游长兴庚寅起七宫;小游万历丁亥在九宫', ()=>{
		expect([983, 984, 1028, 1029, 1073, 1074].map(getWufu)).toEqual([3, 9, 9, 7, 7, 5]);
		expect([929, 930, 965, 966, 1020, 1587].map(getBigYo)).toEqual([6, 7, 7, 8, 9, 9]);
		expect(getSmallYo(1587)).toBe(9);
	});
	test('飞符:起辰行十二支、三算一宫,不落中', ()=>{
		expect(Array.from({ length: 36 }, (_, i)=>getFlyFu(i + 1)).join('')).toBe('辰辰辰巳巳巳午午午未未未申申申酉酉酉戌戌戌亥亥亥子子子丑丑丑寅寅寅卯卯卯');
		expect(getFlyFu(36 * 9)).toBe('卯');
	});
	test('十精次序照《武经总要》原文,阳局 / 阴局', ()=>{
		expect(seqOf('threewind', 9).join('')).toBe('372615948');
		expect(seqOf('threewind', 9, true).join('')).toBe('738495162');
		expect(seqOf('fivewind', 9).join('')).toBe('135792468');
		expect(seqOf('fivewind', 9, true).join('')).toBe('975318642');
		expect(seqOf('eightwind', 9).join('')).toBe('234567891');
		expect(seqOf('eightwind', 9, true).join('')).toBe('876543219');
		expect(seqOf('flybird', 9).join('')).toBe('123456789');
		expect(seqOf('kingfu', 20).join('')).toBe('戌乾亥子子丑艮寅卯卯辰巽巳午午未坤申酉酉');
		expect(getJing('kingfu', 1, true)).toBe('辰');
		expect(seqOf('taijun', 5).join('')).toBe('子午卯酉子');
	});
});
