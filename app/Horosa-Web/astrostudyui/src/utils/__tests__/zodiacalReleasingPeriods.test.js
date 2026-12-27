// 黄道星释期表的派生量:结束日、现在走到哪、福点四正(页面的树与 AI 快照共用)
import * as AstroConst from '../../constants/AstroConst';
import { zrEndText, zrCurrentIndex, zrCurrentPath, zrPlaceFromFortune } from '../zodiacalReleasingPeriods';

const S = AstroConst.LIST_SIGNS;
const day = (s)=>Date.UTC(...s.split('-').map((v, i)=>(i === 1 ? Number(v) - 1 : Number(v))));
const list = [
	{ level: 1, sign: S[0], date: '2000-01-01', days: 100, sublevel: [
		{ level: 2, sign: S[0], date: '2000-01-01', days: 60 },
		{ level: 2, sign: S[1], date: '2000-03-01', days: 40, truncated: true },
	] },
	{ level: 1, sign: S[1], date: '2000-04-10', days: 30 },
];

describe('黄道星释:每一段的结束日', ()=>{
	test('结束日就是下一段的起始日', ()=>{
		expect(zrEndText(list, 0, '')).toBe('2000-04-10');
		expect(zrEndText(list[0].sublevel, 0, '2000-04-10')).toBe('2000-03-01');
	});
	test('末段按天数算;按上级期截断的那一段就到上级期结束', ()=>{
		expect(zrEndText(list, 1, '')).toBe('2000-05-10');
		expect(zrEndText(list[0].sublevel, 1, '2000-04-10')).toBe('2000-04-10');
	});
	test('缺天数、缺日期也不抛错', ()=>{
		expect(zrEndText([{ sign: S[0] }], 0, '')).toBe('');
		expect(zrEndText(null, 0, 'x')).toBe('x');
	});
});

describe('黄道星释:现在走到哪', ()=>{
	test('逐层找到含此刻的那一段,键与页面树同式', ()=>{
		expect(zrCurrentPath(list, day('2000-03-15'))).toEqual(['zr-0', 'zr-0-1']);
		expect(zrCurrentPath(list, day('2000-04-10'))).toEqual(['zr-1']);
	});
	test('期表不含今天就没有当前段', ()=>{
		expect(zrCurrentIndex(list, day('1999-12-31'))).toBe(-1);
		expect(zrCurrentPath(list, day('2001-01-01'))).toEqual([]);
	});
});

describe('黄道星释:从福点数第几座', ()=>{
	test('只报四正,其余是 0;绕过一圈也对', ()=>{
		expect(S.map((x)=>zrPlaceFromFortune(x, S[10]))).toEqual([0, 4, 0, 0, 7, 0, 0, 10, 0, 0, 1, 0]);
	});
	test('认不出福点就不标', ()=>{
		expect(zrPlaceFromFortune(S[0], null)).toBe(0);
	});
});
