import {
	HOUSE_DEFAULT, normalizeHouse, patchHouse, yunOfYear, houseView, houseInto, houseSnapshotLine, mergeParams, normalizeView, normalizeDesk, readDesk, HOUSE_LS_KEY,
} from '../desk/houseModel';
import { liqiDefaultState } from '../liqiWorkspace/options';
import { computeLiqi } from '../liqiWorkspace/compute';
import { zibai } from '../zibai';

const AT = new Date(2026, 5, 1);

describe('这套房子:填一次,各法共用', ()=>{
	test('元运:每运二十年,一百八十年一周', ()=>{
		expect([1864, 1883, 1884, 1984, 2003, 2004, 2023, 2024, 2043, 2044].map(yunOfYear)).toEqual([1, 1, 2, 7, 7, 8, 8, 9, 9, 1]);
		expect(yunOfYear(1863)).toBe(9);
		expect(yunOfYear('')).toBe(null);
		expect(yunOfYear(20.5)).toBe(null);
	});
	test('给了度数,向首跟着度数走;另选一座山,旧度数作废', ()=>{
		const a = patchHouse(HOUSE_DEFAULT, { deg: 45 });
		expect(a.xiang).toBe('艮');
		expect(patchHouse(a, { xiang: '酉' })).toMatchObject({ xiang: '酉', deg: '' });
		expect(patchHouse(a, { deg: -10 }).deg).toBe(350);
	});
	test('从命盘带来的名字:手改出生年或男女就不再算数', ()=>{
		const a = patchHouse(HOUSE_DEFAULT, { zhuYear: 1990, zhuName: '甲' });
		expect(a.zhuName).toBe('甲');
		expect(patchHouse(a, { moveYear: 2005 }).zhuName).toBe('甲');
		expect(patchHouse(a, { zhuYear: 1991 }).zhuName).toBe('');
	});
	test('坏数据一律回到初值,不报错', ()=>{
		expect(normalizeHouse(null)).toEqual(HOUSE_DEFAULT);
		expect(normalizeHouse({ xiang: '东', deg: 'x', yun: 12, zhuYear: 'abc', zhai: 3 })).toEqual(HOUSE_DEFAULT);
		expect(normalizeView({ orient: 'x', planAlpha: 9 })).toMatchObject({ orient: 'south', planAlpha: 1 });
	});
	test('元运先看手选,再看入宅年,都没有才按今年', ()=>{
		expect(houseView({}, AT)).toMatchObject({ yun: 9, yunHand: false, yunText: '九运（按今年算）', zuo: '子', year: 2026 });
		expect(houseView({ moveYear: 1996 }, AT)).toMatchObject({ yun: 7, yunText: '七运' });
		expect(houseView({ moveYear: 1996, yun: 8 }, AT)).toMatchObject({ yun: 8, autoYun: 7, yunHand: true });
	});
	test('兼向:偏过三度才算兼,坐方兼的是对面那座山', ()=>{
		expect(houseView({ deg: 180 }, AT).jian).toMatchObject({ off: 0, over: false });
		expect(houseView({ deg: 184 }, AT).jian).toMatchObject({ over: true, xiangAdj: '丁', zuoAdj: '癸' });
	});
	test('快照只补填过的', ()=>{
		expect(houseSnapshotLine(houseView({}, AT))).toBe('');
		expect(houseSnapshotLine(houseView({ moveYear: 2005, zhuYear: 1990, zhuMale: false }, AT))).toBe('房屋：坐子向午 · 2005年入宅（八运） · 命主1990年生女');
	});
});

