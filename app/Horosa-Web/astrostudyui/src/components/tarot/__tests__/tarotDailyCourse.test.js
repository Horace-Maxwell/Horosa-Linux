// TP8 日课专项:今日牌当天不变/日志覆盖与滚动上限/统计口径。
import { DAILY_DRAW_KEY, appendDailyLog, dailyStats, drawDailySeed, loadDailySeed } from '../engine/dailyCourse';
import { newTarotRandomSeed } from '../engine/shuffle';
import { buildReading } from '../engine/reading';
import { CORE78 } from '../decks/core78';

describe('日课', () => {
	test('今日牌:当天抽定后不再变;换日 / 换牌组各抽各的', () => {
		localStorage.removeItem(DAILY_DRAW_KEY);
		expect(loadDailySeed('2026-08-11', 'rws')).toBe('');
		expect(drawDailySeed('2026-08-11', 'rws', newTarotRandomSeed('single'))).toBe(true);
		const s1 = loadDailySeed('2026-08-11', 'rws');
		expect(s1).not.toBe('');
		drawDailySeed('2026-08-11', 'rws', newTarotRandomSeed('single'));
		expect(loadDailySeed('2026-08-11', 'rws')).toBe(s1);
		expect(buildReading('rws', 'single', s1, {}).draws[0].cardId).toBe(buildReading('rws', 'single', s1, {}).draws[0].cardId);
		drawDailySeed('2026-08-11', 'thoth', newTarotRandomSeed('single'));
		expect(loadDailySeed('2026-08-11', 'thoth')).not.toBe(s1);
		expect(loadDailySeed('2026-08-11', 'rws')).toBe(s1);
		expect(loadDailySeed('2026-08-12', 'rws')).toBe('');
	});
	test('日志:同日同牌组覆盖;排序;超上限裁最旧', () => {
		let log = [];
		log = appendDailyLog(log, { d: '2026-08-10', deck: 'rws', sid: 'the_fool', rev: false });
		log = appendDailyLog(log, { d: '2026-08-11', deck: 'rws', sid: 'the_sun', rev: false });
		log = appendDailyLog(log, { d: '2026-08-11', deck: 'rws', sid: 'the_moon', rev: true });
		expect(log.length).toBe(2);
		expect(log[1].sid).toBe('the_moon');
		let big = [];
		for(let i = 0; i < 5; i++){ big = appendDailyLog(big, { d: `2026-01-0${i + 1}`, deck: 'rws', sid: 'wands_02', rev: false }, 3); }
		expect(big.length).toBe(3);
		expect(big[0].d).toBe('2026-01-03');
	});
	test('统计:分布/大牌占比/高频/逆位计数;未知 sid 剔除', () => {
		const log = [
			{ d: '1', deck: 'rws', sid: 'the_fool', rev: true },
			{ d: '2', deck: 'rws', sid: 'the_sun', rev: false },
			{ d: '3', deck: 'rws', sid: 'wands_02', rev: false },
			{ d: '4', deck: 'rws', sid: 'wands_02', rev: true },
			{ d: '5', deck: 'rws', sid: 'no_such', rev: false },
		];
		const s = dailyStats(log);
		expect(s.total).toBe(4);
		expect(s.suitCount.major).toBe(2);
		expect(s.suitCount.wands).toBe(2);
		expect(s.majorPct).toBe(50);
		expect(s.top[0]).toEqual({ sid: 'wands_02', name: CORE78.find((c) => c.sid === 'wands_02').name_cn, count: 2 });
		expect(s.reversed).toBe(2);
	});
});
