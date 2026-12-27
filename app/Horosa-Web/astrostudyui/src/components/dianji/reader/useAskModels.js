import React from 'react';
import { AI_ANALYSIS_STORES, AI_STORE_CHANGED_EVENT, AI_STORE_RECOVERED_EVENT, listStoreRecords, loadUiPrefs } from '../../../utils/aiAnalysisStore';
import { encodeModelSelection } from '../../../utils/aiAnalysisProviders';
import { pickHeadlessProfile } from '../../../utils/aiChat/headlessProfile';
import { normalizeProfileChatModels, sortByUpdatedDesc } from '../../aianalysis/main/providerForm';
import { loadAskPrefs, subscribeAskPrefs } from '../../../utils/dianjiAskPrefs';

// 右栏「AI」页的设置(改了即时生效;选区工具条、别的窗口改的也跟着)
export function useAskPrefs(){
	const [prefs, setPrefs] = React.useState(loadAskPrefs);
	React.useEffect(()=>subscribeAskPrefs(setPrefs), []);
	return prefs;
}

// 有哪些模型可选、现在用的是哪个:与 AI 分析同一批接口档案;在任何一处加了、改了、停用了都跟着变。
// using = 真正发出时会用的那个(与 resolveHeadlessProfile 同一判法);follow = 没单独选时会用的那个(照 AI 分析)
export default function useAskModels(prefs){
	const [profiles, setProfiles] = React.useState(null);   // null = 还没读到
	const loadSeq = React.useRef(0);
	const reload = React.useCallback(()=>{
		loadSeq.current += 1;
		const seq = loadSeq.current;
		listStoreRecords(AI_ANALYSIS_STORES.providerProfiles).catch(()=>null).then((list)=>{
			if(seq !== loadSeq.current){ return; }
			setProfiles((p)=>(list ? sortByUpdatedDesc(list.filter(Boolean)) : p || []));   // 没读成:留着上一次的
		});
	}, []);
	React.useEffect(()=>{
		reload();
		const onChange = (e)=>{ if(!e || !e.detail || !e.detail.store || e.detail.store === AI_ANALYSIS_STORES.providerProfiles){ reload(); } };
		window.addEventListener(AI_STORE_CHANGED_EVENT, onChange);
		window.addEventListener(AI_STORE_RECOVERED_EVENT, onChange);
		return ()=>{ loadSeq.current += 1; window.removeEventListener(AI_STORE_CHANGED_EVENT, onChange); window.removeEventListener(AI_STORE_RECOVERED_EVENT, onChange); };
	}, [reload]);
	const groups = React.useMemo(()=>(profiles || []).filter((p)=>p.enabled !== false)
		.map((p)=>({ label: p.name || p.providerType, options: normalizeProfileChatModels(p).map((m)=>({ value: encodeModelSelection(p.id, m), label: m, search: `${p.name || ''} ${m}` })) }))
		.filter((g)=>g.options.length), [profiles]);
	const follow = pickHeadlessProfile(profiles, (loadUiPrefs() || {}).modelSelection);
	const using = prefs.model ? pickHeadlessProfile(profiles, prefs.model, true, true) : follow;
	return { profiles, groups, follow, using, ready: profiles !== null };
}
