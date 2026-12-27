// 阅读器这一侧的「问 AI」:专注阅读时问了看得见回答;右栏浮着时「自己问」焦点在输入框、Esc 收得起;答里的〔典1〕按原文找回那一段;
// 换卷途中不把上一卷的原文记成这一卷的;目录上一路扫过去不取卷;影印页还没到手不提前取后面的。
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';

jest.mock('../../../services/dianji', ()=>({
	__esModule: true, DIANJI_ERRORS: {}, dianjiErrorText: (e)=>`ERR:${e && e.message}`,
	fetchDianjiBook: jest.fn(), fetchDianjiChapter: jest.fn(), searchDianji: jest.fn(), peekDianjiChapter: ()=>null, warmDianjiChapter: jest.fn(),
	peekDianjiScanPage: jest.fn(()=>''), warmDianjiScanPages: jest.fn(()=>undefined), fetchDianjiScanPage: jest.fn(),
	fetchDianjiFigureStatus: jest.fn(async ()=>({ installed: 0, total: 0 })), fetchDianjiFigure: jest.fn(), DIANJI_FIGURES_CHANGED_EVENT: 'x',
}));
jest.mock('../../../services/xuanshi', ()=>({ __esModule: true, fetchFigures: jest.fn(async ()=>({ items: [] })), fetchTechniques: jest.fn(async ()=>({ items: [] })), fetchCelestialTerms: jest.fn(async ()=>({ items: [] })) }));
jest.mock('../../../utils/dianjiAskThreads', ()=>({ __esModule: true, ...jest.requireActual('../../../utils/dianjiAskThreads'), loadAskThread: ()=>Promise.resolve(), getAskThread: ()=>({ ready: true, conversationId: '', turns: [], busy: false }), askInThread: jest.fn(async ()=>null) }));
import DianJiReader from '../DianJiReader';
import DianJiToc from '../reader/DianJiToc';
import DianJiScan from '../reader/DianJiScan';
import useAskColumn from '../reader/useAskColumn';
import { fetchDianjiBook, fetchDianjiChapter, fetchDianjiScanPage, peekDianjiScanPage, warmDianjiScanPages } from '../../../services/dianji';
import { askInThread } from '../../../utils/dianjiAskThreads';
import { normalizeDianjiState } from '../../../utils/dianjiState';

if(!window.matchMedia){ window.matchMedia = (q)=>({ matches: false, media: q, addListener: ()=>{}, removeListener: ()=>{}, addEventListener: ()=>{}, removeEventListener: ()=>{}, dispatchEvent: ()=>false }); }
if(!Element.prototype.scrollIntoView){ Element.prototype.scrollIntoView = ()=>{}; }
const BOOK = { id: 'dts', title: '滴天髓', author: '', dynasty: '明', category: '八字', layout: 'prose', caveats: [], source: { name: 'K', license: 'CC' }, chapters: [{ idx: 0, title: '通神論', charCount: 90, heads: [] }, { idx: 1, title: '六親論', charCount: 70, heads: [] }] };
const CH = [{ idx: 0, title: '通神論', blocks: [{ k: 'p', t: '欲識三元萬法宗，先觀帝載與神功。' }, { k: 'p', t: '坤元合德機緘通，五氣偏全定吉凶。' }], outline: [] }, { idx: 1, title: '六親論', blocks: [{ k: 'p', t: '夫妻因緣宿世來。' }], outline: [] }];

let host;
const flush = async (ms = 20)=>{ await act(async ()=>{ await new Promise((r)=>setTimeout(r, ms)); }); };
const $ = (s)=>host.querySelector(s);
const click = (el)=>act(()=>{ el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); });
const key = (el, k)=>act(()=>{ el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); });
function Host({ width }){
	const [st, setSt] = React.useState({ sidePanel: false, sideTab: 'ent', layer: 'reading' });
	const [chapter, setChapter] = React.useState(0);
	return <DianJiReader bookId="dts" chapter={chapter} width={width} layer={st.layer} sideTab={st.sideTab} sidePanel={st.sidePanel} paraActs="always" marks={[]} onMarks={()=>{}} onPrefs={(p)=>setSt((s)=>({ ...s, ...p }))} onBack={()=>{}} onChapter={(n)=>setChapter(n)} />;
}
const open = async (width)=>{ act(()=>{ ReactDOM.render(<Host width={width} />, host); }); await flush(40); };
// 键盘选中整段(H)→ 工具条「问 AI」→ 第几项
const askFrom = async (item)=>{
	act(()=>{ $('[data-p="1"] .dianji-handle').focus(); }); await flush();
	key($('[data-p="1"] .dianji-handle'), 'h'); await flush();
	click(Array.from(host.querySelectorAll('.dianji-selbar button')).find((b)=>/问 AI/.test(b.textContent))); await flush(60);
	const it = Array.from(document.querySelectorAll('.ant-dropdown:not(.ant-dropdown-hidden) .ant-dropdown-menu-item'));
	click(it[item]); await flush(80);
};
beforeEach(()=>{
	window.localStorage.clear(); askInThread.mockClear();
	fetchDianjiBook.mockResolvedValue(BOOK); fetchDianjiChapter.mockImplementation(async (id, n)=>CH[n]);
	host = document.createElement('div'); document.body.appendChild(host);
	Object.defineProperty(HTMLElement.prototype, 'offsetParent', { configurable: true, get(){ return this.parentNode; } });
});
afterEach(()=>{ act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove(); document.body.innerHTML = ''; delete HTMLElement.prototype.offsetParent; });

