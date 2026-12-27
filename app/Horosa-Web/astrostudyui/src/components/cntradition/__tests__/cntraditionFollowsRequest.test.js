/**
 * 「辅助」页已经挂着时,从搜索 / AI 助手点名去某一个子页(currentSubTab 变):要切过去,不停在原来那一页
 */
import React from 'react';
import { render, unmountComponentAtNode } from 'react-dom';
import { act } from 'react-dom/test-utils';

jest.mock('../../gua/GuaSymDesc', ()=>({ __esModule: true, default: ()=>null }));
jest.mock('../../commtools/CuanGong12', ()=>({ __esModule: true, default: ()=>null }));
jest.mock('../../commtools/BaziPithy', ()=>({ __esModule: true, default: ()=>null }));
const CnTraditionMain = require('../CnTraditionMain').default;

test('点名去哪一页就到哪一页;别页的键与 null 不理', ()=>{
	const box = document.createElement('div'); document.body.appendChild(box);
	const sent = [];
	const show = (sub)=>act(()=>{ render(<CnTraditionMain fields={{}} currentSubTab={sub} dispatch={(a)=>sent.push(a)} />, box); });
	const on = ()=>box.querySelector('.ant-tabs-tab-active').textContent;
	show('guasym'); expect(on()).toBe('八卦类象');
	show('pithy'); expect(on()).toBe('八字规则');
	show('cuangong12'); expect(on()).toBe('十二串宫');
	show('Comp'); expect(on()).toBe('十二串宫');
	show(null); expect(on()).toBe('十二串宫');
	expect(sent.filter((a)=>a.type === 'astro/save').map((a)=>a.payload.currentSubTab)).toEqual(['pithy', 'cuangong12']);
	unmountComponentAtNode(box); box.remove();
});
