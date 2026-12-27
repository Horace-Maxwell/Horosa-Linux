import { ZONE_OFFSETS, zoneOffsetsWith, zoneOptionLabel } from '../zoneOptions';
import { normalizeZone } from '../zoneText';

test('每个选项的中文写法都折得回同一个时区,且不重复', ()=>{
	expect(new Set(ZONE_OFFSETS).size).toBe(ZONE_OFFSETS.length);
	ZONE_OFFSETS.forEach((z)=>expect(normalizeZone(zoneOptionLabel(z))).toBe(z));
});

test('现行的半点与三刻时区都选得到', ()=>{
	['+03:30', '+04:30', '+05:30', '+05:45', '+06:30', '+08:45', '+09:30', '+10:30', '+12:45', '+13:45', '-02:30', '-03:30', '-09:30'].forEach((z)=>expect(ZONE_OFFSETS).toContain(z));
});

test('写法:一位数带「区」,两位数与带分钟的不带', ()=>{
	expect(['+08:00', '+10:00', '+05:45', '-04:30', '+00:00'].map(zoneOptionLabel)).toEqual(['东8区', '东10', '东5:45', '西4:30', '东0区']);
});

test('不在表里的当前值补在最前面', ()=>{
	expect(zoneOffsetsWith('+08:06')[0]).toBe('+08:06');
	expect(zoneOffsetsWith('+08:00')).toBe(ZONE_OFFSETS);
	expect(zoneOffsetsWith(undefined)).toBe(ZONE_OFFSETS);
});