test('专注阅读时在书上问:退出专注、右栏打开,问的就是选中的那一段', async ()=>{
	await open(1600);
	click($('button[data-dj-tb="focus"]')); await flush();
	expect($('.dianji-reader').className).toContain('is-focus');
	await askFrom(0);
	expect($('.dianji-reader').className).not.toContain('is-focus');
	expect(!!$('.dianji-ask')).toBe(true);
	expect(askInThread).toHaveBeenCalledWith('dianji:dts', expect.objectContaining({ kind: 'explain', subject: expect.objectContaining({ para: 1, exact: CH[0].blocks[1].t }) }));
});

test('右栏浮在正文上时「自己问」:收起再问也一样,焦点在输入框里,不被页签抢走', async ()=>{
	await open(700);
	await askFrom(4);
	expect(document.activeElement.tagName).toBe('TEXTAREA');
	click($('button[data-dj-tb="side"]')); await flush(40);
	expect(!!$('.dianji-ask')).toBe(false);
	await askFrom(4);
	expect(document.activeElement.tagName).toBe('TEXTAREA');
});

test('右栏浮在正文上时在问 AI 的输入框里按 Esc:收起右栏(不是退出阅读);打的字还在', async ()=>{
	await open(700);
	await askFrom(4);
	act(()=>{ const e = $('.dianji-ask-box textarea'); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(e, '何解'); e.dispatchEvent(new Event('input', { bubbles: true })); });
	key($('.dianji-ask-box textarea'), 'Escape'); await flush();
	expect(!!$('.dianji-ask')).toBe(false);
	click($('button[data-dj-tb="side"]')); await flush(40);
	expect($('.dianji-ask-box textarea').value).toBe('何解');
});

// ── 钩子 ──
let hook;
const Probe = (p)=>{ hook = useAskColumn(p); return null; };
const base = (over)=>({ book: BOOK, mine: false, idx: 0, ready: true, chapterTitle: '通神論', blocks: CH[0].blocks, nums: [1, 2], texts: CH[0].blocks.map((b)=>b.t), plainTexts: CH[0].blocks.map((b)=>b.t), sel: null, readPara: 0,
	study: { saveAnswer: jest.fn(), askElsewhere: jest.fn() }, openSideAt: ()=>{}, jumpPara: jest.fn(), onChapter: jest.fn(), pageOf: ()=>'', ...over });
const mount = (p)=>{ act(()=>{ ReactDOM.render(<Probe {...p} />, host); }); return p; };

test('点〔典1〕:书库更新后段号变了,按原文找回那一段;问整卷的到那一卷;换卷途中没有「这一段」可问', ()=>{
	const p = mount(base());
	const t = { chapter: 0, subject: { ...BOOK, para: 0, paragraph: CH[0].blocks[1].t } };
	hook.panel.onJump({ chapter: 0, paragraph: 0 }, t);
	expect(p.jumpPara).toHaveBeenCalledWith(1);
	hook.panel.onJump({ chapter: 0, paragraph: 1 }, t);
	expect(p.jumpPara).toHaveBeenLastCalledWith(1);
	hook.panel.onJump({ chapter: 1, paragraph: null }, { chapter: 1, subject: { paragraph: '整卷' } });
	expect(p.onChapter).toHaveBeenCalledWith(1, null, [], undefined, undefined);
	expect(hook.panel.reading().paragraph).toBe(CH[0].blocks[0].t);
	expect(hook.panel.whole().label).toBe('这一卷');
	mount(base({ idx: 1, ready: false }));
	expect([hook.panel.reading().paragraph, hook.panel.whole().paragraph]).toEqual(['', '']);
	mount(base({ texts: ['', ''], sel: { para: 0, start: 0, end: 0 } }));   // 空段上不出错
	expect(hook.panel.selection.paragraph).toBe('');
});

test('到 AI 分析接着问:自己打的问题没问成,也带过去', ()=>{
	const p = mount(base());
	const t = { kind: 'free', ask: '印星在哪', exact: '', label: '第 1 段', answer: '', subject: { book: 'dts', chapter: 0, anchor: {} } };
	hook.panel.onElsewhere(t);
	expect(p.study.askElsewhere).toHaveBeenLastCalledWith(expect.anything(), 'free', { question: '印星在哪', answer: '' });
	hook.panel.onElsewhere({ ...t, kind: 'explain', ask: '' });
	expect(p.study.askElsewhere).toHaveBeenLastCalledWith(expect.anything(), 'explain', null);
});

