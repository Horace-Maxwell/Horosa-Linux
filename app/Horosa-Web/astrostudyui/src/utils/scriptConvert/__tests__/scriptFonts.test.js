import { JA_FONT_ALIASES, HANT_FONT_ALIASES, scriptFontCss, applyScriptFonts } from '../scriptFonts';

describe('日文 / 繁体界面字形', () => {
	test('日文:写明的中文字体名都挂上日文本地字体', () => {
		const css = scriptFontCss('ja');
		['PingFang SC', 'Songti SC', 'STSong', 'Kaiti SC', 'Hiragino Sans GB'].forEach((name) => {
			expect(css).toContain(`font-family:"${name}"`);
		});
		expect(css).toContain('local("HiraginoSans-W3")');
		expect(css).toContain('local("HiraMinProN-W3")');
	});

	test('繁体:宋体与楷体换台湾字形;苹方跟着根 lang 走,不挂', () => {
		const css = scriptFontCss('hant');
		['Songti SC', 'STSong', 'Kaiti SC'].forEach((name) => expect(css).toContain(`font-family:"${name}"`));
		expect(css).toContain('local("STSongti-TC-Regular")');
		expect(css).toContain('local("STKaitiTC-Regular")');
		expect(css).not.toContain('PingFang');
	});

	test('每组都有本地字体;简体与英文不挂', () => {
		[JA_FONT_ALIASES, HANT_FONT_ALIASES].forEach((t) => t.forEach(([faces]) => faces.forEach(([, ...locals]) => expect(locals.length).toBeGreaterThan(0))));
		expect(scriptFontCss('hans')).toBe('');
		expect(scriptFontCss('en')).toBe('');
	});

	test('换档换内容、切走撤掉,重复调用不重复挂', () => {
		applyScriptFonts('ja');
		applyScriptFonts('ja');
		const all = () => document.querySelectorAll('#horosa-script-font-faces');
		expect(all().length).toBe(1);
		applyScriptFonts('hant');
		expect(all().length).toBe(1);
		expect(all()[0].textContent).toContain('STSongti-TC-Regular');
		expect(all()[0].textContent).not.toContain('HiraMinProN');
		applyScriptFonts('');
		expect(all().length).toBe(0);
	});
});

describe('当地字体随界面档挂撤', () => {
	test('映射表不进首屏(scriptMode 不静态引入);撤样式用的 id 与模块同值', () => {
		const fs = require('fs');
		const path = require('path');
		const src = fs.readFileSync(path.resolve(__dirname, '../../scriptMode.js'), 'utf8');
		const loader = fs.readFileSync(path.resolve(__dirname, '../scriptFontsLoader.js'), 'utf8');
		expect(src).not.toMatch(/^import[^\n]*\/scriptFonts['"]/m);
		expect(loader).not.toMatch(/^import[^\n]*\/scriptFonts['"]/m);
		expect(loader).toContain("import('./scriptFonts')");
		expect(loader).toContain("'horosa-script-font-faces'");
	});
});
