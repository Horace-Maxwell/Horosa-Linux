// 右栏「AI」页与拖宽:书上点来的认一次就问;「自己问」只把焦点给输入框;芯片同卷的滚过去、别处的就地展开;没命盘先选;线可拖可用键盘。
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';

let mockState = { ready: true, conversationId: '', turns: [], busy: false };
jest.mock('../../../utils/dianjiAskThreads', ()=>({
	__esModule: true, DIANJI_ASK_MAX: 2000,
	getAskThread: ()=>mockState, subscribeAskThread: ()=>()=>{}, loadAskThread: ()=>Promise.resolve(mockState),
	askInThread: jest.fn(async ()=>null), stopAsk: jest.fn(), closeAskThread: jest.fn(),
}));
let mockCharts = [];
jest.mock('../../../utils/aiAnalysisSources', ()=>({ __esModule: true, listAnalysisSources: jest.fn(()=>mockCharts), findAnalysisSourceById: (id)=>mockCharts.find((c)=>c.id === id) || null }));
jest.mock('../../../utils/aiAnalysisContext', ()=>({ __esModule: true, listAnalysisTechniqueOptions: ()=>[{ value: 'bazi', label: '八字' }, { value: 'ziwei', label: '紫微斗数' }] }));
import DianJiAskPanel from '../reader/DianJiAskPanel';
import SideGrip, { clampSideWidth } from '../reader/SideGrip';
import { sideMaxWidth, readerDocking } from '../DianJiReader';
import { normalizeDianjiState } from '../../../utils/dianjiState';
import { askInThread, stopAsk } from '../../../utils/dianjiAskThreads';
import { listAnalysisSources } from '../../../utils/aiAnalysisSources';

let host;
const $ = (s)=>host.querySelector(s);
const $$ = (s)=>Array.from(host.querySelectorAll(s));
const btn = (t)=>$$('button').find((b)=>b.textContent.replace(/\s/g, '') === t);
const click = (el)=>act(()=>{ el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); });
const flush = async ()=>{ await act(async ()=>{ for(let i = 0; i < 6; i += 1){ await Promise.resolve(); } await new Promise((r)=>setTimeout(r, 0)); }); };   // eslint-disable-line no-await-in-loop
const SUB = { book: 'b', chapter: 0, para: 2, label: '第 2 段', exact: '脫胎要火', paragraph: '脫胎要火，春不容金。', anchor: { exact: '脫胎要火' } };
const reading = Object.assign(()=>({ ...SUB, exact: '', para: 4, label: '第 4 段' }), { label: '第 4 段' });
const TURN = { id: 't1', thread: 't1', kind: 'explain', ask: '', exact: '脫胎要火', label: '第 2 段', chapter: 0, para: 2, status: 'done', model: 'm', loose: [], subject: SUB,
	answer: '「脫胎要火」〔典1〕;又见「用火」〔典2〕。', cites: { 1: { key: 'dianji:b:0:2-2', name: '《滴天髓》', text: '脫胎要火，春不容金。' }, 2: { key: 'dianji:x:3:7-7', name: '《窮通寶鑑》 卷一', text: '正月甲木用火' } } };
let bookNo = 0;   // 输入框的草稿按书记着:每个用例换一本
const props = (over)=>({ bookKey: `dianji:b${bookNo}`, category: '八字', ask: null, onAskTaken: jest.fn(), selection: null, reading, whole: ()=>({ ...SUB, exact: '', para: -1 }), chapter: 0, currentChartId: ()=>'', onJump: jest.fn(), onOpen: jest.fn(), onSave: jest.fn(async ()=>true), onElsewhere: jest.fn(), ...over });
const show = async (p)=>{ act(()=>{ ReactDOM.render(<DianJiAskPanel {...p} />, host); }); await flush(); };

beforeEach(()=>{ host = document.createElement('div'); document.body.appendChild(host); mockState = { ready: true, conversationId: '', turns: [], busy: false }; mockCharts = [{ id: 'c1', title: '甲', sourceType: 'chart', module: 'chart' }]; bookNo += 1; askInThread.mockClear(); stopAsk.mockClear(); });
afterEach(()=>{ act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove(); });

test('书上点来的:认一次就问,带着那几个字;「自己问」不发,只记下问的是哪几个字', async ()=>{
	const p = props({ ask: { nonce: 1, kind: 'explain', subject: SUB } });
	await show(p);
	expect(p.onAskTaken).toHaveBeenCalledWith(1);
	expect(askInThread).toHaveBeenCalledTimes(1);
	expect(askInThread).toHaveBeenCalledWith(`dianji:b${bookNo}`, expect.objectContaining({ kind: 'explain', subject: SUB, follow: null, source: null, techniqueKeys: [] }));
	await show(props({ ask: { nonce: 2, kind: 'free', subject: SUB } }));
	expect(askInThread).toHaveBeenCalledTimes(1);
	expect($('.dianji-ask-picked').textContent).toBe('「脫胎要火」');
});

