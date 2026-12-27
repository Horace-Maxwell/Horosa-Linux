// 这一组几门中式技法共用的取数件。
import { Solar } from 'lunar-javascript';
import { nowParts, parseYmd } from '../nowInfo';
import { whenCell } from '../castInfo';

export { restSections } from './kit';

// 某一天在哪个农历年(换年以正月初一):{ gz, no, month, day }
function lunarOf(t){
	try{
		const l = Solar.fromYmdHms(t.y, t.m, t.d, 12, 0, 0).getLunar();
		return { gz: l.getYearInGanZhi(), no: l.getYear(), month: l.getMonth(), day: l.getDay() };
	}catch(e){ return null; }
}
export const lunarYearOf = (now)=>lunarOf(nowParts(now));
// 快照不写出生时刻的几门:软件另给的对得上这份快照(same 判)才写进页头
export function birthCell(extra, same){
	const b = extra && extra.birth;
	const t = b && parseYmd(b.date);
	return t && same(t) ? whenCell(`${b.date} ${b.time || ''}`.trim(), b.zone || '') : '';
}
// 快照只写生年支、没写哪一年的:软件另给的出生日期,年支与农历月都对得上才用(换了人而快照还是旧的就对不上)
export function bornOf(extra, { zhi, month }){
	const b = extra && extra.birth && parseYmd(extra.birth.date);
	const l = b ? lunarOf(b) : null;
	return l && l.gz.charAt(1) === zhi && (!month || Math.abs(l.month) === month) ? l : null;
}
