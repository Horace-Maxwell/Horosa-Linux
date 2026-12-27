// 占星地图:时间地图按节拍换月(后几个月先取好、没取好就等、不跳月、每月的图与逐月请求的相同);回到这一页参数没变就不重取。
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import DateTime from '../../comp/DateTime';
import request from '../../../utils/request';
import * as snapshot from '../../../utils/acgSnapshot';
import chart from '../../../utils/__tests__/fixtures/acgLondon1990.json';
import AstroAcg, { ACG_PAGE_SETTINGS } from '../AstroAcg';
import { labelMomentOfCivilDateStr } from '../../../utils/civilMoment';
import { createMonthPlay, MONTH_MS } from '../monthPlay';

jest.mock('../../../utils/request', ()=>({ __esModule: true, default: jest.fn() }));
global.React = React;
window.matchMedia = window.matchMedia || (()=>({ matches: false, addListener(){}, removeListener(){}, addEventListener(){}, removeEventListener(){} }));
Object.defineProperty(SVGElement.prototype, 'viewBox', { configurable: true, get(){ return { baseVal: { x: 0, y: 0, width: 900, height: 450 } }; } });

const KEY = 'horosa.perf.acgSteadyMap';
const flush = ()=>act(async ()=>{ for(let i = 0; i < 6; i += 1){ await Promise.resolve(); } });
const f = (value)=>({ value });
const fieldsAt = (lat = '51n30')=>{
	const at = new DateTime(); at.zone = '+01:00'; at.parse('1990-06-22 13:00:00', 'YYYY-MM-DD HH:mm:ss');
	const day = at.clone(); day.hour = 0; day.minute = 0; day.second = 0;
	return { date: f(day), time: f(at), zone: f('+01:00'), lat: f(lat), lon: f('0w08'), gpsLat: f(51.5), gpsLon: f(-0.1333), name: f('甲'), pos: f('伦敦'), ad: f(1) };
};

describe('按节拍换月', ()=>{
	// 假钟:一帧 16 毫秒;取一份要多久由 took 定
	const play = async ({ took, frames, script = {} })=>{
		let t = 0, month = 0, opt = 'a', fn = null, away = false; const shown = [], waits = [], jobs = [];
		const p = createMonthPlay({ clock: ()=>t, frame: (g)=>{ fn = g; return 1; }, unframe: ()=>{ fn = null; }, now: ()=>month, next: (m)=>m + 1, paused: ()=>away, gone: ()=>false,
			paramsOf: (m)=>({ m, opt }), fetch: (q)=>new Promise((res)=>{ jobs.push({ at: t + took(q.m, jobs.length), res, q }); }), show: (m, d)=>{ month = m; shown.push({ t, m, d }); }, waiting: (on)=>waits.push([t, on]) });
		for(let i = 0; i < frames; i += 1){
			t += 16;
			if(script[i]){ script[i]({ set: (v)=>{ opt = v; }, away: (v)=>{ away = v; } }); }
			jobs.filter((j)=>!j.done && j.at <= t).forEach((j)=>{ j.done = true; j.res(j.q); });
			for(let k = 0; k < 4; k += 1){ await Promise.resolve(); }
			if(fn){ const g = fn; g(); }
			for(let k = 0; k < 4; k += 1){ await Promise.resolve(); }
		}
		p.stop();
		return { shown, waits, jobs };
	};
	const gaps = (s)=>s.slice(1).map((x, i)=>x.t - s[i].t);
	it('🔴 取一份要 300~680 毫秒:每 850 毫秒准时换,前后差不到两帧;一月不跳,图就是那一月的', async ()=>{
		const { shown, waits } = await play({ took: (m)=>300 + (m * 137) % 381, frames: 700 });
		expect(shown.length).toBeGreaterThan(11);
		gaps(shown).forEach((g)=>expect(Math.abs(g - MONTH_MS)).toBeLessThanOrEqual(34));
		expect(shown.map((x)=>x.m)).toEqual(shown.map((_, i)=>i + 1));
		shown.forEach((x)=>expect(x.d).toEqual({ m: x.m, opt: 'a' }));
		expect(waits).toEqual([]);
	});
	it('取不赢(每份 1.4 秒):停在这一月等着,取好就换,仍一月不跳;同时只取一份', async ()=>{
		const { shown, waits, jobs } = await play({ took: ()=>1400, frames: 900 });
		expect(shown.map((x)=>x.m)).toEqual(shown.map((_, i)=>i + 1));
		expect(waits.filter((w)=>w[1]).length).toBeGreaterThan(3);
		for(let i = 1; i < jobs.length; i += 1){ expect(jobs[i].at - jobs[i - 1].at).toBeGreaterThanOrEqual(1400); }
	});
	it('途中改了设置:先前取好的不用,之后每一月都是新设置的;切走时停住,回来接着走', async ()=>{
		const { shown } = await play({ took: ()=>200, frames: 700, script: { 200: ({ set })=>set('b'), 300: ({ away })=>away(true), 480: ({ away })=>away(false) } });
		const cut = 201 * 16;
		expect(shown.filter((x)=>x.t < cut).length).toBeGreaterThan(2);
		shown.forEach((x)=>expect(x.d.opt).toBe(x.t < cut ? 'a' : 'b'));
		expect(shown.filter((x)=>x.t > 301 * 16 && x.t < 481 * 16)).toEqual([]);
		expect(shown.map((x)=>x.m)).toEqual(shown.map((_, i)=>i + 1));
	});
});

