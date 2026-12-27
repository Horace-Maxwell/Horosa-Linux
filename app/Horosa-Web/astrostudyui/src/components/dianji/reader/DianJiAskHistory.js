import React from 'react';
import { message } from 'antd';
import { XQButton, XQPopconfirm, XQState } from '../../xq-ui';
import XQIcon from '../../xq-icons';
import { deleteAskThread, listAskThreads, openAskThread } from '../../../utils/dianjiAskThreads';
import { DIANJI_ASK_QUESTIONS } from '../../../utils/dianjiAsk';
import { localDateTimeText } from '../../../utils/dateTimeParse';
import { rareSafeText } from '../../../utils/rareChars';

// 这本书以前的问答:一串一行(第一问 · 几问 · 哪天),点了换成那一串、接着能问;删掉的连 AI 分析的对话列表里也没有了
const LABEL = DIANJI_ASK_QUESTIONS.reduce((m, q)=>({ ...m, [q.key]: q.label }), {});
// 今天的只写时分,今年的写月日时分,再早的写全
function dayText(at){
	const t = localDateTimeText(at).slice(0, 16);
	const now = localDateTimeText(Date.now());
	return t.slice(0, 10) === now.slice(0, 10) ? t.slice(11) : (t.slice(0, 5) === now.slice(0, 5) ? t.slice(5) : t);
}

export default function DianJiAskHistory({ bookKey, currentId, onBack }){
	const [rows, setRows] = React.useState(null);
	const loadSeq = React.useRef(0);
	const headRef = React.useRef(null);
	const load = React.useCallback(()=>{
		loadSeq.current += 1;
		const seq = loadSeq.current;
		listAskThreads(bookKey).catch(()=>[]).then((l)=>{ if(seq !== loadSeq.current){ return; } setRows(l); });
	}, [bookKey]);
	React.useEffect(()=>{ load(); const b = headRef.current; if(b && b.focus){ b.focus({ preventScroll: true }); } return ()=>{ loadSeq.current += 1; }; }, [load]);
	const open = (id)=>{
		const seq = loadSeq.current;
		openAskThread(bookKey, id).then((ok)=>{
			if(seq !== loadSeq.current){ return; }   // 等的时候已经离开这一页
			if(ok){ onBack(); }else{ message.error('这一串已经不在了'); load(); }
		}).catch(()=>message.error('没打开：稍后再试'));
	};
	const del = (id)=>deleteAskThread(bookKey, id).catch(()=>message.error('没删成：稍后再试')).then(load);
	return (
		<div className="dianji-ask-view">
			<div className="dianji-ask-bar"><XQButton ref={headRef} size="small" type="text" onClick={onBack} aria-label="回到问答"><XQIcon name="back" />历史</XQButton></div>
			<div className="dianji-set-body">
				{rows === null ? <XQState status="loading" title="正在取…" layout="inline" /> : null}
				{rows && !rows.length ? <p className="dianji-side-hint">这本书还没有问过</p> : null}
				{rows && rows.length ? (
					<ul className="dianji-ask-hist">
						{rows.map((r)=>(
							<li key={r.id} className={r.id === currentId ? 'is-on' : ''}>
								<button type="button" aria-current={r.id === currentId ? 'true' : undefined} onClick={()=>(r.id === currentId ? onBack() : open(r.id))}>
									<b>{r.kind === 'free' ? <span className="horosa-script-keep">{r.ask}</span> : LABEL[r.kind]}</b>
									{r.exact ? <span className="dianji-ask-quote horosa-script-keep">「{rareSafeText(r.exact)}」</span> : null}
									<small><span className="horosa-script-keep">{r.chapterTitle}</span><span>{r.count} 问</span><span>{dayText(r.at)}</span></small>
								</button>
								<XQPopconfirm title="删掉这一串问答？删了找不回来。" okText="删除" cancelText="取消" onConfirm={()=>del(r.id)} placement="topRight"><XQButton size="small" type="text" aria-label="删掉这一串"><XQIcon name="delete" /></XQButton></XQPopconfirm>
							</li>
						))}
					</ul>
				) : null}
			</div>
		</div>
	);
}
