import React from 'react';
import { XQButton, XQInput, XQSegmented, XQSelect } from '../xq-ui';
import { claimStatements, sentenceNames, statementForKind, rateCondition, rateNeedsReview, referencedPredicates, emptyPredicates, misfitPredicates, whereWith, CLAIM_KINDS, RESULT_NAME, SAMPLE_PRESETS } from '../../utils/verify/claimDraft';
import { predPhrase } from '../../utils/verify/claimText';
import { useUiScriptMode } from '../../utils/uiEnglish';
import { UI_EN, UI_JA } from '../../utils/scriptMode';
import { casesFromMyCharts, myChartFieldCatalog } from '../../utils/verify/myCharts';
import { SentenceLine, useDirWord, useJoinWords, notText } from './VerifySentence';
import VerifyPanel from './VerifyPanel';
import useExplore from './useExplore';
import { COND_TREE, RESULT_TREE, myTrees, itemsOfTree, optionOfSpec } from './verifyOptions';
import { readGroup, groupEmpty, partEmpty, atomSentence, atomPhrase, groupKind, isSingle, clueStatus } from './verifyGroup';
import { libraryOf } from './verifyShares';
import { LimitInput, LIMIT_MIN, LIMIT_MAX } from './VerifyForms';

// 提问台:条件与结果两张选项表并排铺在页上,下面一排是样本 / 问法 / 方向 / 对照 / 严格程度,最后一行是拼好的整句与运行。
//   没跑过时两张表一直开着;跑出结果以后收成只剩已选的几行(点「换一个」再展开)。claim = 命题,onEdit(next, 哪一处) = 改一步。
export const ALTS = [{ value: 'greater', label: '更常见' }, { value: 'less', label: '更少见' }, { value: 'two-sided', label: '不同' }];
export const RATE_ALTS = [{ value: 'greater', label: '更高' }, { value: 'less', label: '更低' }, { value: 'two-sided', label: '不同' }];
// 严格程度 = α(显著性水平):三档常用值,说法写成普通人看得懂的「100 条无效的断语里,约几条会碰巧显示支持」;命题文件里写了别的值照用
export const ALPHA_OPTIONS = [
	{ value: '0.05', label: '宽', hint: '100 条毫无作用的断语里，约 5 条会碰巧显示支持（α = 0.05）', full: '100 条毫无作用的断语里，约 5 条会碰巧显示支持。' },
	{ value: '0.01', label: '标准', hint: '100 条里，约 1 条（α = 0.01）', full: '100 条毫无作用的断语里，约 1 条会碰巧显示支持。' },
	{ value: '0.001', label: '严', hint: '1000 条里，约 1 条（α = 0.001）', full: '1000 条毫无作用的断语里，约 1 条会碰巧显示支持。' },
];

