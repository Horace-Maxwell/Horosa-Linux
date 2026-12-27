// 暗色主题的盘底一律藏青:令牌与盘自己画的底同一个颜色,放盘的容器与直接摆在页面上的盘都铺它
import fs from 'fs';
import path from 'path';
import { AstroColor } from '../../constants/AstroColor8';
import { spacePalette } from '../../components/astro3d/astro3dMain/skyPalette';

const read = (p)=>fs.readFileSync(path.join(__dirname, p), 'utf8');

describe('暗色盘底', ()=>{
	const base = read('../app/01-base.less');
	const rule = read('../app/22c-chart-ground.less');
	test('令牌是藏青,且与盘自己画的底一致', ()=>{
		const dark = base.match(/--horosa-chart-ground:\s*(#[0-9a-f]{6})/i)[1].toLowerCase();
		const [r, g, b] = [1, 3, 5].map((i)=>parseInt(dark.slice(i, i + 2), 16));
		expect(b).toBeGreaterThan(g);
		expect(g).toBeGreaterThan(r);
		expect(dark).toBe(AstroColor.ChartBackgroud.toLowerCase());
	});
	test('3D 星盘「简洁」样式的场景底也是藏青(画在场景里,样式表管不到)', ()=>{
		const pal = spacePalette();
		expect(pal.bgPlain).toBe(AstroColor.ChartBackgroud.toLowerCase());
		['bgInner', 'bgOuter', 'plate'].forEach((k)=>{
			const [r, g, b] = [1, 3, 5].map((i)=>parseInt(pal[k].slice(i, i + 2), 16));
			expect([k, b > g && g > r]).toEqual([k, true]);
		});
	});
	test('放盘的容器、没有外框的盘、七政圆盘都用它,只在暗色生效', ()=>{
		expect(rule).toMatch(/\.horosa-chart-stage \{\s*--horosa-astro-panel: var\(--horosa-chart-ground\)/);
		expect(read('../app/04-calendar.less')).toMatch(/data-horosa-appearance='dark'\] \.horosa-workspace-shell \.xq-chart-renderer \{[^}]*var\(--horosa-chart-ground\)/);
		expect(read('../../components/guolao/GuoLaoMoiraWheel.less')).toMatch(/--moira-bg: var\(--horosa-chart-ground/);
		expect(read('../../components/astro/AstroDeclinationLadder.js')).toMatch(/background: 'var\(--horosa-chart-ground\)'/);
		expect(read('../../components/astro/MichonDualRing.js')).toMatch(/className="[^"]*\bxq-chart-renderer\b/);
		expect(rule).not.toMatch(/data-horosa-appearance='light'/);
		expect(rule.match(/#[0-9a-f]{6}/gi)).toBeNull();
	});
});
