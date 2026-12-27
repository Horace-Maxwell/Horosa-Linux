// 典籍翻卷:先画眼前两屏,其余逐帧补。守:头一次画的段数只有眼前那些;补完的整块内容、落点与一次画完的一字不差;
// 要用到后面段落的动作一来当场补齐(⌘F、End、点正文、滚到附近、选中一段字);连着翻不白补;开书接着读、跳到某一段时照旧整卷画。
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';

jest.mock('../../../services/dianji', ()=>({
	__esModule: true, DIANJI_ERRORS: {}, dianjiErrorText: (e)=>`ERR:${e && e.message}`,
	fetchDianjiBook: jest.fn(), fetchDianjiChapter: jest.fn(), searchDianji: jest.fn(), peekDianjiChapter: jest.fn(), warmDianjiChapter: jest.fn(),
	peekDianjiScanPage: jest.fn(()=>''), warmDianjiScanPages: jest.fn(()=>undefined), fetchDianjiScanPage: jest.fn(),
	fetchDianjiFigureStatus: jest.fn(async ()=>({ installed: 0, total: 0 })), fetchDianjiFigure: jest.fn(), DIANJI_FIGURES_CHANGED_EVENT: 'x',
}));
jest.mock('../../../services/xuanshi', ()=>({ __esModule: true, fetchFigures: jest.fn(async ()=>({ items: [] })), fetchTechniques: jest.fn(async ()=>({ items: [] })), fetchCelestialTerms: jest.fn(async ()=>({ items: [] })) }));
import DianJiReader from '../DianJiReader';
import { firstFill, FILL_STEP } from '../reader/useChapterFill';
import { fetchDianjiBook, fetchDianjiChapter, peekDianjiChapter } from '../../../services/dianji';
import { touchDianjiRecent } from '../../../utils/dianjiState';

const KEY = 'horosa.perf.dianjiTurnSlices';
if(!window.matchMedia){ window.matchMedia = (q)=>({ matches: false, media: q, addListener: ()=>{}, removeListener: ()=>{}, addEventListener: ()=>{}, removeEventListener: ()=>{}, dispatchEvent: ()=>false }); }
if(!Element.prototype.scrollIntoView){ Element.prototype.scrollIntoView = ()=>{}; }
const N = 420;
const mk = (c)=>({ idx: c, title: `卷${c}`, layout: 'columns', firstPage: `00${c}-1a`, outline: [], basePages: [], blocks: Array.from({ length: N }, (_, i)=>(i % 50 === 0 ? { k: 'h', lv: 1, t: `第${c}卷篇${i}` } : { k: 'p', t: `第${c}卷第${i}段,坤元合德。`, pb: i % 9 === 4 ? [[3, `00${c}-${i}a`]] : undefined })) });
const CH = [mk(0), mk(1), mk(2)];
const BOOK = { id: 'dts', title: '滴天髓', author: '', dynasty: '明', category: '八字', layout: 'columns', caveats: [], source: { name: 'K', license: 'CC' }, chapters: CH.map((c)=>({ idx: c.idx, title: c.title, charCount: 900, heads: [] })) };
let host; let frames; let setChapter;
const flush = async (ms = 10)=>{ await act(async ()=>{ await new Promise((r)=>setTimeout(r, ms)); }); };
const runFrame = ()=>{ const q = frames; frames = []; act(()=>{ q.forEach((f)=>f(0)); }); };
const text = ()=>host.querySelector('.dianji-reader-text');
const filled = ()=>host.querySelectorAll('[data-p]:not(.is-wait)').length;
const next = ()=>act(()=>{ Array.from(host.querySelectorAll('button')).find((b)=>/^下一/.test(b.getAttribute('aria-label') || '')).dispatchEvent(new MouseEvent('click', { bubbles: true })); });
function Host({ highlight }){
	const [chapter, set] = React.useState(0);
	const [st, setSt] = React.useState({ sidePanel: true, sideTab: 'about', layer: 'reading' });
	setChapter = set;
	return <DianJiReader bookId="dts" chapter={chapter} highlight={highlight} width={1600} paraActs="always" {...st} marks={[]} onMarks={()=>{}} onPrefs={(p)=>setSt((s)=>({ ...s, ...p }))} onChapter={(n)=>set(n)} onBack={()=>{}} />;
}
const PROTO = {
	offsetParent(){ return this.matches('[data-p]') ? this.closest('.dianji-reader-text') : (this.closest('[data-p]') || this.parentNode); },
	offsetTop(){ return this.matches('[data-p]') ? Number(this.getAttribute('data-p')) * 40 : 0; },
	offsetHeight(){ return this.matches('[data-p]') ? 40 : 0; },
	clientHeight(){ return this.matches('.dianji-reader-text') ? 600 : 0; },
	scrollHeight(){ return this.matches('.dianji-reader-text') ? N * 40 : 0; },
};
const saved = {};
beforeEach(()=>{
	window.localStorage.clear(); frames = [];
	fetchDianjiBook.mockResolvedValue(BOOK); fetchDianjiChapter.mockImplementation(async (id, n)=>CH[n]); peekDianjiChapter.mockImplementation((id, n)=>CH[n]);
	Object.keys(PROTO).forEach((k)=>{ saved[k] = Object.getOwnPropertyDescriptor(HTMLElement.prototype, k); Object.defineProperty(HTMLElement.prototype, k, { configurable: true, get: PROTO[k] }); });
	jest.spyOn(window, 'requestAnimationFrame').mockImplementation((f)=>{ frames.push(f); return frames.length; });
	jest.spyOn(window, 'cancelAnimationFrame').mockImplementation((id)=>{ if(frames[id - 1]){ frames[id - 1] = ()=>{}; } });
	host = document.createElement('div'); document.body.appendChild(host);
});
afterEach(()=>{
	act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove();
	Object.keys(PROTO).forEach((k)=>{ if(saved[k]){ Object.defineProperty(HTMLElement.prototype, k, saved[k]); }else{ delete HTMLElement.prototype[k]; } });
	jest.restoreAllMocks();
});
const open = async (p = {})=>{ act(()=>{ ReactDOM.render(<Host {...p} />, host); }); await flush(30); };
const FIRST = firstFill(window.innerHeight, 18);

