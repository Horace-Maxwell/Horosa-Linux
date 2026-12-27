// 矢量 PDF 里内嵌字体没有、又没有等价写法可换的字(生僻人名用字、表情、行星与卦象符号、阿拉伯文等):
// 用本机字体在画布上画成小图嵌进去,不落成方框。每个字连同它的原文一起写(ActualText),复制与搜索拿到的仍是原字。
// 没有画布的环境(测试 / 无头)返回空表,调用方照旧落成方框。

import { withOriginalScript } from './scriptMode';   // 照给定的字画:界面繁体 / 英日文时画布的自动换字在这里不生效

export const PDF_ART_EM = 128;          // 一个字画多大(像素):10.5 磅正文约合 880 dpi,打印不糊
export const PDF_ART_MAX = 600;         // 一份文件最多画这么多个不同的字(再多的照旧落成方框),挡住异常输入
const ASCENT = 1.02;                    // 基线以上 / 以下留多高(以字号为单位):带上下附标的字与表情也不裁
const DESCENT = 0.36;
const HAN = "'HorosaRareCJK','PingFang SC','Hiragino Sans GB','Songti SC','Apple Symbols','Apple Color Emoji',sans-serif";
// 西里尔等字母文字用西文字体(中文字体里的是全角,字距散开);行星 / 星座 / 卦象符号用符号字体(中文字体里的偏小偏淡)
const LETTERS = "'Helvetica Neue',Helvetica,Arial,'PingFang SC',sans-serif";
const SYMBOLS = "'Apple Symbols','STIXGeneral','PingFang SC','Apple Color Emoji',sans-serif";
// 行星、星座、卦象这一段符号
const isSign = (cp)=>cp >= 0x2600 && cp <= 0x26FF;
function familyOf(text){
	const cp = text.codePointAt(0);
	if((cp >= 0x0080 && cp <= 0x058F) || (cp >= 0x1E00 && cp <= 0x1FFF)){ return LETTERS; }
	return isSign(cp) ? SYMBOLS : HAN;
}

// 字母要连写、按音节组字或按词排的文字(西里尔、阿拉伯文、印度诸文、泰文、缅甸文……):整段一起画,拆成单字就不成词了
export const JOINED_SCRIPT = '[\\u0400-\\u052F]+|[\\u0600-\\u08FF\\uFB50-\\uFDFF\\uFE70-\\uFEFC\\u0900-\\u109F]+';

function canvasOf(){
	if(typeof document === 'undefined' || typeof document.createElement !== 'function'){ return null; }
	try{
		const canvas = document.createElement('canvas');
		const ctx = canvas.getContext && canvas.getContext('2d');
		return ctx && typeof ctx.measureText === 'function' && typeof canvas.toDataURL === 'function' ? { canvas, ctx } : null;
	}catch(e){ return null; }
}

// 一个字 → { png, adv, pad, w, h }:adv = 占多宽(以字号为单位),pad = 图左右各多留的边(同单位)
function paint(env, text, color){
	const { canvas, ctx } = env;
	const family = familyOf(text);
	ctx.font = `${PDF_ART_EM}px ${family}`;
	let m = ctx.measureText(text);
	let em = PDF_ART_EM;
	let drop = 0;
	// 符号在字体里往往只有半个字高,和旁边的汉字放在一起又小又淡:放大到约八成字高,底边对齐汉字,再描一点粗
	const sign = isSign(text.codePointAt(0));
	const ink = (m.actualBoundingBoxAscent || 0) + (m.actualBoundingBoxDescent || 0);
	if(sign && ink > 0){
		em = PDF_ART_EM * Math.min(1.7, Math.max(1, (PDF_ART_EM * 0.8) / ink));
		ctx.font = `${em}px ${family}`;
		m = ctx.measureText(text);
		drop = PDF_ART_EM * 0.06 - (m.actualBoundingBoxDescent || 0);
	}
	const w = m.width;
	if(!(w > 0)){ return null; }
	const pad = Math.ceil(PDF_ART_EM * 0.12);
	canvas.width = Math.ceil(w) + pad * 2;
	canvas.height = Math.ceil(PDF_ART_EM * (ASCENT + DESCENT));
	ctx.font = `${em}px ${family}`;       // 改画布尺寸会清掉全部状态
	ctx.textBaseline = 'alphabetic';
	ctx.fillStyle = color;
	ctx.fillText(text, pad, PDF_ART_EM * ASCENT + drop);
	if(sign && ink > 0){
		ctx.strokeStyle = color;
		ctx.lineWidth = PDF_ART_EM * 0.018;
		ctx.strokeText(text, pad, PDF_ART_EM * ASCENT + drop);
	}
	const png = canvas.toDataURL('image/png');
	return /^data:image\/png/.test(png) ? { png, adv: w / PDF_ART_EM, pad: pad / PDF_ART_EM, w: canvas.width / PDF_ART_EM, h: canvas.height / PDF_ART_EM } : null;
}

// 把这些字画好并嵌进 PDF:Map(字 → { dark, light, adv, pad, w, h, descent })。light = 深色底上用的白字(段标题条)
export async function embedGlyphArt(pdf, keys){
	const art = new Map();
	const list = Array.from(keys || []).slice(0, PDF_ART_MAX);
	if(!list.length){ return art; }
	const env = canvasOf();
	if(!env){ return art; }
	try{ if(document.fonts && document.fonts.load){ await document.fonts.load(`16px 'HorosaRareCJK'`, list.join('')); } }catch(e){ /* 自带的罕见字体没取到:用系统字体 */ }
	for(const key of list){
		try{
			const dark = await withOriginalScript(()=>paint(env, key, '#121212'));
			const light = dark ? await withOriginalScript(()=>paint(env, key, '#ffffff')) : null;
			if(!light){ continue; }
			art.set(key, { dark: await pdf.embedPng(dark.png), light: await pdf.embedPng(light.png), adv: dark.adv, pad: dark.pad, w: dark.w, h: dark.h, descent: DESCENT });
		}catch(e){ /* 这一个画不成:照旧落成方框 */ }
	}
	return art;
}

// 原文 → PDF 的 ActualText 写法(UTF-16BE 十六进制,带 BOM)
export function actualTextHex(text){
	let hex = 'FEFF';
	for(let i = 0; i < text.length; i += 1){ hex += text.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0'); }
	return hex;
}
