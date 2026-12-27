// 儒略日序 ⇄ 年月日(年份是历史纪年:公元前为负、没有 0 年),以及「这个月有没有这一天」。
import { civilJdnOfYmd, civilMonthDays, civilYmdOfJdn } from '../../../utils/civilCalendar';

export { civilJdnOfYmd };
export function ymdOf(jdn){ const p = civilYmdOfJdn(jdn); return [p.year, p.month, p.day]; }
// 这个月里离 day 最近的一天:超过月底落到月底,1582 年 10 月跳过的十天落到 15 日
export function fitDay(year, month, day){
	const days = civilMonthDays(year, month);
	return days.find((d)=>d >= day) || days[days.length - 1];
}
// 这个月每一天的日序
export function monthJdns(year, month){ return civilMonthDays(year, month).map((d)=>civilJdnOfYmd(year, month, d)); }
