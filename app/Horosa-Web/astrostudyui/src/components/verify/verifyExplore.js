// 「差别最大」:选定一边以后,把另一边的每一项在这批人里逐项比一遍,按差别排好。
//   做法同全表型关联扫描:每一项列四格表(人太少的不比),费希尔精确检验(双侧),再按错误发现率校正(一次比几百项,
//   单看哪一项的 p 都会冒出「显著」)。这里的数只作线索:真要下结论,换一批没看过的人照命题重新验。
//   判据在每个人身上判成 是 / 否 / 判不出 三值,只留这一格(1 / 0 / 2),起盘正文判完就丢。
import * as K from '../../../headless/verifyKernel';
import * as Runner from '../../utils/verify/appRunner';
import { casesFromMyCharts } from '../../utils/verify/myCharts';
import { splitContentSections } from '../../utils/aiExport/sectionFilter';
import { TECH_SECTIONS } from './verifyOptions';
import { giveWay } from '../../utils/giveWay';

export const MIN_SIDE = 5;      // 四格表的每一边至少这么多人才比(再少,差多少都是碰巧)
export const FIRST_N = 300;     // 先看这么多人;要多看再加
export const STEP_N = 300;

// ── 统计 ──
const LF = [0, 0];
const lnFact = (n)=>{ for(let i = LF.length; i <= n; i += 1){ LF[i] = LF[i - 1] + Math.log(i); } return LF[n]; };
const lnChoose = (n, k)=>lnFact(n) - lnFact(k) - lnFact(n - k);
// 费希尔精确检验,双侧(概率不大于观测那一格的各取值之和);浮点,与内核的精确分数差在 1e-9 以内,只拿来排线索
export function fisherTwoSided(a, b, c, d){
	const r1 = a + b; const c1 = a + c; const n = a + b + c + d;
	if(!n){ return 1; }
	const lo = Math.max(0, c1 - (n - r1)); const hi = Math.min(r1, c1);
	const base = lnChoose(n, c1);
	const pr = (k)=>Math.exp(lnChoose(r1, k) + lnChoose(n - r1, c1 - k) - base);
	const p0 = pr(a) * (1 + 1e-7);
	let s = 0;
	for(let k = lo; k <= hi; k += 1){ const x = pr(k); if(x <= p0){ s += x; } }
	return Math.min(1, s);
}
// 错误发现率校正(逐步上调):p 从小到大,q(i) = min(后面各项 p·m / 位次),不超过 1
export function bhAdjust(ps){
	const m = ps.length;
	const idx = ps.map((p, i)=>i).sort((x, y)=>ps[x] - ps[y]);
	const q = new Array(m); let run = 1;
	for(let r = m - 1; r >= 0; r -= 1){ const i = idx[r]; run = Math.min(run, (ps[i] * m) / (r + 1)); q[i] = run; }
	return q;
}
// 两列三值 → 四格表(任一格判不出的人不算)。side = 条件那一列
export function crossTable(cond, result, n){
	let a = 0; let b = 0; let c = 0; let d = 0;
	for(let i = 0; i < n; i += 1){ const x = cond[i]; const y = result[i]; if(x > 1 || y > 1){ continue; } if(x){ if(y){ a += 1; }else{ b += 1; } }else if(y){ c += 1; }else{ d += 1; } }
	return [a, b, c, d];
}
export const countYes = (bits, n)=>{ let k = 0; for(let i = 0; i < n; i += 1){ if(bits[i] === 1){ k += 1; } } return k; };

