// 导出一次只跑一份:还没导完时再点,不另起一份;超过半秒才给进度;导完或出错都能再导。
import { message } from 'antd';
import { oneExport } from '../exportBusy';
import { buildIcs } from '../icsExport';
import { zeriRowsToEvents } from '../zeriCalendar';

beforeEach(()=>{ jest.useFakeTimers(); jest.spyOn(message, 'loading').mockImplementation(()=>{}); jest.spyOn(message, 'destroy').mockImplementation(()=>{}); });
afterEach(()=>{ jest.useRealTimers(); jest.restoreAllMocks(); });

test('导到一半再点交回 null,导完再点照常', async ()=>{
	let done; let ran = 0;
	const first = oneExport(()=>new Promise((r)=>{ ran += 1; done = r; }));
	expect(await oneExport(()=>{ ran += 1; return 'x'; })).toBe(null);
	expect(message.loading).not.toHaveBeenCalled();
	jest.advanceTimersByTime(600);
	expect(message.loading).toHaveBeenCalledTimes(1);
	done('好'); expect(await first).toBe('好');
	expect(message.destroy).toHaveBeenCalled();
	expect(ran).toBe(1);
	await expect(oneExport(()=>Promise.reject(new Error('坏')))).rejects.toThrow('坏');
	expect(await oneExport(()=>'又一份')).toBe('又一份');
});
test('日历标识:两门择日同时刻同序号不是同一条', ()=>{
	const row = [{ start: '2026-12-26 03:00', end: '2026-12-26 05:00' }];
	const uid = (title)=>buildIcs(zeriRowsToEvents(row, { title, zone: '+08:00' }), {}).text.match(/^UID:(.+)$/m)[1].trim();
	const all = ['天星择日', '奇门择日', '六壬择日', '太乙择日', '紫微择日', '七政择日', '印度择日', '八字择日', '三式择日'].map(uid);
	expect(new Set(all).size).toBe(all.length);
	all.forEach((x)=>expect(x).toMatch(/^[\w.@-]+$/));
});
