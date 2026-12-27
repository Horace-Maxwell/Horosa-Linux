// 结论的人话:结果页最大的那一行(「更常见,大约多两成」「没有看出差别」),和断语库每条下面的状态(支持 / 没差别 / 相反 / 未验)。
//   只是换个说法:支持不支持仍由内核的精确检验判,这里只看它判出来的裁决、两组比例与方向。
import { riskRatio, nullAcceptance, rateInterval } from './verifyStats';
import { claimVerdict, runConclusive } from './claimDraft';

const num = (t)=>{ const m = /^(-?\d+)\/(\d+)$/.exec(`${t === undefined || t === null ? '' : t}`); if(m){ return Number(m[2]) ? Number(m[1]) / Number(m[2]) : NaN; } if(t === undefined || t === null || t === ''){ return NaN; } const x = Number(t); return Number.isFinite(x) ? x : NaN; };
export const altOf = (s)=>((s.params && s.params.alternative) || (s.kind === 'association' ? 'greater' : 'two-sided'));
// 拿来比的两个比例:比较两组 = 有条件的 / 没条件的;占几成 = 数出来的 / 对照比例
export const ratesOf = (s)=>(s.kind === 'rate' ? [num(s.rate), num(s.p0)] : [num(s.rateWithFeature), num(s.rateWithoutFeature)]);
// 方向与断语说的相反(没有另做反方向的检验,只看两个比例谁大)
export function isAgainst(s){
	if(!s || s.verdict !== 'not_supported' || (s.kind !== 'association' && s.kind !== 'rate')){ return false; }
	const [a, b] = ratesOf(s); const alt = altOf(s);
	return (alt === 'greater' && a < b) || (alt === 'less' && a > b);
}
// 反得明显:反过来那个方向上,单凭巧合也很难差到这里(同一档门槛)。只决定话怎么说(「相反」还是「没差别」),不是另一个裁决
export function isClearlyAgainst(s){
	if(!isAgainst(s)){ return false; }
	const back = altOf(s) === 'less' ? 'greater' : 'less';
	const thr = Number(s.threshold || (s.params && s.params.alpha));
	if(s.kind === 'rate'){
		const p0 = num(s.p0); const iv = rateInterval(Number(s.hits) || 0, Number(s.n) || 0, back, thr);
		return !!iv && Number.isFinite(p0) && (back === 'less' ? iv.hi < p0 : iv.lo > p0);
	}
	const t = s.table || {};
	const acc = nullAcceptance(t.featureAndLabel || 0, t.featureOnly || 0, t.labelOnly || 0, t.neither || 0, back, thr);
	return !!acc && acc.outside;
}

const CN = ['', '一', '两', '三', '四', '五', '六', '七', '八', '九', '十'];
// 差多少:倍数写成「几成」「几倍」。1.2 → 多两成;2.06 → 是 2 倍;0.7 → 少三成
export function howMuch(rr){
	if(!(Number.isFinite(rr) && rr > 0)){ return ''; }
	if(rr >= 1){
		if(rr < 1.05){ return '只多一点点'; }
		if(rr < 1.85){ return `大约多${CN[Math.max(1, Math.min(9, Math.round((rr - 1) * 10)))]}成`; }
		const x = rr < 10 ? Math.round(rr * 2) / 2 : Math.round(rr);
		return `大约是 ${x} 倍`;
	}
	if(rr > 0.95){ return '只少一点点'; }
	const t = Math.max(1, Math.min(10, Math.round((1 - rr) * 10)));
	return t >= 10 ? '几乎没有' : `大约少${CN[t]}成`;
}

const tensText = (r)=>`${(r * 100).toFixed(r < 0.1 ? 1 : 0)}%`;
// 结果页最大的那一行。hint = 逐步校正有没有在前一条就停(run.hints[id])
export function headlineOf(s, hint){
	if(!s){ return ''; }
	const t = s.table || {};
	if(s.verdict === 'insufficient'){
		if(s.kind === 'association'){
			const yes = (t.featureAndLabel || 0) + (t.featureOnly || 0); const no = (t.labelOnly || 0) + (t.neither || 0);
			if(!yes || !no){ return '比不出来，缺一组对照'; }
		}
		return '人数太少，还判不了';
	}
	if(s.kind === 'implication'){ return s.counterexamples ? `碰到 ${s.counterexamples} 个反例` : '没碰到反例'; }
	const [a, b] = ratesOf(s); const alt = altOf(s);
	if(s.verdict === 'holds'){
		if(s.kind === 'rate'){ return a >= b ? `确实更高，占 ${tensText(a)}` : `确实更低，占 ${tensText(a)}`; }
		const rr = riskRatio(t.featureAndLabel || 0, t.featureOnly || 0, t.labelOnly || 0, t.neither || 0);
		const more = Number.isFinite(a) && Number.isFinite(b) ? a >= b : alt !== 'less';
		const word = more ? '更常见' : '更少见';
		if(rr.estimable && !rr.corrected){ return `${word}，${howMuch(rr.rr)}`; }
		// 空着的是哪一边要说对:有条件的人里一个也没有,与没条件的那一边一个也没有,是相反的两句
		if(rr.estimable && !t.featureAndLabel){ return `${word}，有这个条件的人里一个也没有`; }
		return rr.estimable ? `${word}，另一边一个也没有` : word;
	}
	if(isClearlyAgainst(s)){
		if(s.kind === 'rate'){ return alt === 'less' ? '正好相反，更高' : '正好相反，更低'; }
		return alt === 'less' ? '正好相反，更常见' : '正好相反，更少见';
	}
	if(s.significant && s.liftOk === false && !(hint && hint.sequentialStop)){ return '有差别，但没到要求的倍数'; }
	return '没有看出差别';
}
// 断语库每条的状态:{ key, text, tone }
//   支持 = 过了统计检验;没碰到反例 = 「是否全都」没找到反例(两种支持不是一回事,分开写);没差别 = 没过检验;相反 = 没过检验、而且反得明显
const STATUS = {
	none: ['未验', 'muted'], partial: ['只试了一部分', 'muted'], insufficient: ['人数不够', 'warn'],
	holds: ['支持', 'ok'], unrefuted: ['没碰到反例', 'ok'], refuted: ['有反例', 'bad'], against: ['相反', 'bad'], not_supported: ['没差别', 'muted'],
};
export function claimStatus(entry){
	let key = claimVerdict(entry);
	const run = entry && entry.lastRun;
	const s = run && Array.isArray(run.statements) ? run.statements[0] : null;
	if(key === 'holds' && s && s.kind === 'implication'){ key = 'unrefuted'; }
	if(key === 'not_supported' && runConclusive(run) && isClearlyAgainst(s)){ key = 'against'; }
	const st = STATUS[key] || STATUS.none;
	return { key: STATUS[key] ? key : 'none', text: st[0], tone: st[1] };
}
