// 播放时的星历:每段都含着正看的这一刻,任何流速下不作废、不停顿;关掉开关 = 旧取段法;停着与没到上限的流速,取段一个数都不变
import { EphemerisStore, blockPlan, firstPlan, sampleBlock, decodeBlock } from '../ephemeris';
import { SkyEngine } from '../SkyEngine';
import { SkyBallEngine } from '../../../astro3d/skyball/SkyBallEngine';

const KEY = 'horosa.perf.skyPlaySteady';
const JD = 2460000.25;
const b64 = (arr)=>Buffer.from(new Float64Array(arr).buffer).toString('base64');
// 一颗匀速绕圈的「天体」:位置与速度都有准数
const OMEGA = 2 * Math.PI / 27.3;
const truth = (jd)=>[Math.cos(OMEGA * (jd - JD)), Math.sin(OMEGA * (jd - JD)), 0];
const answer = (from, to, step)=>{
	const n = Math.round((to - from) / step) + 1, pos = [];
	for(let i = 0; i < n; i += 1){ const a = OMEGA * (from + i * step - JD); pos.push(Math.cos(a), Math.sin(a), 0, -Math.sin(a) * OMEGA, Math.cos(a) * OMEGA, 0); }
	return { jd0: from, step, n, order: ['Sun'], pos: b64(pos), sidereal: [0, 360], nodes: { jd0: from, step: (to - from), n: 2, rot: b64(new Array(18).fill(0)), gst: b64([0, 0]), dt: b64([0, 0]), eps: b64([0, 0]), mag: b64([0, 0]) } };
};
// 旧写法逐字留在这里当对照
const oldPlan = (jd, rate)=>{
	const r = Math.abs(rate || 0), ahead = Math.max(6, r * 14), back = Math.max(2, r * 2), total = ahead + back;
	const step = total <= 100 ? 0.25 : (total <= 1200 ? 1 : 2), from = rate < 0 ? jd - ahead : jd - back;
	return { from, to: from + Math.min(total, step * 1400), step };
};

// 按帧走钟的假服务:一段要等 20 毫秒 + 每格 0.085 毫秒(照真服务量的)
async function play(rate, seconds){
	let clock = 0, asked = 0, aborted = 0, stalled = 0;
	const queue = [], wrong = [];
	const store = new EphemerisStore((from, to, step, signal)=>new Promise((ok)=>{
		asked += 1;
		const it = { at: clock + 20 + (to - from) / step * 0.085, ok: ()=>ok(answer(from, to, step)) };
		if(signal){ signal.addEventListener('abort', ()=>{ aborted += 1; queue.splice(queue.indexOf(it), 1); }); }
		queue.push(it);
	}));
	const settle = async ()=>{ queue.filter((x)=>x.at <= clock).forEach((x)=>{ queue.splice(queue.indexOf(x), 1); x.ok(); }); for(let i = 0; i < 6; i += 1){ await null; } };
	store.ensure(JD, 0); clock = 200; await settle();
	asked = 0;
	let jd = JD, firstMove = null;
	store.ensure(jd, rate);
	for(let k = 0; k < seconds * 60; k += 1){
		clock += 1000 / 60; await settle();
		const next = jd + rate / 60;
		store.ensure(next, rate);
		if(store.find(next)){ jd = next; if(firstMove === null){ firstMove = k; } const p = store.at(jd).bodies.Sun.pos, q = truth(jd); wrong.push(Math.hypot(p[0] - q[0], p[1] - q[1])); }
		else { stalled += 1; }
	}
	return { asked, aborted, stalled, moved: jd - JD, worst: Math.max(...wrong) };
}

afterEach(()=>localStorage.clear());

