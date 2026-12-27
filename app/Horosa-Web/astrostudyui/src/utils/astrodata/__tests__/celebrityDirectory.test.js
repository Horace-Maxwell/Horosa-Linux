// 名人录的检索、筛选、计数、排序、职业归类:用现建的小库走完整条路(后台线程那段代码 → 数据源 → 索引)。
import { COUNT, sampleAssets } from './celebritySampleDb.fixture';
import { __setCelebrityStoreForTests, openCelebrityStore } from '../celebrityStore';
import { EVENT_GROUPS, buildPlaces, createCelebrityIndex, eventGroupOf, mentionQuery, queryVariants, searchPeople } from '../celebrityDirectory';
import { OCCUPATION_GROUPS } from '../celebrityOccupations';
import { createPillarIndex, readCelebrityCalibre } from '../celebrityPillars';
import { buildQizhengPalaces, qizhengFrame } from '../celebrityQizheng';

let store;
let index;
const nameOf = (i)=>store.text.name[i];
const names = (list)=>Array.from(list).map(nameOf);
const rowOf = (name)=>store.text.name.indexOf(name);
const pick = (filters, more)=>names(index.select({ filters, ...more })).sort();

beforeAll(async ()=>{
	__setCelebrityStoreForTests(sampleAssets);
	const seen = [];
	store = await openCelebrityStore((p)=>seen.push(p));
	expect(seen.length).toBeGreaterThan(1);
	seen.forEach((p, k)=>expect(p >= (k ? seen[k - 1] : 0) && p <= 1).toBe(true));   // 进度只往前走
	index = createCelebrityIndex(store);
	expect(index.ready('job')).toBe(false);   // 职业、事件、逝世年晚一点到
	index.setDirectory(await store.directory);
	const pillars = createPillarIndex(store.count, store.personAt, readCelebrityCalibre());
	while(pillars.step(null, 50)){ /* 推完 */ }
	expect(index.ready('dayGan')).toBe(false);
	index.setPillars(pillars);
	index.setPalaces(buildQizhengPalaces(store, qizhengFrame({ su28: 0, life: 'asc', body: 'taiyin' })));
}, 60000);
afterAll(()=>__setCelebrityStoreForTests(null));

describe('读库', ()=>{
	test('人数、中文名、没有时刻的人上升留空;再打开是同一份', async ()=>{
		expect(store.count).toBe(COUNT);
		expect(store.text.zh[rowOf('Albert Einstein')]).toBe('阿尔伯特·爱因斯坦');
		expect(store.text.zh[rowOf('Hans Albert Einstein')]).toBe('');   // 没有译名的不把原名当译名
		const n = rowOf('Nigella Lawson');
		expect([store.columns.time[n], store.columns.ascSign[n], Number.isNaN(store.columns.asc[n])]).toEqual([0, 255, true]);
		expect(await openCelebrityStore()).toBe(store);
	});
	test('记录按儒略历写的人:排盘用换好的日期,显示与按生日筛仍照记录', ()=>{
		const n = rowOf('King of England Charles II');
		expect(store.personAt(n).birth).toBe('1630-06-08 12:00:00');
		expect(store.text.birth[n]).toBe('1630-05-29 12:00:00');
		expect(index.birthdayOf(n)).toBe('05-29');
	});
	test('打不开时说明原因,再试一次能重新打开', async ()=>{
		__setCelebrityStoreForTests(async ()=>{ throw new Error('库坏了'); });
		await expect(openCelebrityStore()).rejects.toThrow('库坏了');
		__setCelebrityStoreForTests(sampleAssets);
		expect((await openCelebrityStore()).count).toBe(COUNT);
	});
});