export const firstStatement = (c)=>claimStatements(c)[0] || null;
export const altOfStatement = (st)=>(st ? (st.alternative || (st.kind === 'association' ? 'greater' : 'two-sided')) : '');
export const alphaOf = (st)=>(st && st.alpha ? st.alpha : '0.01');
export const alphaLabel = (alpha)=>(ALPHA_OPTIONS.find((o)=>o.value === alpha) || { label: `α = ${alpha}` }).label;
export function sampleTextOf(claim){
	const sample = (claim && claim.cases) || {};
	if(sample.mine){ const tags = Array.isArray(sample.mine.tags) ? sample.mine.tags : []; return tags.length ? `我的命盘（标签 ${tags.join('、')}）` : '我的命盘（全部）'; }
	if(!sample.celebrities){ return '自定义命例（在命题文件里看）'; }
	const lv = (sample.celebrities.rodden || []).join(' / ') || '全部';
	if(!Number.isInteger(sample.limit)){ return `名人库 ${lv} 级 · 全部符合的人`; }
	return Number.isInteger(sample.offset) && sample.offset ? `名人库 ${lv} 级 · 第 ${sample.offset + 1}–${sample.offset + sample.limit} 人` : `名人库 ${lv} 级 · 前 ${sample.limit} 人`;
}
// 换问法:见 statementForKind(条件 / 结果 / 人群条件都带过去;「占几成」的条件进 where)
export function claimWithKind(claim, kind){
	const st0 = firstStatement(claim);
	if(!st0 || st0.kind === kind){ return null; }
	const nx = statementForKind(st0, kind);
	const next = { ...claim, define: { ...(claim.define || {}) }, statements: [nx].concat(claimStatements(claim).slice(1)) };
	const need = sentenceNames(nx);
	if(typeof need.cond === 'string' && !next.define[need.cond]){ next.define[need.cond] = { technique: 'bazi', contains: '' }; }
	if(typeof need.result === 'string' && !next.define[need.result]){ next.define[need.result] = { event: { type: '' } }; }
	// 新问法不再用到、又还空着的判据去掉(内核不收空判据;写了内容的留着,换回来还在)
	const used = referencedPredicates(next);
	Object.keys(next.define).forEach((k)=>{ if(!used.has(k) && emptyPredicates({ define: { [k]: next.define[k] }, statements: [{ feature: k }] }).length){ delete next.define[k]; } });
	return next;
}
// 早先的「占几成」只数了全样本里有「条件」的人:改成「有条件的人里结果占几成」(原来的条件进人群条件,结果另选)
function fixedLegacyRate(claim){
	const st0 = firstStatement(claim);
	const defs = claim.define || {};
	const cond = st0.feature;
	const res = cond === RESULT_NAME ? `${RESULT_NAME}2` : RESULT_NAME;
	return { ...claim, define: { ...defs, [res]: defs[res] || { event: { type: '' } } }, statements: [{ ...st0, where: whereWith(cond, st0.where), feature: res, alternative: st0.alternative || 'greater' }].concat(claimStatements(claim).slice(1)) };
}

const FEW = 20;   // 样本里有这个结果的不到这么多人,差多少都多半看不出(与结果页「人数太少」同一条线)

// 拼好的整句。条件、结果、方向、对照比例都能点:点了就回到上面那一格去改
function Sentence({ claim, techOptions, cond, result, misfits, onFocus, onOpenJson }){
	const dirWord = useDirWord(); const words = useJoinWords(); const mode = useUiScriptMode();
	const st0 = firstStatement(claim);
	const zh = mode !== UI_EN && mode !== UI_JA;
	const bare = zh && st0.kind !== 'association';   // 「凡是女性」「女性里」用光秃秃的说法;英文、日文的句子里条件恒为一个分句
	const tok = (role, p, i)=>{
		const bad = !partEmpty(p, techOptions) && misfits.indexOf(p.name || (role === 'cond' ? cond : result).name) >= 0;
		const empty = bad || partEmpty(p, techOptions);
		const label = role === 'cond' ? '条件' : '结果';
		const neg = !!(p && p.neg) && !empty;
		const said = empty ? (bad ? '这个样本里没有，重选一个' : (role === 'cond' ? '选一个条件' : '选一个结果')) : (p.deep ? '写在命题文件里的一组' : atomSentence(p.spec, role === 'cond' && (bare || p.neg) ? 'who' : role, techOptions).text);
		const text = neg && zh && !p.deep ? notText(said, atomPhrase(p.spec, techOptions).noun ? 'noun' : (role === 'result' && p.spec.event ? 'event' : '')) : (neg && zh ? `不是「${said}」` : said);
		const btn = <button type="button" data-tok={label} className={`verify-tok${empty ? ' is-empty' : ''}`} aria-label={`${label}：${text}（点开修改）`} onClick={()=>(p && p.deep ? onOpenJson && onOpenJson() : onFocus(role, i))}>{text}</button>;
		return neg && !zh ? words.not(btn, role) : btn;
	};
	const node = (role, g)=>(g.parts.length ? g.parts : [null]).map((p, i)=><React.Fragment key={i}>{i ? words.join(g.join) : null}{tok(role, p, i)}</React.Fragment>);
	const rate = st0.kind === 'rate'; const alts = rate ? RATE_ALTS : ALTS; const alt = altOfStatement(st0);
	const hasCond = !rate || !!rateCondition(st0);
	const condNoun = bare && isSingle(cond) && !!atomPhrase(cond.parts[0].spec, techOptions).noun;
	const dir = st0.kind === 'implication' ? null : <b data-tok="方向">{dirWord(st0.kind, alt, (alts.find((a)=>a.value === alt) || alts[0]).label)}</b>;
	return (
		<p className="verify-sent-main">
			<SentenceLine kind={st0.kind} cond={hasCond ? <React.Fragment>{node('cond', cond)}</React.Fragment> : null} result={<React.Fragment>{node('result', result)}</React.Fragment>} dir={dir} dirValue={alt} p0={rate ? <b>{`${st0.p0 || '1/2'}`}</b> : null} hasCond={hasCond} condNoun={condNoun} rk={groupKind(result, techOptions)} />
		</p>
	);
}