describe('播放时星历接得上', ()=>{
	const RATES = [1 / 86400, 1 / 24, 1, 7, 30, 365, 365.25];
	it('停着、以及没到上限的流速:取段与旧写法一个数都不差', ()=>{
		[0, ...RATES.slice(0, 5), 100, 175].forEach((r)=>[r, -r].forEach((v)=>expect(blockPlan(JD, v)).toEqual(oldPlan(JD, v))));
	});
	it('到了上限:点距与段长不变,正看的那一刻一定在段里,前面至少留九成', ()=>{
		[180, 365, 365.25, 2000].forEach((r)=>[r, -r].forEach((v)=>{
			const p = blockPlan(JD, v), o = oldPlan(JD, v);
			expect([p.step, Math.round(p.to - p.from)]).toEqual([o.step, Math.round(o.to - o.from)]);
			expect(JD > p.from && JD < p.to).toBe(true);
			expect((v < 0 ? JD - p.from : p.to - JD) / (p.to - p.from)).toBeGreaterThanOrEqual(0.9 - 1e-9);
		}));
	});
	it('🔴 各档流速正着放、倒着放各 20 秒:没有一笔作废,起步之后没有一帧停住', async ()=>{
		for(const r of RATES){
			for(const v of [r, -r]){
				const out = await play(v, 20);
				expect([v, out.aborted]).toEqual([v, 0]);
				expect(out.asked).toBeLessThanOrEqual(8);
				expect(out.stalled).toBeLessThanOrEqual(5);                       // 只有刚按下、一小截还没到的那几帧
				expect(Math.abs(out.moved - v * (20 - out.stalled / 60))).toBeLessThan(1e-3 * Math.max(1, r));
			}
		}
	});
	it('画的位置就是那一刻的真位置:差别只有两天一点的插值那么大', async ()=>{
		const fast = await play(365, 10), paused = Math.max(...[0.3, 1.7, 3.1].map((d)=>{ const b = decodeBlock(answer(JD - 40, JD + 40, 2)), p = sampleBlock(b, JD + d).bodies.Sun.pos, q = truth(JD + d); return Math.hypot(p[0] - q[0], p[1] - q[1]); }));
		expect(fast.worst).toBeLessThan(paused * 2 + 1e-4);
	});
	it('关掉开关:旧取段法原样回来(一秒一年时几乎每帧作废重取)', async ()=>{
		localStorage.setItem(KEY, '0');
		const out = await play(365, 5);
		expect(out.aborted).toBeGreaterThan(100);
		expect(blockPlan(JD, 365, false)).toEqual(oldPlan(JD, 365));
	});
	it('开头那一小截:够走一秒半,只在长段格数很多时才用', ()=>{
		expect(firstPlan(JD, 1)).toEqual(blockPlan(JD, 1));
		[365, -365].forEach((v)=>{ const p = firstPlan(JD, v); expect((p.to - p.from) / p.step).toBeLessThan(300); expect(v > 0 ? p.to - JD : JD - p.from).toBeCloseTo(547.5, 6); });
	});
});

describe('数据到的那一帧', ()=>{
	const sky = (over)=>({ alive: true, scene: {}, rate: 0, last: 5, on: {}, store: { steady: true, failed: null, find: ()=>1 }, status(){}, invalidate(){}, ...over });
	const ball = (over)=>{ const told = []; return { told, alive: true, playing: false, waiting: false, last: 5, store: { steady: true, failed: null, find: ()=>1 }, moment(){}, invalidate(){}, emit: (x)=>told.push(x), ...over }; };
	it('天文馆:正播着就接着走,停着与旧档清掉上一帧的时刻', ()=>{
		const run = (o)=>{ SkyEngine.prototype.dataArrived.call(o); return o.last; };
		expect(run(sky({ rate: 1 }))).toBe(5);
		expect(run(sky({}))).toBe(0);
		expect(run(sky({ rate: 1, scene: null }))).toBe(0);
		expect(run(sky({ rate: 1, store: { steady: false, failed: null, find: ()=>1 } }))).toBe(0);
	});
	it('3D 星盘:正播着就接着走,旁边的字不挤在这一帧', ()=>{
		const run = (o)=>{ SkyBallEngine.prototype.dataArrived.call(o); return [o.last, o.told]; };
		expect(run(ball({ playing: true }))).toEqual([5, ['data']]);
		expect(run(ball({ playing: true, waiting: true }))).toEqual([5, ['data', 'tick']]);
		expect(run(ball({}))).toEqual([0, ['data', 'tick']]);
		expect(run(ball({ playing: true, store: { steady: false, failed: null, find: ()=>1 } }))).toEqual([0, ['data', 'tick']]);
	});
});

