// 日文界面(显示层 UI_JA 档):与英文档同一套整句 / 分区机制,对照外的字按汉字回落(只换字形);
// 盘面(svg)、逐字出图、古籍原文、用户起的名字只换字形不改写;切回中文逐字复原;存储写 'ja'。
import {
	SCRIPT_HANS, UI_EN, UI_JA, UI_JA_OFFERED, SCRIPT_LS_KEY, CLASSIC_SCOPE_CLASS, EN_KEEP_CLASS,
	applyScriptMode, setScriptMode, currentScriptMode, normalizeScriptMode, toDisplayScript, scriptWordAttrs,
	scriptOriginalNodeText, scriptNodeOffset,
	__resetScriptModeForTest, __setConverterForTest, __setEnConverterForTest, __setJaConverterForTest,
	__setJaConverterLoaderForTest, matchesUserQuery, scriptMatchIndex, scriptTextEquals,
	scriptMatchKey, scriptQueryVariants,
} from '../scriptMode';

const HANT = { 设: '設', 显: '顯', 择: '擇', 气: '氣', 门: '門' };
const fakeHant = (s)=>`${s}`.split('').map((c)=>HANT[c] || c).join('');
const SHAPE = { 设: '設', 显: '顕', 择: '択', 气: '気', 门: '門', '，': '、' };
const fakeKanji = (s)=>`${s}`.split('').map((c)=>SHAPE[c] || c).join('');
const JA = { 设置: '設定', 显示: '表示', 帮助: 'ヘルプ', 设置显示: '表示の設定' };
const fakeJa = (s)=>{ const t = `${s}`; const m = t.match(/^(\s*)([\s\S]*?)(\s*)$/); return Object.prototype.hasOwnProperty.call(JA, m[2]) ? `${m[1]}${JA[m[2]]}${m[3]}` : fakeKanji(t); };
const flush = ()=>new Promise((r)=>setTimeout(r, 0));

beforeEach(()=>{
	__resetScriptModeForTest();
	__setConverterForTest(fakeHant, (s)=>s);
	__setEnConverterForTest((s)=>s);
	__setJaConverterForTest(fakeJa, fakeKanji);
	try{ window.localStorage.clear(); }catch(e){ /* noop */ }
	document.body.innerHTML = '';
});
afterAll(()=>{
	__resetScriptModeForTest();
	__setJaConverterForTest(null);
	__setJaConverterLoaderForTest(null);
	__setEnConverterForTest(null);
});

