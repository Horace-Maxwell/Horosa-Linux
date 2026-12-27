// 外面(搜索 / AI 助手 / 右键)指到某一门:本页落到那一门;不认识的键不理。
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';

const mockSeen = { technique: '' };
jest.mock('../../kinastro/KinAstroMain', ()=>({ __esModule: true, default: (props)=>{ mockSeen.technique = props.technique; mockSeen.change = props.onTechniqueChange; return null; } }));
// eslint-disable-next-line import/first
import ShuSuanMain from '../ShuSuanMain';

global.React = React;

describe('数算九门的子页', ()=>{
	let host;
	const render = (props)=>act(()=>{ ReactDOM.render(<ShuSuanMain {...props} />, host); });
	beforeEach(()=>{ host = document.createElement('div'); document.body.appendChild(host); });
	afterEach(()=>{ ReactDOM.unmountComponentAtNode(host); host.remove(); });

	test('第一次打开就带着目标 → 直接在那一门;之后再指别的也跟着走', ()=>{
		render({ currentSubTab: 'heluo' });
		expect(mockSeen.technique).toBe('heluo');
		render({ currentSubTab: 'beiji' });
		expect(mockSeen.technique).toBe('beiji');
		render({ currentSubTab: null });
		expect(mockSeen.technique).toBe('beiji');
		render({ currentSubTab: 'shuziming' });
		expect(mockSeen.technique).toBe('beiji');
	});

	test('点右边门名:记住这一门,并报给全站(搜索与 AI 助手读得到)', ()=>{
		const dispatch = jest.fn();
		render({ currentSubTab: 'shaozi', dispatch });
		act(()=>mockSeen.change('chunzi'));
		expect(mockSeen.technique).toBe('chunzi');
		expect(dispatch).toHaveBeenCalledWith({ type: 'astro/save', payload: { currentSubTab: 'chunzi' } });
	});
});
