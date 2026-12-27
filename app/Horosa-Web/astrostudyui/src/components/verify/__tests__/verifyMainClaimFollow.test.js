// 验证页:自动起的名字跟着锁定后改的句子走(撤销一起回去);首页句子有错就不建、不锁;「我的命盘」做样本时「换一个大一点的样本」落到样本那一行;空着的是哪一边说对
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { saveClaim, lockClaim, saveClaimRun, putDraft, listClaims, claimFingerprint } from '../../../utils/verify/verifyStore';
import { statementForKind, COND_NAME, RESULT_NAME } from '../../../utils/verify/claimDraft';
import { headlineOf } from '../../../utils/verify/verdictWords';
import VerifyMain from '../VerifyMain';

const mockHome = { claim: null };
jest.mock('../../../utils/verify/claimDraft', ()=>{ const real = jest.requireActual('../../../utils/verify/claimDraft'); return { ...real, draftFromQuote: (q)=>(mockHome.claim ? JSON.parse(JSON.stringify(mockHome.claim)) : real.draftFromQuote(q)) }; });
jest.mock('../../../utils/verify/appRunner', ()=>({ runClaimInApp: jest.fn(async ()=>{ throw new Error('not in test'); }), settingsSnapshot: jest.fn(async ()=>null) }));
jest.mock('../../../utils/aiAnalysisContext', ()=>({ listAnalysisTechniqueOptions: ()=>[{ value: 'bazi', label: '八字' }] }));

let host;
beforeEach(()=>{ window.localStorage.clear(); mockHome.claim = null; host = document.createElement('div'); document.body.appendChild(host); });
afterEach(()=>{ act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove(); document.body.innerHTML = ''; });
const flush = ()=>act(async ()=>{ await new Promise((r)=>setTimeout(r, 0)); });
const click = (el)=>act(()=>{ el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); });
const key = (k, opts)=>act(()=>{ window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...(opts || {}) })); });
const button = (re)=>Array.from(host.querySelectorAll('button')).find((x)=>re.test(x.textContent.replace(/\s+/g, '')));
const filled = (word)=>{ const d = jest.requireActual('../../../utils/verify/claimDraft').draftFromQuote({}); d.define = { [COND_NAME]: { technique: 'bazi', contains: word }, [RESULT_NAME]: { event: { type: '^Divorce$', flags: 'i' } } }; return d; };
const show = async ()=>{ act(()=>{ ReactDOM.render(<VerifyMain />, host); }); await flush(); };

test('🔴 锁定后改了条件再存:自动起的名字跟着换,撤销连名字一起回去;自己起的名字不动', async ()=>{
	// 先照页面的规则得到自动名:建一条还没锁的,改一下让它自己起名
	const own = lockClaim(saveClaim({ title: '我自己起的', claim: filled('伤官') }).entry.id).entry;
	await show();
	click(host.querySelector(`[data-claim-id="${own.id}"]`)); await flush();
	const changed = { ...own.claim, define: { ...own.claim.define, [COND_NAME]: { technique: 'bazi', contains: '正官' } } };
	act(()=>{ ReactDOM.unmountComponentAtNode(host); });
	putDraft(own.id, changed, own.locked.fp); await show();
	click(host.querySelector(`[data-claim-id="${own.id}"]`)); await flush();
	click(button(/^存成新版|^保存新版|^保存$/)); await flush();
	expect(listClaims()[0].title).toBe('我自己起的');
	act(()=>{ ReactDOM.unmountComponentAtNode(host); }); window.localStorage.clear();

	const auto = lockClaim(saveClaim({ title: '新的断语', claim: filled('伤官') }).entry.id).entry;
	putDraft(auto.id, changed, auto.locked.fp); await show();
	click(host.querySelector(`[data-claim-id="${auto.id}"]`)); await flush();
	click(button(/^存成新版|^保存新版|^保存$/)); await flush();
	expect(listClaims()[0].title).toContain('正官');
	key('z', { metaKey: true }); await flush();
	expect(listClaims()[0].title).toBe('新的断语');
	key('z', { metaKey: true, shiftKey: true }); await flush();
	expect(listClaims()[0].title).toContain('正官');
});

test('🔴 首页句子里有填错的值:点运行只说哪里错,不建、不锁', async ()=>{
	const bad = filled('伤官'); bad.statements = [{ ...statementForKind(bad.statements[0], 'rate'), p0: '7' }];
	mockHome.claim = bad;
	await show();
	expect(host.querySelector('.verify-home .verify-tok.is-empty')).toBe(null);
	const go = Array.from(host.querySelectorAll('.verify-home .verify-acts button, .verify-acts button')).pop();
	click(go); await act(async ()=>{ await new Promise((r)=>setTimeout(r, 80)); });   // 播报晚 40 毫秒才写
	expect(listClaims()).toHaveLength(0);
	expect(document.body.textContent).toContain('命题还有错');
});

test('用「我的命盘」做样本、人数不够:「换一个大一点的样本」把焦点放到样本那一行', async ()=>{
	const c = { ...filled('伤官'), cases: { mine: { tags: [] } } };
	const e = lockClaim(saveClaim({ title: '甲', claim: c }).entry.id).entry;
	saveClaimRun(e.id, { at: Date.now(), mode: 'app', claimFp: claimFingerprint(e.claim), cases: 4, statements: [{ id: 's1', kind: 'association', verdict: 'insufficient', table: { featureAndLabel: 1, featureOnly: 1, labelOnly: 1, neither: 1 } }] });
	await show();
	click(host.querySelector(`[data-claim-id="${e.id}"]`)); await flush();
	const more = button(/换一个大一点的样本/); expect(more).toBeTruthy();
	click(more); await flush();
	const box = host.querySelector('[data-tok="样本"]');
	expect(box.contains(document.activeElement)).toBe(true); expect(document.activeElement).not.toBe(box);
});

test('🔴 空着的是哪一边:有条件的人里一个也没有,与没条件的那一边一个也没有,是两句话', ()=>{
	const s = (a, b, c, d, alternative)=>({ kind: 'association', verdict: 'holds', params: { alternative }, rateWithFeature: `${a}/${a + b}`, rateWithoutFeature: `${c}/${c + d}`, table: { featureAndLabel: a, featureOnly: b, labelOnly: c, neither: d } });
	expect(headlineOf(s(0, 40, 30, 30, 'less'))).toBe('更少见，有这个条件的人里一个也没有');
	expect(headlineOf(s(30, 30, 0, 40, 'greater'))).toBe('更常见，另一边一个也没有');
});