describe('日文档:换字与复原', ()=>{
	it('对照里有的换日文,没有的只换字形;显示属性同样;lang = ja;切回简体逐字复原', async ()=>{
		document.body.innerHTML = '<div id="a" title="帮助"><span id="s">设置</span><span id="u">择日之气</span></div>';
		await applyScriptMode(UI_JA);
		expect(currentScriptMode()).toBe(UI_JA);
		expect(document.getElementById('s').textContent).toBe('設定');
		expect(document.getElementById('u').textContent).toBe('択日之気');
		expect(document.getElementById('a').getAttribute('title')).toBe('ヘルプ');
		expect(document.documentElement.getAttribute('lang')).toBe('ja');
		expect(document.documentElement.getAttribute('data-horosa-script')).toBe(UI_JA);
		await applyScriptMode(SCRIPT_HANS);
		expect(document.getElementById('s').textContent).toBe('设置');
		expect(document.getElementById('u').textContent).toBe('择日之气');
		expect(document.getElementById('a').getAttribute('title')).toBe('帮助');
		expect(document.documentElement.getAttribute('lang')).toBe('zh-Hans');
	});

	it('盘面(svg)里的字只换字形,不按对照改写', async ()=>{
		document.body.innerHTML = '<svg><text id="t">设置</text></svg><div class="horosa-glyph-board"><span id="g">显示</span></div>';
		await applyScriptMode(UI_JA);
		expect(document.getElementById('t').textContent).toBe('設置');
		expect(document.getElementById('g').textContent).toBe('顕示');
	});

	it('盘图上的悬停说明与朗读标签(title / aria-label / svg <title>)整句译,不留中文句子;古籍与用户起的名字仍只换字形', async ()=>{
		document.body.innerHTML = '<svg id="s" aria-label="设置"><title id="n">显示</title><text id="t" title="显示">设置</text></svg><p class="horosa-script-classic" id="c" title="设置">x</p><b class="horosa-en-keep" id="k" title="设置">y</b>';
		await applyScriptMode(UI_JA);
		expect(document.getElementById('s').getAttribute('aria-label')).toBe('設定');
		expect(document.getElementById('n').textContent).toBe('表示');
		expect(document.getElementById('t').getAttribute('title')).toBe('表示');
		expect(document.getElementById('t').textContent).toBe('設置');
		expect(document.getElementById('c').getAttribute('title')).toBe('設置');
		expect(document.getElementById('k').getAttribute('title')).toBe('設置');
	});

	it('盘角的说明行(标了 data-horosa-prose)照常译,同一张盘上的其余字仍只换字形', async ()=>{
		document.body.innerHTML = '<svg><text id="t">设置</text><text data-horosa-prose=""><tspan id="g">显示</tspan></text></svg>';
		await applyScriptMode(UI_JA);
		expect(document.getElementById('t').textContent).toBe('設置');
		expect(document.getElementById('g').textContent).toBe('表示');
	});

	it('逐字出图按整词换字形再取那一位', async ()=>{
		const a = scriptWordAttrs('择日', 0);
		const b = scriptWordAttrs('择日', 1);
		document.body.innerHTML = `<svg><text id="c0" data-hant-word="${a['data-hant-word']}" data-hant-idx="${a['data-hant-idx']}">择</text><text id="c1" data-hant-word="${b['data-hant-word']}" data-hant-idx="${b['data-hant-idx']}">日</text></svg>`;
		await applyScriptMode(UI_JA);
		expect(document.getElementById('c0').textContent).toBe('択');
		expect(document.getElementById('c1').textContent).toBe('日');
	});

	it('古籍原文与用户起的名字只换字形', async ()=>{
		document.body.innerHTML = `<div class="${CLASSIC_SCOPE_CLASS}"><span id="k">设置</span></div><span class="${EN_KEEP_CLASS}" id="n">设置</span>`;
		await applyScriptMode(UI_JA);
		expect(document.getElementById('k').textContent).toBe('設置');
		expect(document.getElementById('n').textContent).toBe('設置');
	});

	it('一个元素里几段文字节点拼成一句对照;整句没有对照时各段各自换形', async ()=>{
		document.body.innerHTML = '<p id="r"></p><p id="q"></p>';
		const r = document.getElementById('r');
		r.appendChild(document.createTextNode('设置'));
		r.appendChild(document.createTextNode('显示'));
		const q = document.getElementById('q');
		q.appendChild(document.createTextNode('择日'));
		q.appendChild(document.createTextNode('之门'));
		await applyScriptMode(UI_JA);
		expect(r.textContent.replace(/⁠/g, '')).toBe('表示の設定');
		expect(q.childNodes[0].nodeValue).toBe('択日');
		expect(q.childNodes[1].nodeValue).toBe('之門');
		await applyScriptMode(SCRIPT_HANS);
		expect(r.textContent).toBe('设置显示');
	});

	it('之后加进来的节点照样换(观察者)', async ()=>{
		await applyScriptMode(UI_JA);
		document.body.insertAdjacentHTML('beforeend', '<b id="late">设置</b>');
		await flush();
		expect(document.getElementById('late').textContent).toBe('設定');
	});

	it('英文 ↔ 日文 都从简体原文转', async ()=>{
		__setEnConverterForTest((s)=>(s === '设置' ? 'Settings' : s));
		document.body.innerHTML = '<span id="s">设置</span>';
		await applyScriptMode(UI_EN);
		expect(document.getElementById('s').textContent).toBe('Settings');
		await applyScriptMode(UI_JA);
		expect(document.getElementById('s').textContent).toBe('設定');
		await applyScriptMode(SCRIPT_HANS);
		expect(document.getElementById('s').textContent).toBe('设置');
	});

	it('图标 + 文字:文字自己有译文就用它,不把图标当占位去套「某某的显示」这类整行句式', async ()=>{
		const withIcon = (t)=>{ const m = `${t}`.match(/^([\uE000-\uE0FF])显示$/); return m ? `${m[1]}を見る` : fakeJa(t); };
		__setJaConverterForTest(withIcon, fakeKanji);
		document.body.innerHTML = '<button id="a"><svg></svg>显示</button><button id="b"><span class="ic"></span>显示</button><p id="c"><b>设置</b>显示</p>';
		await applyScriptMode(UI_JA);
		expect(['a', 'b', 'c'].map((k)=>document.getElementById(k).textContent)).toEqual(['表示', '表示', '設定を見る']);   // 前面真有字的,仍按整行译
	});

	it('字形 + 行星名:所标分区里写明照汉字的,不连字形整行去套「{0} 月 → {0} か月」', async ()=>{
		const months = (t)=>{ const m = `${t}`.match(/^([\uE000-\uE0FF]) 月$/); return m ? `${m[1]} か月` : fakeJa(t); };
		months.keepsInScope = (t, sc)=>`${t}`.trim() === '月' && /(^|\s)astropt(\s|$)/.test(`${sc}`);
		__setJaConverterForTest(months, fakeKanji);
		document.body.innerHTML = '<span data-horosa-i18n="astropt"><span id="a"><span>B</span> 月</span></span><span id="b"><b>3</b> 月</span>';
		await applyScriptMode(UI_JA);
		expect(['a', 'b'].map((k)=>document.getElementById(k).textContent)).toEqual(['B 月', '3 か月']);
		// 「{图标} {名}」在页面上是空格与「月」两个文字节点,合起来看也认得
		const host = document.createElement('div');
		host.innerHTML = '<span data-horosa-i18n="astropt"><span id="c"><span>B</span></span></span>';
		host.querySelector('#c').append(document.createTextNode(' '), document.createTextNode('月'));
		document.body.appendChild(host);
		await new Promise((r)=>setTimeout(r, 50));
		expect(document.getElementById('c').textContent.replace(/\u2060/g, '')).toBe('B 月');
	});
	it('真对照:星名分区的月照汉字,其余写日文的通行名', ()=>{
		// eslint-disable-next-line global-require
		const { toJa } = require('../scriptConvert/jaConverter');
		expect([' 月', '天'].map((c)=>toJa.keepsInScope(c, 'astropt'))).toEqual([true, true]);
		expect(toJa.keepsInScope('保存', 'astropt')).toBe(false);
		expect(['日', '水', '金', '天', '冥', '刑', '六合'].map((c)=>toJa(c, 'astropt'))).toEqual(['太陽', '水星', '金星', '天王星', '冥王星', 'スクエア', 'セクスタイル']);
	});

	it('原文与下标:译过的节点整段算命中,只换字形的节点逐字对应', async ()=>{
		document.body.innerHTML = '<span id="s">设置</span><span id="u">择日</span>';
		await applyScriptMode(UI_JA);
		const s = document.getElementById('s').firstChild;
		const u = document.getElementById('u').firstChild;
		expect(scriptOriginalNodeText(s)).toBe('设置');
		expect(scriptNodeOffset(s, 1, 'start')).toBe(0);
		expect(scriptNodeOffset(s, 1, 'end')).toBe(2);
		expect(scriptNodeOffset(u, 1, 'start')).toBe(1);
	});
});

