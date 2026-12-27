// 「进阶」页版式合同:宽度档(ResizeObserver → data-adv-w,8px 滞回)、左侧分类栏(按钮式、不碰 location.hash)、分类里的状态小字、
// 搜索过滤、行上的「恢复默认」、跳转事件、LESS 源码哨兵(含 / 的 grid 值必须转义;不许半像素字号)。jsdom 无 ResizeObserver/matchMedia:本文件本地 polyfill,每例后还原。
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import fs from 'fs';
import path from 'path';
import AdvancedPane, { widthBand, ADV_WIDTH_BANDS } from '../../components/aianalysis/chat/AdvancedPane';
import { findScrollParent, jumpToSection, ADV_OPEN_EVENT } from '../../components/aianalysis/chat/AdvSectionNav';
import { ADV_SECTION_IDS, AdvCard, AdvGroup, AdvRow } from '../../components/aianalysis/chat/AdvCard';
import { setAgentEnabled } from '../aiAgent/prefs';

if(!window.matchMedia){
	window.matchMedia = (q)=>({ matches: false, media: q, onchange: null, addListener: ()=>{}, removeListener: ()=>{}, addEventListener: ()=>{}, removeEventListener: ()=>{}, dispatchEvent: ()=>false });
}
class FakeResizeObserver {
	constructor(cb){ this.cb = cb; FakeResizeObserver.instances.push(this); }
	observe(el){ this.el = el; }
	disconnect(){ this.disconnected = true; }
	// 回调经统一入口(utils/deferredResizeObserver)延到下一帧执行;这里把那一帧当拍放行
	fire(width){ const raf = global.requestAnimationFrame; global.requestAnimationFrame = (fn)=>{ fn(); return 0; }; try{ this.cb([{ target: this.el, contentRect: { width } }]); }finally{ global.requestAnimationFrame = raf; } }
}
FakeResizeObserver.instances = [];
const SRC = path.resolve(__dirname, '..', '..');
const flush = async ()=>{ await act(async ()=>{ await new Promise((r)=>setTimeout(r, 0)); }); };

function Sections(){
	return [
		<section key="context-policy" id={ADV_SECTION_IDS.context} data-adv-section={ADV_SECTION_IDS.context} data-slot="policy" />,
		<section key="best-of" id={ADV_SECTION_IDS.bestof} data-adv-section={ADV_SECTION_IDS.bestof} data-slot="bestof" />,
		<section key="model-routes" id={ADV_SECTION_IDS.routes} data-adv-section={ADV_SECTION_IDS.routes} data-slot="routes" />,
	];
}

describe('进阶页 · widthBand 纯函数', ()=>{
	test('未量到=空串;三档;滞回只在档界 ±8px 内保持上一档', ()=>{
		expect(widthBand(null, '')).toBe('');
		expect(widthBand(700, '')).toBe('narrow');
		expect(widthBand(900, '')).toBe('medium');
		expect(widthBand(1200, '')).toBe('wide');
		expect(widthBand(ADV_WIDTH_BANDS.wide - 4, 'wide')).toBe('wide');
		expect(widthBand(ADV_WIDTH_BANDS.wide - 4, '')).toBe('medium');
		expect(widthBand(ADV_WIDTH_BANDS.narrow + 4, 'narrow')).toBe('narrow');
		expect(widthBand(ADV_WIDTH_BANDS.narrow + 4, '')).toBe('medium');
		expect(widthBand(ADV_WIDTH_BANDS.wide - 20, 'wide')).toBe('medium');
	});
});

