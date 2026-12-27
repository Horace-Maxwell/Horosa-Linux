// 3D 星盘 · 配色:随界面明暗两套(夜 = 藏青底上的黄铜与微光,底色与其他盘的盘底同一个;昼 = 纸底上的铜版画墨线)。
// 用户在「颜色」里自选过的项优先,没选过的跟主题走。
import * as THREE from 'three';
import * as AstroConst from '../../../constants/AstroConst';
import { currentChartThemeKey, APPEARANCE_DARK } from '../../../utils/appearance';

const NIGHT = {
	dark: true,
	bgInner: '#10273b', bgOuter: '#050e17', bgPlain: '#081622',
	brass: '#c79a4b', brassSoft: '#8d7446', line: '#c9a566',
	text: '#efe4d2', muted: '#a89778',
	plate: '#0c1e2e', plateAlpha: 0.72, tintAlpha: 0.13,
	equator: '#6db3cf', horizon: '#8fb98f', meridian: '#cf8f7a', vertical: '#b19bd0',
	land: '#6f6243', coast: '#c9a864', ocean: '#13181b', grat: '#3a372b',
	star: '#fff4dc', dipper: '#e9f0ff', polar: '#ffd98a', mansion: '#bfe0cf',
	fire: '#f0705a', earth: '#d9b04a', air: '#5cc0d8', water: '#9aa0f5',
	asp: { 0: '#e5c06a', 30: '#7f9a8c', 45: '#c08a5a', 60: '#3fc0b0', 72: '#b19bd0', 90: '#f0705a', 120: '#63c97a', 135: '#c08a5a', 144: '#b19bd0', 150: '#9c8f74', 180: '#f0705a' },
	lum: 0.62,
};
const DAY = {
	dark: false,
	bgInner: '#fffdf7', bgOuter: '#efe6d4', bgPlain: '#fffdf8',
	brass: '#a67c34', brassSoft: '#bfa673', line: '#8a6a34',
	text: '#3a2f1e', muted: '#7d6a49',
	plate: '#fffaf0', plateAlpha: 0.78, tintAlpha: 0.13,
	equator: '#1f6f8b', horizon: '#3c7a4b', meridian: '#a8503a', vertical: '#6b55a0',
	land: '#d9c79b', coast: '#8a6a34', ocean: '#f4eddd', grat: '#dccdaa',
	star: '#5d4c2f', dipper: '#2f4b78', polar: '#a8741a', mansion: '#2f6b55',
	fire: '#b83a22', earth: '#86610f', air: '#186f86', water: '#4448ab',
	asp: { 0: '#8a6412', 30: '#5f7a6c', 45: '#96602f', 60: '#12857a', 72: '#6b55a0', 90: '#c23b34', 120: '#23803a', 135: '#96602f', 144: '#6b55a0', 150: '#7d6a49', 180: '#c23b34' },
	lum: 0,
};

// 浅色「经典白」:只换底色,墨线同宣纸档
const DAY_WHITE = { ...DAY, bgInner: '#ffffff', bgOuter: '#eef0f2', bgPlain: '#ffffff', plate: '#ffffff' };

const ELEMENT = ['fire', 'earth', 'air', 'water'];

export function skyPalette(){
	const key = currentChartThemeKey();
	if(key === APPEARANCE_DARK){ return NIGHT; }
	return key === 'light' ? DAY : DAY_WHITE;
}

/** 离开地心后的太空视图:一律夜色(轨道与光晕是按暗底画的) */
export function spacePalette(){ return NIGHT; }

export function signColor(pal, signIdx){
	return pal[ELEMENT[((signIdx % 4) + 4) % 4]];
}

export function aspectColor(pal, asp){
	return pal.asp[Math.round(Math.abs(Number(asp)) || 0)] || pal.muted;
}

/** 星体色:随星座时取该星座的元素色;否则取星体本色(昼间压深,保证纸底上读得清) */
export function planetColor(pal, planet, bySign){
	const signIdx = AstroConst.LIST_SIGNS.indexOf(planet.sign);
	if(bySign && signIdx >= 0){ return signColor(pal, signIdx); }
	const own = AstroConst.Astro3DColor[planet.id] || pal.brass;
	return pal.dark ? own : deepen(own, 0.36);
}

/** 把颜色的亮度压到不高于 maxLum(0–1),色相不变 */
export function deepen(hex, maxLum){
	const n = parseInt(String(hex).replace('#', ''), 16);
	const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
	const lum = (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
	if(!(lum > maxLum)){ return String(hex); }
	const k = maxLum / lum;
	return `#${c.map((v)=>Math.round(v * k).toString(16).padStart(2, '0')).join('')}`;
}

// —— 材质球(matcap):金属与珠子的光泽画在一张小图里,不用打光、不用环境贴图 ——
const matcaps = new Map();
function matcap(key, draw){
	if(!matcaps.has(key)){
		const c = document.createElement('canvas');
		c.width = 128; c.height = 128;
		draw(c.getContext('2d'));
		const t = new THREE.CanvasTexture(c);
		t.colorSpace = THREE.SRGBColorSpace;
		matcaps.set(key, t);
	}
	return matcaps.get(key);
}
function glow(ctx, x, y, r, stops){
	const g = ctx.createRadialGradient(x, y, 0, x, y, r);
	stops.forEach(([o, c])=>g.addColorStop(o, c));
	ctx.fillStyle = g;
	ctx.fillRect(0, 0, 128, 128);
}

export function brassMatcap(pal){
	return matcap(pal.dark ? 'brass-night' : 'brass-day', (ctx)=>{
		const [edge, mid, high] = pal.dark ? ['#2c1f0d', '#a87a34', '#fbe6b4'] : ['#5f4316', '#b98d42', '#fff3d2'];
		ctx.fillStyle = edge; ctx.fillRect(0, 0, 128, 128);
		glow(ctx, 60, 56, 62, [[0, mid], [0.62, mid], [1, edge]]);
		glow(ctx, 46, 36, 30, [[0, high], [0.35, `${high}99`], [1, `${high}00`]]);
		glow(ctx, 84, 100, 26, [[0, `${high}88`], [1, `${high}00`]]);
	});
}

/** 白色珠光,乘上星体色 */
export function beadMatcap(){
	return matcap('bead', (ctx)=>{
		ctx.fillStyle = '#6f6f6f'; ctx.fillRect(0, 0, 128, 128);
		glow(ctx, 58, 54, 66, [[0, '#ffffff'], [0.55, '#e4e4e4'], [1, '#6f6f6f']]);
		glow(ctx, 44, 38, 18, [[0, '#ffffff'], [1, 'rgba(255,255,255,0)']]);
	});
}

/** 底图:中间微亮、四周沉下去;叠一点噪点,免得深色渐变出现台阶 */
export function backdropTexture(inner, outer){
	const c = document.createElement('canvas');
	c.width = 512; c.height = 512;
	const ctx = c.getContext('2d');
	const g = ctx.createRadialGradient(256, 250, 0, 256, 256, 340);
	g.addColorStop(0, inner);
	g.addColorStop(1, outer);
	ctx.fillStyle = g;
	ctx.fillRect(0, 0, 512, 512);
	const img = ctx.getImageData(0, 0, 512, 512);
	let seed = 1234567;   // 固定种子:同一主题每次底图完全一样
	for(let i = 0; i < img.data.length; i += 4){
		seed = (seed * 1103515245 + 12345) & 0x7fffffff;
		const n = (seed / 0x7fffffff - 0.5) * 3;
		img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
	}
	ctx.putImageData(img, 0, 0);
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	return t;
}
