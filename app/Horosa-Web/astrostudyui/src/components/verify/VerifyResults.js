import React from 'react';
import { XQButton, XQCheckbox } from '../xq-ui';
import { VERDICT_TEXT, VERDICT_TONE, verdictLabel, castFailures, runIsPartial, partialReason, rateCondition, claimStatements, sentenceNames } from '../../utils/verify/claimDraft';
import { riskRatio, levelText, zeroCountUpper95, twoProportionSampleSize, rateInterval, pctNear } from '../../utils/verify/verifyStats';
import { headlineOf, isAgainst, isClearlyAgainst } from '../../utils/verify/verdictWords';
import { labelCellStyle } from '../../utils/labelCell';
import useBoxWidth from '../../utils/useBoxWidth';
import { retryRunDetails } from '../../utils/verify/verifyStore';
import { sentenceSpans } from '../../utils/recordStoreNotice';
import { EvidenceChain } from './VerifyChain';
import { Forest, ResultFigure, ChanceFigure } from './VerifyFigure';
import { DotLine } from './VerifySentence';

export { VERDICT_TEXT, VERDICT_TONE };

// 一次运行的结果。每条命题:先一句人话结论(「没有看出差别」「更常见，大约多两成」),紧跟一排主要数字(两组比例 / 倍数 / 95% 区间 / p 与门槛,
//   一直看得见),再一两句说明与一张图(两块点阵 + 偶然范围)。检验细节、一步一步怎么算的、各组是否一致、判据有没有写准,各是一节。
//   part = 'main' 画结论与图、判据、分组(页面中栏)、'aside' 画检验细节与怎么算的(页面右栏);不给 = 都画(窄页、旧版留档)。
// 依据:
//   · 结论只用一个主信号;不显著就说「没有看出差别」、用中性色(实验平台结果页的通行做法:不显著变灰,细节悬停或展开);
//   · 效应量用风险比(两组比例之比)配 95% 区间,而不是只给 p(统计学界关于 p 值的通行共识);
//   · 零反例时给反例率的 95% 上界(三定律);
//   · 森林图是系统综述展示分组效应的标准图;分组只是看一致不一致,年代分层合并看混杂。
// 不能下结论的两种情形先说清楚、不给裁决:
//   · 盘没起出来(某个技法一例都没起出):判据全是「判不出」,这时的「还判不了」不是断语的事(可用性启发式第 9 条:错误要用白话说清原因与出路);
//   · 只跑了一部分人(试跑 / 中途停下 / 软件里跑不全):只看判据写得对不对 —— 看一部分就下结论是「可选的停止」。
const ALT_TEXT = { greater: '单侧：有条件的人结果更常见', less: '单侧：有条件的人结果更少见', 'two-sided': '双侧：两组不同' };
const RATE_ALT_TEXT = { greater: '单侧：比对照比例高', less: '单侧：比对照比例低', 'two-sided': '双侧：与对照比例不同' };
const CORRECTION_TEXT = { none: '不校正', bonferroni: 'Bonferroni 校正', holm: 'Holm 逐步校正' };
const frac = (t)=>{ const m = /^(-?\d+)\/(\d+)$/.exec(`${t || ''}`); if(m){ const d = Number(m[2]); return d ? Number(m[1]) / d : NaN; } const x = Number(t); return Number.isFinite(x) ? x : NaN; };
const pct = (x)=>(Number.isFinite(x) ? `${(x * 100).toFixed(1)}%` : '—');
const times = (x)=>(Number.isFinite(x) ? (x >= 10 ? x.toFixed(1) : x.toFixed(2)) : '—');
// p 与门槛用同一种写法:≥ 0.001 写四位小数,更小的写三位有效数字的科学记数(精确值在命题文件与凭据里)
const pfmt = (t)=>{ const x = Number(t); if(!Number.isFinite(x)){ return `${t || '—'}`; } return x >= 0.001 ? x.toFixed(4) : x.toExponential(2); };
// p 写成白话:「单凭巧合,出现这样或更极端结果的机会」(p 值的定义;不说成「是偶然的可能」)
const chanceLine = (x)=>{
	const v = Number(x);
	if(!Number.isFinite(v)){ return ''; }
	if(v < 0.0001){ return '单凭巧合，出现这样或更极端结果的机会不到 0.01%'; }
	return `单凭巧合，出现这样或更极端结果的机会约 ${v >= 0.1 ? Math.round(v * 100) : Number((v * 100).toPrecision(2))}%`;
};
const fmtTime = (t)=>new Date(Number(t)).toLocaleString('zh-CN', { hour12: false, month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
// 句子里的条件 / 结果:有白话短语用短语,没有就用判据名
const phOf = (phrases, s)=>{ const p = (phrases && phrases[s.id]) || {}; return { ...p, cond: p.cond || '条件', result: p.result || '结果' }; };
// 短语里已经带「」(词、事件名)的不再套一层
const q = (x)=>(/[「」]/.test(`${x}`) ? `${x}` : `「${x}」`);
// 「四柱里有伤官的人」「有八字 · 含「伤官」的人」「女性」;「演员」「生平有「离婚」的」
const condWho = (ph)=>(ph.condNoun ? ph.cond : (ph.condWhole && ph.condSay ? `${ph.condSay}的人` : `有${q(ph.cond)}的人`));
const resWho = (ph)=>(ph.resultNoun ? ph.result : `${q(ph.result)}的`);

// 「还判不了」是哪一种:例数不够 / 条件全有或全无 / 结果全有或全无(多半是判据没写准)/ 检验方向那一格太少
function insufficientReason(s, ph){
	if(s.kind === 'implication'){ return `满足${q(ph.cond)}的只有 ${s.support} 人，至少要 ${(s.params && s.params.minSupport) || 1} 人才下结论。`; }
	const t = s.table || {}; const p = s.params || {};
	const a = t.featureAndLabel || 0; const b = t.featureOnly || 0; const c = t.labelOnly || 0; const d = t.neither || 0;
	if(s.kind === 'association'){
		if(!(a + b) || !(c + d)){ return `${q(ph.cond)}在判得出的人里${!(a + b) ? '一个都没有' : '人人都有'}，没有对照，比不出来。先看下面「判据有没有写准」：段名或词写偏时常这样。`; }
		if(!(a + c) || !(b + d)){ return `${q(ph.result)}在判得出的人里${!(a + c) ? '一个都没有' : '人人都有'}，比不出来。先看下面「判据有没有写准」。`; }
		if(s.n < (p.minCases || 0)){ return `判得出的只有 ${s.n} 人，至少要 ${p.minCases} 人。`; }
		if(p.alternative === 'greater' && a < (p.minSupport || 0)){ return `有条件、结果也是的只有 ${a} 人，至少要 ${p.minSupport} 人才下结论。多取些人再验。`; }
		if(p.alternative === 'two-sided'){ return `两个方向上「结果是」的都少于 ${p.minSupport} 人，还下不了结论。多取些人再验。`; }
	}
	if(s.kind === 'rate' && s.n < (p.minCases || 0)){ return `判得出的只有 ${s.n} 人，至少要 ${p.minCases} 人。`; }
	return '人数不够，检验没有意义。';
}

// 结论下面一排主要数字(大号数字 + 小字名目):比较两组 = 两组比例 / 倍数 / 95% 区间 / p 与门槛;占几成 = 比例 / 对照比例 / 区间 / p 与门槛;
//   是否全都 = 满足条件 / 反例 / 反例率(零反例写 95% 上界)。名目在上、数字在下的定义列表,读屏按「名目:数字」念
export function Nums({ items }){
	const list = (items || []).filter(Boolean);
	return <dl className="verify-nums">{list.map(([v, k, tone])=><div key={k} className={tone ? `is-${tone}` : undefined}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}

export function Fold({ title, sub, children, open, className = '', innerRef }){
	return (
		<details className={`verify-fold ${className}`.trim()} open={open} ref={innerRef}>
			<summary><b>{title}</b>{sub ? <span>{sub}</span> : null}</summary>
			<div className="verify-fold-body">{children}</div>
		</details>
	);
}

// 反例名单:点名字看命盘(按样本给去处);资料确有错的可勾几个一起排除(理由必填,由上层弹框问)
function Counterexamples({ s, run, onExclude, onOpenCase, excluded }){
	const cx = s.counterexampleKeys || [];
	const [picked, setPicked] = React.useState([]);
	const names = run.names || {};
	const isOut = (k)=>(excluded || []).indexOf(k) >= 0;
	const toggle = (k, on)=>setPicked((p)=>(on ? p.concat(k) : p.filter((x)=>x !== k)));
	const mine = !!(run.sample && run.sample.mine);
	return (
		<div className="verify-cx">
			<div className="verify-cx-head">反例 {s.counterexamples} 人{s.counterexamples > cx.length ? `（列前 ${cx.length} 个）` : ''} · 点名字{mine ? '复制，到「命盘列表」里搜' : '复制，到「数据库」页搜'}，看命盘与{mine ? '人生事件' : '生平'}</div>
			<ul>{cx.map((k)=>{ const n = names[k] || {}; const out = isOut(k); return (
				<li key={k}>
					{onExclude && !out ? <XQCheckbox checked={picked.indexOf(k) >= 0} onChange={(e)=>toggle(k, e.target.checked)} aria-label={`选中「${n.name || k}」`} /> : null}
					<button type="button" className="verify-link" onClick={()=>onOpenCase(k, n)}>{n.name || k}</button>
					<span>{n.birth || ''}{n.rodden ? ` · ${n.rodden}` : ''}{out ? ' · 已排除' : ''}</span>
					{onExclude && !out ? <XQButton size="small" type="link" onClick={()=>onExclude([k], names)}>资料有误，排除…</XQButton> : null}
				</li>
			); })}</ul>
			{onExclude && picked.length ? <div className="verify-cx-acts"><XQButton size="small" onClick={()=>{ onExclude(picked, names); setPicked([]); }}>排除所选 {picked.length} 人…</XQButton></div> : null}
			{onExclude ? <p className="verify-hint">只从反例里排除会让结果偏向「没碰到反例」：排除要有资料上的理由，理由写进命题，谁来复核都看得到。</p> : null}
		</div>
	);
}

// 四格表
function FourFold({ s, ph }){
	const t = s.table || {};
	return (
		<table className="verify-table">
			<caption className="verify-sr-only">四格表：有没有{q(ph.cond)} × 是不是{q(ph.result)}的人数</caption>
			<thead><tr><th scope="col"> </th><th scope="col" style={labelCellStyle('结果是')}>结果是</th><th scope="col" style={labelCellStyle('结果否')}>结果否</th><th scope="col" style={labelCellStyle('结果为是的比例')}>结果为是的比例</th></tr></thead>
			<tbody>
				<tr><th scope="row" style={labelCellStyle('有条件')}>有条件</th><td>{t.featureAndLabel}</td><td>{t.featureOnly}</td><td>{pct(frac(s.rateWithFeature))}</td></tr>
				<tr><th scope="row" style={labelCellStyle('没条件')}>没条件</th><td>{t.labelOnly}</td><td>{t.neither}</td><td>{pct(frac(s.rateWithoutFeature))}</td></tr>
			</tbody>
		</table>
	);
}

// 结论下面的一两句 + 折叠里要用的数:lines = 直接看的话;note = 区间、人数怎么读(折叠里);nums = 主要数字
function explain(s, run, ph){
	const t = s.table || {};
	const alt = (s.params && s.params.alternative) || (s.kind === 'association' ? 'greater' : 'two-sided');
	const hint = run.hints ? run.hints[s.id] : null;
	const against = isAgainst(s); const clearly = isClearlyAgainst(s);
	const lines = []; const note = []; let nums = null; let soft = false; let numsNote = '';
	const HOLM = '按 Holm 逐步校正，排在前面的一条没过，这条也到此为止。';
	// 「常出现」只在机会真的不小(p > 0.1)时说;离门槛不远的写「没到门槛」,不把 1% 说成常见
	const often = !(Number(s.p) <= 0.1);
	const CHANCE = often ? '这点差距，单凭巧合也常出现。' : '这点差距，单凭巧合不常出现，但还没到判「支持」的门槛。';
	const NOT_WRONG = '没看出差别，不等于这条断语错了。';
	if(s.verdict === 'insufficient'){
		lines.push(insufficientReason(s, ph));
		if(s.kind === 'association'){ nums = [[pct(frac(s.rateWithFeature)), '有条件的人里占', 'a'], [pct(frac(s.rateWithoutFeature)), ph.condNoun ? '其余的人里占' : '没有的人里占', 'b'], ['—', '倍数'], ['—', '95% 区间'], ['—', 'p · 门槛']]; }
	}
	else if(s.kind === 'implication'){
		if(s.counterexamples){
			lines.push(`满足${q(ph.cond)}的 ${s.support} 人里，${s.counterexamples} 人不满足${q(ph.result)}（${pct(s.counterexamples / s.support)}）。`, '断语多半说的是「大多如此」：想看比例，把问法改成「占几成」。');
		}else{
			lines.push(`满足${q(ph.cond)}的 ${s.support} 人全都满足${q(ph.result)}。`, `这只说明没碰到反例：反例率最高也可能到 ${pct(zeroCountUpper95(s.support))}（95% 上界）。`);
		}
	}else if(s.kind === 'association'){
		const r1 = frac(s.rateWithFeature); const r0 = frac(s.rateWithoutFeature);
		const rr = riskRatio(t.featureAndLabel || 0, t.featureOnly || 0, t.labelOnly || 0, t.neither || 0);
		lines.push(`${condWho(ph)}里，${resWho(ph)}占 ${pct(r1)}；${ph.condNoun ? '其余' : '没有'}的人里占 ${pct(r0)}。`);
		if(s.verdict === 'holds'){ lines.push('单凭巧合很难差这么多。'); }
		else if(hint && hint.sequentialStop){ lines.push(HOLM); }
		else if(s.significant && s.liftOk === false){ lines.push('统计上显著，但没到命题里要求的倍数。'); }
		else if(clearly){ lines.push(alt === 'less' ? '方向与断语说的相反（断语说更少）。' : '方向与断语说的相反（断语说更多）。', '没有另做反方向的检验，只是照实写出方向。'); }
		else if(against){ lines.push(alt === 'less' ? '方向与断语说的相反（断语说更少），但这点差距单凭巧合也可能出现。' : '方向与断语说的相反（断语说更多），但这点差距单凭巧合也可能出现。'); }
		else{ const k = (t.featureAndLabel || 0) + (t.labelOnly || 0); if(k < 20){ lines.push(often ? `${resWho(ph)}一共只有 ${k} 人，人数太少，这样的差距单凭巧合也常出现。` : `${resWho(ph)}一共只有 ${k} 人，人数太少，还没到判「支持」的门槛。`); }else{ lines.push(CHANCE); } lines.push(NOT_WRONG); }
		// 「没看出差别」怎么读:看倍数的 95% 区间 —— 没有证据不等于证据表明没有。
		//   区间含 1 = 这批人与「没关系」相容,说明不了有没有;区间的远端 = 按这批人,倍数多半到不了那么远。
		//   不拿这次看到的差距倒推「人够不够」(事后功效:不显著时几乎总说人不够)
		if(s.verdict === 'not_supported' && !against && rr.estimable && rr.lo <= 1 && rr.hi >= 1){
			note.push(`倍数的 95% 区间是 ${times(rr.lo)}–${times(rr.hi)}，含 1 倍（没关系）：这批人说明不了有没有关系。`);
			note.push(alt === 'less' ? `按这批人，倍数多半不低于 ${times(rr.lo)} 倍。` : (alt === 'greater' ? `按这批人，倍数多半不超过 ${times(rr.hi)} 倍。` : `按这批人，倍数多半在 ${times(rr.lo)}–${times(rr.hi)} 倍之间。`));
		}
		// 命题里事先写了「至少几倍」:按那个倍数与这一条实际用的门槛,写出要判得出来大约每组要几人(八成把握;按没条件那组的比例估)
		const minLift = frac(s.params && s.params.minLift); const thr = Number(s.threshold);
		if(s.verdict === 'not_supported' && Number.isFinite(minLift) && minLift > 0 && Number.isFinite(r0) && r0 > 0 && thr > 0){
			const need = twoProportionSampleSize(Math.min(1, r0 * minLift), r0, thr, alt);
			const have = Math.min((t.featureAndLabel || 0) + (t.featureOnly || 0), (t.labelOnly || 0) + (t.neither || 0));
			if(need){ note.push(`命题要求至少 ${times(minLift)} 倍：按没条件那组的 ${pct(r0)} 估，在这一条的门槛（${pfmt(s.threshold)}）下要有八成把握判出这样的倍数，每组约需 ${need} 人；这次人少的那组 ${have} 人。`); }
		}
		nums = [[pct(r1), '有条件的人里占', 'a'], [pct(r0), ph.condNoun ? '其余的人里占' : '没有的人里占', 'b']].concat(rr.estimable ? [[`${rr.corrected ? '≈ ' : ''}${times(rr.rr)}`, '倍数'], [`${times(rr.lo)}–${times(rr.hi)}`, '95% 区间']] : [['—', '倍数'], ['—', '95% 区间']], [s.threshold ? [pfmt(s.p), `p · 门槛 ${pfmt(s.threshold)}`] : null]);
		if(rr.estimable && !rr.corrected){ numsNote = `倍数 = 有条件的人里结果的比例 ÷ 没有的人里的比例（1 = 一样多，2 = 多一倍）。判得出的一共 ${s.n} 人。`; }
		else if(rr.estimable){ soft = true; }
	}else if(s.kind === 'rate'){
		const r = frac(s.rate); const p0 = frac(s.p0); const hasCond = !!(s.params && s.params.hasCond);
		// 区间与结论同一个检验倒过来求、同一档门槛(单侧 1 − 2α′ / 双侧 1 − α′):区间不含对照比例 ⇔ 判「显著」,两者不会打架
		const iv = s.threshold ? rateInterval(Number(s.hits) || 0, Number(s.n) || 0, alt, s.threshold, { p0, significant: !!s.significant }) : null;
		lines.push(`${hasCond ? `${condWho(ph)}一共 ${s.n} 人，其中` : `整批 ${s.n} 人里，`}${resWho(ph)}有 ${s.hits} 人，占 ${pct(r)}；拿来比的是 ${pct(p0)}。`);
		if(s.verdict === 'holds'){ lines.push('单凭巧合很难差这么多。'); }
		else if(hint && hint.sequentialStop){ lines.push(HOLM); }
		else if(clearly){ lines.push(alt === 'less' ? '方向与断语说的相反（断语说更低）。' : '方向与断语说的相反（断语说更高）。', '没有另做反方向的检验，只是照实写出方向。'); }
		else if(against){ lines.push(alt === 'less' ? '方向与断语说的相反（断语说更低），但这点差距单凭巧合也可能出现。' : '方向与断语说的相反（断语说更高），但这点差距单凭巧合也可能出现。'); }
		else{ lines.push(CHANCE); }
		if(iv){ note.push(`占比的 ${levelText(iv.level)} 区间：${pctNear(iv.lo, p0)}–${pctNear(iv.hi, p0)}。`); }
		if(iv && iv.tie){ note.push(s.significant ? '区间的一端正好落在对照比例上：按精确检验，这次不含对照比例。' : '区间的一端正好落在对照比例上：按精确检验，这次含对照比例。'); }
		// 全样本里结果本来占几成(判据计数里有):事件本来就少见时,和 1/2 比几乎永远「没有看出差别」,用户容易误以为断语错了
		const base = (run.definitions || []).find((d)=>d.name === s.feature);
		if(base && (base.yes + base.no) > 0){
			const br = base.yes / (base.yes + base.no); const n = base.yes + base.no;
			const far = Number.isFinite(p0) && Math.abs(br - p0) > 0.15;
			(far ? lines : note).push(`参照：整批人里${resWho(ph)}占 ${pct(br)}（${base.yes} / ${n} 人）。`);
			if(far){ lines.push(`它和 ${pct(p0)} 差得远，拿整批人的比例来比往往更合适。`); }
		}
		nums = [[pct(r), hasCond ? '有条件的人里占' : '样本里占', 'a'], [pct(p0), '对照比例', 'b'], iv ? [`${pctNear(iv.lo, p0)}–${pctNear(iv.hi, p0)}`, `${levelText(iv.level)} 区间`] : null, s.threshold ? [pfmt(s.p), `p · 门槛 ${pfmt(s.threshold)}`] : null];
	}
	if(s.kind === 'implication' && s.verdict !== 'insufficient' && s.support > 0){
		nums = [[`${s.support}`, '满足条件', 'b'], [`${s.counterexamples}`, '反例', 'a'], s.counterexamples ? [pct(s.counterexamples / s.support), '反例率'] : [pct(zeroCountUpper95(s.support)), '反例率 95% 上界']];
	}
	return { lines, note, nums, numsNote, soft, against, clearly, alt, hint };
}

// 分组效应表:资料等级 / 性别 / 出生年代各成一行。不给 width = 自己量
function ForestFold({ s, run, width, title, open }){
	const rows = run.extras && run.extras.forest ? run.extras.forest[s.id] : null;
	const [ref, own] = useBoxWidth(rows ? s.id : '');
	if(s.kind !== 'association' || !rows){ return null; }
	const w = width === undefined ? own : width;
	return <Fold title="各组是否一致" sub={title || (run.sample && run.sample.mine ? '性别 / 出生年代' : '资料等级 / 性别 / 出生年代')} open={open} className="verify-groups"><div ref={ref}>{w || width !== undefined ? <Forest rows={rows} width={w} /> : null}</div></Fold>;
}
function Statement({ s, idx = 0, run, single, ph, onExclude, onOpenCase, excluded, headingRef, versionLine, actions, width, nameOf = (x)=>x, refs = false, foot = null, part = '' }){
	const tone = VERDICT_TONE[s.verdict] || 'muted';
	const t = s.table || {};
	const x = explain(s, run, ph);
	const { alt, hint } = x;
	const rr = s.kind === 'association' ? riskRatio(t.featureAndLabel || 0, t.featureOnly || 0, t.labelOnly || 0, t.neither || 0) : null;
	const unknown = (s.unknown || 0) + (s.whereUnknown || 0);
	// 门槛比较的符号照实写:Holm 按顺序已停的那条 p 不大于自己那一档门槛,仍判不支持
	const below = s.significant || (hint && hint.sequentialStop);
	const acts = [];
	if(actions){
		if(s.verdict === 'refuted' && actions.onAskRate){ acts.push(<XQButton key="rate" onClick={actions.onAskRate}>改问「占几成」</XQButton>); }
		if(s.verdict === 'holds' && actions.onRetest){ acts.push(<XQButton key="retest" onClick={actions.onRetest}>换下一批人复验…</XQButton>); }
		if(s.verdict === 'insufficient' && actions.onOpenSample){ acts.push(<XQButton key="sample" onClick={actions.onOpenSample}>换一个大一点的样本</XQButton>); }
		if((s.verdict === 'insufficient' || s.verdict === 'not_supported') && actions.onOpenDefs){ acts.push(<button key="defs" type="button" className="verify-link" onClick={actions.onOpenDefs}>看判据有没有写准</button>); }
	}
	const showStats = s.verdict !== 'insufficient';
	const nTested = (run.statements || []).filter((y)=>y.kind !== 'implication').length;
	const title = single ? null : (s.title ? <p className="verify-res-title horosa-script-keep">{s.title}</p> : <p className="verify-res-title"><span>{`第 ${idx + 1} 条`}</span> <span>{`${s.kind === 'rate' && !(s.params && s.params.hasCond) ? '整批人' : ph.cond} → ${ph.result}`}</span>{s.kind === 'implication' ? null : <span>{`（${(s.kind === 'rate' ? { greater: '更高', less: '更低' } : { greater: '更常见', less: '更少见' })[alt] || '不同'}）`}</span>}</p>);
	const folds = (
		<div className="verify-folds">
			{showStats && (s.kind !== 'implication' || x.numsNote || x.soft || x.note.length) ? (
				<Fold title="数字与检验" sub={s.kind === 'implication' ? '' : chanceLine(s.p)} open={part === 'aside'}>
					{x.numsNote ? <p className="verify-line">{x.numsNote}</p> : null}
					{x.soft ? <p className="verify-line">有一组里没有结果为是的人，算不出可靠的倍数。</p> : null}
					{x.note.length ? <p className="verify-line">{sentenceSpans(x.note)}</p> : null}
					{s.kind !== 'implication' ? (
						<React.Fragment>
							<p className="verify-line">{s.kind === 'association' ? `费希尔精确检验（${ALT_TEXT[alt] || ''}）` : `二项精确检验（${RATE_ALT_TEXT[alt] || ''}）`}：p = <b>{pfmt(s.p)}</b>{s.threshold ? <React.Fragment> {below ? '≤' : '>'} 门槛 <b>{pfmt(s.threshold)}</b>（α = {(s.params || {}).alpha}）</React.Fragment> : null}</p>
							{hint && hint.sequentialStop ? <p className="verify-hint">没超过本档门槛，但逐步校正在前一条就停了。</p> : null}
							<p className="verify-hint">精确值：p = {s.p}{s.threshold ? `，门槛 = ${s.threshold}` : ''}{hint && hint.pMore ? `（多写几位：p = ${hint.pMore}，门槛 = ${hint.thresholdMore}）` : ''}</p>
						</React.Fragment>
					) : null}
					{s.kind === 'association' ? (
						<React.Fragment>
							<FourFold s={s} ph={ph} />
							{rr && rr.estimable && rr.corrected ? <p className="verify-line">{`倍数约 ${times(rr.rr)}，95% 区间 ${times(rr.lo)}–${times(rr.hi)}（有一格是 0，各格加 0.5 修正后的估计，仅供参考）。`}</p> : null}
							<p className="verify-line"><DotLine parts={[`是总体比例的 ${times(frac(s.lift))} 倍`, `比值比 ${s.oddsRatio === '无定义' && (t.featureAndLabel * t.neither) > 0 ? '∞' : times(frac(s.oddsRatio))}`, s.params && s.params.minLift ? `命题要求 ≥ ${s.params.minLift} 倍` : '', `判不出 ${s.unknown || 0} 人`]} /></p>
							<p className="verify-hint">怎么读：「是总体比例的几倍」= 有条件的人里的比例 ÷ 整批人的比例；比值比 = 两组「是比否」之比再相除，结果少见时与倍数接近。</p>
						</React.Fragment>
					) : null}
					{run.correction && s.kind !== 'implication' && nTested > 1 ? <p className="verify-hint">多条命题的校正：{CORRECTION_TEXT[run.correction] || run.correction}</p> : null}
				</Fold>
			) : null}
			<Fold title="一步一步怎么算出来的" sub={`裁决：${verdictLabel(s.kind, s.verdict)}`} open={part === 'aside'}><EvidenceChain s={s} run={run} nameOf={nameOf} against={x.against} refs={refs} /></Fold>
			{part === 'aside' ? null : <ForestFold s={s} run={run} width={width} />}
		</div>
	);
	if(part === 'aside'){ return <section className="verify-res is-aside">{title}{folds}</section>; }
	return (
		<section className={`verify-res is-${tone}`}>
			<div className="verify-res-say">
				{title}
				<h3 className="verify-verdict-line" ref={headingRef} tabIndex={headingRef ? -1 : undefined}>{headlineOf(s, hint)}</h3>
				{versionLine && versionLine.length ? <p className="verify-version-line"><DotLine parts={versionLine} /></p> : null}
				{x.nums ? <Nums items={x.nums} /> : null}
				<p className="verify-reason">{sentenceSpans(x.lines)}</p>
				<ChanceFigure s={s} />
				{unknown ? <p className="verify-hint">另有 {unknown} 人判不出（盘没起出来，或资料里没写），没算进计数。</p> : null}
				{acts.length ? <div className="verify-next" role="group" aria-label="下一步">{acts}</div> : null}
			</div>
			<ResultFigure s={s} ph={ph} />
			{s.kind === 'implication' && (s.counterexampleKeys || []).length ? <Counterexamples s={s} run={run} onExclude={onExclude} onOpenCase={onOpenCase} excluded={excluded} /> : null}
			{foot}
			{part === 'main' ? null : folds}
		</section>
	);
}

// 白话原因 → 该怎么办(错误信息说清出路:可用性启发式第 9 条)
function castAdvice(reason){
	if(reason === '起盘工具没载入'){ return '多半是软件刚打开、起盘工具还没就绪：再运行一次；还是这样，重启软件。'; }
	if(reason === '本机计算服务没起出盘'){ return '本机计算服务没开或还在启动：稍等半分钟再运行；一直这样，重启软件。'; }
	return '把这个代码和断语名告诉我们；先换一个技法或换个样本试试。';
}

// 判据名:软件自己起的「条件」「结果」随界面语言走,命题文件里自己起的名字原样
const defNameClass = (n)=>(/^(条件|结果)\d*$/.test(`${n}`) ? undefined : 'horosa-script-keep');
// 判据计数(是 / 否 / 判不出):试跑也看它
function Definitions({ run, open, nameOf = (x)=>x, examplesOpen = false }){
	const defs = run.definitions || [];
	if(!defs.length){ return null; }
	const cs = run.cellStats || {};
	const ex = {}; (run.defExamples || []).forEach((d)=>{ if(d && d.name){ ex[d.name] = d; } });
	const names = (list)=>(list || []).map((x)=>x.name || x.key).join('、');
	return (
		<Fold className="verify-defs" title="判据有没有写准" sub={<DotLine parts={defs.map((d)=>`${d.name}有 ${d.yes} 人`)} />} open={open || defs.some((d)=>!d.yes || !d.no)}>
			<table className="verify-table">
				<caption className="verify-sr-only">每个判据在这批人里判出「是 / 否 / 判不出」各多少人</caption>
				<thead><tr><th scope="col" style={labelCellStyle('判据')}>判据</th><th scope="col" style={labelCellStyle('是')}>是</th><th scope="col" style={labelCellStyle('否')}>否</th><th scope="col" style={labelCellStyle('判不出')}>判不出</th></tr></thead>
				<tbody>{defs.map((d)=><tr key={d.name} className={!d.yes || !d.no ? 'is-warn' : ''}><th scope="row" className={defNameClass(d.name)}>{!d.yes || !d.no ? '! ' : ''}{d.name}</th><td>{d.yes}</td><td>{d.no}</td><td>{d.unknown}</td></tr>)}</tbody>
			</table>
			<p className="verify-hint">{sentenceSpans(['「没有一个是」或「没有一个否」，多半是判据没写准（段名、词）。', '这种事本来少见、看的人又少，也会一个都碰不到。'])}</p>
			{Object.keys(ex).length ? (
				<details className="verify-fold verify-defs-ex" open={examplesOpen || undefined}>
					<summary><b>看几例</b><span>每个判据判成「是 / 否 / 判不出」的各列几个人（判成「是」的附上正文里命中的那一句），对照命盘看判得对不对</span></summary>
					<ul className="verify-defs-ex-list">{defs.map((d)=>(ex[d.name] ? <li key={d.name}><b className={defNameClass(d.name)}>{d.name}</b>{ex[d.name].yes && ex[d.name].yes.length ? (ex[d.name].yes.some((p)=>p.hit) ? (
						// 判成「是」的每人一行:人名 + 命中的那一句(看正文的判据才有;没有命中句的照旧只写名字)
						<div className="verify-ex-yes"><span>是：</span><ul className="verify-ex-hits">{ex[d.name].yes.map((p)=><li key={p.key}><b className="horosa-script-keep">{p.name || p.key}</b>{p.hit ? <span className="verify-ex-hit horosa-script-keep">「{p.hit}」</span> : null}</li>)}</ul></div>
					) : <span>是：{names(ex[d.name].yes)}</span>) : null}{ex[d.name].no && ex[d.name].no.length ? <span>否：{names(ex[d.name].no)}</span> : null}{ex[d.name].unknown && ex[d.name].unknown.length ? <span>判不出：{names(ex[d.name].unknown)}</span> : null}</li> : null))}</ul>
				</details>
			) : null}
			{Object.keys(cs).length ? <p className="verify-hint">起盘：{Object.keys(cs).map((k)=>`${nameOf(k)} 成功 ${cs[k].ok}、失败 ${cs[k].failed}${cs[k].truncated ? `、正文太长截断 ${cs[k].truncated}` : ''}`).join('；')}</p> : null}
		</Fold>
	);
}

// refsFor = 证据链标前提名目的那条命题的 id(只有这次结果用的就是页上现在那条命题时才给;别的情况空着,不标)
export default function VerifyResults({ run, stale, staleText, phrases, techName, onExclude, onOpenCase, excluded, headingRef, unsaved, readonly, versionLine, actions, sampleText, refsFor = '', part = '', defsTick = 0, onOpenDefs }){
	// 结果栏多宽:森林图按它画、比例图窄时把标签挪到上一行
	const [boxRef, width] = useBoxWidth(run ? `${run.at}:${castFailures(run).some((f)=>f.ok === 0)}` : '');
	const [defsOpenTick, setDefsOpenTick] = React.useState(0);
	if(!run){ return readonly ? <p className="verify-norun">这一版没跑过。</p> : null; }
	const nameOf = (t)=>(typeof techName === 'function' ? techName(t) : t);
	const fails = castFailures(run);
	const blocked = fails.filter((f)=>f.ok === 0);
	const partialFails = fails.filter((f)=>f.ok > 0);
	const partial = runIsPartial(run);
	// 读结论必需的前提直接写出来(不藏在悬停提示里:键盘与触控看不到,WCAG 2.2 SC 1.4.13 / 2.1.1);其余的在「判的时候当真的几件事」里
	const mine = !!(run.sample && run.sample.mine);
	const caveat = run.mode === 'certificate' ? [run.note || '命令行跑出的凭据。']
		: (mine ? ['结论只代表你存的这批命盘，人数少时巧合的影响很大。', '命主实况答「不详」、人生事件一条没记的人不进计数。']
			: ['结论只代表名人库里按编号取的这批人。', '生平里没记的事按「没有」算（没记结婚不等于没结婚）。']);
	// 一段一个 span:英文、日文逐段对照
	const headParts = [run.imported ? '导入' : '', run.mode === 'certificate' ? '凭据 · 指纹一致' : (run.trial ? '试跑' : (run.imported ? '在别的电脑上运行' : '本机运行')), fmtTime(run.at), sampleText || '', blocked.length ? '' : `判了 ${run.cases} 人`].filter(Boolean);
	const head = <p className="verify-runhead"><DotLine parts={headParts} /></p>;
	// 逐例明细住 IndexedDB(断语库只存裁决与计数):这台电脑上没有那份明细时照实说。结论本身不受影响,所以写在结论与图的后面
	const details = (
		<React.Fragment>
			{run.detailsMissing ? <p role="note">{sentenceSpans([
				readonly ? '这一版的逐例明细（人名、例子、分组效应表）不在这台电脑上：换过电脑、恢复过备份，或当时没能存下。' : '这次运行的逐例明细（人名、例子、分组效应表）不在这台电脑上：换过电脑、恢复过备份，或当时没能存下。',
				'裁决与计数不受影响。',
				readonly ? '旧版不能就地重跑；要看明细，回原来那台电脑「⋯ → 导出整条」，再到这里导入，选「并入现有这一条」。' : '重新运行会按当前设置得到一份新的明细。'])}</p> : null}
			{run.detailsUnreadable ? <p role="note"><span>{sentenceSpans(['这次运行的逐例明细暂时读不出来（本机的明细库没打开）。', '裁决与计数不受影响。', '几次都读不出来，重启软件再看。'])}</span> <button type="button" className="verify-link" onClick={()=>{ retryRunDetails(); }}>重试</button></p> : null}
			{run.detailsVolatile ? <p className="is-warn" role="note">{sentenceSpans([
				readonly ? '本机存储已满，这一版的逐例明细没能存下，只在这次打开期间看得到；裁决与计数已存好。' : '本机存储已满，这次运行的逐例明细没能存下，只在这次打开期间看得到；裁决与计数已存好。',
				readonly ? '要留下明细：「⋯ → 导出整条」存成文件。' : '要留下明细：到「存储健康」腾出空间后重新运行，或「⋯ → 导出整条」存成文件。'])}</p> : null}
			{run.detailsLoading ? <p role="status">正在读取这次运行的逐例明细…</p> : null}
		</React.Fragment>
	);
	const foot = <div className="verify-res-foot"><p>{sentenceSpans(caveat)}</p>{details}{head}</div>;
	// 「看判据有没有写准」:展开判据计数那一块并把焦点挪过去
	const acts = actions ? { ...actions, onOpenDefs: onOpenDefs || (()=>{ setDefsOpenTick((x)=>x + 1); setTimeout(()=>{ const el = boxRef.current && boxRef.current.querySelector('.verify-defs summary'); if(el && el.focus){ el.focus(); } }, 30); }) } : null;
	const single = (run.statements || []).length === 1;
	const words = (phrases && Object.keys(phrases).length) ? phrases : null;
	// 右栏:检验细节与怎么算的(没有结论的那几种没有)
	if(part === 'aside'){
		if(blocked.length || partial){ return null; }
		return (
			<div className={`verify-results is-aside${stale ? ' is-stale' : ''}`} ref={boxRef}>
				{(run.statements || []).map((s, i)=><Statement key={s.id} part="aside" s={s} idx={i} run={run} single={single} ph={phOf(words, s)} width={width} nameOf={nameOf} refs={!!refsFor && !stale && !readonly && s.id === refsFor} />)}
			</div>
		);
	}
	if(blocked.length){
		// 诊断信息:技法、人数、错误码各多少(一键复制,报告问题时用)
		const diag = blocked.map((f)=>`${f.technique} 失败 ${f.failed}：${Object.entries(((run.cellStats || {})[f.technique] || {}).codes || {}).map(([c, n])=>`${c}×${n}`).join(' ')}`).join('；');
		return (
			<div className="verify-results" ref={boxRef}>
				{/* 不用 role=alert:运行结束时焦点已落到这里的标题、状态区也念了一遍,再加 alert 会连念三遍 */}
				<div className="verify-castfail">
					<h3 ref={headingRef} tabIndex={headingRef ? -1 : undefined}>这次没有结论：盘没起出来</h3>
					<ul>{blocked.map((f)=><li key={f.technique}><b>{nameOf(f.technique)}</b>：{f.failed} 人一个都没起出盘 —— {f.reason}。{castAdvice(f.reason)}</li>)}</ul>
					<p>{sentenceSpans(['盘没起出来时判据全是「判不出」，算出来的东西说明不了这条断语，所以这次不给结论。', unsaved ? '这次也没有存，之前的结果不受影响。' : ''])}</p>
					{actions ? <div className="verify-next" role="group" aria-label="下一步">
						{actions.onRetry ? <XQButton type="primary" onClick={actions.onRetry}>再运行一次</XQButton> : null}
						{actions.onCopyDiag ? <XQButton onClick={()=>actions.onCopyDiag(diag)}>复制诊断信息</XQButton> : null}
					</div> : null}
				</div>
				{head}
			</div>
		);
	}
	return (
		<div className={`verify-results${stale ? ' is-stale' : ''}${width > 0 && width < 460 ? ' is-narrow' : ''}`} ref={boxRef}>
			{stale ? <p className="verify-stale" role="status">{staleText || '命题改过了，下面是上一次的结果：再运行一次看新的。'}</p> : null}
			{partialFails.map((f)=><p key={f.technique} className="verify-warn" role="note">{nameOf(f.technique)}有 {f.failed} 人没起出盘（{f.reason}）：这些人记作「判不出」，没算进下面的计数。</p>)}
			{partial ? (
				<section className="verify-res is-partial">
					<h3 className="verify-verdict-line" ref={headingRef} tabIndex={headingRef ? -1 : undefined}>未跑完 · 不作结论</h3>
					<p className="verify-reason">{sentenceSpans([`${partialReason(run)}。`, '只看一部分人，结论会随人数变。', '先看下面每个判据是不是都有「是」也有「否」；写得没问题，再拿全部的人来验。', run.capped ? '人数超过软件一次能跑的，照「别人怎么复核」导出到命令行跑全量。' : ''])}</p>
					<div className="verify-res-foot">{details}{head}</div>
				</section>
			) : (run.statements || []).map((s, i)=><Statement key={s.id} s={s} idx={i} run={run} single={single} part={part} ph={phOf(words, s)} onExclude={readonly ? null : onExclude} onOpenCase={onOpenCase} excluded={excluded} headingRef={i === 0 ? headingRef : undefined} versionLine={i === 0 && !stale ? versionLine : ''} actions={readonly || stale ? null : acts} width={width} nameOf={nameOf} refs={!!refsFor && !stale && !readonly && s.id === refsFor} foot={i === (run.statements || []).length - 1 ? foot : null} />)}
			{part === 'main' ? (
				<div className="verify-more">
					<Definitions key={defsTick} run={run} nameOf={nameOf} open examplesOpen />
					{partial ? null : (run.statements || []).map((s, i)=><ForestFold key={s.id} s={s} run={run} open title={single ? '' : `第 ${i + 1} 条`} />)}
				</div>
			) : <Definitions key={defsOpenTick} run={run} nameOf={nameOf} open={partial || defsOpenTick > 0} />}
		</div>
	);
}

// 给结果页的每条命题补上「占几成有没有条件」与句子里条件 / 结果的判据名(内核结果里没有这两项,按命题补)
export function withRateCond(run, claim){
	if(!run || !claim){ return run; }
	const byId = {}; claimStatements(claim).forEach((st, i)=>{ byId[st.id || `s${i + 1}`] = st; });
	return { ...run, statements: (run.statements || []).map((s)=>{
		const st = byId[s.id];
		const out = { ...s, names: sentenceNames(st) };   // 证据链按名字从判据计数里取条件 / 结果那两行
		return s.kind === 'rate' ? { ...out, params: { ...(s.params || {}), hasCond: !!rateCondition(st) } } : out;
	}) };
}
