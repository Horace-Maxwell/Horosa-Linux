// 考刻:刻的划分、条文归刻、换刻起盘、随命盘存的那一份。
import { bestKe, chosenKe, EMPTY_KE_RECORD, hourKeOf, keAnchor, keClock, keLabel, keOfTime, markCounts, markKey, normalizeShusuanRecord, recordForAnchor, sexOfVerse, shiftToKe, verseRowsByKe } from '../kaoke';
import { kePatch, postWithKe } from '../kaokePan';
import { thisYear } from '../StageParts';

const at = (hour, minute, day = 20)=>({ year: 1990, month: 5, day, hour, minute, second: 0, date: `1990-05-${day}`, time: `${`${hour}`.padStart(2, '0')}:${`${minute}`.padStart(2, '0')}:00` });

describe('一个时辰八刻', ()=>{
	test('从时辰头一分钟起,十五分钟一刻', ()=>{
		expect(keOfTime(9, 0)).toEqual({ branch: '巳', idx: 0, rest: 0 });
		expect(keOfTime(10, 30)).toEqual({ branch: '巳', idx: 6, rest: 0 });
		expect(keOfTime(10, 59)).toEqual({ branch: '巳', idx: 7, rest: 14 });
		expect(keOfTime(23, 5)).toEqual({ branch: '子', idx: 0, rest: 5 });
		expect(keOfTime(0, 0)).toEqual({ branch: '子', idx: 4, rest: 0 });
		expect(keOfTime('', 'x')).toBe(null);
	});
	test('钟点写法跨午夜照样对', ()=>{
		expect(keClock('巳', 3)).toBe('09:45–10:00');
		expect(keClock('子', 3)).toBe('23:45–00:00');
		expect(keClock('', 0)).toBe('');
	});
	test('各门的叫法不同,都是八个', ()=>{
		expect(keLabel('shaozi', 0)).toBe('初刻');
		expect(keLabel('beiji', 4)).toBe('正一刻');
		expect(keLabel('tieban', 7)).toBe('正七刻');
	});
});

describe('条文归到哪一刻', ()=>{
	test('写明时辰与刻的才算数,简繁都认', ()=>{
		expect(hourKeOf('巳時三刻定命宮')).toEqual({ branch: '巳', idx: 3 });
		expect(hourKeOf('辰時生人二刻')).toEqual({ branch: '辰', idx: 2 });
		expect(hourKeOf('子時初刻弟兄稀')).toEqual({ branch: '子', idx: 0 });
		expect(hourKeOf('二刻數定子息宮')).toBe(null);
	});
	test('只挑本时辰的;写给另一个性别的不列', ()=>{
		const list = [
			{ id: 'a', no: '1', text: '卯時初刻妻命金' }, { id: 'b', no: '2', text: '卯時初刻夫主水' },
			{ id: 'c', no: '3', text: '辰時初刻妻命金' }, { id: 'd', no: '4', text: '卯時七刻父母全' },
		];
		expect(sexOfVerse('卯時初刻夫主水')).toBe('0');
		const rows = verseRowsByKe(list, '卯', '1');
		expect(rows).toHaveLength(8);
		expect(rows[0].cells.map((x)=>x.id)).toEqual(['a']);
		expect(rows[7].cells.map((x)=>x.id)).toEqual(['d']);
	});
});

