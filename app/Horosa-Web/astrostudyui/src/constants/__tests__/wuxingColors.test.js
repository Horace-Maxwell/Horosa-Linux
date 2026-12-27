// 五行色只有一份:木绿 / 火红 / 土棕 / 金橙 / 水蓝。色相锁死,深浅可调;别处不许另起一套。
import fs from 'fs';
import path from 'path';
import { WUXING_COLOR, WUXING_COLOR_EN, WUXING_HEX, wuxingHex } from '../wuxingColors';

const SRC = path.resolve(__dirname, '../..');
const LESS = fs.readFileSync(path.join(SRC, 'layouts/app/01-base.less'), 'utf8');
const TOKENS = { 木: 'wood', 火: 'fire', 土: 'earth', 金: 'metal', 水: 'water' };
const valuesOf = (token)=>Array.from(LESS.matchAll(new RegExp(`--horosa-bazi-${token}: (#[0-9a-f]{6});`, 'g'))).map((m)=>m[1]);

function hsl(hex){
	const [r, g, b] = [1, 3, 5].map((i)=>parseInt(hex.slice(i, i + 2), 16) / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
	const h = d === 0 ? 0 : (max === r ? ((g - b) / d + 6) % 6 : (max === g ? (b - r) / d + 2 : (r - g) / d + 4)) * 60;
	return { h, s: d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1)), l };
}
const between = (v, lo, hi)=>v >= lo && v <= hi;

describe('五行色', ()=>{
	it('色相:木绿、火红、土棕(沉)、金橙(鲜亮)、水蓝,亮暗两套都是', ()=>{
		['light', 'dark'].forEach((theme)=>{
			const c = WUXING_HEX[theme], of = (k)=>hsl(c[k]);
			expect([theme, '木', between(of('木').h, 110, 165)]).toEqual([theme, '木', true]);
			expect([theme, '火', of('火').h < 12 || of('火').h > 350]).toEqual([theme, '火', true]);
			expect([theme, '水', between(of('水').h, 205, 235)]).toEqual([theme, '水', true]);
			expect([theme, '土', between(of('土').h, 18, 38) && of('土').s < 0.6]).toEqual([theme, '土', true]);
			expect([theme, '金', between(of('金').h, 24, 38) && of('金').s > 0.95]).toEqual([theme, '金', true]);
			expect([theme, '金比土亮', of('金').l > of('土').l + 0.08]).toEqual([theme, '金比土亮', true]);
		});
	});

	it('画布用的实值与主题令牌逐字相同(亮在前、暗在后),全站样式里没有第三份', ()=>{
		Object.keys(TOKENS).forEach((k)=>expect([k, valuesOf(TOKENS[k])]).toEqual([k, [WUXING_HEX.light[k], WUXING_HEX.dark[k]]]));
		expect(WUXING_COLOR.金).toBe('var(--horosa-bazi-metal)');
		expect(WUXING_COLOR_EN.Metal).toBe(WUXING_COLOR.金);
		expect(WUXING_COLOR_EN.earth).toBe(WUXING_COLOR.土);
	});

	it('取实值随主题', ()=>{
		document.documentElement.setAttribute('data-horosa-appearance', 'dark');
		expect(wuxingHex('金')).toBe(WUXING_HEX.dark.金);
		document.documentElement.setAttribute('data-horosa-appearance', 'light');
		expect(wuxingHex('金')).toBe(WUXING_HEX.light.金);
		document.documentElement.removeAttribute('data-horosa-appearance');
	});

	it('源码里没有别的五行配色表,也没有给五行令牌写兜底色', ()=>{
		const bad = [];
		const walk = (dir)=>fs.readdirSync(dir, { withFileTypes: true }).forEach((e)=>{
			const p = path.join(dir, e.name);
			if(e.isDirectory()){ if(['__tests__', 'scriptConvert', '.umi', '.umi-production', 'tarot'].indexOf(e.name) < 0){ walk(p); } return; }
			if(!/\.(js|less)$/.test(e.name) || p.endsWith('constants/wuxingColors.js')){ return; }
			const s = fs.readFileSync(p, 'utf8');
			if(/var\(--horosa-bazi-(wood|fire|earth|metal|water),/.test(s)){ bad.push(`${path.relative(SRC, p)} 令牌带兜底色`); }
			// 一段里同时给「金」和「土」(或 metal 与 earth)写死颜色 = 另起的一套
			const inked = (k)=>new RegExp(`(?:^|[\\s{,'"])${k}['"]?\\s*:\\s*['"](?:#[0-9a-fA-F]{3,8}|rgb|hsl)`, 'm').test(s);
			if((inked('金') && inked('土')) || (inked('[mM]etal') && inked('[eE]arth'))){ bad.push(`${path.relative(SRC, p)} 自带五行色`); }
		});
		walk(SRC);
		expect(bad).toEqual([]);
	});
});
