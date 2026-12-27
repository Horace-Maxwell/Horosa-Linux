// 小工具的算法:日期、坐标、角度写法、卦的变法、串宫、口诀、计算器记号。坐标的对照值由星历库给。
import fs from 'fs';
import path from 'path';
import REF from './coordsReference.json';
import { calcAzimuthLocal, bearingFromNorth, directionWords, eclipticToEquatorial, equatorialToEcliptic, FIXED_OBLIQUITY, hoursOf, mountainOf, trueObliquity } from '../calc/coords';
import { dms360Text, dmsExpression, dmsText, parseAngle, trimNumber, zodiacOf } from '../calc/angle';
import { addMonths, shiftBy, spanOf, weekdayOf } from '../calc/dates';
import { civilJdnOfYmd, monthJdns, ymdOf } from '../calc/ymd';
import { dateLabel, lunarText, monthLabel, solarText, spanText, weekText } from '../calc/dayText';
import { starIndex } from '../calc/gong12';
import { branchOfToday } from '../calc/pillars';
import { swapHalves, triOfCode, TRIGRAMS, VARIANT_KEYS, variantsOf } from '../calc/guaXiang';
import { cnPunct } from '../../../utils/cnPunct';
import { splitEvent } from '../calc/punct';
import { applies, countChars, pithySections } from '../calc/pithy';
import { badVariable, binaryText, finiteValue, groupFormula, insertToken, showNumber, tidySyntax } from '../calc/formula';

global.React = require('react');
const J = (y, m, d)=>civilJdnOfYmd(y, m, d);
const near = (a, b, tol)=>{ const d = Math.abs(((a - b) % 360 + 540) % 360 - 180); expect(d).toBeLessThan(tol); };

describe('坐标', ()=>{
	test('黄赤互换与星历库一致,来回换算回到原处', ()=>{
		REF.cot.forEach(([lon, lat, ra, dec, l, b])=>{
			const eq = eclipticToEquatorial(lon, lat, FIXED_OBLIQUITY), ec = equatorialToEcliptic(lon, lat, FIXED_OBLIQUITY);
			near(eq.lon, ra, 1e-6); expect(eq.lat).toBeCloseTo(dec, 6);
			near(ec.lon, l, 1e-6); expect(ec.lat).toBeCloseTo(b, 6);
			const back = equatorialToEcliptic(eq.lon, eq.lat, FIXED_OBLIQUITY);
			near(back.lon, lon, 1e-8); expect(back.lat).toBeCloseTo(lat, 8);
		});
	});
	test('地平方位与高度:现代与星历库差在 0.02 度内,公元初年差在 0.1 度内', ()=>{
		REF.az.forEach(([jdn, latObs, lonObs, coordLon, coordLat, az, alt])=>{
			const r = calcAzimuthLocal({ jdn, latObs, lonObs, coordLon, coordLat, coordType: 0, temp: 0, press: 1000 });
			const tol = jdn > 2378497 ? 0.02 : 0.1;
			expect(Math.abs(r.altitudeTrue - alt)).toBeLessThan(tol);
			near(r.azimuth, az, tol / Math.max(0.05, Math.cos(alt * Math.PI / 180)));
		});
	});
	test('真交角对得上星历(2000 年正午 / 2026 年底)', ()=>{
		expect(trueObliquity(2451545)).toBeCloseTo(23.437677, 4);
		expect(trueObliquity(2461396)).toBeCloseTo(23.437644, 4);
	});
	test('方向说法与二十四山', ()=>{
		expect(directionWords(0)).toEqual({ main: '北', side: '', deg: 0 });
		expect(directionWords(203.4)).toEqual({ main: '南', side: '西', deg: 23.4 });
		expect(directionWords(100)).toEqual({ main: '东', side: '南', deg: 10 });
		expect(directionWords(350)).toEqual({ main: '北', side: '西', deg: 10 });
		expect(['子', '卯', '午', '酉', '乾', '壬']).toEqual([0, 90, 180, 270, 315, 345].map(mountainOf));
		expect([mountainOf(352.4), mountainOf(352.6), mountainOf(7.4), mountainOf(7.6)]).toEqual(['壬', '子', '子', '癸']);
		expect(bearingFromNorth(0)).toBe(180);
	});
	test('赤经的时分秒', ()=>{ expect(hoursOf(123.456)).toEqual([8, 13, 49]); expect(hoursOf(359.99999)).toEqual([0, 0, 0]); });
});

