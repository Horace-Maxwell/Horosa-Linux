// 地球仪 · 把线表(utils/acgLineModel)里的每条线变成显卡要的线段,同时留一份方向向量供点选与悬停。纯数据,不碰画布。
import { D2R, R2D, angleOf, latLonOf, slerp, unitOf, wrapLon } from '../../../utils/acgGeometry';

export const SEGMENT_BYTES = 32;
export const STEP_DEG = 2;                                                     // 相邻两点最多隔这么远
const FLAG_CASING = 1, FLAG_POLE = 2, FLAG_CALM = 4, FLAG_FAR = 8;
export const BACK_DASH = 15;                                                  // 背面淡影用的点线

export const hexColor = (h)=>{ const v = parseInt(`${h}`.slice(1), 16); return `${h}`.length === 4 ? [(v >> 8 & 15) * 17, (v >> 4 & 15) * 17, (v & 15) * 17] : [v >> 16 & 255, v >> 8 & 255, v & 255]; };

// 一条线在球面上的取点:[[纬, 经]…]。经线到两极,纬线绕一整圈,曲线两点隔得远的中间按大圆补
export function pathOf(item){
	const out = [];
	if(item.kind === 'meridian'){ for(let la = -90; la <= 90; la += STEP_DEG){ out.push([la, item.lon]); } return out; }
	if(item.kind === 'parallel'){ for(let lo = -180; lo <= 180; lo += STEP_DEG){ out.push([item.lat, lo]); } return out; }
	if(item.kind !== 'curve'){ return out; }
	let last = null;
	item.pts.forEach((p)=>{
		if(!Number.isFinite(p.lat) || !Number.isFinite(p.lon)){ return; }
		const u = unitOf(p.lat, p.lon);
		if(last){
			const gap = angleOf(last, u) * R2D, n = Math.ceil(gap / STEP_DEG);
			if(gap < 1e-7){ return; }
			for(let k = 1; k < n; k += 1){ const q = latLonOf(slerp(last, u, k / n)); out.push([q.lat, q.lon]); }
		}
		out.push([p.lat, p.lon]);
		last = u;
	});
	return out;
}

export class LineSet{
	// items:线表;bodies:星 → 序号(选中时按它提亮);farDash:落、天底线在地球上用的虚线;minor(星):交点、月孛一类,画得细一点淡一点
	constructor(items, bodies, farDash, minor = ()=>false){
		this.lines = [];
		this.points = items.filter((it)=>it.kind === 'point');
		this.dashes = [[0, 0, 0, 0]];
		const dashOf = (text)=>{
			if(!text){ return 0; }
			const v = `${text}`.split(',').map(Number), k = v.concat([0, 0, 0, 0]).slice(0, 4), i = this.dashes.findIndex((d)=>d.every((x, j)=>x === k[j]));
			return i >= 0 ? i : (this.dashes.length < BACK_DASH ? this.dashes.push(k) - 1 : 1);
		};
		let total = 0;
		items.forEach((it)=>{
			const path = pathOf(it);
			if(path.length < 2){ return; }
			const dirs = new Float32Array(path.length * 3);
			path.forEach(([la, lo], i)=>dirs.set(unitOf(la, lo), i * 3));
			this.lines.push({ item: it, path, dirs, from: total, count: path.length - 1 });
			total += path.length - 1;
		});
		this.count = total;
		this.buffer = new ArrayBuffer(total * SEGMENT_BYTES);
		const f = new Float32Array(this.buffer), b = new Uint8Array(this.buffer);
		this.lines.forEach(({ item, path, dirs, from })=>{
			const rgb = hexColor(item.color), far = farDash && (item.angle === 'ic' || item.angle === 'desc') && item.shape && !item.dash;
			const dash = dashOf(far ? farDash : item.dash), body = item.body && bodies.has(item.body) ? bodies.get(item.body) : 255;
			const flags = (item.casing ? FLAG_CASING : 0) | (item.kind === 'meridian' ? FLAG_POLE : 0) | (item.group === 'geo' ? FLAG_CALM : 0) | (far ? FLAG_FAR : 0);
			const small = item.shape && minor(item.body) ? 0.78 : 1;
			let arc = 0;
			for(let i = 0; i + 1 < path.length; i += 1){
				const k = from + i, a = path[i], c = path[i + 1], step = Math.acos(Math.min(1, dirs[i * 3] * dirs[i * 3 + 3] + dirs[i * 3 + 1] * dirs[i * 3 + 4] + dirs[i * 3 + 2] * dirs[i * 3 + 5]));
				f.set([a[1] * D2R, a[0] * D2R, (a[1] + (Math.abs(c[1] - a[1]) === 360 ? 0 : wrapLon(c[1] - a[1]))) * D2R, c[0] * D2R, arc, arc + step], k * 8);
				b.set([rgb[0], rgb[1], rgb[2], Math.round(item.opacity * 255 * small), Math.min(255, Math.round(item.width * 16 * small)), dash, body, flags], k * SEGMENT_BYTES + 24);
				arc += step;
			}
		});
	}

	bytes(line){ return line ? new Uint8Array(this.buffer, line.from * SEGMENT_BYTES, line.count * SEGMENT_BYTES) : new Uint8Array(this.buffer); }
}
