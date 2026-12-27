// 提问台:没有断语时三栏也都在;两张选项表里各点一项 → 句子读得通 → 建好就跑;现成例子点了就跑、再点不重复建。
// 目录里的要素写成判据后认得回来(句子、断语名、结果说的是同一句话);结论的人话只是换说法,裁决仍照内核。
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import * as K from '../../../../headless/verifyKernel';
import { listClaims, saveClaim, lockClaim, saveClaimRun, claimFingerprint } from '../../../utils/verify/verifyStore';
import { draftFromQuote, COND_NAME, RESULT_NAME } from '../../../utils/verify/claimDraft';
import { BAZI_GODS, BAZI_GOD_PLACES, BAZI_DAYS, BAZI_PATTERNS, BAZI_STARS, ZIWEI_HOUSES, ZIWEI_MAIN, ASTRO_BODIES, ASTRO_SIGNS, baziGod, baziDay, baziPattern, baziStar, ziweiStar, ziweiEmpty, astroSign, astroHouse, occupation, OCCUPATION_CHOICES, EVENT_CHOICES, eventSpec, genderIs, bornFrom, bornBefore, catalogHit } from '../../../utils/verify/claimCatalog';
import { CLAIM_EXAMPLES, exampleClaim, sameQuestion } from '../../../utils/verify/claimExamples';
import { headlineOf, howMuch, claimStatus, isAgainst, isClearlyAgainst } from '../../../utils/verify/verdictWords';
import { sentencePhrase, resultKind, claimChangesText } from '../../../utils/verify/claimText';
import { runClaimInApp } from '../../../utils/verify/appRunner';
import VerifyMain from '../VerifyMain';

jest.mock('../../../utils/verify/appRunner', ()=>({ runClaimInApp: jest.fn(), settingsSnapshot: jest.fn(async ()=>null) }));
jest.mock('../../../utils/aiAnalysisContext', ()=>({ listAnalysisTechniqueOptions: ()=>[{ value: 'bazi', label: '八字' }, { value: 'ziwei', label: '紫微斗数' }, { value: 'astrochart', label: '星盘' }] }));

let host;
beforeEach(()=>{
	window.localStorage.clear(); host = document.createElement('div'); document.body.appendChild(host);
	runClaimInApp.mockReset();
	runClaimInApp.mockImplementation(async (claim)=>({ at: Date.now(), mode: 'app', claimFp: claimFingerprint(claim), cases: 100, statements: [assoc({})], cellStats: {}, definitions: [] }));
});
afterEach(()=>{ act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove(); document.body.innerHTML = ''; });
const flush = (n = 1)=>act(async ()=>{ for(let i = 0; i < n; i += 1){ await new Promise((r)=>setTimeout(r, 0)); } });
const click = (el)=>act(()=>{ el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); });
const btn = (root, re)=>Array.from(root.querySelectorAll('button')).find((b)=>re.test(b.textContent.replace(/\s+/g, '')));
const panel = (role)=>host.querySelector(`.verify-panel[data-role="${role}"]`);
const optIn = (role, text)=>Array.from(panel(role).querySelectorAll('.verify-pick-opt')).find((b)=>b.querySelector('.verify-opt-l').textContent === text);
const radio = (re)=>Array.from(host.querySelectorAll('.verify-setup .ant-radio-button-wrapper')).find((x)=>re.test(x.textContent)).querySelector('input');
const render = async ()=>{ act(()=>{ ReactDOM.render(<VerifyMain />, host); }); await flush(2); };
const frac = (a, b)=>`${a}/${b}`;
// 四格表:[有条件且有结果, 有条件没结果, 没条件有结果, 都没有]
const assoc = ({ table = [20, 80, 10, 90], verdict = 'not_supported', alternative = 'greater', ...rest })=>({
	id: 's1', kind: 'association', verdict, n: table.reduce((x, y)=>x + y, 0), unknown: 0, p: '0.5', threshold: '0.01', significant: verdict === 'holds',
	table: { featureAndLabel: table[0], featureOnly: table[1], labelOnly: table[2], neither: table[3] },
	rateWithFeature: frac(table[0], table[0] + table[1]), rateWithoutFeature: frac(table[2], table[2] + table[3]),
	params: { alpha: '0.01', alternative }, ...rest,
});