describe('进阶页 · 分类栏 / 宽度档 / 状态 / 搜索(jsdom 渲染)', ()=>{
	let host; const realRO = global.ResizeObserver;
	beforeEach(()=>{ window.localStorage.clear(); FakeResizeObserver.instances = []; host = document.createElement('div'); document.body.appendChild(host); });
	afterEach(()=>{ act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove(); global.ResizeObserver = realRO; window.location.hash = ''; });

	test('无 ResizeObserver:data-adv-w 为空串(交 @media 兜底);分类栏 7 类 + 行动能力 5 个子分类;状态小字 7 枚,各在自己那一类的按钮里', ()=>{
		delete global.ResizeObserver;
		act(()=>{ ReactDOM.render(<AdvancedPane>{Sections()}<div data-slot="agent" /></AdvancedPane>, host); });
		const pane = host.querySelector('[data-advanced-pane="1"]');
		expect(pane.getAttribute('data-adv-w')).toBe('');
		expect(host.querySelector('[data-advanced-nav="1"]')).toBeTruthy();
		expect(host.querySelectorAll('[data-adv-nav]').length).toBe(12);
		expect(host.querySelector('[data-advanced-grid="1"]')).toBeTruthy();
		const pills = host.querySelectorAll('[data-advanced-pills="1"] [data-adv-pill]');
		expect(pills.length).toBe(7);
		pills.forEach((p)=>{ expect(p.getAttribute('data-adv-jump')).toBeTruthy(); expect(p.closest('button[data-adv-nav]').getAttribute('data-adv-nav')).toBe(p.getAttribute('data-adv-jump')); });
	});

	test('🔴 ResizeObserver:1200→wide;0(隐藏孪生)不改;700→narrow;卸载即 disconnect', ()=>{
		global.ResizeObserver = FakeResizeObserver;
		act(()=>{ ReactDOM.render(<AdvancedPane>{Sections()}<div data-slot="agent" /></AdvancedPane>, host); });
		const pane = host.querySelector('[data-advanced-pane="1"]');
		const ro = FakeResizeObserver.instances.find((x)=>x.el === pane);
		expect(ro).toBeTruthy();
		act(()=>{ ro.fire(1200); });
		expect(pane.getAttribute('data-adv-w')).toBe('wide');
		act(()=>{ ro.fire(0); });
		expect(pane.getAttribute('data-adv-w')).toBe('wide');
		act(()=>{ ro.fire(700); });
		expect(pane.getAttribute('data-adv-w')).toBe('narrow');
		act(()=>{ ReactDOM.unmountComponentAtNode(host); });
		expect(ro.disconnected).toBe(true);
	});

	test('🔴 导轨按钮不是链接:点「行动能力」后 location.hash 仍为空,且广播 horosa:adv-open', ()=>{
		delete global.ResizeObserver;
		const seen = [];
		const on = (e)=>seen.push(e.detail && e.detail.id);
		window.addEventListener(ADV_OPEN_EVENT, on);
		act(()=>{ ReactDOM.render(<AdvancedPane>{Sections()}<section id={ADV_SECTION_IDS.agent} data-adv-section={ADV_SECTION_IDS.agent} data-slot="agent" /></AdvancedPane>, host); });
		const btn = host.querySelector(`[data-adv-nav="${ADV_SECTION_IDS.agent}"]`);
		expect(btn.tagName).toBe('BUTTON');
		expect(host.querySelectorAll('[data-advanced-nav="1"] a[href]').length).toBe(0);
		act(()=>{ btn.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
		expect(window.location.hash).toBe('');
		expect(seen).toEqual([ADV_SECTION_IDS.agent]);
		expect(btn.getAttribute('aria-current')).toBe('true');
		// 状态小字同款
		const pill = host.querySelector(`[data-adv-jump="${ADV_SECTION_IDS.routes}"]`);
		act(()=>{ pill.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
		expect(seen).toEqual([ADV_SECTION_IDS.agent, ADV_SECTION_IDS.routes]);
		window.removeEventListener(ADV_OPEN_EVENT, on);
	});

	test('行动能力开或关,分类栏都是 12 项(关着时子分类里的行变灰,不是消失)', async ()=>{
		delete global.ResizeObserver;
		act(()=>{ ReactDOM.render(<AdvancedPane>{Sections()}<div data-slot="agent" /></AdvancedPane>, host); });
		await act(async ()=>{ setAgentEnabled(true); await new Promise((r)=>setTimeout(r, 0)); });
		expect(host.querySelectorAll('[data-adv-nav]').length).toBe(12);
		expect(host.querySelector(`[data-adv-nav="${ADV_SECTION_IDS.agentLedger}"]`)).toBeTruthy();
		await act(async ()=>{ setAgentEnabled(false); await new Promise((r)=>setTimeout(r, 0)); });
		expect(host.querySelectorAll('[data-adv-nav]').length).toBe(12);
		await flush();
	});

	const settle = async ()=>{ await act(async ()=>{ await new Promise((r)=>setTimeout(r, 130)); }); };
	const type = (el, v)=>{ const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; act(()=>{ setter.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); }); };
	function Demo({ value, onReset }){
		return [
			<AdvCard key="context-policy" id={ADV_SECTION_IDS.context} title="对话上下文策略">
				<AdvGroup title="甲组"><AdvRow label="最少保留条数" k="context.preset" data-t="a"><input /></AdvRow><AdvRow label="同参调用去重" data-t="b" changed={value !== 1} onReset={onReset}><input /></AdvRow></AdvGroup>
			</AdvCard>,
			<AdvCard key="best-of" id={ADV_SECTION_IDS.bestof} title="多模型对比"><AdvGroup><AdvRow label="参与模型" data-t="c"><input /></AdvRow></AdvGroup></AdvCard>,
		];
	}
	const offOf = (sel)=>!!host.querySelector(sel).closest('[hidden]');

	test('🔴 搜索:只留命中的行与分类,分类名旁写命中几项;搜分类名整类都在;清掉全部回来;没命中给出口', async ()=>{
		delete global.ResizeObserver;
		act(()=>{ ReactDOM.render(<AdvancedPane>{Demo({ value: 1 })}</AdvancedPane>, host); });
		const box = ()=>host.querySelector('input[data-adv-search="1"]');
		type(box(), '去重'); await settle();
		expect([offOf('[data-t="a"]'), offOf('[data-t="b"]'), offOf('[data-t="c"]')]).toEqual([true, false, true]);
		expect(Array.from(host.querySelectorAll('[data-adv-nav]')).map((b)=>b.getAttribute('data-adv-nav'))).toEqual([ADV_SECTION_IDS.context]);
		expect(host.querySelector(`[data-adv-nav="${ADV_SECTION_IDS.context}"]`).textContent).toContain('1 项');
		type(box(), '多模型对比'); await settle();
		expect([offOf('[data-t="a"]'), offOf('[data-t="c"]')]).toEqual([true, false]);
		type(box(), '绝不会有的设置名'); await settle();
		expect(host.textContent).toContain('没有这个设置');
		const clear = Array.from(host.querySelectorAll('button')).find((b)=>b.textContent.replace(/\s+/g, '') === '清除搜索');
		act(()=>{ clear.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
		await settle();
		expect(box().value).toBe('');
		expect([offOf('[data-t="a"]'), offOf('[data-t="b"]'), offOf('[data-t="c"]')]).toEqual([false, false, false]);
		expect(host.querySelectorAll('[data-adv-nav]').length).toBe(12);
	});

	test('🔴 与默认不同的行才出「恢复默认」;它出现 / 消失都不重建正在输入的控件', ()=>{
		delete global.ResizeObserver;
		const onReset = jest.fn();
		act(()=>{ ReactDOM.render(<AdvancedPane>{Demo({ value: 1, onReset })}</AdvancedPane>, host); });
		expect(host.querySelectorAll('[data-adv-row-reset="1"]').length).toBe(0);
		const input = host.querySelector('[data-t="b"] input');
		act(()=>{ ReactDOM.render(<AdvancedPane>{Demo({ value: 2, onReset })}</AdvancedPane>, host); });
		const btn = host.querySelector('[data-t="b"] [data-adv-row-reset="1"]');
		expect(btn).toBeTruthy();
		expect(host.querySelector('[data-t="b"] input')).toBe(input);
		act(()=>{ btn.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
		expect(onReset).toHaveBeenCalledTimes(1);
	});

	test('🔴 右栏说明:没碰过任何行 = 这一类的说明;移到哪一行换成哪一行(说明文字相同、名字不同的两行也要换)', ()=>{
		delete global.ResizeObserver;
		act(()=>{ ReactDOM.render(<AdvancedPane><AdvCard key="context-policy" id={ADV_SECTION_IDS.context} title="甲类" about={{ label: '总述', help: '这一类是做什么的' }}><AdvGroup><AdvRow k="same" label="第一行" help="同一句说明" data-t="a"><input /></AdvRow><AdvRow k="same" label="第二行" help="同一句说明" data-t="b"><input /></AdvRow></AdvGroup></AdvCard></AdvancedPane>, host); });
		const texts = ()=>Array.from(host.querySelectorAll('section *')).filter((n)=>!n.children.length).map((n)=>n.textContent);
		expect(texts()).toContain('这一类是做什么的');
		const over = (sel)=>act(()=>{ host.querySelector(sel).dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); });
		over('[data-t="a"]');
		expect(texts()).not.toContain('这一类是做什么的');
		expect(texts().filter((t)=>t === '第一行').length).toBe(2);
		over('[data-t="b"]');
		expect([texts().filter((t)=>t === '第一行').length, texts().filter((t)=>t === '第二行').length]).toEqual([1, 2]);
	});

	test('findScrollParent / jumpToSection:找到 overflow-y:auto 的祖先;目标不存在回 false 不广播', ()=>{
		const sp = document.createElement('div'); sp.style.overflowY = 'auto';
		const inner = document.createElement('div'); sp.appendChild(inner); document.body.appendChild(sp);
		expect(findScrollParent(inner)).toBe(sp);
		expect(findScrollParent(document.createElement('div'))).toBe(null);
		const seen = []; const on = (e)=>seen.push(e.detail.id); window.addEventListener(ADV_OPEN_EVENT, on);
		expect(jumpToSection(sp, 'adv-nope')).toBe(false);
		expect(seen).toEqual([]);
		window.removeEventListener(ADV_OPEN_EVENT, on); sp.remove();
	});
});

describe('进阶页 · LESS 源码哨兵', ()=>{
	const less = fs.readFileSync(path.join(SRC, 'components/aianalysis/chat/advanced.less'), 'utf8');
	test('🔴 含 / 的 grid 值必须 ~"…" 转义(LESS 把 1 / -1 当除法,实测整宽卡挤进第三列)', ()=>{
		const lines = less.split('\n').filter((l)=>/grid-(column|row|area)\s*:/.test(l) && !/\/\//.test(l.split(':')[0]));
		lines.forEach((l)=>{ if(l.indexOf('/') >= 0){ expect(l).toMatch(/~"[^"]*\/[^"]*"/); } });
	});
	test('🔴 零半像素字号(缩放档逐档取整不一致=版面抖动)', ()=>{
		expect(less).not.toMatch(/font-size:\s*\d+\.5px/);
	});
	test('宽度档由属性选择器驱动,@media 只做兜底', ()=>{
		expect(less).toContain(".pane[data-adv-w='narrow'] .layout");
		expect(less).toContain(".pane[data-adv-w='wide'] .split");
		expect(less).toContain('@media (max-width: 1180px)');
	});
});
