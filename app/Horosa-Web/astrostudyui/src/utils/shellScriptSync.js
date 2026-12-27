// 界面显示语言(简体 / 繁体 / 英文 / 日文)→ 桌面壳(原生菜单栏 / 原生对话框随档换写法)。
// 壳不做转换,四种写法都在壳的文案表里;页面只负责在开机与每次切换时把当前档告诉壳。
// 非桌面环境(网页版 / 测试)零动作。重复安装是空操作(宿主 effect 可能重跑)。回 detach。
import { targetScriptMode, currentScriptMode, SCRIPT_APPLIED_EVENT } from './scriptMode';
import { hasTauriInvoke, desktopSetShellScript } from './aiAnalysisDesktop';

let installed = null;

export function installShellScriptSync(){
	if(installed){ return installed; }
	if(!hasTauriInvoke() || typeof window === 'undefined'){ return ()=>{}; }
	const report = (mode)=>{
		try{ Promise.resolve(desktopSetShellScript(mode)).catch(()=>{}); }catch(e){ /* 壳不认这条命令(旧壳)时静默 */ }
	};
	// 开机转换器还在加载时报要去的档(不先报简体再改,原生菜单不闪)。之后每次「换档完成」广播都与上次报给壳的比:
	// 加载失败退回简体时页面广播的是简体 —— 与页面开机时的简体相同、与报给壳的(要去的那一档)不同,要再报一次让壳改回
	let reported = targetScriptMode();
	report(reported);
	const onApplied = ()=>{
		const now = currentScriptMode();
		if(now === reported){ return; }
		reported = now;
		report(now);
	};
	window.addEventListener(SCRIPT_APPLIED_EVENT, onApplied);
	installed = ()=>{ window.removeEventListener(SCRIPT_APPLIED_EVENT, onApplied); installed = null; };
	return installed;
}
