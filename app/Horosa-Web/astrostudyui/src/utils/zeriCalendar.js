// 择日结果 → 日历文件:一行结果 = 一个日程。按时辰的结果写起止时刻,按天的(黄历)写整天。
import { buildIcs, instantOfWall, civilDay, addDays } from './icsExport';
import { parseDateTimeParts } from './dateTimeParse';
import { toDisplayScript } from './scriptMode';

// rows 每行 { start, end, days? };zone = 搜索用的时区;note(row) = 这一行的附注(可空)
export function zeriRowsToEvents(rows, { title, zone, place, dayGrain, note } = {}){
	return (rows || []).map((row, i)=>{
		const base = { uid: `zeri-${title || ''}-${`${row.start}`.replace(/\D/g, '')}-${i + 1}`, title: title || '择日', desc: note ? note(row) : '', place: place || '' };
		if(!dayGrain){ return { ...base, start: instantOfWall(row.start, zone), end: instantOfWall(row.end, zone) }; }
		const p = parseDateTimeParts(`${row.start}`);
		const start = p ? civilDay(p.year, p.month, p.day) : null;
		return { ...base, allDay: true, start, end: start ? addDays(start, Math.max(1, Number(row.days) || 1)) : null };
	});
}

export function zeriRowsToIcs(rows, opts = {}){
	return buildIcs(zeriRowsToEvents(rows, opts), { name: opts.title, tr: toDisplayScript });
}
