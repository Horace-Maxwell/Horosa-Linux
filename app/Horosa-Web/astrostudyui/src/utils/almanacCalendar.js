// 一年的节气与朔望 → 日历文件。节气与朔取历法服务给的儒略日(与农历页同一套),望由星历求日月黄经差 180° 的那一刻。
import { SearchMoonPhase, MakeTime } from 'astronomy-engine';
import { buildIcs, civilDay, instantOfJdn } from './icsExport';
import { toDisplayScript } from './scriptMode';

/** days:历法服务逐月给的日子(可有重复);year:公历年 */
export function skyEventsOfYear(days, year){
	const seen = {}; const events = [];
	const from = civilDay(year, 1, 1).getTime(), to = civilDay(year + 1, 1, 1).getTime();
	const inYear = (d)=>d && d.getTime() >= from - 14 * 3600000 && d.getTime() < to + 14 * 3600000;
	const add = (kind, title, start)=>{
		const key = `${kind}-${start ? Math.round(start.getTime() / 60000) : ''}`;
		if(!inYear(start) || seen[key]){ return; }
		seen[key] = true;
		events.push({ uid: `almanac-${key}`, title, start });
	};
	(days || []).forEach((d)=>{
		if(d && d.jieqi && d.jieqiJdn){ add('jieqi', `${d.jieqi}`, instantOfJdn(d.jieqiJdn)); }
		if(d && d.moonJdn){ add('new', '朔（新月）', instantOfJdn(d.moonJdn)); }
	});
	let t = MakeTime(new Date(from - 86400000));
	for(let i = 0; i < 14; i += 1){
		const hit = SearchMoonPhase(180, t, 40);
		if(!hit){ break; }
		add('full', '望（满月）', hit.date);
		t = hit.AddDays(20);
	}
	return events.sort((a, b)=>a.start - b.start);
}

export function skyIcsOfYear(days, year, name){
	return buildIcs(skyEventsOfYear(days, year), { name, tr: toDisplayScript });
}