describe('筛选', ()=>{
	test('星座与度数;同时几条是「都要合」', ()=>{
		expect(pick({ sun: { s: 11 } })).toEqual(['Albert Einstein', 'Anna Rossi', 'Billy King', 'Paolo Rossi']);
		expect(pick({ sun: { s: 11, d: 23 } })).toEqual(['Albert Einstein', 'Billy King']);
		expect(pick({ sun: { s: 11 }, gender: 0 })).toEqual(['Anna Rossi']);
		expect(pick({ asc: { s: 0 } }).indexOf('Nigella Lawson')).toBe(-1);
	});
	test('出生年代、某一年、生日、整月、今天、逝世年', ()=>{
		expect(pick({ born: { from: 1870, to: 1879 } })).toEqual(['Albert Einstein']);
		expect(pick({ born: { from: 1950, to: 1950 } })).toEqual(['Anna Rossi', 'Paolo Rossi']);
		expect(pick({ birthday: '03-14' })).toEqual(['Albert Einstein', 'Billy King']);
		expect(pick({ birthday: '02' })).toEqual(['Anna Rossi', 'Paolo Rossi']);
		expect(pick({ died: { from: 1950, to: 1959 } })).toEqual(['Albert Einstein']);
	});
	test('库里没标逝世年的,从简介开头的「生 – 卒」补;头一个年份对不上出生年的不算', ()=>{
		expect(index.deathOf(rowOf('Albert Einstein'))).toBe(1955);
		expect(index.deathOf(rowOf('Philip Hart'))).toBe(1976);
		expect(index.deathOf(rowOf('Hans Albert Einstein'))).toBe(1973);
		expect(index.deathOf(rowOf('Catherine Deneuve'))).toBe(0);
	});
	test('评级、性别', ()=>{
		expect(pick({ rodden: 'A' }).length + pick({ rodden: 'AA' }).length).toBe(COUNT);
		expect(pick({ gender: 0 }).length + pick({ gender: 1 }).length).toBe(COUNT);
	});
	test('四柱:日主、日支、时支;没有时刻的人不进时支与命宫', ()=>{
		const e = rowOf('Albert Einstein');
		const p = index.pillars.at(e);
		expect(index.gzText(p.day)).toBe('丙申');
		expect(pick({ dayGz: p.day })).toContain('Albert Einstein');
		expect(pick({ dayGan: p.day % 10, dayZhi: p.day % 12 })).toEqual(pick({ dayGz: p.day }));
		const n = rowOf('Nigella Lawson');
		const q = index.pillars.at(n);
		expect(pick({ yearZhi: q.year % 12 })).toContain('Nigella Lawson');
		expect(pick({ hourZhi: q.hour % 12 })).not.toContain('Nigella Lawson');
		expect(pick({ zwLife: q.life })).not.toContain('Nigella Lawson');
	});
	test('紫微:按命宫主星、无主星、五行局筛,各档合起来不漏不重', ()=>{
		const timed = COUNT - 1;
		const at = (facet, values)=>index.countBy(index.baseFor(facet, {}), facet, values).reduce((a, b)=>a + b, 0);
		expect(at('zwLife', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])).toBe(timed);
		expect(at('zwJu', [2, 3, 4, 5, 6])).toBe(timed);
		const none = pick({ zwStar: 'none' });
		['紫微', '天机', '太阳', '武曲', '天同', '廉贞', '天府', '太阴', '贪狼', '巨门', '天相', '天梁', '七杀', '破军'].forEach((s)=>pick({ zwStar: s }).forEach((x)=>expect(none).not.toContain(x)));
	});
	test('七政:命主 = 它管的两个宫合起来', ()=>{
		const a = pick({ qzLife: 5 }).concat(pick({ qzLife: 8 })).sort();
		expect(pick({ qzLord: [5, 8] })).toEqual(a);
		expect(pick({ qzLife: 7 })).toContain('Albert Einstein');
	});
	test('还没备好的那一项不挡住别的条件', ()=>{
		const fresh = createCelebrityIndex(store);
		expect(fresh.ready('dayGan')).toBe(false);
		expect(names(fresh.select({ filters: { dayGan: 0, birthday: '03-14' } })).sort()).toEqual(['Albert Einstein', 'Billy King']);
	});
	test('目录里每档的人数:其他条件不变的前提下数,点下去正好这么多人', ()=>{
		const view = { filters: { rodden: 'AA', sun: { s: 11 } } };
		const counts = index.countBy(index.baseFor('sun', view), 'sun', Array.from({ length: 12 }, (_, s)=>({ s })));
		counts.forEach((n, s)=>expect(index.select({ filters: { ...view.filters, sun: { s } } }).length).toBe(n));
	});
});

