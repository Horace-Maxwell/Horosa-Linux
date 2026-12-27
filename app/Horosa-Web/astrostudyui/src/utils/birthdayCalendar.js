// 命盘库里的生日 → 日历文件。公历生日 = 每年重复的整天日程;农历生日 = 往后十年逐年换成公历写进去(日历软件不懂农历重复)。
import { Solar, Lunar, LunarMonth } from 'lunar-javascript';
import { buildIcs, civilDay, addDays } from './icsExport';
import { parseDateTimeParts } from './dateTimeParse';
import { toDisplayScript } from './scriptMode';

export const LUNAR_YEARS = 10;

const birthOf = (rec)=>{ const p = parseDateTimeParts(`${rec && rec.birth ? rec.birth : ''}`); return p && p.year > 0 && !(rec.ad !== undefined && Number(rec.ad) < 0) ? p : null; };
const allDay = (rec, title, start, extra)=>({ uid: `birthday-${rec.cid || ''}-${start ? start.getTime() : ''}`, title, allDay: true, start, end: start ? addDays(start, 1) : null, ...extra });

/** 公历生日:从今年起每年一次;2 月 29 日出生的记在 2 月最后一天 */
export function solarBirthdayEvents(records, today){
	const y = today.getFullYear();
	return (records || []).map((rec)=>{
		const p = birthOf(rec);
		if(!p){ return null; }
		const leapDay = p.month === 2 && p.day === 29;
		const start = leapDay ? addDays(civilDay(y, 3, 1), -1) : civilDay(y, p.month, p.day);
		return allDay(rec, `${rec.name || '未命名'} 生日`, start, { rrule: leapDay ? 'FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1' : 'FREQ=YEARLY' });
	});
}

/** 农历生日:从今天起往后十次。闰月生的按平月过;三十生的遇小月按廿九过 */
export function lunarBirthdayEvents(records, today){
	const floor = civilDay(today.getFullYear(), today.getMonth() + 1, today.getDate()).getTime();
	const out = [];
	(records || []).forEach((rec)=>{
		const p = birthOf(rec);
		if(!p){ out.push(null); return; }
		const l = Solar.fromYmd(p.year, p.month, p.day).getLunar();
		const month = Math.abs(l.getMonth()); const day = l.getDay();
		let n = 0;
		for(let y = today.getFullYear() - 1; n < LUNAR_YEARS && y < today.getFullYear() + LUNAR_YEARS + 2; y += 1){
			const lm = LunarMonth.fromYm(y, month);
			if(!lm){ continue; }
			const s = Lunar.fromYmd(y, month, Math.min(day, lm.getDayCount())).getSolar();
			const start = civilDay(s.getYear(), s.getMonth(), s.getDay());
			if(!start || start.getTime() < floor){ continue; }
			out.push(allDay(rec, `${rec.name || '未命名'} 农历生日`, start, { desc: `农历${l.getMonthInChinese()}月${l.getDayInChinese()}` }));
			n += 1;
		}
	});
	return out;
}

export function birthdayIcs(records, { lunar = false, today = new Date() } = {}){
	const events = lunar ? lunarBirthdayEvents(records, today) : solarBirthdayEvents(records, today);
	return { ...buildIcs(events, { name: lunar ? '农历生日' : '生日', tr: toDisplayScript }), people: events.length ? new Set(events.filter(Boolean).map((e)=>e.uid.replace(/-\d+$/, ''))).size : 0 };
}