test('现成的问法:没选字就问正读着的那一段;套到命盘自动带此刻的命盘,看这本书门类的技法;没有命盘先选', async ()=>{
	await show(props({ currentChartId: ()=>'c1' }));
	expect($('.dianji-ask-target').textContent).toBe('第 4 段');
	click(btn('套到当前命盘'));
	expect(askInThread).toHaveBeenCalledWith(`dianji:b${bookNo}`, expect.objectContaining({ kind: 'chart', subject: expect.objectContaining({ para: 4 }), source: expect.objectContaining({ id: 'c1' }), techniqueKeys: ['bazi'], sourceLabel: '八字' }));
	askInThread.mockClear();
	act(()=>{ ReactDOM.unmountComponentAtNode(host); });
	bookNo += 1;
	await show(props());
	click(btn('套到当前命盘'));
	expect(askInThread).not.toHaveBeenCalled();
	expect($('.dianji-ask-chart').className).toContain('is-need');
});

test('答完:芯片同一段的跳过去,别处的就地展开;存回、复制、接着问都在', async ()=>{
	mockState = { ...mockState, turns: [TURN] };
	const p = props();
	await show(p);
	const chips = $$('.dianji-cite-chip');
	expect(chips.map((c)=>c.className.replace('dianji-cite-chip ', ''))).toEqual(['is-ok', 'is-ok']);
	click(chips[0]);
	expect(p.onJump).toHaveBeenCalledWith(expect.objectContaining({ chapter: 0, paragraph: 2 }), TURN);
	expect($('.dianji-ask-passage')).toBe(null);
	click(chips[1]);
	expect($('.dianji-ask-passage p').textContent).toBe('正月甲木用火');
	click(btn('打开这一处'));
	expect(p.onOpen).toHaveBeenCalledWith(expect.objectContaining({ book: 'x', chapter: 3, paragraph: 7 }));
	click(btn('存回书上')); await flush();
	expect(p.onSave).toHaveBeenCalledWith(TURN);
	click(btn('到AI分析接着问'));
	expect(p.onElsewhere).toHaveBeenCalledWith(TURN);
	expect($('.dianji-ask-target').textContent).toBe('接着上面');   // 这一卷里刚问过:输入框默认接着问
});

test('正在答:能停;出错写原因', async ()=>{
	mockState = { ...mockState, busy: true, turns: [{ ...TURN, status: 'stream', answer: '半句' }] };
	await show(props());
	click(btn('停下'));
	expect(stopAsk).toHaveBeenCalledWith(`dianji:b${bookNo}`);
	expect(btn('存回书上')).toBe(undefined);
	act(()=>{ ReactDOM.unmountComponentAtNode(host); });
	mockState = { ...mockState, busy: false, turns: [{ ...TURN, status: 'error', answer: '', error: 'no_model' }] };
	await show(props());
	expect($('.dianji-warn').textContent).toContain('还没有可用的模型');
	expect(btn('选模型')).toBeTruthy();
});

test('右栏拖宽:往左拖加宽,拖时只改元素、松手才记;键盘、双击也行;宽有上下限', ()=>{
	const got = [];
	act(()=>{ ReactDOM.render(<aside style={{ width: 340 }}><SideGrip width={340} max={600} onWidth={(w)=>got.push(w)} /></aside>, host); });
	const g = $('[role="separator"]');
	const side = $('aside');
	side.getBoundingClientRect = ()=>({ left: 660, right: 1000, width: 340, top: 0, bottom: 10, height: 10 });
	Object.defineProperty(side, 'offsetWidth', { value: 340 }); Object.defineProperty(side, 'offsetHeight', { value: 10 });
	const ev = (t, x)=>act(()=>{ const e = new MouseEvent(t, { bubbles: true, cancelable: true, clientX: x }); g.dispatchEvent(e); });
	const raf = window.requestAnimationFrame; window.requestAnimationFrame = (f)=>{ f(); return 0; };
	ev('pointerdown', 662); ev('pointermove', 562);
	expect(side.style.width).toBe('440px');
	expect(got).toEqual([]);
	ev('pointermove', 100); ev('pointerup', 100);
	window.requestAnimationFrame = raf;
	expect(got).toEqual([600]);
	const key = (k)=>act(()=>{ g.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); });
	key('ArrowLeft'); key('ArrowRight'); key('Home'); key('End');
	act(()=>{ g.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); });
	expect(got).toEqual([600, 364, 316, 600, 300, 340]);
	expect(clampSideWidth(9999, 500)).toBe(500);
	expect(sideMaxWidth(1440, 17, readerDocking(1440, 17), false)).toBe(1440 - 248 - 120 - 340);
	expect(sideMaxWidth(900, 17, readerDocking(900, 17), false)).toBe(844);
	expect(normalizeDianjiState({ sideWidth: 520 }).sideWidth).toBe(520);
	expect(normalizeDianjiState({ sideWidth: 'x' }).sideWidth).toBe(340);
	expect(normalizeDianjiState({ sideWidth: 9 }).sideWidth).toBe(300);
});

