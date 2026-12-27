/**
 * 竖排页签条底下的「还有 N 项」盖住 22px:被它压住一点的名字整颗藏起、算进 N,不露半截字
 */
import React from 'react';
import { render, unmountComponentAtNode } from 'react-dom';
import { act } from 'react-dom/test-utils';
import { XQTabs } from '../index';

const ROW = 30; const VIEW = 100;
test('半露的那颗藏起并计数;滚到底后末项全出', ()=>{
	const box = document.createElement('div'); document.body.appendChild(box);
	const rect = (top, h)=>({ top, bottom: top + h, height: h, left: 0, right: 80, width: 80 });
	let scroll = 0;
	let up = 0;   // 首项的字行比格子高出几像素
	const spy = jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function(){
		if(this.classList.contains('xq-tab-rail-wrap')){ return rect(0, VIEW); }
		const tab = this.closest && this.closest('.ant-tabs-tab');
		if(tab){ const i = Array.from(tab.parentNode.children).indexOf(tab); return rect(i * ROW - scroll + 6 - (i ? 0 : up), 18 + (i ? 0 : up)); }
		return rect(0, 0);
	});
	const ch = jest.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(function(){ return this.classList.contains('xq-tab-rail-wrap') ? VIEW : 0; });
	const sh = jest.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(function(){ return this.classList.contains('xq-tab-rail-wrap') ? count * ROW : 0; });
	let count = 8;
	act(()=>{ render(<XQTabs tabPosition="right" items={Array.from({ length: 8 }, (_, i)=>({ key: `k${i}`, label: `名目${i}`, children: null }))} />, box); });
	const cut = ()=>Array.from(box.querySelectorAll('.ant-tabs-tab')).map((t)=>(t.hasAttribute('data-cut') ? 1 : 0)).join('');
	const wrap = box.querySelector('.xq-tab-rail-wrap');
	const at = (y)=>{ scroll = y; wrap.scrollTop = y; act(()=>{ wrap.dispatchEvent(new Event('scroll', { bubbles: true })); }); };
	at(0);
	// 四颗在框里,第三颗(66–84)的下沿伸进小条(78–100)
	expect(cut()).toBe('00111111');
	expect(box.querySelector('.xq-tab-rail-more.is-down').textContent).toBe('还有 6 项');
	at(8 * ROW - VIEW);
	expect(cut().slice(-3)).toBe('100');   // 顶上也有一枚小条(0–22):第六颗(16–34)被它压住,一样藏起
	expect(box.querySelector('.xq-tab-rail-more.is-down')).toBeNull();
	expect(cut().split('1').length - 1).toBe(Number(/\d+/.exec(box.querySelector('.xq-tab-rail-more.is-up').textContent)[0]));
	// 停在最顶时,首项的字行比自己的格子高两像素也不算「还有 1 项」(金融页中文档右侧页签的分组名)
	up = 10; at(0);
	expect(cut()).toBe('00111111');
	expect(box.querySelector('.xq-tab-rail-more.is-up')).toBeNull();
	// 全放得下、滚不动:两头都没有小条
	count = 1; at(0);
	expect(cut()).toBe('00000000');
	spy.mockRestore(); ch.mockRestore(); sh.mockRestore();
	unmountComponentAtNode(box); box.remove();
});
