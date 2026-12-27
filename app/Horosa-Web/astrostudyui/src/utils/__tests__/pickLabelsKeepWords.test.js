/**
 * 勾选格 / 弹层里的名称:一个词、一个度数绝不拆成两行(曾把「180°」竖成一字一行、「Descendant」断成两截)
 *   ① 名称格最窄 = 最长的那个词:不许 min-width:0 + overflow-wrap:anywhere
 *   ② 相位格:度数与称呼不折行,英文 / 日文各有够宽的列
 *   ③ 弹层外框的上限不小于里面那一层的宽(曾 600 装在 560 里,右边一列被裁)
 *   ④ 「更新中」徽标让开最右一列技法名
 */
const fs = require('fs');
const path = require('path');
const read = (r)=>fs.readFileSync(path.join(__dirname, '..', '..', r), 'utf8');
const block = (css, sel)=>{ const i = css.indexOf(`${sel} {`); expect(i).toBeGreaterThan(-1); return css.slice(i, css.indexOf('}', i)); };

test('① ② 名称按词换行;相位格一行写全', ()=>{
	const css = read('components/xq-ui/styles/settings.less');
	const name = block(css, '    .xq-pick-name');
	expect(name).toContain('min-width: min-content');
	expect(name).not.toContain('anywhere');
	expect(block(css, '.xq-pick-grid-asp .xq-pick-sub')).toContain('white-space: nowrap');
	['en', 'ja'].forEach((k)=>expect(css).toMatch(new RegExp(`data-horosa-script='${k}'\\] \\.xq-pick-grid-asp \\{\\s*grid-template-columns: ~"repeat\\(auto-fill, minmax\\((1[89]\\d|2\\d\\d)px`)));
	expect(read('components/astro/AspSelector.js')).toContain('xq-pick-grid-asp');
});

test('③ 弹层外框装得下里面那一层(四种语言)', ()=>{
	const css = read('layouts/app/06-guolao-modules.less');
	const px = (re)=>Number((css.match(re) || [])[1]);
	const base = { panel: px(/\n {4}\.horosa-settings-popover-panel-large \{\s*width: (\d+)px/), pop: px(/\n {4}\.horosa-settings-popover \{\s*max-width: ~"min\((\d+)px/) };
	const long = { panel: px(/'ja'\]\) \.horosa-settings-popover-panel-large \{\s*width: (\d+)px/), pop: px(/'ja'\]\) \.ant-popover\.horosa-settings-popover \{\s*max-width: ~"min\((\d+)px/) };
	[base, long].forEach((x)=>{ expect(x.panel).toBeGreaterThan(400); expect(x.pop).toBeGreaterThanOrEqual(x.panel + 24); });   // 24 = 箭头让位 + 边框
});

test('④ 徽标的右边界取技法列的左沿', ()=>{
	const src = require('./helpers/sourceSet').readSource(path.join(__dirname, '../../pages/index.js'));   // 门面 + 子模块全集
	expect(src).toContain('.ant-tabs-right > .ant-tabs-nav');
	expect(src).toContain('window.innerWidth - edge + 12');
});