// 把 options 逐项和固定的一边比。fixed = 固定那一边的三值;role = options 是条件还是结果。回 { rows, tested, few }
export function rankOptions({ options, bitsOf, fixed, role, n, skipField }){
	const rows = []; let few = 0;
	const seen = new Set(); const mirror = new Set();
	options.forEach((o)=>{
		if(o.dup || (skipField && skipField.has(o.field))){ return; }
		const bits = bitsOf(o.id);
		if(!bits || seen.has(o.id)){ return; }
		seen.add(o.id);
		const t = role === 'cond' ? crossTable(bits, fixed, n) : crossTable(fixed, bits, n);
		const [a, b, c, d] = t;
		if(a + b < MIN_SIDE || c + d < MIN_SIDE || a + c < MIN_SIDE || b + d < MIN_SIDE){ few += 1; return; }
		// 正好是前面某一项的反面(男 / 女、某年以前 / 以后):同一件事,只留先出现的那一项
		const key = `${o.field || ''}|${(role === 'cond' ? [c, d, a, b] : [b, a, d, c]).join(',')}`;
		if(o.field && !o.tech && mirror.has(key)){ return; }
		mirror.add(`${o.field || ''}|${t.join(',')}`);
		const r1 = a / (a + b); const r0 = c / (c + d);
		rows.push({ opt: o, table: t, r1, r0, diff: r1 - r0, p: fisherTwoSided(a, b, c, d), q: 1 });
	});
	const q = bhAdjust(rows.map((r)=>r.p));
	rows.forEach((r, i)=>{ r.q = q[i]; });
	return { rows, tested: rows.length, few };
}
export function sortRows(rows, by){
	const abs = (r)=>Math.abs(r.diff);
	return rows.slice().sort(by === 'q' ? (x, y)=>(x.p - y.p) || (abs(y) - abs(x)) : (x, y)=>(abs(y) - abs(x)) || (x.p - y.p));
}

// ── 一批人 ──
// 同一批人、同一套排盘设置只起一次盘:存在本页的内存里(只存三值与资料,不存正文),最多留两批
const POOL = new Map(); const POOL_MAX = 2;
const keyOf = (cases)=>JSON.stringify(cases.mine ? { mine: cases.mine } : { c: cases.celebrities, o: cases.offset || 0 });
export function poolOf(cases){
	const key = keyOf(cases);
	let p = POOL.get(key);
	if(!p){ p = { key, cases: { ...cases }, list: [], done: false, bits: new Map(), at: {}, extra: new Map(), fp: '' }; }
	POOL.delete(key); POOL.set(key, p);
	while(POOL.size > POOL_MAX){ POOL.delete(POOL.keys().next().value); }
	return p;
}
export const clearPools = ()=>POOL.clear();

// 正在动鼠标、滚动、打字时先让路(起一张盘约二十毫秒,夹在手势里就是一顿一顿的)
let lastTouch = 0;
const touch = ()=>{ lastTouch = Date.now(); };
export function watchTouch(){
	const on = ['wheel', 'pointermove', 'pointerdown', 'keydown'];
	on.forEach((e)=>window.addEventListener(e, touch, { passive: true, capture: true }));
	return ()=>on.forEach((e)=>window.removeEventListener(e, touch, { capture: true }));
}
async function yieldNow(){
	await giveWay();
	let guard = 0;
	while(Date.now() - lastTouch < 120 && guard < 12){ guard += 1; await new Promise((r)=>{ setTimeout(r, 60); }); }   // 最多让一小会儿,不会一直等
}

// 取够 n 个人(名人库按命题的取法;我的命盘 = 全部)
export async function loadPeople(pool, n){
	const c = pool.cases;
	if(c.mine){
		// 命盘、人生事件、命主实况随时会改:每次数之前重读,变了就把算过的都作废
		const list = casesFromMyCharts({ mine: c.mine, limit: 2000 }); const sign = JSON.stringify(list.map((x)=>[x.fields, x.events]));
		if(pool.sign !== sign){ pool.list = list; pool.sign = sign; pool.bits.clear(); pool.at = {}; }
		pool.done = true;
		return pool.list.length;
	}
	if(pool.done || pool.list.length >= n){ return pool.list.length; }
	const load = Runner.celebrityCases;
	if(typeof load !== 'function'){ throw new Error('名人库没载入'); }
	const from = pool.list.length;
	const got = await load({ celebrities: c.celebrities, offset: (Number.isInteger(c.offset) ? c.offset : 0) + from, limit: n - from });
	if(pool.list.length === from){ pool.list = pool.list.concat(got.list.map((x)=>({ key: x.key, fields: x.fields, events: x.events, categories: x.categories }))); }
	if(got.list.length < n - from){ pool.done = true; }
	return pool.list.length;
}

const triple = (v)=>(v === true ? 1 : (v === false ? 0 : 2));
const growTo = (old, n)=>{ const a = new Uint8Array(n).fill(2); if(old){ a.set(old.subarray(0, Math.min(old.length, n))); } return a; };
// 编好的判据另存一张表,不往选项上挂
const TESTS = new WeakMap();
const testOf = (o)=>{ let t = TESTS.get(o); if(!t){ try{ t = K.compilePredicate(o.spec, {}).test; }catch(e){ t = ()=>null; } TESTS.set(o, t); } return t; };