describe('播着的时候计算服务停了', ()=>{
	const tick = async ()=>{ for(let i = 0; i < 6; i += 1){ await null; } };
	let clock = 0, spy = null;
	beforeEach(()=>{ clock = 1000; spy = jest.spyOn(performance, 'now').mockImplementation(()=>clock); });
	afterEach(()=>spy.mockRestore());
	// 开头给一段星历,之后一律取不到;服务回来(down = false)又有
	const shop = ()=>{ const s = { asked: 0, down: false }; s.store = new EphemerisStore((from, to, step)=>{ s.asked += 1; return s.down ? Promise.reject(new Error('down')) : Promise.resolve(answer(from, to, step)); }); return s; };
	it('天文馆:一秒半才再试一次,「没取到」一直亮着不闪,服务回来自己接着走', async ()=>{
		const s = shop(), told = [];
		const o = Object.create(SkyEngine.prototype);
		Object.assign(o, { alive: true, awake: true, jd: JD, rate: 30, last: clock, scene: null, view: { width: 100, mount: 'free' }, on: { onStatus: (x)=>told.push(x) }, store: s.store, state: null, lookUp(){}, invalidate(){} });
		s.store.onChange = ()=>o.dataArrived();
		s.store.ensure(JD, 30); await tick();
		s.asked = 0; s.down = true; told.length = 0;
		const run = async (sec)=>{ for(let k = 0; k < sec * 60; k += 1){ clock += 1000 / 60; o.last = clock - 1000 / 60; o.frame(clock); await tick(); } };
		await run(30);
		expect(s.asked).toBeLessThanOrEqual(21);
		expect(told).toEqual(['failed']);
		s.down = false; const at = o.jd;
		await run(3);
		expect(told).toEqual(['failed', 'ready']);
		expect(o.jd).toBeGreaterThan(at + 30);
	});
	it('行星轨迹那一年的星历没取到:也歇一秒半,不一帧发一次', async ()=>{
		const old = global.fetch; let asked = 0;
		global.fetch = ()=>{ asked += 1; return Promise.reject(new Error('down')); };
		try{
			const o = Object.create(SkyEngine.prototype);
			Object.assign(o, { alive: true, jd: JD, rate: 30, layers: { planetTrails: true }, year: null, yearFor: undefined, yearAbort: null, invalidate(){} });
			for(let k = 0; k < 600; k += 1){ clock += 1000 / 60; o.jd += 0.5; o.wantYear(); await tick(); }
			expect(asked).toBeGreaterThan(3);
			expect(asked).toBeLessThanOrEqual(8);
		}finally{ global.fetch = old; }
	});
	it('3D 星盘:接不上就给「点此重试」,一停下来就收起', ()=>{
		const none = { steady: true, failed: { message: 'down' }, find: ()=>1 };
		const ball = (over)=>({ alive: true, playing: true, waiting: true, store: none, moment(){}, invalidate(){}, emit(){}, ...over });
		const failed = (o)=>{ SkyBallEngine.prototype.dataArrived.call(o); return !!o.failed; };
		expect(failed(ball({}))).toBe(true);
		expect(failed(ball({ waiting: false }))).toBe(false);
		expect(failed(ball({ playing: false }))).toBe(false);
		expect(failed(ball({ store: { ...none, failed: null } }))).toBe(false);
	});
	it('停着时(人点了重试)马上就取,不等', async ()=>{
		const s = shop(); s.down = true;
		s.store.ensure(JD, 0); await tick();
		s.store.ensure(JD, 0); await tick();
		expect(s.asked).toBe(2);
		expect(s.store.ensure(JD, 1)).toBeNull();
		s.store.failed = null;
		expect(s.store.ensure(JD, 1)).not.toBeNull();
	});
});
