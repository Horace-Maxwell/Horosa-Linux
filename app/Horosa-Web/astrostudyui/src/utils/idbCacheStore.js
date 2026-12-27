// idbCacheStore.js —— 派生缓存的 IndexedDB 后端(存储分层治理,FL 级事故后建)。
//
// 背景:localStorage 每 origin 仅 ~5MB 且配额是 origin 级——任何一个无上限缓存键写满后,
// 全 App 所有 setItem 一起抛 QuotaExceededError(黄历缓存 3.6MB 实爆,页页炸错误卡)。
// 治理原则:localStorage 只放微型同步 KV(设置/标志);一切「可再生的派生缓存」住这里
// (IndexedDB 配额为磁盘量级,异步不占主线程),并自带字节预算+LRU,防磁盘无限膨胀。
//
// 语义保证(调用方可依赖):
//   1) 所有 API 永不 throw、永不 reject——IndexedDB 不可用(私有模式/损坏/被禁)时自动降级
//      为纯内存(会话级),再失败=no-op;缓存 miss 只意味着多算一次,零正确性影响。
//   2) 写入合并节流(同 key 只落最后一次,空闲时段批量落盘),读路径由调用方自持内存镜像。
//   3) 字节预算按最近写入时间从最旧开始逐出;每条的大小与写入时间记在内存账本里(每次会话空闲时读一遍库建账),
//      写完只核对账本、不再把整库连内容读一遍。

import { idbBudgetLedgerEnabled } from './perfFlags';

const DB_NAME = 'horosa-cache-v1';
const DB_VERSION = 1;
const STORE = 'kv';
// 8→32MB:L3 网络结果缓存(net. 前缀)入驻共享店;IndexedDB 是磁盘量级配额,
// 32MB 仍九牛一毛;LRU 逐出保护不变,既有住户(nongli/节气等)只多不少。
const TOTAL_BUDGET_BYTES = 32 * 1024 * 1024;
let budgetBytes = TOTAL_BUDGET_BYTES;   // 只有测试会改小

let dbPromise = null;
let idbBroken = false; // 一旦 open/事务连续失败,本会话降级纯内存,不再反复尝试

function idbSupported(){
	try{
		return typeof window !== 'undefined' && !!window.indexedDB;
	}catch(e){
		return false;
	}
}

function openDb(){
	if(idbBroken || !idbSupported()){
		return Promise.resolve(null);
	}
	if(dbPromise){
		return dbPromise;
	}
	dbPromise = new Promise((resolve)=>{
		let req;
		try{
			req = window.indexedDB.open(DB_NAME, DB_VERSION);
		}catch(e){
			idbBroken = true;
			resolve(null);
			return;
		}
		req.onupgradeneeded = ()=>{
			try{
				const db = req.result;
				if(!db.objectStoreNames.contains(STORE)){
					const store = db.createObjectStore(STORE, { keyPath: 'key' });
					store.createIndex('ts', 'ts');
				}
			}catch(e){ /* 建表失败走 onerror */ }
		};
		req.onsuccess = ()=>{
			const db = req.result;
			// 数据库被外部删除/版本冲突时自动失效,下次重开
			db.onversionchange = ()=>{ try{ db.close(); }catch(e){} dbPromise = null; ledger = null; };
			resolve(db);
		};
		req.onerror = ()=>{ idbBroken = true; resolve(null); };
		req.onblocked = ()=>{ dbPromise = null; resolve(null); };   // 被旧连接阻塞是暂时的:只让这一次落空,下次重开(不缓存空句柄)
	});
	return dbPromise;
}

function reqAsPromise(req){
	return new Promise((resolve)=>{
		req.onsuccess = ()=>resolve(req.result);
		req.onerror = ()=>resolve(undefined);
	});
}

// 读取指定前缀的全部条目 → Map<key, valueStr>。用于启动预载内存镜像;失败=空 Map。
export function idbGetAllByPrefix(prefix){
	return openDb().then((db)=>{
		if(!db){ return new Map(); }
		return new Promise((resolve)=>{
			const out = new Map();
			let tx;
			try{
				tx = db.transaction(STORE, 'readonly');
			}catch(e){
				resolve(out);
				return;
			}
			tx.onerror = ()=>resolve(out);
			const range = window.IDBKeyRange.bound(prefix, prefix + '￿');
			const cursorReq = tx.objectStore(STORE).openCursor(range);
			cursorReq.onsuccess = ()=>{
				const cursor = cursorReq.result;
				if(cursor){
					const rec = cursor.value;
					if(rec && typeof rec.v === 'string'){
						out.set(rec.key, rec.v);
					}
					cursor.continue();
				}else{
					resolve(out);
				}
			};
			cursorReq.onerror = ()=>resolve(out);
		});
	}).catch(()=>new Map());
}

