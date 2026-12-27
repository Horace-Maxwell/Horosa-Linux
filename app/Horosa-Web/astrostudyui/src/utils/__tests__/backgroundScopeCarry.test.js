// 收起的页签在后台补算:推迟一拍的取数、取完再取的后两段都仍算后台;后台请求不点亮「更新中…」,也不把眼前这页点亮的灭掉。
import fs from 'fs';
import path from 'path';
import request, { setDispatch } from '../request';
import { keepRequestScope, runInBackgroundScope, isInBackgroundScope, ownedRequestsInFlight, onOwnedIdle } from '../requestPriority';

global.React = require('react');
const flush = (ms = 0)=>new Promise((r)=>setTimeout(r, ms));
const realFetch = global.fetch;

describe('后台判定带过推迟与等待', ()=>{
	test('捕获时是后台 → 之后执行仍是后台;捕获时是前台 → 原样返回', async ()=>{
		const seen = [];
		const fn = (tag)=>seen.push([tag, isInBackgroundScope()]);
		runInBackgroundScope(()=>{ setTimeout(keepRequestScope(()=>fn('推迟')), 0); setTimeout(()=>fn('裸推迟'), 0); });
		expect(keepRequestScope(fn)).toBe(fn);
		await flush(5);
		expect(seen).toEqual([['推迟', true], ['裸推迟', false]]);
		expect(isInBackgroundScope()).toBe(false);
	});

	test('全站组件里推迟一拍的 this.load 都带判定', ()=>{
		const bare = [];
		const walk = (dir)=>fs.readdirSync(dir, { withFileTypes: true }).forEach((e)=>{
			const p = path.join(dir, e.name);
			if(e.isDirectory()){ if(e.name !== '__tests__'){ walk(p); } return; }
			if(/\.js$/.test(e.name) && /setTimeout\(\s*this\.load\s*,/.test(fs.readFileSync(p, 'utf8'))){ bare.push(e.name); }
		});
		walk(path.resolve(__dirname, '../../components'));
		expect(bare).toEqual([]);
	});
});

describe('「更新中…」只跟眼前这页走', ()=>{
	let log;
	beforeEach(()=>{
		window.localStorage.clear();
		log = [];
		setDispatch((a)=>{ if(a.payload && a.payload.loading !== undefined){ log.push(a.payload.loading); } });
		global.fetch = jest.fn(async ()=>{ throw new TypeError('Failed to fetch'); });
	});
	afterEach(()=>{ setDispatch(null); global.fetch = realFetch; });
	const url = 'http://127.0.0.1:1/astroextra/relocation';

	test('前台亮一次灭一次;后台不亮不灭;开关关掉 = 后台也照旧亮', async ()=>{
		await request(url, { body: '{"n":1}' });
		expect(log).toEqual([true, false]);
		log.length = 0;
		await runInBackgroundScope(()=>request(url, { body: '{"n":2}' }));
		expect(log).toEqual([]);
		window.localStorage.setItem('horosa.perf.requestPriorityLane', '0');
		await runInBackgroundScope(()=>request(url, { body: '{"n":3}' }));
		expect(log).toEqual([true, false]);
	});
});

describe('替谁补的记在谁名下', ()=>{
	beforeEach(()=>{ window.localStorage.clear(); });
	test('推迟一拍的也算;全部回来叫一次;自带进度提示的(silent)不算要亮的;没有主的不记', async ()=>{
		const url = 'http://127.0.0.1:1/astroextra/harmonic';
		const pane = {}; const quiet = {}; const nobody = {};
		const done = jest.fn();
		const all = [];
		const send = (n, extra)=>{ const r = request(url, { body: `{"o":${n}}`, ...extra }); all.push(r); return r; };
		await new Promise((next)=>{
			runInBackgroundScope(()=>{ setTimeout(keepRequestScope(()=>{ send(1); next(); }), 0); }, pane);
		});
		runInBackgroundScope(()=>{ send(2, { silent: true }); }, quiet);
		runInBackgroundScope(()=>{ send(3); });
		send(4);
		expect([pane, quiet, nobody].map(ownedRequestsInFlight)).toEqual([1, 1, 0]);
		expect(onOwnedIdle(pane, done)).toBe(true);
		expect(onOwnedIdle(quiet, done)).toBe(false);
		await Promise.all(all); await flush();
		expect(done).toHaveBeenCalledTimes(1);
		expect([pane, quiet].map(ownedRequestsInFlight)).toEqual([0, 0]);
	});
});

describe('重置盘在后台补算', ()=>{
	test('三段请求(盘 / 盘面细节 / 古典格局)同一判定:后台补算全算后台,用户点开的全算前台', async ()=>{
		const chart = { params: { birth: '1990-03-15 08:30:00', zone: '+08:00', lat: '39n54', lon: '116e23', hsys: 1, zodiacal: 0 }, chart: { objects: [], houses: [], isDiurnal: true } };
		const sent = [];
		let Lab = null;
		let prio = null;
		jest.isolateModules(()=>{
			jest.doMock('../request', ()=>({ __esModule: true, default: (url, opts)=>{
				sent.push([`${url}`.split('/').pop(), require('../requestPriority').isBackgroundRequest(opts, false)]);
				return Promise.resolve({ Result: { chart: { objects: [], houses: [] } } });
			} }));
			prio = require('../requestPriority');
			Lab = require('../../components/auxchart/AstroRelocationLab').default;
		});
		jest.dontMock('../request');
		const run = async (start)=>{
			sent.length = 0;
			const inst = new Lab({ value: chart, fields: null, height: 600 });
			inst._mounted = true;
			inst.setState = (u, cb)=>{ inst.state = { ...inst.state, ...(typeof u === 'function' ? u(inst.state) : u) }; if(cb){ cb(); } };
			start(inst);
			await flush(30);
			return sent.slice().sort();
		};
		expect(await run((inst)=>prio.runInBackgroundScope(()=>inst.ensureLoaded()))).toEqual([['analysis', true], ['chartdetails', true], ['relocation', true]]);
		expect(await run((inst)=>inst.ensureLoaded())).toEqual([['analysis', false], ['chartdetails', false], ['relocation', false]]);
	});
});
