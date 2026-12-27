// 日期加减与间隔:一律走儒略日序(1582-10-15 起格里历,之前儒略历;公元前没有 0 年)。
import DateTime from '../../comp/DateTime';
import { civilJdnOfYmd, fitDay, ymdOf } from './ymd';

// 起始日 + 整数天数 → 目标日(保留时分秒与时区;公元前用 ad = -1 + 正年数)
export function dateCalcTarget(orgdt, num){
	const n = Math.trunc(Number(num)) || 0;
	return dateTimeOfJdn(orgdt.getOnlyDateNum() + n, orgdt);
}
export function dayParts(jdn){
	const [y, m, d] = ymdOf(jdn);
	return { ad: y < 0 ? -1 : 1, year: Math.abs(y), month: m, date: d };
}
export function dateTimeOfJdn(jdn, base){
	return new DateTime({ ...dayParts(jdn), hour: base.hour, minute: base.minute, second: base.second, zone: base.zone });
}
export const signedYear = (dt)=>(dt.ad < 0 ? -dt.year : dt.year);
export const jdnOf = (dt)=>civilJdnOfYmd(signedYear(dt), dt.month, dt.date);
export const weekdayOf = (jdn)=>((jdn + 1) % 7 + 7) % 7;   // 0 = 周日

// 前后挪几个月:几号不变,目标月没有那一天就落到月底;跳过不存在的 0 年
export function addMonths(jdn, n){
	const [y, m, d] = ymdOf(jdn);
	const total = (y < 0 ? y + 1 : y) * 12 + (m - 1) + n;
	const ay = Math.floor(total / 12), nm = total - ay * 12 + 1, ny = ay <= 0 ? ay - 1 : ay;
	return civilJdnOfYmd(ny, nm, fitDay(ny, nm, d));
}
export function shiftBy(jdn, unit, n){
	if(unit === 'week'){ return jdn + n * 7; }
	if(unit === 'month'){ return addMonths(jdn, n); }
	if(unit === 'year'){ return addMonths(jdn, n * 12); }
	return jdn + n;
}
// 两天之间:几年几个月零几天(先凑整月,剩下的数天)
export function spanOf(a, b){
	const [from, to] = a <= b ? [a, b] : [b, a];
	const f = ymdOf(from), t = ymdOf(to);
	const idx = (p)=>(p[0] < 0 ? p[0] + 1 : p[0]) * 12 + p[1];
	let months = idx(t) - idx(f);
	while(months > 0 && addMonths(from, months) > to){ months -= 1; }
	const days = to - addMonths(from, months);
	return { days: to - from, years: Math.floor(months / 12), months: months % 12, rest: days, weeks: Math.floor((to - from) / 7), weekRest: (to - from) % 7 };
}