describe('页面', ()=>{
	let host, page, hook, asked;
	const mount = async (fields = fieldsAt())=>{
		host = document.createElement('div'); document.body.appendChild(host); hook = {};
		await act(async ()=>{ ReactDOM.render(<AstroAcg ref={(c)=>{ if(c){ page = c; } }} hook={hook} fields={fields} />, host); });
		await flush();
	};
	beforeEach(()=>{
		localStorage.clear(); ACG_PAGE_SETTINGS.save({ projection: 'equirect', flatProjection: 'equirect' }); asked = [];
		request.mockImplementation((url, o)=>{ const p = JSON.parse(o.body); asked.push(p); return Promise.resolve({ Result: { ...chart, asked: p } }); });
	});
	afterEach(()=>{ act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove(); jest.restoreAllMocks(); });

	it('🔴 回到这一页:什么都没变就一次不取;改了盘、改了设置、上回没取到,照样重取;关掉开关每次都取', async ()=>{
		await mount();
		const base = asked.length, before = host.innerHTML;
		act(()=>hook.fun()); await flush();
		expect(asked.length).toBe(base);
		expect(host.innerHTML).toBe(before);
		await act(async ()=>{ ReactDOM.render(<AstroAcg ref={(c)=>{ if(c){ page = c; } }} hook={hook} fields={fieldsAt('40n00')} />, host); });
		act(()=>hook.fun()); await flush();
		expect(asked.length).toBe(base + 1);
		expect(page.state.acgData.asked.lat).toBe('40n00');
		act(()=>page.setState({ hsys: 'koch' })); act(()=>hook.fun()); await flush();
		expect(asked.length).toBe(base + 2);
		request.mockImplementationOnce(()=>Promise.resolve(undefined));
		act(()=>page.setState({ hsys: 'whole' })); act(()=>hook.fun()); await flush();
		act(()=>hook.fun()); await flush();
		expect(asked.length).toBe(base + 3);
		expect(page.state.acgData.asked.hsys).toBe('whole');
		localStorage.setItem(KEY, '0');
		act(()=>hook.fun()); await flush();
		expect(asked.length).toBe(base + 4);
	});

	it('🔴 播放的每一月:参数与旧走法逐月请求的一字不差,图、日期、AI 正文同时换;停下再清掉日期都收得干净', async ()=>{
		const run = async (sw)=>{
			localStorage.setItem(KEY, sw);
			let t = 0; const frames = []; let tick = null;
			jest.spyOn(performance, 'now').mockImplementation(()=>t);
			jest.spyOn(window, 'requestAnimationFrame').mockImplementation((g)=>{ frames.push(g); return frames.length; });
			jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(()=>{});
			const every = jest.spyOn(window, 'setInterval').mockImplementation((g)=>{ tick = g; return 1; });
			await mount();
			await act(async ()=>{ page.changeCcg({ ccgDate: labelMomentOfCivilDateStr('2030-01-31') }); }); await flush();
			const seen = []; asked = []; tick = null;
			act(()=>page.toggleCcgPlay()); await flush();
			for(let i = 0; i < 6; i += 1){
				t += MONTH_MS;
				await act(async ()=>{ if(tick){ tick(); } frames.splice(0).forEach((g)=>g(t)); }); await flush();
				seen.push([page.state.ccgDate.format('YYYY-MM-DD'), JSON.stringify(page.state.acgData.asked), page.state.acgLoading, snapshot.buildAcgSectionText()]);
			}
			act(()=>page.changeCcg({ ccgDate: null })); await flush();
			await act(async ()=>{ if(tick){ tick(); } frames.splice(0).forEach((g)=>g(t)); }); await flush();
			const end = [page.state.ccgPlay, !!page._ccgTimer, !!page._monthPlay];
			act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove(); every.mockRestore();
			return { seen, end };
		};
		const a = await run('1'), b = await run('0');
		expect(a.seen.map((x)=>x[0])).toEqual(['2030-02-28', '2030-03-28', '2030-04-28', '2030-05-28', '2030-06-28', '2030-07-28']);
		expect(a.seen).toEqual(b.seen);
		expect(a.end).toEqual([false, false, false]);
		expect(b.end).toEqual([false, false, false]);
	});
});
