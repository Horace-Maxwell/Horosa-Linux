// 当地字体的按需载入(由 utils/scriptMode.js 在换档时调用;映射表本身在 scriptFonts.js,不进首屏):
// 切到日文 / 繁体才载入,切走按 id 撤掉;载入途中又切走的,载入完按最后那次的档挂。
const FONT_STYLE_ID = 'horosa-script-font-faces';
let wanted = '';
export function setScriptFonts(lang){
	wanted = lang === 'ja' || lang === 'hant' ? lang : '';
	if(typeof document === 'undefined'){ return; }
	if(!wanted){
		const old = document.getElementById(FONT_STYLE_ID);
		if(old && old.parentNode){ old.parentNode.removeChild(old); }
		return;
	}
	import('./scriptFonts').then((m)=>{ if(wanted){ m.applyScriptFonts(wanted); } }).catch(()=>{});
}