const type = (v)=>act(()=>{ const e = $('.dianji-ask-box textarea'); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(e, v); e.dispatchEvent(new Event('input', { bubbles: true })); });
const box = ()=>$('.dianji-ask-box textarea').value;
const NOTHING = Object.assign(()=>({ ...SUB, exact: '', para: -1, label: '', paragraph: '' }), { label: '' });

test('打的字:没问出去(正换卷、没有正文)就留着;换到别的页签再回来还在;问出去才清掉', async ()=>{
	await show(props({ reading: NOTHING }));
	type('印星在哪'); click(btn('问'));
	expect(askInThread).not.toHaveBeenCalled();
	expect(box()).toBe('印星在哪');
	act(()=>{ ReactDOM.unmountComponentAtNode(host); });
	await show(props());
	expect(box()).toBe('印星在哪');
	click(btn('问'));
	expect(askInThread).toHaveBeenCalledTimes(1);
	expect(box()).toBe('');
});

test('在书上选着字直接打字问:问过以后还选着,再打字就是接着问;另选一处又是新的一问', async ()=>{
	mockState = { ...mockState, turns: [TURN] };
	const picked = { ...SUB, anchor: { exact: '脫胎要火', start: 0, end: 4 } };
	await show(props({ selection: picked }));
	expect($('.dianji-ask-target').textContent).toBe('选中的字');
	type('何解'); click(btn('问'));
	expect(askInThread).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ subject: picked, follow: null }));
	await show(props({ selection: { ...picked } }));
	expect($('.dianji-ask-target').textContent).toBe('接着上面');
	type('那印星呢'); click(btn('问'));
	expect(askInThread).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ follow: TURN }));
	await show(props({ selection: { ...picked, exact: '春不容金', anchor: { exact: '春不容金', start: 5, end: 9 } } }));
	expect($('.dianji-ask-target').textContent).toBe('选中的字');
});

test('当前命盘现问现取:典籍页开着时在别的页换了盘,用的是新的那张', async ()=>{
	mockCharts = [{ id: 'c1', title: '甲', sourceType: 'chart' }, { id: 'c2', title: '乙', sourceType: 'chart' }];
	let now = 'c1';
	await show(props({ currentChartId: ()=>now }));
	now = 'c2';   // 阅读器没有重画
	click(btn('套到当前命盘'));
	expect(askInThread).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ source: expect.objectContaining({ id: 'c2' }) }));
	now = 'c1';   // 上回自动带上的不算自己挑的:再换一次盘,又跟着换
	click(btn('套到当前命盘'));
	expect(askInThread).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ source: expect.objectContaining({ id: 'c1' }) }));
	const menu = host.querySelector('.dianji-ask-chart .ant-select-selector');
	act(()=>{ menu.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
	const opt = Array.from(document.querySelectorAll('.ant-select-item-option')).find((x)=>/乙/.test(x.textContent));
	click(opt);
	click(btn('套到当前命盘'));   // 自己挑了乙:就用乙
	expect(askInThread).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ source: expect.objectContaining({ id: 'c2' }) }));
});

test('书上点「套到当前命盘」而没有命盘:先选;关掉不选,那几个字还记着', async ()=>{
	await show(props({ ask: { nonce: 1, kind: 'chart', subject: SUB } }));
	expect(askInThread).not.toHaveBeenCalled();
	expect($('.dianji-ask-chart').className).toContain('is-need');
	expect($('.dianji-ask-picked').textContent).toBe('「脫胎要火」');
});

test('再问一次:照那一次看的技法;那张盘删掉了就按此刻的盘重来', async ()=>{
	const t = { ...TURN, kind: 'chart', chartId: 'c1', chartTitle: '甲', techniqueKeys: ['ziwei'], techniqueLabel: '紫微斗数' };
	mockState = { ...mockState, turns: [t] };
	await show(props());
	click(btn('再问一次'));
	expect(askInThread).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ kind: 'chart', techniqueKeys: ['ziwei'], sourceLabel: '紫微斗数', source: expect.objectContaining({ id: 'c1' }) }));
	mockCharts = [{ id: 'c2', title: '乙', sourceType: 'chart' }];
	askInThread.mockClear();
	click(btn('再问一次'));
	expect(askInThread).not.toHaveBeenCalled();
	expect($('.dianji-ask-chart').className).toContain('is-need');
});

test('边生成边画时不重列命盘清单', async ()=>{
	mockState = { ...mockState, busy: true, turns: [{ ...TURN, status: 'stream', answer: '一' }] };
	const p = props();
	await show(p);
	const n = listAnalysisSources.mock.calls.length;
	for(let i = 0; i < 5; i += 1){ await show({ ...p }); }   // eslint-disable-line no-await-in-loop
	expect(listAnalysisSources.mock.calls.length).toBe(n);
});
