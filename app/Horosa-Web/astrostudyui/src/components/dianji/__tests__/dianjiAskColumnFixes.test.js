/** @jest-environment jsdom */
// 典籍右栏「AI」:离开设置不丢字、问哪一卷带哪一卷的批注、重问接着上面、焦点交回打开它的按钮、选的型号被删掉就停下说明。
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';

let mockState;
let mockProfiles;
jest.mock('../../../utils/dianjiAskThreads', ()=>{
	const real = jest.requireActual('../../../utils/dianjiAskThreads');
	return { ...real, __esModule: true, askInThread: jest.fn(async ()=>null), useAskThread: ()=>mockState, getAskThread: ()=>mockState, loadAskThread: jest.fn(async ()=>null), listAskThreads: jest.fn(async ()=>[]), openAskThread: jest.fn(async ()=>true) };
});
jest.mock('../../../utils/aiAnalysisSources', ()=>({ __esModule: true, listAnalysisSources: ()=>[], findAnalysisSourceById: ()=>null }));
jest.mock('../../../utils/aiAnalysisContext', ()=>({ __esModule: true, listAnalysisTechniqueOptions: ()=>[] }));
jest.mock('../../../utils/aiAnalysisStore', ()=>({ ...jest.requireActual('../../../utils/aiAnalysisStore'), __esModule: true, listStoreRecords: jest.fn(async (s)=>(/provider/i.test(s) ? mockProfiles : [])), loadUiPrefs: ()=>({ modelSelection: '' }) }));
jest.mock('../../aianalysis/main/AssistantMarkdown', ()=>{ const R = require('react'); return { __esModule: true, AssistantMarkdown: ({ content })=>R.createElement('div', null, content) }; });
import DianJiAskPanel from '../reader/DianJiAskPanel';
import AskSettings from '../reader/DianJiAskSettings';
import useAskModels from '../reader/useAskModels';
import { askInThread } from '../../../utils/dianjiAskThreads';
import { loadAskPrefs, saveAskPrefs } from '../../../utils/dianjiAskPrefs';
import { pickHeadlessProfile } from '../../../utils/aiChat/headlessProfile';

let host;
const all = (s)=>Array.from(document.querySelectorAll(s));
const btn = (t)=>all('button').find((b)=>b.textContent.replace(/\s/g, '') === t);
const click = (el)=>act(()=>{ el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); });
const flush = async (ms = 0)=>{ await act(async ()=>{ for(let i = 0; i < 8; i += 1){ await Promise.resolve(); } await new Promise((r)=>setTimeout(r, ms)); }); };   // eslint-disable-line no-await-in-loop
const type = (el, v)=>act(()=>{ Object.getOwnPropertyDescriptor(el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); });
const esc = (el)=>act(()=>{ el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); });
const SUB = (chapter)=>({ book: 'b', chapter, para: 2, label: '第 2 段', exact: '', paragraph: '脫胎要火', anchor: null });
const props = (over)=>({ bookKey: 'dianji:b', category: '八字', ask: null, onAskTaken: jest.fn(), selection: null, reading: Object.assign(()=>SUB(7), { label: '第 2 段' }), whole: ()=>SUB(7), chapter: 7, currentChartId: ()=>'', chapterNotes: (ch = 7)=>`卷${ch}的批注`, onJump: jest.fn(), onOpen: jest.fn(), onSave: jest.fn(), onElsewhere: jest.fn(), ...over });
const show = async (p)=>{ act(()=>{ ReactDOM.render(<DianJiAskPanel {...p} />, host); }); await flush(); };
const TURN = (over)=>({ id: 't1', thread: 't1', kind: 'free', ask: '有没有例外', exact: '', label: '第 2 段', chapter: 0, para: 2, status: 'done', answer: '有', model: 'm', loose: [], subject: SUB(0), cites: { 1: { key: 'k', name: '《b》' } }, web: [], ...over });

