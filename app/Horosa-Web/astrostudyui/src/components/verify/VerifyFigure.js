import React from 'react';
import { nullAcceptance, levelText } from '../../utils/verify/verifyStats';
import { ratesOf, altOf } from '../../utils/verify/verdictWords';
import { labelCellStyle } from '../../utils/labelCell';
import { sentenceSpans } from '../../utils/recordStoreNotice';
import { toDisplayScript, UI_EN, UI_JA } from '../../utils/scriptMode';
import { useUiScriptMode } from '../../utils/uiEnglish';

// 验证页的图:
//   · 点阵:一百个点就是一百个人,亮着的是有这个结果的;两组并排,差别一眼看得见(自然频数比百分比好懂)。
//     1.2% 画成一个整点加五分之一个点,不四舍五入抹掉差别;
//   · 偶然范围:主要数字下面一根从 0 起的轴,浅色一段 = 两边毫无关系时这个比例也常落进去的范围(费希尔检验的零分布,按这条的方向与门槛画);
//   · 运行时的进度也用同一块点阵:一百个点一个个亮起来;
//   · 森林图:各组分开看(在折叠里)。
const pct = (x)=>(Number.isFinite(x) ? `${(x * 100).toFixed(1)}%` : '—');
const times = (x)=>(Number.isFinite(x) ? (x >= 10 ? x.toFixed(1) : x.toFixed(2)) : '—');

const CELL = 10; const DOT_R = 3.1;
// 不满一个点的那一点:画成扇形(从十二点起顺时针)
function wedge(cx, cy, r, f){
	const t = f * Math.PI * 2; const x = cx + r * Math.sin(t); const y = cy - r * Math.cos(t);
	return `M${cx} ${cy}L${cx} ${(cy - r).toFixed(3)}A${r} ${r} 0 ${f > 0.5 ? 1 : 0} 1 ${x.toFixed(3)} ${y.toFixed(3)}Z`;
}
export function DotField({ share, tone = 'a', cols = 10 }){
	const v = Math.max(0, Math.min(100, (Number.isFinite(share) ? share : 0) * 100));
	const rows = 100 / cols;
	const dots = [];
	for(let i = 0; i < 100; i += 1){
		const cx = (i % cols) * CELL + CELL / 2; const cy = Math.floor(i / cols) * CELL + CELL / 2;
		const f = Math.max(0, Math.min(1, v - i));
		const full = f > 0.985;
		dots.push(<circle key={i} cx={cx} cy={cy} r={DOT_R} className={full ? 'is-on' : ''} />);
		if(!full && f > 0.015){ dots.push(<path key={`w${i}`} d={wedge(cx, cy, DOT_R, f)} className="is-on" />); }
	}
	return <svg className={`verify-dots is-${tone}`} viewBox={`0 0 ${cols * CELL} ${rows * CELL}`} aria-hidden="true" focusable="false">{dots}</svg>;
}

// 轴的上限取整:0.043 → 5%
const niceTop = (x)=>{ const v = Math.max(x, 0.01); const e = Math.pow(10, Math.floor(Math.log10(v))); const m = v / e; const n = m <= 1 ? 1 : (m <= 2 ? 2 : (m <= 2.5 ? 2.5 : (m <= 5 ? 5 : 10))); return Math.min(1, n * e); };
const tick = (x)=>`${Number((x * 100).toFixed(2))}%`;
function ChanceStrip({ a, b, band, top }){
	const at = (v)=>`${Math.max(0, Math.min(100, (v / top) * 100))}%`;
	return (
		<div className="verify-strip" aria-hidden="true">
			<div className="verify-strip-axis">
				<i className="verify-strip-band" style={{ left: at(band.lo), width: `calc(${at(band.hi)} - ${at(band.lo)})` }} />
				{Number.isFinite(b) ? <i className="verify-strip-pt is-b" style={{ left: at(b) }} /> : null}
				<i className="verify-strip-pt is-a" style={{ left: at(a) }} />
			</div>
			<div className="verify-strip-ticks">{[0, top / 2, top].map((v, i)=><i key={i} style={{ left: at(v) }}>{tick(v)}</i>)}</div>
		</div>
	);
}