describe('出生地', ()=>{
	const node = (key)=>{ const p = index.places(); return p.nodes[p.byKey.get(key)]; };
	test('同一座城的两种写法并成一座;同名不同地的分开;市内的区归到城', ()=>{
		const rome = node('Italy/Rome');
		expect([rome.zh, rome.en, rome.aka, rome.count]).toEqual(['罗马', 'Rome', 'Roma', 3]);
		expect(node('United States/New York/Rome (Oneida County)').count).toBe(1);
		expect(node('France/Paris').count).toBe(2);
		expect(pick({ place: 'France/Paris' })).toEqual(['Catherine Deneuve', 'Émile Zola']);
		expect(pick({ place: index.placeKeyOf(rowOf('Anna Rossi')) })).toEqual(['Anna Rossi', 'Paolo Rossi', 'Roma Callas']);
	});
	test('美、英分州省,上一级包含下一级;不认识的地方一个都不给', ()=>{
		expect(node('United States').count).toBe(3);
		expect(pick({ place: 'United Kingdom/England' })).toEqual(['King of England Charles II', 'Nigella Lawson']);
		expect(pick({ place: 'United Kingdom' })).toEqual(pick({ place: 'United Kingdom/England' }));
		expect(pick({ place: '没有这个地方' })).toEqual([]);
	});
	test('译名相同但离得远的两座城不并', ()=>{
		const p = buildPlaces({ pos: ['Tyler, Texas', 'Taylor, Texas'], posZh: ['泰勒, 得克萨斯州', '泰勒, 得克萨斯州'], gpsLat: [32.35, 30.57], gpsLon: [-95.3, -97.4] });
		expect(p.nodes.filter((n)=>n.level === 2).map((n)=>n.en)).toEqual(['Tyler', 'Taylor']);
	});
});

describe('职业与事件', ()=>{
	const lead = (name)=>{ const o = index.leadOf(rowOf(name)); return o ? o.zh : null; };
	test('本行取简介第一句最先说到的', ()=>{
		expect(lead('Albert Einstein')).toBe('物理学家');
		expect(lead('Giuseppe Verdi')).toBe('作曲家');
		expect(lead('John F. Kennedy')).toBe('政治人物');
		expect(lead('Émile Zola')).toBe('小说家');
		expect(lead('King of England Charles II')).toBe('国王');
		expect(lead('New Yorker Rome')).toBe(null);
	});
	test('「律师、政治人物」并提的叫政治人物,按律师也仍找得到', ()=>{
		expect(lead('Philip Hart')).toBe('政治人物');
		expect(pick({ job: 'lawyer' })).toEqual(['Philip Hart']);
		expect(pick({ job: 'politician' })).toContain('Philip Hart');
	});
	test('「某某的丈夫 / 儿子」后面说的是别人;国名姓氏不当职业;澳大利亚的 football player 不算足球', ()=>{
		expect(lead('Paolo Rossi')).toBe(null);
		expect(lead('Hans Albert Einstein')).toBe('工程师');
		expect(index.occupationsOf(rowOf('Hans Albert Einstein')).some((o)=>o.zh === '科学家')).toBe(false);
		expect(index.occupationsOf(rowOf('Billy King')).some((o)=>/王室/.test(o.zh))).toBe(false);
	});
	test('一人可以在几类里;整类 = 类里任何一种', ()=>{
		const g = OCCUPATION_GROUPS.findIndex((x)=>x.items.some((o)=>o.key === index.leadOf(rowOf('Émile Zola')).key));
		const whole = pick({ job: { group: g } });
		expect(whole).toContain('Émile Zola');
		OCCUPATION_GROUPS[g].items.forEach((o)=>pick({ job: o.key }).forEach((x)=>expect(whole).toContain(x)));
		expect(index.occupationsOf(rowOf('Roma Callas')).length).toBeGreaterThanOrEqual(2);
	});
	test('生平事件按大类与细目筛;每一种写法都有归处', ()=>{
		const at = (key)=>EVENT_GROUPS.findIndex((g)=>g.key === key);
		expect(pick({ event: { group: at('work') } })).toEqual(['Albert Einstein', 'Marie Curie']);
		expect(pick({ event: { group: at('love'), type: 'Relationship : Marriage' } })).toEqual(['Albert Einstein']);
		expect(pick({ event: { group: at('death') } })).toEqual(['Albert Einstein', 'John F. Kennedy']);
		expect(EVENT_GROUPS[eventGroupOf('Death of Mother')].key).toBe('mourning');
		expect(EVENT_GROUPS[eventGroupOf('没见过的写法')].key).toBe('misc');
	});
});

