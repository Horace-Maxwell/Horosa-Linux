// 典籍右栏「AI」:当场换模型 / 思考档、翻书库 / 联网开关、设置页、历史、自己存的问法、改了再问、〔网N〕打开网址
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';

let mockState;
let mockProfiles;
jest.mock('../../../utils/dianjiAskThreads', ()=>({
	...jest.requireActual('../../../utils/dianjiAskThreads'), __esModule: true,
	getAskThread: ()=>mockState, subscribeAskThread: ()=>()=>{}, loadAskThread: ()=>Promise.resolve(mockState), askInThread: jest.fn(async ()=>true), stopAsk: jest.fn(), closeAskThread: jest.fn(async ()=>{}),
	listAskThreads: jest.fn(async ()=>[{ id: 'c1', kind: 'free', ask: '有没有例外', exact: '', chapterTitle: '論用神', count: 2, at: '2026-01-02T03:04:05.000Z' }]),
	openAskThread: jest.fn(async ()=>true), deleteAskThread: jest.fn(async ()=>{}),
}));
jest.mock('../../../utils/aiAnalysisSources', ()=>({ __esModule: true, listAnalysisSources: ()=>[], findAnalysisSourceById: ()=>null }));
jest.mock('../../../utils/aiAnalysisContext', ()=>({ __esModule: true, listAnalysisTechniqueOptions: ()=>[] }));
jest.mock('../../../utils/aiAnalysisStore', ()=>({ ...jest.requireActual('../../../utils/aiAnalysisStore'), __esModule: true, listStoreRecords: jest.fn(async (s)=>(/provider/i.test(s) ? mockProfiles : [])), loadUiPrefs: ()=>({ modelSelection: '' }) }));
jest.mock('../../../utils/aiAnalysisDesktop', ()=>({ ...jest.requireActual('../../../utils/aiAnalysisDesktop'), __esModule: true, openExternalUrl: jest.fn(async ()=>true) }));
// marked 在 jest 里载不进来:正文画成纯文字 + 链接;真排版在离屏真页面里看
jest.mock('../../aianalysis/main/AssistantMarkdown', ()=>{ const R = require('react'); const View = ({ content, className })=>R.createElement('div', { className }, `${content}`.split(/(\[[^\]]+\]\([^)]+\))/).map((x, i)=>{ const m = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(x); return m ? R.createElement('a', { key: i, href: m[2] }, m[1]) : x; })); return { __esModule: true, AssistantMarkdown: View, default: View }; });
import DianJiAskPanel from '../reader/DianJiAskPanel';
import AskSettings from '../reader/DianJiAskSettings';
import { askInThread, openAskThread } from '../../../utils/dianjiAskThreads';
import { openExternalUrl } from '../../../utils/aiAnalysisDesktop';
import { loadAskPrefs, saveAskPrefs } from '../../../utils/dianjiAskPrefs';

let host;
const all = (s)=>Array.from(document.querySelectorAll(s));
const btn = (t)=>all('button').find((b)=>b.textContent.replace(/\s/g, '') === t);
const click = (el)=>act(()=>{ el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); });
const flush = async (ms = 0)=>{ await act(async ()=>{ for(let i = 0; i < 6; i += 1){ await Promise.resolve(); } await new Promise((r)=>setTimeout(r, ms)); }); };   // eslint-disable-line no-await-in-loop
const type = (el, v)=>act(()=>{ Object.getOwnPropertyDescriptor(el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); });
const SUB = { book: 'b', chapter: 0, para: 2, label: '第 2 段', exact: '', paragraph: '脫胎要火', anchor: null };
const reading = Object.assign(()=>SUB, { label: '第 2 段' });
const props = (over)=>({ bookKey: 'dianji:b', category: '八字', ask: null, onAskTaken: jest.fn(), selection: null, reading, whole: ()=>SUB, chapter: 0, currentChartId: ()=>'', chapterNotes: ()=>'「食神」：要紧', onJump: jest.fn(), onOpen: jest.fn(), onSave: jest.fn(), onElsewhere: jest.fn(), plainAnswer: (t)=>t.answer, ...over });
const show = async (p)=>{ act(()=>{ ReactDOM.render(<DianJiAskPanel {...p} />, host); }); await flush(); };
const PROFILE = (id, models, over)=>({ id, name: id, providerType: 'openai', apiKey: 'k', chatModelIds: models, defaultChatModel: models[0], updatedAt: '2026-01-01T00:00:00Z', ...over });

beforeEach(()=>{
	window.localStorage.clear(); askInThread.mockClear(); openExternalUrl.mockClear();
	host = document.createElement('div'); document.body.appendChild(host);
	mockState = { ready: true, conversationId: 'c9', turns: [], busy: false };
	mockProfiles = [PROFILE('甲', ['gpt-4.1', 'gpt-4.1-mini']), PROFILE('乙', ['o3'])];
});
afterEach(()=>{ act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove(); document.body.innerHTML = ''; });

test('输入框下面就能换模型;翻书库、联网点一下就记住;每一问带上这一卷的批注', async ()=>{
	await show(props());
	const sel = host.querySelector('.dianji-ask-model .ant-select-selector');
	act(()=>{ sel.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); }); await flush(30);
	const opts = all('.ant-select-item-option');
	expect(opts.map((o)=>o.textContent)).toEqual(expect.arrayContaining(['gpt-4.1-mini', 'o3']));
	click(opts.find((o)=>o.textContent === 'gpt-4.1-mini')); await flush();
	expect(loadAskPrefs().model).toBe('甲::gpt-4.1-mini');
	click(btn('翻书库')); click(btn('联网')); await flush();
	expect(loadAskPrefs()).toMatchObject({ library: true, web: true });
	expect(btn('翻书库').getAttribute('aria-pressed')).toBe('true');
	saveAskPrefs({ ...loadAskPrefs(), notes: true }); await flush();
	click(btn('这句怎么理解')); await flush();
	expect(askInThread.mock.calls[0][1]).toMatchObject({ kind: 'explain', notes: '「食神」：要紧' });
});