describe('日文档:存储与对外', ()=>{
	it('normalize 认 ja;切换后存 ja;toDisplayScript 按当前档', async ()=>{
		expect(normalizeScriptMode('ja')).toBe(UI_JA);
		const r = await setScriptMode(UI_JA);
		expect(r.mode).toBe(UI_JA);
		expect(window.localStorage.getItem(SCRIPT_LS_KEY)).toBe('ja');
		expect(toDisplayScript('设置')).toBe('設定');
	});
	it('菜单给出日文档(正式包也给)', ()=>{
		expect(UI_JA_OFFERED).toBe(true);
	});
	it('加载:繁体转换器与日文对照都到了才切;日文对照加载失败留在简体', async ()=>{
		__setJaConverterForTest(null);
		__setJaConverterLoaderForTest(()=>Promise.resolve({ toJa: fakeJa, toJaKanji: fakeKanji, setKanjiBase: ()=>{}, setHelpTable: ()=>{} }), ()=>Promise.resolve({}));
		document.body.innerHTML = '<span id="s">设置</span>';
		await applyScriptMode(UI_JA);
		expect(document.getElementById('s').textContent).toBe('設定');
		await applyScriptMode(SCRIPT_HANS);
		__setJaConverterForTest(null);
		__setJaConverterLoaderForTest(()=>Promise.reject(new Error('x')), ()=>Promise.resolve({}));
		const actual = await applyScriptMode(UI_JA);
		expect(actual).toBe(SCRIPT_HANS);
		expect(document.getElementById('s').textContent).toBe('设置');
	});
});

describe('日文档:检索按看到的日本字形', ()=>{
	it('照屏幕输入的日本字形命中简体数据;简体照样命中;简体档仍原样比;不对着屏幕的调用方照旧', async ()=>{
		await applyScriptMode(UI_JA);
		expect(matchesUserQuery('择日之门', '択日')).toBe(true);     // 屏幕上是「択日之門」
		expect(matchesUserQuery('择日之门', '择日')).toBe(true);     // 直接输入简体
		expect(matchesUserQuery('择日之门', '擇日')).toBe(false);    // 繁体档的写法不是日文档屏幕上的字
		expect(scriptMatchIndex('今日择日', '択日')).toBe(2);
		expect(scriptTextEquals('设置', '設置')).toBe(true);
		expect(matchesUserQuery('择日', '択日', { anyScript: true })).toBe(false);   // anyScript 走繁简口径
		await applyScriptMode(SCRIPT_HANS);
		expect(matchesUserQuery('择日之门', '択日')).toBe(false);
	});
});

