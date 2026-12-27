// 左栏说明收进标题旁的「?」(XQSideNote)
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { XQSideSection, XQSideNote } from '../index';

let host;
beforeEach(()=>{ host = document.createElement('div'); document.body.appendChild(host); });
afterEach(()=>{ ReactDOM.unmountComponentAtNode(host); host.remove(); });
const draw = (el)=>act(()=>{ ReactDOM.render(el, host); });

describe('XQSideNote', ()=>{
	test('一节里的几段说明并进标题旁一个「?」,点开看到全部最新文字;不铺在控件之间', ()=>{
		const view = (b)=>(<XQSideSection title="流派设置"><XQSideNote>第一段</XQSideNote><div><XQSideNote>{b}</XQSideNote></div></XQSideSection>);
		draw(view('第二段'));
		expect(host.textContent).not.toContain('第一段');
		const btns = host.querySelectorAll('.xq-side-section-header .xq-side-note-btn');
		expect(btns.length).toBe(1);
		draw(view('第二段改过'));
		act(()=>{ btns[0].click(); });
		const items = Array.from(document.querySelectorAll('.xq-side-note-pop .xq-side-note-item')).map((x)=>x.textContent);
		expect(items).toEqual(['第一段', '第二段改过']);
	});

	test('点「?」不会把这一节折叠', ()=>{
		draw(<XQSideSection title="流派设置"><XQSideNote>说明</XQSideNote></XQSideSection>);
		act(()=>{ host.querySelector('.xq-side-note-btn').click(); });
		expect(host.querySelector('.xq-side-section-collapsed')).toBe(null);
	});

	test('没有说明、说明为空、说明卸载后都不出按钮', ()=>{
		draw(<XQSideSection title="甲"><XQSideNote>{''}</XQSideNote></XQSideSection>);
		expect(host.querySelector('.xq-side-note-btn')).toBe(null);
		draw(<XQSideSection title="甲"><XQSideNote>有了</XQSideNote></XQSideSection>);
		expect(host.querySelector('.xq-side-note-btn')).not.toBe(null);
		draw(<XQSideSection title="甲"><span>无</span></XQSideSection>);
		expect(host.querySelector('.xq-side-note-btn')).toBe(null);
	});

	test('不在分节里:原地一颗带字的小按钮', ()=>{
		draw(<XQSideNote>口径说明</XQSideNote>);
		expect(host.textContent).toBe('说明');
	});
});
