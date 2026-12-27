// 空格键 = 暂停 / 回到上一次的流速;只在打字、弹层开着、焦点由 Tab 键走到控件上时不接管。
// (桌面壳里点过页内非画布处之后,焦点落在外层页签面板上 —— 那是本页的容器,照样接管。)
import { spaceTogglesPlayback, isTextEntryTarget, playbackHotkeyControlOf } from '../hotkey';

// 接管判定:按桌面壳里真实的焦点落点逐个过
describe('空格键接管判定', ()=>{
	let rectSpy;
	let host;
	const space = (target, extra)=>({ code: 'Space', key: ' ', target, defaultPrevented: false, isComposing: false, ...(extra || {}) });

	beforeEach(()=>{
		// jsdom 不做布局:按名单回答「看不看得见」
		rectSpy = jest.spyOn(Element.prototype, 'getClientRects').mockImplementation(function(){
			let el = this;
			while(el){
				if(el.hasAttribute && el.hasAttribute('data-hidden')){ return []; }
				el = el.parentElement;
			}
			return [{ width: 10, height: 10 }];
		});
		host = document.createElement('div');
		host.innerHTML = `
			<div id="nav" role="tab" tabindex="0">天文馆</div>
			<button id="topbtn">顶栏按钮</button>
			<div id="pane" role="tabpanel" tabindex="0" class="ant-tabs-tabpane ant-tabs-tabpane-active">
				<div id="page" class="sky-page">
					<canvas id="canvas" tabindex="1"></canvas>
					<div id="title">观测设置</div>
					<button id="speed">10x</button>
					<input id="search" />
					<input id="mag" type="range" />
					<input id="ro" class="ant-select-selection-search-input" readonly />
					<textarea id="note"></textarea>
					<div id="rich" contenteditable="true"><span id="richIn">字</span></div>
				</div>
			</div>
			<div id="other" class="ant-tabs-tabpane" data-hidden="1"><div id="otherPage"></div></div>
		`;
		document.body.appendChild(host);
	});
	afterEach(()=>{
		rectSpy.mockRestore();
		host.remove();
		document.querySelectorAll('.t-overlay').forEach((n)=>n.remove());
	});
	const $ = (id)=>document.getElementById(id);
	const page = ()=>$('page');

	test('焦点在 body / 画布 / 页内非控件:接管', ()=>{
		expect(spaceTogglesPlayback(space(document.body), page(), false)).toBe(true);
		expect(spaceTogglesPlayback(space(document.documentElement), page(), false)).toBe(true);
		expect(spaceTogglesPlayback(space($('canvas')), page(), false)).toBe(true);
		expect(spaceTogglesPlayback(space($('title')), page(), false)).toBe(true);
	});

	test('焦点落在外层页签面板(带 tabindex 的祖先):接管 —— 桌面壳里点过页内任何非画布处之后就是这个状态', ()=>{
		expect($('pane').contains(page())).toBe(true);
		expect(spaceTogglesPlayback(space($('pane')), page(), false)).toBe(true);
		// 用 Tab 键走到面板上也一样:面板不是可激活控件
		expect(spaceTogglesPlayback(space($('pane')), page(), true)).toBe(true);
	});

	test('鼠标点过之后留在控件上的焦点:接管(速率钮、滑块、下拉的只读输入框、顶栏页签 / 按钮)', ()=>{
		['speed', 'mag', 'ro', 'nav', 'topbtn'].forEach((id)=>{
			expect(spaceTogglesPlayback(space($(id)), page(), false)).toBe(true);
			expect(playbackHotkeyControlOf($(id))).toBe($(id));
		});
	});

	test('用 Tab 键走到的控件:空格归控件', ()=>{
		['speed', 'mag', 'ro', 'nav', 'topbtn'].forEach((id)=>{
			expect(spaceTogglesPlayback(space($(id)), page(), true)).toBe(false);
		});
		// 画布、标题不是可激活控件
		expect(spaceTogglesPlayback(space($('canvas')), page(), true)).toBe(true);
		expect(playbackHotkeyControlOf($('title'))).toBe(null);
	});

	test('正在打字:不接管(输入框 / 文本域 / 可编辑区);只读、滑块不算打字', ()=>{
		['search', 'note', 'rich', 'richIn'].forEach((id)=>{
			expect(isTextEntryTarget($(id))).toBe(true);
			expect(spaceTogglesPlayback(space($(id)), page(), false)).toBe(false);
		});
		['ro', 'mag', 'speed', 'pane'].forEach((id)=>expect(isTextEntryTarget($(id))).toBe(false));
	});

	test('弹窗 / 抽屉 / 下拉 / 时间面板开着:不接管;关着(藏起)的不拦', ()=>{
		const cases = [
			['ant-modal-wrap', '<div class="ant-modal" role="dialog"><button id="ok">确定</button></div>'],
			['ant-drawer ant-drawer-open', ''],
			['ant-select-dropdown', ''],
			['ant-picker-dropdown', ''],
			['ant-dropdown', ''],
		];
		cases.forEach(([cls, inner])=>{
			const el = document.createElement('div');
			el.className = `${cls} t-overlay`;
			el.innerHTML = inner;
			document.body.appendChild(el);
			expect(spaceTogglesPlayback(space(document.body), page(), false)).toBe(false);
			expect(spaceTogglesPlayback(space($('pane')), page(), false)).toBe(false);
			// 藏起(display:none)之后恢复接管
			el.setAttribute('data-hidden', '1');
			expect(spaceTogglesPlayback(space(document.body), page(), false)).toBe(true);
			el.remove();
		});
		// 带「已隐藏」类名的下拉不拦
		['ant-select-dropdown ant-select-dropdown-hidden', 'ant-picker-dropdown ant-picker-dropdown-hidden', 'ant-dropdown ant-dropdown-hidden', 'ant-drawer'].forEach((cls)=>{
			const el = document.createElement('div');
			el.className = `${cls} t-overlay`;
			document.body.appendChild(el);
			expect(spaceTogglesPlayback(space(document.body), page(), false)).toBe(true);
			el.remove();
		});
		// 目标在弹层里(哪怕弹层类名不在「开着」名单上,如气泡卡片)
		const pop = document.createElement('div');
		pop.className = 'ant-popover t-overlay';
		pop.innerHTML = '<span id="inpop">内容</span>';
		document.body.appendChild(pop);
		expect(spaceTogglesPlayback(space($('inpop')), page(), false)).toBe(false);
		expect(spaceTogglesPlayback(space(document.body), page(), false)).toBe(true);
	});

	test('带修饰键、输入法组字中、已被处理、不是空格、页被藏起:不接管', ()=>{
		['ctrlKey', 'metaKey', 'altKey', 'shiftKey'].forEach((k)=>{
			expect(spaceTogglesPlayback(space(document.body, { [k]: true }), page(), false)).toBe(false);
		});
		expect(spaceTogglesPlayback(space(document.body, { isComposing: true }), page(), false)).toBe(false);
		expect(spaceTogglesPlayback(space(document.body, { defaultPrevented: true }), page(), false)).toBe(false);
		expect(spaceTogglesPlayback({ code: 'KeyA', key: 'a', target: document.body }, page(), false)).toBe(false);
		expect(spaceTogglesPlayback(space(document.body), $('otherPage'), false)).toBe(false);
		expect(spaceTogglesPlayback(space(document.body), null, false)).toBe(false);
	});
});
