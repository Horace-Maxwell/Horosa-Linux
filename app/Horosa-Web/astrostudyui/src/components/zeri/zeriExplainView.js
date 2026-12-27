// 逐条判读的画法(结果行的「详情」、盘下面那一段共用):设定 / 实际 / ✓✗。
import React from 'react';
import { conditionNodes } from './conditionSummaryDisplay';
import { readingNodes } from './zeriExplainActual';
import { GATE_CN2 } from './zeriTreeOps';
import { isUiPhraseMode } from '../../utils/uiEnglish';
import { NotMark } from './zeriGateWords';

// 判读回包里的原因码 → 用户话(本地引擎排不出盘 / 条件树缺失)
const EXPLAIN_ERR_TEXT = {
	no_pan: '这一刻排不出盘(日期超出引擎支持的范围，或参数组合不成立)，无法逐条判读',
	no_day: '这一天的黄历日课取不到(日期超出历表范围)，无法逐条判读',
	invalid_time: '判读时刻无效(日期或时刻的格式不对)',
};
export function explainErrText(code){
	return (code && EXPLAIN_ERR_TEXT[code]) || (code ? `判读失败(${code})` : '判读失败：没有返回结果');
}

function Verdict({ ok }){
	return <span className={`zr-verdict ${ok ? 'is-ok' : 'is-no'}`} role="img" aria-label={ok ? '符合' : '不符合'}>{ok ? '✓' : '✗'}</span>;
}

// 判读树:叶子按先序与冻结的条件树逐一对上(设定 / 实际 / ✓✗)。
// 「不要」的条件引擎判成「取反」套着原条件:并成一行,前面写「非」,✓ / ✗ 取反过来之后的
function renderNode(node, uiLeaves, counter, depth, school, not){
	const kids0 = node.children || [];
	if(node.kind === 'group' && node.op === 'not' && kids0.length === 1){
		return renderNode({ ...kids0[0], pass: node.pass }, uiLeaves, counter, depth, school, true);
	}
	if(node.kind === 'group'){
		const kids = kids0.map((c)=>renderNode(c, uiLeaves, counter, depth + 1, school));
		if(!depth && node.op === 'all' && !not){ return kids; }
		return (
			<div key={`g${depth}_${counter.i}`} className="zr-ex-group">
				<div className="zr-ex-gate"><span>{not ? <NotMark /> : null}{GATE_CN2[node.op] || node.op}</span><Verdict ok={node.pass} /></div>
				{kids}
			</div>
		);
	}
	const ui = uiLeaves[counter.i];
	counter.i += 1;
	return (
		<div key={`l${counter.i}`} className="zr-ex-leaf">
			<span className="zr-ex-want">{ui ? <>{ui.negate || not ? <NotMark /> : null}{conditionNodes(school, ui)}</> : ((school.types[node.type] || {}).label || node.type)}</span>
			<span className="zr-ex-got">{readingNodes(school, ui, node.actual, isUiPhraseMode(), node.seen)}</span>
			<Verdict ok={node.pass} />
		</div>
	);
}

export default function ZeriExplain({ explain, leaves, school }){
	if(!explain || explain.loading){ return <p className="zr-hint">判读中…</p>; }
	if(explain.err){ return <p className="zr-problem">{explain.err}</p>; }
	return (
		<div className="zr-ex">
			<div className="zr-ex-leaf zr-ex-head" aria-hidden="true"><span>设定</span><span>实际</span><span className="zr-verdict" /></div>
			{renderNode(explain.tree, leaves, { i: 0 }, 0, school)}
		</div>
	);
}
