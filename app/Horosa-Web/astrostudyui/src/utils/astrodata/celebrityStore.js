// 名人库页的数据源:库在后台线程里开(celebrityWorker),列表用的列读进内存,筛选即时。
// 起不了 Worker 的环境里在界面线程跑同一段。整个会话只开一次。
import { celebrityWorkerMain } from './celebrityWorker';
import { OCCUPATION_KIN, OCCUPATION_PATTERNS, OCCUPATION_YIELDS } from './celebrityOccupations';
import { civilBirthOf } from './celebrityCalendar';

const BASE = 'astrodata/';
let opened = null;
let testAssets = null;

export function __setCelebrityStoreForTests(assets){ testAssets = assets; opened = null; }

async function bytesOf(file){
	const r = await fetch(`${BASE}${file}`);
	if(!r.ok){ throw new Error(`${file} 读不到（HTTP ${r.status}）`); }
	return r.arrayBuffer();
}
async function textOf(file){
	const r = await fetch(`${BASE}${file}`);
	if(!r.ok){ throw new Error(`${file} 读不到（HTTP ${r.status}）`); }
	const code = await r.text();
	return code;
}

function loadScript(file, globalName){
	return new Promise((resolve, reject)=>{
		if(window[globalName]){ resolve(window[globalName]); return; }
		const el = document.createElement('script');
		el.src = `${BASE}${file}`;
		el.async = true;
		el.onload = ()=>(window[globalName] ? resolve(window[globalName]) : reject(new Error(`${file} 没有加载出来`)));
		el.onerror = ()=>reject(new Error(`${file} 没有加载出来`));
		document.head.appendChild(el);
	});
}

function spawnWorker(sqlJs, inflate){
	const code = [sqlJs, '\n;', inflate, '\n;(', celebrityWorkerMain.toString(), ')(self);'];
	const url = URL.createObjectURL(new Blob(code, { type: 'text/javascript' }));
	try{ return new Worker(url); }finally{ setTimeout(()=>URL.revokeObjectURL(url), 60000); }
}
// 界面线程里的替身:同一段代码,消息走微任务
function localWorker(libs){
	const scope = { ...libs, setTimeout: (fn, ms)=>setTimeout(fn, ms), postMessage(body){ if(port.onmessage){ port.onmessage({ data: body }); } } };
	const port = { onmessage: null, postMessage(m){ Promise.resolve().then(()=>scope.onmessage({ data: m })); }, terminate(){ port.onmessage = null; } };
	celebrityWorkerMain(scope);
	return port;
}

function clientOf(port){
	let seq = 0;
	const waiting = new Map();
	port.onmessage = (ev)=>{
		const m = ev.data;
		const w = waiting.get(m.id);
		if(!w){ return; }
		if(m.error){ waiting.delete(m.id); w.reject(new Error(m.error)); return; }
		if(!m.done){ if(w.onProgress){ w.onProgress(m.progress); } return; }
		waiting.delete(m.id);
		w.resolve(m);
	};
	port.onerror = (e)=>{
		const err = new Error((e && e.message) || '名人库的后台线程出错');
		waiting.forEach((w)=>w.reject(err));
		waiting.clear();
	};
	return (op, args, { onProgress, transfer } = {})=>new Promise((resolve, reject)=>{
		seq += 1;
		waiting.set(seq, { resolve, reject, onProgress });
		port.postMessage({ ...args, op, id: seq }, transfer || []);
	});
}

async function openOnce(onProgress){
	const report = (from, to)=>(p)=>onProgress(from + (to - from) * (p || 0));
	let call = null;
	if(testAssets){
		const a = await testAssets();
		call = clientOf(localWorker(a.libs));
		await call('open', { bytes: a.bytes, wasm: a.wasm });
	}else{
		const [db, wasm, sqlJs, inflate] = await Promise.all([bytesOf('astrodata-aa.sqlite.gz'), bytesOf('vendor/sql-wasm.wasm'), textOf('vendor/sql-wasm.js'), textOf('vendor/fflate.min.js')]);
		onProgress(0.2);
		try{
			call = clientOf(spawnWorker(sqlJs, inflate));
			await call('open', { bytes: db.slice(0), wasm: wasm.slice(0) }, { onProgress: report(0.2, 0.6) });
		}catch(e){
			const [initSqlJs, fflate] = await Promise.all([loadScript('vendor/sql-wasm.js', 'initSqlJs'), loadScript('vendor/fflate.min.js', 'fflate')]);
			call = clientOf(localWorker({ initSqlJs, fflate }));
			await call('open', { bytes: db, wasm });
		}
	}
	onProgress(0.6);
	const base = await call('columns', {}, { onProgress: report(0.6, 1) });
	const directory = call('directory', { occupations: OCCUPATION_PATTERNS, kin: OCCUPATION_KIN, yields: OCCUPATION_YIELDS });
	directory.catch(()=>{});
	const { text } = base;
	// 原始记录按儒略 / 格里历写、与软件口径不同的那些人:排盘用换好的日期(显示仍用记录里的)
	const civil = new Map();
	base.marked.forEach(([i, display])=>{ const b = civilBirthOf(text.birth[i], display); if(b !== text.birth[i]){ civil.set(i, b); } });
	let titles = null;
	let ids = null;
	return {
		count: base.count, columns: base.columns, text,
		civilAt: (i)=>civil.get(i) || text.birth[i],
		// 起盘要的几样(四柱索引、七政、占星都从这里取)
		personAt: (i)=>({ birth: civil.get(i) || text.birth[i], zone: text.zone[i], lat: text.lat[i], lon: text.lon[i], gpsLat: text.gpsLat[i], gpsLon: text.gpsLon[i], gender: base.columns.gender[i] }),
		rowOfTitle(title){
			if(!titles){ titles = new Map(); text.title.forEach((t, i)=>titles.set(t, i)); }
			const at = titles.get(title);
			return at === undefined ? -1 : at;
		},
		rowOfId(){ if(!ids){ ids = new Map(); base.columns.id.forEach((id, i)=>ids.set(id, i)); } return ids; },
		directory,   // Promise:职业 / 事件 / 逝世年,晚一点到
		query: (sql, params)=>call('query', { sql, params }).then((r)=>r.rows),
		mention: (words, cols)=>call('mention', { words, cols }).then((r)=>r.ids),
	};
}

const listeners = new Set();
let progress = 0;
/** 打开名人库(会话内只开一次);onProgress(0…1) 可给可不给。失败后再调会重试。 */
export function openCelebrityStore(onProgress){
	if(onProgress){ listeners.add(onProgress); onProgress(progress); }
	if(!opened){
		progress = 0;
		opened = openOnce((p)=>{ progress = p; listeners.forEach((fn)=>fn(p)); });
		opened.catch(()=>{ opened = null; });
	}
	const drop = ()=>{ if(onProgress){ listeners.delete(onProgress); } };
	opened.then(drop, drop);
	return opened;
}
