// 统一页签件:收起的页签不跟着父层重渲(次数锁),补齐之后与「每次都跟着重渲」的结果逐字一致;读快照前当场补齐。
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { XQTabs } from '../index';
import { sameTabContent } from '../frozenTabs';
import { QUIET_MS, stalePaneCount, flushStalePanes, __resetStalePanesForTest } from '../../../utils/stalePanes';
import { noteRequestStart, __resetRequestActivityForTest } from '../../../utils/requestActivity';
import { dispatchModuleSnapshotRefresh, prepareModuleSnapshot, MODULE_SNAPSHOT_REFRESH_EVENT, MODULE_SNAPSHOT_PREPARE_EVENT } from '../../../utils/moduleSnapshotRefresh';
import { tagRequestPriority, trackOwnedRequest, PRIORITY_HEADER } from '../../../utils/requestPriority';
import { setDispatch } from '../../../utils/request';

global.React = React;

const FLAG = 'horosa.perf.freezeTabPanes';
let host;
let counts;
let fetched;

// 子页:换盘就「取数」(同步记一笔)、重存快照;与各技法页同一副写法
class Page extends React.Component{
	componentDidMount(){ this.fetch(); this.onRefresh = (e)=>{ if(e.detail.module === this.props.name){ e.detail.snapshotText = `${this.props.name}:${this.props.chart}`; } }; window.addEventListener(MODULE_SNAPSHOT_REFRESH_EVENT, this.onRefresh); }
	componentDidUpdate(prev){ if(prev.chart !== this.props.chart){ this.fetch(); } }
	componentWillUnmount(){ window.removeEventListener(MODULE_SNAPSHOT_REFRESH_EVENT, this.onRefresh); }
	fetch(){ fetched.push([this.props.name, this.props.chart, !!((tagRequestPriority({}, false) || {}).headers || {})[PRIORITY_HEADER]]); }
	render(){ counts[this.props.name] = (counts[this.props.name] || 0) + 1; return <p>{`${this.props.name} ${this.props.chart}`}</p>; }
}

class Host extends React.Component{
	constructor(props){ super(props); this.state = { tab: 'a', chart: 1 }; }
	render(){
		const { chart, tab } = this.state;
		return (
			<XQTabs activeKey={tab} tabPosition="right" onChange={(k)=>this.setState({ tab: k })}>
				<XQTabs.TabPane tab="甲" key="a"><Page name="a" chart={chart} /></XQTabs.TabPane>
				{[<XQTabs.TabPane tab="乙" key="b"><Page name="b" chart={chart} /></XQTabs.TabPane>]}
				<XQTabs.TabPane tab="丙" key="c"><Page name="c" chart={chart} /></XQTabs.TabPane>
			</XQTabs>
		);
	}
}

const mount = (el)=>{ let inst; act(()=>{ ReactDOM.render(React.cloneElement(el, { ref: (r)=>{ inst = r || inst; } }), host); }); return inst; };
const set = (inst, st)=>act(()=>{ inst.setState(st); });
const idle = (ms = QUIET_MS + 400)=>act(()=>{ jest.advanceTimersByTime(ms); });

beforeEach(()=>{
	jest.useFakeTimers();
	host = document.createElement('div'); document.body.appendChild(host);
	counts = {}; fetched = [];
	window.localStorage.removeItem(FLAG);
	__resetStalePanesForTest(); __resetRequestActivityForTest();
});
afterEach(()=>{ act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove(); jest.useRealTimers(); });

const visitAll = (inst)=>{ set(inst, { tab: 'b' }); set(inst, { tab: 'c' }); set(inst, { tab: 'a' }); idle(); counts = {}; fetched = []; };

it('连改五次盘:收起的两页一次都不渲、不取数;空闲后各补一次,取的是最后那张盘,并带后台优先级头', ()=>{
	const inst = mount(<Host />); visitAll(inst);
	for(let i = 2; i <= 6; i += 1){ set(inst, { chart: i }); act(()=>{ jest.advanceTimersByTime(100); }); }
	expect(counts).toEqual({ a: 5 });
	expect(fetched.filter((f)=>f[0] !== 'a')).toEqual([]);
	idle();
	expect(counts).toEqual({ a: 5, b: 1, c: 1 });
	expect(fetched.filter((f)=>f[0] !== 'a')).toEqual([['b', 6, true], ['c', 6, true]]);
	expect(stalePaneCount()).toBe(0);
});

