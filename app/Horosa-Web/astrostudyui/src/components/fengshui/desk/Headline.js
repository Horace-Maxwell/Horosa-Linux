// 中栏顶上的结论:坐向与元运一小行、结论一大行、一句说明;缺什么就说缺什么,旁边的字可以直接点过去填。
import React from 'react';
import { useUiEnglish, useUiLongLabels } from '../../../utils/uiEnglish';
import { shownText } from './reading';

const toneClass = (t)=>(t === 'good' ? ' is-good' : (t === 'bad' ? ' is-bad' : ''));

// 分开写的几个词,中间一个间隔号
const Bits = ({ list })=>list.map((t, k)=><React.Fragment key={t}>{k ? ' · ' : null}<span>{t}</span></React.Fragment>);

// phrases = 几句并排的结论:中文连成一句(父得天地否),英文、日文把两头的词分开写(Father · Pi),各自去对照表里查
export default function Headline({ head, onTodo, actions }){
	const long = useUiLongLabels(), en = useUiEnglish();
	return (
		<header className="fsd-headline">
			{actions ? <div className="fsd-headline-acts">{actions}</div> : null}
			<p className="fsd-eyebrow">{head.eyebrow.map((t)=><span key={t}>{t}</span>)}</p>
			{head.title ? <h2 className={`fsd-title${toneClass(head.tone)}${head.mono ? ' is-mono' : ''}`}>{shownText(head.title, 't')}</h2> : null}
			{head.phrases ? <h2 className={`fsd-title${toneClass(head.tone)}`}>{head.phrases.map((x, i)=><span key={x.t} className="fsd-phrase">{long ? <Bits list={x.bits} /> : x.t}{i < head.phrases.length - 1 ? (en ? ', ' : (long ? '、' : '，')) : ''}</span>)}</h2> : null}
			{head.lead ? <p className="fsd-lead">{shownText(head.lead, 'l')}</p> : null}
			{head.warn ? <p className="fsd-lead is-more"><span className="is-bad">{shownText(head.warn, 'w')}</span></p> : null}
			{head.more || head.todo ? (
				<p className="fsd-lead is-more">
					{head.more ? <span className={toneClass(head.more.tone).trim()}>{shownText(head.more.t, 'm')}</span> : null}
					{head.todo ? <button type="button" className="fsd-link" onClick={()=>onTodo(head.todo.focus)}>{head.todo.label}</button> : null}
				</p>
			) : null}
			{head.tags && head.tags.length ? <p className="fsd-tags">{head.tags.map((t, i)=><span key={`${t.t}-${i}`} className={`fsd-tag${toneClass(t.tone)}`}>{long && t.bits ? <Bits list={t.bits} /> : shownText(t.t, 't')}</span>)}</p> : null}
		</header>
	);
}
