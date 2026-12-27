import React from 'react';
import * as Runner from '../../utils/verify/appRunner';
import { COND_OPTIONS, RESULT_OPTIONS, TECH_ORDER, optionOfSpec, anyOptionOfSpec, specKey } from './verifyOptions';
import { readGroup, groupEmpty, readClues } from './verifyGroup';
import { poolOf, loadPeople, fillFacts, fillTech, combineBits, countYes, rankOptions, watchTouch, FIRST_N, STEP_N, MIN_SIDE } from './verifyExplore';

// 选定一边以后在后台把另一边逐项比一遍:取人 → 数不用起盘的 → 起盘(先起看着的那门)→ 每起完一门排一次。
//   on = 这次打开本页以后动过手(只是翻看旧断语不起盘);paused = 断语正在运行(两件事不抢着起盘);
//   want = { cond, result } 哪一边要排;prefer = 条件那一栏正看着的技法。全程可被换条件 / 换样本 / 离开本页打断(token)。
const WANT_YES = 10; const LOOK_MAX = 900;
const OWN = new Map();   // 自己写的判据:同一份写法只编一次
function optOf(spec, side, my){
	const o = optionOfSpec(spec, side, my) || anyOptionOfSpec(spec);
	if(o){ return o; }
	const k = specKey(spec);
	if(!OWN.has(k)){ if(OWN.size >= 200){ OWN.clear(); } OWN.set(k, { id: `own|${k}`, side, spec, tech: spec && spec.technique ? spec.technique : '', field: (spec && spec.field) || (spec && spec.event ? 'event' : ''), text: '', label: '' }); }
	return OWN.get(k);
}
// 从线索里取当初看的那一批;没有线索 = 现在这一批
export function lookCases(claim){
	const cs = (claim && claim.cases) || {};
	const clue = readClues(claim).find((c)=>!c.mine);
	if(cs.mine){ return { mine: cs.mine }; }
	if(!cs.celebrities){ return null; }
	return { celebrities: cs.celebrities, offset: clue && clue.from ? clue.from - 1 : (Number.isInteger(cs.offset) ? cs.offset : 0) };
}