describe('并进各法的参数', ()=>{
	test('坐向、元运、流年、命主到了每一法自己的位置', ()=>{
		const v = houseView({ xiang: '酉', yun: 8, zhuYear: 1988, zhuMale: false, flowYear: 2030 }, AT);
		const P = houseInto(liqiDefaultState(), v);
		expect(P).toMatchObject({ xiangShan: '酉', yun: 8, year: 2030, zuoGua: '震', ming: { year: 1988, isMale: false } });
		expect(P.zr).toMatchObject({ zuoShan: '卯', year: 2030, zhuYear: 1988 });
		expect(P.lf).toMatchObject({ zuoShan: '卯', xiangShan: '酉', yun: 8 });
		expect(P.regStates.huasha).toMatchObject({ xiangShan: '酉', year: 2030 });
	});
	test('自己选了起卦的本卦、自己转过罗经的,不被坐向盖回去', ()=>{
		const v = houseView({ xiang: '酉' }, AT);
		const base = liqiDefaultState();
		const P = houseInto({ ...base, fx: { ...base.fx, benGua: '坎' }, lp: { ...base.lp, deg: 12.3 }, follow: { fx: false, lp: false, dg: true } }, v);
		expect(P.fx.benGua).toBe('坎');
		expect(P.lp.deg).toBe(12.3);
		expect(houseInto(P, v).fx.benGua).toBe('坎');
	});
	test('并进来之后各法照常算得出', ()=>{
		const P = houseInto(liqiDefaultState(), houseView({ xiang: '乾', moveYear: 2010, zhuYear: 1975 }, AT));
		['bazhai', 'mingli', 'xuankong', 'liufa', 'zibai', 'sanhe', 'qiankun', 'jinsuo', 'zeri', 'zhaiduan', 'huasha', 'daxuankong'].forEach((k)=>{
			expect(computeLiqi(k, P).available).not.toBe(false);
		});
	});
});

describe('存下来再打开', ()=>{
	beforeEach(()=>window.localStorage.removeItem(HOUSE_LS_KEY));
	test('写进去读出来一样', ()=>{
		const d = normalizeDesk({ house: { xiang: '乾', moveYear: 2012 }, view: { orient: 'xiang' } });
		d.params.sectors = { 1: 'water' };
		window.localStorage.setItem(HOUSE_LS_KEY, JSON.stringify({ v: 1, ...d }));
		expect(readDesk()).toEqual(normalizeDesk(d));
	});
	test('存坏了的内容不拖垮整页', ()=>{
		window.localStorage.setItem(HOUSE_LS_KEY, '{"house":3,"params":{"jsDeep":5,"regStates":{"huasha":7},"xs":null},"view":[]}');
		const d = readDesk();
		expect(d.house).toEqual(HOUSE_DEFAULT);
		expect(d.params.jsDeep).toEqual(liqiDefaultState().jsDeep);
		expect(d.params.regStates.huasha).toBeUndefined();
	});
	test('认不得的键不收', ()=>{
		expect(mergeParams({ 陌生: 1 })['陌生']).toBeUndefined();
	});
});

describe('流年按立春换', ()=>{
	test('🔴 元旦到立春之间打开:流年仍是上一年', ()=>{
		expect(houseView({}, new Date(2027, 0, 15)).year).toBe(2026);
		expect(houseView({}, new Date(2027, 1, 10)).year).toBe(2027);
		expect(houseView({ flowYear: 2027 }, new Date(2027, 0, 15)).year).toBe(2027);   // 自己填的照填的
	});
	test('🔴 元旦到立春之间打开「看哪一天」:日子是今年的,年星仍按立春前那一年;流年自己填过的照填的', ()=>{
		const at = new Date(2027, 0, 15), day = { m: '1', d: '15' };
		const on = (house)=>houseInto({ ...liqiDefaultState(), zbDate: { ...day, hour: '' }, zr: { ...liqiDefaultState().zr, ...day } }, houseView(house, at));
		const P = on({}), z = computeLiqi('zibai', P);
		expect([P.year, z.year, z.yearCenter]).toEqual([2026, 2026, 1]);
		expect(z.dayInfo).toEqual(zibai({ year: 2027, date: { y: 2027, m: 1, d: 15 } }).dayInfo);
		expect(P.zr.year).toBe(2027);
		expect(on({ flowYear: 2030 }).zr.year).toBe(2030);
		expect(houseInto(liqiDefaultState(), houseView({}, at)).zr.year).toBe(2026);   // 没看某一天:年神照流年
	});
	test('🔴 紫白看某一天:年星与择日同一年;日星仍按公历那一天', ()=>{
		const r = computeLiqi('zibai', { year: 2027, zbDate: { m: 1, d: 15, hour: '' } });
		expect([r.year, r.yearCenter]).toEqual([2026, 1]);
		expect(r.dayInfo).toEqual(zibai({ year: 2027, date: { y: 2027, m: 1, d: 15 } }).dayInfo);
	});
});
