// 启动遮罩什么时候撤:服务一起来就撤(不等自己的退避走完),首张盘先画出就先让开;
// 服务没起、端口上是别的程序时照旧盖着;关掉开关 = 只按自己的心跳退避。只数次数与先后,不比快慢。
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';

jest.mock('../../../utils/backendIdentity', ()=>({
	renegotiateLocalServerRoot: jest.fn(()=>Promise.resolve(null)),
	verifyBackendIdentity: jest.fn(()=>Promise.resolve({ ok: false })),
}));
import { renegotiateLocalServerRoot, verifyBackendIdentity } from '../../../utils/backendIdentity';
import StartupGate, { offlineNoticeDelayMs } from '../StartupGate';
import BackendStatusDot from '../BackendStatusDot';
import { __resetBackendBootGateForTest, backendBootReady } from '../../../utils/backendBootGate';
import { signalFirstChart, __resetAfterFirstChartForTest } from '../../../utils/afterFirstChart';
import { isServiceOnline, markServiceOnline } from '../../../utils/serviceStatus';
import { ServerRoot } from '../../../utils/constants';

const FLAG = 'horosa.perf.startupGateFollow';
const flush = async ()=>{ for(let i = 0; i < 12; i += 1){ await Promise.resolve(); } };

describe('启动遮罩跟着就绪门与首张盘撤', ()=>{
	let host; let up; let stranger; let beats; let clock;
	const covered = ()=>!!host.querySelector('[data-horosa-startup-gate]');
	const run = async (ms)=>{ for(let t = 0; t < ms; t += 10){ clock += 10; await act(async ()=>{ jest.advanceTimersByTime(10); await flush(); }); } };
	const mount = async (el)=>{ await act(async ()=>{ ReactDOM.render(el || <StartupGate />, host); await flush(); }); };

	beforeEach(()=>{
		jest.useFakeTimers();
		clock = 1790000000000;
		jest.spyOn(Date, 'now').mockImplementation(()=>clock);
		window.history.replaceState(null, '', `${window.location.pathname}?early=1`);
		__resetBackendBootGateForTest();
		__resetAfterFirstChartForTest();
		window.localStorage.removeItem(FLAG);
		markServiceOnline();
		renegotiateLocalServerRoot.mockClear(); verifyBackendIdentity.mockClear();
		up = false; stranger = false; beats = [];
		global.fetch = jest.fn((url, opts)=>{
			const probe = opts && opts.mode === 'no-cors';
			if(!probe){ beats.push(clock); }
			if(!up){ return Promise.reject(new TypeError('Failed to fetch')); }
			// 端口上是别的程序:就绪门的 no-cors 探活照样「有应答」,带跨域检查的心跳则被浏览器拦下
			if(stranger && !probe){ return Promise.reject(new TypeError('Failed to fetch')); }
			return Promise.resolve({ ok: true, status: 200 });
		});
		host = document.createElement('div');
		document.body.appendChild(host);
	});
	afterEach(()=>{
		ReactDOM.unmountComponentAtNode(host);
		host.remove();
		jest.restoreAllMocks();
		jest.useRealTimers();
		delete global.fetch;
		window.localStorage.removeItem(FLAG);
		window.history.replaceState(null, '', window.location.pathname);
	});

	test('服务在两次退避心跳之间起来:就绪门放行即补一次心跳,遮罩当拍撤掉', async ()=>{
		await mount();
		await run(1900);                                     // 退避心跳:0 / 300 / 900 / 1800,下一次在 3000
		expect(covered()).toBe(true);
		const before = beats.length;
		up = true;
		await run(120);
		expect(covered()).toBe(false);
		expect(beats.length - before).toBe(1);               // 只补一次,不是换成密集轮询
		expect(renegotiateLocalServerRoot).not.toHaveBeenCalled();
		await run(4000);
		expect(beats.length - before).toBe(1);               // 撤掉后不再探
		expect(isServiceOnline()).toBe(true);
	});

	test('关掉开关:同样的时序要等到下一次退避心跳(3000)才撤', async ()=>{
		window.localStorage.setItem(FLAG, '0');
		await mount();
		await run(1900);
		up = true;
		await run(1000);
		expect(covered()).toBe(true);
		await run(200);
		expect(covered()).toBe(false);
	});

	test('服务一直没起:心跳次数、再协商次数与关掉开关时逐次相同(不因就绪门 50 毫秒一探而提前换根)', async ()=>{
		await mount();
		await run(9000);
		const on = beats.map((t)=>t - beats[0]); const onRe = renegotiateLocalServerRoot.mock.calls.length;
		expect(covered()).toBe(true);
		ReactDOM.unmountComponentAtNode(host);
		window.localStorage.setItem(FLAG, '0');
		__resetBackendBootGateForTest(); beats = []; renegotiateLocalServerRoot.mockClear();
		await mount();
		await run(9000);
		expect(on).toEqual(beats.map((t)=>t - beats[0]));
		expect(onRe).toBe(renegotiateLocalServerRoot.mock.calls.length);
	});

	test('端口上应答的不是本应用后端:就绪门放行也不撤遮罩', async ()=>{
		await mount();
		await run(500);
		stranger = true; up = true;
		await run(1500);
		expect(covered()).toBe(true);
	});

	test('首张盘先从缓存画出:遮罩当拍让开,不报在线;服务迟迟不来,到点亮出重连提示;来了提示自己消', async ()=>{
		await mount();
		await run(200);
		await act(async ()=>{ signalFirstChart(); await flush(); });
		expect(covered()).toBe(false);
		expect(isServiceOnline()).toBe(true);
		await run(5600);
		expect(isServiceOnline()).toBe(true);                // 6 秒之内不吓人
		await run(400);
		expect(isServiceOnline()).toBe(false);               // 重启 / 诊断入口在重连提示条上
		up = true;
		await run(200);
		expect(isServiceOnline()).toBe(true);
	});

	test('首张盘先画出、服务随后正常起来:全程不出重连提示', async ()=>{
		await mount();
		await run(150);
		await act(async ()=>{ signalFirstChart(); await flush(); });
		await run(1500);
		up = true;
		await run(100);
		await run(12000);
		expect(isServiceOnline()).toBe(true);
	});

	test('关掉开关:首张盘画出不影响遮罩', async ()=>{
		window.localStorage.setItem(FLAG, '0');
		await mount();
		await run(200);
		await act(async ()=>{ signalFirstChart(); await flush(); });
		expect(covered()).toBe(true);
	});

	test('重连提示的时刻:普通启动 6 秒、更新后首启 15 秒,从壳启动算;页面打开后至少留 3 秒', ()=>{
		expect(offlineNoticeDelayMs(500, false)).toBe(5500);
		expect(offlineNoticeDelayMs(500, true)).toBe(14500);
		expect(offlineNoticeDelayMs(20000, false)).toBe(3000);
	});

	test('就绪门兜底放行不算服务已起', async ()=>{
		__resetBackendBootGateForTest({ giveUpMs: 200 });
		let verdict = null;
		backendBootReady(`${ServerRoot}/heartbeat`).then((v)=>{ verdict = v; });
		await run(400);
		expect(verdict).toBe(false);
	});

	test('状态灯首探等就绪门:服务还没起时不把它报成不可达', async ()=>{
		await mount(<BackendStatusDot />);
		await run(1000);
		expect(verifyBackendIdentity).not.toHaveBeenCalled();
		expect(isServiceOnline()).toBe(true);
		up = true;
		await run(100);
		expect(verifyBackendIdentity).toHaveBeenCalledTimes(1);
	});
});
