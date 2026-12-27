// 提问台的几块地基:选项表(每项过得了内核、编号不重、搜得到)、且 / 或 / 不是的读写、差别排序的统计、线索的记法。
import * as K from '../../../../headless/verifyKernel';
import { draftFromQuote, COND_NAME, RESULT_NAME } from '../../../utils/verify/claimDraft';
import { genderIs, bornFrom, bornBefore, occupation, baziGod, eventSpec } from '../../../utils/verify/claimCatalog';
import { COND_TREE, RESULT_TREE, COND_OPTIONS, RESULT_OPTIONS, itemsOfTree, optionOfSpec, searchOptions } from '../verifyOptions';
import { readGroup, writeGroup, titleOf, wordsOf, changesOf, withClue, clueStatus } from '../verifyGroup';
import { fisherTwoSided, bhAdjust, crossTable, combineBits, rankOptions, sortRows, MIN_SIDE, poolOf, loadPeople, clearPools } from '../verifyExplore';
import * as MyCharts from '../../../utils/verify/myCharts';
import { libraryOf } from '../verifyShares';
import { notText } from '../VerifySentence';

const claimOf = (cond, result, st)=>{ const c = draftFromQuote({}); c.define = { [COND_NAME]: cond, [RESULT_NAME]: result }; if(st){ c.statements = [st]; } return c; };

describe('选项表', ()=>{
	test('🔴 每一项的判据都过得了内核;同一边编号不重;写进命题以后认得回来是哪一项', ()=>{
		[COND_OPTIONS, RESULT_OPTIONS].forEach((list, i)=>{
			expect(new Set(list.map((o)=>o.id)).size).toBe(list.length);
			list.forEach((o)=>{ expect(()=>K.compilePredicate(o.spec, {})).not.toThrow(); expect(o.text).toBeTruthy(); });
			const lost = list.filter((o)=>!o.house && !optionOfSpec(JSON.parse(JSON.stringify(o.spec)), i ? 'result' : 'cond'));
			expect(lost.map((o)=>o.id)).toEqual([]);
		});
	});
	test('每个分类都有东西;搜得到中文、拼音首字母、英文', ()=>{
		[COND_TREE, RESULT_TREE].forEach((t)=>t.forEach((g)=>g.cats.forEach((c)=>{ expect(c.groups.length).toBeGreaterThan(0); c.groups.forEach((x)=>expect(x.items.length).toBeGreaterThan(0)); })));
		const cond = itemsOfTree(COND_TREE); const result = itemsOfTree(RESULT_TREE);
		expect(searchOptions(cond, '伤官').length).toBeGreaterThan(0);
		expect(searchOptions(cond, 'shangguan').length + searchOptions(cond, 'sg').length).toBeGreaterThan(0);
		expect(searchOptions(result, '演员')[0].text).toContain('演员');
		expect(searchOptions(result, 'actor').some((o)=>/演员/.test(o.text))).toBe(true);
		expect(searchOptions(cond, '绝没有这个词')).toEqual([]);
	});
	test('库里人数:资料与事件是逐人数的,占比 = 人数 ÷ 有出生时刻的人;结果那边的资料用同一份数', ()=>{
		const o = RESULT_OPTIONS.find((x)=>/^event\./.test(x.id)); const l = libraryOf(o.id, false);
		expect(l.approx).toBe(false); expect(l.n).toBeGreaterThan(0); expect(l.share).toBeLessThan(1);
		expect(libraryOf('没有这一项', false)).toBe(null);
	});
});