describe('检索', ()=>{
	const search = (q, more)=>{ const hits = searchPeople(store, index, { variants: [q], ...more }); return names(index.select({ hits, sort: 'match' })); };
	test('名字(中外文)、索引名、地点、职业都找得到;更切题的在前', ()=>{
		expect(search('einstein')[0]).toBe('Albert Einstein');
		expect(search('爱因斯坦')).toEqual(['Albert Einstein']);
		expect(search('Curie, Marie')).toEqual(['Marie Curie']);
		expect(search('华沙')).toEqual(['Marie Curie']);
		expect(search('物理学家').sort()).toEqual(['Albert Einstein', 'Marie Curie']);
		expect(search('Rome')[0]).not.toBe('Roma Callas');
	});
	test('范围与对法', ()=>{
		expect(search('Rome', { scope: 'place' }).sort()).toEqual(['New Yorker Rome', 'Paolo Rossi', 'Roma Callas']);
		expect(search('Rome', { scope: 'name' })).toEqual(['New Yorker Rome']);
		expect(search('Einstein', { scope: 'title', mode: 'prefix' }).sort()).toEqual(['Albert Einstein', 'Hans Albert Einstein']);
		expect(search('Einstein, Albert', { scope: 'title', mode: 'exact' })).toEqual(['Albert Einstein']);
		expect(search('Einstein', { scope: 'title', mode: 'exact' })).toEqual([]);
		expect(search('  ')).toEqual([]);
	});
	test('简介里提到的去库里找;检索与条件可以叠加', async ()=>{
		const ids = await store.mention(mentionQuery(['相对论'], 'contains'), ['summary_zh', 'wiki_summary']);
		expect(names(Array.from(ids).map((id)=>store.rowOfId().get(id)))).toEqual(['Albert Einstein']);
		expect(mentionQuery(['a', ''], 'prefix')).toEqual(['a%']);
		const hits = searchPeople(store, index, { variants: ['Rossi'] });
		expect(names(index.select({ hits, filters: { gender: 0 }, sort: 'match' }))).toEqual(['Anna Rossi']);
	});
	test('繁体写法也带上简体去找', async ()=>{
		const v = await queryVariants('愛因斯坦');
		expect(v[0]).toBe('愛因斯坦');
		expect(v).toContain('爱因斯坦');
		expect(await queryVariants('  ')).toEqual([]);
	});
});

test('排序:资料最多 / 姓名 / 生年早晚', ()=>{
	expect(names(index.select({ sort: 'older' }))[0]).toBe('King of England Charles II');
	expect(names(index.select({ sort: 'younger' }))[0]).toBe('New Yorker Rome');
	expect(names(index.select({ sort: 'rich' }))[0]).toBe('Albert Einstein');
	expect(names(index.select({ sort: 'name' }))[0]).toBe('Roma Callas');
});
