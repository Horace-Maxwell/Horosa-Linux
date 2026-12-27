// 日子的换算:这一天在卓尔金 / 哈布两圈里排第几格,以及哪天再轮到某个 Kin。只做取模,日期换算走民用历法单源。
import { mayanDate, dreamspell, gregorianToJdn, MAYAN_CORRELATIONS } from '../../utils/zhufangArts';
import { civilYmdOfJdn } from '../../utils/civilCalendar';

export const TZOLKIN_DAYS = 260;
export const HAAB_DAYS = 365;
export const CALENDAR_ROUND = 18980;   // 260 与 365 的最小公倍数
export const FIRST_JDN = gregorianToJdn(1, 1, 1);   // 公元前不排,往回最多走到公元元年元旦

const mod = (a, n)=>((a % n) + n) % n;
// 1 鳄在卓尔金圈的第 0 格:数与日名同时对上的那一格(中国剩余)
export const tzolkinSlot = (days)=>mod(days + 159, TZOLKIN_DAYS);
export const haabSlot = (days)=>mod(days + 348, HAAB_DAYS);
export const daysOf = (jdn, correlation)=>mayanDate(jdn, correlation).days;
export function mayanOf(jdn, correlation){ return mayanDate(jdn, correlation); }
export function dreamOf(jdn){ const p = civilYmdOfJdn(jdn); return dreamspell(p.year, p.month, p.day); }
export const compareCorrelations = (jdn)=>MAYAN_CORRELATIONS.map((c)=>({ c, m: mayanDate(jdn, c) }));

// 离这一天最近的、排到第 kin 号的那一天(同样近时取往后的)
export function nearestKin(jdn, kin){
	for(let d = 0; d <= 266; d += 1){
		if(dreamOf(jdn + d).kin === kin){ return jdn + d; }
		if(jdn - d >= FIRST_JDN && dreamOf(jdn - d).kin === kin){ return jdn - d; }
	}
	return jdn;
}

// 十三月亮历这个月第 day 天落在哪天:从这一天往两边找(闰日不占号,不能直接加减)
export function moonDayJdn(jdn, year, moon, day){
	for(let d = 0; d <= 30; d += 1){
		const hit = [jdn + d, jdn - d].find((j)=>{ const x = dreamOf(j); return x.year === year && x.moonDate.moon === moon && x.moonDate.day === day; });
		if(hit){ return hit; }
	}
	return jdn;
}