describe('提问台', ()=>{
	test('没有断语:三栏都在,两张选项表直接铺着;只有一个主操作;两处空都写着「选一个」', async ()=>{
		await render();
		expect(host.querySelector('.verify-list')).toBeTruthy();
		expect(host.querySelector('.verify-aside')).toBeTruthy();
		['cond', 'result'].forEach((role)=>expect(panel(role).querySelectorAll('.verify-pick-opt').length).toBeGreaterThan(5));
		expect(host.querySelectorAll('.ant-btn-primary').length).toBe(1);
		expect(host.querySelector('.verify-sent-main').textContent).toBe('如果选一个条件，那么选一个结果会更常见吗？');
		expect(host.querySelectorAll('.verify-examples li').length).toBe(CLAIM_EXAMPLES.length);
	});
	test('空着就点运行:不建断语,光标放进第一处空的搜索框', async ()=>{
		await render();
		click(btn(host, /^拿一批真人来验$/)); await flush(3);
		expect(listClaims().length).toBe(0);
		expect(runClaimInApp).not.toHaveBeenCalled();
		expect(panel('cond').contains(document.activeElement) && document.activeElement.tagName).toBe('INPUT');
	});
	test('挑好条件与结果 → 运行:建一条、锁定、跑的就是这句', async ()=>{
		await render();
		click(optIn('cond', '伤官')); await flush(2);
		click(btn(panel('result'), /^感情与婚姻$/)); await flush(2);
		click(optIn('result', '结婚')); await flush(2);
		expect(host.querySelector('.verify-sent-main').textContent).toBe('如果四柱里有伤官，那么结婚会更常见吗？');
		click(btn(host, /^拿一批真人来验$/)); await flush(6);
		expect(listClaims().length).toBe(1);
		expect(listClaims()[0].locked).toBeTruthy();
		expect(runClaimInApp).toHaveBeenCalledTimes(1);
		expect(catalogHit(runClaimInApp.mock.calls[0][0].define[COND_NAME]).text).toBe('四柱里有伤官');
	});
	test('几条条件:再加一条、且 / 或、不是、去掉一条,句子与命题一起变', async ()=>{
		await render();
		click(optIn('cond', '伤官')); await flush(2);
		click(btn(panel('cond'), /^再加一条$/)); await flush(1);
		click(optIn('cond', '正官')); await flush(2);
		click(btn(panel('result'), /^感情与婚姻$/)); await flush(1);
		click(optIn('result', '离婚')); await flush(2);
		expect(host.querySelector('.verify-sent-main').textContent).toBe('如果四柱里有伤官，并且四柱里有正官，那么离婚会更常见吗？');
		click(panel('cond').querySelectorAll('.verify-picked-row')[1].querySelector('.verify-mini')); await flush(1);
		click(Array.from(panel('cond').querySelectorAll('.ant-radio-button-wrapper')).find((x)=>x.textContent === '满足一条').querySelector('input')); await flush(1);
		expect(host.querySelector('.verify-sent-main').textContent).toBe('如果四柱里有伤官，或者四柱里没有正官，那么离婚会更常见吗？');
		click(btn(host, /^拿一批真人来验$/)); await flush(6);
		const run = runClaimInApp.mock.calls[0][0];
		expect(run.define[COND_NAME].any.length).toBe(2);
		expect(()=>K.compileClaim(run)).not.toThrow();
		click(btn(panel('cond'), /^改选$/)); await flush(1);
		click(panel('cond').querySelectorAll('.verify-picked-row')[1].querySelector('.is-icon')); await flush(1);
		expect(host.querySelector('.verify-sent-main').textContent).toBe('如果四柱里有伤官，那么离婚会更常见吗？');
	});
	test('选项能搜:中文、拼音首字母都行;一项后面写着库里几人', async ()=>{
		await render();
		const box = panel('result').querySelector('.verify-find input');
		const type = (v)=>act(()=>{ Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(box, v); box.dispatchEvent(new Event('input', { bubbles: true })); });
		type('演员'); await flush(1);
		const row = Array.from(panel('result').querySelectorAll('.verify-pick-opt')).find((b)=>/演员/.test(b.textContent));
		expect(row.querySelectorAll('.verify-opt-n')[0].textContent).toMatch(/^[\d,]+$/);
		type('yy'); await flush(1);
		expect(panel('result').querySelectorAll('.verify-pick-opt').length).toBeGreaterThan(0);
	});
	test('🔴 现成例子点了就跑;同一条再点一次不另建', async ()=>{
		await render();
		click(host.querySelectorAll('.verify-examples button')[CLAIM_EXAMPLES.findIndex((x)=>x.key === 'women')]); await flush(6);
		expect(listClaims().length).toBe(1);
		expect(runClaimInApp).toHaveBeenCalledTimes(1);
		click(host.querySelector('.verify-new')); await flush(2);
		click(host.querySelectorAll('.verify-examples button')[CLAIM_EXAMPLES.findIndex((x)=>x.key === 'women')]); await flush(6);
		expect(listClaims().length).toBe(1);
	});
	test('换问法后句子照样通顺:说的是哪种人时不写成「是女性的人」', async ()=>{
		const c = draftFromQuote({}); c.define = { [COND_NAME]: genderIs('female'), [RESULT_NAME]: occupation('actor') };
		saveClaim({ title: '甲', claim: c });
		await render();
		expect(host.querySelector('.verify-sent-main').textContent).toBe('如果是女性，那么演员会更常见吗？');
		const pickKind = async (re)=>{ click(radio(re)); await flush(2); };
		await pickKind(/^是否全都/);
		expect(host.querySelector('.verify-sent-main').textContent).toBe('凡是女性，都是演员吗？');
		await pickKind(/^占几成/);
		expect(host.querySelector('.verify-sent-main').textContent).toBe('女性里，演员占几成？比 1/2 更高吗？');
	});
});

