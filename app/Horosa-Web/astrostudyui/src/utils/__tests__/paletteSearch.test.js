// 搜索框:拼音 / 首字母 / 多词 / 排序 / 用过的靠前 / 直接写时刻
import { pinyinSpan, isPinyinQuery } from '../pinyinMatch';
import { scoreItem, titleHit, groupResults, scopeOfItem, GROUP_MAX_IN_ALL } from '../commands/paletteSearch';
import { listPaletteRecent, notePaletteUse, paletteUseWeight, PALETTE_RECENT_KEY } from '../commands/paletteRecent';
import { parseQuickMoment, fieldsForMoment } from '../commands/quickMoment';

const nav = (id, title, keywords)=>({ id, group: '前往', title, keywords: keywords || '' });
const ITEMS = [nav('nav.ziwei', '紫微斗数'), nav('nav.bazi', '八字'), nav('nav.dunjia', '奇门遁甲', '遁甲 奇門'), nav('nav.relativechart', '合盘', '比较盘 组合盘'), nav('nav.taiyi', '太乙神数')];

describe('拼音', ()=>{
	test('首字母 / 全拼 / 混写 / 末字写一半都中', ()=>{
		expect(pinyinSpan('紫微斗数', 'zwds')).toEqual([0, 4]);
		expect(pinyinSpan('紫微斗数', 'ziweidoushu')).toEqual([0, 4]);
		expect(pinyinSpan('紫微斗数', 'ziwdou')).toEqual([0, 3]);
		expect(pinyinSpan('紫微斗数', 'ziwe')).toEqual([0, 2]);
		expect(pinyinSpan('奇门遁甲', 'dunjia')).toEqual([2, 4]);
		expect(pinyinSpan('紫微斗数', 'xyz')).toBeNull();
	});
	test('只有拉丁字母才当拼音', ()=>{
		expect(isPinyinQuery('zwds')).toBe(true);
		expect(isPinyinQuery('紫微')).toBe(false);
		expect(isPinyinQuery('1990')).toBe(false);
	});
});

describe('匹配与排序', ()=>{
	test('名字一样 < 开头 < 里面有 < 拼音 < 别名;不中 = -1', ()=>{
		expect(scoreItem(ITEMS[1], '八字')).toBe(0);
		expect(scoreItem(ITEMS[0], '紫微')).toBe(1);
		expect(scoreItem(ITEMS[0], '斗数')).toBe(2);
		expect(scoreItem(ITEMS[0], 'zw')).toBe(3);
		expect(scoreItem(ITEMS[3], '比较盘')).toBe(5);
		expect(scoreItem(ITEMS[1], '紫微')).toBe(-1);
		expect(scoreItem(nav('nav.zw', '紫微', '紫微斗数 飞星'), 'zwds')).toBe(5);
	});
	test('空格隔开的每个词都要中', ()=>{
		expect(scoreItem(ITEMS[3], '合盘 比较')).toBeGreaterThan(0);
		expect(scoreItem(ITEMS[3], '合盘 紫微')).toBe(-1);
	});
	test('「全部」里技法排在书前面,单看典籍按匹配排', ()=>{
		const book = { id: 'book:1', group: '典籍', book: true, title: '紫微斗數' };
		const g = groupResults([book, nav('nav.zw', '紫微', '紫微斗数')], { query: 'zwds' });
		expect(g.map((x)=>x.name)).toEqual(['前往', '典籍']);
	});
	test('标金色的几个字', ()=>{
		expect(titleHit('奇门遁甲', '遁甲')).toEqual([2, 4]);
		expect(titleHit('奇门遁甲', 'qm')).toEqual([0, 2]);
		expect(titleHit('合盘', '比较盘')).toBeNull();
	});
	test('用过的靠前;「全部」每组有上限,单看一类不设', ()=>{
		const many = Array.from({ length: 9 }, (_, i)=>nav(`nav.x${i}`, `星盘${i}`));
		const now = Date.now();
		const all = groupResults(many, { query: '星盘', recent: [{ id: 'nav.x7', n: 5, at: now }], now });
		expect(all[0].items[0].id).toBe('nav.x7');
		expect(all[0].items).toHaveLength(GROUP_MAX_IN_ALL);
		expect(all[0].more).toBe(9 - GROUP_MAX_IN_ALL);
		expect(groupResults(many, { query: '星盘', scope: 'nav' })[0].items).toHaveLength(9);
		expect(scopeOfItem({ group: '导出' })).toBe('act');
	});
});

describe('用过什么', ()=>{
	beforeEach(()=>window.localStorage.removeItem(PALETTE_RECENT_KEY));
	test('记次数与先后;坏数据当没有', ()=>{
		notePaletteUse('a', 1000); notePaletteUse('b', 2000); notePaletteUse('a', 3000);
		expect(listPaletteRecent().map((x)=>[x.id, x.n])).toEqual([['a', 2], ['b', 1]]);
		window.localStorage.setItem(PALETTE_RECENT_KEY, '{坏');
		expect(listPaletteRecent()).toEqual([]);
	});
	test('分数在 0–1,越近越高', ()=>{
		const now = Date.now();
		const near = paletteUseWeight({ n: 1, at: now }, now); const far = paletteUseWeight({ n: 1, at: now - 30 * 86400000 }, now);
		expect(near).toBeGreaterThan(far);
		expect(near).toBeLessThanOrEqual(1);
		expect(paletteUseWeight(null)).toBe(0);
	});
});

describe('直接写时刻', ()=>{
	test.each([
		['1990-6-15 下午2点半', '1990-06-15 14:30', true],
		['1990年6月15日 14:30', '1990-06-15 14:30', true],
		['199006151430', '1990-06-15 14:30', true],
		['19900615', '1990-06-15 12:00', false],
		['1990-06-15', '1990-06-15 12:00', false],
	])('%s', (raw, text, given)=>{
		const m = parseQuickMoment(raw);
		expect(m).not.toBeNull();
		expect(m.text).toBe(text);
		expect(m.timeGiven).toBe(given);
	});
	test.each(['紫微', '1990', '八字', '三式合一', '12345678', '1990-13-40', ''])('不是时刻:%s', (raw)=>expect(parseQuickMoment(raw)).toBeNull());
	test('排成新盘:时间换掉、地点与时区沿用页面、cid 与名字不带过去', ()=>{
		const cur = { cid: { value: 'x' }, name: { value: '甲' }, zone: { value: '+09:00' }, lat: { value: '35n41' }, lon: { value: '139e41' }, pos: { value: '東京' }, ad: { value: 1 }, date: { value: null }, time: { value: null } };
		const f = fieldsForMoment(parseQuickMoment('1990-6-15 14:30'), cur, null);
		expect(f.cid.value).toBeNull();
		expect(f.name.value).toBeNull();
		expect(f.date.value.format('YYYY-MM-DD HH:mm')).toBe('1990-06-15 14:30');
		expect(f.time.value).not.toBe(f.date.value);
		expect([f.zone.value, f.lat.value, f.pos.value]).toEqual(['+09:00', '35n41', '東京']);
	});
});
