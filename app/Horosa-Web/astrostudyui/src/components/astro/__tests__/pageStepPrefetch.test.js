// 各页按自己的时间轴预取:真页面 + 真时间条,点步进后预取到的请求体必须与下一下真点发出的逐字相同
// (差一个字节就是白取,而不会取错);只在用户动过本页时间条之后才取;关开关一律不取。
import React from 'react';
import ReactDOM from 'react-dom';
import TestUtils, { act } from 'react-dom/test-utils';

const sent = [];
let mockReply = ()=>({});
jest.mock('../../../utils/request', ()=>({ __esModule: true, default: jest.fn((url, opt)=>{ sent.push({ path: url.replace(/^https?:\/\/[^/]+/, ''), body: opt.body, opt }); return Promise.resolve(mockReply(url, JSON.parse(opt.body))); }) }));
jest.mock('../../../utils/stepPrefetch', ()=>({ ...jest.requireActual('../../../utils/stepPrefetch'), submitStepPrefetch: jest.fn() }));
jest.mock('../AstroDoubleChart', ()=>()=>null);
jest.mock('../AstroChart', ()=>()=>null);
jest.mock('../../../utils/moduleAiSnapshot', ()=>({ ...jest.requireActual('../../../utils/moduleAiSnapshot'), saveModuleAISnapshot: jest.fn(), saveModuleAISnapshotLazy: jest.fn() }));

import { submitStepPrefetch } from '../../../utils/stepPrefetch';
import DateTimeSelector from '../../comp/DateTimeSelector';
import AstroSolarArc from '../AstroSolarArc';
import AstroProfection from '../AstroProfection';
import AstroGivenYear from '../AstroGivenYear';
import AstroSolarReturn from '../AstroSolarReturn';
import AstroLunarReturn from '../AstroLunarReturn';
import AstroPlanetaryArc from '../AstroPlanetaryArc';
import AstroPersianDirected from '../AstroPersianDirected';
import AstroProgressions from '../AstroProgressions';
import AstroVedicProgressions from '../AstroVedicProgressions';

const value = { params: { birth: '1990-01-31 08:30:00', ad: 1, zone: '+05:30', lat: '28n36', lon: '77e12', gpsLat: 28.6, gpsLon: 77.2, hsys: 1, zodiacal: 0, siderealAyanamsa: '', tradition: false }, chart: { objects: [], houses: [] }, aspects: {} };
global.React = React;   // 少数老组件的 JSX 走全局 React
const flush = async ()=>{ await act(async ()=>{ for(let i = 0; i < 12; i += 1){ await Promise.resolve(); } }); };

const PAGES = [
	['太阳弧', AstroSolarArc, '/predict/solararc'], ['小限', AstroProfection, '/predict/profection'],
	['流年', AstroGivenYear, '/predict/givenyear'], ['日返', AstroSolarReturn, '/predict/solarreturn'],
	['月返', AstroLunarReturn, '/predict/lunarreturn'], ['行星弧', AstroPlanetaryArc, '/predict/planetaryarc'],
	['波斯向运', AstroPersianDirected, '/predict/persianchart'],
	['推运', AstroProgressions, '/astroextra/progressions'], ['恒星推运', AstroVedicProgressions, '/astroextra/progressions'],
];

let host;
let hook;
async function open(Page){
	host = document.createElement('div');
	document.body.appendChild(host);
	hook = {};
	let inst;
	await act(async ()=>{ inst = ReactDOM.render(<Page value={value} hook={hook} height={800} planetDisplay={[]} lotsDisplay={[]} chartDisplay={[]} />, host); });
	await flush();
	const bars = TestUtils.scryRenderedComponentsWithType(inst, DateTimeSelector);
	return { inst, bar: bars[bars.length - 1] };
}
const click = async (bar, unit, dir)=>{ await act(async ()=>{ bar.setState({ timeType: unit }); }); await act(async ()=>{ if(dir > 0){ bar.clickPlus(); }else{ bar.clickMinus(); } }); await flush(); };
const tasks = ()=>submitStepPrefetch.mock.calls[submitStepPrefetch.mock.calls.length - 1][0];

