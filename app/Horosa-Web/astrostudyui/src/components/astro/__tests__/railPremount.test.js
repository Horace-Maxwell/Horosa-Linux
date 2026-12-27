// 主盘右栏元素多的两页先在后台建好:一次一页、手上有动作就等;没点开过的不跟着换盘重画,点开那一刻是当时的盘;点开后的内容与点开才建的一字不差
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import path from 'path';
import { XQTabs } from '../../xq-ui';
import { createRailPremount, RailPane } from '../railPremount';
import { signalFirstChart, __resetAfterFirstChartForTest } from '../../../utils/afterFirstChart';

const KEY = 'horosa.perf.railPremount';
if(!window.matchMedia){ window.matchMedia = (q)=>({ matches: false, media: q, addListener(){}, removeListener(){}, addEventListener(){}, removeEventListener(){} }); }
let host; let made;
const Heavy = ({ name, chart })=>{ made[name] = (made[name] || 0) + 1; return <ul>{Array.from({ length: 20 }, (_, i)=><li key={i}>{`${name}-${chart}-${i}`}</li>)}</ul>; };
// 与主盘右栏同一种接法
class Page extends React.Component {
	constructor(p){ super(p); this.rail = createRailPremount(['3', '4']); }
	componentDidMount(){ if(this.rail.on && this.props.chart){ this.rail.start(); } }
	componentDidUpdate(){ if(this.rail.on && this.props.chart){ this.rail.start(); } }
	componentWillUnmount(){ this.rail.stop(); }
	pane(k, name){ const make = ()=><Heavy name={name} chart={this.props.chart} />; return this.rail.on ? <RailPane gate={this.rail} id={k} ready={!!this.props.chart}>{make}</RailPane> : make(); }
	render(){
		const on = this.rail.on;
		return (<XQTabs defaultActiveKey="1" onChange={(k)=>this.rail.open(k)}>
			<XQTabs.TabPane tab="信息" key="1"><Heavy name="信息" chart={this.props.chart} /></XQTabs.TabPane>
			<XQTabs.TabPane tab="行星" key="3" forceRender={on}>{this.pane('3', '行星')}</XQTabs.TabPane>
			<XQTabs.TabPane tab="古典" key="4" forceRender={on}>{this.pane('4', '古典')}</XQTabs.TabPane>
		</XQTabs>);
	}
}
const render = (chart)=>act(()=>{ ReactDOM.render(<Page chart={chart} />, host); });
const go = async (ms)=>{ for(let at = 0; at < ms; at += 50){ await act(async ()=>{ jest.advanceTimersByTime(50); for(let i = 0; i < 5; i += 1){ await Promise.resolve(); } }); } };
const tab = (t)=>act(()=>{ Array.from(host.querySelectorAll('.ant-tabs-tab')).find((x)=>x.textContent === t).querySelector('.ant-tabs-tab-btn').dispatchEvent(new MouseEvent('click', { bubbles: true })); });
const shown = ()=>host.querySelector('.ant-tabs-tabpane-active').textContent;

beforeEach(()=>{ jest.useFakeTimers('modern'); window.localStorage.clear(); __resetAfterFirstChartForTest(); made = {}; delete window.requestIdleCallback; host = document.createElement('div'); document.body.appendChild(host); });
afterEach(()=>{ act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove(); jest.useRealTimers(); });

test('🔴 首张盘画完、手停下以后一页一页建;建好的不跟着换盘重画;点开时是当时的盘,只补这一次', async ()=>{
	render('甲');
	await go(50); expect(made).toEqual({ 信息: 1 });
	signalFirstChart();
	window.dispatchEvent(new Event('pointermove'));
	await go(300); expect(made['行星']).toBeUndefined();                    // 手上还在动:不建
	await go(500); expect([made['行星'], made['古典']]).toEqual([1, undefined]);
	await go(500); expect([made['行星'], made['古典']]).toEqual([1, 1]);
	['乙', '丙', '丁'].forEach(render);
	expect(made).toEqual({ 信息: 4, 行星: 1, 古典: 1 });                     // 换三次盘:没点开过的两页一次不画
	tab('行星');
	expect(shown()).toContain('行星-丁-0'); expect(shown()).not.toContain('甲');
	expect(made['行星']).toBe(2);
	render('戊'); expect(shown()).toContain('行星-戊-19');                    // 点开过以后照旧跟着走
});
test('没建好就点开:当场建,之后不再重复建;还没有盘时不建;离开页面后不再动', async ()=>{
	render(''); signalFirstChart(); await go(3000); expect(made['行星']).toBeUndefined();
	render('甲'); tab('行星'); expect(shown()).toContain('行星-甲-0');
	const n = made['行星'];
	await go(4000); expect([made['行星'], made['古典']]).toEqual([n, 1]);
	tab('古典'); expect(shown()).toContain('古典-甲-19'); expect(made['古典']).toBe(1);   // 建好以后页面没变过:原样露出,不重画
	render('乙'); expect(shown()).toContain('古典-乙-19'); expect(made['古典']).toBe(2);
	expect(made['行星']).toBe(n);                                           // 收起的那页先不跟着重画
	await go(4000); expect(made['行星']).toBe(n + 1);                       // 空闲时补齐,只补一次
	act(()=>{ ReactDOM.unmountComponentAtNode(host); }); await go(4000);
	expect(made['行星']).toBe(n + 1);
});
test('🔴 点开后的整块内容与点开才建的一字不差;关掉开关:不点就一直不建', async ()=>{
	const run = async (sw)=>{
		window.localStorage.setItem(KEY, sw); made = {}; __resetAfterFirstChartForTest(); render('甲'); signalFirstChart(); await go(4000);
		const before = made['行星'] || 0, out = [];
		['行星', '古典', '信息', '行星'].forEach((t)=>{ tab(t); out.push(host.querySelector('.ant-tabs-tabpane-active').innerHTML); });
		act(()=>{ ReactDOM.unmountComponentAtNode(host); });
		return { before, out };
	};
	const a = await run('1'), b = await run('0');
	expect([a.before, b.before]).toEqual([1, 0]);
	expect(a.out).toEqual(b.out);
});
test('主盘页接上了:两页走先建好的那条路,只有主页要', ()=>{
	const read = (f)=>require('../../../utils/__tests__/helpers/sourceSet').readSource(path.join(__dirname, f));
	const src = read('../AstroChartMain.js');
	expect(src).toContain("createRailPremount(['3', '4'])");
	['3', '4'].forEach((k)=>expect(src).toMatch(new RegExp(`key="${k}" forceRender=\\{early\\}>\\s*\\{this\\.railPane\\('${k}'`)));
	expect((read('../../../pages/index.js').match(/warmTabs=\{true\}/g) || []).length).toBe(1);
});