test('🔴 翻过去先画眼前两屏,逐帧补齐;补完的整块内容与落点同一次画完的一字不差', async ()=>{
	const run = async (sw)=>{
		window.localStorage.clear(); window.localStorage.setItem(KEY, sw); await open(); expect(filled()).toBe(N);     // 开书:整卷都在
		text().scrollTop = 900; next();
		const first = filled(), at = text().scrollTop; let n = 0;
		while(filled() < N && n < 30){ const was = filled(); runFrame(); n += 1; expect(filled() - was).toBeLessThanOrEqual(FILL_STEP); }
		await flush();
		const out = { first, at, n, html: text().innerHTML, h1: host.querySelector('h1').textContent };
		act(()=>{ ReactDOM.unmountComponentAtNode(host); });
		return out;
	};
	const a = await run('1'), b = await run('0');
	expect(b).toMatchObject({ first: N, n: 0 });
	expect(a.first).toBeLessThan(140); expect(a.first).toBeGreaterThanOrEqual(40);
	expect(a.n).toBeLessThanOrEqual(1 + Math.ceil((N - a.first) / FILL_STEP));   // 头一帧只画眼前两屏,往后每帧补一批
	expect([a.at, a.h1]).toEqual([0, '卷1']); expect([b.at, b.h1]).toEqual([0, '卷1']);
	expect(a.html).toBe(b.html);
	expect(a.html).not.toContain('is-wait');
});
test('🔴 要用到后面段落的动作:当场补齐;← → 翻卷的键与按钮不算,连着翻不白补', async ()=>{
	await open();
	const again = ()=>{ act(()=>setChapter((n)=>(n + 1) % 3)); expect(filled()).toBeLessThan(N); };
	const on = (el, ev)=>act(()=>{ el.dispatchEvent(ev); });
	again(); on(window, new KeyboardEvent('keydown', { key: 'End', bubbles: true })); expect(filled()).toBe(N);
	again(); on(window, new KeyboardEvent('keydown', { key: 'f', metaKey: true, bubbles: true })); expect(filled()).toBe(N);
	on(host.querySelector('.dianji-findbar-btn.is-close'), new MouseEvent('click', { bubbles: true }));
	again(); on(host.querySelector('[data-p="2"]'), new Event('pointerdown', { bubbles: true })); expect(filled()).toBe(N);
	again(); on(document.body, new Event('copy', { bubbles: true })); expect(filled()).toBe(N);
	again(); text().scrollTop = (filled() - 20) * 40; on(text(), new Event('scroll')); expect(filled()).toBe(N);
	again(); text().scrollTop = 40; on(text(), new Event('scroll')); expect(filled()).toBeLessThan(N);
	const n = filled();
	on(host.querySelector('[data-dj-tb="turn"] button'), new Event('pointerdown', { bubbles: true })); expect(filled()).toBe(n);
	on(window, new KeyboardEvent('keydown', { key: 'Shift', bubbles: true })); expect(filled()).toBe(n);
	act(()=>setChapter((x)=>(x + 1) % 3)); expect(filled()).toBe(n);                 // 上一卷没补完就翻走:新的一卷照样从头两屏起
	const sel = jest.spyOn(window, 'getSelection').mockReturnValue({ isCollapsed: false }); on(document, new Event('selectionchange')); sel.mockRestore(); expect(filled()).toBe(N);
	await flush(1300);
	again(); await flush(1300); expect(filled()).toBe(N);                              // 一直没有帧(窗口被盖住):到点也补齐
});
test('开书接着读上回那一段、跳到某一段:整卷一次画完,落点照旧', async ()=>{
	touchDianjiRecent({ book: 'dts', mine: false, title: '滴天髓', chapter: 0, chapterTitle: '卷0', paragraph: 200, head: CH[0].blocks[200].t });
	await open(); expect(filled()).toBe(N); expect(text().scrollTop).toBeGreaterThan(7000);
	act(()=>{ ReactDOM.unmountComponentAtNode(host); });
	await open({ highlight: { paragraph: 300, queries: ['坤元'] } }); expect(filled()).toBe(N);
	act(()=>setChapter(1)); expect(filled()).toBe(N);
	expect(FIRST).toBeGreaterThanOrEqual(40);
});