describe('且 / 或 / 不是', ()=>{
	const stAssoc = { id: 's1', kind: 'association', feature: COND_NAME, label: RESULT_NAME, alternative: 'greater', alpha: '0.01' };
	test('一条照旧写成一个判据,命题与早先的写法一字不差', ()=>{
		const c = claimOf(genderIs('female'), occupation('actor'), stAssoc);
		const g = readGroup(c, 'cond');
		expect(g.parts.length).toBe(1);
		expect(JSON.stringify(writeGroup(c, 'cond', g))).toBe(JSON.stringify(c));
	});
	test('🔴 多条写进去读出来一样;内核判的与三值逻辑一致;删到一条又回到原样', ()=>{
		const base = claimOf(genderIs('female'), occupation('actor'), stAssoc);
		const parts = [{ name: '', spec: genderIs('female'), neg: false }, { name: '', spec: bornFrom(1920), neg: true }];
		['all', 'any'].forEach((join)=>{
			const c = writeGroup(base, 'cond', { ...readGroup(base, 'cond'), join, parts });
			expect(()=>K.compileClaim(c)).not.toThrow();
			const g = readGroup(c, 'cond');
			expect([g.join, g.parts.map((p)=>[p.neg, p.spec])]).toEqual([join, parts.map((p)=>[p.neg, p.spec])]);
			const test = K.compilePredicate(c.define[COND_NAME], c.define).test;
			const people = [{ gender: 'female', birthYear: 1900 }, { gender: 'female', birthYear: 1950 }, { gender: 'male', birthYear: 1900 }, { gender: 'male', birthYear: 1950 }].map((fields)=>({ fields, events: [], results: {} }));
			const one = parts.map((p)=>{ const t = K.compilePredicate(p.spec, {}).test; return { neg: p.neg, bits: Uint8Array.from(people.map((x)=>{ const v = t(x); return v === true ? 1 : (v === false ? 0 : 2); })) }; });
			const got = Array.from(combineBits(one, join, people.length)).map((x)=>(x === 2 ? null : x === 1));
			expect(got).toEqual(people.map((x)=>test(x)));
		});
		const two = writeGroup(base, 'cond', { ...readGroup(base, 'cond'), join: 'all', parts });
		const back = writeGroup(two, 'cond', { ...readGroup(two, 'cond'), parts: readGroup(two, 'cond').parts.slice(0, 1) });
		expect(back.define).toEqual(base.define);
	});
	test('断语名、结果里的说法、改了什么:多条时逐条写得出来', ()=>{
		const base = claimOf(baziGod('any', '伤'), eventSpec('^Relationship : Marriage$'), stAssoc);
		const two = writeGroup(base, 'cond', { ...readGroup(base, 'cond'), join: 'all', parts: [{ name: '', spec: baziGod('any', '伤'), neg: false }, { name: '', spec: genderIs('female'), neg: true }] });
		expect(titleOf(two, [])).toContain('四柱里有伤官 且 不是「女性」');
		expect(wordsOf(two, [])).toBeTruthy();
		expect(changesOf(base, two, []).join('')).toContain('条件');
		expect(notText('四柱里有伤官')).toBe('四柱里没有伤官');
		expect(notText('火星在白羊座')).toBe('火星不在白羊座');
		expect(notText('命宫没有主星')).toBe('命宫有主星');
		expect(notText('演员', 'noun')).toBe('不是演员');
	});
});

