// 空闲预热队列调度语义:顺序执行/失败跳过/交互让路/kill-switch/幂等启动。
import {
	startIdleWarmQueue,
	registerIdleWarmTask,
	scheduleDataWarmGroup,
	__resetIdleWarmQueue,
	__idleWarmStats,
} from '../idleWarmQueue';

// jsdom 无 requestIdleCallback → 走 setTimeout 降级路径,fake timers 可完全驱动。
jest.useFakeTimers();

async function flushAll(){
	// setTimeout 链与 promise 微任务交替推进:每步 advance 后必须让出微任务档,
	// 任务的 .finally(→scheduleIdle) 才有机会登记下一个 timer。
	for(let i = 0; i < 60; i += 1){
		jest.advanceTimersByTime(1000);
		// eslint-disable-next-line no-await-in-loop
		await Promise.resolve();
		// eslint-disable-next-line no-await-in-loop
		await Promise.resolve();
	}
}

beforeEach(()=>{
	__resetIdleWarmQueue();
	window.localStorage.removeItem('horosa.perf.idleWarmQueue');
});

describe('idleWarmQueue', ()=>{
	it('顺序执行全部任务;单个失败静默跳过不断链', async ()=>{
		const ran = [];
		const tasks = [
			{ name: 'a', task: ()=>{ ran.push('a'); return Promise.resolve(); } },
			{ name: 'boom', task: ()=>{ ran.push('boom'); return Promise.reject(new Error('x')); } },
			{ name: 'b', task: ()=>{ ran.push('b'); return Promise.resolve(); } },
		];
		startIdleWarmQueue({ initialDelayMs: 10, __tasksOverride: tasks });
		await flushAll();
		await Promise.resolve();
		await flushAll();
		expect(ran).toEqual(['a', 'boom', 'b']);
	});

	it('kill-switch:horosa.perf.idleWarmQueue=0 时整队列不启动', async ()=>{
		window.localStorage.setItem('horosa.perf.idleWarmQueue', '0');
		const ran = [];
		startIdleWarmQueue({ initialDelayMs: 10, __tasksOverride: [
			{ name: 'a', task: ()=>{ ran.push('a'); return Promise.resolve(); } },
		] });
		await flushAll();
		expect(ran).toEqual([]);
		expect(__idleWarmStats().started).toBe(false);
	});

	it('幂等:重复 start 不叠加队列', async ()=>{
		const ran = [];
		const mk = (n)=>({ name: n, task: ()=>{ ran.push(n); return Promise.resolve(); } });
		startIdleWarmQueue({ initialDelayMs: 10, __tasksOverride: [mk('x')] });
		startIdleWarmQueue({ initialDelayMs: 10, __tasksOverride: [mk('y')] });
		await flushAll();
		await Promise.resolve();
		await flushAll();
		expect(ran).toEqual(['x']);
	});

	it('交互让路:pointerdown 后 4s 静默期内不执行,期满续跑', async ()=>{
		const ran = [];
		startIdleWarmQueue({ initialDelayMs: 10, __tasksOverride: [
			{ name: 'a', task: ()=>{ ran.push('a'); return Promise.resolve(); } },
		] });
		// 队列首个任务尚未到点(initialDelay 10ms 未推进),先触发交互
		window.dispatchEvent(new Event('pointerdown'));
		jest.advanceTimersByTime(2000);   // 静默期内(4s)
		expect(ran).toEqual([]);
		await flushAll();                  // 静默期满 + 空闲档到点
		await Promise.resolve();
		await flushAll();
		expect(ran).toEqual(['a']);
	});

	it('registerIdleWarmTask 注册的数据层任务进入统计', ()=>{
		registerIdleWarmTask('sample', ()=>Promise.resolve());
		expect(__idleWarmStats().dataTasks).toBe(1);
		expect(__idleWarmStats().engines).toBeGreaterThanOrEqual(8);
	});
});