export default function useExplore({ claim, techOptions, on, paused, want, prefer, my }){
	const cases = React.useMemo(()=>lookCases(claim), [claim]);
	const ckey = JSON.stringify(cases);
	const limit = claim && claim.cases && Number.isInteger(claim.cases.limit) ? claim.cases.limit : 2000;
	const [extra, setExtra] = React.useState(0);
	React.useEffect(()=>{ setExtra(0); }, [ckey]);
	const clueTo = React.useMemo(()=>{ const c = readClues(claim).find((x)=>!x.mine); return c ? c.to - c.from + 1 : 0; }, [claim]);
	const size = Math.min(2000, Math.max(clueTo, Math.min(FIRST_N, limit)) + extra);
	const [tick, setTick] = React.useState(0);
	const [state, setState] = React.useState({ busy: '', done: 0, total: 0, err: '' });
	const tokenRef = React.useRef(0);
	const cond = React.useMemo(()=>readGroup(claim, 'cond'), [claim]);
	const result = React.useMemo(()=>readGroup(claim, 'result'), [claim]);
	const ready = (g)=>!!g.parts.length && !groupEmpty(g, techOptions) && g.parts.every((p)=>p.spec && !p.deep);
	const condOk = ready(cond); const resultOk = ready(result);
	const sig = (g)=>JSON.stringify([g.join, g.parts.map((p)=>[p.neg, p.spec])]);
	const csig = condOk ? sig(cond) : ''; const rsig = resultOk ? sig(result) : '';
	const doResult = condOk && want.result; const doCond = resultOk && want.cond;
	const myKey = my ? my.length : 0;

	React.useEffect(()=>watchTouch(), []);
	React.useEffect(()=>{
		if(!on || paused || !cases || (!condOk && !resultOk)){ return undefined; }
		const token = (tokenRef.current += 1);
		const isStale = ()=>token !== tokenRef.current;
		const pool = poolOf(cases);
		let shown = 0;
		const say = (busy, done, total)=>{ if(isStale()){ return; } const now = Date.now(); if(now - shown > 180 || done === total){ shown = now; setState({ busy, done, total, err: '' }); } };
		const bump = ()=>{ if(!isStale()){ setTick((x)=>x + 1); } };
		(async ()=>{
			say('people', 0, 0);
			const n = Math.min(size, await loadPeople(pool, size));
			if(isStale()){ return; }
			if(!n){ setState({ busy: '', done: 0, total: 0, err: 'none' }); return; }
			// 排盘设置换过:盘面那些重算
			const snap = typeof Runner.settingsSnapshot === 'function' ? await Runner.settingsSnapshot(TECH_ORDER) : null;
			if(isStale()){ return; }
			const fp = snap ? snap.fp : '';
			if(pool.fp && fp && pool.fp !== fp){ COND_OPTIONS.forEach((o)=>{ if(o.tech){ pool.bits.delete(o.id); delete pool.at[o.id]; } }); Array.from(pool.bits.keys()).forEach((id)=>{ if(id.indexOf('own|') === 0){ pool.bits.delete(id); delete pool.at[id]; } }); }
			pool.fp = fp || pool.fp;
			const parts = (condOk ? cond.parts : []).map((p)=>optOf(p.spec, 'cond', my)).concat((resultOk ? result.parts : []).map((p)=>optOf(p.spec, 'result', my)));
			const cast = async (tech, opts)=>{ const r = await fillTech(pool, tech, opts, n, { isStale, onStep: (k)=>say(tech, k, n) }); if(isStale()){ return 'stale'; } if(r === 'dead'){ setState({ busy: '', done: 0, total: 0, err: 'dead' }); } return r; };
			// 先把选好的那几条在这批人里数出来
			say('count', 0, 0);
			await fillFacts(pool, parts.filter((o)=>!o.tech), n, isStale);
			if(isStale()){ return; }
			const own = parts.filter((o)=>o.tech);
			for(const t of Array.from(new Set(own.map((o)=>o.tech)))){
				const inTable = COND_OPTIONS.filter((o)=>o.tech === t);
				const need = own.filter((o)=>o.tech === t);
				const got = await cast(t, need.every((o)=>o.side === 'cond' && o.id.indexOf('own|') !== 0) ? inTable : need);
				if(isStale() || got !== 'ok'){ return; }
			}
			pool.n = n; bump();
			// 固定的那一边太少见(不到十人):先多取几批人再比,最多到 LOOK_MAX;还是不到五人就不必起盘了
			const yesOf = (g, side)=>{ const ps = g.parts.map((p)=>({ neg: p.neg, bits: pool.bits.get(optOf(p.spec, side, my).id) })); return ps.every((p)=>p.bits) ? countYes(combineBits(ps, g.join, n), n) : n; };
			const least = Math.min(doCond ? yesOf(result, 'result') : n, doResult ? yesOf(cond, 'cond') : n);
			if(least < WANT_YES && size < LOOK_MAX && !pool.done && (doCond || doResult)){ setExtra((x)=>x + STEP_N); return; }
			const tooFew = doCond && yesOf(result, 'result') < MIN_SIDE;
			if(doResult){ await fillFacts(pool, RESULT_OPTIONS.concat(my || []), n, isStale); if(isStale()){ return; } bump(); }
			if(doCond){
				await fillFacts(pool, COND_OPTIONS.filter((o)=>!o.tech).concat(my || []), n, isStale);
				if(isStale()){ return; }
				bump();
				const order = [prefer].concat(TECH_ORDER).filter((t, i, all)=>t && all.indexOf(t) === i);
				for(const t of tooFew ? [] : order){ const got = await cast(t, COND_OPTIONS); if(isStale() || got !== 'ok'){ return; } bump(); }
			}
			if(!isStale()){ setState({ busy: '', done: 0, total: 0, err: '' }); }
		})().catch((e)=>{ if(!isStale()){ setState({ busy: '', done: 0, total: 0, err: (e && e.message) || 'error' }); } });
		return ()=>{ tokenRef.current += 1; setState((s)=>(s.busy ? { ...s, busy: '' } : s)); };
	}, [on, paused, ckey, size, csig, rsig, doResult, doCond, myKey]);   // eslint-disable-line react-hooks/exhaustive-deps

	const pool = on && cases ? poolOf(cases) : null;
	const n = pool ? Math.min(pool.n || 0, pool.list.length) : 0;
	const bitsOf = (id)=>(pool && (pool.at[id] || 0) >= n && n ? pool.bits.get(id) : null);
	const fixedOf = (g, side, ok)=>{ if(!ok || !n){ return null; } const ps = g.parts.map((p)=>({ neg: p.neg, bits: bitsOf(optOf(p.spec, side, my).id) })); return ps.every((p)=>p.bits) ? combineBits(ps, g.join, n) : null; };
	const rank = (role)=>{
		const other = role === 'cond' ? result : cond;
		const fixed = role === 'cond' ? fixedOf(result, 'result', resultOk) : fixedOf(cond, 'cond', condOk);
		if(!fixed){ return null; }
		// 与固定的一边说的是同一件事(都是性别、都是出生年):比了必然有差别,不比
		const skip = new Set(other.parts.map((p)=>optOf(p.spec, role === 'cond' ? 'result' : 'cond', my).field).filter((f)=>f && f !== 'event' && f !== 'job'));
		return { ...rankOptions({ options: (role === 'cond' ? COND_OPTIONS : RESULT_OPTIONS).concat(my || []), bitsOf, fixed, role, n, skipField: skip }), n, yes: countYes(fixed, n), short: countYes(fixed, n) < MIN_SIDE };
	};
	// eslint-disable-next-line react-hooks/exhaustive-deps
	const ranks = React.useMemo(()=>({ result: want.result ? rank('result') : null, cond: want.cond ? rank('cond') : null }), [tick, n, csig, rsig, want.result, want.cond, on, ckey]);
	// 一项在这批人里有几个:数过的 = { k, n };没数过 = null
	const countOf = (o)=>{ const b = bitsOf(o.id); return b ? { k: countYes(b, n), n } : null; };
	const span = cases && !cases.mine ? { from: (cases.offset || 0) + 1, to: (cases.offset || 0) + n, level: ((cases.celebrities && cases.celebrities.rodden) || []).join(' / ') || '全部' } : null;
	return { ranks, countOf, n, state, more: size < 2000 && !(pool && pool.done && pool.list.length <= size) ? ()=>setExtra((x)=>x + STEP_N) : null, mine: !!(cases && cases.mine), span, tick };
}
