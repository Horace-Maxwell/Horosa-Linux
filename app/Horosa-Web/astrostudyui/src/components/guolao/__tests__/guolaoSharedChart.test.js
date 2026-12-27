// 七政页取盘链:改动那一刻把命盘 / 流年盘 / 判读规则接着取好,正式流程接在途或命中缓存 —— 一次改动规则只请求一次;
// 预取过的下一步规则零请求。页面共用的盘只读(冻住也不出错),开关两档的画面数据、快照与规则请求内容逐字相同。
jest.mock('../../../utils/request', ()=>({ __esModule: true, default: jest.fn() }));
jest.mock('../GuoLaoInput', ()=>()=>null);
jest.mock('../GuoLaoChart', ()=>()=>null);
jest.mock('../GuoLaoMoiraPickWheel', ()=>()=>null);
jest.mock('../GuoLaoMoiraWheel', ()=>{
	const real = jest.requireActual('../GuoLaoMoiraWheel');
	const Wheel = (p)=>{ Wheel.last = p; return null; };
	return { ...real, __esModule: true, default: Wheel };
});
jest.mock('../GuoLaoMoiraPanel', ()=>{
	const real = jest.requireActual('../GuoLaoMoiraPanel');
	const Panel = (p)=>{ Panel.last = p; return null; };
	return { ...real, __esModule: true, default: Panel };
});
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import request from '../../../utils/request';
import * as AstroConst from '../../../constants/AstroConst';
import { clearRequestCache } from '../../../services/_requestCache';
import { fetchGuolaoChartCached, guolaoMem } from '../main/chartCache';
import { guolaoPageChart, applyGuolaoNodeMode } from '../main/aspectsNodeMode';
import { fieldsToParams } from '../main/params';
import { GUOLAO_NODE_MODE_NORTH_RAHU, GUOLAO_NODE_MODE_NORTH_KETU } from '../GuoLaoChartStyle';
import Wheel from '../GuoLaoMoiraWheel';
import Panel from '../GuoLaoMoiraPanel';
import { __resetStepPrefetch } from '../../../utils/stepPrefetch';
import { GL_DIGNITY_RESULT } from './fixtures/guolaoSnapshotInputs';

global.React = React;
const GuoLaoChartMain = require('../GuoLaoChartMain').default;
const FLAGS = ['horosa.perf.guolaoSharedChart', 'horosa.perf.guolaoPrewarmChain'];
const flush = async ()=>{ for(let i = 0; i < 40; i += 1){ await Promise.resolve(); } };
const settle = ()=>act(async ()=>{ await flush(); });

// 每个时刻一张不同的盘(日 / 月 / 交点随时刻走),带升落时刻、盘根相位与点
function chartFor(body){
	const m = Number(`${body.time}`.split(':')[1]) + (body.date.indexOf('1990') === 0 ? 0 : 100);
	const base = JSON.parse(JSON.stringify(GL_DIGNITY_RESULT));
	base.chart.objects.forEach((o, i)=>{ o.lon = (o.lon + m * (i + 1)) % 360; o.ra = o.lon; });
	return {
		...base, chartId: `id${m}`, params: { ...body }, sunRiseTime: '05:12:00',
		aspects: { normalAsp: { [AstroConst.NORTH_NODE]: { Exact: [{ id: AstroConst.SUN, asp: 0, orb: m / 100 }] } } },
		lots: [{ id: 'Pars Fortuna', lon: m }],
	};
}
let moiraBodies;
let chartCalls;
function serve(){
	request.mockImplementation(async (url, opt)=>{
		const body = JSON.parse(opt.body);
		if(url.indexOf('/qizheng/moira') >= 0){
			moiraBodies.push(opt.body);
			return { Result: { patterns: [], godHits: [], echo: `${body.params.time}|${opt.body.length}` } };
		}
		chartCalls.push(body);
		return { Result: chartFor(body) };
	});
}
const DateTime = require('../../comp/DateTime').default;
function fieldsAt(minute, nodeMode){
	const dt = new DateTime().parse(`1990-05-18 12:${minute}:00`, 'YYYY-MM-DD HH:mm:ss');
	dt.setZone('+08:00');
	return {
		date: { value: dt }, time: { value: dt }, zone: { value: '+08:00' }, lon: { value: '118e27' }, lat: { value: '31n38' }, gpsLon: { value: 118.45 }, gpsLat: { value: 31.63 },
		gender: { value: 1 }, ad: { value: 1 }, hsys: { value: 1 }, zodiacal: { value: 0 }, doubingSu28: { value: 0 }, cid: { value: 'rec' },
		name: { value: 'QA' }, pos: { value: '' }, tradition: { value: 0 }, simpleAsp: { value: 0 }, strongRecption: { value: 0 }, virtualPointReceiveAsp: { value: 0 },
		guolaoNodeMode: { value: nodeMode || GUOLAO_NODE_MODE_NORTH_KETU },
	};
}