// 样本 / 问法 / 方向 / 对照比例 / 严格程度:一排直接改
function Setup({ claim, onEdit, onOpenJson }){
	const st0 = firstStatement(claim);
	const sample = claim.cases || {};
	const isMine = !!sample.mine;
	const cat = React.useMemo(()=>(isMine ? myChartFieldCatalog() : null), [isMine]);
	const tags = React.useMemo(()=>(isMine && Array.isArray(sample.mine.tags) ? sample.mine.tags : []), [isMine, sample.mine]);
	const count = React.useMemo(()=>(isMine ? casesFromMyCharts({ mine: { tags }, limit: 2000 }).length : 0), [isMine, tags]);
	const preset = SAMPLE_PRESETS.find((p)=>JSON.stringify(p.cases.celebrities) === JSON.stringify(sample.celebrities));
	const limit = Number.isInteger(sample.limit) ? sample.limit : null;
	const setCases = (c)=>onEdit({ ...claim, cases: c }, 'cases');
	const setSt = (patch)=>onEdit({ ...claim, statements: [{ ...st0, ...patch }].concat(claimStatements(claim).slice(1)) }, `st:${Object.keys(patch).join(',')}`);
	const rate = st0.kind === 'rate';
	const alpha = alphaOf(st0);
	const alphas = ALPHA_OPTIONS.some((o)=>o.value === alpha) ? ALPHA_OPTIONS : ALPHA_OPTIONS.concat([{ value: alpha, label: `α = ${alpha}`, hint: '' }]);
	const custom = !isMine && !sample.celebrities;
	// 两张卡左右对着放:左 = 从哪取人,右 = 怎么问;每张三行,名目一列、控件一列,控件铺满
	const item = (label, node)=><div className="verify-set"><span className="verify-set-l">{label}</span><div className="verify-set-c">{node}</div></div>;
	const off = Number.isInteger(sample.offset) ? sample.offset : 0;
	const clue = clueStatus(claim); const looked = clue.clues.find((c)=>!c.mine);
	return (
		<div className="verify-setup" role="group" aria-label="样本与问法">
			<div className="verify-set-card" data-tok="样本">
				{item('样本', <XQSegmented name="verify-sample-from" aria-label="样本从哪取" value={custom ? '' : (isMine ? 'mine' : 'cel')} options={[{ value: 'cel', label: '名人库' }, { value: 'mine', label: '我的命盘' }]}
					onChange={(e)=>setCases(e.target.value === 'mine' ? { mine: { tags: [] } } : JSON.parse(JSON.stringify(SAMPLE_PRESETS[0].cases)))} />)}
				{custom ? <button type="button" className="verify-link" onClick={onOpenJson}>自定义命例（在命题文件里看）</button> : null}
				{isMine ? (
					<React.Fragment>
						{item('标签', <XQSelect mode="multiple" allowClear value={tags} onChange={(v)=>setCases({ mine: { tags: v || [] }, ...(sample.limit ? { limit: sample.limit } : {}) })} options={(cat ? cat.tags : []).map((t)=>({ value: t, label: t }))} placeholder="不选标签 = 全部命盘" className="verify-set-tags" aria-label="只取带这些标签的命盘" />)}
						{item('人数', <span className="verify-set-n">{`共 ${count} 张`}</span>)}
					</React.Fragment>
				) : null}
				{!custom && !isMine ? (
					<React.Fragment>
						{item('等级', <XQSelect value={preset ? preset.key : undefined} onChange={(v)=>{ const p = SAMPLE_PRESETS.find((x)=>x.key === v); if(p){ setCases({ ...JSON.parse(JSON.stringify(p.cases)), limit: limit || p.cases.limit }); } }} options={SAMPLE_PRESETS.map((p)=>({ value: p.key, label: p.cases.celebrities.rodden.join(' / ') + ' 级' }))} placeholder="自定义（见命题文件）" className="verify-set-level" aria-label="资料等级（都有出生时刻）" title="资料等级（都有出生时刻）" />)}
						{item('人数', limit === null
							? <span className="verify-f-note">{`命题里没写人数 = 全部符合条件的人；软件里一次最多跑 ${LIMIT_MAX} 人`} <XQButton size="small" type="link" onClick={()=>setCases({ ...sample, limit: 300 })}>改成前 300 人</XQButton></span>
							: <React.Fragment><LimitInput value={limit} onCommit={(n)=>setCases({ ...sample, limit: n })} /><span className="verify-limit-quick" role="group" aria-label={`常用人数（${LIMIT_MIN}–${LIMIT_MAX}）`}>{[300, 1000, 2000].map((n)=><button key={n} type="button" className="verify-grp" aria-pressed={limit === n} onClick={()=>setCases({ ...sample, limit: n })}>{n}</button>)}</span>
								<span className="verify-set-n">{`第 ${off + 1}–${off + limit} 人`}</span></React.Fragment>)}
						{off && limit !== null ? <button type="button" className="verify-link" onClick={()=>{ const c = { ...sample }; delete c.offset; setCases(c); }}>从第 1 人起</button> : null}
						{looked && clue.state === 'same' && limit !== null ? <button type="button" className="verify-link" onClick={()=>setCases({ ...sample, offset: looked.to })}>{`换到第 ${looked.to + 1} 人以后`}</button> : null}
					</React.Fragment>
				) : null}
			</div>
			<div className="verify-set-card">
				{item('问法', <XQSegmented name="verify-kind" aria-label="问法" data-tok="问法" value={st0.kind} options={CLAIM_KINDS.map((k)=>({ value: k.value, label: k.label }))} onChange={(e)=>{ const n = claimWithKind(claim, e.target.value); if(n){ onEdit(n); } }} />)}
				{st0.kind === 'implication' ? null : item('方向', <React.Fragment><XQSegmented name="verify-alt" aria-label="方向" value={altOfStatement(st0)} options={rate ? RATE_ALTS : ALTS} onChange={(e)=>setSt({ alternative: e.target.value })} />
					{rate ? <label className="verify-set-with"><span className="verify-set-l">对照比例</span><XQInput value={st0.p0 || ''} onChange={(e)=>setSt({ p0: e.target.value })} placeholder="1/2" className="verify-set-p0" aria-label="对照比例（0 到 1 之间，写成分数最准）" title="0 到 1 之间；写成分数最准（1/2、1/12）" /></label> : null}</React.Fragment>)}
				{st0.kind === 'implication' ? null : item('严格程度', <XQSegmented name="verify-alpha" aria-label="严格程度" value={alpha} options={alphas.map((o)=>({ value: o.value, label: o.label }))} onChange={(e)=>setSt({ alpha: e.target.value })} />)}
			</div>
		</div>
	);
}