// 有「」的说法(词、事件名)不再套一层
const q = (x)=>(/[「」]/.test(`${x}`) ? `${x}` : `「${x}」`);
function Side({ tone, label, share, count, total }){
	return (
		<div className={`verify-side-by is-${tone}`}>
			<span className="verify-side-l">{label}</span>
			<DotField share={share} tone={tone} />
			<b className="verify-side-n">{pct(share)}</b>
			{total ? <span className="verify-side-c">{count} / {total} 人</span> : <span className="verify-side-c">对照</span>}
		</div>
	);
}
export function ResultFigure({ s, ph }){
	const t = s.table || {};
	const a = t.featureAndLabel || 0; const b = t.featureOnly || 0; const c = t.labelOnly || 0; const d = t.neither || 0;
	if(s.kind === 'implication'){
		if(!(s.support > 0)){ return null; }
		const ok = s.support - (s.counterexamples || 0);
		return (
			<div className="verify-figure" role="img" aria-label={`满足${q(ph.cond)}的 ${s.support} 人里，${ok} 人也满足${q(ph.result)}（${pct(ok / s.support)}）`}>
				<div className="verify-sides"><Side tone="a" label="有这个条件，也有这个结果" share={ok / s.support} count={ok} total={s.support} /></div>
			</div>
		);
	}
	const [r1, r0] = ratesOf(s);
	if(s.kind === 'rate'){
		const hasCond = !!(s.params && s.params.hasCond);
		if(!Number.isFinite(r1)){ return null; }
		return (
			<div className="verify-figure" role="img" aria-label={`${hasCond ? `有${q(ph.cond)}的` : '样本里'} ${s.n} 人里 ${s.hits} 人${q(ph.result)}（${pct(r1)}）；对照比例 ${pct(r0)}`}>
				<div className="verify-sides"><Side tone="a" label={hasCond ? '有这个条件的人' : '整批人'} share={r1} count={s.hits} total={s.n} /><Side tone="b" label="拿来比的比例" share={r0} /></div>
				<p className="verify-figure-note">一百个点就是一百个人，亮着的是有这个结果的。</p>
			</div>
		);
	}
	if(!(a + b) || !(c + d)){ return null; }
	const x1 = a / (a + b); const x0 = c / (c + d);
	return (
		<div className="verify-figure">
			<div className="verify-sides" role="img" aria-label={`有${q(ph.cond)}的 ${a + b} 人里 ${a} 人${q(ph.result)}（${pct(x1)}），没有的 ${c + d} 人里 ${c} 人（${pct(x0)}）`}>
				<Side tone="a" label="有这个条件的人" share={x1} count={a} total={a + b} />
				<Side tone="b" label="没有这个条件的人" share={x0} count={c} total={c + d} />
			</div>
			<p className="verify-figure-note">一百个点就是一百个人，亮着的是有这个结果的。</p>
		</div>
	);
}
// 偶然范围那根轴:比较两组、判得出时才有
export function ChanceFigure({ s }){
	const t = s.table || {};
	const a = t.featureAndLabel || 0; const b = t.featureOnly || 0; const c = t.labelOnly || 0; const d = t.neither || 0;
	const alt = altOf(s);
	const thr = Number(s.threshold || (s.params && s.params.alpha));
	const testable = s.kind === 'association' && s.verdict !== 'insufficient' && a + b > 0 && c + d > 0;
	// 接受域按四格表与门槛算一次(运行别的断语时进度每跳一下整页都会重画,不每次重算)
	const acc = React.useMemo(()=>(testable ? nullAcceptance(a, b, c, d, alt, thr) : null), [testable, a, b, c, d, alt, thr]);
	if(!acc){ return null; }
	const x1 = a / (a + b); const x0 = c / (c + d);
	const top = niceTop(Math.max(x1, x0, acc ? acc.rateHi : 0) * 1.04);
	// 实际落在哪:以内核的裁决为准(浮点画的范围只在 p 恰贴着门槛时可能差一格)
	let where = '';
	if(acc){
		if(!s.significant && !acc.outside){ where = `这次是 ${pct(x1)}（金点），没有超出巧合的范围。`; }
		else if(s.significant && acc.outside){ where = `这次是 ${pct(x1)}（金点），超出了巧合的范围。`; }
		else if(acc.outside){ where = `这次是 ${pct(x1)}（金点），超出了巧合的范围，但这条没算支持（原因见上）。`; }
		else{ where = `这次是 ${pct(x1)}（金点），正好在边上。`; }
	}
	const range = acc ? (alt === 'greater' ? `就算两边毫无关系，单凭巧合，这个比例也有 ${levelText(acc.level)} 以上的机会落在浅色一段里：不超过 ${pct(acc.rateHi)}。`
		: (alt === 'less' ? `就算两边毫无关系，单凭巧合，这个比例也有 ${levelText(acc.level)} 以上的机会落在浅色一段里：不低于 ${pct(acc.rateLo)}。`
			: `就算两边毫无关系，单凭巧合，这个比例也有 ${levelText(acc.level)} 以上的机会落在浅色一段里：${pct(acc.rateLo)} 到 ${pct(acc.rateHi)}。`)) : '';
	return <div className="verify-chance"><ChanceStrip a={x1} b={x0} band={{ lo: acc.rateLo, hi: acc.rateHi }} top={top} /><p className="verify-figure-note">{sentenceSpans([range, where])}</p></div>;
}

