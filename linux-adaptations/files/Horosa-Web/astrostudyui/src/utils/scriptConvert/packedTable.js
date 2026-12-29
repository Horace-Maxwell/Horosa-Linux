// 大张对照表的查法。网页包里的表是编译时排好的二进制(scripts/packed-table-loader.js):取回来就能查,用到哪条才解哪条;
// 测试与命令行用的仍是 JSON 对象。两种表经这里查,结果相同(__tests__/packedTable.test.js 对拍)。
const HAS = Object.prototype.hasOwnProperty;
const NOT_TEXT = 0xFF;   // UTF-8 里不会出现的字节:值是 null(明写不译)

export function hashKey(s){
	let h = 0x811C9DC5;
	for(let i = 0; i < s.length; i += 1){ h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); }
	return (h ^ (h >>> 15)) >>> 0;
}

// 一节的排法(都是 32 位小端数):条数、桶数、最长的键 | 各桶起点 | 桶里的条目号 | 各条的哈希 | 键值起止 | 文字
export class PackedTable {
	constructor(buffer, at){
		const [size, buckets, maxKey] = new Uint32Array(buffer, at, 3);
		let p = at + 12;
		const take = (n)=>{ const a = new Uint32Array(buffer, p, n); p += n * 4; return a; };
		this.size = size;
		this.mask = buckets - 1;
		this.maxKey = maxKey;
		this.heads = take(buckets + 1);
		this.slots = take(size);
		this.hashes = take(size);
		this.ends = take(size * 2 + 1);
		this.bytes = new Uint8Array(buffer, p, this.ends[size * 2]);
		this.decoder = new TextDecoder('utf-8', { ignoreBOM: true });
	}
	text(n){ return this.decoder.decode(this.bytes.subarray(this.ends[n], this.ends[n + 1])); }
	find(key){
		if(key.length > this.maxKey){ return -1; }
		const h = hashKey(key);
		const b = h & this.mask;
		for(let j = this.heads[b]; j < this.heads[b + 1]; j += 1){
			const i = this.slots[j];
			if(this.hashes[i] === h && this.text(i * 2) === key){ return i; }
		}
		return -1;
	}
	valueAt(i){ return this.bytes[this.ends[i * 2 + 1]] === NOT_TEXT && this.ends[i * 2 + 2] > this.ends[i * 2 + 1] ? null : this.text(i * 2 + 1); }
	has(key){ return this.find(key) >= 0; }
	get(key){
		const i = this.find(key);
		return i < 0 ? undefined : this.valueAt(i);
	}
	forEach(fn){ for(let i = 0; i < this.size; i += 1){ fn(this.valueAt(i), this.text(i * 2)); } }
}

// 没有这条 = undefined;明写不译 = null
export function tableGet(t, key){
	if(t instanceof PackedTable){ return t.get(key); }
	return HAS.call(t, key) ? t[key] : undefined;
}
export function tableSize(t){ return t instanceof PackedTable ? t.size : Object.keys(t).length; }
export function tableEach(t, fn){
	if(t instanceof PackedTable){ t.forEach(fn); return; }
	Object.keys(t).forEach((k)=>fn(t[k], k));
}

// 首页的脚本已经替存着的那种语言开始取了(scripts/inject-preload.js):接着用,没取成再自己取
function readTable(url){
	const early = window.__horosaEarlyTables || {};
	const got = early[url];
	delete early[url];
	return Promise.resolve(got).then((buffer)=>buffer || fetch(url).then((r)=>{
		if(!r.ok){ throw new Error(`${url}: ${r.status}`); }
		return r.arrayBuffer();
	}));
}
// 表的来源(import 得到的)→ Promise<各节>:{ main, … };JSON 对象照原样当 main
export function openSections(source){
	const src = source && source.default ? source.default : source;
	if(!src || !src.packed){ return Promise.resolve({ main: src }); }
	return readTable(src.packed).then((buffer)=>{
		const out = {};
		Object.keys(src.at).forEach((name)=>{ out[name] = new PackedTable(buffer, src.at[name]); });
		return out;
	});
}
// 一张「原文 → 译文」表;排好的表另带两份别名(foldedKeys.js / markWidth.js 用)
export function openTable(source){
	return openSections(source).then(({ main, folded, half })=>{
		if(main instanceof PackedTable){ main.folded = folded; main.half = half; }
		return main;
	});
}
// 转换器模块到手后等它的表也到位
export function prepared(m){ return Promise.resolve(m.prepare()).then(()=>m); }
