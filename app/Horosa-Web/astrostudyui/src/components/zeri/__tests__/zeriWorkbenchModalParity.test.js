// 择日整页里没有弹窗:选条件、替换、加进一组、方案管理都在页面上。唯一的窗口是「看盘」左栏按钮点开的小窗口:
// 点遮罩不关(写到一半点偏了不会全没);窗口里的下拉挂进窗口正文(挂到页面最外层会悬在遮罩上,点空处像是点了窗口外面),
// 整页里的下拉挂在整页根上(各块自己会滚,挂旁边会被裁)。
import React from 'react';
import { act } from 'react-dom/test-utils';
import { newBaziLeaf } from '../../../divination/zeri/baziZeriConditionTypes';
import { renderZeriEntry } from '../ZeriEntry';
import { mountPage, pageProps } from './helpers/findPage';

let pg = null;
beforeEach(()=>{ window.localStorage.clear(); });
afterEach(()=>{ if(pg){ pg.unmount(); pg = null; } });
const tree = ()=>({ kind: 'group', children: [newBaziLeaf('shensha_has')] });
const board = React.createElement('div', null, renderZeriEntry());
const mask = ()=>act(()=>{ document.querySelector('.ant-modal-wrap').dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); document.querySelector('.ant-modal-wrap').dispatchEvent(new MouseEvent('click', { bubbles: true })); });
// 这一块里每一个下拉各打开一次,看选项层挂在哪
const eachSelect = (root, check)=>{
	const list = pg.all('.ant-select', root).filter((x)=>!x.classList.contains('ant-select-disabled'));
	expect(list.length).toBeGreaterThan(0);
	list.forEach((el)=>{ const drop = pg.openSelect(el.parentElement); expect([el.outerHTML.slice(0, 80), !!drop]).toEqual([el.outerHTML.slice(0, 80), true]); check(drop); });
};

describe('整页', ()=>{
	test('🔴 选条件、替换、加进一组、方案管理都不出弹窗', ()=>{
		pg = mountPage('BaziZeriWorkbench');
		pg.render(pageProps({ tree: { kind: 'group', children: [newBaziLeaf('shensha_has'), { kind: 'group', joiner: 'all', children: [newBaziLeaf('shensha_has')] }] } }));
		pg.click(pg.all('.zr-types-scroll button', pg.host)[0]);
		pg.click('添加到列表');
		pg.pick(0);
		pg.click('替换选中');
		pg.pick(1);
		expect(pg.btn('添加到列表(选中组)')).toBeTruthy();
		pg.click('添加到列表(选中组)');
		pg.click('编辑设置');
		pg.openManager();
		expect(pg.host.querySelector('.zr-schemes')).toBeTruthy();
		expect(document.querySelector('.ant-modal')).toBe(null);
	});
	test('下拉(设置 / 性别 / 条件参数)挂在整页根上,不挂在会滚的那一块里', ()=>{
		pg = mountPage('BaziZeriWorkbench');
		pg.render(pageProps({ tree: tree() }));
		pg.click('编辑设置');
		eachSelect(pg.host.querySelector('.zr-find'), (drop)=>{
			expect(drop.closest('.zr-page')).toBeTruthy();
			expect(drop.closest('.zr-top, .zr-build, .zr-box')).toBe(null);
		});
	});
});

describe('看盘里的小窗口', ()=>{
	const open = (over)=>{
		const p = pageProps({ open: false, board, tree: tree(), ...over });
		pg = mountPage('BaziZeriWorkbench');
		pg.render(p);
		pg.click('八字择日…');
		return p;
	};
	test('🔴 点遮罩不关;方案管理就在窗口里,不再套一层', ()=>{
		const p = open();
		mask();
		expect(document.querySelector('.zr-window .zr-edit')).toBeTruthy();
		expect(p.onClose).not.toHaveBeenCalled();
		pg.openManager();
		expect(document.querySelectorAll('.ant-modal').length).toBe(1);
		expect(document.querySelector('.zr-window .zr-schemes')).toBeTruthy();
		pg.click('← 返回条件');
		expect(document.querySelector('.zr-window .zr-edit')).toBeTruthy();
	});
	test('🔴 下拉(条件类型 / 设置 / 性别 / 条件参数)都挂进窗口正文,不挂到页面最外层', ()=>{
		open();
		pg.click('编辑设置');
		eachSelect(document.querySelector('.zr-window .zr-edit'), (drop)=>{ expect(drop.closest('.ant-modal-body')).toBeTruthy(); });
	});
	test('构造条件:选一种 → 添加到列表 → 出现在右边', ()=>{
		const p = open();
		pg.click('添加到列表');
		const next = p.onTreeChange.mock.calls[0][0];
		expect(next.children.length).toBe(2);
		pg.render({ ...p, tree: next });
		expect(pg.cards().length).toBe(2);
	});
	test('🔴 开着时整页那一份不同时挂着(同名控件不出两份)', ()=>{
		open();
		expect(pg.all('.zr-edit').length).toBe(1);
		expect(pg.all('input[aria-label="给方案取名"]').length).toBe(1);
	});
});
