// 日历文件(.ics):格式、时区、整天、跳过规则;择日结果 / 生日 / 节气朔望三处来源
import { buildIcs, icsEscape, icsFold, instantOfWall, instantOfJdn, civilDay } from '../icsExport';
import { zeriRowsToIcs } from '../zeriCalendar';
import { solarBirthdayEvents, lunarBirthdayEvents, birthdayIcs, LUNAR_YEARS } from '../birthdayCalendar';
import { skyEventsOfYear } from '../almanacCalendar';

const NOW = new Date(Date.UTC(2026, 0, 1));
const field = (text, key)=>(text.match(new RegExp(`^${key}[^:\\r\\n]*:(.*)$`, 'gm')) || []).map((x)=>x.replace(/\r$/, ''));
const bytes = (s)=>Buffer.byteLength(s, 'utf8');

describe('格式', ()=>{
	test('分号、逗号、反斜杠、换行都转义', ()=>{
		expect(icsEscape('甲,乙;丙\\丁\n戊')).toBe('甲\\,乙\\;丙\\\\丁\\n戊');
	});
	test('每行不超过 75 字节,接回来一字不差', ()=>{
		const line = `SUMMARY:${'天赦日宜嫁娶出行'.repeat(12)}`;
		const folded = icsFold(line);
		folded.split('\r\n').forEach((l)=>expect(bytes(l)).toBeLessThanOrEqual(75));
		expect(folded.replace(/\r\n /g, '')).toBe(line);
	});
	test('当地时刻写成世界时;读不懂的不写', ()=>{
		expect(instantOfWall('2026-05-01 08:30:00', '+08:00').toISOString()).toBe('2026-05-01T00:30:00.000Z');
		expect(instantOfWall('2026-05-01 00:30', '-05:30').toISOString()).toBe('2026-05-01T06:00:00.000Z');
		expect(instantOfWall('随便', '+08:00')).toBeNull();
		expect(instantOfWall('1500-05-01 08:30', '+08:00')).toBeNull();
		expect(instantOfJdn(2451545).toISOString()).toBe('2000-01-01T12:00:00.000Z');
	});
	test('整份文件:首尾齐、标识不重、超出年份的跳过并计数', ()=>{
		const r = buildIcs([{ uid: 'a', title: '甲', start: new Date(NOW) }, { uid: 'a', title: '乙', allDay: true, start: civilDay(2026, 2, 28) }, { title: '丙', start: null }], { name: '试', now: NOW });
		expect(r.count).toBe(2); expect(r.skipped).toBe(1);
		expect(r.text.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
		expect(r.text.endsWith('END:VCALENDAR\r\n')).toBe(true);
		expect(new Set(field(r.text, 'UID')).size).toBe(2);
		expect(r.text).toContain('DTSTART;VALUE=DATE:20260228\r\nDTEND;VALUE=DATE:20260301');
	});
});

describe('择日结果', ()=>{
	test('按时辰的写起止时刻', ()=>{
		const r = zeriRowsToIcs([{ start: '2026-05-01 07:00:00', end: '2026-05-01 09:00:00', durationMin: 120 }], { title: '八字择日', zone: '+08:00', place: '北京' });
		expect(r.text).toContain('DTSTART:20260430T230000Z\r\nDTEND:20260501T010000Z');
		expect(r.text).toContain('LOCATION:北京');
	});
	test('按天的:三天连着 = 结束写到第四天(不含)', ()=>{
		const r = zeriRowsToIcs([{ start: '2026-05-01', end: '2026-05-03', days: 3 }], { title: '黄历择日', dayGrain: true, note: ()=>'天德' });
		expect(r.text).toContain('DTSTART;VALUE=DATE:20260501\r\nDTEND;VALUE=DATE:20260504');
		expect(r.text).toContain('DESCRIPTION:天德');
	});
});

describe('生日', ()=>{
	const today = new Date(2026, 11, 21);
	test('公历:每年一次;2 月 29 日记在 2 月最后一天;公元前与没时间的跳过', ()=>{
		const ev = solarBirthdayEvents([{ cid: '1', name: '甲', birth: '1990-06-15 14:30:00' }, { cid: '2', name: '乙', birth: '2000-02-29 01:00:00' }, { cid: '3', name: '丙', birth: '', ad: 1 }, { cid: '4', name: '丁', birth: '0551-09-28 12:00:00', ad: -1 }], today);
		expect(ev[0].start.toISOString().slice(0, 10)).toBe('2026-06-15');
		expect(ev[0].rrule).toBe('FREQ=YEARLY');
		expect(ev[1].start.toISOString().slice(0, 10)).toBe('2026-02-28');
		expect(ev[1].rrule).toContain('BYMONTHDAY=-1');
		expect(ev[2]).toBeNull(); expect(ev[3]).toBeNull();
	});
	test('农历:往后十次,逐次都是同一个农历日(2027 年春节 = 2 月 6 日)', ()=>{
		const ev = lunarBirthdayEvents([{ cid: '1', name: '甲', birth: '2000-02-05 10:00:00' }], today);   // 庚辰年正月初一
		expect(ev).toHaveLength(LUNAR_YEARS);
		expect(ev[0].start.toISOString().slice(0, 10)).toBe('2027-02-06');
		expect(ev[1].start.toISOString().slice(0, 10)).toBe('2028-01-26');
		expect(ev[0].desc).toBe('农历正月初一');
	});
	test('人数按人算,不按条数', ()=>{
		const r = birthdayIcs([{ cid: '1', name: '甲', birth: '1990-06-15 14:30:00' }], { lunar: true, today });
		expect(r.count).toBe(LUNAR_YEARS); expect(r.people).toBe(1);
	});
});

describe('节气与朔望', ()=>{
	test('去重、按时间排、望用星历(北京时间 2026-01-03 18:03 · 02-02 06:09 · 03-03 19:38 前后)', ()=>{
		const jd = (iso)=>new Date(iso).getTime() / 86400000 + 2440587.5;
		const day = { jieqi: '小寒', jieqiJdn: jd('2026-01-05T08:23:00Z') };
		const ev = skyEventsOfYear([day, day, { moonJdn: jd('2026-01-18T19:52:00Z') }, { jieqi: '冬至', jieqiJdn: jd('2025-12-21T15:03:00Z') }], 2026);
		expect(ev.filter((e)=>e.title === '小寒')).toHaveLength(1);
		expect(ev.some((e)=>e.title === '冬至')).toBe(false);
		const full = ev.filter((e)=>e.title === '望（满月）').map((e)=>e.start);
		expect(full.length === 12 || full.length === 13).toBe(true);
		['2026-01-03T10:02:40Z', '2026-02-01T22:09:00Z', '2026-03-03T11:37:40Z'].forEach((iso, i)=>expect(Math.abs(full[i] - new Date(iso))).toBeLessThan(120000));
		for(let i = 1; i < ev.length; i += 1){ expect(ev[i].start >= ev[i - 1].start).toBe(true); }
	});
});
