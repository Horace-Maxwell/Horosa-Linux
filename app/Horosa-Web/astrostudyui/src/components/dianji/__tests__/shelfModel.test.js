// 书架的纯计算:作者行、原地筛与命中处、书目排序、句读短说法、长地址断行点、上架排位、方向键、题签字号档、「从这里开始」
import { byLine, dynastyShort, matchesTitleQuery, splitTitleHit, sortShelfBooks, readingShort, urlSegments, completenessTone, hiddenTableCols, packShelves, moveOnShelf, slipLayout, slipNote, coverAuthor, clothOf, daysAgo } from '../shelf/shelfModel';
import { titleLines, titleChunks } from '../shelf/titleLines';
import { dockOf, LIST_KEEP_W } from '../shelf/bookDock';
import { STARTERS, FIRST_STARTERS, startersFor } from '../shelf/starters';

const B = [
	{ id: 'a', title: '滴天髓', author: '舊題京圖撰', dynasty: '明清傳本;具体刊刻年代待据扉页和版心核验', completeness: 'complete', charCount: 16000, chapterCount: 2 },
	{ id: 'b', title: '三命通會', author: '萬民英', dynasty: '明', completeness: 'partial', charCount: 510000, chapterCount: 12 },
	{ id: 'c', title: '卜筮全書', author: '', dynasty: '', completeness: 'scan-only', layout: 'scan', scanPages: 752, chapterCount: 9 },
	{ id: 'd', title: '卜筮正宗', author: '王洪緒', dynasty: '清', completeness: 'fragment', charCount: 3000, chapterCount: 1 },
];
const ids = (list)=>list.map((b)=>b.id);

describe('作者行', ()=>{
	test('朝代带一整句考订的:卡上只写分号前半句,来历里写全', ()=>{
		expect(dynastyShort(B[0].dynasty)).toBe('明清傳本');
		expect(byLine(B[0])).toBe('明清傳本 · 舊題京圖撰');
		expect(byLine(B[0], true)).toBe(`${B[0].dynasty} · 舊題京圖撰`);
		expect(byLine(B[2])).toBe('佚名');
	});
});

describe('原地筛与命中处', ()=>{
	test('书名、作者都认;空词不筛', ()=>{
		expect(matchesTitleQuery(B[1], '三命')).toBe(true);
		expect(matchesTitleQuery(B[1], '萬民')).toBe(true);
		expect(matchesTitleQuery(B[1], '滴天')).toBe(false);
		expect(matchesTitleQuery(B[1], '  ')).toBe(true);
		expect(matchesTitleQuery(B[1], '通會萬')).toBe(false);   // 书名与作者之间不连成一串
	});
	test('命中处切成三段;找不到 / 空词整段原样;扩展区汉字按字算', ()=>{
		expect(splitTitleHit('三命通會', '通會')).toEqual([{ text: '三命', hit: false }, { text: '通會', hit: true }]);
		expect(splitTitleHit('三命通會', '滴')).toEqual([{ text: '三命通會', hit: false }]);
		expect(splitTitleHit('三命通會', '')).toEqual([{ text: '三命通會', hit: false }]);
		expect(splitTitleHit('\u{20000}命理', '命')).toEqual([{ text: '\u{20000}', hit: false }, { text: '命', hit: true }, { text: '理', hit: false }]);
	});
});

