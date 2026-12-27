// 日期计算月历:快速改日期时只认最后一次发出的那个月(先发的晚回不覆盖);关掉后回来的不写。
jest.mock('../../../utils/request', ()=>jest.fn());
import { act } from 'react-dom/test-utils';
import ReactDOM from 'react-dom';
import request from '../../../utils/request';
import * as Constants from '../../../utils/constants';
import { useLunarMonth, forgetLunarMonths } from '../DateCalc';
import { civilJdnOfYmd } from '../calc/ymd';

global.React = require('react');

function deferred(){
	let resolve;
	const p = new Promise((r)=>{ resolve = r; });
	return { p, resolve };
}
const ok = (days)=>({ [Constants.ResultKey]: { days, prevDays: [] } });
const wait = (ms)=>act(async ()=>{ await new Promise((r)=>setTimeout(r, ms)); });

let out;
function Probe({ jdn }){ out = useLunarMonth(jdn, '+08:00'); return null; }

let root;
beforeEach(()=>{ forgetLunarMonths(); request.mockReset(); const box = document.createElement('div'); root = { render: (el)=>ReactDOM.render(el, box), unmount: ()=>ReactDOM.unmountComponentAtNode(box) }; });
afterEach(()=>{ act(()=>{ root.unmount(); }); });

describe('日期计算月历只认最后一次', ()=>{
	it('先发的晚回不覆盖后发的', async ()=>{
		const first = deferred(), second = deferred();
		request.mockReturnValueOnce(first.p).mockReturnValueOnce(second.p);
		await act(async ()=>{ root.render(<Probe jdn={civilJdnOfYmd(2026, 10, 19)} />); });
		await wait(160);
		await act(async ()=>{ root.render(<Probe jdn={civilJdnOfYmd(2026, 11, 19)} />); });
		await wait(160);
		expect(request).toHaveBeenCalledTimes(2);
		expect(JSON.parse(request.mock.calls[1][1].body)).toMatchObject({ date: '2026-11-01', zone: '+08:00' });
		await act(async ()=>{ second.resolve(ok(['新'])); });
		await act(async ()=>{ first.resolve(ok(['旧'])); });
		expect(out.days).toEqual(['新']);
	});
	it('换了月份、新的还没回来时不拿上个月的数据顶替', async ()=>{
		request.mockReturnValueOnce(Promise.resolve(ok(['十月']))).mockReturnValueOnce(deferred().p);
		await act(async ()=>{ root.render(<Probe jdn={civilJdnOfYmd(2026, 10, 19)} />); });
		await wait(160);
		expect(out.days).toEqual(['十月']);
		await act(async ()=>{ root.render(<Probe jdn={civilJdnOfYmd(2026, 11, 19)} />); });
		expect(out.days).toEqual([]);
	});
	it('连着换几个月只问头一个和最后停下的那个月;公元前的年份写成负号加四位', async ()=>{
		request.mockReturnValue(deferred().p);
		for(let m = 1; m <= 5; m += 1){ act(()=>{ root.render(<Probe jdn={civilJdnOfYmd(-4, m, 1)} />); }); }
		await wait(160);
		expect(request.mock.calls.map((c)=>JSON.parse(c[1].body).date)).toEqual(['-0004-01-01', '-0004-05-01']);
	});
	it('单改一次当场就问;看过的月份再看不用问', async ()=>{
		request.mockReturnValueOnce(Promise.resolve(ok(['十月'])));
		await act(async ()=>{ root.render(<Probe jdn={civilJdnOfYmd(2026, 10, 19)} />); });
		expect(request).toHaveBeenCalledTimes(1);
		await act(async ()=>{ root.unmount(); });
		await act(async ()=>{ root.render(<Probe jdn={civilJdnOfYmd(2026, 10, 3)} />); });
		expect(request).toHaveBeenCalledTimes(1);
		expect(out.days).toEqual(['十月']);
	});
	it('关掉后回来的不写', async ()=>{
		const d = deferred();
		request.mockReturnValueOnce(d.p);
		await act(async ()=>{ root.render(<Probe jdn={civilJdnOfYmd(2026, 10, 19)} />); });
		await wait(160);
		await act(async ()=>{ root.unmount(); });
		const before = out;
		await act(async ()=>{ d.resolve(ok(['x'])); });
		expect(out).toBe(before);
	});
	it('取不到时说取不到,再试一次会重新问', async ()=>{
		request.mockImplementationOnce(()=>Promise.reject(new Error('取不到'))).mockReturnValueOnce(Promise.resolve(ok(['好'])));
		await act(async ()=>{ root.render(<Probe jdn={civilJdnOfYmd(2026, 10, 19)} />); });
		await wait(160);
		expect(out.failed).toBe(true);
		await act(async ()=>{ out.retry(); });
		await wait(160);
		expect(out.failed).toBe(false);
		expect(out.days).toEqual(['好']);
	});
});
