// 行年与本命支的单源:立春换年、出生晚于起课、公元前没有 0 年、男顺女逆
import DateTime from '../../components/comp/DateTime';
import { ganzhiYearOf, benmingZhiOf, birthAfterCast, runYearByDates, resolveDisplayRunYear, runYearZhi, MaleRunYearList, FemaleRunYearList } from '../runYear';
import { resolveDisplayRunYear as lr, birthAfterCast as lrLate } from '../../components/lrzhan/main/birthRunYear';
import { resolveDisplayRunYear as jk, birthAfterCast as jkLate } from '../../components/jinkou/main/runYear';
import { querentRunYearOf } from '../aiAnalysisContext/regenCase';

const at = (text, gender = 1, zone = '+08:00')=>{
	const dt = new DateTime(); dt.setZone(zone); dt.parse(text, 'YYYY-MM-DD HH:mm:ss');
	return { date: { value: dt }, time: { value: dt.clone() }, zone: { value: zone }, gender: { value: gender } };
};

test('两页用的就是这一份', ()=>{
	expect(lr).toBe(resolveDisplayRunYear); expect(jk).toBe(resolveDisplayRunYear);
	expect(lrLate).toBe(birthAfterCast); expect(jkLate).toBe(birthAfterCast);
	expect([MaleRunYearList[0], MaleRunYearList[1], FemaleRunYearList[0], FemaleRunYearList[1]]).toEqual(['丙寅', '丁卯', '壬申', '辛未']);
});
test('立春换年:立春前归上一年', ()=>{
	expect(ganzhiYearOf(at('1990-01-10 08:30:00'))).toBe(1989);
	expect(benmingZhiOf(at('1990-01-10 08:30:00'))).toBe('巳');
	expect(ganzhiYearOf(at('1990-02-10 08:30:00'))).toBe(1990);
	expect(benmingZhiOf(at('1990-05-18 08:30:00'))).toBe('午');
	expect(benmingZhiOf({ date: { value: { year: 1990, ad: 1 } } })).toBe('午');   // 只有年份的旧档照公历年
	expect(benmingZhiOf({ date: { value: { year: 1, ad: -1 } } })).toBe('申');   // 公元前 1 年庚申
	expect(benmingZhiOf(null)).toBe('');
});
test('一月起课按上一年数;满六十岁那一轮也不例外', ()=>{
	expect(runYearByDates(at('1990-05-18 08:30:00'), at('2027-01-10 10:00:00'))).toEqual({ age: 36, ageCycle: 36, year: '壬寅' });
	expect(runYearByDates(at('1990-05-18 08:30:00'), at('2027-03-10 10:00:00'))).toEqual({ age: 37, ageCycle: 37, year: '癸卯' });
	const sixty = { age: 60, ageCycle: 0, year: '丙寅' };
	expect(resolveDisplayRunYear(sixty, at('1966-07-01 08:00:00'), at('2027-01-10 10:00:00'))).toBe(sixty);
	expect(runYearByDates(at('1990-05-18 08:30:00', 0), at('2027-01-10 10:00:00')).year.charAt(1)).toBe('申');
});
test('对不上这两个日期的旧值 → 重推;同样内容还回同一引用', ()=>{
	const b = at('1990-05-18 08:30:00'), g = at('2026-06-01 10:00:00');
	const bad = resolveDisplayRunYear({ age: 36, ageCycle: 36, year: '丙寅', birthGanZi: '庚午' }, b, g);
	expect(bad).toEqual({ age: 36, ageCycle: 36, year: '壬寅', birthGanZi: '庚午' });
	expect(resolveDisplayRunYear({ age: 36, ageCycle: 36, year: '丙寅', birthGanZi: '庚午' }, b, g)).toBe(bad);
	expect(resolveDisplayRunYear({ age: 12, ageCycle: 12, year: '戊寅' }, b, g).age).toBe(36);
});
test('出生晚于起课:同一年里比到日;同一天不算;时区不同时差一天不算', ()=>{
	expect(birthAfterCast(at('2026-12-25 21:00:00'), at('2026-03-01 10:00:00'))).toBe(true);
	expect(resolveDisplayRunYear({ age: 59, ageCycle: 59, year: '乙丑' }, at('2026-12-25 21:00:00'), at('2026-01-10 10:00:00'))).toBeNull();
	expect(birthAfterCast(at('2026-12-25 21:00:00'), at('2026-12-25 08:00:00'))).toBe(false);
	expect(birthAfterCast(at('2026-12-26 09:00:00'), at('2026-12-25 20:00:00', 1, '-05:00'))).toBe(false);
	expect(birthAfterCast(at('2026-12-27 09:00:00'), at('2026-12-25 20:00:00', 1, '-05:00'))).toBe(true);
});
test('择日逐时刻判的那一支与页面同一数法', ()=>{
	for(let age = 0; age < 60; age += 1){
		const zhi = '子丑寅卯辰巳午未申酉戌亥'.charAt((6 + age) % 12);
		expect(runYearZhi(true, '午', zhi)).toBe(MaleRunYearList[age].charAt(1));
		expect(runYearZhi(false, '午', zhi)).toBe(FemaleRunYearList[age].charAt(1));
	}
	expect(runYearZhi(true, '', '午')).toBe('');
});
test('助手挂载现推的行年与页面同一数法;本命支随生年柱', ()=>{
	const qr = querentRunYearOf({ divTime: '2027-01-10 10:00:00', zone: '+08:00' }, { querentBirth: '1990-01-10', querentGender: 'male' });
	expect(qr.runyear).toMatchObject({ age: 37, year: '癸卯', birthGanZi: '己巳' });
	expect(qr.benmingZhi).toBe('巳');
	expect(qr.xingnianZhi).toBe('卯');
	expect(querentRunYearOf({ divTime: '2027-01-10 10:00:00', zone: '+08:00' }, { querentBirth: '2027-05-01' })).toBeNull();
});
