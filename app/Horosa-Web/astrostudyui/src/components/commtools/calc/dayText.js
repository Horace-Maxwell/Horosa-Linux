// 日期的几种写法:公历一行、农历一行、两天之间隔多久。
import { leapPrefix } from '../../../utils/lunarText';
import { ymdOf } from './ymd';

export const WEEK_NAMES = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

export function solarText(jdn){
	const [y, m, d] = ymdOf(jdn);
	return `${y < 0 ? '公元前 ' : ''}${Math.abs(y)} 年 ${m} 月 ${d} 日`;
}
// 界面上的日期:英文界面月份在前(March 2, 525 BCE),逐字对照换不出这个次序;其余语言与 solarText 相同
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function monthLabel(y, m, en){
	if(en){ return `${MONTHS_EN[m - 1]} ${Math.abs(y)}${y < 0 ? ' BCE' : ''}`; }
	return `${y < 0 ? '公元前 ' : ''}${Math.abs(y)} 年 ${m} 月`;
}
export function dateLabel(jdn, en){
	if(!en){ return solarText(jdn); }
	const [y, m, d] = ymdOf(jdn);
	return `${MONTHS_EN[m - 1]} ${d}, ${Math.abs(y)}${y < 0 ? ' BCE' : ''}`;
}
// 历法服务的一天 → 「农历闰六月初六」(月名不带「闰」,另有 leap 标志)
export function lunarText(day){
	if(!day || !`${day.month || ''}`.trim()){ return ''; }
	const d = `${day.day || ''}`.trim() || (day.dayInt === undefined || day.dayInt === null ? '' : `${day.dayInt}`);
	return `农历${leapPrefix(day)}${day.month}${d}`;
}
// 相隔几年几月几天(整天数另写)
export function spanText(s){
	const parts = [];
	if(s.years){ parts.push(`${s.years} 年`); }
	if(s.months){ parts.push(`${s.months} 个月`); }
	if(s.rest || !parts.length){ parts.push(`${s.rest} 天`); }
	// 只有年数时带个「整」字,别与公历年份混
	return parts.length === 1 && s.years ? `${s.years} 年整` : parts.join(' ');
}
export function weekText(s){ return s.weekRest ? `${s.weeks} 周零 ${s.weekRest} 天` : `${s.weeks} 周`; }