let host; let inst; let hook;
function show(fields, n){
	act(()=>{ ReactDOM.render(<GuoLaoChartMain ref={(r)=>{ inst = r || inst; }} fields={fields} value={{ chartId: `main${n}`, params: {}, chart: {} }} hook={hook} dispatch={()=>{}} />, host); });
}
// 与模型同序:先预热,主盘回来后换上新 fields 与新主盘
async function change(fields, n){ hook.prewarmRequests(fields); await flush(); show(fields, n); await settle(); }
const setFlags = (v)=>FLAGS.forEach((k)=>window.localStorage.setItem(k, v));
function freezeDeep(o, seen = new Set()){
	if(!o || typeof o !== 'object' || seen.has(o)){ return; }
	seen.add(o); Object.freeze(o); Object.values(o).forEach((v)=>freezeDeep(v, seen));
}

beforeEach(()=>{
	window.localStorage.clear(); moiraBodies = []; chartCalls = []; hook = {};
	guolaoMem.clear(); clearRequestCache(); serve();
	__resetStepPrefetch();
	host = document.createElement('div'); document.body.appendChild(host);
});
afterEach(()=>{ act(()=>{ ReactDOM.unmountComponentAtNode(host); }); host.remove(); });

it('一次改动:命盘、流年盘各一次,规则一次;关 = 规则也是一次,但要等主盘回来才起', async ()=>{
	show(fieldsAt('10'), 0); await settle();
	chartCalls = []; moiraBodies = [];
	hook.prewarmRequests(fieldsAt('14')); await flush();
	expect(chartCalls.map((c)=>c.time)).toEqual(['12:14:00']);   // 流年时刻没变:流年盘已在手
	expect(moiraBodies).toHaveLength(1);                          // 主盘还没回来,规则已经在路上
	show(fieldsAt('14'), 1); await settle();
	expect(chartCalls).toHaveLength(1);
	expect(moiraBodies).toHaveLength(1);
	expect(inst.state.moiraRules.echo.indexOf('12:14:00')).toBe(0);
	setFlags('0'); chartCalls = []; moiraBodies = [];
	hook.prewarmRequests(fieldsAt('18')); await flush();
	expect([chartCalls.length, moiraBodies.length]).toEqual([0, 0]);
	show(fieldsAt('18'), 2); await settle();
	expect([chartCalls.length, moiraBodies.length]).toEqual([1, 1]);
});

it('连着改几下:中间那几次不再往下取规则,只取最后一次的', async ()=>{
	show(fieldsAt('10'), 0); await settle(); moiraBodies = [];
	hook.prewarmRequests(fieldsAt('14')); hook.prewarmRequests(fieldsAt('18')); hook.prewarmRequests(fieldsAt('22'));
	await flush();
	expect(moiraBodies.map((b)=>JSON.parse(b).params.time)).toEqual(['12:22:00']);
});

