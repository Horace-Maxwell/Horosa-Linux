import React from 'react';
import { verdictLabel } from '../../utils/verify/claimDraft';
import { riskRatio, zeroCountUpper95 } from '../../utils/verify/verifyStats';
import { sentenceSpans } from '../../utils/recordStoreNotice';

const CORRECTION_TEXT = { none: '不校正', bonferroni: 'Bonferroni 校正', holm: 'Holm 逐步校正' };
const frac = (t)=>{ const m = /^(-?\d+)\/(\d+)$/.exec(`${t || ''}`); if(m){ const d = Number(m[2]); return d ? Number(m[1]) / d : NaN; } const x = Number(t); return Number.isFinite(x) ? x : NaN; };
const pct = (x)=>(Number.isFinite(x) ? `${(x * 100).toFixed(1)}%` : '—');
const times = (x)=>(Number.isFinite(x) ? (x >= 10 ? x.toFixed(1) : x.toFixed(2)) : '—');
const pfmt = (t)=>{ const x = Number(t); if(!Number.isFinite(x)){ return `${t || '—'}`; } return x >= 0.001 ? x.toFixed(4) : x.toExponential(2); };

// 一步一步怎么算出来的:从起盘到裁决写成一串,每步标出用到哪几条前提(样本 / 条件 / 结果 / 没记的事 / 排盘设置 / 严格程度,
//   与「判的时候当真的几件事」里的名目一致)。只在这次结果用的就是页上现在那条命题时标(refs = true):别的命题(命题文件里的第 2 条起)、
//   旧版留档、没存下的那次、命题改过以后的旧结果,页上的前提不是它当时的前提,标了反而指错。每一步的数都来自这次运行本身(起盘统计、判据计数、四格表、检验),照着就能复算 ——
//   证明助手「每步引用前提」的做法;细节(精确 p、比值比、分组)在另外几个折叠里
const sided = (alt)=>(alt === 'two-sided' ? '双侧' : '单侧');
// 每步的话写成一句句整话(v = 句子数组):英文、日文按整句对照,拆开了语序就乱
function chainSteps(s, run, nameOf, refs){
	const R = (x)=>(refs ? x : '');
	const steps = [];
	const t = s.table || {};
	const alt = (s.params && s.params.alternative) || (s.kind === 'association' ? 'greater' : 'two-sided');
	const cs = run.cellStats || {};
	const techs = Object.keys(cs);
	if(techs.length){
		const failed = techs.reduce((n, k)=>n + (Number(cs[k].failed) || 0), 0);
		steps.push({ k: '起盘', refs: R('样本、排盘设置'), tone: failed ? 'warn' : 'ok', v: techs.map((k)=>`${nameOf(k)} 成功 ${cs[k].ok}、失败 ${cs[k].failed}。`).concat(failed ? '没起出的记作判不出，不进计数。' : '') });
	}else if(Number.isFinite(Number(run.cases))){
		steps.push({ k: '起盘', refs: R('样本、排盘设置'), tone: 'ok', v: [run.mode === 'certificate' ? `命令行凭据，判了 ${run.cases} 人。` : `判了 ${run.cases} 人。`] });
	}
	const defs = run.definitions || [];
	const names = s.names || {};
	const byName = {}; defs.forEach((d)=>{ if(d && d.name){ byName[d.name] = d; } });
	const picked = [['条件', names.cond], ['结果', names.result]].filter(([, n])=>typeof n === 'string' && byName[n]).map(([lb, n])=>({ lb, d: byName[n] }));
	const shownDefs = picked.length ? picked : defs.map((d)=>({ lb: d.name, d }));
	if(shownDefs.length){
		const bad = shownDefs.find((x)=>!x.d.yes || !x.d.no);
		steps.push({ k: '判据', refs: R(picked.length ? picked.map((x)=>x.lb).join('、') : '条件、结果'), tone: bad ? 'warn' : 'ok',
			v: shownDefs.map((x)=>`${x.lb}：是 ${x.d.yes} 人，否 ${x.d.no} 人。`).concat(bad ? (!bad.d.yes ? `「${bad.lb}」没有一个是：多半是判据没写准。` : `「${bad.lb}」没有一个否：多半是判据没写准。`) : '都有是有否，没看出明显写偏；写得准不准，对照「看几例」。') });
	}
	const unknown = (s.unknown || 0) + (s.whereUnknown || 0);
	const unk = unknown ? `另有 ${unknown} 人判不出，不进计数。` : '';
	if(s.kind === 'association'){
		steps.push({ k: '计数', refs: R('没记的事'), tone: 'ok', v: [`有条件的：${t.featureAndLabel || 0} 人有结果，${t.featureOnly || 0} 人没有。`, `没条件的：${t.labelOnly || 0} 人有结果，${t.neither || 0} 人没有。`, unk] });
	}else if(s.kind === 'rate'){
		steps.push({ k: '计数', refs: R('没记的事'), tone: 'ok', v: [s.params && s.params.hasCond ? `有条件的 ${s.n} 人里，${s.hits} 人有结果。` : `样本 ${s.n} 人里，${s.hits} 人有结果。`, unk] });
	}else if(s.kind === 'implication'){
		steps.push({ k: '计数', refs: R('没记的事'), tone: 'ok', v: [`满足条件的 ${s.support} 人里，${s.counterexamples} 人不满足结果。`, unk] });
	}
	if(s.verdict !== 'insufficient'){
		if(s.kind === 'association'){
			const rr = riskRatio(t.featureAndLabel || 0, t.featureOnly || 0, t.labelOnly || 0, t.neither || 0);
			const forest = run.extras && run.extras.forest ? run.extras.forest[s.id] : null;
			const sub = (forest || []).filter((r)=>r.family !== 'all' && r.family !== 'mh' && r.key !== 'mh-decade' && r.estimable);
			const same = rr && rr.estimable && sub.length ? sub.every((r)=>(r.rr >= 1) === (rr.rr >= 1)) : null;
			steps.push({ k: '比较', refs: '', tone: 'ok', v: [`${pct(frac(s.rateWithFeature))} 对 ${pct(frac(s.rateWithoutFeature))}。`,
				rr && rr.estimable ? (rr.corrected ? `倍数约 ${times(rr.rr)}（${times(rr.lo)}–${times(rr.hi)}），是修正后的估计。` : `倍数 ${times(rr.rr)}（${times(rr.lo)}–${times(rr.hi)}）。`) : '',
				same === null ? '' : (same ? '各组方向一致。' : '各组方向不全一致：常常只是巧合，见「各组是否一致」。')] });
		}else if(s.kind === 'rate'){
			steps.push({ k: '比较', refs: '', tone: 'ok', v: [`${pct(frac(s.rate))}，对照比例 ${pct(frac(s.p0))}。`] });
		}else if(s.kind === 'implication' && s.support > 0){
			steps.push({ k: '比较', refs: '', tone: 'ok', v: [s.counterexamples ? `反例率 ${pct(s.counterexamples / s.support)}。` : `没有反例；反例率最高也可能到 ${pct(zeroCountUpper95(s.support))}（95% 上界）。`] });
		}
		if(s.kind === 'implication'){
			steps.push({ k: '检验', refs: R('严格程度'), tone: 'ok', v: ['不做统计检验：一个反例就判「有反例」。'] });
		}else if(s.threshold){
			const hint = run.hints ? run.hints[s.id] : null;
			const below = s.significant || (hint && hint.sequentialStop);
			// 校正按带检验的命题条数分摊(「是否全都」不检验、不算;与内核 finalizeStatements 同一口径):只有这样的命题不止一条时才写校正
			const nTested = (run.statements || []).filter((x)=>x.kind !== 'implication').length;
			// 序号的颜色:p 过了门槛才是金色,没过是灰 —— 不让「检验」这一步读成「检验通过」
			const test = s.kind === 'association' ? '费希尔精确检验' : '二项精确检验';
			steps.push({ k: '检验', refs: R('严格程度'), tone: below ? 'ok' : 'muted', v: [`${test}（${sided(alt)}）：p = ${pfmt(s.p)} ${below ? '≤' : '>'} 门槛 ${pfmt(s.threshold)}。`,
				run.correction && run.correction !== 'none' && nTested > 1 ? `${nTested} 条一起判，${CORRECTION_TEXT[run.correction] || run.correction}。` : '',
				s.kind === 'association' && s.significant && s.liftOk === false ? '没到命题要求的倍数。' : ''] });
		}
	}
	return steps;
}
// 裁决那一行的白话:「不支持」有三种来历,要和上面检验那一步说的一致 —— 显著但没到要求的倍数 / 逐步校正在前一条就停了 / 真的不显著
function verdictGloss(s, against, hint){
	if(s.verdict === 'holds'){ return s.kind === 'implication' ? '没见到反例 —— 不等于已经证明' : '显著：单凭巧合很难差这么多'; }
	if(s.verdict === 'refuted'){ return `有 ${s.counterexamples} 个反例`; }
	if(s.verdict === 'not_supported'){
		if(against){ return '方向与断语说的相反'; }
		if(hint && hint.sequentialStop){ return 'p 不大于本档门槛，但按 Holm 逐步校正，排在前面的一条没过，这条也到此为止'; }
		if(s.significant && s.liftOk === false){ return '统计上显著，但没到命题要求的倍数'; }
		return '不显著 —— 说明不了有没有关系，不等于断语错了';
	}
	if(s.verdict === 'insufficient'){ return '人数或对照不够，检验没有意义'; }
	return '';
}
export function EvidenceChain({ s, run, nameOf, against, refs }){
	const steps = chainSteps(s, run, nameOf, refs);
	const hint = run.hints ? run.hints[s.id] : null;
	if(!steps.length){ return null; }
	const gloss = verdictGloss(s, against, hint);
	return (
		<ol className="verify-chain">
			{steps.map((x, i)=>(
				<li key={x.k} className={`is-${x.tone}`}>
					<span className="verify-chain-dot" aria-hidden="true">{i + 1}</span>
					<b className="verify-chain-k">{x.k}</b>
					<div className="verify-chain-v"><div>{sentenceSpans(x.v)}</div>{x.refs ? <small>{`用到：${x.refs}`}</small> : null}</div>
				</li>
			))}
			<li className="is-end">
				<span className="verify-chain-dot" aria-hidden="true">{steps.length + 1}</span>
				<b className="verify-chain-k">裁决</b>
				<div className="verify-chain-v"><div><b>{verdictLabel(s.kind, s.verdict)}</b>{gloss ? ` —— ${gloss}` : ''}</div></div>
			</li>
		</ol>
	);
}
