// 暗星分段解、分段送显卡:和一口气做完的结果一个字节都不差;没送完之前那一档先不画。
import fs from 'fs';
import path from 'path';
import { SkyCatalog, decodeStars, starJob } from '../catalog';
import { SkyRenderer } from '../SkyRenderer';

const root = path.resolve(__dirname, '../../../../../public/planetarium/sky');
const read = (name)=>{ const b = fs.readFileSync(path.join(root, name)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const meta = JSON.parse(fs.readFileSync(path.join(root, 'stars.json'), 'utf8'));

test('分段解出来的星与一口气解的相同', ()=>{
	const info = meta.tiers[1], buf = read(info.file), whole = decodeStars(buf, info), job = starJob(buf, info);
	let steps = 0;
	while(!job.run(5000)){ steps += 1; }
	expect(steps).toBe(Math.ceil(info.count / 5000) - 1);
	['pos', 'move', 'mag', 'bv'].forEach((k)=>expect(Buffer.from(job.out[k].buffer).equals(Buffer.from(whole[k].buffer))).toBe(true));
});

test('读进来的暗星与原文件相同,编号都查得到', async ()=>{
	global.fetch = (url)=>{ const buf = read(`${url}`.split('/planetarium/sky/')[1]); return Promise.resolve({ ok: true, json: ()=>Promise.resolve(JSON.parse(Buffer.from(buf).toString('utf8'))), arrayBuffer: ()=>Promise.resolve(buf) }); };
	const c = new SkyCatalog();
	await c.loadCore();
	const d = await c.loadTier(1), info = meta.tiers[1];
	expect(d.count).toBe(info.count);
	expect(Buffer.from(d.pos.buffer).equals(Buffer.from(decodeStars(read(info.file), info).pos.buffer))).toBe(true);
	expect(Array.from(c.hip.values()).some(([t])=>t === 1)).toBe(true);
});

test('送显卡:一段一帧,拼起来与一次送完相同;存图那一帧要全的', ()=>{
	const info = meta.tiers[1], d = decodeStars(read(info.file), info);
	const make = ()=>{
		const got = { bytes: null, calls: 0 }, r = Object.create(SkyRenderer.prototype);
		r.gl = { ARRAY_BUFFER: 1, STATIC_DRAW: 2, bindBuffer: ()=>{}, bufferData: (a, n)=>{ got.bytes = new Uint8Array(n); }, bufferSubData: (a, at, data)=>{ got.calls += 1; got.bytes.set(new Uint8Array(data), at); } };
		r.catalog = { tiers: [null, d] }; r.tierBuf = [null, null, null, null]; r.pointBuffer = ()=>({ buf: {} });
		return [r, got];
	};
	const [a, one] = make(), [b, many] = make();
	expect(a.uploadTier(1, true)).toBeTruthy();
	expect(one.calls).toBe(1);
	expect(b.uploadTier(1)).toBe(null);
	while(!b.uploadTier(1)){ /* 接着送 */ }
	expect(many.calls).toBe(2);
	expect(Buffer.from(many.bytes).equals(Buffer.from(one.bytes))).toBe(true);
	expect(b.uploadTier(0)).toBe(null);
});