describe('换一刻再起:只动分钟,四柱不动', ()=>{
	test('同一时辰里挪', ()=>{
		expect(shiftToKe(at(10, 32), 0)).toMatchObject({ hour: 9, minute: 2, day: 20 });
		const same = at(10, 32);
		expect(shiftToKe(same, 6)).toBe(same);
	});
	test('子时跨午夜:日期跟着走,并标出来', ()=>{
		expect(shiftToKe(at(23, 10), 5)).toMatchObject({ hour: 0, minute: 25, day: 21, crossedMidnight: true });
		expect(shiftToKe(at(0, 10), 1)).toMatchObject({ hour: 23, minute: 25, day: 19, crossedMidnight: true });
		expect(shiftToKe(at(23, 10), 2).crossedMidnight).toBeUndefined();
		// 换历前后与公元前:按民用历挪一天(1582-10-15 的前一天是 10-04;公元前 1 年底的后一天是公元 1 年)
		const on = (year, month, day, hour, minute)=>({ year, month, day, hour, minute });
		expect(shiftToKe(on(1582, 10, 15, 0, 10), 1)).toMatchObject({ year: 1582, month: 10, day: 4, hour: 23 });
		expect(shiftToKe(on(1200, 2, 28, 23, 10), 5)).toMatchObject({ year: 1200, month: 2, day: 29, hour: 0 });
		expect(shiftToKe(on(-1, 12, 31, 23, 10), 5)).toMatchObject({ year: 1, month: 1, day: 1, hour: 0 });
	});
	test('铁板换刻:跨午夜先按原时间起一次,把四柱钉住;起盘时间写回出生时间并注明考刻', async ()=>{
		const calls = [];
		const post = async (key, p)=>{ calls.push(p); return { pillars: [{ key: 'day', ganzhi: '乙酉' }, { key: 'hour', ganzhi: '丙子' }], snapshot: `[起盘]\n起盘时间：${p.date} ${p.time}\n四柱：…`, sections: [{ title: '起盘', rows: [{ label: '起盘时间', value: `${p.date} ${p.time}` }] }] }; };
		const pan = await postWithKe(post, 'tieban', { ...at(23, 10), tiebanDingKe: 5 });
		expect(calls).toHaveLength(2);
		expect(calls[0]).toMatchObject({ hour: 23, minute: 10 });
		expect(calls[0].tiebanDingKe).toBeUndefined();
		expect(calls[1]).toMatchObject({ date: '1990-05-21', time: '00:25:00', dayGz: '乙酉', hourGz: '丙子' });
		expect(pan.dateStr).toBe('1990-05-20');
		expect(pan.snapshot).toContain('起盘时间：1990-05-20 23:10:00（考刻取正五刻 00:15–00:30）');
		expect(pan.sections[0].rows[0].value).toContain('1990-05-20 23:10:00');
	});
	test('没定刻 / 别的门:原样起盘,只起一次', async ()=>{
		const post = jest.fn(async ()=>({ sections: [] }));
		await postWithKe(post, 'tieban', at(10, 30));
		await postWithKe(post, 'beiji', { ...at(10, 30), ...kePatch('beiji', 3) });
		expect(post).toHaveBeenCalledTimes(2);
		expect(post.mock.calls[1][1]).toMatchObject({ beijiKe: '4', beijiKeMode: 'manual' });
		expect(kePatch('beiji', -1)).toEqual({});
		expect(kePatch('shaozi', 0)).toEqual({ ke: '初刻' });
		expect(kePatch('chunzi', 0)).toEqual({ chunziKeMode: 'none' });
	});
});

describe('随命盘存的那一份', ()=>{
	const rec = { day: '1990-5-20', branch: '巳', ke: { shaozi: 3, beiji: 9, nope: 1 }, marks: { [markKey('shaozi', 3, 'x')]: 1, [markKey('shaozi', 3, 'y')]: -1, [markKey('shaozi', 5, 'z')]: 1, bad: 2 } };
	test('读回来先核一遍:越界的刻、不认识的门、不是对错的值都丢掉', ()=>{
		const n = normalizeShusuanRecord(rec);
		expect(n.ke).toEqual({ shaozi: 3 });
		expect(Object.keys(n.marks)).toHaveLength(3);
		expect(normalizeShusuanRecord(null)).toBe(EMPTY_KE_RECORD);
		expect(normalizeShusuanRecord({ ...rec, branch: '猫' })).toBe(EMPTY_KE_RECORD);
	});
	test('生日或时辰改过,旧的对照不作数', ()=>{
		const n = normalizeShusuanRecord(rec);
		expect(chosenKe(recordForAnchor(n, keAnchor(at(9, 40))), 'shaozi')).toBe(3);
		expect(chosenKe(recordForAnchor(n, keAnchor(at(11, 40))), 'shaozi')).toBe(-1);
		expect(chosenKe(recordForAnchor(n, keAnchor(at(9, 40, 21))), 'shaozi')).toBe(-1);
	});
	test('对得最多的一刻;并列不替用户挑', ()=>{
		const n = normalizeShusuanRecord(rec);
		expect(markCounts(n.marks, 'shaozi', 3)).toEqual({ yes: 1, no: 1 });
		expect(bestKe(n.marks, 'shaozi')).toBe(5);
		expect(bestKe({ ...n.marks, [markKey('shaozi', 2, 'q')]: 1 }, 'shaozi')).toBe(-1);
		expect(bestKe({}, 'shaozi')).toBe(-1);
	});
});

test('🔴 总表里的「今年」按立春换:一月中旬仍是上一年', ()=>{
	const spy = jest.spyOn(Date, 'now');
	spy.mockReturnValue(Date.UTC(2027, 0, 15, 4)); expect(thisYear()).toBe(2026);
	spy.mockReturnValue(Date.UTC(2027, 1, 10, 4)); expect(thisYear()).toBe(2027);
	spy.mockRestore();
});