// R4-B1:排盘后组式数据预热 —— 注册即执行/新组作废旧组/细闸即时生效/交互让路复用。
describe('scheduleDataWarmGroup', ()=>{
	beforeEach(()=>{
		window.localStorage.removeItem('horosa.perf.dataWarmTasks');
	});

	it('启动后再注册的组会真正执行(泵可重 arm,修复旧快照空转)', async ()=>{
		const ran = [];
		scheduleDataWarmGroup('chart-1', [
			{ name: 'a', task: ()=>{ ran.push('a'); return Promise.resolve(); } },
			{ name: 'b', task: ()=>{ ran.push('b'); return Promise.resolve(); } },
		]);
		await flushAll();
		await Promise.resolve();
		await flushAll();
		expect(ran).toEqual(['a', 'b']);
		// 组耗尽泵停后,新组再来仍会执行(重 arm)
		scheduleDataWarmGroup('chart-2', [
			{ name: 'c', task: ()=>{ ran.push('c'); return Promise.resolve(); } },
		]);
		await flushAll();
		await Promise.resolve();
		await flushAll();
		expect(ran).toEqual(['a', 'b', 'c']);
	});

	it('新盘作废旧组:旧 generation 的未执行任务被丢弃', async ()=>{
		const ran = [];
		const slow = { name: 'old-1', task: ()=>{ ran.push('old-1'); return Promise.resolve(); } };
		const stale = { name: 'old-2', task: ()=>{ ran.push('old-2'); return Promise.resolve(); } };
		scheduleDataWarmGroup('chart-old', [slow, stale]);
		// 泵还没到点(2s 起步延迟未推进)就换盘 → 旧组两条都不该跑
		scheduleDataWarmGroup('chart-new', [
			{ name: 'new-1', task: ()=>{ ran.push('new-1'); return Promise.resolve(); } },
		]);
		await flushAll();
		await Promise.resolve();
		await flushAll();
		expect(ran).toEqual(['new-1']);
	});

	it('细闸 horosa.perf.dataWarmTasks=0:调度即拒绝,零执行', async ()=>{
		window.localStorage.setItem('horosa.perf.dataWarmTasks', '0');
		const ran = [];
		scheduleDataWarmGroup('chart-1', [
			{ name: 'a', task: ()=>{ ran.push('a'); return Promise.resolve(); } },
		]);
		await flushAll();
		expect(ran).toEqual([]);
		expect(__idleWarmStats().dataPumpRunning).toBe(false);
		window.localStorage.removeItem('horosa.perf.dataWarmTasks');
	});

	it('总闸 horosa.perf.idleWarmQueue=0 连组式预热一起关', async ()=>{
		window.localStorage.setItem('horosa.perf.idleWarmQueue', '0');
		const ran = [];
		scheduleDataWarmGroup('chart-1', [
			{ name: 'a', task: ()=>{ ran.push('a'); return Promise.resolve(); } },
		]);
		await flushAll();
		expect(ran).toEqual([]);
		window.localStorage.removeItem('horosa.perf.idleWarmQueue');
	});

	it('任务失败静默,组内后续任务继续', async ()=>{
		const ran = [];
		scheduleDataWarmGroup('chart-1', [
			{ name: 'boom', task: ()=>{ ran.push('boom'); return Promise.reject(new Error('x')); } },
			{ name: 'b', task: ()=>{ ran.push('b'); return Promise.resolve(); } },
		]);
		await flushAll();
		await Promise.resolve();
		await flushAll();
		expect(ran).toEqual(['boom', 'b']);
	});

	it('主限天球排进开机后的空闲预热,且等首张盘画完;星运页自己那一次也等', ()=>{
		const fs = require('fs'), path = require('path'), read = (f)=>fs.readFileSync(path.resolve(__dirname, '../../', f), 'utf8');
		expect(read('utils/idleWarmQueue.js')).toMatch(/navKey: 'direction', load: \(\) => afterFirstChart\(\)\.then\(\(\) => import\([^)]*astro3d\/AstroPDSphere'\)\)/);
		const page = require('./helpers/sourceSet').readSource(path.resolve(__dirname, '../../components/direction/AstroDirectMain.js'));
		expect(page).toMatch(/afterFirstChart\(\)\.then\(\(\)=>\{ if\(!left\)\{ cancelWarm = idleWarm\(AstroPDSphere/);
		expect(page).not.toMatch(/^import AstroPDSphere from/m);
	});

	it("算得久的数据任务:用户动手就停下(交回 'later'),歇下来接着算;换了盘不再接", async ()=>{
		const ran = [];
		let stops = 0;
		const long = (stale)=>{ ran.push('long'); if(!stops){ stops += 1; window.dispatchEvent(new Event('keydown')); return Promise.resolve(stale() ? 'later' : 'no'); } return Promise.resolve(stale() ? 'later' : undefined); };
		scheduleDataWarmGroup('盘一', [{ name: 'long', task: long }, { name: 'next', task: ()=>{ ran.push('next'); return Promise.resolve(); } }]);
		await flushAll();
		expect(ran).toEqual(['long', 'long', 'next']);
		// 停在半路时换了盘:旧盘那一条不再接着跑
		ran.length = 0; stops = 0;
		scheduleDataWarmGroup('盘二', [{ name: 'long', task: ()=>{ ran.push('旧'); scheduleDataWarmGroup('盘三', [{ name: 'n', task: ()=>{ ran.push('新'); return Promise.resolve(); } }]); return Promise.resolve('later'); } }]);
		await flushAll();
		expect(ran).toEqual(['旧', '新']);
	});
});
