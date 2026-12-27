// 农历页的上弦 / 望 / 下弦:历法服务只随日子给合朔,满月此前整月不出现。
import { moonQuartersOfDays } from '../moonPhaseDays';
import { buildNongliSnapshotText } from '../../components/calendar/NongLiMain';

test('2026 年 12 月(东八区):三相各在哪天、几点', ()=>{
	const m = moonQuartersOfDays('2026-12-01', '2026-12-31', '+08:00');
	expect(Object.keys(m).sort()).toEqual(['2026-12-01', '2026-12-17', '2026-12-24', '2026-12-31']);
	expect(m['2026-12-24'].name).toBe('望');
	expect(m['2026-12-24'].time).toMatch(/^09:2[789]$/);   // 世界时 01:28
	expect(m['2026-12-17'].name).toBe('上弦');
	expect(m['2026-12-01'].name).toBe('下弦');
});

test('按页面的时区写:同一次满月在西五区是前一天', ()=>{
	expect(moonQuartersOfDays('2026-12-20', '2026-12-26', '-05:00')['2026-12-23'].name).toBe('望');
	expect(moonQuartersOfDays('2026-12-20', '2026-12-26', -5)['2026-12-23'].name).toBe('望');
});

test('域外与认不出的日期给空表,不抛', ()=>{
	expect(moonQuartersOfDays('0800-03-01', '0800-03-31', '+08:00')).toEqual({});
	expect(moonQuartersOfDays('-0044-03-01', '-0044-03-31', '+08:00')).toEqual({});
	expect(moonQuartersOfDays('', '', '+08:00')).toEqual({});
});

test('AI 快照:月历一栏与选中日都写出望;合朔一律标「朔」', ()=>{
	const day = (birth, over)=>({ birth: `${birth} 12:00:00`, dayOfWeek: 4, year: '丙午', month: '冬月', day: '十六', dayInt: 16, dayGanZi: '壬申', ...over });
	const st = { date: { format: ()=>'2026-12', zone: '+08:00' }, days: [day('2026-12-24'), day('2026-12-25', { moonTime: '08:51:52' })], dateSelected: day('2026-12-24') };
	const text = buildNongliSnapshotText(st);
	expect(text).toMatch(/\| 12-24 \|.*\| 望 09:2\d \|/);
	expect(text).toMatch(/\| 12-25 \|.*\| 朔 08:51:52 \|/);
	expect(text).toMatch(/^望：09:2\d$/m);
	expect(text).not.toMatch(/月相/);
});