describe('差别最大', ()=>{
	test('🔴 费希尔双侧 p 与内核的精确分数一致', ()=>{
		[[8, 2, 1, 5], [20, 80, 10, 90], [3, 97, 0, 100], [41, 99, 82, 495], [5, 5, 5, 5]].forEach(([a, b, c, d])=>{
			const x = K.fisherExact(a, b, c, d, 'two-sided');
			const want = Number((x.num * 10n ** 15n) / x.den) / 1e15;
			expect(Math.abs(fisherTwoSided(a, b, c, d) - want)).toBeLessThan(1e-9);
		});
		expect(fisherTwoSided(8, 2, 1, 5)).toBeCloseTo(0.034965, 5);
	});
	test('错误发现率校正:次序不变、不小于原 p、不超过 1', ()=>{
		const p = [0.01, 0.04, 0.03, 0.005]; const q = bhAdjust(p);
		expect(q.map((x)=>Number(x.toFixed(4)))).toEqual([0.02, 0.04, 0.04, 0.02]);
	});
	test('人太少的不比;男 / 女、某年以前 / 以后这种正反一对只留一项;判不出的人不算', ()=>{
		const n = 40; const bits = { a: new Uint8Array(n), b: new Uint8Array(n), c: new Uint8Array(n), fixed: new Uint8Array(n) };
		for(let i = 0; i < n; i += 1){ bits.fixed[i] = i % 2; bits.a[i] = i < 20 ? 1 : 0; bits.b[i] = i < 20 ? 0 : 1; bits.c[i] = i < 2 ? 1 : 0; }
		const opt = (id, spec)=>({ id, spec, field: 'g', tech: '', text: id });
		const out = rankOptions({ options: [opt('a'), opt('b'), opt('c')], bitsOf: (id)=>bits[id], fixed: bits.fixed, role: 'cond', n });
		expect(out.rows.map((r)=>r.opt.id)).toEqual(['a']);
		expect(out.few).toBe(1);
		expect(MIN_SIDE).toBeGreaterThan(1);
		bits.fixed[0] = 2;
		expect(crossTable(bits.a, bits.fixed, n).reduce((x, y)=>x + y, 0)).toBe(n - 1);
		expect(sortRows([{ diff: 0.1, p: 0.5 }, { diff: -0.3, p: 0.9 }], 'diff')[0].diff).toBe(-0.3);
		expect(sortRows([{ diff: 0.1, p: 0.5 }, { diff: -0.3, p: 0.9 }], 'q')[0].p).toBe(0.5);
	});
	test('🔴 线索:记在命题里、不改别的说明;换了一批人 = 换批验,还在那批里 = 事后', ()=>{
		const c = { ...claimOf(genderIs('female'), occupation('actor')), description: '自己写的说明', cases: { celebrities: { rodden: ['AA'], withTime: true }, limit: 300 } };
		expect(clueStatus(c).state).toBe('none');
		const w = withClue(c, 'cond', { mine: false, n: 300, level: 'AA', from: 1, to: 300, compared: 221, q: '0.031' });
		expect(w.description).toContain('自己写的说明');
		expect(clueStatus(w).state).toBe('same');
		expect(clueStatus({ ...w, cases: { ...w.cases, offset: 300 } }).state).toBe('fresh');
		expect(clueStatus(w).clues[0].compared).toBe(221);
		expect(withClue(w, 'cond', null).description).toBe('自己写的说明');
		expect(()=>K.compileClaim(w)).not.toThrow();
	});
	test('出生年两边都是同一个字段的不互比', ()=>{ expect(optionOfSpec(bornBefore(1920), 'cond').field).toBe(optionOfSpec(bornFrom(1920), 'cond').field); });
});

describe('我的命盘那一批人', ()=>{
	afterEach(()=>{ jest.restoreAllMocks(); clearPools(); });
	test('🔴 命盘、人生事件、实况改过以后再数:名单重读,旧的统计作废;没改就留着', async ()=>{
		const people = [{ key: 'a', fields: { gender: 'M' }, events: [] }];
		jest.spyOn(MyCharts, 'casesFromMyCharts').mockImplementation(()=>JSON.parse(JSON.stringify(people)));
		const pool = poolOf({ mine: 'all' });
		expect(await loadPeople(pool, 100)).toBe(1);
		pool.bits.set('x', new Uint8Array([1])); pool.at.x = 1;
		await loadPeople(pool, 100);
		expect(pool.at.x).toBe(1);
		people[0].events.push({ type: 'marriage' }); people.push({ key: 'b', fields: { gender: 'F' }, events: [] });
		expect(await loadPeople(pool, 100)).toBe(2);
		expect([pool.at.x, pool.bits.size, pool.list[0].events.length]).toEqual([undefined, 0, 1]);
	});
});
