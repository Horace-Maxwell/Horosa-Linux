// 纯数据深拷贝与「成文再解析」逐项相同(含键序、省略与记 null 的规矩),且拷贝与原件不共用任何对象。
import { copyPlainData } from '../plainCopy';

const viaText = (v)=>JSON.parse(JSON.stringify(v));
const SAMPLES = [
	null, 0, -1.5, '', '甲子', true, [], {}, [1, [2, [3, null]]],
	{ b: 1, a: [undefined, ()=>1, NaN, Infinity, -Infinity, 'x'], u: undefined, f(){}, n: null },
	{ 2: 'b', 1: 'a', z: { y: { x: [{ w: 1 }] } } },
	{ d: new Date(Date.UTC(2020, 1, 29)), list: [new Date(0)], j: { toJSON(){ return { k: [1, undefined] }; } } },
	(()=>{ const same = { v: 1 }; return { one: same, two: same, three: [same, same] }; })(),
	(()=>{ const o = {}; Object.defineProperty(o, 'lazy', { enumerable: true, get: ()=>[1, 2] }); Object.defineProperty(o, 'hidden', { value: 1 }); return o; })(),
];

test('结果与 JSON 往返逐字相同', ()=>{
	SAMPLES.forEach((v)=>{
		expect(JSON.stringify(copyPlainData(v))).toBe(JSON.stringify(viaText(v)));
		expect(copyPlainData(v)).toEqual(viaText(v));
	});
});

test('改拷贝不动原件;同一个对象出现两次也各是各的', ()=>{
	const src = { a: { b: [1, 2] } };
	const out = copyPlainData({ x: src, y: src });
	out.x.a.b.push(3);
	expect(src.a.b).toEqual([1, 2]);
	expect(out.y.a.b).toEqual([1, 2]);
	expect(out.x).not.toBe(out.y);
});
