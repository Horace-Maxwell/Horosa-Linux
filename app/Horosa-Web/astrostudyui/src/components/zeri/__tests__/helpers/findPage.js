// 择日整页与小窗口的测试公因子:把某一家的工作台真渲染出来,按看得见的字点。
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';

global.React = React;

export const tree0 = { kind: 'group', op: 'all', children: [] };
export function pageProps(over){
	return {
		open: true, onClose: jest.fn(), onOpenFind: jest.fn(), onSave: jest.fn(), board: React.createElement('div', { className: 'test-board' }, '盘面'),
		cfg: { startDate: '2026-01-01', startTime: '00:00', endDate: '2026-01-02', endTime: '23:59' }, onCfgChange: jest.fn(),
		geo: { gpsLat: 30, gpsLon: 120, zone: '+08:00', pos: '杭州' }, onGeoChange: jest.fn(),
		options: {}, onOptionsChange: jest.fn(), optionDefaults: {},
		natal: null, natalInput: { date: '', time: '12:00', gender: 1, zone: '+08:00' },
		onNatalInputChange: jest.fn(), onResolveNatal: jest.fn(()=>null), onClearNatal: jest.fn(), onRestoreNatal: jest.fn(),
		tree: tree0, onTreeChange: jest.fn(), onRun: jest.fn(), onCancelScan: jest.fn(), onPickInterval: jest.fn(), onExplain: jest.fn(async ()=>({ tree: null, err: 'no_pan' })),
		scanning: false, progress: null, results: null, truncated: false, scanErr: '', cancelled: null, scanEpoch: 1,
		...over,
	};
}
const flat = (el)=>`${el && el.textContent !== undefined ? el.textContent : el}`.replace(/\s/g, '');

// 一页的手柄:render(props) / btn(字) / click(字或元素) / menu(下拉按钮的字, 菜单项的字) / type(输入框, 值)。字里的空白不计
export function mountPage(file){
	const host = document.createElement('div');
	document.body.appendChild(host);
	const Cmp = require(`../../${file}`).default;
	const all = (sel, root)=>[...(root || document.body).querySelectorAll(sel)];
	const btn = (text, root)=>all('button', root).find((b)=>flat(b) === flat(text));
	const click = (el)=>{
		const b = typeof el === 'string' ? btn(el) : el;
		if(!b){ throw new Error(`页面上没有「${el}」`); }
		act(()=>{ b.click(); });
	};
	const menu = (opener, item)=>{
		click(opener);
		const hit = all('.ant-dropdown-menu-item').find((x)=>flat(x).startsWith(flat(item)));
		if(!hit){ throw new Error(`「${opener}」里没有「${item}」`); }
		act(()=>{ hit.click(); });
	};
	const type = (input, value)=>{
		const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
		act(()=>{ setter.call(input, value); input.dispatchEvent(new Event('input', { bubbles: true })); });
	};
	const key = (el, name, extra)=>act(()=>{ el.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...(extra || {}) })); });
	const cards = ()=>all('button.horosa-zeri-cond-pick');
	return {
		host, all, btn, click, menu, type, key, cards,
		render: (p)=>act(()=>{ ReactDOM.render(React.createElement(Cmp, p), host); }),
		// 单选组(页顶的择日 / 看盘,结果的表格 / 按天 / 对照)按字换档
		choose: (text)=>{
			const hit = all('.ant-radio-button-wrapper').find((x)=>flat(x) === flat(text));
			if(!hit){ throw new Error(`没有「${text}」这一档`); }
			click(hit.querySelector('input'));
		},
		// 点选「已选条件」里的第几行(从 0 数,分组与组里的行都算)
		pick: (i)=>click(cards()[i]),
		// 第几行的「删除」
		remove: (i)=>click(btn('删除', cards()[i].closest('.zr-card-line'))),
		// 确认气泡里的那颗按钮
		confirm: (text)=>click(all('.ant-popover:not(.ant-popover-hidden) button').filter((b)=>flat(b) === flat(text)).pop()),
		// 打开一个下拉(返回它的选项层)
		openSelect: (root)=>{
			const before = all('.ant-select-dropdown');
			act(()=>{ root.querySelector('.ant-select-selector').dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
			return all('.ant-select-dropdown').find((x)=>before.indexOf(x) < 0);
		},
		openManager: ()=>click('方案管理…'),
		nameInput: ()=>document.querySelector('input[aria-label="给方案取名"]'),
		saveAs(name){
			type(this.nameInput(), name);
			click('保存方案');
		},
		unmount: ()=>{ ReactDOM.unmountComponentAtNode(host); host.remove(); document.body.innerHTML = ''; },
	};
}
