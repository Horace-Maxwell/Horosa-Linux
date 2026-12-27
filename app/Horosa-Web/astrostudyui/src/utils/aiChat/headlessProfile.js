// 页面外调用 AI 用哪个模型:任务里钉了模型(spec.modelSelection)就用它,否则用 AI 分析页当前选中的那个
// (uiPrefs.modelSelection → provider_profiles,只看没停用的档案;解密由 store 层完成)。
// 后台目标任务与典籍就地问共用这一份判法(goalRunner 照旧转出同名函数)。
import { AI_ANALYSIS_STORES, listStoreRecords, loadUiPrefs } from '../aiAnalysisStore';
import { parseModelSelection } from '../aiAnalysisProviders';

// 纯判法(界面上「现在用的是哪个」与真正发出时同一份):list = 全部档案;selection = 钉住的 / 页面选中的;pinned = 是不是钉住的
export function pickHeadlessProfile(list, selection, pinned = false, listed = false){
	const parsed = parseModelSelection(selection || '');
	const profiles = (list || []).filter((p)=>p && p.enabled !== false);
	const byId = parsed.profileId ? profiles.find((p)=>p.id === parsed.profileId) : null;
	// 钉住的档案被删/停用 ⇒ 不再静默换到 profiles[0](可能换到别家),让任务以「档案不可用」失败并通知
	if(pinned && parsed.profileId && !byId){ return null; }
	// listed:选的型号已经从这份接口的型号清单里删掉了,也算没有(清单空着的接口是手填型号,不管)
	if(listed && byId && parsed.model){
		const has = [].concat(byId.chatModelIds || [], byId.manualModels || [], byId.availableModels || []);
		if(has.length && has.indexOf(parsed.model) < 0){ return null; }
	}
	const profile = byId || profiles[0] || null;
	if(!profile){ return null; }
	const model = parsed.model || (profile.chatModelIds && profile.chatModelIds[0]) || (profile.manualModels && profile.manualModels[0]) || '';
	return model ? { profile, model } : null;
}
export async function resolveHeadlessProfile(spec){
	const pinned = !!(spec && spec.modelSelection);
	return pickHeadlessProfile(await listStoreRecords(AI_ANALYSIS_STORES.providerProfiles), pinned ? spec.modelSelection : (loadUiPrefs() || {}).modelSelection, pinned, !!(spec && spec.listed));
}