describe('常见要素的目录', ()=>{
	const every = [].concat(
		...BAZI_GOD_PLACES.map((p)=>BAZI_GODS.map(([k])=>baziGod(p.value, k))), BAZI_DAYS.map(baziDay), BAZI_PATTERNS.map(baziPattern), BAZI_STARS.map(baziStar),
		...ZIWEI_HOUSES.map((h)=>ZIWEI_MAIN.map((s)=>ziweiStar(h, s)).concat(ziweiEmpty(h))), ...ASTRO_BODIES.map(([b])=>ASTRO_SIGNS.map(([s])=>astroSign(b, s))),
		...OCCUPATION_CHOICES.map((g)=>g.items.map((o)=>occupation(o.key))), [genderIs('male'), genderIs('female'), bornFrom(1900), bornBefore(1900), astroHouse('火', [9, 12])]);
	test('🔴 每一种都过得了内核的编译,写成判据后认得回来,说法各不相同', ()=>{
		const texts = every.map((spec)=>{ expect(()=>K.compilePredicate(spec, {})).not.toThrow(); const h = catalogHit(spec); expect(h && h.text).toBeTruthy(); return h.text; });
		expect(new Set(texts).size).toBe(texts.length);
		expect(catalogHit(JSON.parse(JSON.stringify(astroHouse('火', [12, 9])))).text).toBe('火星在第 9、12 宫');
	});
	test('看的是盘面表格的那一格,不是随便哪里有这个字(胎元、命宫那几行不算四柱)', ()=>{
		const hit = (spec, text)=>K.compilePredicate(spec, {}).test({ results: { bazi: { ok: true, content: text, sections: [{ title: '四柱与三元', text }] } } });
		const none = '| 年柱 | 甲子 | 癸印 | 比 · 印 |\n| 胎元 | 戊申 | 庚伤、壬财、戊劫 | 劫 · 伤 |';
		expect(hit(baziGod('any', '伤'), none)).toBe(false);
		expect(hit(baziGod('any', '伤'), `| 月柱 | 庚申 | 庚劫、壬伤、戊印 | 劫 · 劫 |\n${none}`)).toBe(true);
	});
	test('生平事件的选项都是名人库里有的,各带「每一百人约几人」', ()=>{
		EVENT_CHOICES.forEach((g)=>g.items.forEach((x)=>{ expect(x.value).toBeTruthy(); expect(x.per1000).toBeGreaterThan(0); expect(sentencePhrase(eventSpec(x.value), 'result', []).text).toBe(x.label); }));
	});
	test('现成例子:每条都命中目录、过得了内核;同一条例子问的是同一件事', ()=>{
		CLAIM_EXAMPLES.forEach((x)=>{ const c = exampleClaim(x); expect(()=>K.compileClaim(c)).not.toThrow(); expect(catalogHit(x.cond)).toBeTruthy(); expect(sameQuestion(c, exampleClaim(x))).toBe(true); });
		expect(resultKind(CLAIM_EXAMPLES[0].result, [])).toBe('event');
		expect(resultKind(CLAIM_EXAMPLES[1].result, [])).toBe('job');
	});
});