test('存回书上 / 复制:〔典N〕换成注号、末尾列出处(离开这一栏,这一问自己的编号对不上)', ()=>{
	const p = mount(base());
	const t = { kind: 'explain', ask: '', exact: '甲木', label: '第 1 段', answer: '甲木「參天」〔典1〕，另見〔典2〕。', cites: { 1: { name: '《滴天髓》天干 第 1 段' }, 2: { name: '《窮通寶鑑》三春甲木' } }, subject: { book: 'dts', chapter: 0, anchor: {} } };
	hook.panel.onSave(t);
	const saved = p.study.saveAnswer.mock.calls[p.study.saveAnswer.mock.calls.length - 1][1];
	expect(saved).toBe(hook.panel.plainAnswer(t));
	expect(saved).not.toContain('〔典');
	expect(saved).toContain('甲木「參天」¹，另見²。');
	expect(saved).toContain('¹ 《滴天髓》天干 第 1 段');
	expect(saved).toContain('² 《窮通寶鑑》三春甲木');
});

test('目录:指针一路扫过去不取卷,停住的那一卷才取', async ()=>{
	const got = [];
	const chapters = Array.from({ length: 30 }, (_, i)=>({ idx: i, title: `卷${i}`, charCount: 1, heads: [] }));
	act(()=>{ ReactDOM.render(<DianJiToc chapters={chapters} current={0} curPara={-1} onGo={()=>{}} onWarm={(n)=>got.push(n)} />, host); });
	const rows = Array.from(host.querySelectorAll('.dianji-toc-ch'));
	const over = (el, from)=>act(()=>{ el.dispatchEvent(new MouseEvent('pointerover', { bubbles: true, relatedTarget: from })); if(from){ from.dispatchEvent(new MouseEvent('pointerout', { bubbles: true, relatedTarget: el })); } });
	for(let i = 1; i < 20; i += 1){ over(rows[i], rows[i - 1]); }
	expect(got).toEqual([]);
	await flush(120);
	expect(got).toEqual([19]);
});

test('影印本:这一页到手以后才备后面几页(快翻时不为路过的每一页各取一串)', async ()=>{
	const have = { 1: 'blob:1' };
	peekDianjiScanPage.mockImplementation((f, p)=>have[p] || '');
	let done;
	fetchDianjiScanPage.mockImplementation((f, p)=>new Promise((r)=>{ done = ()=>{ have[p] = `blob:${p}`; r(have[p]); }; }));
	const scans = [{ file: 'f', pages: 50 }];
	const show = (page)=>act(()=>{ ReactDOM.render(<DianJiScan scans={scans} vol={0} onVol={()=>{}} page={page} onPage={()=>{}} title="" />, host); });
	show(1);
	expect(warmDianjiScanPages.mock.calls.map((c)=>c[1])).toEqual([1]);
	show(2); show(3);
	expect(warmDianjiScanPages.mock.calls.map((c)=>c[1])).toEqual([1]);
	await act(async ()=>{ done(); await Promise.resolve(); });
	expect(warmDianjiScanPages.mock.calls.map((c)=>c[1])).toEqual([1, 3]);
});

test('大屏上拖到多宽就记多宽(放不下时阅读器再收)', ()=>{
	expect(normalizeDianjiState({ sideWidth: 1700 }).sideWidth).toBe(1700);
});

describe('只开着底本层时去某一段', ()=>{
	let layer;
	const Jump = ({ hl })=>{
		const [st, setSt] = React.useState({ sidePanel: false, sideTab: 'ent', layer: 'base' });
		layer = st.layer;
		return <DianJiReader bookId="dts" chapter={0} highlight={hl} width={1600} layer={st.layer} sideTab={st.sideTab} sidePanel={st.sidePanel} paraActs="always" marks={[]} onMarks={()=>{}} onPrefs={(p)=>setSt((s)=>({ ...s, ...p }))} onChapter={()=>{}} onExit={()=>{}} />;
	};
	const go = async (hl)=>{ act(()=>{ ReactDOM.render(<Jump hl={hl} />, host); }); await flush(60); await flush(60); };
	beforeEach(()=>{ fetchDianjiChapter.mockImplementation(async (id, n)=>({ ...CH[n] })); });
	test('🔴 从检索结果点进来:换回阅读层,那一段在画面上、词还标着', async ()=>{
		await go({ paragraph: 1, queries: ['坤元'] });
		expect(layer).toBe('reading');
		expect($('[data-p="1"]').textContent).toContain('坤元合德');
		expect($('[data-p="1"] mark, [data-p="1"] .dianji-hit')).toBeTruthy();
	});
	test('没指定段落:留在底本层', async ()=>{ await go(null); expect(layer).toBe('base'); });
	test('已经打开着,再点本卷另一处:也换过去', async ()=>{
		await go(null);
		await go({ paragraph: 1, queries: ['坤元'] });
		expect(layer).toBe('reading');
	});
});
