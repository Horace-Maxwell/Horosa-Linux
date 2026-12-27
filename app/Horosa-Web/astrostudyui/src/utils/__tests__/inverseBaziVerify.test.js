// 八字反查:找到的时刻按给定的日界 / 晚子时口径用本地引擎重排,四柱全等才算数;夜子时归哪一天随口径走。
import React from 'react';
global.React = React;
import { momentInYear, pillarsAt, samePillars } from '../../components/commtools/calc/pillars';

const geo = { zone: '+08:00', lon: '119e19', lat: '26n04' };
const spansOf = (h)=>(h ? [{ date: h.date, from: h.from, to: h.to }].concat(h.more) : []);

describe('反查时刻的日界口径', () => {
	test('24 点换日 + 次日干:癸未日甲子时 = 1990-05-18 23:00-24:00', () => {
		const want = { year: '庚午', month: '辛巳', day: '癸未', time: '甲子' };
		const rule = { after23NewDay: 0, lateZiHourUseNextDay: 1 };
		expect(samePillars(pillarsAt('1990-05-18', 23 * 60 + 30, geo, rule), want)).toBe(true);
		expect(spansOf(momentInYear(1990, want, geo, rule))).toEqual([{ date: '1990-05-18', from: 1380, to: 1440 }]);
	});
	test('23 点换日(全局缺省):癸未日甲子时不成立(23:30 已进位甲申日);癸未日壬子时 → 当天 0 点起', () => {
		const rule = { after23NewDay: 1, lateZiHourUseNextDay: 1 };
		const bad = { year: '庚午', month: '辛巳', day: '癸未', time: '甲子' };
		expect(samePillars(pillarsAt('1990-05-18', 23 * 60 + 30, geo, rule), bad)).toBe(false);
		expect(momentInYear(1990, bad, geo, rule)).toBe(null);
		const want = { year: '庚午', month: '辛巳', day: '癸未', time: '壬子' };
		const hit = momentInYear(1990, want, geo, rule);
		expect([hit.date, hit.time]).toEqual(['1990-05-18', '00:30']);
		expect(spansOf(hit)).toEqual([{ date: '1990-05-18', from: 0, to: 60 }, { date: '1990-05-17', from: 1380, to: 1440 }]);
	});
	test('白天的时刻与日界无关:癸未日丙辰时 → 07:00-09:00', () => {
		const want = { year: '庚午', month: '辛巳', day: '癸未', time: '丙辰' };
		[{ after23NewDay: 1, lateZiHourUseNextDay: 1 }, { after23NewDay: 0, lateZiHourUseNextDay: 0 }].forEach((rule)=>{
			expect(samePillars(pillarsAt('1990-05-18', 8 * 60 + 30, geo, rule), want)).toBe(true);
			expect(spansOf(momentInYear(1990, want, geo, rule))).toEqual([{ date: '1990-05-18', from: 420, to: 540 }]);
		});
	});
});
