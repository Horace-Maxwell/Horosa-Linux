// 「此刻」用的时间换算:周岁、流年流月(以立春、节为界)、加年月日。
import { Solar } from 'lunar-javascript';
export { minutePartOf as minutePart, datePartOf as dayPart } from '../../dateStrSafe';

export function parseYmd(v){
	const m = `${v || ''}`.match(/(-?\d{1,5})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
	return m ? { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]), h: Number(m[4] || 0), mi: Number(m[5] || 0) } : null;
}
// 从「年-月-日 时:分:秒」里取一段。年可能带负号、可能是一到五位,不能按第几个字切
const cut = (re, n)=>(v)=>{ const t = `${v || ''}`; const m = t.match(re); return m ? m[0] : t.slice(0, n); };
export const monthPart = cut(/^-?\d{1,5}-\d{1,2}(?=-)/, 7);
export const yearPart = cut(/^-?\d{1,5}(?=-)/, 4);
export const clockPart = (v)=>(`${v || ''}`.match(/^-?\d{1,5}-\d{1,2}-\d{1,2}[ T](\d{1,2}:\d{2})/) || [])[1] || '';
// 可比先后的一个数(字面比先后,公元前的会反过来);读不出 → null
export function momentKey(v){
	const m = `${v || ''}`.match(/^(-?\d{1,5})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2})(?::(\d{2}))?(?::(\d{2}))?)?/);
	return m ? m.slice(2).reduce((k, x)=>k * 100 + Number(x || 0), 0) + Number(m[1]) * 1e10 : null;
}
const p2 = (n)=>`${n}`.padStart(2, '0');
export const ymdText = (t)=>`${t.y}-${p2(t.m)}-${p2(t.d)}`;
export const nowParts = (now)=>({ y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate(), h: now.getHours(), mi: now.getMinutes() });
const cmp = (a, b)=>(a.y - b.y) || (a.m - b.m) || (a.d - b.d);
export const isBefore = (a, b)=>cmp(a, b) < 0;

// 周岁;还没出生或读不出生日 → null
export function fullAge(birth, now){
	if(!birth){ return null; }
	const t = nowParts(now);
	const n = t.y - birth.y - ((t.m < birth.m || (t.m === birth.m && t.d < birth.d)) ? 1 : 0);
	return n >= 0 && n < 130 ? n : null;
}
// 日历加减:按儒略日进退,不借系统时区
function daysInMonth(y, m){ return [31, (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]; }
export function addYmd(t, dy, dm, dd){
	let y = t.y + (dy || 0);
	let m = t.m + (dm || 0);
	while(m > 12){ m -= 12; y += 1; }
	while(m < 1){ m += 12; y -= 1; }
	let d = Math.min(t.d, daysInMonth(y, m)) + (dd || 0);
	while(d > daysInMonth(y, m)){ d -= daysInMonth(y, m); m += 1; if(m > 12){ m = 1; y += 1; } }
	while(d < 1){ m -= 1; if(m < 1){ m = 12; y -= 1; } d += daysInMonth(y, m); }
	return { y, m, d };
}
// 当日的流年、流月、日柱(年以立春、月以节为界)
export function pillarsOfNow(now){
	try{
		const t = nowParts(now);
		const lunar = Solar.fromYmdHms(t.y, t.m, t.d, t.h, t.mi, 0).getLunar();
		const year = lunar.getYearInGanZhiExact();
		// 立春前仍算上一年
		const plain = Solar.fromYmdHms(t.y, 7, 1, 12, 0, 0).getLunar().getYearInGanZhiExact();
		return { year, month: lunar.getMonthInGanZhiExact(), day: lunar.getDayInGanZhiExact(), yearNo: year === plain ? t.y : t.y - 1 };
	}catch(e){ return null; }
}
