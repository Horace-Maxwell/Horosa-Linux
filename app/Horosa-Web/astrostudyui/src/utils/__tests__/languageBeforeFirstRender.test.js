// 开机:存的不是简体时,先换好档再画第一帧(先画简体再换,整页要多画一遍);英文档读字体不与写字交错
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import {
	SCRIPT_HANS, SCRIPT_HANT, UI_EN, SCRIPT_LS_KEY,
	applyScriptMode, bootScriptMode, currentScriptMode, prebootScriptMode, scriptBootPending,
	__resetScriptModeForTest, __setConverterForTest, __setConverterLoaderForTest, __setEnConverterForTest,
} from '../scriptMode';

jest.mock('umi', ()=>({ withRouter: (C)=>C }));
jest.mock('dva', ()=>({ connect: ()=>(C)=>C }));
jest.mock('../../layouts/app', ()=>({ __esModule: true, default: ({ children })=>children }));

const toHant = (s)=>`${s}`.replace(/设/g, '設');
const root = document.documentElement;
const hidden = ()=>root.style.visibility === 'hidden';
let finish;

beforeEach(()=>{
	__resetScriptModeForTest();
	__setConverterForTest(null);
	document.body.innerHTML = '';
	window.localStorage.setItem(SCRIPT_LS_KEY, SCRIPT_HANT);
	__setConverterLoaderForTest(()=>new Promise((done, fail)=>{ finish = { done: ()=>done({ toHant }), fail }; }));
});
afterAll(()=>{
	__resetScriptModeForTest();
	__setConverterForTest(null);
	__setConverterLoaderForTest(null);
	__setEnConverterForTest(null);
	window.localStorage.clear();
});

it('简体:不等、不遮', ()=>{
	window.localStorage.setItem(SCRIPT_LS_KEY, SCRIPT_HANS);
	prebootScriptMode();
	expect(scriptBootPending()).toBe(null);
	expect(hidden()).toBe(false);
});

it('换好之前布局什么也不画;换好后第一帧就是那种语言,画完才露出页面', async ()=>{
	const Layout = require('../../layouts/index').default;
	const seen = [];
	const Page = ()=>{ seen.push(currentScriptMode()); return <p>设置</p>; };
	prebootScriptMode();
	const container = document.body.appendChild(document.createElement('div'));
	act(()=>{ ReactDOM.render(<Layout location={{ pathname: '/' }}><Page /></Layout>, container); });
	expect(container.textContent).toBe('');
	await act(async ()=>{ const wait = scriptBootPending(); finish.done(); await wait; });
	expect(container.textContent).toBe('設置');
	expect(new Set(seen)).toEqual(new Set([SCRIPT_HANT]));
	expect(hidden()).toBe(true);
	await bootScriptMode();
	expect(hidden()).toBe(false);
	expect(scriptBootPending()).toBe(null);
	act(()=>{ ReactDOM.unmountComponentAtNode(container); });
});

it('对照取不到:照常画简体,不留遮罩', async ()=>{
	prebootScriptMode();
	const wait = scriptBootPending();
	finish.fail(new Error('没有这个文件'));
	await wait;
	expect(currentScriptMode()).toBe(SCRIPT_HANS);
	expect(scriptBootPending()).toBe(null);
	expect(hidden()).toBe(false);
});

it('英文:一批字只在开写之前读字体', async ()=>{
	__setEnConverterForTest((s)=>`${s}`.replace(/设置/g, 'Settings'));
	document.body.innerHTML = '<p>设置</p><p>设置</p><p>设置</p>';
	const real = window.getComputedStyle;
	const written = [];
	window.getComputedStyle = (...a)=>{ written.push(document.body.textContent.includes('Settings')); return real.apply(window, a); };
	try{ await applyScriptMode(UI_EN); }finally{ window.getComputedStyle = real; }
	expect(document.body.textContent).toBe('SettingsSettingsSettings');
	expect(written.length).toBeGreaterThan(0);
	expect(written).not.toContain(true);
});
