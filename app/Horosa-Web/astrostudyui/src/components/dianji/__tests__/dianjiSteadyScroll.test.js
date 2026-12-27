// 典籍阅读器滚动:一帧只重画一次、没变的段落沿用上次的元素。
// 守:① 每个滚动帧至多一次重画;② 滚动时只有「亮着的 / 键盘停在的」那几段重画,别的段落一次不画;
// ③ 与「逐样交、每次整卷重造」的做法逐步比:画面、面包屑、目录高亮、状态栏、记住的位置完全一样 —— 中间穿插改显示、收藏、查找、划线、专注、翻卷(漏了哪一样依赖,那一步就会停在旧样子)。
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';

const mockDrawn = {};
jest.mock('../reader/blocks', ()=>{
	const real = jest.requireActual('../reader/blocks');
	return { __esModule: true, ...real, BlockView: (p)=>{ mockDrawn.n = (mockDrawn.n || 0) + 1; return real.BlockView(p); } };
});
jest.mock('../../../services/dianji', ()=>({
	__esModule: true, DIANJI_ERRORS: {}, dianjiErrorText: (e)=>`ERR:${e && e.message}`,
	fetchDianjiBook: jest.fn(), fetchDianjiChapter: jest.fn(), searchDianji: jest.fn(), peekDianjiChapter: ()=>null, warmDianjiChapter: jest.fn(),
	peekDianjiScanPage: jest.fn(()=>''), warmDianjiScanPages: jest.fn(()=>undefined), fetchDianjiScanPage: jest.fn(),
	fetchDianjiFigureStatus: jest.fn(async ()=>({ installed: 0, total: 0 })), fetchDianjiFigure: jest.fn(), DIANJI_FIGURES_CHANGED_EVENT: 'x',
}));
jest.mock('../../../services/xuanshi', ()=>({ __esModule: true, fetchFigures: jest.fn(async ()=>({ items: [{ name: '萬民英', slug: 'wmy', dynasty: '明', one_liner: '明代命理家' }] })), fetchTechniques: jest.fn(async ()=>({ items: [{ name: '飛刃', slug: 'feiren', category: '神煞', one_liner: '羊刃对冲之位' }] })), fetchCelestialTerms: jest.fn(async ()=>({ items: [] })) }));
import DianJiReader from '../DianJiReader';
import { fetchDianjiBook, fetchDianjiChapter } from '../../../services/dianji';
import { listDianjiRecent } from '../../../utils/dianjiState';

if(!window.matchMedia){ window.matchMedia = (q)=>({ matches: false, media: q, addListener: ()=>{}, removeListener: ()=>{}, addEventListener: ()=>{}, removeEventListener: ()=>{}, dispatchEvent: ()=>false }); }
if(!Element.prototype.scrollIntoView){ Element.prototype.scrollIntoView = ()=>{}; }

const N = 60;
const STEP = 100;   // 假版面:每段 100 高,可见区 500
const mk = (c)=>{
	const blocks = Array.from({ length: N }, (_, i)=>(i % 10 === 0 ? { k: 'h', lv: i % 20 ? 2 : 1, t: `第${c}卷篇${i}` }
		: { k: 'p', t: `第${c}卷第${i}段,萬民英論飛刃與天道,坤元合德機緘通。`, pb: i % 7 === 3 ? [[0, `00${c}-${i}a`], [6, `00${c}-${i}b`]] : undefined }));
	return { idx: c, title: `卷${c}`, layout: 'columns', firstPage: `00${c}-1a`, outline: blocks.map((b, i)=>({ ...b, para: i })).filter((b)=>b.k === 'h').map((b)=>({ lv: b.lv, t: b.t, para: b.para })), blocks, basePages: [{ id: `00${c}-1a`, lines: ['一'] }, { id: `00${c}-3a`, lines: ['二'] }, { id: `00${c}-3b`, lines: ['三'] }] };
};
const CH = [mk(0), mk(1)];
const BOOK = { id: 'dts', title: '滴天髓', author: '', dynasty: '明', category: '八字', layout: 'columns', headCount: 12, caveats: [], source: { name: 'K', license: 'CC' },
	chapters: CH.map((c)=>({ idx: c.idx, title: c.title, charCount: 900, heads: c.outline })) };

