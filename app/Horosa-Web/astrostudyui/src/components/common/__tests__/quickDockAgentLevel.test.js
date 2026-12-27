// 底栏上各页自己加的动作交给 AI 时分三档:换着看 = 直接执行;别的一律按审批档;会改已存东西的只归本人。
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import fs from 'fs';
import path from 'path';

global.React = React;
jest.mock('umi', ()=>({ ...jest.requireActual('umi'), getDvaApp: ()=>({ _store: { getState: ()=>({ user: {}, astro: {} }), subscribe: ()=>()=>{} } }) }));
jest.mock('../../../utils/dockKeepInView', ()=>({ __esModule: true, ...jest.requireActual('../../../utils/dockKeepInView'), attachDockKeepInView: ()=>()=>{} }));
const QuickDockBar = require('../QuickDockBar').default;
const { listCommands } = require('../../../utils/commands/registry');
const { DENY_NAME_RE } = require('../../../utils/aiTools/pageControls');

const levels = (extras)=>{
	const host = document.createElement('div'); document.body.appendChild(host);
	act(()=>{ ReactDOM.render(<QuickDockBar page="fengshui" kind="bu" hasResult extras={extras} />, host); });
	const out = {};
	listCommands().filter((c)=>/^page\./.test(c.id)).forEach((c)=>{ out[c.id.slice(5)] = c.agent; });
	act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove();
	return out;
};

it('🔴 没认出来的动作缺省走审批,不再直接执行;页面写明的档位优先', ()=>{
	const f = ()=>{};
	const got = levels([{ key: 'update', label: '甲', onClick: f }, { key: 'prevYear', label: '上一年', onClick: f }, { key: 'viewAstro', label: '星盘', onClick: f },
		{ key: 'plan', label: '户型图', agent: 'user', onClick: f }, { key: 'redoGua', label: '再摇一卦', onClick: f }]);
	expect(got).toMatchObject({ update: 'write', prevYear: 'ui', viewAstro: 'ui', plan: 'user', redoGua: 'write' });
});

it('🔴 风水页「存回这一条」会覆盖已存的事盘:只归本人;点控件那条路也点不了', ()=>{
	const src = fs.readFileSync(path.join(__dirname, '../../fengshui/FengShuiMain.js'), 'utf8');
	expect(src).toMatch(/key: 'update', agent: 'user', label: dirty \? '存回这一条'/);
	['存回这一条', '存回书上', '写回'].forEach((n)=>expect(DENY_NAME_RE.test(n)).toBe(true));
	['存为事盘', '另起一套', '户型图'].forEach((n)=>expect(DENY_NAME_RE.test(n)).toBe(false));
});