beforeEach(()=>{
	window.localStorage.clear(); askInThread.mockClear();
	host = document.createElement('div'); document.body.appendChild(host);
	mockState = { ready: true, conversationId: 'c9', turns: [], busy: false };
	mockProfiles = [{ id: '甲', name: '甲', providerType: 'openai', apiKey: 'k', chatModelIds: ['gpt-4.1'], updatedAt: '2026-01-01T00:00:00Z' }];
});
afterEach(()=>{ act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove(); document.body.innerHTML = ''; });

const openSettings = async ()=>{ for(let i = 0; i < 40 && !host.querySelector('textarea[aria-label="自己的要求"]'); i += 1){ if(!i){ click(btn('设置')); } await flush(25); } };   // eslint-disable-line no-await-in-loop

test('🔴 打了一半按 Esc 离开设置:字已经存下;写了一半的问法回来还在;焦点回到「设置」', async ()=>{
	await show(props());
	await openSettings();
	type(host.querySelector('textarea[aria-label="自己的要求"]'), '每句先给白话');
	click(btn('加一条')); await flush();
	type(host.querySelector('.dianji-set-prompt-edit input'), '找例证');
	esc(host.querySelector('textarea[aria-label="自己的要求"]')); await flush(10);
	expect(loadAskPrefs().custom).toBe('每句先给白话');
	expect(document.activeElement).toBe(btn('设置'));
	await openSettings();
	expect(host.querySelector('.dianji-set-prompt-edit input').value).toBe('找例证');
	click(Array.from(host.querySelectorAll('.dianji-set-prompt-edit button')).find((b)=>/取消|取\s消/.test(b.textContent))); await flush();
	expect(host.querySelector('.dianji-set-prompt-edit')).toBe(null);
});

test('🔴 带批注:问的是哪一卷,带的就是那一卷的', async ()=>{
	saveAskPrefs({ notes: true });
	mockState = { ...mockState, turns: [TURN()] };
	await show(props());
	click(btn('再问一次')); await flush();
	expect(askInThread.mock.calls[0][1]).toMatchObject({ notes: '卷0的批注' });
	click(btn('这句怎么理解')); await flush();
	expect(askInThread.mock.calls[1][1]).toMatchObject({ notes: '卷7的批注' });
});

test('🔴 「改了再问」原来接着上面的那一问:重问也接着上面', async ()=>{
	mockState = { ...mockState, turns: [TURN(), TURN({ id: 't2', ask: '那第二句呢' })] };
	await show(props({ chapter: 0 }));
	click(all('button').filter((b)=>b.textContent.replace(/\s/g, '') === '改了再问').pop()); await flush();
	type(host.querySelector('.dianji-ask-box textarea'), '那第二句到底怎么讲');
	click(host.querySelector('.dianji-ask-send')); await flush();
	expect(askInThread.mock.calls[0][1]).toMatchObject({ kind: 'free', free: '那第二句到底怎么讲', follow: { id: 't2', thread: 't1' } });
});

test('🔴 选的型号从接口的清单里删掉了:算没有,设置里说明、不显示内部编号', async ()=>{
	const p = mockProfiles[0];
	expect(pickHeadlessProfile([p], '甲::gpt-4.1-mini', true, true)).toBe(null);
	expect(pickHeadlessProfile([p], '甲::gpt-4.1', true, true)).toMatchObject({ model: 'gpt-4.1' });
	expect(pickHeadlessProfile([{ ...p, chatModelIds: [] }], '甲::手填的', true, true)).toMatchObject({ model: '手填的' });
	expect(pickHeadlessProfile([p], '甲::gpt-4.1-mini', true)).toMatchObject({ model: 'gpt-4.1-mini' });
	saveAskPrefs({ model: '甲::gpt-4.1-mini' });
	const Host = ()=>{ const prefs = loadAskPrefs(); return <AskSettings prefs={prefs} models={useAskModels(prefs)} onSetup={()=>{}} onBack={()=>{}} />; };
	act(()=>{ ReactDOM.render(<Host />, host); }); await flush(10);
	expect(host.textContent).toContain('选的那个模型已经停用或删掉了');
	expect(host.textContent).not.toContain('::');
});