describe('角度写法', ()=>{
	test('进位不出 60 秒,凑满一圈归零', ()=>{
		expect(dmsText(59.999999)).toBe('60°00′00″');
		expect(dmsText(-0.5)).toBe('-0°30′00″');
		expect(dms360Text(359.99999)).toBe('0°00′00″');
		expect(dms360Text(-30)).toBe('330°00′00″');
		expect(zodiacOf(29.99999)).toEqual({ sign: 1, text: '0°00′00″' });
		expect(dmsExpression(12.5822222)).toBe("(12*[deg]+34*[']+56*[''])");
		expect(dmsExpression(-1.5)).toBe("-1*(1*[deg]+30*[']+0*[''])");
		expect(trimNumber(-0.0000001)).toBe('0');
	});
	test('读得懂几种写法,读不懂的不猜', ()=>{
		expect(parseAngle('12.5')).toBe(12.5);
		expect(parseAngle('12°30′')).toBe(12.5);
		expect(parseAngle('12 34 56')).toBeCloseTo(12.582222, 5);
		expect(parseAngle('-0°30′')).toBe(-0.5);
		expect(parseAngle('１２．５')).toBe(12.5);
		['', 'abc', '12°70′', '1.2.3'].forEach((t)=>expect(parseAngle(t)).toBe(null));
	});
});

describe('日期', ()=>{
	test('加减月份:月底不溢出、闰日、改历、没有 0 年', ()=>{
		expect(ymdOf(addMonths(J(2024, 1, 31), 1))).toEqual([2024, 2, 29]);
		expect(ymdOf(addMonths(J(2023, 1, 31), 1))).toEqual([2023, 2, 28]);
		expect(ymdOf(shiftBy(J(2024, 2, 29), 'year', 1))).toEqual([2025, 2, 28]);
		expect(ymdOf(addMonths(J(1582, 9, 10), 1))).toEqual([1582, 10, 15]);
		expect(ymdOf(addMonths(J(-1, 12, 5), 1))).toEqual([1, 1, 5]);
		expect(ymdOf(addMonths(J(1, 1, 5), -1))).toEqual([-1, 12, 5]);
		expect(ymdOf(shiftBy(J(2, 3, 1), 'year', -3))).toEqual([-2, 3, 1]);
		expect(ymdOf(shiftBy(J(2026, 12, 22), 'week', 2))).toEqual([2027, 1, 5]);
	});
	test('界面日期:英文月份在前、公元前写 BCE;中文与复制出去的同一句', ()=>{
		expect(dateLabel(J(2026, 12, 22), true)).toBe('December 22, 2026');
		expect(dateLabel(J(-525, 3, 2), true)).toBe('March 2, 525 BCE');
		expect(dateLabel(J(-525, 3, 2), false)).toBe(solarText(J(-525, 3, 2)));
		expect(monthLabel(-12, 1, true)).toBe('January 12 BCE');
		expect(monthLabel(2027, 4, false)).toBe('2027 年 4 月');
	});
	test('改历那个月只有二十一天,1500 年二月有二十九天', ()=>{
		expect(monthJdns(1582, 10)).toHaveLength(21);
		expect(monthJdns(1500, 2)).toHaveLength(29);
	});
	test('间隔说法', ()=>{
		const s = spanOf(J(1990, 5, 18), J(2026, 9, 17));
		expect(s).toMatchObject({ years: 36, months: 3, rest: 30, days: 13271 });
		expect(spanText(s)).toBe('36 年 3 个月 30 天');
		expect(weekText(s)).toBe('1895 周零 6 天');
		expect(spanText(spanOf(J(2026, 1, 1), J(2026, 1, 1)))).toBe('0 天');
		expect(spanText(spanOf(J(2023, 1, 1), J(2026, 1, 1)))).toBe('3 年整');
		expect(spanOf(J(2026, 9, 17), J(1990, 5, 18)).days).toBe(13271);
	});
	test('星期、公元前写法、闰月不写两个闰', ()=>{
		expect(weekdayOf(J(2026, 12, 22))).toBe(2);
		expect(weekdayOf(J(1582, 10, 4))).toBe(4);
		expect(weekdayOf(J(1582, 10, 15))).toBe(5);
		expect(solarText(J(-4, 3, 1))).toBe('公元前 4 年 3 月 1 日');
		expect(lunarText({ month: '六月', day: '初六', dayInt: 6, leap: true })).toBe('农历闰六月初六');
		expect(lunarText({ month: '闰六月', day: '初六', leap: true })).toBe('农历闰六月初六');
		expect(lunarText({ month: '  ' })).toBe('');
	});
});

