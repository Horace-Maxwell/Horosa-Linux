// 日文 / 繁体界面的字形:界面与盘面里很多地方写明了苹方 / 宋体 / 楷体,同一个汉字会画成大陆字形(日文的直・骨・角・海,繁体的說・戶・別)。
// 切到那一档时给这些字体名各挂一组同名 @font-face,取系统自带的当地字体;切走即撤,别的界面不受影响。
// 样式表、行内样式、svg 属性、画布用的都是同一个字体名,一处生效。某台机器缺哪款字体时,该名字跳过、按字体列表的下一个走。
// 日文:冬青黑体 / 明朝 / 教科书体。繁体:宋体与楷体换台湾字形(逗号句号也居中);苹方按根 lang=zh-Hant 自己会换,不用管。
const GOTHIC = [
	['100 300', 'HiraginoSans-W2', 'Hiragino Sans W2'],
	['400', 'HiraginoSans-W3', 'Hiragino Sans W3'],
	['500', 'HiraginoSans-W4', 'Hiragino Sans W4'],
	['600', 'HiraginoSans-W6', 'Hiragino Sans W6'],
	['700 900', 'HiraginoSans-W7', 'Hiragino Sans W7'],
];
const MINCHO = [
	['100 500', 'HiraMinProN-W3', 'Hiragino Mincho ProN W3'],
	['600 900', 'HiraMinProN-W6', 'Hiragino Mincho ProN W6'],
];
const KAI = [
	['100 500', 'YuKyo-Medium', 'YuKyokasho Medium', 'Klee-Medium', 'HiraMinProN-W3'],
	['600 900', 'YuKyo-Bold', 'YuKyokasho Bold', 'Klee-Demibold', 'HiraMinProN-W6'],
];
const SONG_TC = [
	['100 300', 'STSongti-TC-Light'],
	['400 500', 'STSongti-TC-Regular'],
	['600 900', 'STSongti-TC-Bold'],
];
const KAI_TC = [
	['100 500', 'STKaitiTC-Regular'],
	['600 800', 'STKaitiTC-Bold'],
	['900', 'STKaitiTC-Black'],
];
export const JA_FONT_ALIASES = [
	[GOTHIC, ['PingFang SC', 'PingFang TC', 'Hiragino Sans GB', 'Heiti SC', 'STHeiti', 'Microsoft YaHei', 'Noto Sans SC', 'Noto Sans CJK SC']],
	[MINCHO, ['Songti SC', 'STSong', 'SimSun', 'Noto Serif SC', 'Noto Serif CJK SC', 'Source Han Serif SC', 'STFangsong', 'FangSong']],
	[KAI, ['Kaiti SC', 'STKaiti', 'KaiTi']],
];
export const HANT_FONT_ALIASES = [
	[SONG_TC, ['Songti SC', 'STSong', 'SimSun', 'Noto Serif SC', 'Noto Serif CJK SC', 'Source Han Serif SC']],
	[KAI_TC, ['Kaiti SC', 'STKaiti', 'KaiTi']],
];
const STYLE_ID = 'horosa-script-font-faces';   // 与 scriptFontsLoader.js 的 FONT_STYLE_ID 同值(那边负责撤)

export function scriptFontCss(lang){
	const table = lang === 'ja' ? JA_FONT_ALIASES : (lang === 'hant' ? HANT_FONT_ALIASES : []);
	return table.map(([faces, names])=>names.map((name)=>faces.map(([weight, ...locals])=>
		`@font-face{font-family:"${name}";font-weight:${weight};src:${locals.map((l)=>`local("${l}")`).join(',')};}`).join('')).join('')).join('\n');
}

// lang:'ja' / 'hant';其余 = 撤
export function applyScriptFonts(lang){
	const d = typeof document === 'undefined' ? null : document;
	if(!d || !d.head){ return; }
	const css = scriptFontCss(lang);
	const old = d.getElementById(STYLE_ID);
	if(!css){ if(old){ old.parentNode.removeChild(old); } return; }
	const el = old || d.createElement('style');
	if(old && old.getAttribute('data-lang') === lang){ return; }
	el.id = STYLE_ID;
	el.setAttribute('data-lang', lang);
	el.textContent = css;
	if(!old){ d.head.appendChild(el); }
}