// 不用起盘的选项(事件、职业、资料):按人数分小批算,算过的不重算
export async function fillFacts(pool, options, n, isStale){
	let t0 = Date.now();
	for(const o of options){
		if(o.tech){ continue; }
		const have = pool.at[o.id] || 0;
		if(have >= n){ continue; }
		const bits = growTo(pool.bits.get(o.id), n); const test = testOf(o);
		for(let i = have; i < n; i += 1){
			bits[i] = triple(test(pool.list[i]));
			if(Date.now() - t0 > 12){ await yieldNow(); if(isStale()){ return false; } t0 = Date.now(); }
		}
		pool.bits.set(o.id, bits); pool.at[o.id] = n;
	}
	return true;
}

let toolsReady = null;
const ensureTools = ()=>{ if(!toolsReady){ toolsReady = import(/* webpackChunkName: "ai-tools" */ '../../utils/aiTools').then((m)=>{ m.registerBuiltinTools(); return m; }).catch((e)=>{ toolsReady = null; throw e; }); } return toolsReady; };

// 起一门技法:n 个人逐个起盘,把这门技法的全部选项一起判掉。onStep(已判几人) 每判一人叫一次。回 'ok' | 'stale' | 'dead'
export async function fillTech(pool, tech, options, n, { isStale, onStep }){
	const mine = options.filter((o)=>o.tech === tech);
	const start = mine.length ? Math.min(...mine.map((o)=>pool.at[o.id] || 0)) : n;
	if(start >= n){ return 'ok'; }
	const { runTool } = await import(/* webpackChunkName: "ai-tools" */ '../../utils/aiTools/registry');
	await ensureTools();
	if(isStale()){ return 'stale'; }
	const tests = mine.map(testOf);
	const bits = mine.map((o)=>{ const b = growTo(pool.bits.get(o.id), n); pool.bits.set(o.id, b); return b; });
	let ok = 0; let bad = 0;
	const wanted = TECH_SECTIONS[tech];
	const whole = mine.some((o)=>!o.spec.section || !wanted || !wanted.some((w)=>`${w}`.indexOf(o.spec.section) >= 0 || `${o.spec.section}`.indexOf(w) >= 0));   // 自己写的条件可能看别的段:取全文
	for(let i = start; i < n; i += 1){
		if(isStale()){ return 'stale'; }
		const c = pool.list[i];
		let res = null;
		try{ res = await runTool('cast_technique', { technique: tech, source: Runner.caseSource(c), maxChars: 60000, ...(wanted && !whole ? { sections: wanted } : {}) }, { origin: 'in-app', requestId: `verify-look-${c.key}-${tech}` }); }catch(e){ res = null; }
		if(isStale()){ return 'stale'; }
		const got = !!(res && res.ok && res.data && typeof res.data.content === 'string');
		const cell = got ? { ok: true, content: res.data.content, truncated: !!res.data.truncated, sections: splitContentSections(res.data.content).map((s)=>({ title: s.title || '', text: s.lines.join('\n') })) } : { ok: false };
		const probe = { fields: c.fields, events: c.events, results: { [tech]: cell } };
		tests.forEach((t, k)=>{ bits[k][i] = triple(t(probe)); });
		if(got){ ok += 1; }else{ bad += 1; }
		mine.forEach((o)=>{ pool.at[o.id] = i + 1; });
		if(!ok && bad >= 3){ mine.forEach((o)=>{ pool.at[o.id] = start; }); return 'dead'; }   // 头三张一张都没起出来:计算服务没开,别一个个等
		if(onStep){ onStep(i + 1); }
		await yieldNow();
	}
	return 'ok';
}
// 几条判据合成一列(且 / 或 / 不是,三值逻辑同内核:「且」里有一个否就是否,否则有判不出就判不出)
export function combineBits(parts, join, n){
	const out = new Uint8Array(n);
	for(let i = 0; i < n; i += 1){
		let unk = false; let v = join === 'any' ? 0 : 1;
		for(const p of parts){ let x = p.bits[i]; if(x === undefined){ x = 2; } if(x < 2 && p.neg){ x = 1 - x; } if(x === 2){ unk = true; continue; } if(join === 'any' ? x === 1 : x === 0){ v = x; unk = false; break; } }
		out[i] = unk ? 2 : v;
	}
	return out;
}