let host; let commits; let frames;
const flush = async (ms = 15)=>{ await act(async ()=>{ await new Promise((r)=>setTimeout(r, ms)); }); };
const $ = (s)=>host.querySelector(s);
const click = (el)=>act(()=>{ el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); });
const key = (el, k)=>act(()=>{ el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); });
let setPrefs;
function Host(){
	const [st, setSt] = React.useState({ sidePanel: true, sideTab: 'ent', layer: 'reading', showParaNo: true, showPages: true, entities: true });
	const [marks, setMarks] = React.useState([]);
	const [chapter, setChapter] = React.useState(0);
	setPrefs = (p)=>setSt((s)=>({ ...s, ...p }));
	return <React.Profiler id="r" onRender={()=>{ commits += 1; }}><DianJiReader bookId="dts" chapter={chapter} width={1600} paraActs="always" {...st} marks={marks} onMarks={setMarks} onPrefs={setPrefs} onChapter={(n)=>setChapter(n)} onBack={()=>{}} onWarm={()=>{}} /></React.Profiler>;
}
// 真的滚动帧:rAF 收起来由测试逐帧放
const runFrame = ()=>{ const q = frames; frames = []; q.forEach((f)=>f(performance.now())); };
const scrollTo = (y)=>{ const box = $('.dianji-reader-text'); box.scrollTop = y; box.dispatchEvent(new Event('scroll')); runFrame(); };
const snap = ()=>{ const c = host.cloneNode(true); return c.innerHTML.replace(/rc[-_]\w+[-_]?\w*_?\d+/g, 'rc').replace(/xq-[\w-]*\d+/g, 'xq').replace(/data-ann="[^"]*"/g, 'data-ann="批注"'); };

const PROTO = {
	offsetParent(){ return this.matches('[data-p]') ? this.closest('.dianji-reader-text') : (this.closest('[data-p]') || this.parentNode); },
	offsetTop(){ return this.matches('[data-p]') ? Number(this.getAttribute('data-p')) * STEP : (this.matches('[data-pb]') ? Array.from(this.closest('[data-p]').querySelectorAll('[data-pb]')).indexOf(this) * 60 : 0); },
	offsetHeight(){ return this.matches('[data-p]') ? STEP : 0; },
	clientHeight(){ return this.matches('.dianji-reader-text') ? 500 : 0; },
	scrollHeight(){ return this.matches('.dianji-reader-text') ? N * STEP : 0; },
};
const saved = {};
beforeEach(()=>{
	window.localStorage.clear(); commits = 0; frames = [];
	fetchDianjiBook.mockResolvedValue(BOOK); fetchDianjiChapter.mockImplementation(async (id, n)=>CH[n]);
	Object.keys(PROTO).forEach((k)=>{ saved[k] = Object.getOwnPropertyDescriptor(HTMLElement.prototype, k); Object.defineProperty(HTMLElement.prototype, k, { configurable: true, get: PROTO[k] }); });
	jest.spyOn(window, 'requestAnimationFrame').mockImplementation((f)=>{ frames.push(f); return frames.length; });
	jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(()=>{});
	host = document.createElement('div'); document.body.appendChild(host);
});
afterEach(()=>{
	act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove(); document.body.innerHTML = '';
	Object.keys(PROTO).forEach((k)=>{ if(saved[k]){ Object.defineProperty(HTMLElement.prototype, k, saved[k]); }else{ delete HTMLElement.prototype[k]; } });
	jest.restoreAllMocks();
});
const open = async ()=>{ act(()=>{ ReactDOM.render(<Host />, host); }); await flush(40); await flush(); };

test('每个滚动帧至多重画一次;滚动时只有读着的那几段重画', async ()=>{
	await open();
	expect(host.querySelectorAll('[data-p]').length).toBe(N);
	let worst = 0; mockDrawn.n = 0;
	for(let y = 0; y <= 5400; y += 180){ commits = 0; scrollTo(y); worst = Math.max(worst, commits); }
	expect(worst).toBe(1);
	expect($('.dianji-p.is-reading').getAttribute('data-p')).toBe('56');
	expect(mockDrawn.n).toBeLessThanOrEqual(31 * 4);   // 31 帧,每帧至多「亮着的」与「键盘停在的」一出一进
});

test('与逐样交、整卷重造的做法逐步一样', async ()=>{
	const run = async (sw)=>{
		window.localStorage.clear();
		if(sw){ window.localStorage.setItem('horosa.perf.dianjiSteadyScroll', sw); }
		host.remove(); host = document.createElement('div'); document.body.appendChild(host);
		const out = [];
		const put = async (name)=>{ await flush(); out.push([name, snap()]); };
		// 记住的位置停手 1.5 秒才落盘:等到了再比
		const kept = async (name)=>{ await flush(1700); out.push([name, JSON.stringify(listDianjiRecent().map(({ at, ts, time, ...r })=>r))]); };
		await open(); await put('打开');
		for(let y = 0; y <= 5600; y += 370){ scrollTo(y); await put(`滚到 ${y}`); }
		for(let y = 5200; y >= 900; y -= 430){ scrollTo(y); await put(`滚回 ${y}`); }
		await kept('记住位置');
		act(()=>setPrefs({ showParaNo: false })); await put('不显段号');
		act(()=>setPrefs({ showPages: false })); await put('不显页码');
		act(()=>setPrefs({ entities: false })); await put('不标人名');
		act(()=>setPrefs({ entities: true, showPages: true, showParaNo: true })); await put('都打开');
		act(()=>{ $('[data-p="12"] .dianji-handle').focus(); }); await put('焦点到第 12 段');
		key($('[data-p="12"] .dianji-handle'), 'h'); await put('选中整段');
		const color = host.querySelector('.dianji-selbar button[class*="color"], .dianji-selbar .dianji-swatch, .dianji-selbar button');
		click(color); await put('划线');
		act(()=>setPrefs({ zhupi: true })); await put('朱批');
		const find = host.querySelector('button[aria-label="在这一卷里查找"]');
		click(find); await flush(60);
		const inp = $('.dianji-findbar input');
		act(()=>{ Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, '飛刃'); inp.dispatchEvent(new Event('input', { bubbles: true })); });
		await flush(400); await put('查找');
		key(inp, 'Enter'); await put('下一处');
		scrollTo(2000); await put('查找时滚动');
		click($('.dianji-findbar-btn.is-close')); await put('关查找');
		act(()=>setPrefs({ layer: 'both' })); await put('对照'); scrollTo(2600); await put('对照滚动');
		act(()=>setPrefs({ layer: 'reading' })); await put('回阅读层');
		click($('button[data-dj-tb="focus"]')); await put('专注'); scrollTo(3300); await put('专注滚动');
		key(document.body, 'Escape'); await put('退出专注');
		click(Array.from(host.querySelectorAll('button')).find((b)=>/^下一/.test(b.getAttribute('aria-label') || ''))); await flush(60); await put('翻卷');
		scrollTo(1240); await put('新卷滚动');
		await kept('新卷记住位置');
		act(()=>{ ReactDOM.unmountComponentAtNode(host); });
		return out;
	};
	const a = await run('');
	const b = await run('0');
	expect(a.length).toBeGreaterThan(40);
	expect(a.map((x)=>x[0])).toEqual(b.map((x)=>x[0]));
	// 列出不同的那几步与头一处不同的上下文
	const apart = (x, y)=>{ let k = 0; while(x[k] === y[k]){ k += 1; } return [x.slice(Math.max(0, k - 60), k + 80), y.slice(Math.max(0, k - 60), k + 80)]; };
	expect(a.map((x, i)=>(x[1] === b[i][1] ? null : [x[0], ...apart(x[1], b[i][1])])).filter(Boolean)).toEqual([]);
	expect(new Set(a.map((x)=>x[1])).size).toBeGreaterThan(30);   // 每一步真的在变,不是两边都空
	expect(a[a.length - 1][1]).toContain('"chapter":1');
	expect(a.find((x)=>x[0] === '记住位置')[1]).toContain('"paragraph":9');
});