test('一个模型都没有:给「配一个模型」,不给空的下拉', async ()=>{
	mockProfiles = [];
	await show(props());
	expect(!!btn('配一个模型')).toBe(true);
	expect(host.querySelector('.dianji-ask-model')).toBe(null);
});

test('自己存的问法排在现成几种后面,点了照原话问;不要的现成问法可以收起', async ()=>{
	saveAskPrefs({ prompts: [{ id: 'p1', label: '译成白话', text: '逐句译成白话' }], hidden: ['claim'] });
	await show(props());
	expect(all('.dianji-ask-presets button').map((b)=>b.textContent)).toEqual(['这句怎么理解', '套到当前命盘', '各书怎么说', '译成白话']);
	click(btn('译成白话')); await flush();
	expect(askInThread.mock.calls[0][1]).toMatchObject({ kind: 'free', free: '逐句译成白话' });
});

test('改了再问:原话回到输入框;〔网1〕点了打开网址', async ()=>{
	mockState = { ...mockState, turns: [{ id: 't1', thread: 't1', kind: 'free', ask: '有没有例外', exact: '', label: '第 2 段', chapter: 0, para: 2, status: 'done', model: 'm', loose: [], subject: SUB, cites: { 1: { key: 'dianji:b:0:2-2', name: '《b》', text: '脫胎要火' } }, answer: '有〔网1〕,没有〔网9〕', web: [{ title: '某页', url: 'https://a.example/x(1)', snippet: '' }] }] };
	await show(props());
	const link = host.querySelector('.dianji-ask-a a');
	expect(link.textContent).toBe('〔网1〕');
	expect(host.querySelector('.dianji-ask-a').textContent).toContain('〔网9〕');
	click(link);
	expect(openExternalUrl).toHaveBeenCalledWith('https://a.example/x%281%29');
	click(btn('改了再问')); await flush();
	expect(host.querySelector('.dianji-ask-box textarea').value).toBe('有没有例外');
});

test('历史:点一条换成那一串并回到问答;Esc 回问答', async ()=>{
	await show(props());
	click(btn('历史')); await flush();
	expect(host.querySelector('.dianji-ask-hist li').textContent).toContain('有没有例外');
	act(()=>{ host.querySelector('.dianji-ask-hist li').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); });
	expect(host.querySelector('.dianji-ask-hist')).toBe(null);
	click(btn('历史')); await flush();
	click(host.querySelector('.dianji-ask-hist li > button')); await flush();
	expect(openAskThread).toHaveBeenCalledWith('dianji:b', 'c1');
	expect(host.querySelector('.dianji-ask-hist')).toBe(null);
	expect(!!host.querySelector('.dianji-ask-box')).toBe(true);
});

test('设置页:改了即存;加一条问法;恢复默认留着自己的问法;型号不收的参数写明', async ()=>{
	const models = { profiles: mockProfiles, groups: [], follow: { profile: mockProfiles[1], model: 'o3' }, using: { profile: mockProfiles[1], model: 'o3' }, ready: true };
	const onSetup = jest.fn();
	const Host = ()=>{ const [p, setP] = React.useState(loadAskPrefs()); React.useEffect(()=>{ const f = ()=>setP(loadAskPrefs()); window.addEventListener('horosa:dianji-ask-prefs', f); return ()=>window.removeEventListener('horosa:dianji-ask-prefs', f); }, []); return <AskSettings prefs={p} models={models} onSetup={onSetup} onBack={()=>{}} />; };
	act(()=>{ ReactDOM.render(<Host />, host); }); await flush();
	expect(host.textContent).toContain('照 AI 分析（o3）');
	expect(host.textContent).toContain('这个型号不收温度');
	click(all('.dianji-set-provider + *  button, .dianji-set-providers button').find((b)=>b.textContent.replace(/\s/g, '') === '编辑')); expect(onSetup).toHaveBeenCalledWith(expect.objectContaining({ kind: 'provider', profile: expect.objectContaining({ id: '甲' }) }));
	click(btn('新增接口')); expect(onSetup).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'provider' }));
	click(btn('配置')); expect(onSetup).toHaveBeenLastCalledWith({ kind: 'web' });
	click(all('input[type="radio"]').find((x)=>(x.closest('label') || x.parentNode).textContent === '详细')); await flush();
	expect(loadAskPrefs().length).toBe('long');
	click(btn('加一条')); await flush();
	const box = host.querySelector('.dianji-set-prompt-edit');
	type(box.querySelector('input'), '译成白话'); type(box.querySelector('textarea'), '逐句译成白话');
	click(Array.from(box.querySelectorAll('button')).find((b)=>/保存|存/.test(b.textContent))); await flush();
	expect(loadAskPrefs().prompts).toEqual([expect.objectContaining({ label: '译成白话', text: '逐句译成白话' })]);
	click(btn('恢复默认')); await flush(30);
	click(all('.ant-popover button').find((b)=>/恢复/.test(b.textContent))); await flush();
	expect(loadAskPrefs()).toMatchObject({ length: 'mid', prompts: [expect.objectContaining({ label: '译成白话' })] });
});