it('预取过的下一步:真点到那一刻,盘与规则都不再请求', async ()=>{
	show(fieldsAt('10'), 0); await settle();
	const next = fieldsAt('14');
	await inst._guolaoStepPrefetcher(next)[0].run();
	chartCalls = []; moiraBodies = [];
	await change(fieldsAt('14'), 1);
	expect([chartCalls.length, moiraBodies.length]).toEqual([0, 0]);
	expect(inst.state.moiraRules.echo.indexOf('12:14:00')).toBe(0);
});

it('两种罗计口径、来回改时间:画面数据、右栏数据、规则请求内容,开关两档逐字相同', async ()=>{
	const play = async (flag)=>{
		act(()=>{ ReactDOM.unmountComponentAtNode(host); });
		guolaoMem.clear(); clearRequestCache(); moiraBodies = []; hook = {}; setFlags(flag);
		const out = [];
		const snap = ()=>{
			const w = { ...Wheel.last }; const p = { ...Panel.last };
			out.push(JSON.stringify([w.value, w.rootValue, w.transitValue, w.moiraRules, p.value, p.rootValue, p.transitValue, inst.state.chartObj]));
		};
		show(fieldsAt('10'), 0); await settle(); snap();
		await change(fieldsAt('14'), 1); snap();
		await change(fieldsAt('14', GUOLAO_NODE_MODE_NORTH_RAHU), 2); snap();
		await change(fieldsAt('10'), 3); snap();
		await change(fieldsAt('14'), 4); snap();
		return { out, bodies: moiraBodies.slice() };
	};
	// 流年盘取「现在」:两遍之间跨过一秒,参数就差一秒。这一例只比开关两档,把钟停住
	const RealDate = Date; const now = RealDate.now();
	global.Date = class extends RealDate{ constructor(...v){ super(...(v.length ? v : [now])); } static now(){ return now; } };
	let a; let b;
	try{ a = await play('1'); b = await play('0'); }finally{ global.Date = RealDate; }
	expect(a.out).toEqual(b.out);
	expect(a.bodies).toEqual(b.bodies);
	expect(new Set(a.out).size).toBe(3);   // 14 分(北计)与 10 分各出现两次,北罗单独一种
}, 30000);

it('共用的那份冻住也照常跑完(没有人改它);不声明只读的调用方拿到的是自己的一份', async ()=>{
	const params = fieldsToParams(fieldsAt('14'));
	const one = await fetchGuolaoChartCached(params, { shared: true });
	expect(await fetchGuolaoChartCached(params, { shared: true })).toBe(one);
	const own = await fetchGuolaoChartCached(params, {});
	expect(own).not.toBe(one); expect(own).toEqual(one);
	const f = fieldsAt('14');
	const page = guolaoPageChart(one, f, true);
	expect(guolaoPageChart(one, f, true)).toBe(page);
	const plain = applyGuolaoNodeMode(one, f);
	expect(page).toEqual({ ...plain, chart: { ...plain.chart, aspects: plain.aspects, lots: plain.lots } });
	const transit = guolaoPageChart(one, f);
	expect('aspects' in transit.chart).toBe(false);   // 流年盘照旧不挂
	[one, page, transit].forEach((o)=>freezeDeep(o));
	const err = jest.spyOn(console, 'error').mockImplementation(()=>{});
	show(fieldsAt('10'), 0); await settle();
	await change(f, 1);
	expect(inst.state.chartObj).toBe(page);
	window.dispatchEvent(new CustomEvent('horosa:refresh-module-snapshot', { detail: { module: 'guolao' } }));
	expect(err.mock.calls.filter((c)=>`${c[0]}`.indexOf('Warning: [antd') !== 0)).toEqual([]);   // 组件库的弃用提示不算
	err.mockRestore();
});

it('取盘失败:不把失败当成盘留下,同参下一次重新取', async ()=>{
	const params = fieldsToParams(fieldsAt('30'));
	request.mockImplementationOnce(async ()=>({ Result: { err: 'x' } }));
	await fetchGuolaoChartCached(params, { shared: true });
	const n = chartCalls.length;
	const again = await fetchGuolaoChartCached(params, { shared: true });
	expect(chartCalls.length).toBe(n + 1);
	expect(again.chart).toBeTruthy();
});
