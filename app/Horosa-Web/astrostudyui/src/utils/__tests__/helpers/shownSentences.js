/* eslint-env jest */
// 「页面上由引擎现拼的句子,英文 / 日文界面里都有译文」这类检查共用的一套:
// 收句子(say / page / strings)→ 放进页面分区、走与软件里同一个显示层(convertForDisplayNow)→ 看还剩什么。
import { renderToStaticMarkup } from 'react-dom/server';
import { toEn, setHelpTable as helpEn } from '../../scriptConvert/enConverter';
import { toJa, setKanjiBase, setHelpTable as helpJa } from '../../scriptConvert/jaConverter';
import { toHant, toHantClassic } from '../../scriptConvert/hantConverter';
import { strayHans } from './strayHans';

const SM = require('../../scriptMode');
const HELP = { en: require('../../scriptConvert/en/help.json'), ja: require('../../scriptConvert/ja/help.json') };
const HAN = /[㐀-鿿]/;

/** 固定种子的随机:每次跑的都是同一批 */
export function seeded(n){
	let seed = n;
	const rnd = ()=>{ seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
	return { rnd, pick: (a)=>a[Math.floor(rnd() * a.length)] };
}

export const PAGES = [];   // [分区, 出处, html]
const esc = (s)=>`${s}`.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const said = new Set();
export const say = (scope, at, text)=>{ const t = `${text === undefined || text === null ? '' : text}`.trim(); const k = `${scope}|${t}`; if(HAN.test(t) && !said.has(k)){ said.add(k); PAGES.push([scope, at, `<p>${esc(t)}</p>`]); } };
export const page = (scope, at, node)=>{ PAGES.push([scope, at, renderToStaticMarkup(node)]); };

export const strings = (scope, at, x, skip)=>{ if(typeof x === 'string'){ say(scope, at, x); }else if(x && typeof x === 'object'){ Object.keys(x).forEach((k)=>{ if(!skip.test(k)){ strings(scope, at, x[k], skip); } }); } };

// 四柱大字、河洛「含藏覆」(英文档另写字头)按字登,不译
const KEEP = '[data-hant-word], .shus-li, .shus-li-key i, .shus-luck-table, .horosa-en-keep, .horosa-script-keep, .horosa-script-classic, pre, svg, code';
async function left(mode, bad){
	SM.__resetScriptModeForTest(); setKanjiBase(toHant, toHantClassic);
	SM.__setEnConverterForTest(toEn); SM.__setJaConverterForTest(toJa); helpEn(HELP.en); helpJa(HELP.ja);
	await SM.applyScriptMode(mode);
	const out = new Map(), kanji = new Set(), pairs = new Map(); const box = document.createElement('div');
	PAGES.forEach(([scope, at, html])=>{
		box.setAttribute(SM.I18N_SCOPE_ATTR, scope); box.innerHTML = html;
		const raw = box.textContent;
		const own = process.env.SS_OUT ? [...box.querySelectorAll('*')].filter((e)=>!e.closest(KEEP) && [...e.childNodes].some((c)=>c.nodeType === 3 && HAN.test(c.nodeValue)) && !(e.parentElement !== box && [...e.parentElement.childNodes].some((c)=>c.nodeType === 3 && c.nodeValue.trim()))).map((e)=>[e, e.textContent]) : [];
		SM.convertForDisplayNow(box);
		own.forEach(([e, zh])=>pairs.set(`${at}\t${zh}`, e.textContent));
		const w = document.createTreeWalker(box, 4); let n = w.nextNode();
		while(n){
			const t = `${n.nodeValue}`.trim();
			if(t && !out.has(`${at}|${t}`) && !(n.parentElement && n.parentElement.closest(KEEP)) && bad(t)){ out.set(`${at}|${t}`, [at, t, raw.length < 160 ? raw : '']); }
			if(process.env.SS_OUT && mode === SM.UI_JA && !/[ぁ-んァ-ン]/.test(t) && (t.match(/[㐀-鿿]/g) || []).length > 5 && !(n.parentElement && n.parentElement.closest(KEEP))){ kanji.add(`${at}\t${t}`); }
			n = w.nextNode();
		}
	});
	const list = Array.from(out.values());
	if(process.env.SS_OUT){ require('fs').writeFileSync(`${process.env.SS_OUT}/pairs_${mode}.json`, JSON.stringify([...pairs], null, 0)); }
	if(process.env.SS_OUT && kanji.size){ require('fs').writeFileSync(`${process.env.SS_OUT}/kanji.txt`, [...kanji].join('\n')); }
	if(process.env.SS_OUT){ require('fs').writeFileSync(`${process.env.SS_OUT}/ss_${mode}.json`, JSON.stringify(list, null, 1)); }
	return list;
}
// 一行里半截日文、半截还是中文的也算漏(整行有假名,单看整行看不出):按标点切开,逐段看有没有日文不这样用的字
const JA_PART = /[、。，；：:;（）()「」『』【】[\]/／·・|｜=＝+＋→—\s,.？！?!…]+/;
const CN_ONLY = /[这没么们给从哪怎虽刚却每把亦]|(?:^|[^給賦関寄授参付])与|之[人处]|两/;
const halfDone = (t)=>/[ぁ-ん]/.test(t) && t.split(JA_PART).some((x)=>x.length > 2 && !/[ぁ-ゖァ-ヺ]/.test(x) && CN_ONLY.test(x));
const JA_TEKI = /(自然|社会|古典|物質|性|基本|中心)的|的中|的(?=[、。・]|$)|不在(?=[、。]|$)|目的|交差|[終完]了|了[解承]/g;   // 日文自己也这样写(「衝動的、」「不在、」),不算照搬
const plainEn = (t)=>t.replace(/[㐀-鿿]{1,3} (?=[A-Z][a-z]+)/g, '');   // 「丙午 Bing Wu」是有意留的

/** makers 逐个跑一遍收句子,再各断言一次:够多 / 英文不剩汉字 / 日文没有整句照搬 */
export function shownSentenceTests(makers, atLeast){
	const FAILED = [];
	beforeAll(()=>{ SM.__resetScriptModeForTest(); makers.forEach((f)=>{ try{ f(); }catch(e){ FAILED.push(`${f.name}: ${e.stack.split('\n').slice(0, 3).join(' ')}`); } }); });
	afterEach(()=>{ SM.__resetScriptModeForTest(); document.body.innerHTML = ''; });
	test('收到的句子够多,各处都走到', ()=>{
		const by = {}; PAGES.forEach(([, at])=>{ by[at] = (by[at] || 0) + 1; });
		if(process.env.SS_OUT){ require('fs').writeFileSync(`${process.env.SS_OUT}/ss_count.json`, JSON.stringify(by, null, 1)); }
		expect(FAILED).toEqual([]);
		expect(PAGES.length).toBeGreaterThan(atLeast);
	});
	test('🔴 英文界面:一句不剩汉字', async ()=>{
		const l = await left(SM.UI_EN, (t)=>HAN.test(plainEn(t)));
		expect(l.map((x)=>x.join(' | ')).slice(0, 60)).toEqual([]);
	});
	test('🔴 日文界面:没有整句照搬的中文', async ()=>{
		const l = await left(SM.UI_JA, (t)=>strayHans(t).length > 0 || halfDone(t) || (!/[ぁ-ん]/.test(t.replace(JA_TEKI, 'な')) && /[的了这没把么们给从哪怎差虽刚却每个]|不在|最好|可以|不是|就是|这|约 |岁/.test(t)));
		expect(l.map((x)=>x.join(' | ')).slice(0, 60)).toEqual([]);
	});
}
