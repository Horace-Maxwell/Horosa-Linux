// 天文馆 · 星历:向本机计算服务一次要一段取样点,在点之间做三次插值(位置 + 速度),每一帧都落在真实星历上。
// 时刻一律是世界时儒略日。
import { buildKentangEndpoint } from '../../../integrations/kentang/serviceRoot';
import { skyPlaySteadyEnabled } from '../../../utils/perfFlags';

export const BODY_ORDER = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto', 'Ceres', 'Pallas', 'Juno', 'Vesta', 'Node'];

function decode64(text){
	const bin = atob(text);
	const bytes = new Uint8Array(bin.length);
	for(let i = 0; i < bin.length; i += 1){ bytes[i] = bin.charCodeAt(i); }
	return new Float64Array(bytes.buffer);
}

async function post(action, body, signal){
	const r = await fetch(buildKentangEndpoint('planetarium', action), { method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8' }, body: JSON.stringify(body), signal });
	const d = await r.json();
	if(!d || d.err){ throw new Error((d && d.err) || 'planetarium.failed'); }
	return d;
}
export const fetchEphemeris = (from, to, step, signal)=>post('ephem', { from, to, step }, signal);
export const fetchSkyEvents = (params, signal)=>post('events', params, signal);

export function decodeBlock(d){
	const n = d.nodes;
	return {
		jd0: d.jd0, step: d.step, n: d.n, end: d.jd0 + d.step * (d.n - 1), bodies: d.order.length, order: d.order, pos: decode64(d.pos), sidereal: d.sidereal,
		nodes: { jd0: n.jd0, step: n.step, n: n.n, rot: decode64(n.rot), gst: decode64(n.gst), dt: decode64(n.dt), eps: decode64(n.eps), mag: decode64(n.mag) },
	};
}

// 三次埃尔米特插值:位置(与速度)
function hermite(pos, i, stride, base, h, s, out){
	const a = i * stride + base, b = a + stride;
	const s2 = s * s, s3 = s2 * s;
	const p0 = 2 * s3 - 3 * s2 + 1, m0 = (s3 - 2 * s2 + s) * h, p1 = 3 * s2 - 2 * s3, m1 = (s3 - s2) * h;
	const d0 = (6 * s2 - 6 * s) / h, e0 = 3 * s2 - 4 * s + 1, e1 = 3 * s2 - 2 * s;
	for(let k = 0; k < 3; k += 1){
		out.pos[k] = p0 * pos[a + k] + m0 * pos[a + 3 + k] + p1 * pos[b + k] + m1 * pos[b + 3 + k];
		out.vel[k] = d0 * (pos[a + k] - pos[b + k]) + e0 * pos[a + 3 + k] + e1 * pos[b + 3 + k];
	}
}

export function sampleBlock(block, jd){
	const f = (jd - block.jd0) / block.step;
	const i = Math.min(block.n - 2, Math.max(0, Math.floor(f)));
	const s = f - i;
	const bodies = {};
	for(let j = 0; j < block.bodies; j += 1){
		const o = { pos: [0, 0, 0], vel: [0, 0, 0], mag: null };
		hermite(block.pos, i, block.bodies * 6, j * 6, block.step, s, o);
		if(Number.isFinite(o.pos[0])){ bodies[block.order[j]] = o; }
	}
	const nd = block.nodes;
	const g = (jd - nd.jd0) / nd.step;
	const u = Math.min(nd.n - 2, Math.max(0, Math.floor(g)));
	const w = g - u;
	const mix = (arr, stride, k)=>arr[u * stride + k] * (1 - w) + arr[(u + 1) * stride + k] * w;
	const rot = new Array(9);
	for(let k = 0; k < 9; k += 1){ rot[k] = mix(nd.rot, 9, k); }
	block.order.forEach((id, j)=>{
		const m = bodies[id] ? mix(nd.mag, block.bodies, j) : NaN;
		if(Number.isFinite(m)){ bodies[id].mag = m; }
	});
	const gast = block.sidereal[0] + block.sidereal[1] * (jd - 2451545) + mix(nd.gst, 1, 0);
	return { jd, bodies, rot, gast: ((gast % 360) + 360) % 360, deltaT: mix(nd.dt, 1, 0), eps: mix(nd.eps, 1, 0) };
}

// 播放越快,一段取得越长、点距越大(最大 2 天:月亮那时一秒绕天一圈,差几十角秒看不出)
// 一段最多这么多格:再快也不超,省下来的先从「身后」那头扣 —— 要看的那一刻一定在段里,前面留得最多
const MOST = 1400;
export function blockPlan(jd, rate, steady = true){
	const r = Math.abs(rate || 0);
	const ahead = Math.max(6, r * 14);
	const back = Math.max(2, r * 2);
	const total = ahead + back;
	const step = total <= 100 ? 0.25 : (total <= 1200 ? 1 : 2);
	const span = Math.min(total, step * MOST);
	if(!steady || span === total){
		const from = rate < 0 ? jd - ahead : jd - back;
		return { from, to: from + span, step };
	}
	const behind = Math.min(back, span * 0.1), from = rate < 0 ? jd + behind - span : jd - behind;
	return { from, to: from + span, step };
}

// 播得很快、手上一点能用的都没有:先要够走一秒半的一小截(点距不变),画面马上动起来,后面的长段接着要
const FIRST_SECONDS = 1.5, FEW = 500;
export function firstPlan(jd, rate){
	const full = blockPlan(jd, rate);
	if((full.to - full.from) / full.step <= FEW){ return full; }
	const ahead = Math.abs(rate) * FIRST_SECONDS, back = full.step * 4;
	return { from: rate < 0 ? jd - ahead : jd - back, to: rate < 0 ? jd + back : jd + ahead, step: full.step, first: true };
}

// 最近取过的几段留着:离开再回来、预先备好的,都接着用
let recent = [];
export function keepBlock(block){ recent = [block, ...recent.filter((b)=>b !== block)].slice(0, 3); return block; }
export const warmBlock = (jd)=>(recent.some((b)=>jd >= b.jd0 && jd <= b.end) ? Promise.resolve() : fetchEphemeris(...Object.values(blockPlan(jd, 0))).then((d)=>{ keepBlock(decodeBlock(d)); }));

const PAUSED_BACK = 1.5, PAUSED_AHEAD = 1.8;
// 播着的时候没取到:歇这么久(毫秒)再试,不一帧发一次请求
const REST_AFTER_FAIL = 1500;
const clockMs = ()=>(typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

export class EphemerisStore{
	constructor(fetcher){
		this.fetcher = fetcher || fetchEphemeris;
		this.kept = !fetcher;
		this.blocks = fetcher ? [] : recent.slice();
		this.pending = null;
		this.failed = null;
		this.onChange = null;
		this.steady = skyPlaySteadyEnabled();
	}

	find(jd){
		// 点距小的优先(更准)
		let best = null;
		this.blocks.forEach((b)=>{ if(jd >= b.jd0 && jd <= b.end && (!best || b.step < best.step)){ best = b; } });
		return best;
	}

	at(jd){
		const b = this.find(jd);
		return b ? sampleBlock(b, jd) : null;
	}

	// 停着时前后各要这么多天:升落算的是前 1 天到后 1.6 天,今夜从当地正午到次日正午
	// 点距也要最细的那档(刚从飞速播放停下来,手上只有两天一点的,月亮会差几十角秒)
	covers(jd){ return [jd - PAUSED_BACK, jd, jd + PAUSED_AHEAD].every((t)=>{ const b = this.find(t); return b && b.step <= 0.25; }); }

	// 保证 jd 附近(播放方向上的一段;停着时前后各一两天)有数据;返回这次请求的 promise(不需要时为 null)
	ensure(jd, rate = 0){
		const b = this.find(jd);
		const lead = rate ? this.leadOf(jd, rate) : 0;
		if(rate ? (b && (rate >= 0 ? b.end - jd : jd - b.jd0) > lead) : this.covers(jd)){ return null; }
		if(!rate && this.pending && this.pending.step <= 0.25 && jd - PAUSED_BACK >= this.pending.from && jd + PAUSED_AHEAD <= this.pending.to){ return this.pending.promise; }
		// 正播着、手上那段快用完:从现在起再取一段接上;已经有一笔在路上而且盖得住就等它(开头那一小截只要还盖着就等它到,别作废)
		const p = this.pending;
		if(rate && p && jd >= p.from && jd <= p.to && (p.first ? p.rate === rate : (rate >= 0 ? p.to - jd : jd - p.from) > lead)){ return p.promise; }
		if(rate && !p && this.failed && clockMs() - this.failed.t < REST_AFTER_FAIL){ return null; }
		if(rate && this.steady && (b ? (rate >= 0 ? b.end - jd : jd - b.jd0) : 0) < Math.abs(rate) * 0.5){ return this.load({ ...firstPlan(jd, rate), rate }); }
		return this.load(blockPlan(jd, rate, this.steady));
	}

	// 手上那段(或在路上的那段)前面剩得不到这么多天就去取下一段。段长有上限:要求的不能多过一段真给得出来的,不然每一帧都嫌不够、每一帧都作废重取
	leadOf(jd, rate){
		const want = Math.abs(rate) * 6;
		if(!this.steady){ return want; }
		const p = blockPlan(jd, rate);
		return Math.min(want, 0.4 * (rate < 0 ? jd - p.from : p.to - jd));
	}

	load(plan){
		if(this.pending && this.pending.abort){ this.pending.abort.abort(); }
		const abort = typeof AbortController === 'function' ? new AbortController() : null;
		const mine = { ...plan, abort };
		this.pending = mine;
		const stale = ()=>this.pending !== mine;
		mine.promise = this.fetcher(plan.from, plan.to, plan.step, abort ? abort.signal : undefined).then((d)=>{
			if(stale()){ return null; }
			this.pending = null;
			this.failed = null;
			const block = decodeBlock(d);
			this.blocks = [block, ...this.blocks].slice(0, 4);
			if(this.kept && plan.step <= 0.25){ keepBlock(block); }
			if(this.onChange){ this.onChange(); }
			return block;
		}, (err)=>{
			if(stale()){ return null; }
			this.pending = null;
			this.failed = { message: `${(err && err.message) || err}`, jd: plan.from, t: clockMs() };
			if(this.onChange){ this.onChange(); }
			return null;
		});
		return mine.promise;
	}

	dispose(){
		if(this.pending && this.pending.abort){ this.pending.abort.abort(); }
		this.pending = null;
		this.blocks = [];
		this.onChange = null;
	}
}