// —— 写入合并节流(与 deferredStorage 同款语义,后端换 IndexedDB) ——
const pendingWrites = new Map(); // key -> () => string
let writeScheduled = false;
let flushBound = false;

function flushPendingToIdb(){
	writeScheduled = false;
	if(!pendingWrites.size){
		return;
	}
	const entries = Array.from(pendingWrites.entries());
	pendingWrites.clear();
	openDb().then((db)=>{
		if(!db){ return; }
		let tx;
		try{
			tx = db.transaction(STORE, 'readwrite');
		}catch(e){
			return;
		}
		tx.onerror = ()=>{};
		const store = tx.objectStore(STORE);
		const now = Date.now();
		const written = [];
		entries.forEach(([key, factory])=>{
			try{
				const text = factory();
				if(typeof text !== 'string'){ return; }
				store.put({ key, v: text, ts: now, bytes: text.length });
				written.push({ key, ts: now, bytes: text.length });
			}catch(e){ /* 序列化失败静默,内存态仍可用 */ }
		});
		tx.oncomplete = ()=>{ if(idbBudgetLedgerEnabled()){ settleBudget(db, written); }else{ enforceBudget(db); } };
	}).catch(()=>{});
}

function scheduleFlush(){
	if(writeScheduled){
		return;
	}
	writeScheduled = true;
	if(typeof window !== 'undefined'){
		if(!flushBound){
			flushBound = true;
			window.addEventListener('beforeunload', flushPendingToIdb);
			document.addEventListener('visibilitychange', ()=>{
				if(document.visibilityState === 'hidden'){ flushPendingToIdb(); }
			});
		}
		if(typeof window.requestIdleCallback === 'function'){
			window.requestIdleCallback(flushPendingToIdb, { timeout: 800 });
			return;
		}
	}
	setTimeout(flushPendingToIdb, 200);
}

// 延迟写(valueFactory 空闲时段才执行,同 key 后写覆盖先写)。
export function idbScheduleWrite(key, valueFactory){
	if(!key || typeof valueFactory !== 'function'){
		return;
	}
	pendingWrites.set(key, valueFactory);
	scheduleFlush();
}

// ── 容量账本 ──
// ledger:键 → { ts, bytes };null = 还没建账。建账(空闲时把库读一遍)期间照常写入,期间动过的键另记在 duringScan 里,
// 读完以它们为准。别的窗口也会写同一个库、本窗口看不到:每写满 RESCAN_WRITES 批在空闲时重建一次账。
const RESCAN_WRITES = 400;
let ledger = null;
let scanning = false;
let scanQueued = false;
let duringScan = null;
let writesSinceScan = 0;

function whenIdle(fn){
	if(typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function'){
		window.requestIdleCallback(fn, { timeout: 5000 });
		return;
	}
	setTimeout(fn, 1000);
}

// 最旧的先出;同一批写入时间相同,按键序(与逐条读库时的次序一致)
function pickDoomed(rows, budget){
	let total = rows.reduce((s, r)=>s + r.bytes, 0);
	if(total <= budget){ return []; }
	const sorted = rows.slice().sort((a, b)=>(a.ts - b.ts) || (a.key < b.key ? -1 : (a.key > b.key ? 1 : 0)));
	const doomed = [];
	for(let i = 0; i < sorted.length && total > budget; i++){
		doomed.push(sorted[i].key);
		total -= sorted[i].bytes;
	}
	return doomed;
}

function noteLedger(change){
	if(ledger){ change(ledger); }
	if(duringScan){ duringScan.push(change); }
}

function evictByLedger(db){
	if(!ledger){ return; }
	const rows = [];
	ledger.forEach((v, key)=>{ rows.push({ key, ts: v.ts, bytes: v.bytes }); });
	const doomed = pickDoomed(rows, budgetBytes);
	if(!doomed.length){ return; }
	try{
		const tx = db.transaction(STORE, 'readwrite');
		const st = tx.objectStore(STORE);
		doomed.forEach((k)=>{ try{ st.delete(k); }catch(e){ /* 单条删不掉不影响其余 */ } });
		tx.oncomplete = ()=>{ noteLedger((m)=>{ doomed.forEach((k)=>m.delete(k)); }); };
		tx.onerror = ()=>{ ledger = null; };   // 删没删成说不准:下次写入重新建账
	}catch(e){ ledger = null; }
}

