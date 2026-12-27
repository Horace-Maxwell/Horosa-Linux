// 历史页搜索连聊过的内容一起找:逐段读消息,命中的对话 id 收成一个集合交给列表过滤。
// 读过的正文按对话留在本页内存里,对话有新消息(时间变了)才重读;换了词或列表变了,旧的那次作废。
import React from 'react';
import { AI_ANALYSIS_STORES, readByIndex } from '../../utils/aiAnalysisStore';
import { matchesUserQuery } from '../../utils/scriptMode';

const BATCH = 16;
const WAIT_MS = 220;   // 打字停一下才去翻

async function textOf(kept, conversation){
	const stamp = `${conversation.lastMessageAt || ''}|${conversation.updatedAt || ''}`;
	const hit = kept.get(conversation.id);
	if(hit && hit.stamp === stamp){ return hit.text; }
	const list = await readByIndex(AI_ANALYSIS_STORES.messages, 'conversationId', conversation.id);
	const text = (list || []).filter((m)=>m && m.role !== 'system_hidden').map((m)=>`${m.content || ''}`).join('\n');
	kept.set(conversation.id, { stamp, text });
	return text;
}

// 纯流程(可单测):逐批读、逐批报;isStale 为真即停
export async function findConversationsByContent({ conversations, keyword, kept = new Map(), isStale = ()=>false, onHits }){
	const hits = new Set();
	const list = conversations || [];
	for(let i = 0; i < list.length; i += BATCH){
		const part = list.slice(i, i + BATCH);
		const texts = await Promise.all(part.map((c)=>textOf(kept, c).catch(()=>'')));
		if(isStale()){ return hits; }
		let added = false;
		part.forEach((c, k)=>{ if(texts[k] && matchesUserQuery(texts[k], keyword)){ hits.add(c.id); added = true; } });
		if(added && typeof onHits === 'function'){ onHits(new Set(hits)); }
	}
	return hits;
}

const NONE = new Set();
export function useHistoryContentHits(conversations, historyKeyword){
	const keyword = `${historyKeyword || ''}`.trim();
	const kept = React.useRef(new Map());
	const [state, setState] = React.useState({ keyword: '', hits: NONE });
	React.useEffect(()=>{
		if(!keyword){ setState((prev)=>(prev.keyword ? { keyword: '', hits: NONE } : prev)); return undefined; }
		let cancelled = false;
		const isStale = ()=>cancelled;
		const timer = setTimeout(()=>{
			findConversationsByContent({ conversations, keyword, kept: kept.current, isStale, onHits: (hits)=>{ if(!isStale()){ setState({ keyword, hits }); } } });
		}, WAIT_MS);
		return ()=>{ cancelled = true; clearTimeout(timer); };
	}, [conversations, keyword]);
	return state.keyword === keyword ? state.hits : NONE;
}
