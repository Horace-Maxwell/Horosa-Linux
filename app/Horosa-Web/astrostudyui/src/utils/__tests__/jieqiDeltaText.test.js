// 「某节气后第 N 天」全站一种写法:按最近的节气数,节与中气都算,交节当天是第 1 天。
import { jieqiDeltaText } from '../jieqiDelta';

const DAY = { jiedelta: '大雪后第19天', jieqiAtDayStart: '冬至', jieqiAtDayStartTime: '2026-12-22 04:50:14', birth: '2026-12-25 12:55:54' };
test('过了中气按中气数:大雪后第19天 → 冬至后第4天', ()=>{
	expect(jieqiDeltaText(DAY)).toBe('冬至后第4天');
	expect(jieqiDeltaText({ ...DAY, birth: '2026/12/25 00:10:00' })).toBe('冬至后第4天');
});
test('交气那天:没到时刻仍算前一个,过了才算新的,当天是第 1 天', ()=>{
	const on = { jiedelta: '大雪后第16天', jieqi: '冬至', jieqiTime: '2026-12-22 04:50:14', jieqiAtDayStart: '大雪', jieqiAtDayStartTime: '2026-12-07 10:52:30' };
	expect(jieqiDeltaText({ ...on, birth: '2026-12-22 04:00:00' })).toBe('大雪后第16天');
	expect(jieqiDeltaText({ ...on, birth: '2026-12-22 05:00:00' })).toBe('冬至后第1天');
});
test('公元前、跨年照算;旧存档没有交气时刻的照原文', ()=>{
	expect(jieqiDeltaText({ jiedelta: '大雪后第30天', jieqiAtDayStart: '冬至', jieqiAtDayStartTime: '-0500-12-26 08:00:00', birth: '-0499-01-05 09:00:00' })).toBe('冬至后第11天');
	expect(jieqiDeltaText({ jiedelta: '大雪后第19天' })).toBe('大雪后第19天');
	expect(jieqiDeltaText({ jiedelta: '大雪后第19天', birth: '2026-12-25 12:00:00' })).toBe('大雪后第19天');
	expect(jieqiDeltaText(null)).toBe('');
});
