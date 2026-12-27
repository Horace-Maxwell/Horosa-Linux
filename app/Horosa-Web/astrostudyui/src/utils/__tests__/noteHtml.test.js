// 别人给的命盘备份里,批注可能夹着能执行的东西;进编辑器前洗掉,字与排版不动。
import React from 'react';
import { render, unmountComponentAtNode } from 'react-dom';
import { act } from 'react-dom/test-utils';
import { cleanNoteHtml } from '../noteHtml';

test.each([
	'<p>note</p><img src="x" onerror="window.__hit = 1">',
	'<p><a href="javascript:alert(1)">点我</a></p>',
	'<p>a</p><script>window.__hit = 1</script>',
	'<iframe srcdoc="<script>parent.__hit = 1</script>"></iframe><p>b</p>',
	'<svg onload="window.__hit = 1"></svg><p>c</p>',
	'<link rel="stylesheet" href="x" onload="window.__hit = 1"><form action="http://e.invalid"><input name="a"></form>',
])('🔴 洗掉能执行的:%s', (html)=>{
	const out = cleanNoteHtml(html);
	expect(/onerror|onload|javascript:|<script|<iframe|<svg|<form|<input|<link/i.test(out)).toBe(false);
});
test('编辑器自己写出来的那些排版一样不少', ()=>{
	const dom = (h)=>{ const d = document.createElement('div'); d.innerHTML = h; return d; };
	['', '一行字', '<h1>标题</h1><p>正文<strong>粗</strong><em>斜</em><u>下划线</u></p><ol><li>一</li></ol><ul><li class="ql-indent-1">二</li></ul>',
		'<p><a href="https://example.org" rel="noopener noreferrer" target="_blank">链接</a></p><p><br></p>', '<p><span style="color: rgb(230, 0, 0);">红字</span></p>',
		'<p><img src="data:image/png;base64,iVBORw0KGgo="></p>'].forEach((h)=>expect(dom(cleanNoteHtml(h)).isEqualNode(dom(h))).toBe(true));
	expect(cleanNoteHtml(null)).toBe('');
});
test('🔴 编辑器收到的就是洗过的那一份', ()=>{
	const RichEditor = require('../../components/RichEditor').default;
	const host = document.createElement('div'); document.body.appendChild(host);
	window.__hit = 0;
	act(()=>{ render(<RichEditor value={'<p>记一笔</p><link rel="x" onload="window.__hit = 1"><img src="x" onerror="window.__hit = 1">'} onChange={()=>{}} />, host); });
	expect(host.innerHTML).toContain('记一笔');
	expect(/onerror|onload/.test(host.innerHTML)).toBe(false);
	expect(window.__hit).toBe(0);
	act(()=>{ unmountComponentAtNode(host); }); host.remove();
});
