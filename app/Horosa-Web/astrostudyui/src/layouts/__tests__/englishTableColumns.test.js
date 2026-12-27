// 英文界面里词比汉字长:列宽按汉字定的表要有英文自己的列宽,否则字压到邻列、或被裁掉一截。
// 贴顶表头要与盘底同色(暗色藏青),否则滚动时一条黑带。
import fs from 'fs';
import path from 'path';

const SRC = path.join(__dirname, '../..');
const read = (p)=>fs.readFileSync(path.join(SRC, p), 'utf8');

describe('数算年表', ()=>{
	const less = read('components/shusuan/luckTable.less');
	const en = less.slice(less.indexOf(":root[data-horosa-script='en'] {"));
	test('贴顶表头用盘底色', ()=>{
		expect(less).toMatch(/\.shus-stage \{ --shus-ground: var\(--horosa-chart-ground\); \}/);
		expect(less).not.toMatch(/--shus-ground: var\(--horosa-bg\)/);
	});
	test('河洛与铁板 / 正传的年表有英文列宽,宽、中、窄三档都给', ()=>{
		expect(en).toMatch(/\.shus-stage\.is-wide \.shus-lt\.is-heluo \.shus-lt-row \{/);
		expect(en).toMatch(/\.shus-stage\.is-mid \.shus-lt\.is-heluo \.shus-lt-row \{/);
		expect(en).toMatch(/\.shus-stage\.is-narrow \.shus-lt\.is-heluo \.shus-lt-row \{/);
		expect(en).toMatch(/\.shus-lt\.is-tieban \.shus-lt-row \{/);
	});
	test('英文各档:列数与区域数对得上', ()=>{
		const body = en.replace(/\/\*[\s\S]*?\*\//g, '');
		const blocks = body.split('grid-template-columns:').slice(1).filter((b)=>/^[^}]*grid-template-areas/.test(b));
		expect(blocks.length).toBeGreaterThanOrEqual(3);
		blocks.forEach((b)=>{
			const cols = b.slice(0, b.indexOf(';')).trim().replace(/\([^)]*\)/g, '').split(/\s+/).length;
			const areas = b.slice(0, b.indexOf('}')).match(/'[^']+'/g).map((row)=>row.replace(/'/g, '').trim().split(/\s+/).length);
			areas.forEach((n)=>expect(n).toBe(cols));
		});
	});
});

describe('其他几张在小窗口里放不下英文的表', ()=>{
	const en = read('layouts/app/21b-english.less');
	test.each([
		['七政相位表:五列叠成三列', en, /quick-aspect-table \.horosa-guolao-quick-table-row \{\s*grid-template-areas: 'host aspect state' 'guest aspect orb';/],
		['印度力量分量表:首列放得下整个星名', en, /horosa-india-shad-table-wrap thead th:first-child \{ width: 46px; \}/],
		['紫微化象名目:三列改两列', en, /\.horosa-ziwei-hua-names > \.ant-col-8 \{ flex: 0 0 50%;/],
		['紧凑地名:折成两行看全', en, /horosa-place-field-compact strong \{ white-space: normal; line-height: 17px; \}/],
		['辅盘表:星座名与度数可分两行', read('components/germany/germany.less'), /data-horosa-script='en'\] \.horosa-workspace-shell \.xq-ger-table\.is-static \.xq-ger-cell \{ flex-wrap: wrap;/],
		['七政年星表:化曜小签可换行', read('components/guolao/GuoLaoMoiraPanel.less'), /moira-yeargroup-row \{\s*grid-template-columns: 82px minmax\(0, 1fr\);/],
		['演禽七元表:四格一行', read('components/yanqin/yanqinPanel.less'), /\.yq-yuan-table table \{\s*display: grid;\s*grid-template-columns: repeat\(4, minmax\(60px, 1fr\)\);/],
	])('%s', (_name, less, re)=>{ expect(less).toMatch(re); });
	test('类名在页面源码里真的挂着', ()=>{
		expect(read('components/ruleziwei/RuleHuaDesc.js')).toContain('horosa-ziwei-hua-names');
		expect(read('components/ruleziwei/RuleSihua.js')).toContain('horosa-ziwei-rule-sihua');
		expect(read('components/yanqin/YanQinBranchPanel.js')).toContain('yq-yuan-table');
	});
	test('统摄法右栏:开关与保存钮放不下就换行', ()=>{
		expect(read('layouts/app/08c-dunjia-taiyi.less')).toMatch(/horosa-tongshefa-head-tools \{[^}]*flex-wrap: wrap;/);
	});
});
