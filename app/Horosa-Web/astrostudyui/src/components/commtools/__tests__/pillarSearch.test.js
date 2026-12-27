// 四柱反查:随便挑一批时刻,用八字页的引擎排出四柱,再反查,必须找回原来那个时辰;找到的每一个都得重排得出同样的四柱。
import { findMoments, findMomentsFar, geoOfFields, momentInYear, monthWindow, pillarsAt, pillarsReady, samePillars, startYear, withPillar, dateStrOf } from '../calc/pillars';
import { ymdOf } from '../calc/ymd';

global.React = require('react');
const GEO = { zone: '+08:00', lon: '120e00', lat: '30n00' };
const RULES = [{ after23NewDay: 1, lateZiHourUseNextDay: 1 }, { after23NewDay: 0, lateZiHourUseNextDay: 1 }, { after23NewDay: 0, lateZiHourUseNextDay: 0 }];
const yearOfHit = (h)=>Number(h.date.slice(0, 4));
const minuteOf = (h)=>{ const [a, b] = h.time.split(':').map(Number); return a * 60 + b; };

describe('四柱反查', ()=>{
	test('1500-2200 年抽样:原时刻必在找到的那一段里', ()=>{
		let miss = [];
		for(let i = 0; i < 90; i += 1){
			const jdn = 2269000 + Math.floor(i * 2843.7) + (i % 7), minute = (i * 397) % 1440, rule = RULES[i % 3];
			const [y, m, d] = ymdOf(jdn);
			const want = pillarsAt(dateStrOf(y, m, d), minute, GEO, rule);
			const hits = findMoments({ pillars: want, fromYear: y + 1, past: true, count: 1, geo: GEO, rule }).hits;
			const h = hits[0];
			const spans = h ? [{ date: h.date, from: h.from, to: h.to }].concat(h.more) : [];
			if(!spans.some((s)=>s.date === dateStrOf(y, m, d) && minute >= s.from && minute < s.to)){ miss.push([y, m, d, minute, want, h]); }
			if(h && !samePillars(pillarsAt(h.date, minuteOf(h), GEO, rule), want)){ miss.push(['重排不符', h]); }
		}
		expect(miss).toEqual([]);
	});
	test('古代与远年也不漏(公元 100-1500、3000-9000)', ()=>{
		const miss = [];
		for(let i = 0; i < 40; i += 1){
			const jdn = i < 24 ? 1757600 + i * 21300 : 2816900 + (i - 24) * 136000, minute = (i * 551) % 1440;
			const [y, m, d] = ymdOf(jdn);
			const want = pillarsAt(dateStrOf(y, m, d), minute, GEO, RULES[0]);
			const h = findMoments({ pillars: want, fromYear: y + 1, past: true, count: 1, geo: GEO, rule: RULES[0] }).hits[0];
			const spans = h ? [{ date: h.date, from: h.from, to: h.to }].concat(h.more) : [];
			if(!spans.some((s)=>s.date === dateStrOf(y, m, d) && minute >= s.from && minute < s.to)){ miss.push([y, m, d, minute, want, h && h.date]); }
		}
		expect(miss).toEqual([]);
	});
	test('庚午 壬午 辛亥 乙未:往以前依次是 1990、1930、1750 年', ()=>{
		const p = { year: '庚午', month: '壬午', day: '辛亥', time: '乙未' };
		expect(pillarsReady(p)).toBe(true);
		const r = findMoments({ pillars: p, fromYear: 2026, past: true, count: 3, geo: GEO, rule: RULES[0] });
		expect(r.hits.map((h)=>[h.date, h.from, h.to])).toEqual([['1990-06-15', 780, 900], ['1930-06-30', 780, 900], ['1750-06-13', 780, 900]]);
		const next = findMoments({ pillars: p, fromYear: r.nextYear, past: true, count: 1, geo: GEO, rule: RULES[0] });
		expect(yearOfHit(next.hits[0])).toBeLessThan(1750);
	});
	test('交节那一天只列对得上的那一段', ()=>{
		// 2024-02-04 16:27 立春:申时(15-17 点)前半属癸卯年,后半属甲辰年
		const before = momentInYear(2023, pillarsAt('2024-02-04', 15 * 60 + 10, GEO, RULES[0]), GEO, RULES[0]);
		const after = momentInYear(2024, pillarsAt('2024-02-04', 16 * 60 + 50, GEO, RULES[0]), GEO, RULES[0]);
		expect(before.cut && after.cut).toBe(true);
		expect(before.from).toBe(900);
		expect(after.to).toBe(1020);
		expect(before.to).toBe(after.from);
		expect(Math.abs(before.to - (16 * 60 + 27))).toBeLessThanOrEqual(1);
	});
	test('公元前:逐个钟点交给给定的核对函数,对上了才算;中途作废立刻停', async ()=>{
		const p = { year: '庚申', month: '戊寅', day: '甲子', time: '丙寅' };
		const y = startYear('庚申', -100, true);
		expect((((y - 4) % 60) + 60) % 60).toBe(56);
		const calls = [];
		const r = await findMomentsFar({ pillars: p, fromYear: -100, past: true, count: 1, isStale: ()=>false, check: async (date, minute)=>{ calls.push([date, minute]); return calls.length === 2 ? p : null; } });
		expect(r.hits).toHaveLength(1);
		expect(r.hits[0].minute).toBe(240);
		expect(r.nextYear).toBe(r.hits[0].lichunYear - 60);
		expect(await findMomentsFar({ pillars: p, fromYear: -100, past: true, count: 1, isStale: ()=>true, check: async ()=>p })).toBe(null);
	});
	test('节气月窗口:寅月从二月初起,前后留了余量', ()=>{
		const [a, b] = monthWindow(2024, 0);
		expect(ymdOf(a)[1]).toBe(1);
		expect(ymdOf(b)[1]).toBe(3);
	});
	test('换年柱月支不变、换日柱时支不变', ()=>{
		expect(withPillar({ year: '甲子', month: '丙寅', day: '甲子', time: '甲子' }, 'year', '乙丑').month).toBe('戊寅');
		expect(withPillar({ year: '甲子', month: '丙寅', day: '甲子', time: '丙寅' }, 'day', '乙丑').time).toBe('戊寅');
		expect(withPillar({ year: '甲子', month: null, day: null, time: null }, 'year', null).month).toBe(null);
	});
	test('没有命盘时的地点缺省', ()=>{ expect(geoOfFields(null)).toEqual({ zone: '+08:00', lon: '120e00', lat: '30n00' }); });
});