it('替它补的那次还没回来:不接着补(先补别的);这时切过去 →「更新中…」亮到它回来', async ()=>{
	const log = []; const back = [];
	setDispatch((a)=>{ if(a.payload && a.payload.loading !== undefined){ log.push(a.payload.loading); } });
	class Slow extends Page{ fetch(){ super.fetch(); trackOwnedRequest(new Promise((r)=>back.push(r))); } }
	class SlowHost extends React.Component{
		constructor(props){ super(props); this.state = { tab: 'a', chart: 1 }; }
		render(){ const { chart, tab } = this.state; return <XQTabs activeKey={tab}><XQTabs.TabPane tab="甲" key="a"><Page name="a" chart={chart} /></XQTabs.TabPane><XQTabs.TabPane tab="乙" key="b"><Slow name="b" chart={chart} /></XQTabs.TabPane></XQTabs>; }
	}
	const inst = mount(<SlowHost />); set(inst, { tab: 'b' }); set(inst, { tab: 'a' }); idle(); counts = {}; fetched = [];
	expect(log).toEqual([]);   // 用户自己点开、自己走开的那次不归这里管
	back.length = 0;
	set(inst, { chart: 2 }); idle();
	set(inst, { chart: 3 }); idle(1000);
	expect(fetched.filter((f)=>f[0] === 'b')).toEqual([['b', 2, true]]);
	set(inst, { tab: 'b' });
	expect(log).toEqual([true]);
	expect(fetched.filter((f)=>f[0] === 'b').pop()).toEqual(['b', 3, false]);
	back.forEach((go)=>go());
	await act(async ()=>{ await Promise.resolve(); await Promise.resolve(); });
	expect(log).toEqual([true, false]);
	setDispatch(null);
});

it('开关关:收起的页签每次都跟着渲、跟着取数(旧行为)', ()=>{
	window.localStorage.setItem(FLAG, '0');
	const inst = mount(<Host />); visitAll(inst);
	for(let i = 2; i <= 6; i += 1){ set(inst, { chart: i }); }
	expect(counts).toEqual({ a: 5, b: 5, c: 5 });
	expect(fetched.filter((f)=>f[0] === 'b').length).toBe(5);
});

it('补齐之后整块页面(含收起的页签)与旧行为逐字一致', ()=>{
	const run = (flag)=>{
		window.localStorage.setItem(FLAG, flag);
		const inst = mount(<Host />); visitAll(inst);
		set(inst, { chart: 7 }); set(inst, { tab: 'b' }); set(inst, { chart: 9 }); idle();
		const html = host.innerHTML.replace(/rc-tabs-\d+/g, 'id');
		act(()=>{ ReactDOM.unmountComponentAtNode(host); });
		return html;
	};
	const next = run('1');
	expect(next).toContain('a 9'); expect(next).toContain('c 9');
	expect(next).toBe(run('0'));
});

it('改完盘立刻切过去:当场就是最新的盘,不会先闪旧盘', ()=>{
	const inst = mount(<Host />); visitAll(inst);
	set(inst, { chart: 3 }); set(inst, { tab: 'b' });
	expect(host.querySelector('.ant-tabs-tabpane-active').textContent).toBe('b 3');
	expect(fetched.filter((f)=>f[0] === 'b')).toEqual([['b', 3, false]]);
	expect(counts.b).toBe(1);
});

it('只换页签、内容没变:收起的页签一次都不渲,也不登记欠账', ()=>{
	const inst = mount(<Host />); visitAll(inst);
	set(inst, { tab: 'b' }); set(inst, { tab: 'a' });
	expect(counts.c).toBeUndefined();
	expect(stalePaneCount()).toBe(0);
});

it('眼前这页还有请求在途:先不补;回来了再补', ()=>{
	const inst = mount(<Host />); visitAll(inst);
	const done = noteRequestStart({});
	set(inst, { chart: 4 }); idle(1500);
	expect(counts.b).toBeUndefined();
	done(); idle();
	expect(counts.b).toBe(1); expect(counts.c).toBe(1);
});

it('请页面重存快照(挂载 / 导出 / 存案):收起的页签当场补齐,应答的是最新的盘;在点击处理里派发也一样', ()=>{
	const inst = mount(<Host />); visitAll(inst);
	set(inst, { chart: 8 });
	expect(dispatchModuleSnapshotRefresh('b').snapshotText).toBe('b:8');
	set(inst, { chart: 9 });
	let answer = '';
	const btn = document.createElement('div'); host.appendChild(btn);
	const btnHost = document.createElement('div'); document.body.appendChild(btnHost);
	act(()=>{ ReactDOM.render(<button type="button" onClick={()=>{ answer = dispatchModuleSnapshotRefresh('c').snapshotText; }}>读</button>, btnHost); });
	act(()=>{ btnHost.querySelector('button').dispatchEvent(new MouseEvent('click', { bubbles: true })); });
	expect(answer).toBe('c:9');
	act(()=>{ ReactDOM.unmountComponentAtNode(btnHost); }); btnHost.remove(); btn.remove();
});

