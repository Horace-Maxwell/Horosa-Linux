// 条文库:每一本都载得到、号码找得到、按类按刻翻得出来;大字断行不改字。
import { filterEntries, indexByNo, librariesFor, LIBRARY_OF, loadSource, locateNo, sourceOf } from '../verseLibrary';
import { catsOf, verseLines, verseWeight } from '../verseText';

const BOOKS = Array.from(new Set(Object.keys(LIBRARY_OF).reduce((a, k)=>a.concat(LIBRARY_OF[k]), [])));

describe('每一本条文库', ()=>{
	const COUNT = { shaozi: 6144, tieban: 12000, tiebanPalace: 6208, beiji: 2341, nanji: 246, chunzi: 4574, canping: 1170, heluo: 896 };
	test.each(BOOKS.map((b)=>[b]))('%s:载得到,每条有号有文,编号不重', async (key)=>{
		const list = await loadSource(key);
		if(COUNT[key]){ expect(list).toHaveLength(COUNT[key]); }
		expect(list.length).toBeGreaterThan(200);
		expect(list.filter((e)=>!e.id || !e.no || !`${e.text}`.trim())).toEqual([]);
		expect(new Set(list.map((e)=>e.id)).size).toBe(list.length);
		const cats = sourceOf(key).cats.map((c)=>c.key);
		cats.forEach((c)=>expect([key, c, filterEntries(list, { cat: c }).length > 0]).toEqual([key, c, true]));
	});

	test('每一门都知道自己有哪几本;只推号码的三派没有', ()=>{
		expect(librariesFor('tieban')).toEqual(['tieban', 'tiebanPalace']);
		expect(librariesFor('zhengchuan', 'shaozi')).toEqual(['shaozi']);
		['dading', 'liuqin', 'xinyi'].forEach((s)=>expect(librariesFor('zhengchuan', s)).toEqual([]));
	});

	test('按号翻:有就停在那条,没有就停在后面最近的一条;同号两条的按 id 认', async ()=>{
		const list = await loadSource('shaozi');
		expect(list[locateNo(list, '10111')].no).toBe('10111');
		expect(Number(list[locateNo(list, '1119')].no)).toBeGreaterThan(1119);
		const cp = await loadSource('canping');
		const second = cp.findIndex((e, i)=>i && e.no === cp[i - 1].no);
		expect(locateNo(cp, cp[second].no, cp[second].id)).toBe(second);
	});

	test('按字搜:几个词都要有,同一个词的几种写法认一种就算', async ()=>{
		const list = await loadSource('shaozi');
		const a = filterEntries(list, { words: [['卯时', '卯時'], ['初刻']] });
		expect(a.length).toBeGreaterThan(0);
		a.forEach((e)=>{ expect(e.text).toMatch(/卯[时時]/); expect(e.text).toContain('初刻'); });
		expect(filterEntries(list, { words: [['没有这几个字的条文']] })).toEqual([]);
		filterEntries(list, { ke: 3 }).slice(0, 50).forEach((e)=>expect(e.text).toContain('三刻'));
	});

	test('按号取原文:同号取第一条', ()=>{
		expect(indexByNo([{ no: '1', text: 'a' }, { no: '1', text: 'b' }])['1'].text).toBe('a');
	});
});

describe('条文正文', ()=>{
	const bare = (s)=>s.replace(/[\s*，。；！？,;!?]/g, '');
	test('断行只分行,一个字不多不少', async ()=>{
		for(const key of BOOKS){
			const list = await loadSource(key);   // eslint-disable-line no-await-in-loop
			const bad = list.filter((e, i)=>i % 7 === 0 && bare(verseLines(e.text).join('')) !== bare(e.text)).map((e)=>e.id);
			expect([key, bad]).toEqual([key, []]);
		}
	});
	test('空格分句、句读分句、单句', ()=>{
		expect(verseLines('子時初刻弟兄稀 妻非趙姓必分離')).toHaveLength(2);
		expect(verseLines('巫山千里遠，欲聽鳥聲音。')).toEqual(['巫山千里遠，', '欲聽鳥聲音。']);
		expect(verseLines('性急不容多好勝')).toEqual(['性急不容多好勝']);
		expect(verseWeight('巫山千里遠，欲聽鳥聲音。')).toBe(10);
		expect(verseLines('')).toEqual([]);
	});
	test('归类简繁都认,一条可以归几类', ()=>{
		expect(catsOf('父屬鼠母屬馬')).toContain('parents');
		expect(catsOf('兄弟四人')).toEqual(expect.arrayContaining(['siblings']));
		expect(catsOf('财源滚滚')).toEqual(catsOf('財源滾滾'));
	});
});