describe('卦与串宫', ()=>{
	test('水雷屯:互卦山地剥,旁通火风鼎,覆卦山水蒙,上下对调雷水解', ()=>{
		const v = variantsOf(TRIGRAMS.find((t)=>t.name === '坎').code, TRIGRAMS.find((t)=>t.name === '震').code);
		const name = (c)=>triOfCode(c.slice(3)).name + triOfCode(c.slice(0, 3)).name;   // 上卦 + 下卦
		expect(name(v.gua64)).toBe('坎震');
		expect(name(v.huGua)).toBe('艮坤');
		expect(name(v.tongGua)).toBe('离巽');
		expect(name(v.fuGua)).toBe('艮坎');
		expect(name(swapHalves(v.gua64))).toBe('震坎');
		expect([name(v.up1Gua), name(v.up2Gua), name(v.down1Gua), name(v.down2Gua)]).toEqual(['坎艮', '坎坤', '艮震', '坤震']);
		expect(Object.keys(v)).toEqual(VARIANT_KEYS);
	});
	test('太岁在午:午是第一位,未第二;天干按所通的支', ()=>{
		expect(starIndex('午', '午')).toBe(0);
		expect(starIndex('午', '未')).toBe(1);
		expect(starIndex('午', '巳')).toBe(11);
		expect(starIndex('午', '丁')).toBe(0);
		expect(starIndex('甲', '寅')).toBe(0);
		expect(starIndex('午', '戊')).toBe(4);
	});
});

describe('数据里的标点', ()=>{
	test('半角标点换全角;串宫的断语与解释分开', ()=>{
		expect(cnPunct('藏在海底的金子,有才而深藏')).toBe('藏在海底的金子，有才而深藏');
		expect(cnPunct('父母(出生层次)')).toBe('父母（出生层次）');
		expect(splitEvent('六合见六合，必定喜事逢。(解:六合为吉星。)')).toEqual({ say: '六合见六合，必定喜事逢。', note: '六合为吉星。' });
		expect(splitEvent('主死丧。')).toEqual({ say: '主死丧。', note: '' });
	});
});

describe('八字规则', ()=>{
	const PITHY = { 三字诀: { 甲: '三甲天上贵', 子: '三子婚事重' }, 四字诀: { 甲: '四甲少夫妻' }, 纳音断运: { 木: '木见绝字' }, 五行颠倒: { 火: ['火太旺似水', '火旺极似土'], 水: ['水太旺似土', '水旺极似木'], 速记: ['a', 'b'] }, 从格: { 弱极: ['一', '二'] }, 顺逆: ['不拘财官印食类\uFE0F', '乘权'], 新的一节: ['x'] };
	test('每一节都在,没见过的节归到其他', ()=>{
		const s = pithySections(PITHY);
		expect(s.map((x)=>x.id)).toEqual(['三字诀干', '三字诀支', '四字诀', '纳音断运', '五行颠倒', '从格弱极', '顺逆', '新的一节']);
		expect(s[s.length - 1].group).toBe('其他');
		expect(s[6].items[0].text).toBe('不拘财官印食类，乘权。');
	});
	test('源数据:五行颠倒照「太旺似克我者、旺极似我生者」逐行对得上,标题与标点无误', ()=>{
		const data = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../../../../astrostudysrv/astrostudy/src/main/java/spacex/astrostudy/helper/bazipithy.json'), 'utf8'));
		const KE = { 木: '金', 火: '水', 土: '木', 金: '火', 水: '土' };      // 克我
		const SHENG = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };   // 我生
		Object.keys(KE).forEach((k)=>{
			expect(data['五行颠倒'][k].slice(0, 2)).toEqual([`${k}太旺似${KE[k]}`, `${k}旺极似${SHENG[k]}`]);
		});
		expect(Object.keys(data)).toContain('寒暖调候');
		expect(JSON.stringify(data)).not.toMatch(/，。|；\d[^.\d]/);
		expect(pithySections(data).map((x)=>x.title)).toContain('寒暖调候');
	});
	test('四柱加三垣数字:正好三个用三字诀,四个起用四字诀', ()=>{
		const n = countChars({ year: { ganzi: '甲子' }, month: { ganzi: '甲子' }, day: { ganzi: '甲子' }, time: { ganzi: '甲子' }, tai: { ganzi: '乙卯' }, ming: { ganzi: '乙卯' }, shen: { ganzi: '乙丑' } });
		expect([applies('gan', '甲', n), applies('gan4', '甲', n), applies('gan', '乙', n), applies('gan4', '乙', n), applies('zhi', '子', n), applies('zhi', '卯', n)]).toEqual([false, true, true, false, true, false]);
	});
});