// 建账:逐条读出大小与写入时间(每条一小段,不连着占主线程)
function scanLedger(db){
	if(scanning){ return; }
	scanning = true;
	duringScan = [];
	const done = (map)=>{
		const late = duringScan;
		scanning = false; duringScan = null;
		if(!map){ return; }
		late.forEach((change)=>change(map));
		ledger = map;
		writesSinceScan = 0;
		evictByLedger(db);
	};
	try{
		const map = new Map();
		const tx = db.transaction(STORE, 'readonly');
		const cur = tx.objectStore(STORE).openCursor();
		cur.onsuccess = ()=>{
			const c = cur.result;
			if(!c){ done(map); return; }
			map.set(c.value.key, { ts: c.value.ts || 0, bytes: c.value.bytes || 0 });
			c.continue();
		};
		cur.onerror = ()=>done(null);
		tx.onerror = ()=>{ if(scanning){ done(null); } };
	}catch(e){ done(null); }
}

function settleBudget(db, written){
	noteLedger((m)=>{ written.forEach((r)=>{ m.set(r.key, { ts: r.ts, bytes: r.bytes }); }); });
	writesSinceScan += 1;
	if(!ledger || writesSinceScan >= RESCAN_WRITES){
		if(!scanning && !scanQueued){ scanQueued = true; whenIdle(()=>{ scanQueued = false; scanLedger(db); }); }
		if(!ledger){ return; }
	}
	evictByLedger(db);
}

/** 测试用:换一个小预算、清空账本。 */
export function __setIdbBudgetForTest(bytes){ budgetBytes = bytes || TOTAL_BUDGET_BYTES; ledger = null; scanning = false; scanQueued = false; duringScan = null; writesSinceScan = 0; budgetCheckRunning = false; }

// 旧核法(horosa.perf.idbBudgetLedger = '0'):每次写完把整库连内容读一遍来加总,超预算按 ts 从最旧开始逐出。
let budgetCheckRunning = false;
function enforceBudget(db){
	if(budgetCheckRunning || !db){
		return;
	}
	budgetCheckRunning = true;
	try{
		const tx = db.transaction(STORE, 'readonly');
		const rows = [];
		const cur = tx.objectStore(STORE).openCursor();
		cur.onsuccess = ()=>{
			const c = cur.result;
			if(c){
				rows.push({ key: c.value.key, ts: c.value.ts || 0, bytes: c.value.bytes || 0 });
				c.continue();
				return;
			}
			const doomed = pickDoomed(rows, budgetBytes);
			if(!doomed.length){
				budgetCheckRunning = false;
				return;
			}
			try{
				const dtx = db.transaction(STORE, 'readwrite');
				const st = dtx.objectStore(STORE);
				doomed.forEach((k)=>{ try{ st.delete(k); }catch(e){} });
				dtx.oncomplete = ()=>{ budgetCheckRunning = false; };
				dtx.onerror = ()=>{ budgetCheckRunning = false; };
			}catch(e){
				budgetCheckRunning = false;
			}
		};
		cur.onerror = ()=>{ budgetCheckRunning = false; };
		tx.onerror = ()=>{ budgetCheckRunning = false; };
	}catch(e){
		budgetCheckRunning = false;
	}
}

// 按前缀清空(错误卡「一键清理缓存」用)。resolve 恒 true/false,永不 reject。
export function idbClearByPrefix(prefix){
	return openDb().then((db)=>{
		if(!db){ return false; }
		return new Promise((resolve)=>{
			let tx;
			try{
				tx = db.transaction(STORE, 'readwrite');
			}catch(e){
				resolve(false);
				return;
			}
			tx.onerror = ()=>resolve(false);
			tx.oncomplete = ()=>{ noteLedger((m)=>{ Array.from(m.keys()).forEach((k)=>{ if(`${k}`.indexOf(prefix) === 0){ m.delete(k); } }); }); resolve(true); };
			const range = window.IDBKeyRange.bound(prefix, prefix + '￿');
			try{
				tx.objectStore(STORE).delete(range);
			}catch(e){
				resolve(false);
			}
		});
	}).catch(()=>false);
}

// 单键读(按需读场景)。miss/失败=null。
export function idbGet(key){
	return openDb().then((db)=>{
		if(!db){ return null; }
		let tx;
		try{
			tx = db.transaction(STORE, 'readonly');
		}catch(e){
			return null;
		}
		return reqAsPromise(tx.objectStore(STORE).get(key)).then((rec)=>{
			return rec && typeof rec.v === 'string' ? rec.v : null;
		});
	}).catch(()=>null);
}
