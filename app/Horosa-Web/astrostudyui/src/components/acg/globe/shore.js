// 地球仪 · 海陆底图:由海岸线算出「离海岸多少度」的一张图(陆地为正、海为负)与「离国界多少度」的一张图。
// 存距离而不存颜色:放大多少倍海岸都是利落的一条线,线宽、颜色随主题在着色器里定。
import { D2R, R2D, angleOf, cross3, latLonOf, slerp, coastSplitter, unitOf, wrapLon } from '../../../utils/acgGeometry';

export const SHORE_BAND = 0.75;                                                // 只算离岸 0.75° 以内,再远一律按这个数

// 沿一条边、给经度求纬度(大圆);边长不过几度,经度差取短弧
function latAt(n, lonDeg){ const l = lonDeg * D2R; return Math.atan2(-(n[0] * Math.cos(l) + n[1] * Math.sin(l)), n[2]) * R2D; }
const flat = (v)=>(v > 90 ? v - 180 : (v < -90 ? v + 180 : v));

/**
 * features:国家多边形;w × h:图的大小(第一行是北极,第一列是西经 180°)。
 * 返回 Float32Array(w × h × 2):每格 [离海岸(陆正海负), 离国界](度)。
 */
export function buildShore(features, w = 2048, h = 1024){
	const job = shoreJob(features, w, h);
	job.steps.forEach((step)=>{ while(step()){ /* 这一步还有剩的 */ } });
	return job.out;
}

// 同一件事拆成许多小步(每步一两毫秒;返回 true = 这一步还没做完,再叫一次),页面空闲时一点点做:等要用时已经算好,不占开场那一下
export function shoreJob(features, w = 2048, h = 1024){
	const out = new Float32Array(w * h * 2), dx = 360 / w, dy = 180 / h, steps = [];
	const cuts = Array.from({ length: w }, ()=>[]), split = coastSplitter();
	const rowC = new Float64Array(h), rowS = new Float64Array(h), colC = new Float64Array(w), colS = new Float64Array(w), band = SHORE_BAND * D2R;
	let coast = [], borders = [];
	const inParts = (total, size, fn)=>{ for(let i = 0; i < total; i += size){ steps.push(()=>{ fn(i, Math.min(total, i + size)); }); } };
	const later = (list, size, fn)=>{ let at = 0; steps.push(()=>{ const l = list(), end = Math.min(l.length, at + size); for(; at < end; at += 1){ fn(l[at]); } return at < l.length; }); };
	(features || []).forEach((f)=>steps.push(()=>{ split.add(f); }));
	steps.push(()=>{ ({ coast, borders } = split.done()); });
	inParts(out.length, 1 << 20, (a, b)=>out.fill(SHORE_BAND, a, b));
	// 1. 海还是陆:每条经线从北极(海)往南走,每跨过一条海岸就换一次
	later(()=>coast, 1500, ([a, b])=>{
		const span = wrapLon(b[0] - a[0]);
		if(!span){ return; }
		const west = span > 0 ? a[0] : b[0], n = cross3(unitOf(a[1], a[0]), unitOf(b[1], b[0])), from = Math.ceil((west + 180) / dx - 0.5), to = Math.ceil((west + 180 + Math.abs(span)) / dx - 0.5);
		for(let x = from; x < to; x += 1){ cuts[((x % w) + w) % w].push(flat(latAt(n, (x + 0.5) * dx - 180))); }
	});
	inParts(w, 128, (x0, x1)=>{
		for(let x = x0; x < x1; x += 1){
			const list = cuts[x].sort((p, q)=>q - p);
			let k = 0, land = false;
			for(let y = 0; y < h; y += 1){
				const lat = 90 - (y + 0.5) * dy;
				while(k < list.length && list[k] > lat){ land = !land; k += 1; }
				if(!land){ out[(y * w + x) * 2] = -SHORE_BAND; }
			}
		}
	});
	// 2. 离得近的格子换成真距离(球面上的,高纬不走样)。零点几度的弧与弦相差不到千分之一度,按弦长算;长边先切短
	for(let y = 0; y < h; y += 1){ const p = (90 - (y + 0.5) * dy) * D2R; rowC[y] = Math.cos(p); rowS[y] = Math.sin(p); }
	for(let x = 0; x < w; x += 1){ const l = ((x + 0.5) * dx - 180) * D2R; colC[x] = Math.cos(l); colS[x] = Math.sin(l); }
	const mark = (ua, ub, slot)=>{
		const n = Math.ceil(angleOf(ua, ub) * R2D / 3);
		if(n > 1){ for(let k = 0; k < n; k += 1){ mark(slerp(ua, ub, k / n), slerp(ua, ub, (k + 1) / n), slot); } return; }
		const a = latLonOf(ua), b = latLonOf(ub), ex = ub[0] - ua[0], ey = ub[1] - ua[1], ez = ub[2] - ua[2], e2 = ex * ex + ey * ey + ez * ez || 1;
		const span = wrapLon(b.lon - a.lon), west = span > 0 ? a.lon : b.lon, wide = Math.abs(span);
		const y0 = Math.max(0, Math.floor((90 - Math.max(a.lat, b.lat) - SHORE_BAND) / dy)), y1 = Math.min(h - 1, Math.ceil((90 - Math.min(a.lat, b.lat) + SHORE_BAND) / dy));
		for(let y = y0; y <= y1; y += 1){
			const pad = Math.min(180, SHORE_BAND / Math.max(0.004, rowC[y])), x0 = Math.floor((west - pad + 180) / dx - 0.5), x1 = Math.min(x0 + w - 1, Math.ceil((west + wide + pad + 180) / dx - 0.5));
			for(let x = x0; x <= x1; x += 1){
				const c = x < 0 ? x + w : (x >= w ? x - w : x), px = rowC[y] * colC[c] - ua[0], py = rowC[y] * colS[c] - ua[1], pz = rowS[y] - ua[2];
				let t = (px * ex + py * ey + pz * ez) / e2;
				t = t < 0 ? 0 : (t > 1 ? 1 : t);
				const qx = px - ex * t, qy = py - ey * t, qz = pz - ez * t, q = qx * qx + qy * qy + qz * qz;
				if(q >= band * band){ continue; }
				const at = (y * w + c) * 2 + slot, old = out[at], d = Math.sqrt(q) * R2D;
				if(d < Math.abs(old)){ out[at] = slot === 0 && old < 0 ? -d : d; }
			}
		}
	};
	later(()=>coast, 250, ([a, b])=>mark(unitOf(a[1], a[0]), unitOf(b[1], b[0]), 0));
	later(()=>borders, 250, ([a, b])=>mark(unitOf(a[1], a[0]), unitOf(b[1], b[0]), 1));
	return { out, steps };
}