// 运行时的进度:同一块点阵,横着排(二十个一行),一个点 = 百分之一
export function RunDots({ done, total }){ return <DotField share={total ? done / total : 0} tone="run" cols={20} />; }

// 森林图:每行方块 = 风险比,横线 = 95% 区间;对数刻度,竖虚线 = 1(两组一样);按「全部 / 资料等级 / 性别 / 年代」分块。
//   图是给看的;读屏用户读同一份数字的表(WCAG 2.2 SC 1.1.1:图要有等价的文字替代)
const FAMILY_LABEL = { all: '', rodden: '资料等级', gender: '性别', era: '出生年代' };
const NOT_ESTIMABLE = { group: '条件在这组里全有或全无，没法比', 'no-events': '两组都没有结果为是的人，无法估计', empty: '这一组没有人' };
export function Forest({ rows: rows0, width }){
	const mode = useUiScriptMode();
	const word = (x)=>toDisplayScript(x, 'verify');   // 日文界面里图上的字只换字形、不译:这张图上写的是整句的话,自己先换好
	// 整个分组维度都没法比(多半是判据本身就按它分,比如条件是「性别是男」再按性别分组):整组不画,下面一句说明
	const famAll = {}; (rows0 || []).forEach((r)=>{ if(r.family !== 'all'){ famAll[r.family] = (famAll[r.family] === undefined ? true : famAll[r.family]) && !r.estimable; } });
	const dropped = Object.keys(famAll).filter((f)=>famAll[f]);
	const rows = (rows0 || []).filter((r)=>dropped.indexOf(r.family) < 0);
	const ok = rows.filter((r)=>r.estimable);
	const hasDiamond = ok.some((r)=>r.key === 'mh-decade');
	const hasCorrected = ok.some((r)=>r.corrected);
	if(!ok.length){ return <p className="verify-hint">各组都没法比（条件或结果在组里全一样）。</p>; }
	// 宽按结果栏量(窄栏 / 放大档不再把整张图缩小、字跟着变小):图放在折叠区里,左边多 24px 内边距,量到的宽先减掉;300–720 之间,字号保持 CSS 像素
	const W = Math.max(300, Math.min(720, Math.round((width || 624) - 24))); const L = Math.min(140, Math.round(W * 0.26)); const R = W - 112; const ROW = 26;
	const lines = []; let fam = '';
	rows.forEach((r)=>{ if(r.family !== fam && FAMILY_LABEL[r.family]){ lines.push({ head: FAMILY_LABEL[r.family] }); } fam = r.family; lines.push(r); });
	const twoRows = mode === UI_EN ? W < 680 : (mode === UI_JA ? W < 600 : W < 420);   // 轴下两端的说明:放不下一行就上下两行
	const H = ROW * lines.length + (twoRows ? 66 : 48);
	const lo = Math.min(0.25, ...ok.map((r)=>r.lo)); const hi = Math.max(4, ...ok.map((r)=>r.hi));
	const x = (v)=>L + ((Math.log(v) - Math.log(lo)) / (Math.log(hi) - Math.log(lo))) * (R - L);
	const ticks = [0.1, 0.25, 0.5, 1, 2, 4, 10, 25].filter((t)=>t >= lo && t <= hi);
	const axisY = ROW * lines.length + 8;
	// 图例只写图上真画出来的记号
	const legend = ['方块 = 各组的倍数，横线 = 95% 区间'].concat(hasCorrected ? ['空心方块（带 *）= 有一格是 0，各格加 0.5 修正后的估计，仅供参考'] : []).concat(hasDiamond ? ['菱形 = 按出生年代分层合并'] : []).join('；');
	return (
		<React.Fragment>
		<svg className="verify-forest" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false">
			<line x1={x(1)} y1="2" x2={x(1)} y2={axisY} className="verify-forest-one" />
			{lines.map((r, i)=>{
				const y = 15 + i * ROW;
				if(r.head){ return <text key={`h${i}`} x="4" y={y + 4} className="verify-forest-head">{word(r.head)}</text>; }
				const all = r.family === 'all';
				return (
					<g key={r.key}>
						<text x={all ? 4 : 16} y={y + 4} className={`verify-forest-label${all ? ' is-all' : ''}`}>{word(r.label)}</text>
						{r.estimable ? (
							<React.Fragment>
								<line x1={x(Math.max(lo, r.lo))} y1={y} x2={x(Math.min(hi, r.hi))} y2={y} className="verify-forest-ci" />
								{r.key === 'mh-decade'
									? <polygon points={`${x(r.rr)},${y - 6} ${x(r.rr) + 6},${y} ${x(r.rr)},${y + 6} ${x(r.rr) - 6},${y}`} className="verify-forest-pt is-all" />
									: <rect x={x(r.rr) - (all ? 5 : 4)} y={y - (all ? 5 : 4)} width={all ? 10 : 8} height={all ? 10 : 8} className={`verify-forest-pt${all ? ' is-all' : ''}${r.corrected ? ' is-corrected' : ''}`} />}
								<text x={R + 12} y={y + 4} className="verify-forest-axis">{times(r.rr)}{r.corrected ? '*' : ''} · {word(`${r.n} 人`)}</text>
							</React.Fragment>
						) : <text x={L} y={y + 4} className="verify-forest-axis">{word(NOT_ESTIMABLE[r.reason] || '无法估计')}</text>}
					</g>
				);
			})}
			<line x1={L} y1={axisY} x2={R} y2={axisY} className="verify-forest-one is-axis" />
			{ticks.map((t)=><text key={t} x={x(t)} y={axisY + 15} textAnchor="middle" className="verify-forest-axis">{t}</text>)}
			<text x={L} y={axisY + 34} className="verify-forest-axis">{word('← 有条件的人结果更少')}</text>
			<text x={R} y={axisY + (twoRows ? 52 : 34)} textAnchor="end" className="verify-forest-axis">{word('结果更常见 →')}</text>
		</svg>
		<table className="verify-sr-only">
			<caption>分组看：各组的倍数（有条件的人结果为是的比例 ÷ 没有条件的人的）与 95% 区间</caption>
			<thead><tr><th scope="col" style={labelCellStyle('组')}>组</th><th scope="col" style={labelCellStyle('倍数')}>倍数</th><th scope="col" style={labelCellStyle('95% 区间')}>95% 区间</th><th scope="col" style={labelCellStyle('人数')}>人数</th></tr></thead>
			<tbody>{rows.map((r)=><tr key={r.key}><th scope="row">{FAMILY_LABEL[r.family] ? `${FAMILY_LABEL[r.family]} · ` : ''}{r.label}</th>{r.estimable ? <React.Fragment><td>{times(r.rr)}{r.corrected ? '（修正后的估计）' : ''}</td><td>{times(r.lo)}–{times(r.hi)}</td><td>{r.n}</td></React.Fragment> : <td colSpan={3}>{NOT_ESTIMABLE[r.reason] || '无法估计'}</td>}</tr>)}</tbody>
		</table>
		<p className="verify-hint">{sentenceSpans([`${legend}。`, '各组方向不一致常常只是巧合。', hasDiamond ? '「按出生年代分层」与「全部」差得多，说明出生年代（同时影响盘面与生平记载）在里面起作用。' : '', dropped.length ? `${dropped.map((f)=>FAMILY_LABEL[f]).join('、')}：条件本身在每组里全有或全无，没法分组比，略去。` : ''])}</p>
		</React.Fragment>
	);
}
