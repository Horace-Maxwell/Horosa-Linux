// 网页包里的二进制表与 JSON 原表查出来的结果要一模一样:逐键对拍,再把整个转换器分别接两种表,对同一批界面文字比输出
import { TextDecoder } from 'util';
import { packFile } from '../../../../scripts/packed-table-loader';
import { openSections, openTable, tableEach, tableGet, tableSize } from '../packedTable';
import { foldedOf } from '../foldedKeys';
import { halfKeyIndex } from '../markWidth';

const fs = require('fs');
const path = require('path');

const DIR = path.resolve(__dirname, '..');
const DICT = path.resolve(__dirname, '../../../../node_modules/opencc-js/dist/umd/cn2t.js');
const read = (f)=>fs.readFileSync(f, 'utf8');
const packed = {};
function sourceOf(file){
	const { buffer, ...rest } = packFile(file, read(file));
	packed[file] = buffer;
	return { packed: file, ...rest };
}

beforeAll(()=>{
	global.TextDecoder = TextDecoder;
	global.fetch = (file)=>Promise.resolve({ ok: true, arrayBuffer: ()=>Promise.resolve(Uint8Array.from(packed[file]).buffer) });
});

describe.each(['ja', 'en'])('%s 对照表', (lang)=>{
	test.each(['phrases', 'help'])('%s:逐键相同,别名相同,没有的查不到', async (name)=>{
		const file = path.join(DIR, lang, `${name}.json`);
		const json = JSON.parse(read(file));
		const table = await openTable(sourceOf(file));
		const keys = Object.keys(json);
		expect(tableSize(table)).toBe(keys.length);
		expect(keys.filter((k)=>tableGet(table, k) !== json[k])).toEqual([]);
		const order = [];
		tableEach(table, (v, k)=>order.push(k));
		expect(order).toEqual(keys);
		expect(keys.filter((k)=>tableGet(json, `${k}无`) === undefined && tableGet(table, `${k}无`) !== undefined)).toEqual([]);
		[foldedOf, halfKeyIndex].forEach((aliases)=>{
			const want = aliases(json);
			const got = aliases(table);
			expect(got.size).toBe(want.size);
			want.forEach((v, k)=>expect(got.get(k)).toBe(v));
		});
	});

	test('转换结果与直接用 JSON 时相同', async ()=>{
		const files = ['phrases', 'templates', 'help'].map((n)=>path.join(DIR, lang, `${n}.json`));
		const load = (bin)=>{
			jest.resetModules();
			if(bin){ files.slice(0, 2).forEach((f)=>{ const src = sourceOf(f); jest.doMock(f, ()=>src); }); }else{ files.forEach((f)=>jest.dontMock(f)); }
			const m = require(`../${lang}Converter`);
			const { openTable: open } = require('../packedTable');   // 重置之后转换器用的那一份
			return m.prepare().then(()=>open(bin ? sourceOf(files[2]) : JSON.parse(read(files[2])))).then((help)=>{ m.setHelpTable(help); return lang === 'ja' ? m.toJa : m.toEn; });
		};
		const plain = await load(false);
		const quick = await load(true);
		const phrases = JSON.parse(read(files[0]));
		const templates = JSON.parse(read(files[1]));
		const keys = Object.keys(phrases).filter((k, i)=>i % 97 === 0 && k.length < 80);
		const words = ['太阳', '3', '第 5 宫', '甲子', '太陽', 'Placidus', '未知词条', '2026-12-28'];
		const texts = keys
			.concat(keys.map((k, i)=>`${k}${['：', ' / ', '、', '，', ' '][i % 5]}${keys[(i * 7) % keys.length]}`))
			.concat(templates.filter((r, i)=>i % 11 === 0).map(([zh], i)=>zh.replace(/\{[^}]*\}/g, (m, at)=>words[(i + at) % words.length])));
		const scopes = [undefined, 'astrochart', 'bazi', 'sanshiunited', 'dianji'];
		const diff = texts.filter((t, i)=>plain(t, scopes[i % 5], i % 9 === 0) !== quick(t, scopes[i % 5], i % 9 === 0));
		expect(diff).toEqual([]);
		templates.filter((r, i)=>i % 211 === 0).forEach(([zh, , only])=>{
			expect(quick.pattern(zh, only && only[0])).toBe(plain.pattern(zh, only && only[0]));
		});
	}, 120000);
});

test('简 → 繁:按首字展开的词典与 opencc-js 逐条相同,逐字对照也相同', async ()=>{
	const OpenCC = require('opencc-js/dist/umd/cn2t.js');
	const { converterOf, charListsOf } = require('../hantWords');
	const { cn, tw, hant, hans } = await openSections(sourceOf(DICT));
	const quick = converterOf([cn, tw]);
	const plain = OpenCC.ConverterFactory(...OpenCC.Locale.from.cn, ...OpenCC.Locale.to.tw);
	const words = OpenCC.Locale.from.cn.flat().join('|').split('|').map((seg)=>seg.split(' ')[0]);
	const texts = words.concat(words.map((w, i)=>`${w}${words[(i * 31) % words.length]}x𠀀${words[(i * 17) % words.length]}`));
	expect(texts.filter((t)=>quick(t) !== plain(t))).toEqual([]);
	const want = charListsOf(OpenCC.Locale);
	[[want.hant, hant], [want.hans, hans]].forEach(([a, b])=>{
		expect(b.size).toBe(a.size);
		a.forEach((v, k)=>expect(b.get(k)).toBe(v));
	});
});

test('首页已经开始取的表接着用一次;没取成就自己取', async ()=>{
	const src = sourceOf(path.join(DIR, 'ja', 'templates.json'));
	const real = global.fetch;
	global.fetch = jest.fn(real);
	window.__horosaEarlyTables = { [src.packed]: real(src.packed).then((r)=>r.arrayBuffer()) };
	const size = tableSize(await openTable(src));
	expect(size).toBeGreaterThan(0);
	expect(global.fetch).not.toHaveBeenCalled();
	window.__horosaEarlyTables = { [src.packed]: Promise.resolve(null) };
	expect(tableSize(await openTable(src))).toBe(size);
	expect(global.fetch).toHaveBeenCalledTimes(1);
	global.fetch = real;
	delete window.__horosaEarlyTables;
});
