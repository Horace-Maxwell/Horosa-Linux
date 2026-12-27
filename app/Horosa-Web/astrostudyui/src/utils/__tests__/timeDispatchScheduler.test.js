// 主盘时间派发调度器 —— fake timers 锁行为。
//   缺省:上一张落定就发最新一份(连点 / 拖动时盘面跟着走),停手 180ms 仍没落定也照发;
//   关 horosa.perf.settlePacing:首发立即 + 窗口内并入 180ms 计时器;再关 leadingDebounce:纯 180ms 防抖。
import {
	scheduleUnconfirmedTimeDispatch,
	cancelPendingTimeDispatch,
	pacedTimeDispatchCount,
	__resetTimeDispatchScheduler,
} from '../timeDispatchScheduler';
import { trackForegroundRequest, foregroundRequestsInFlight, __resetRequestActivityForTest } from '../requestActivity';

const PACING = 'horosa.perf.settlePacing';
let realRaf;

beforeEach(() => {
	jest.useFakeTimers('modern');   // umi-test 的 jest 默认 legacy,setSystemTime 须 modern
	// fake timers 也要接管 Date.now —— 调度器用它算 leading 窗口
	jest.setSystemTime(100000);   // 起点须 >窗口:设 0 会让「now-leadingAt(0)>180」恒假,首发假死
	realRaf = window.requestAnimationFrame;
	window.requestAnimationFrame = (fn)=>setTimeout(fn, 16);   // 一帧 = 16ms(假计时器上走)
	__resetTimeDispatchScheduler();
	__resetRequestActivityForTest();
	window.localStorage.clear();
});
afterEach(() => { window.requestAnimationFrame = realRaf; jest.useRealTimers(); });

const flushMicro = async()=>{ for(let i = 0; i < 8; i += 1){ await Promise.resolve(); } };
// 逐毫秒推进:每毫秒让一轮微任务(promise 落定)跑完,时序与真浏览器同
const advance = async(ms)=>{ for(let i = 0; i < ms; i += 1){ jest.advanceTimersByTime(1); await flushMicro(); } };
// 假后端:每张盘取 cost 毫秒;记下派发时刻与同时在取的张数
const backend = (cost)=>{
	const log = { sent: [], done: [], busy: 0, maxBusy: 0 };
	log.fn = (payload)=>{
		log.sent.push(payload.v);
		log.busy += 1; log.maxBusy = Math.max(log.maxBusy, log.busy);
		return new Promise((resolve)=>{ setTimeout(()=>{ log.busy -= 1; log.done.push(payload.v); resolve(); }, cost); });
	};
	return log;
};

describe('按落定派发(缺省)', () => {
	test('单次操作立即派发、payload 原样', () => {
		const fn = jest.fn(()=>Promise.resolve());
		scheduleUnconfirmedTimeDispatch(fn, { v: 1 });
		expect(fn).toHaveBeenCalledTimes(1);
		expect(fn).toHaveBeenCalledWith({ v: 1 });
	});

	test.each([[60], [100]])('每 %dms 点一次、连点 20 次:盘面跟着走,同时只取一张,最后一张就是最后点的', async(gap) => {
		const b = backend(20);
		for(let i = 1; i <= 20; i += 1){ scheduleUnconfirmedTimeDispatch(b.fn, { v: i }); await advance(gap); }
		await advance(500);
		expect(b.sent[b.sent.length - 1]).toBe(20);
		expect(b.maxBusy).toBe(1);
		expect(b.sent.length).toBeGreaterThanOrEqual(19);   // 旧节奏这里只有 2 次(见下)
		expect(b.sent.slice().sort((x, y)=>x - y)).toEqual(b.sent);
	});

	test('关开关:同样连点 20 次只发 2 次(首尾)—— 证明上一条能红', async() => {
		window.localStorage.setItem(PACING, '0');
		const b = backend(20);
		for(let i = 1; i <= 20; i += 1){ scheduleUnconfirmedTimeDispatch(b.fn, { v: i }); await advance(100); }
		await advance(500);
		expect(b.sent).toEqual([1, 20]);
	});

	test('拖动(每 24ms 一份)遇上慢后端(每张 90ms):同时只取一张,落定一张画一张,末份必发', async() => {
		const b = backend(90);
		for(let i = 1; i <= 60; i += 1){ scheduleUnconfirmedTimeDispatch(b.fn, { v: i }); await advance(24); }
		await advance(600);
		expect(b.maxBusy).toBe(1);
		expect(b.done.length).toBeGreaterThanOrEqual(10);
		expect(b.done[b.done.length - 1]).toBe(60);
	});

	test('本页自己的取数还没回来:先不发下一份,回来后的下一帧才发', async() => {
		const sent = [];
		const fn = (p)=>{ sent.push(p.v); trackForegroundRequest(new Promise((r)=>setTimeout(r, 70))); return Promise.resolve(); };
		scheduleUnconfirmedTimeDispatch(fn, { v: 1 });
		await advance(10);
		scheduleUnconfirmedTimeDispatch(fn, { v: 2 });
		await advance(40);
		expect(sent).toEqual([1]);
		expect(foregroundRequestsInFlight()).toBe(1);
		await advance(60);
		expect(sent).toEqual([1, 2]);
	});

	test('停手 180ms 上一张仍没落定 → 照发最后一份(不比旧节奏晚)', async() => {
		const sent = [];
		const never = (p)=>{ sent.push(p.v); return new Promise(()=>{}); };
		scheduleUnconfirmedTimeDispatch(never, { v: 1 });
		await advance(30);
		scheduleUnconfirmedTimeDispatch(never, { v: 2 });
		await advance(50);
		scheduleUnconfirmedTimeDispatch(never, { v: 3 });
		await advance(179);
		expect(sent).toEqual([1]);
		await advance(2);
		expect(sent).toEqual([1, 3]);
		await advance(3000);
		expect(sent).toEqual([1, 3]);
	});

	test('派发失败 / 抛错都放行下一份', async() => {
		const sent = [];
		const fail = (p)=>{ sent.push(p.v); return Promise.reject(new Error('x')); };
		scheduleUnconfirmedTimeDispatch(fail, { v: 1 });
		scheduleUnconfirmedTimeDispatch(fail, { v: 2 });
		await advance(40);
		expect(sent).toEqual([1, 2]);
		await advance(40);
		expect(()=>scheduleUnconfirmedTimeDispatch(()=>{ throw new Error('sync'); }, { v: 3 })).toThrow('sync');
		scheduleUnconfirmedTimeDispatch(fail, { v: 4 });
		expect(sent).toEqual([1, 2, 4]);
	});

	test('「确定」直发前取消:还没发的那份不再追发', async() => {
		const b = backend(50);
		scheduleUnconfirmedTimeDispatch(b.fn, { v: 1 });
		scheduleUnconfirmedTimeDispatch(b.fn, { v: 2 });
		cancelPendingTimeDispatch();
		await advance(800);
		expect(b.sent).toEqual([1]);
	});

	test('页面在后台(浏览器不出帧)也放行', async() => {
		window.requestAnimationFrame = ()=>0;
		const b = backend(5);
		scheduleUnconfirmedTimeDispatch(b.fn, { v: 1 });
		scheduleUnconfirmedTimeDispatch(b.fn, { v: 2 });
		await advance(140);
		expect(b.sent).toEqual([1, 2]);
	});

	test('接手次数只在按落定派发时计', () => {
		scheduleUnconfirmedTimeDispatch(()=>{}, { v: 1 });
		expect(pacedTimeDispatchCount()).toBe(1);
		window.localStorage.setItem(PACING, '0');
		scheduleUnconfirmedTimeDispatch(()=>{}, { v: 2 });
		expect(pacedTimeDispatchCount()).toBe(1);
	});
});

