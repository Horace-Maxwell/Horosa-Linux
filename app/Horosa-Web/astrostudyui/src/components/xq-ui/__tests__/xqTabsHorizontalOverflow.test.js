// 横排页签条放不下时的口径:条上只留完整的页签,放不下的整个收进右端「···」菜单 —— 不露半截字,也不把最后一颗完整的页签盖淡。
import fs from 'fs';
import path from 'path';
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { XQTabs } from '../index';
import { CUT_ATTR, cutTabs, syncCutTabs } from '../wholeTabs';

const traverse = require('@babel/traverse').default;
const { parseModule } = require('../../../utils/__tests__/helpers/importSpecs');

const LESS = require('../../../utils/__tests__/helpers/sourceSet').readSource(path.resolve(__dirname, '..', 'styles.less'));   // 样式门面:@import 原位展开读全集
const block = (sel)=>{
	const at = LESS.indexOf(sel);
	expect({ sel, found: at >= 0 }).toEqual({ sel, found: true });
	return LESS.slice(at, LESS.indexOf('}', at));
};

describe('横排页签条溢出', ()=>{
	test('放不下时更多菜单按钮要看得见(上 / 下两种横排都管;放得下时页签库自己藏)', ()=>{
		const b = block('.xq-tabs.ant-tabs-top > .ant-tabs-nav .ant-tabs-nav-operations,');
		expect(b).toMatch(/\.xq-tabs\.ant-tabs-bottom > \.ant-tabs-nav \.ant-tabs-nav-operations \{/);
		expect(b).not.toMatch(/display: none;/);
		expect(LESS).not.toMatch(/\.xq-tabs\.ant-tabs-(top|bottom) > \.ant-tabs-nav \.ant-tabs-nav-operations[^{]*\{[^}]*display: none/);
	});

	test('没完整露出来的页签看不见也点不到;横排页签条不再边缘渐隐', ()=>{
		const b = block('.ant-tabs > .ant-tabs-nav .ant-tabs-tab[data-cut] {');
		expect(b).toMatch(/opacity: 0;/);
		expect(b).toMatch(/pointer-events: none;/);
		expect(LESS).not.toMatch(/ant-tabs-nav-wrap-ping-(left|right)[^{]*\{[^}]*mask-image/);
	});

	test('页签库自带的边缘投影不出来', ()=>{
		expect(block('.xq-tabs.ant-tabs-top > .ant-tabs-nav .ant-tabs-nav-wrap::before,')).toMatch(/box-shadow: none;/);
	});

	test('只作用于直接子页签条(嵌套页签各管各的),不动竖排页签条与主导航', ()=>{
		const rules = LESS.match(/^\s*\.xq-tabs\.ant-tabs-(top|bottom)[^\n]*ant-tabs-nav-(operations|wrap)[^\n]*$/gm) || [];
		expect(rules.length).toBeGreaterThanOrEqual(8);
		rules.forEach((r)=>expect(r).toMatch(/^\s*\.xq-tabs\.ant-tabs-(top|bottom) > \.ant-tabs-nav /));
	});
});

describe('哪些页签算没露全', ()=>{
	const row = (...widths)=>{ let x = 0; return widths.map((width, i)=>{ const t = { left: x, width, active: i === 0 }; x += width + 20; return t; }); };

	test('与页签库的菜单同一条线:右边伸出去的、左边滚过去的都算', ()=>{
		expect(cutTabs(row(80, 80, 80, 80), 0, 300)).toEqual([false, false, false, true]);
		expect(cutTabs(row(80, 80, 80, 80), -80, 300)).toEqual([false, false, false, false]);   // 正选着的那颗永远留着
		expect(cutTabs(row(80, 80, 80, 80).map((t)=>({ ...t, active: false })), -10, 300)).toEqual([true, false, false, true]);
	});
	test('差不到一像素按放得下算;收起的页面量不到宽时不动', ()=>{
		expect(cutTabs(row(80, 80), 0, 179.4)).toEqual([false, false]);
		expect(cutTabs(row(80, 80), 0, 0)).toEqual([false, false]);
	});
	test('窄到连正选着的那颗也放不全:仍看得见它', ()=>{
		expect(cutTabs([{ left: 0, width: 200, active: true }, { left: 220, width: 60, active: false }], 0, 90)).toEqual([false, true]);
	});
});

describe('统一页签件接上了', ()=>{
	let host;
	const size = (el, k, v)=>Object.defineProperty(el, k, { configurable: true, value: v });
	beforeEach(()=>{ host = document.createElement('div'); document.body.appendChild(host); });
	afterEach(()=>{ ReactDOM.unmountComponentAtNode(host); host.remove(); });

	test('横排:放不下的那颗打上记号,宽了就撤掉;页签与面板照旧', ()=>{
		act(()=>{ ReactDOM.render(<XQTabs defaultActiveKey="a">{['a', 'b', 'c'].map((k)=>(<XQTabs.TabPane tab={k} key={k}>{k}</XQTabs.TabPane>))}</XQTabs>, host); });
		const nav = host.querySelector('.ant-tabs-nav');
		const tabs = Array.from(nav.querySelectorAll('.ant-tabs-tab'));
		expect(tabs.map((t)=>t.textContent)).toEqual(['a', 'b', 'c']);
		tabs.forEach((t, i)=>{ size(t, 'offsetLeft', i * 100); size(t, 'offsetWidth', 90); });
		const wrap = nav.querySelector('.ant-tabs-nav-wrap');
		size(wrap, 'clientWidth', 250); syncCutTabs(nav);
		expect(tabs.map((t)=>t.hasAttribute(CUT_ATTR))).toEqual([false, false, true]);
		size(wrap, 'clientWidth', 400); syncCutTabs(nav);
		expect(tabs.map((t)=>t.hasAttribute(CUT_ATTR))).toEqual([false, false, false]);
	});
	test('没走统一页签件的几个横排右栏也接上了同一件', ()=>{
		const root = path.resolve(__dirname, '../..');
		['guice/GuiceMain', 'xiaoliuren/XiaoLiuRenMain', 'xiaochengtu/XiaoChengTuMain', 'feigong/FeiGongMain', 'lingqi/LingQiMain', 'lingqian/LingQianMain'].forEach((f)=>{
			const bars = [];
			traverse(parseModule(fs.readFileSync(path.join(root, `${f}.js`), 'utf8')), {
				JSXOpeningElement({ node }){
					if(node.name.name !== 'Tabs'){ return; }
					const own = node.attributes.find((a)=>a.name && a.name.name === 'renderTabBar');
					bars.push(own ? own.value.expression.name : null);
				},
			});
			expect([f, bars]).toEqual([f, ['renderWholeTabBar']]);
		});
	});
});
