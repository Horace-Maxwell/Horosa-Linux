// 占星地图 · 面板里的颜色与线样(单一来源):选线表、落点、释义三处的星色都取自图上那张颜色表,线样的粗细虚实也与图上同一条线相同。
//   line = 图上的线色(图符、线样直接用);text = 写小字用的同一色相,只在对比不到 4.5 时压深 / 提亮一点点。
import { useEffect, useState } from 'react';
import { acgColors, readAppearance } from './AcgD3Map';
import { ANGLE_WIDTH, starColor } from '../../utils/acgLineModel';
import { watchChartAppearance } from '../../utils/chartDrawGuard';

// 地球仪上下降、天底两条用虚线(背面的线多,靠它分得开);平面图四条都是实线
export const GLOBE_FAR_DASH = '6,5';
export const lineLook = (angle, onGlobe)=>({ width: ANGLE_WIDTH[angle] || 1.4, dash: onGlobe && (angle === 'desc' || angle === 'ic') ? GLOBE_FAR_DASH : null });

const TEXT_MIN = 4.6;                                                                // 小字与面板底色的对比下限(WCAG AA 4.5,留一点余量)
const rgbOf = (hex)=>[1, 3, 5].map((i)=>parseInt(hex.slice(i, i + 2), 16));
const lumOf = (rgb)=>{ const c = rgb.map((v)=>v / 255).map((v)=>(v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
export const contrastOf = (a, b)=>{ const x = lumOf(rgbOf(a)), y = lumOf(rgbOf(b)); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
export const PANEL_TONES = { light: ['#fefcf8', '#ffffff', '#faf6ee'], dark: ['#1c1a16', '#211e19'] };      // 抽屉底色的几种取值(各套主题),只用来算对比,不画出来

// 往黑 / 白一点点靠,够得着下限就停:色相不变,看上去仍是图上那个颜色
function textTone(hex, dark){
	const grounds = PANEL_TONES[dark ? 'dark' : 'light'], from = rgbOf(hex), to = dark ? 255 : 0;
	for(let k = 0; k <= 1; k += 0.02){
		const out = `#${from.map((v)=>Math.round(v + (to - v) * k).toString(16).padStart(2, '0')).join('')}`;
		if(grounds.every((g)=>contrastOf(out, g) >= TEXT_MIN)){ return out; }
	}
	return hex;
}

const cache = {};
export function acgInk(dark){
	const key = dark ? 'dark' : 'light';
	if(!cache[key]){
		const line = acgColors(dark), text = {};
		Object.keys(line).forEach((body)=>{ text[body] = textTone(line[body], dark); });
		cache[key] = { line, text, star: starColor(dark) };
	}
	return cache[key];
}

// 组件里用:切亮暗跟着换
export function useAcgInk(){
	const [name, setName] = useState(readAppearance);
	useEffect(()=>watchChartAppearance(()=>setName(readAppearance())), []);
	return acgInk(name === 'dark');
}