it('导出前的补算:先把收起的页签补齐、等它们的请求回来,再派发;没有欠账时一拍都不等', async ()=>{
	jest.useRealTimers();
	const inst = mount(<Host />); set(inst, { tab: 'b' }); set(inst, { tab: 'a' }); flushStalePanes();
	const seen = [];
	const on = ()=>{ seen.push(host.textContent.indexOf('b 5') >= 0); };
	window.addEventListener(MODULE_SNAPSHOT_PREPARE_EVENT, on);
	set(inst, { chart: 5 });
	const done = noteRequestStart({ headers: { [PRIORITY_HEADER]: 'prefetch' } });
	const p = prepareModuleSnapshot('b');
	await new Promise((r)=>setTimeout(r, 60));
	expect(seen).toEqual([]);
	done(); await p;
	expect(seen).toEqual([true]);
	prepareModuleSnapshot('b');
	expect(seen).toEqual([true, true]);
	window.removeEventListener(MODULE_SNAPSHOT_PREPARE_EVENT, on);
});

it('非受控(defaultActiveKey)也认得当前页;当前页被撤掉 / 受控值不在页签里时整组照旧渲', ()=>{
	class Free extends React.Component{
		constructor(p){ super(p); this.state = { chart: 1, has: true, key: undefined }; }
		render(){ return (
			<XQTabs defaultActiveKey="a" activeKey={this.state.key} items={[this.state.has ? { key: 'a', label: '甲', children: <Page name="a" chart={this.state.chart} /> } : null, { key: 'b', label: '乙', children: <Page name="b" chart={this.state.chart} /> }].filter(Boolean)} />
		); }
	}
	const inst = mount(<Free />);
	const click = (i)=>act(()=>{ host.querySelectorAll('.ant-tabs-tab')[i].dispatchEvent(new MouseEvent('click', { bubbles: true })); });
	click(1); counts = {};
	set(inst, { chart: 2 });
	expect(counts).toEqual({ b: 1 });
	click(0); counts = {};
	set(inst, { chart: 3 });
	expect(counts).toEqual({ a: 1 });
	set(inst, { has: false }); counts = {};
	set(inst, { chart: 4 }); set(inst, { has: true }); set(inst, { chart: 5 });
	expect(host.querySelector('.ant-tabs-tabpane-active').textContent).toMatch(/5$/);
	set(inst, { key: 'zz' }); counts = {}; set(inst, { chart: 6 });
	expect(counts.b).toBe(1);
});

it('页签套页签:外层收起后里层的欠账也补得到', ()=>{
	class Nest extends React.Component{
		constructor(p){ super(p); this.state = { tab: 'a', in: 'x', chart: 1 }; }
		render(){ const c = this.state.chart; return (
			<XQTabs activeKey={this.state.tab} items={[{ key: 'a', label: '甲', children: <i>{c}</i> }, { key: 'b', label: '乙', children: (
				<XQTabs activeKey={this.state.in} items={['x', 'y'].map((k)=>({ key: k, label: k, children: <Page name={k} chart={c} /> }))} />
			) }]} />
		); }
	}
	const inst = mount(<Nest />);
	set(inst, { tab: 'b' }); set(inst, { in: 'y' }); set(inst, { in: 'x' }); set(inst, { tab: 'a' }); idle();
	set(inst, { chart: 2 });
	act(()=>{ flushStalePanes(); });
	expect(host.textContent).toContain('x 2'); expect(host.textContent).toContain('y 2');
	expect(stalePaneCount()).toBe(0);
});

it('freezePanes={false} 的宿主与会销毁收起页签的宿主:原样', ()=>{
	class Off extends React.Component{
		constructor(p){ super(p); this.state = { tab: 'a', chart: 1 }; }
		render(){ return <XQTabs freezePanes={false} activeKey={this.state.tab} items={['a', 'b'].map((k)=>({ key: k, label: k, children: <Page name={k} chart={this.state.chart} /> }))} />; }
	}
	const inst = mount(<Off />); set(inst, { tab: 'b' }); set(inst, { tab: 'a' }); counts = {};
	set(inst, { chart: 2 });
	expect(counts).toEqual({ a: 1, b: 1 });
});

it('内容是否相同:只要有一处说不准就当不一样', ()=>{
	const f = ()=>{};
	const mk = (p)=>(<div style={{ height: 10 }} data-x="1"><Page name="a" chart={1} on={f} {...p} /></div>);
	expect(sameTabContent(mk(), mk())).toBe(true);
	expect(sameTabContent(mk(), mk({ chart: 2 }))).toBe(false);
	expect(sameTabContent(mk(), mk({ on: ()=>{} }))).toBe(false);
	expect(sameTabContent([1, 'a'], [1, 'a'])).toBe(true);
	expect(sameTabContent(<b key="1" />, <b key="2" />)).toBe(false);
	expect(sameTabContent({ a: 1 }, { a: 1 })).toBe(false);
});
