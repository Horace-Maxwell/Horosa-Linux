// 日课卡上的交节时刻必须落在当天:冬至曾按名字去查节气表,查到上一年的冬至(2026-12-22 写成 23:03:05,那是 2025 年的)。
import { Solar } from 'lunar-javascript';
import { buildHuangliDay } from '../huangliDay';

test('🔴 2026 年冬至写的是当年的时刻', ()=>{
	expect(buildHuangliDay(2026, 12, 22).lunar).toMatchObject({ jieqi: '冬至', jieqiTime: '2026-12-22 04:50:14' });
});

test('三年里每个交节日:时刻的日期就是这一天,一年二十四个', ()=>{
	[1984, 2025, 2027].forEach((y)=>{
		const seen = [];
		for(let s = Solar.fromYmd(y, 1, 1); s.getYear() === y; s = s.next(1)){
			if(!s.getLunar().getJieQi()){ continue; }
			const day = buildHuangliDay(y, s.getMonth(), s.getDay(), { lazyDetail: true });
			expect(day.lunar.jieqiTime.split(' ')[0]).toBe(s.toYmd());
			seen.push(day.lunar.jieqi);
		}
		expect(new Set(seen).size).toBe(24);
	});
});