describe('计算器记号', ()=>{
	const row = (name, type, syntax, desc = '')=>({ name, type, syntax, desc });
	test('写法整理与分组:同义写法并成一行,没有中文名的照原说明', ()=>{
		expect(tidySyntax('sum( i, from, to, expr , <by> )')).toBe('sum(i, from, to, expr)');
		const g = groupFormula([row('tan', '<Unary Function>', 'tan(x)'), row('tg', '<Unary Function>', 'tg(x)'), row('zzz', '<Unary Function>', 'zzz(x)', 'New thing'), row('EulerPol', '<Binary Function>', 'EulerPol')]);
		expect(g['<Unary Function>'].map((x)=>[x.name, x.show, x.also])).toEqual([['正切', 'tg(x)', ['tan(x)']], ['New thing', 'zzz(x)', []]]);
		expect(g['<Binary Function>']).toBe(undefined);
		expect(g.common.length + g.angle.length).toBe(11);
	});
	test('放进算式:数字后面补乘号,函数选中第一个参数,选中的一段包进去', ()=>{
		const g = groupFormula([row('sin', '<Unary Function>', 'sin(x)'), row('+', '<Operator>', 'a + b'), row('!', '<Operator>', 'n!'), row('gcd', '<Variadic Function>', 'gcd(a1, ..., an)'), row('~', '<Boolean Operator>', '~p')]);
		const [sin] = g['<Unary Function>'], [plus, fact] = g['<Operator>'], [gcd] = g['<Variadic Function>'], [not] = g['<Boolean Operator>'];
		expect(insertToken('', 0, 0, sin)).toEqual({ text: 'sin(x)', start: 4, end: 5 });
		expect(insertToken('2', 1, 1, sin).text).toBe('2*sin(x)');
		expect(insertToken('30', 0, 2, sin).text).toBe('sin(30)');
		expect(insertToken('2', 1, 1, plus).text).toBe('2 + ');
		expect(insertToken('5', 1, 1, fact).text).toBe('5!');
		expect(insertToken('', 0, 0, gcd)).toEqual({ text: 'gcd()', start: 4, end: 4 });
		expect(insertToken('1 + ', 4, 4, not).text).toBe('1 + ~');
		expect(insertToken('12', 2, 2, g.angle[0]).text).toBe('12*[deg]');
	});
	test('变量与结果', ()=>{
		expect(badVariable('x=1, y=2.5\nz=3')).toBe('');
		expect(badVariable('x=1, y')).toBe('y');
		expect(badVariable('x=')).toBe('x=');
		expect(finiteValue('NaN')).toBe(null);
		expect(finiteValue(null)).toBe(null);
		expect(finiteValue('0.5')).toBe(0.5);
		expect(showNumber(0.1 + 0.2)).toBe('0.3');
		expect(showNumber(1.496e20)).toBe('149600000000000000000');
	});
	test('二进制:整数写全,太长的小数截断处带省略号', ()=>{
		expect(binaryText(5)).toBe('101'); expect(binaryText(-5.5)).toBe('-101.1');
		expect(binaryText(2 ** 60)).toBe(`1${'0'.repeat(60)}`);
		expect(binaryText(1 / 3)).toBe('0.010101010101010101010101…');
	});
});

test('十二串宫的「今年」立春换年:立春前还是去年那一支', ()=>{
	expect(branchOfToday(new Date(2026, 0, 15, 12, 0))).toBe('巳');   // 2026 年 1 月还算乙巳
	expect(branchOfToday(new Date(2026, 1, 10, 12, 0))).toBe('午');
	expect(branchOfToday(new Date(2026, 11, 23, 12, 0))).toBe('午');
});
