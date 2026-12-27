// 理气各派在缺省参数下都能渲染(进页 / 切流派即是这一态):参数不全的派(compute 返回 available:false)
// 只出提示,不许让整个风水页报错 —— 流派随页保存,一派在缺省态报错 = 之后每次进页都报错。
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import LiqiWorkspace, { SCHOOL_CN, LIQI_UNAVAILABLE_HINT } from '../LiqiWorkspace';
import { mingli } from '../mingli';

global.React = React;   // 左栏「房屋」里的命盘选择窗用经典写法,测试环境没有全局 React

const LIQI = Object.keys(SCHOOL_CN).filter((k) => k !== 'naqi' && k !== 'bagua');

describe('理气各派缺省参数渲染', () => {
	it('流派表非空(防零迭代判绿)', () => {
		expect(LIQI.length).toBeGreaterThanOrEqual(15);
	});
	it.each(LIQI)('%s:缺省参数渲染不抛错', (school) => {
		expect(() => renderToStaticMarkup(<LiqiWorkspace school={school} />)).not.toThrow();
	});
	it('命理派缺省(命主年为空)= 参数不全 → 盘区说缺什么、给一个能点的去处,右栏不出结果', () => {
		expect(mingli({ mingYear: null }).available).toBe(false);
		const out = renderToStaticMarkup(<LiqiWorkspace school="mingli" />);
		expect(LIQI_UNAVAILABLE_HINT.mingli).toMatch(/命主出生年/);   // AI 工具参数不全时回的那句,仍在
		expect(out).toContain('horosa-fengshui-liqi-unavailable');
		expect(out).toContain('先填命主');
		expect(out).toContain('填上命主');
		expect(out).not.toContain('fsd-card');
	});
	it('参数齐全的派不出提示', () => {
		const out = renderToStaticMarkup(<LiqiWorkspace school="bazhai" />);
		expect(out).not.toContain('horosa-fengshui-liqi-unavailable');
	});
});

describe('写给 AI / 存事盘的那份正文', () => {
	const { render } = require('react-dom');
	const { act } = require('react-dom/test-utils');
	const { loadModuleAISnapshot, clearModuleAISnapshot } = require('../../../utils/moduleAiSnapshot');
	const show = (box, school) => act(() => { render(<LiqiWorkspace school={school} />, box); });
	it('🔴 从排得出的一法换到还没排出来的一法:上一法的正文不留着冒充这一法', () => {
		clearModuleAISnapshot('fengshui');
		const box = document.createElement('div');
		document.body.appendChild(box);
		show(box, 'bazhai');
		expect(loadModuleAISnapshot('fengshui').meta.school).toBe('bazhai');
		show(box, 'mingli');
		expect(loadModuleAISnapshot('fengshui')).toBe(null);
		show(box, 'xuankong');
		expect(loadModuleAISnapshot('fengshui').meta.school).toBe('xuankong');
	});
});