describe('书目表排序', ()=>{
	test('书库次序 = 原样;倒序反过来', ()=>{
		expect(ids(sortShelfBooks(B, 'cat', 'asc'))).toEqual(['a', 'b', 'c', 'd']);
		expect(ids(sortShelfBooks(B, 'cat', 'desc'))).toEqual(['d', 'c', 'b', 'a']);
	});
	test('🔴 字数:影印本没有字数,顺序倒序都排在最后', ()=>{
		expect(ids(sortShelfBooks(B, 'chars', 'asc'))).toEqual(['d', 'a', 'b', 'c']);
		expect(ids(sortShelfBooks(B, 'chars', 'desc'))).toEqual(['b', 'a', 'd', 'c']);
	});
	test('卷数 / 完整程度 / 作者(拼音,佚名照「佚」排);不认识的键按书库次序', ()=>{
		expect(ids(sortShelfBooks(B, 'vol', 'desc'))).toEqual(['b', 'c', 'a', 'd']);
		expect(ids(sortShelfBooks(B, 'comp', 'asc'))).toEqual(['a', 'b', 'd', 'c']);
		expect(ids(sortShelfBooks(B, 'author', 'asc'))).toEqual(['a', 'b', 'd', 'c']);
		expect(ids(sortShelfBooks(B, 'nope', 'asc'))).toEqual(['a', 'b', 'c', 'd']);
		expect(sortShelfBooks(B, 'title', 'asc')).not.toBe(B);   // 不改原数组
	});
});

describe('来历抽屉', ()=>{
	test('句读短说法与提醒级别;没登记的按要留意', ()=>{
		expect(readingShort('source-punctuation-reflowed')).toEqual({ label: '来源自带', tone: 'good' });
		expect(readingShort('machine-punctuated-initial')).toEqual({ label: '机器初步', tone: 'warn' });
		expect(readingShort('scan-only')).toEqual({ label: '无文字', tone: 'info' });
		expect(readingShort('')).toEqual({ label: '未登记', tone: 'warn' });
		expect(completenessTone('partial')).toBe('warn');
		expect(completenessTone('???')).toBe('info');
	});
	test('🔴 长地址只在「/」后断行;短段整段不拆,过长的段才允许逐字断', ()=>{
		const segs = urlSegments('https://example.org/wiki/卜筮全書/abcdefghijklmnopqrstuvwxyz0123');
		expect(segs.map((s)=>s.text).join('')).toBe('https://example.org/wiki/卜筮全書/abcdefghijklmnopqrstuvwxyz0123');
		expect(segs.map((s)=>s.keep)).toEqual([true, true, true, true, true, false]);
		expect(urlSegments('')).toEqual([{ text: '', keep: true }]);
	});
});

test('书目表窄了收列:先收门类 / 卷数,再窄只留书名与作者;正按哪一列排那一列不收(门类除外:组名已写明)', ()=>{
	expect(hiddenTableCols('', 'chars')).toEqual([]);
	expect(hiddenTableCols('tight', 'cat')).toEqual(['cat', 'vol']);
	expect(hiddenTableCols('tight', 'vol')).toEqual(['cat']);
	expect(hiddenTableCols('tighter', 'chars')).toEqual(['cat', 'vol', 'comp', 'era']);
	expect(hiddenTableCols('tighter', 'comp')).toEqual(['cat', 'vol', 'chars', 'era']);
	expect(hiddenTableCols('tighter', 'title')).toEqual(['cat', 'vol', 'comp', 'chars', 'era']);
});

