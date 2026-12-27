// 宿主页切子页签:换页与「记住停在哪页」并成一次渲染(次数锁);两种档位最终状态、派发内容、子页钩子次数一致。
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import fs from 'fs';
import path from 'path';
import { switchSubTab } from '../subTabSwitch';

global.React = React;

const FLAG = 'horosa.perf.tabSwitchBatch';

function run(flag){
	window.localStorage.setItem(FLAG, flag);
	const log = { renders: 0, dispatched: [], shown: [] };
	let inner = null;
	class Inner extends React.Component{
		constructor(p){ super(p); this.state = { currentTab: 'a' }; inner = this; }
		render(){ log.renders += 1; return <b>{`${this.state.currentTab}/${this.props.sub}`}</b>; }
	}
	class Outer extends React.Component{
		constructor(p){ super(p); this.state = { sub: 'a' }; this.dispatch = (a)=>{ log.dispatched.push(a); this.setState({ sub: a.payload.currentSubTab }); }; }
		render(){ return <Inner sub={this.state.sub} dispatch={this.dispatch} />; }
	}
	const host = document.createElement('div');
	act(()=>{ ReactDOM.render(<Outer />, host); });
	log.renders = 0;
	// 不包 act 的批处理:真实场景里 AI 助手 / 搜索直达是在 React 事件之外切的
	switchSubTab(inner, 'b', ()=>{ log.shown.push(host.textContent); });
	const text = host.textContent;
	ReactDOM.unmountComponentAtNode(host);
	window.localStorage.removeItem(FLAG);
	return { ...log, text };
}

it('并批:只渲一次;关 = 旧的两次;其余全同', ()=>{
	const on = run('1'); const off = run('0');
	expect(on.renders).toBe(1);
	expect(off.renders).toBe(2);
	expect(on.text).toBe('b/b');
	expect(off.text).toBe('b/b');
	expect(on.dispatched).toEqual(off.dispatched);
	expect(on.dispatched).toEqual([{ type: 'astro/save', payload: { currentSubTab: 'b' } }]);
	expect(on.shown.length).toBe(1);
	expect(off.shown.length).toBe(1);
});

it('五个宿主页都走这一处', ()=>{
	const root = path.join(__dirname, '..', '..', 'components');
	['auxchart/AuxChartMain.js', 'zeri/ZeriMain.js', 'cnyibu/CnYiBuMain.js', 'calendar/CalendarMain.js', 'cntradition/CnTraditionMain.js'].forEach((f)=>{
		expect(fs.readFileSync(path.join(root, f), 'utf8')).toMatch(/switchSubTab\(this, key/);
	});
});