describe('结论的人话', ()=>{
	test('差多少写成几成、几倍', ()=>{
		expect(howMuch(1.2)).toBe('大约多两成');
		expect(howMuch(2.06)).toBe('大约是 2 倍');
		expect(howMuch(0.7)).toBe('大约少三成');
		expect(headlineOf(assoc({ table: [41, 99, 82, 495], verdict: 'holds' }))).toBe('更常见，大约是 2 倍');
	});
	test('🔴 没过检验就不说有差别;两组方向反着但差得不多 = 没差别,反得明显才写「相反」', ()=>{
		const small = assoc({ table: [17, 1403, 10, 570] }); const big = assoc({ table: [5, 195, 60, 140] });
		expect([isAgainst(small), isClearlyAgainst(small), headlineOf(small)]).toEqual([true, false, '没有看出差别']);
		expect([isAgainst(big), isClearlyAgainst(big), headlineOf(big)]).toEqual([true, true, '正好相反，更少见']);
	});
	test('断语库的状态:支持 / 没差别 / 相反 / 有反例 / 未验,部分人跑的不算结论', ()=>{
		const mk = (st, extra)=>{ const c = draftFromQuote({}); c.define = { [COND_NAME]: genderIs('female'), [RESULT_NAME]: occupation('actor') }; const e = lockClaim(saveClaim({ title: '甲', claim: c }).entry.id).entry; if(st){ saveClaimRun(e.id, { at: Date.now(), mode: 'app', claimFp: claimFingerprint(e.claim), cases: 300, statements: [st], ...(extra || {}) }); } return claimStatus(listClaims().find((x)=>x.id === e.id)).text; };
		expect(mk(null)).toBe('未验');
		expect(mk(assoc({ verdict: 'holds', table: [41, 99, 82, 495] }))).toBe('支持');
		expect(mk(assoc({ table: [17, 1403, 10, 570] }))).toBe('没差别');
		expect(mk(assoc({ table: [5, 195, 60, 140] }))).toBe('相反');
		expect(mk({ id: 's1', kind: 'implication', verdict: 'refuted', support: 10, counterexamples: 3, params: {} })).toBe('有反例');
		expect(mk(assoc({ verdict: 'holds' }), { trial: true })).toBe('只试了一部分');
	});
	test('换了问法不另说「换了方向」(方向跟着新问法走)', ()=>{
		const a = draftFromQuote({}); a.define = { [COND_NAME]: genderIs('female'), [RESULT_NAME]: occupation('actor') };
		const b = JSON.parse(JSON.stringify(a)); b.statements[0] = { id: 's1', kind: 'implication', if: COND_NAME, then: RESULT_NAME };
		expect(claimChangesText(a, b, [])).toEqual(['问法 比较两组 → 是否全都']);
	});
});