window.matchMedia = window.matchMedia || ((query)=>({ matches: false, media: query, addListener(){}, removeListener(){}, addEventListener(){}, removeEventListener(){} }));   // antd 栅格要问断点

beforeEach(()=>{
	window.localStorage.clear(); sent.length = 0; submitStepPrefetch.mockClear();
	mockReply = (url, body)=>(url.indexOf('progressions') >= 0
		? { Result: { ageDays: 1, methods: [{ method: 'secondary', progressedDate: { datetime: `${body.targetDate} ${body.targetTime}` }, positions: [], aspects: [] }] } }
		: { Result: { params: {}, chart: { objects: [], houses: [] }, aspects: {} } });
});
afterEach(()=>{ if(host){ ReactDOM.unmountComponentAtNode(host); host.remove(); host = null; } });

describe.each(PAGES)('%s', (_name, Page, path)=>{
	test('五档 × 两个方向:预取的请求体 = 下一下真点的请求体', async ()=>{
		const { bar } = await open(Page);
		expect(submitStepPrefetch).not.toHaveBeenCalled();   // 进页不取
		const bad = [];
		for(const unit of ['y', 'M', 'd', 'h', 'm']){
			for(const dir of [1, -1]){
				await click(bar, unit, dir);
				const [ahead, back] = tasks();
				expect(ahead.path).toBe(path);
				sent.length = 0;
				const still = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 1000);   // 停手够久
				await act(async ()=>{ await ahead.run(); });
				still.mockRestore();
				const pre = sent.map((r)=>r.path + r.body);
				expect(sent.every((r)=>r.opt.silent === true && r.opt.priority === 'prefetch' && r.opt.retry.retries === 0)).toBe(true);
				sent.length = 0;
				await click(bar, unit, dir);
				// 主盘接口按请求体进内存,预取过的那一刻真点时不再发
				const real = sent.map((r)=>r.path + r.body);
				if(!real.length || !real.every((r)=>pre.indexOf(r) >= 0)){ bad.push(`${unit}${dir}: ${real} ≠ ${pre}`); }
				expect(back.name).toContain(dir > 0 ? '-1' : '+1');
			}
		}
		expect(bad).toEqual([]);
	});

	test('选步长当即备好前后各一步;关开关一律不取', async ()=>{
		const { bar } = await open(Page);
		await click(bar, 'd', 1);
		submitStepPrefetch.mockClear();
		act(()=>{ bar.changeTimeType('M'); });
		expect(tasks().map((t)=>t.name)).toEqual([`${path}+1M`, `${path}-1M`]);
		submitStepPrefetch.mockClear();
		window.localStorage.setItem('horosa.perf.pageStepPrefetch', '0');
		await click(bar, 'd', 1);
		expect(submitStepPrefetch).not.toHaveBeenCalled();
	});
});

test('连着点的时候预取让路:下一步紧跟着来,前一轮的预取不发请求', async ()=>{
	const { bar } = await open(AstroSolarArc);
	await click(bar, 'd', 1);
	const [stale] = tasks();
	await new Promise((r)=>setTimeout(r, 30));
	await click(bar, 'd', 1);
	const [fresh] = tasks();
	sent.length = 0;
	await stale.run();
	expect(sent.length).toBe(0);
	await fresh.run();
	expect(sent.length).toBe(1);
});

test('左栏换了本命时间引起的重算不预取(不挤掉主盘那条轴的预取)', async ()=>{
	const { bar } = await open(AstroSolarArc);
	await click(bar, 'd', 1);
	submitStepPrefetch.mockClear();
	await act(async ()=>{ hook.fun({ ...value, params: { ...value.params, birth: '1991-02-03 04:05:06' } }); });
	await flush();
	expect(submitStepPrefetch).not.toHaveBeenCalled();
});