describe('日文档:日本字形折回(存检索条件 / 远端检索写法)', ()=>{
	const KEY = { 擇: '择', 曆: '历', 門: '门', 辯: '辩', 辨: '辨' };
	const fakeKey = (s)=>`${s}`.split('').map((c)=>KEY[c] || c).join('');
	const REV = { 択: ['擇'], 暦: ['曆'], 弁: ['辯', '辨'] };
	const fold = (s)=>`${s}`.split('').map((c)=>(REV[c] ? REV[c][0] : c)).join('');
	const formsOf = (c)=>(REV[c] ? REV[c].slice() : []);
	beforeEach(()=>{
		__setConverterForTest(fakeHant, fakeKey, { isTradOnlyChar: (c)=>!!KEY[c] && KEY[c] !== c, hansCandidatesOf: (c)=>(KEY[c] ? [KEY[c]] : []) });
		__setJaConverterForTest(fakeJa, fakeKanji, fold, formsOf);
	});

	it('日文档 scriptMatchKey 把日本字形折回简体;简体档 / anyScript 照旧', async ()=>{
		await applyScriptMode(UI_JA);
		expect(scriptMatchKey('択日')).toBe('择日');
		expect(scriptMatchKey('黄暦')).toBe('黄历');
		expect(scriptMatchKey('択日', { anyScript: true })).toBe('択日');   // 不对着屏幕:不折日本字形
		await applyScriptMode(SCRIPT_HANS);
		expect(scriptMatchKey('択日')).toBe('択日');
	});

	it('远端检索写法带上日本字形折回后的简繁写法;一形多源逐个给;原词不重复', async ()=>{
		await applyScriptMode(UI_JA);
		const v = scriptQueryVariants('黄暦', { anyScript: true });
		expect(v).toEqual(expect.arrayContaining(['黄历', '黄曆']));
		expect(v).not.toContain('黄暦');
		expect(v.length).toBeLessThanOrEqual(8);
		const w = scriptQueryVariants('弁', { anyScript: true });
		expect(w).toEqual(expect.arrayContaining(['辩', '辯', '辨']));
		expect(scriptQueryVariants('六爻', { anyScript: true })).not.toEqual(expect.arrayContaining(['六爻']));
	});
});

describe('带搜索的下拉:照屏幕上的译名也能搜到', ()=>{
	it('日文档输入「設定」搜到原文「设置」;英文档输入英文名搜到;原文照旧搜得到', async ()=>{
		const { scriptFilterBy } = require('../scriptMode');
		const byLabel = scriptFilterBy('label');
		await applyScriptMode(UI_JA);
		expect(byLabel('設定', { value: 'a', label: '设置' })).toBe(true);
		expect(byLabel('设置', { value: 'a', label: '设置' })).toBe(true);
		expect(byLabel('ヘルプ', { value: 'a', label: '设置' })).toBe(false);
		__setEnConverterForTest((s)=>({ 设置: 'Settings', 帮助: 'Help' }[`${s}`] || `${s}`));
		await applyScriptMode(UI_EN);
		expect(byLabel('sett', { value: 'a', label: '设置' })).toBe(true);
		expect(byLabel('help', { value: 'a', label: '设置' })).toBe(false);
		await applyScriptMode(SCRIPT_HANS);
		expect(byLabel('Settings', { value: 'a', label: '设置' })).toBe(false);
	});
});

describe('下拉搜索按当前页的译法比、不分大小写', ()=>{
	it('只有本页对照的选项(卦名)照屏幕上的译名搜得到;调用方要求区分大小写时译名照样不分', async ()=>{
		const { matchesOptionQuery } = require('../scriptMode');
		document.body.innerHTML = '<div id="root"><div id="horosa-main-tab-guazhan" aria-selected="true"></div></div>';
		__setEnConverterForTest((s, scope)=>(`${s}` === '乾为天' && `${scope || ''}`.split(/\s+/).indexOf('guazhan') >= 0 ? 'Qian (Heaven)' : `${s}`));
		await applyScriptMode(UI_EN);
		expect(matchesOptionQuery('乾为天', 'qian', { ci: false })).toBe(true);
		expect(matchesOptionQuery('乾为天', 'Heaven')).toBe(true);
		expect(matchesOptionQuery('乾为天', 'kun')).toBe(false);
		document.body.innerHTML = '<div id="root"><div id="horosa-main-tab-astrochart" aria-selected="true"></div></div>';
		expect(matchesOptionQuery('乾为天', 'qian')).toBe(false);
		await applyScriptMode(SCRIPT_HANS);
		document.body.innerHTML = '<div id="root"><div id="horosa-main-tab-guazhan" aria-selected="true"></div></div>';
		expect(matchesOptionQuery('乾为天', 'qian')).toBe(false);
	});
});
