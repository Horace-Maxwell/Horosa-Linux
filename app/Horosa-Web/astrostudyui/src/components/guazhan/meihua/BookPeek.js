// 「翻原文」:典籍抽屉用到才加载(它带着整套阅读件),之后一直挂着,换一段不重开。
import { Suspense, lazy, useEffect, useState } from 'react';
import { getWorkspaceUi } from '../../../utils/aiTools/workspaceBridge';
import { requestOpenDianjiAt } from '../../../utils/dianjiCiteLinks';

const DianJiPeek = lazy(()=>import(/* webpackChunkName: "dianji-peek" */ '../../dianji/DianJiPeek'));

export default function BookPeek({ at, onAt }){
	const [used, setUsed] = useState(false);
	useEffect(()=>{ if(at){ setUsed(true); } }, [at]);
	if(!used){ return null; }
	const openFull = (where)=>{ onAt(null); requestOpenDianjiAt(where, getWorkspaceUi().navigate); };
	return <Suspense fallback={null}><DianJiPeek open={!!at} at={at} onAt={onAt} onClose={()=>onAt(null)} onOpenFull={openFull} /></Suspense>;
}
