// 把界面语言的大张对照表排成二进制(读法见 src/utils/scriptConvert/packedTable.js):开机时不必整张解析、建索引,取回来直接查。
// 别名、句式分组、繁体逐字对照也在这里算好,用的就是网页那边的同一份函数。
const crypto = require('crypto');
const path = require('path');
const esbuild = require('esbuild');

const SRC = path.join(__dirname, '..', 'src', 'utils', 'scriptConvert');
const names = ['packedTable', 'foldedKeys', 'markWidth', 'enT2s', 'templateIndex', 'hantWords'];
let shared = null;
function sharedCode(){
	if(!shared){
		const { outputFiles } = esbuild.buildSync({
			stdin: { contents: names.map((n)=>`export * from './${n}';`).join('\n'), resolveDir: SRC },
			bundle: true, write: false, platform: 'node', format: 'cjs', target: 'node16',
		});
		const m = { exports: {} };
		new Function('module', 'exports', outputFiles[0].text)(m, m.exports);
		shared = m.exports;
	}
	return shared;
}

// 一节:entries = Map(键 → 字符串或 null)
function packSection(entries){
	const { hashKey } = sharedCode();
	const size = entries.size;
	let buckets = 1;
	while(buckets < size){ buckets *= 2; }
	const texts = [];
	const ends = new Uint32Array(size * 2 + 1);
	const hashes = new Uint32Array(size);
	const heads = new Uint32Array(buckets + 1);
	let maxKey = 0;
	let i = 0;
	entries.forEach((value, key)=>{
		[key, value].forEach((s, k)=>{
			if(s !== null && (typeof s !== 'string' || Buffer.from(s, 'utf8').toString('utf8') !== s)){ throw new Error(`对照表里有存不下的条目:${JSON.stringify(key)}`); }
			const b = s === null ? Buffer.from([0xFF]) : Buffer.from(s, 'utf8');
			texts.push(b);
			ends[i * 2 + k + 1] = ends[i * 2 + k] + b.length;
		});
		hashes[i] = hashKey(key);
		heads[(hashes[i] & (buckets - 1)) + 1] += 1;
		maxKey = Math.max(maxKey, key.length);
		i += 1;
	});
	for(let b = 0; b < buckets; b += 1){ heads[b + 1] += heads[b]; }
	const next = heads.slice();
	const slots = new Uint32Array(size);
	hashes.forEach((h, n)=>{ const b = h & (buckets - 1); slots[next[b]] = n; next[b] += 1; });
	const numbers = [Uint32Array.of(size, buckets, maxKey), heads, slots, hashes, ends].map((a)=>Buffer.from(a.buffer));
	const body = Buffer.concat(numbers.concat(texts));
	return Buffer.concat([body, Buffer.alloc((4 - (body.length % 4)) % 4)]);
}
function pack(sections){
	const at = {};
	const parts = [];
	let p = 0;
	Object.keys(sections).forEach((name)=>{
		const b = packSection(sections[name]);
		at[name] = p;
		p += b.length;
		parts.push(b);
	});
	return { at, buffer: Buffer.concat(parts) };
}

function sectionsOf(file, source){
	const s = sharedCode();
	if(/cn2t\.js$/.test(file)){
		const m = { exports: {} };
		new Function('module', 'exports', source)(m, m.exports);
		const [cn, tw] = s.wordsByFirstChar(m.exports.Locale);
		const { trad, hant, hans } = s.charListsOf(m.exports.Locale);
		return { extra: { trad }, sections: { cn, tw, hant, hans } };
	}
	const table = JSON.parse(source);
	if(Array.isArray(table)){
		return { sections: { main: new Map([...s.groupTemplates(table)].map(([ch, rows])=>[ch, JSON.stringify(rows)])) } };
	}
	return { sections: { main: new Map(Object.entries(table)), folded: s.foldedOf(table), half: s.halfKeyIndex(table) } };
}
const cache = new Map();
function packFile(file, source){
	if(!cache.has(file)){
		const { sections, extra } = sectionsOf(file, source);
		cache.set(file, { ...pack(sections), ...extra });
	}
	return cache.get(file);
}

module.exports = function packedTableLoader(source){
	const { buffer, ...rest } = packFile(this.resourcePath, String(source));
	const name = path.relative(SRC, this.resourcePath).startsWith('..') ? 'hant-words' : path.relative(SRC, this.resourcePath).replace(/[\\/]/g, '-').replace(/\.json$/, '');
	const hash = crypto.createHash('md5').update(buffer).digest('hex').slice(0, 8);
	this.emitFile(`${name}.${hash}.bin`, buffer);
	return `module.exports = { packed: __webpack_public_path__ + ${JSON.stringify(`${name}.${hash}.bin`)}, ${JSON.stringify(rest).slice(1, -1)} };`;
};
module.exports.packFile = packFile;
