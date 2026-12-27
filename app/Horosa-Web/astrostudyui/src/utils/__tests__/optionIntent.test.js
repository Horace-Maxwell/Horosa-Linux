// 停在选项上先取结果:空跑只截请求、不碰页面;扫过去的不取;开关关着就什么都不做。
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { XQSelect as Select } from '../../components/xq-ui';
import { warmOption, cancelWarm, dryRun, warmFieldsOption, warmCondOption, warmCond, registerVariantWarmer } from '../optionIntent';

const { Option, OptGroup } = Select;

class Page {
	constructor(){
		this.state = { hsys: 0, n: 1 };
		this.props = { fields: { a: 1 }, dispatch: jest.fn(), onChange: jest.fn() };
		this.saved = []; this.asked = []; this.last = 'x';
		this.change = this.change.bind(this);
		this.params = this.params.bind(this);
	}
	setState(p, cb){ this.state = { ...this.state, ...(typeof p === 'function' ? p(this.state) : p) }; if(cb){ cb(); } }
	params(){ return { ...this.props.fields, hsys: this.state.hsys, n: this.state.n }; }
	persist(v){ this.saved.push(v); this.props.dispatch({ type: 'save' }); }
	ask(p){ this.last = JSON.stringify(p); this.asked.push(p); }
	change(v){ this.setState((s)=>({ hsys: v, n: s.n + 1 }), ()=>{ this.persist(v); this.props.onChange(v); this.ask(this.params()); }); }
}

describe('空跑', ()=>{
	it('截下的请求与真点逐字相同,真实例一样都没动', ()=>{
		const page = new Page();
		let ghostAsk = null;
		dryRun(page, 'change', [5], { persist(){}, ask(p){ ghostAsk = p; } });
		expect(page.state).toEqual({ hsys: 0, n: 1 });
		expect(page.saved).toEqual([]);
		expect(page.asked).toEqual([]);
		expect(page.last).toBe('x');
		expect(page.props.dispatch).not.toHaveBeenCalled();
		expect(page.props.onChange).not.toHaveBeenCalled();
		page.change(5);
		expect(JSON.stringify(ghostAsk)).toBe(JSON.stringify(page.asked[0]));
	});
	it('没换掉的取数方法写也只写在替身上', ()=>{
		const page = new Page();
		dryRun(page, 'change', [7], { ask(p){ this.last = JSON.stringify(p); } });
		expect(page.last).toBe('x');
		expect(page.props.dispatch).not.toHaveBeenCalled();
	});
});

describe('停留才取', ()=>{
	beforeEach(()=>{ jest.useFakeTimers(); window.localStorage.removeItem('horosa.perf.optionIntent'); });
	afterEach(()=>{ cancelWarm(); jest.useRealTimers(); window.localStorage.removeItem('horosa.perf.optionIntent'); });
	it('扫过几项只取最后停住的那一项', ()=>{
		const got = [];
		warmOption(()=>got.push(1)); jest.advanceTimersByTime(20);
		warmOption(()=>got.push(2)); jest.advanceTimersByTime(20);
		warmOption(()=>got.push(3)); jest.advanceTimersByTime(100);
		expect(got).toEqual([3]);
	});
	it('取不出来不往外抛', ()=>{
		warmOption(()=>{ throw new Error('构不出参数'); });
		expect(()=>jest.advanceTimersByTime(100)).not.toThrow();
	});
	it('开关关着就等点了再取', ()=>{
		window.localStorage.setItem('horosa.perf.optionIntent', '0');
		const run = jest.fn(); warmOption(run); jest.advanceTimersByTime(200);
		expect(run).not.toHaveBeenCalled();
	});
});

describe('挂到下拉选项上', ()=>{
	it('分组里的也挂上,灰掉的不挂;选项、文字、取值照旧', ()=>{
		const seen = [];
		const kids = [<OptGroup label="甲" key="g"><Option value="a" key="a">子</Option><Option value="b" key="b" disabled>丑</Option></OptGroup>, <Option value="c" key="c">寅</Option>];
		const host = document.createElement('div'); document.body.appendChild(host);
		act(()=>{ ReactDOM.render(<Select open value="c" virtual={false} onIntent={(v)=>seen.push(v)}>{kids}</Select>, host); });
		const rows = [...document.querySelectorAll('.ant-select-item-option')];
		expect(rows.map((r)=>r.textContent)).toEqual(['子', '丑', '寅']);
		act(()=>{ rows.forEach((r)=>Simulate.mouseEnter(r)); });
		expect(seen).toEqual(['a', 'c']);
		act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove();
	});
	it('写成 options 的也一样', ()=>{
		const seen = [];
		const host = document.createElement('div'); document.body.appendChild(host);
		act(()=>{ ReactDOM.render(<Select open value="c" virtual={false} onIntent={(v)=>seen.push(v)} options={[{ label: '甲', options: [{ value: 'a', label: '子' }, { value: 'b', label: '丑', disabled: true }] }, { value: 'c', label: '寅' }]} />, host); });
		const rows = [...document.querySelectorAll('.ant-select-item-option')];
		expect(rows.map((r)=>r.textContent)).toEqual(['子', '丑', '寅']);
		act(()=>{ rows.forEach((r)=>Simulate.mouseEnter(r)); });
		expect(seen).toEqual(['a', 'c']);
		act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove();
	});
});

describe('走全局 fields 的页', ()=>{
	beforeEach(()=>jest.useFakeTimers());
	afterEach(()=>{ jest.useRealTimers(); registerVariantWarmer(null); });
	it('截下交给 onFieldsChange 的那几项,并进当前 fields;偏好一笔不写', ()=>{
		const saved = []; const sent = jest.fn(); let got = null;
		class Input { constructor(){ this.state = {}; this.props = { onFieldsChange: sent, fields: {} }; } keeps(){ return true; } pick(v){ if(this.keeps()){ saved.push(v); } this.props.onFieldsChange({ mode: { value: v }, __confirmed: true }); } }
		registerVariantWarmer((change)=>{ got = change({ mode: { value: 1 }, other: { value: 2 } }); });
		warmFieldsOption(new Input(), 'pick', [9], { keeps: ()=>false }); jest.advanceTimersByTime(100);
		expect(got).toEqual({ mode: { value: 9 }, other: { value: 2 } });
		expect(saved).toEqual([]); expect(sent).not.toHaveBeenCalled();
	});
	it('本页自己另取的几份:拿到改好的 fields,原来那份一字不动', ()=>{
		const base = { hsys: { name: ['hsys'], value: 0 }, lat: { value: '39n54' } };
		const own = jest.fn();
		warmCond({ hsys: 3 }, base, own); jest.advanceTimersByTime(100);
		expect(own).toHaveBeenCalledTimes(1);
		expect(own.mock.calls[0][0].hsys.value).toBe(3);
		expect(own.mock.calls[0][0].lat).toBe(base.lat);
		expect(base.hsys.value).toBe(0);
	});
	it('走主页 onChange 的:按主页同一段代码写进 fields', ()=>{
		const sent = jest.fn(); let got = null;
		class Left { constructor(){ this.state = {}; this.props = { onChange: sent }; } pick(v){ this.props.onChange({ hsys: v }); } }
		registerVariantWarmer((change)=>{ got = change({ hsys: { name: ['hsys'], value: 0 }, lat: { value: '30n10' } }); });
		warmCondOption(new Left(), 'pick', [3]); jest.advanceTimersByTime(100);
		expect(got.hsys).toEqual({ name: ['hsys'], value: 3 });
		expect(sent).not.toHaveBeenCalled();
	});
});
