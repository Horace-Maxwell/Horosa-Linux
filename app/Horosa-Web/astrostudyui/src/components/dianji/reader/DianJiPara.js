import React from 'react';
import { BlockView, PageMark, pageLabel } from './blocks';
import DianJiParaActs from './DianJiParaActs';
import { DIANJI_ENTITY_KIND_LABELS } from '../../../utils/dianjiEntities';
import { claimVerdict, claimVerdictText } from '../../../utils/verify/claimDraft';

// 正文里的一段:页边(段号 / 原书页码)· 正文 · 段旁「⋯」。
// 记住的组件:读的位置、选区、侧栏变了,只有真变了的那一两段重画(一卷可有近两千段,整卷重画一次要两百毫秒)。
// 所以传进来的每一样都要引用不变:数组没有就给同一个空数组,动作只收一个稳定的 act(哪种, 第几段, 附带)。
function DianJiPara({ i, block: b, no, mine, showParaNo, showPages, target, marked, reading, selected, queries, current, onPage, highlights, zhupi, onNote, entities, onEntity, view, figureBook,
	cited, cites, aiNotes, claims, tabbable, hint, act, hls, text, ents, wait }){
	const pb0 = Array.isArray(b.pb) && b.pb.length && b.pb[0][0] === 0 ? b.pb[0][1] : '';
	const actable = b.k !== 'h' && b.k !== 'by' && b.k !== 'f';
	const cls = `dianji-p is-${b.k}${target ? ' is-target' : ''}${marked ? ' is-marked' : ''}${reading ? ' is-reading' : ''}${selected ? ' is-selected' : ''}`;
	if(wait){ return <div data-p={i} className={`${cls} is-wait`} />; }   // 还没轮到画的:只占位子(与没画过的段同高)
	return (
		<div data-p={i} className={cls}>
			<div className="dianji-p-gut" aria-hidden={!pb0}>
				{showParaNo && no ? <span className="dianji-pno" aria-hidden="true">{no}</span> : null}
				{pb0 && !mine ? <PageMark id={pb0} onPage={onPage} hidden={!showPages} gutter /> : null}
			</div>
			<div className="dianji-p-body horosa-script-keep"><BlockView block={b} queries={queries} current={current} onPage={!mine ? onPage : null} showPages={showPages && !mine} highlights={highlights} zhupi={zhupi} onNote={onNote}
				entities={entities} onEntity={onEntity} view={view} figureBook={figureBook} /></div>
			{actable ? (
				<DianJiParaActs no={no} cited={cited} marked={marked} cites={cites} aiNotes={aiNotes} claims={claims} claimVerdictOf={claimVerdict} claimTextOf={claimVerdictText}
					tabbable={tabbable} hint={hint} onUsed={()=>act('used', i)} onFocusPara={()=>act('focus', i)} onNav={(k)=>act('nav', i, k)}
					onSelect={()=>act('select', i)} onCite={()=>act('cite', i)} onMark={()=>act('mark', i)} onCopy={()=>act('copy', i)}
					onOpenAiNote={(n)=>act('aiNote', i, n)} onOpenClaim={(id)=>act('claim', i, id)}
					hls={hls.map((h)=>({ id: h.id, text: `${text || ''}`.slice(h.start, h.end), note: h.note }))} onOpenNote={(id)=>act('note', i, id)}
					ents={ents.map((x)=>({ key: `${i}:${x.start}`, label: x.ent.label, kindLabel: DIANJI_ENTITY_KIND_LABELS[x.ent.kind] || '' }))} onOpenEntity={onEntity}
					pages={!mine && Array.isArray(b.pb) ? b.pb.map((x)=>({ id: x[1], label: pageLabel(x[1]).long })) : []} onOpenPage={!mine ? onPage : null} />
			) : <div className="dianji-p-acts" aria-hidden="true" />}
		</div>
	);
}
export default React.memo(DianJiPara);
