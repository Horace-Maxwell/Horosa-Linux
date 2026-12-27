// 地球仪 · 地面各处的颜色。底色用全站令牌(由宿主的样式给),这里只管球面:海、陆、海岸、国界、经纬网、边缘的光、夜的一半。
// 样式四种与平面图同名;线与星的颜色取平面图那一套,两种看法颜色永远一致。
import { rgb01 } from './GlobeRenderer';

const BASE = {
	dark: { ocean: '#111b2b', deep: '#0b121d', land: '#2a3a50', coast: '#8aa0be', frontier: '#55698a', grid: '#8fa6c6', glow: '#a9c2e2', gridInk: 0.2, coastInk: 0.78, glowInk: 0.46, shade: 0.42, night: [0.6, 0.63, 0.75], casing: '#070b12', casingInk: 0.55, backInk: 0.16 },
	light: { ocean: '#e4ecf5', deep: '#d2deea', land: '#f6f3e9', coast: '#78859a', frontier: '#aab4c1', grid: '#7d90a6', glow: '#7f90a5', gridInk: 0.24, coastInk: 0.78, glowInk: 0.34, shade: 0.12, night: [0.79, 0.8, 0.87], casing: '#ffffff', casingInk: 0.62, backInk: 0.2 },
};
const STYLE = {
	classic: { dark: {}, light: {} },
	minimal: {
		dark: { ocean: '#101722', deep: '#0c121b', land: '#1d2634', coast: '#4f6079', gridInk: 0.05 },
		light: { ocean: '#eaf0f6', deep: '#dfe7ef', land: '#f1f3f0', coast: '#a7b0bc', gridInk: 0.07 },
	},
	atlas: {
		dark: { ocean: '#0c1626', deep: '#08101c', land: '#354358', coast: '#93a5bf', frontier: '#6d7f99', gridInk: 0.17 },
		light: { ocean: '#cfe1ef', deep: '#bcd2e3', land: '#ece4d2', coast: '#75683f', frontier: '#a3946b', grid: '#6b7f8c', gridInk: 0.24 },
	},
	noir: {
		dark: { ocean: '#1b1b1d', deep: '#151517', land: '#3a3a3d', coast: '#8d8d92', frontier: '#6a6a6f', grid: '#c8c8cc', glow: '#c4c8d0', gridInk: 0.1 },
		light: { ocean: '#ededee', deep: '#e3e3e5', land: '#cfcfd2', coast: '#77777c', frontier: '#a0a0a5', grid: '#6d6d72', glow: '#77777c', gridInk: 0.13 },
	},
};
const LABEL = {
	dark: { chip: 'rgba(12, 17, 26, 0.88)', halo: '#0c121b', ink: '#edf1f7', muted: 'rgba(214, 224, 238, 0.84)', home: '#ffffff', pin: '#ff6b6b' },
	light: { chip: 'rgba(255, 255, 255, 0.93)', halo: '#ffffff', ink: '#222831', muted: 'rgba(56, 66, 82, 0.92)', home: '#222831', pin: '#c62f2f' },
};
const COLORS = ['ocean', 'deep', 'land', 'coast', 'frontier', 'grid', 'glow', 'casing'];

export function globeTone(appearance, mapStyle){
	const a = appearance === 'dark' ? 'dark' : 'light', t = { ...BASE[a], ...((STYLE[mapStyle] || STYLE.classic)[a]) };
	COLORS.forEach((k)=>{ t[k] = rgb01(t[k]); });
	return { ...t, borders: mapStyle === 'atlas' ? 0.75 : 0, label: LABEL[a] };
}

// 摊平到一半时的颜色:k = 0 是地球那套,1 是平面图那套,免得收尾时忽然换色
export function toneTowards(tone, theme, k){
	if(k <= 0){ return tone; }
	const mix = (a, b)=>a.map((v, i)=>v + (b[i] - v) * k), num = (a, b)=>a + (b - a) * k, flat = { ocean: theme.ocean, deep: theme.ocean, land: theme.land, coast: theme.border, frontier: theme.border, grid: theme.grid }, out = { ...tone };
	Object.keys(flat).forEach((n)=>{ out[n] = mix(tone[n], rgb01(flat[n])); });
	out.gridInk = num(tone.gridInk, theme.gridOpacity * 0.7);
	out.borders = num(tone.borders, 1);
	return out;
}