export default function VerifyComposer({ claim, onEdit, techOptions, onOpenJson, open = true, onOpen, canShut = false, paused, children, resetKey }){
	const st0 = firstStatement(claim);
	const defs = (claim && claim.define) || {};
	const misfits = React.useMemo(()=>(claim ? misfitPredicates(claim) : []), [claim]);
	const sample = (claim && claim.cases) || {};
	const mine = !!sample.mine;
	const trees = React.useMemo(()=>(mine ? myTrees() : { cond: COND_TREE, result: RESULT_TREE }), [mine]);
	const my = React.useMemo(()=>(mine ? itemsOfTree(trees.cond).concat(itemsOfTree(trees.result)).filter((o)=>/^my\./.test(o.cat)) : null), [mine, trees]);
	const mineCount = React.useMemo(()=>(mine ? casesFromMyCharts({ mine: sample.mine, limit: 2000 }).length : 0), [mine, sample.mine]);
	const cond = React.useMemo(()=>readGroup(claim, 'cond'), [claim]);
	const result = React.useMemo(()=>readGroup(claim, 'result'), [claim]);
	const ok = (g)=>g.parts.length > 0 && !groupEmpty(g, techOptions) && g.parts.every((p)=>!p.deep);
	const condOk = ok(cond); const resultOk = ok(result);
	// 动过手才在后台比(只是翻看旧断语不起盘)
	const [look, setLook] = React.useState(false);
	const [want, setWant] = React.useState({ cond: false, result: false });
	const [prefer, setPrefer] = React.useState('');
	React.useEffect(()=>{ setLook(false); }, [resetKey]);
	const startLook = React.useCallback(()=>setLook(true), []);
	const wantRank = React.useCallback((role, v)=>setWant((w)=>(w[role] === v ? w : { ...w, [role]: v })), []);
	const explore = useExplore({ claim, techOptions, on: look, paused, want: { cond: want.cond && open, result: want.result && open }, prefer, my });
	const [focus, setFocus] = React.useState({ cond: [0, 0], result: [0, 0] });
	const focusPart = (role, i)=>{ if(onOpen){ onOpen(true); } setFocus((f)=>({ ...f, [role]: [f[role][0] + 1, i] })); };
	if(!st0){ return <p className="verify-hint">命题文件里没有命题：点右上角「⋯ → 以命题文件编辑」添一条。</p>; }
	const rate = st0.kind === 'rate';
	const names = sentenceNames(st0);
	const legacy = rateNeedsReview(st0);
	// 选了少见的结果、取的人又不多:当场说大约只有几人,给一个一步到位的「多取些人」
	const resOpt = isSingle(result) ? optionOfSpec(result.parts[0].spec, 'result') : null;
	const lib = !mine && sample.celebrities && Number.isInteger(sample.limit) && resOpt ? libraryOf(resOpt.id, (sample.celebrities.rodden || []).indexOf('A') >= 0) : null;
	const expect = lib ? Math.round(lib.share * sample.limit) : 0;
	const few = !!lib && lib.share > 0 && st0.kind === 'association' && expect < FEW && sample.limit < 2000;
	const extra = claimStatements(claim).length - 1;
	const panel = (role, tree, otherOk)=>(
		<VerifyPanel key={`${role}:${mine ? 'mine' : 'cel'}:${resetKey || ''}`} role={role} claim={claim} onEdit={onEdit} techOptions={techOptions} mine={mine} mineCount={mineCount} my={my} tree={tree} explore={explore} lookOn={look} onLook={startLook} otherReady={otherOk} wantRank={wantRank} misfits={misfits}
			open={open} canShut={canShut} onOpen={onOpen || (()=>{})} onOpenJson={onOpenJson} focusTick={focus[role][0]} focusAt={focus[role][1]} onTech={role === 'cond' ? setPrefer : null} />
	);
	return (
		<React.Fragment>
			<div className={`verify-panels${open ? '' : ' is-shut'}`}>
				{panel('cond', trees.cond, resultOk)}
				{panel('result', trees.result, rate && !rateCondition(st0) ? false : condOk)}
			</div>
			<Setup claim={claim} onEdit={onEdit} onOpenJson={onOpenJson} />
			<div className="verify-ask">
				<Sentence claim={claim} techOptions={techOptions} cond={cond} result={result} misfits={misfits} onFocus={focusPart} onOpenJson={onOpenJson} />
				{children}
			</div>
			{few ? <p className="verify-few"><span>{`这种结果少见：${sample.limit} 人里大约只有 ${expect} 人，多半看不出差别。`}</span> <button type="button" className="verify-link" onClick={()=>onEdit({ ...claim, cases: { ...sample, limit: 2000 } }, 'cases')}>改取 2000 人</button></p> : null}
			{extra > 0 ? <p className="verify-hint">另有 {extra} 条命题在命题文件里（「⋯ → 以命题文件编辑」）。</p> : null}
			{legacy ? <p className="verify-warn" role="note"><span>这条是早先的「占几成」写法：数的是整批人里有「{predPhrase(defs[st0.feature], techOptions).text || names.result}」的人占几成，不是「有条件的人里结果占几成」。</span> <XQButton size="small" type="link" onClick={()=>onEdit(fixedLegacyRate(claim))}>改成「有条件的人里结果占几成」</XQButton></p> : null}
		</React.Fragment>
	);
}
