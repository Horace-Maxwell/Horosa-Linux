// 十家择日的版式只有一个源头(zeriFind.less + 共用壳),各家文件不带样式。锁住几处真机见过的毛病:
// ① 设置全展开时条件正文被压成 0、底部动作排溢出框外(时间范围那一块与条件正文各自滚,动作排常在);② 长标签把右边的输入框压住;
// ③ 暗色下没填值的日期框占位是一片青绿(引擎按字色的色相压暗画占位,暗色字色带青)。
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ConditionParamsForm from '../ConditionParamsForm';
import { INDIA_CONDITION_TYPES, newIndiaLeaf } from '../../../divination/zeri/indiaZeriConditionTypes';
const fs = require('fs');
const path = require('path');

const ZERI_DIR = path.join(__dirname, '..');
const read = (name)=>fs.readFileSync(path.join(ZERI_DIR, name), 'utf8');
const less = read('zeriFind.less').replace(/\/\/[^\n]*/g, '');
const rule = (sel)=>{
	const i = less.indexOf(`\n${sel} {`);
	expect([sel, i >= 0]).toEqual([sel, true]);
	return less.slice(i, less.indexOf('\n}', i));
};
const WORKBENCHES = fs.readdirSync(ZERI_DIR).filter((n)=>/ZeriWorkbench\.js$/.test(n)).sort();

describe('择日十家版式单一源头', ()=>{
	test('十家齐,且各家文件不带样式、不自己排版', ()=>{
		expect(WORKBENCHES.length).toBe(10);
		WORKBENCHES.forEach((f)=>{
			const src = read(f);
			expect([f, /^import ZeriWorkbenchShell\b.* from '\.\/ZeriWorkbenchShell';/m.test(src)]).toEqual([f, true]);
			expect([f, /className="zr-(?!dim)/.test(src)]).toEqual([f, false]);
		});
	});
	test('左边:时间范围那一块封顶、自己滚;条件正文吃剩余高度且有底线;连接门与动作排常在', ()=>{
		expect(rule('.zr-box')).toMatch(/flex-direction: column;[\s\S]*min-height: 0/);
		expect(rule('.zr-top')).toMatch(/flex: 0 1 auto;[\s\S]*min-height: 0;[\s\S]*max-height: \d+%;[\s\S]*overflow-y: auto/);
		expect(rule('.zr-build')).toMatch(/flex: 1 1 0;[\s\S]*min-height: 1[2-9]\dpx;[\s\S]*overflow-y: auto/);
		expect(rule('.zr-gates')).toMatch(/flex: 0 0 auto/);
		expect(rule('.zr-acts')).toMatch(/flex: 0 0 auto/);
		// 整页:条件类型那一栏与设定那一栏各滚各的
		expect(rule('.zr-types-scroll')).toMatch(/overflow-y: auto/);
		expect(rule('.zr-build-body')).toMatch(/overflow-y: auto/);
	});
	test('右边:已选条件自己滚、方案排常在;结果清单与旁边那格盘各滚各的', ()=>{
		expect(rule('.zr-chosen')).toMatch(/min-height: 0;[\s\S]*overflow-y: auto/);
		expect(rule('.zr-schemebar')).toMatch(/flex: 0 0 auto/);
		expect(rule('.zr-answer-scroll')).toMatch(/overflow-y: auto/);
		expect(rule('.zr-dock-scroll')).toMatch(/overflow-y: auto/);
	});
	test('看不见的那一块:不接点击与焦点,尺寸照旧(不用 display:none,盘面量得到自己)', ()=>{
		// 导出取盘图的那一瞬间(data-figure-shown)放出来,当场收回
		expect(less).toMatch(/:root \.zr-page \.zr-layer\.is-away\.is-away:not\(\[data-figure-shown\]\),\s*:root \.zr-page \.zr-layer\.is-away\.is-away:not\(\[data-figure-shown\]\) \* \{ visibility: hidden; \}/);
		expect(less).toMatch(/\.zr-layer\.is-away \{ z-index: -1; pointer-events: none; \}/);
		expect(less).not.toMatch(/\.is-away[^{]*\{[^}]*display:\s*none/);
	});
	test('条件参数的标签列按内容撑开、有上限;放不下就折行写全,不压住右边的输入框', ()=>{
		const box = document.createElement('div');
		box.innerHTML = renderToStaticMarkup(<ConditionParamsForm types={INDIA_CONDITION_TYPES} type="tithi" params={newIndiaLeaf('tithi').params} onChange={()=>{}} />);
		const cols = box.querySelector('[style*="grid-template-columns"]').getAttribute('style');
		expect(cols).toContain('minmax(52px, max-content) minmax(0,1fr)');
		const label = box.querySelector('.zr-form-label');
		expect(label.textContent.length).toBeGreaterThan(8);
		expect(label.getAttribute('style')).toMatch(/overflow-wrap:break-word/);
		expect(label.getAttribute('style')).not.toMatch(/ellipsis|nowrap/);
	});
	test('颜色只用全站令牌;没有左侧彩色竖条;不把词从中间劈开;不用会编译坏的写法', ()=>{
		expect(less).not.toMatch(/#[0-9a-f]{3,8}\b/i);
		expect(less).not.toMatch(/border-left:\s*[2-9]px/);
		// 日文那一条先保住整词(keep-all),一个长词自己就比栏宽时才断:只放行它
		expect(less.replace(/^html\[lang='ja'\][^\n]*word-break: keep-all;[^\n]*$/m, '')).not.toMatch(/overflow-wrap:\s*anywhere|word-break:\s*break-all/);
		expect(less).not.toMatch(/&\s*\+\s*&/);
		expect(less).not.toMatch(/text-stroke/);
	});
	test('暗色下日期框字色换成暖白(占位不再发青),且压得过工作区输入框的通用规则', ()=>{
		const app = fs.readFileSync(path.join(__dirname, '../../../layouts/app/17-divination-cards.less'), 'utf8');
		expect(app).toMatch(/:root:not\(\[data-horosa-appearance='light'\]\) \.horosa-native-date\.horosa-native-date \{ color: #[0-9a-f]{6} !important; \}/);
	});
});
