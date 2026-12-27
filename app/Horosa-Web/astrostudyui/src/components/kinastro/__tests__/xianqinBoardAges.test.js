// 演禽盘面宫底的岁数、中宫的性别与阴阳年,都取这张盘自己的:命宫起、按顺逆每宫十年(与快照「大限」同一份)。
import { buildKinAstroZiWeiChart } from '../main/ziweiChart';

const BR = '子丑寅卯辰巳午未申酉戌亥';
const limits = (from, start, step)=>Array.from({ length: 12 }, (_, i)=>({ palace_branch: BR[(from + step * i + 120) % 12], age_start: start + i * 10, age_end: start + i * 10 + 9 }));
const pan = (over)=>({ dateStr: '2003/11/27', timeStr: '02:40:00', timezone: -5, pillars: [{ key: 'year', ganzhi: '癸未' }, { key: 'month', ganzhi: '癸亥' }, { key: 'day', ganzhi: '甲申' }, { key: 'hour', ganzhi: '乙丑' }], palaceCards: [],
	xianqin: { basic_info: { gender: '女', san_yuan: '上元' }, palaces: { twelve: { 命宮: '辰' } }, stars: {}, dayun: { limits: limits(4, 7, -1) }, ...over } });

test('命宫辰、逆行、7 岁起:辰 7–16、卯 17–26 … 巳 117–126;女命癸年是阴女', ()=>{
	const c = buildKinAstroZiWeiChart(pan(), 'xianqin');
	expect(c.houses[4].direction).toEqual([7, 16]);
	expect(c.houses[3].direction).toEqual([17, 26]);
	expect(c.houses[5].direction).toEqual([117, 126]);
	expect([c.gender, c.yearPolar, c.yearGan + c.yearZi]).toEqual(['Female', 'Negative', '癸未']);
});

test('没有大限数据时留空,不拿宫序号当岁数', ()=>{
	const c = buildKinAstroZiWeiChart(pan({ dayun: null }), 'xianqin');
	c.houses.forEach((h)=>expect(h.direction).toEqual(['', '']));
});

test('中宫按钟表时写「直接时间」;农历一行是真农历,时辰取时支', ()=>{
	const { zwLunarHourZhi } = require('../../ziwei/ZiWeiHelper');
	const line = (c)=>`${c.nongli.year}年 ${c.nongli.leap ? '闰' : ''}${c.nongli.month}${c.nongli.day} ${zwLunarHourZhi(c)}时`;
	const x = buildKinAstroZiWeiChart({ ...pan(), lunar: { year: 2003, month: 11, day: 4, isLeap: false } }, 'xianqin');
	expect([x.timeAlg, x.nongli.birth, line(x)]).toEqual([1, '2003/11/27 02:40:00', '2003年 冬月初四 丑时']);
	const c = buildKinAstroZiWeiChart({ ...pan(), lunar: { text: '1990年庚午年 闰五月初二' } }, 'cetian');
	expect([c.timeAlg, line(c)]).toEqual([1, '1990年 闰五月初二 丑时']);
	expect(buildKinAstroZiWeiChart(pan(), 'xianqin').nongli.year).toBe('');
});
