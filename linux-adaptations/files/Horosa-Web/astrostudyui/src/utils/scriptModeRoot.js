// 界面语言写在 <html> 上的东西(显示层 scriptMode.js 用):当前档、lang、开机换好之前的遮罩。

// lang 四档各标各的 —— 简体也要标:不标时系统按「首选语言」的先后挑中文字体,
// 首选里繁体在前的机器会把简体界面画成台湾字形、逗号句号居中
const ROOT_LANG = { hans: 'zh-Hans', hant: 'zh-Hant', en: 'en', ja: 'ja' };
export function setRootAttrs(mode){
	if(typeof document === 'undefined' || !document.documentElement){ return; }
	const root = document.documentElement;
	root.setAttribute('data-horosa-script', mode);
	root.setAttribute('lang', ROOT_LANG[mode] || 'zh-Hans');
}

// 存的不是简体时,换好之前先遮住页面(免得闪一下简体);最多遮这么久,到点无论如何放开。
const PENDING_ATTR = 'data-horosa-script-pending';
export const PENDING_MAX_MS = 2500;
export function setPending(){
	const root = document.documentElement;
	if(root.hasAttribute(PENDING_ATTR)){ return; }
	root.setAttribute(PENDING_ATTR, '1');
	root.style.visibility = 'hidden';
	setTimeout(clearPending, PENDING_MAX_MS);
}
export function clearPending(){
	if(typeof document === 'undefined' || !document.documentElement){ return; }
	const root = document.documentElement;
	if(root.hasAttribute(PENDING_ATTR)){
		root.removeAttribute(PENDING_ATTR);
		root.style.visibility = '';
	}
}
