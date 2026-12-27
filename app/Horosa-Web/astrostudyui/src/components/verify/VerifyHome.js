import React from 'react';
import { sentencePhrase, resultKind } from '../../utils/verify/claimText';
import { CLAIM_EXAMPLES } from '../../utils/verify/claimExamples';
import { ALTS } from './VerifyComposer';
import { SentenceLine, useDirWord } from './VerifySentence';

// 现成的几句:点了就建好、跑起来(还没跑过断语时放在结果的位置)
export function Examples({ techOptions, onExample, busy }){
	const dirWord = useDirWord();
	return (
		<section className="verify-examples" aria-labelledby="verify-examples-h">
			<h3 id="verify-examples-h">现成的</h3>
			<ul>
				{CLAIM_EXAMPLES.map((x)=>{
					const cond = sentencePhrase(x.cond, 'cond', techOptions); const result = sentencePhrase(x.result, 'result', techOptions);
					return (
						<li key={x.key}>
							<button type="button" onClick={()=>onExample(x)} disabled={busy}>
								<span className="verify-ex-q"><SentenceLine kind="association" cond={<b>{cond.text}</b>} result={<b>{result.text}</b>} rk={resultKind(x.result, techOptions)} dir={dirWord('association', 'greater', ALTS[0].label)} /></span>
								<span className="verify-ex-from">{x.from} · {x.limit} 人</span>
							</button>
						</li>
					);
				})}
			</ul>
		</section>
	);
}

// 还没跑过时的结果区:格子与轴都在,数空着
export function BlankResult({ kind }){
	const cells = kind === 'implication' ? ['满足条件', '反例', '反例率'] : (kind === 'rate' ? ['有条件的人里占', '对照比例', '95% 区间', 'p · 门槛'] : ['有条件的人里占', '没有的人里占', '倍数', '95% 区间', 'p · 门槛']);
	return (
		<section className="verify-blank" aria-label="结果">
			<h3>还没跑</h3>
			<dl className="verify-nums">{cells.map((x, i)=><div key={x} className={i === 0 ? 'is-a' : undefined}><dt>{x}</dt><dd>—</dd></div>)}</dl>
			<div className="verify-strip" aria-hidden="true"><div className="verify-strip-axis" /><div className="verify-strip-ticks">{[0, 25, 50, 75, 100].map((v)=><i key={v} style={{ left: `${v}%` }}>{v}%</i>)}</div></div>
		</section>
	);
}