describe('上架', ()=>{
	const g = (name, n)=>({ name, books: Array.from({ length: n }, (_, i)=>({ id: `${name}${i}` })) });
	test('🔴 放得进同一层剩下位置的门类并排(空得出一格就空一格),放不下另起一层;一门超过一层接着往下排', ()=>{
		const p = packShelves([g('甲', 5), g('乙', 2), g('丙', 3), g('丁', 11), g('戊', 4)], 8);
		expect(p.groups.map((x)=>[x.name, x.line, x.col])).toEqual([['甲', 0, 0], ['乙', 0, 6], ['丙', 1, 0], ['丁', 2, 0], ['戊', 3, 4]]);
		expect(p.lines).toBe(4);
		expect(p.flat).toHaveLength(25);
		expect(p.groups[3].cells[8]).toEqual({ id: '丁8', line: 3, col: 0 });
		// 门类名可以占到同一层下一门之前
		expect(p.groups[0].span).toBe(6);
		expect(p.groups[2].span).toBe(8);
	});
	test('刚好排满一层:下一门从新的一层起;空门类跳过;一格都不撞', ()=>{
		const p = packShelves([g('甲', 4), g('空', 0), g('乙', 1), g('丙', 3)], 4);
		expect(p.groups.map((x)=>[x.name, x.line, x.col])).toEqual([['甲', 0, 0], ['乙', 1, 0], ['丙', 1, 1]]);
		const spots = p.flat.map((c)=>`${c.line}:${c.col}`);
		expect(new Set(spots).size).toBe(spots.length);
		expect(packShelves([], 8)).toEqual({ groups: [], lines: 0, flat: [] });
	});
	test('方向键:左右前后一本,上下去上下一层最近的那本;到头不动', ()=>{
		const { flat } = packShelves([g('甲', 5), g('乙', 2), g('丙', 3)], 8);
		expect(moveOnShelf(flat, '甲0', 'ArrowRight')).toBe('甲1');
		expect(moveOnShelf(flat, '甲4', 'ArrowRight')).toBe('乙0');
		expect(moveOnShelf(flat, '甲0', 'ArrowLeft')).toBe('');
		expect(moveOnShelf(flat, '乙1', 'ArrowDown')).toBe('丙2');
		expect(moveOnShelf(flat, '丙1', 'ArrowUp')).toBe('甲1');
		expect(moveOnShelf(flat, '丙1', 'ArrowDown')).toBe('');
		expect(moveOnShelf(flat, '甲2', 'End')).toBe('丙2');
		expect(moveOnShelf(flat, '没有', 'ArrowRight')).toBe('');
		expect(moveOnShelf(flat, '甲2', 'a')).toBe('');
	});
});

