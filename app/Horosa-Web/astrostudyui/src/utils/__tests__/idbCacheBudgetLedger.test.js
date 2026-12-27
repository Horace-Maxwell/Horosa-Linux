// 本地结果缓存的容量核对:写完只核对内存账本、不再逐条读库(次数锁);与「每次把整库读一遍」留下的键逐步相同。
import 'fake-indexeddb/auto';
import { idbScheduleWrite, idbClearByPrefix, idbGetAllByPrefix, __setIdbBudgetForTest } from '../idbCacheStore';

const FLAG = 'horosa.perf.idbBudgetLedger';
const tick = (ms = 0)=>new Promise((r)=>setTimeout(r, ms));
let cursors = 0;
let idle = [];
const keysNow = async ()=>Array.from((await idbGetAllByPrefix('')).keys()).sort();
// 把排着的空闲任务(落盘 / 建账)全部跑完、事务也落定
async function settle(){
	for(let i = 0; i < 12; i += 1){
		const list = idle; idle = [];
		list.forEach((f)=>f());
		await tick(1);
		if(!idle.length && i > 6){ break; }
	}
	await tick(3);
	// 机器忙时事务落得慢:读到的键连着三次不变才算落定,不靠固定的几毫秒
	let last = null; let same = 0;
	for(let i = 0; i < 200 && same < 3; i += 1){
		const cur = (await keysNow()).join(',');
		if(cur === last && !idle.length){ same += 1; }else{ same = 0; last = cur; idle.splice(0).forEach((f)=>f()); }
		await tick(2);
	}
}

beforeAll(()=>{
	window.indexedDB = global.indexedDB; window.IDBKeyRange = global.IDBKeyRange;
	window.requestIdleCallback = (f)=>{ idle.push(f); return idle.length; };
	const proto = global.IDBObjectStore.prototype;
	const open = proto.openCursor;
	proto.openCursor = function(...a){ if(!a.length){ cursors += 1; } return open.apply(this, a); };   // 不带范围 = 整库逐条读
});
afterAll(()=>{ delete window.requestIdleCallback; window.localStorage.removeItem(FLAG); __setIdbBudgetForTest(0); });

function rng(seed){ let s = seed; return ()=>{ s = (s * 48271) % 2147483647; return s / 2147483647; }; }
function script(seed, n){
	const r = rng(seed); const out = [];
	for(let i = 0; i < n; i += 1){
		const x = r();
		if(x < 0.06){ out.push(['clear', `p${Math.floor(r() * 4)}.`]); }
		else{ out.push(['put', Array.from({ length: 1 + Math.floor(r() * 3) }, ()=>[`p${Math.floor(r() * 4)}.k${Math.floor(r() * 9)}`, Math.floor(r() * 420) + 1])]); }
	}
	return out;
}

async function replay(flag, steps){
	window.localStorage.setItem(FLAG, flag);
	__setIdbBudgetForTest(1500);
	await idbClearByPrefix('');
	let now = 1000; const spy = jest.spyOn(Date, 'now').mockImplementation(()=>now);
	const seen = [];
	idbScheduleWrite('p0.first', ()=>'x'); await settle();   // 第一次写之后建账
	cursors = 0;
	for(const [op, arg] of steps){
		now += 7;
		if(op === 'clear'){ await idbClearByPrefix(arg); }
		else{ arg.forEach(([k, n])=>idbScheduleWrite(k, ()=>'y'.repeat(n))); await settle(); }
		seen.push((await keysNow()).join(','));
	}
	spy.mockRestore();
	return { seen, cursors };
}

it.each([3, 11, 77])('随机写 / 覆盖 / 按前缀清:每一步留下的键与旧核法相同;整库读从每次写一遍变成零次(种子 %i)', async (seed)=>{
	const steps = script(seed, 60);
	const now = await replay('1', steps);
	const old = await replay('0', steps);
	expect(now.seen).toEqual(old.seen);
	expect(new Set(now.seen).size).toBeGreaterThan(10);
	expect(now.seen.some((s, i)=>i && s.split(',').length < now.seen[i - 1].split(',').length)).toBe(true);   // 确实逐出过
	expect(now.cursors).toBe(0);
	expect(old.cursors).toBe(steps.filter((s)=>s[0] === 'put').length);
}, 60000);

it('库里原来就有的条目也在账上:重开后第一次写完建账,超预算时先删最旧的那条', async ()=>{
	window.localStorage.setItem(FLAG, '1');
	__setIdbBudgetForTest(0); await idbClearByPrefix('');
	let now = 5000; const spy = jest.spyOn(Date, 'now').mockImplementation(()=>now);
	for(const k of ['a.1', 'a.2', 'a.3']){ now += 5; idbScheduleWrite(k, ()=>'z'.repeat(400)); await settle(); }
	__setIdbBudgetForTest(1300);   // 换小预算 + 清空账本 = 重开一个会话
	now += 5; idbScheduleWrite('a.4', ()=>'z'.repeat(400)); await settle();
	expect(await keysNow()).toEqual(['a.2', 'a.3', 'a.4']);
	spy.mockRestore();
}, 20000);
