// 浑天仪 · 配色:夜蓝(缺省,深夜天色)/ 暖黑(全站暗色的底)/ 宣纸(随主题走到亮色时)。
// 行星按五行取全站同一份颜色令牌(木绿、火红、土棕、金橙、水蓝);底色固定是夜里时取它们的暗色档。
import * as AstroConst from '../../../constants/AstroConst';
import { currentChartThemeKey, APPEARANCE_DARK } from '../../../utils/appearance';
import { WUXING_HEX } from '../../../constants/wuxingColors';
import { planetColor, signColor, spacePalette, skyPalette, aspectColor } from '../astro3dMain/skyPalette';

const NIGHT = {
	key: 'night', dark: true,
	back0: '#1a2747', back1: '#080d1c', ball: '#0d1630', shade: '4, 7, 18', gloss: '214, 226, 255',
	gold: '#ecd7a3', goldSoft: '#b99f69', soft: '#aebbd6', text: '#f3ecdb', muted: '#97a4bf',
	ground: '#171510', groundAlpha: 0.94, pad: '9, 15, 33',
	axis: '#ea7767', axisText: '#ffb6a8', house: '#7fcdd3', vertical: '#9fd0b6', galactic: '#bda9dc', precession: '#d0a6d8',
	mansion: ['#86d0a4', '#93b4f0', '#ece6d4', '#f29f8d'], dipper: '#ffe3a0', wall: '#b8c2da', asterism: '#97a7c6', figure: '#dbb58e', bound: '#9188ba', dso: '#a9d7e8',
	star: '#f6f1e2', pick: '#ff7d68', measure: '#ffe3a0', ocean0: '#3f7fb8', ocean1: '#17395f', land: '#cdbd8e', coast: '#efe0b2', milky: '188, 204, 240', sun: '#f9d566', moon: '#eef0ea',
	air: '#5f8fc4', dusk: '#ffb873',
};
const WARM = {
	...NIGHT, key: 'warm',
	back0: '#241e14', back1: '#0a0906', ball: '#15120b', shade: '5, 4, 2', gloss: '255, 240, 212',
	gold: '#e7c988', goldSoft: '#a98d57', soft: '#c3b698', text: '#f2e8d4', muted: '#a99c81', ground: '#131009', pad: '17, 14, 8',
	wall: '#cbbfa4', asterism: '#a99d84', milky: '226, 211, 178', bound: '#a497b0',
};
const PAPER = {
	key: 'paper', dark: false,
	back0: '#fffdf7', back1: '#efe6d4', ball: '#fffaf0', shade: '150, 126, 84', gloss: '255, 255, 255',
	gold: '#8a6326', goldSoft: '#a98a54', soft: '#5d6c84', text: '#33291a', muted: '#786a52',
	ground: '#efe2c6', groundAlpha: 0.92, pad: '255, 251, 242',
	axis: '#b8402f', axisText: '#9c2f20', house: '#1b7480', vertical: '#3f7a5c', galactic: '#6d58a0', precession: '#87508f',
	mansion: ['#22774a', '#2f5fb5', '#6d6350', '#b84430'], dipper: '#8c5c00', wall: '#66738c', asterism: '#6f7a8c', figure: '#935f2c', bound: '#77699d', dso: '#2c7088',
	star: '#4b3f2a', pick: '#c23a24', measure: '#8c5c00', ocean0: '#cfe3ec', ocean1: '#93b9cd', land: '#d8c591', coast: '#8a6a34', milky: '160, 140, 100', sun: '#c98a00', moon: '#7f8894',
	air: '#9cc4e6', dusk: '#ffb873',
};

const TOKEN = { Mercury: '水', Venus: '金', Mars: '火', Jupiter: '木', Saturn: '土' };
const OUTER = {
	Uranus: ['#8fd6cc', '#1f7f76'], Neptune: ['#8aa9e8', '#3b5fae'], Pluto: ['#c9a4d4', '#7a4a8a'], 'North Node': ['#a9d0a0', '#4a7a3c'], 'South Node': ['#c9b78f', '#7d6a38'],
	'Pars Fortuna': ['#f0c56b', '#8f6400'], 'Dark Moon': ['#b9a3d6', '#6b4f94'], 'Purple Clouds': ['#c59ad8', '#7f4b96'], Chiron: ['#9fc7b4', '#3f7a5c'],
	Ceres: ['#b8c79a', '#5f7030'], Pallas: ['#a8bdd6', '#456488'], Juno: ['#d9a8b6', '#94485e'], Vesta: ['#d8a878', '#8f5a24'],
};

const hexOf = (c)=>/^#[0-9a-f]{6}$/i.test(`${c || ''}`);
export const rgbOf = (hex)=>{ const n = parseInt(`${hex}`.slice(1), 16); return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`; };

/** 两色相调(k = 第二支占几成) */
export function mixHex(a, b, k){
	if(!hexOf(a) || !hexOf(b)){ return a; }
	const x = rgbOf(a).split(', ').map(Number), y = rgbOf(b).split(', ').map(Number);
	return `#${x.map((v, i)=>Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('')}`;
}

/** 底色设置 + 当前明暗 → 一套颜色;colors = 用户自选的几支(空 = 照原样) */
export function ballPalette(backdrop, colors){
	const lit = currentChartThemeKey() !== APPEARANCE_DARK;
	const base = backdrop === 'warm' ? WARM : (backdrop === 'theme' ? (lit ? PAPER : WARM) : NIGHT);
	const c = colors || {}, own = {};
	if(hexOf(c.back)){ own.back0 = c.back; own.back1 = c.back; own.ball = c.back; own.pad = rgbOf(c.back); }
	if(hexOf(c.line)){ own.gold = c.line; own.goldSoft = c.line; own.soft = c.line; }
	if(hexOf(c.text)){ own.text = c.text; own.textOwn = true; }
	if(hexOf(c.star)){ own.starOwn = c.star; own.star = c.star; }
	if(hexOf(c.glow)){ own.glowOwn = c.glow; }
	return { ...base, ...own, chart: base.dark ? spacePalette() : skyPalette() };
}

/** 星体色:按五行(全站令牌)/ 本色 / 随所在星座的四元素 */
export function bodyColor(pal, body, by){
	if(by === 'sign'){ return signColor(pal.chart, body.sign); }
	const o = body.obj || {};
	if(body.id === 'Sun'){ return pal.sun; }
	if(body.id === 'Moon'){ return pal.moon; }
	if(by === 'element' && TOKEN[body.id]){ return WUXING_HEX[pal.dark ? 'dark' : 'light'][TOKEN[body.id]]; }
	if(OUTER[body.id] && (by === 'element' || body.kind !== 'planet')){ return OUTER[body.id][pal.dark ? 0 : 1]; }
	return planetColor(pal.chart, { id: body.id, sign: o.sign }, false);
}
export const aspectTone = (pal, asp)=>aspectColor(pal.chart, asp);
export const signTone = (pal, index)=>signColor(pal.chart, index);
export const SIGN_IDS = AstroConst.LIST_SIGNS;