describe('关 settlePacing = 首发立即 + 180ms 计时器合并', () => {
	beforeEach(() => { window.localStorage.setItem(PACING, '0'); });

	test('首发立即派、payload 原样', () => {
		const fn = jest.fn();
		scheduleUnconfirmedTimeDispatch(fn, { v: 1 });
		expect(fn).toHaveBeenCalledTimes(1);          // 不等计时器
		expect(fn).toHaveBeenCalledWith({ v: 1 });
	});

	test('🔴 连发 5 次:首发立即 + 末发 trailing,共 2 次,且末发是最后的 payload', () => {
		const fn = jest.fn();
		for(let i = 1; i <= 5; i += 1){
			scheduleUnconfirmedTimeDispatch(fn, { v: i });
			jest.advanceTimersByTime(30);             // 30ms 一点,全在 180ms 窗口内
			jest.setSystemTime(Date.now() + 30);
		}
		expect(fn).toHaveBeenCalledTimes(1);          // 此刻只有 leading 那发
		expect(fn.mock.calls[0][0]).toEqual({ v: 1 });
		jest.advanceTimersByTime(180);
		expect(fn).toHaveBeenCalledTimes(2);          // trailing 兜底一发
		expect(fn.mock.calls[1][0]).toEqual({ v: 5 }); // 且是最后一份 payload
	});

	test('窗口过后再点:又是 leading 立发(每个孤立操作都 0ms)', () => {
		const fn = jest.fn();
		scheduleUnconfirmedTimeDispatch(fn, { v: 1 });
		jest.advanceTimersByTime(400);
		jest.setSystemTime(Date.now() + 400);   // 相对推进(绝对值会被起点碾过)
		scheduleUnconfirmedTimeDispatch(fn, { v: 2 });
		expect(fn).toHaveBeenCalledTimes(2);
		expect(fn.mock.calls[1][0]).toEqual({ v: 2 });
	});
});

describe('confirmed 直发前的取消(旧节奏)', () => {
	beforeEach(() => { window.localStorage.setItem(PACING, '0'); });

	test('🔴 cancel 后在途 trailing 不追发(否则「确定」后旧 payload 补一枪)', () => {
		const fn = jest.fn();
		scheduleUnconfirmedTimeDispatch(fn, { v: 1 });   // leading
		jest.setSystemTime(30);
		scheduleUnconfirmedTimeDispatch(fn, { v: 2 });   // 进 trailing
		cancelPendingTimeDispatch();
		jest.advanceTimersByTime(500);
		expect(fn).toHaveBeenCalledTimes(1);             // trailing 已被取消
	});
});

describe('关 leadingDebounce = 纯 180ms 防抖(settlePacing 开着也一样)', () => {
	test('flag=0 时首发也要等 180ms,连发只出最后一份', () => {
		window.localStorage.setItem('horosa.perf.leadingDebounce', '0');
		const fn = jest.fn();
		scheduleUnconfirmedTimeDispatch(fn, { v: 1 });
		expect(fn).not.toHaveBeenCalled();               // 旧行为:不立发
		scheduleUnconfirmedTimeDispatch(fn, { v: 2 });
		jest.advanceTimersByTime(180);
		expect(fn).toHaveBeenCalledTimes(1);
		expect(fn.mock.calls[0][0]).toEqual({ v: 2 });
	});
});
