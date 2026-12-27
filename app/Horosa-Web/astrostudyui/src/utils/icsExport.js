// 存成日历文件(.ics,RFC 5545):择日结果、节气朔望、生日 → 系统日历 / 手机日历 / 网页日历都能导入。
// 口径:有钟点的事件一律写 UTC(后缀 Z),不写时区名 —— 打开的人在哪个时区都对得上同一个瞬间,也不必附带时区定义;
// 只到天的事件写 VALUE=DATE,结束日按规范是「不含」的次日。
// 日历文件只认公历四位年:1582-10-15 以前(盘面用的是儒略历,写进去日子会错开)与 9999 年以后的事件跳过,并在结果里报条数。
import { parseDateTimeParts } from './dateTimeParse';

export const ICS_MIME = 'text/calendar;charset=utf-8';
const pad = (n, w = 2)=>`${n}`.padStart(w, '0');

// 文字值转义:反斜杠、分号、逗号、换行
export function icsEscape(s){
	return `${s === undefined || s === null ? '' : s}`.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n');
}

// 每行不超过 75 个字节(按 UTF-8 计),续行以一个空格起头;不从一个汉字中间切开
export function icsFold(line){
	const out = [];
	let cur = ''; let bytes = 0;
	Array.from(line).forEach((ch)=>{
		const cp = ch.codePointAt(0);
		const n = cp < 0x80 ? 1 : (cp < 0x800 ? 2 : (cp < 0x10000 ? 3 : 4));
		if(bytes + n > 75){ out.push(cur); cur = ' '; bytes = 1; }
		cur += ch; bytes += n;
	});
	out.push(cur);
	return out.join('\r\n');
}

const GREGORIAN_FROM = Date.UTC(1582, 9, 15);
const inYearRange = (d)=>d instanceof Date && d.getTime() >= GREGORIAN_FROM && d.getUTCFullYear() <= 9999;
const utcStamp = (d)=>`${pad(d.getUTCFullYear(), 4)}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
const dayStamp = (d)=>`${pad(d.getUTCFullYear(), 4)}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;

// 「2026-05-01 08:30:00」在 +08:00 → 那一瞬间(Date);读不懂 / 超出公历范围 → null
export function instantOfWall(text, zone){
	const p = parseDateTimeParts(text);
	const m = /^([+-])(\d{1,2}):?(\d{2})$/.exec(`${zone === undefined || zone === null || zone === '' ? '+08:00' : zone}`.trim());
	if(!p || !m){ return null; }
	const off = (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3]));
	const d = new Date(0);
	d.setUTCFullYear(p.year, p.month - 1, p.day);
	d.setUTCHours(p.hour || 0, (p.minute || 0) - off, p.second || 0, 0);
	return inYearRange(d) ? d : null;
}
// 儒略日(世界时)→ 那一瞬间,四舍五入到整秒
export function instantOfJdn(jdn){
	if(jdn === null || jdn === undefined || jdn === ''){ return null; }
	const d = new Date(Math.round((Number(jdn) - 2440587.5) * 86400) * 1000);
	return inYearRange(d) ? d : null;
}
// 只到天的日期(年月日,与时区无关)
export function civilDay(year, month, day){
	const d = new Date(0);
	d.setUTCFullYear(Number(year), Number(month) - 1, Number(day));
	return inYearRange(d) ? d : null;
}
export const addDays = (d, n)=>new Date(d.getTime() + n * 86400000);

// events: [{ uid, title, desc?, place?, start:Date, end?:Date, allDay?:true, rrule?, alarm?:'PT9H' 等 }]
// tr:标题 / 说明 / 日历名写进文件前过一遍(界面是英文、日文、繁体时换成那种写法;地名照原样)
// 返回 { text, count, skipped };起点缺失或超出范围的事件不写,计入 skipped
export function buildIcs(events, { name, now, tr = (x)=>x } = {}){
	const stamp = utcStamp(now instanceof Date ? now : new Date());
	const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Horosa//Horosa Desktop//ZH', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
	if(name){ lines.push(`X-WR-CALNAME:${icsEscape(tr(name))}`); }
	const seen = {};
	let count = 0; let skipped = 0;
	(events || []).forEach((ev)=>{
		if(!ev || !inYearRange(ev.start)){ skipped += 1; return; }
		const endOk = inYearRange(ev.end) && ev.end > ev.start;
		// 同一批里撞了标识的加序号:日历按标识认事件,撞了只留一条
		const base = `${ev.uid || `${ev.allDay ? dayStamp(ev.start) : utcStamp(ev.start)}-${count}`}`
			.replace(/[^\x00-\x7f]/g, (c)=>c.charCodeAt(0).toString(36)).replace(/[^\w.-]/g, '-');   // 汉字换成字码:都换成「-」的话,天星择日与奇门择日同时刻同序号就成了同一条
		seen[base] = (seen[base] || 0) + 1;
		lines.push('BEGIN:VEVENT', `UID:${base}${seen[base] > 1 ? `-${seen[base]}` : ''}@horosa.app`, `DTSTAMP:${stamp}`);
		if(ev.allDay){
			lines.push(`DTSTART;VALUE=DATE:${dayStamp(ev.start)}`, `DTEND;VALUE=DATE:${dayStamp(endOk ? ev.end : addDays(ev.start, 1))}`);
		}else{
			lines.push(`DTSTART:${utcStamp(ev.start)}`);
			if(endOk){ lines.push(`DTEND:${utcStamp(ev.end)}`); }
		}
		if(ev.rrule){ lines.push(`RRULE:${ev.rrule}`); }
		lines.push(`SUMMARY:${icsEscape(tr(ev.title))}`);
		if(ev.desc){ lines.push(`DESCRIPTION:${icsEscape(tr(ev.desc))}`); }
		if(ev.place){ lines.push(`LOCATION:${icsEscape(ev.place)}`); }
		lines.push('TRANSP:TRANSPARENT');   // 不占用「忙碌」时段
		if(ev.alarm){ lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEscape(tr(ev.title))}`, `TRIGGER:${ev.alarm}`, 'END:VALARM'); }
		lines.push('END:VEVENT');
		count += 1;
	});
	lines.push('END:VCALENDAR');
	return { text: `${lines.map(icsFold).join('\r\n')}\r\n`, count, skipped };
}