describe('题签与开场', ()=>{
	test('🔴 书名横写:四字以内一行,再长按词断行 —— 不拆词、没有一个字的孤行、一行至多五字;间隔号落在行末不写', ()=>{
		expect(titleLines('葬書')).toEqual(['葬書']);
		expect(titleLines('三命通會')).toEqual(['三命通會']);
		expect(titleLines('三命指迷賦')).toEqual(['三命', '指迷賦']);
		expect(titleLines('奇門遁甲統宗')).toEqual(['奇門遁甲', '統宗']);
		expect(titleLines('珞琭子三命消息賦注')).toEqual(['珞琭子', '三命消息', '賦注']);
		expect(titleLines('陽宅三要·地理五訣')).toEqual(['陽宅三要', '地理五訣']);
		expect(titleLines('新鍥纂集諸家全書大成斷易天機')).toEqual(['新鍥纂集', '諸家全書', '大成', '斷易天機']);
		// 词表里没有的书名(自己加的书)也照这几条
		['紫微斗数讲义', '子平真诠评注今译', '某先生六壬笔记选', '学易随笔二编续'].forEach((t)=>{
			const lines = titleLines(t);
			expect(lines.join('')).toBe(t);
			lines.forEach((ln)=>{ expect(Array.from(ln).length).toBeGreaterThan(1); expect(Array.from(ln).length).toBeLessThanOrEqual(5); });
		});
	});
	test('大字标题的断行机会只在词与词之间;西文与数字整段不切;拼回去还是原书名', ()=>{
		expect(titleChunks('新鍥纂集諸家全書大成斷易天機')).toEqual(['新鍥纂集', '諸家全書', '大成', '斷易天機']);
		expect(titleChunks('陽宅三要·地理五訣')).toEqual(['陽宅三要·', '地理五訣']);
		expect(titleChunks('Hellenistic Astrology 八字')).toEqual(['Hellenistic Astrology ', '八字']);
		['三命通會', '', '《易》學 2024 笔记'].forEach((t)=>expect(titleChunks(t).join('')).toBe(t));
	});
	test('题签的字号档按行数定;检索词跨行也整段标亮;夹西文或特别长的书名整串交给版面折行', ()=>{
		expect(slipLayout('葬書').size).toBe('n2');
		expect(slipLayout('滴天髓').size).toBe('n3');
		expect(slipLayout('三命通會').size).toBe('r2');
		expect(slipLayout('五星捉脈與金剛鑽圖訣').size).toBe('r3');
		expect(slipLayout('大慈好生九天衛房聖母元君靈應寶籤').size).toBe('r4');
		const lay = slipLayout('陽宅三要·地理五訣', '三要·地理');
		expect(lay.rows.map((r)=>r.map((x)=>(x.hit ? `[${x.text}]` : x.text)).join(''))).toEqual(['陽宅[三要]', '[地理]五訣']);
		const free = slipLayout('Hellenistic Astrology 讲义', '');
		expect(free.free).toBe(true);
		expect(free.rows).toEqual([[{ text: 'Hellenistic Astrology 讲义', hit: false }]]);
	});
	test('书名下的小字注只取第一句,书名号后折行,太长的不写;封面底下只写放得下的人名', ()=>{
		expect(slipNote('河潞武子齡校本')).toEqual(['河潞武子齡校本']);
		expect(slipNote('《古今圖書集成》輯錄本，附相兒經、人相篇')).toEqual(['《古今圖書集成》', '輯錄本']);
		expect(slipNote('一二三四五六七八九十一二三四五')).toBe(null);
		expect(slipNote('')).toBe(null);
		expect(coverAuthor('萬民英')).toBe('萬民英');
		expect(coverAuthor('余春臺 輯')).toBe('余春臺輯');
		['佚名', '不著撰者', '各版本题署不一', '诸家舊題汇编', '传统著录陳公獻撰', '《葬經》舊題郭璞；《青囊奧旨》舊題楊筠松', ''].forEach((a)=>expect(coverAuthor(a)).toBe(''));
	});
	test('🔴 右栏与书架并排:书架至少留得下三本;真的留不下了才盖住整块', ()=>{
		[1780, 1387, 1080, LIST_KEEP_W + 360].forEach((w)=>{
			const d = dockOf(w);
			expect(d.over).toBe(false);
			expect(w - d.side).toBeGreaterThanOrEqual(LIST_KEEP_W);
			expect(d.side).toBeGreaterThanOrEqual(360);
		});
		expect(dockOf(LIST_KEEP_W + 359).over).toBe(true);
		expect(dockOf(0).over).toBe(false);   // 还没量到
	});
	test('布色按门类归组;不认识的门类用素色', ()=>{
		expect(clothOf('八字')).toBe('ming');
		expect(clothOf('大六壬')).toBe('shi');
		expect(clothOf('术数总论')).toBe('plain');
		expect(clothOf('')).toBe('plain');
	});
	test('「N 天前读过」按本机日历日算:昨晚与今早差一天', ()=>{
		const at = (d, h)=>new Date(2026, 4, d, h).getTime();
		expect(daysAgo(at(10, 9), at(10, 23))).toBe(0);
		expect(daysAgo(at(9, 23), at(10, 1))).toBe(1);
		expect(daysAgo(at(1, 12), at(10, 12))).toBe(9);
		expect(daysAgo(0, at(10, 12))).toBe(-1);
	});
	test('🔴 「从这里开始」:每门至多一本、一门不重复;门类页给那一门的,总书架给三本;读过的、书库里没有的不列', ()=>{
		expect(new Set(STARTERS.map((s)=>s.category)).size).toBe(STARTERS.length);
		FIRST_STARTERS.forEach((id)=>{ expect(STARTERS.some((s)=>s.id === id)).toBe(true); });
		const books = STARTERS.map((s)=>({ id: s.id, category: s.category }));
		expect(startersFor(books, '', []).map((x)=>x.book.id)).toEqual(FIRST_STARTERS);
		expect(startersFor(books, '', ['yuanhai-ziping']).map((x)=>x.book.id)).toEqual(['wuxing-dayi', 'huangjin-ce']);
		expect(startersFor(books, '堪舆', []).map((x)=>x.book.id)).toEqual(['kr3g0020']);
		expect(startersFor([], '堪舆', [])).toEqual([]);
	});
});
