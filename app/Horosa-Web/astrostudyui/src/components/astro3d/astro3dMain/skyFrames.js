// 3D 星盘 · 天球三套坐标到场景坐标的换算(纯数学,不依赖 three):赤道 / 地平 → 黄道 → 场景。
// 场景坐标:Y = 黄道北极,黄经 0° 在 +X,黄经 90° 在 −Z(同 sphMath.sph)。
// 黄赤交角与岁差差值都从盘里现成的天体反推(同一颗星既有赤经赤纬又有黄经),不另取常数:
//   交角  tan ε = tan δ / sin α(黄纬为 0 的点:天顶轴、上升轴)
//   岁差差值 = 由赤经赤纬算出的回归黄经 − 盘上黄经(回归盘为 0,恒星黄道盘为当前岁差)
import { sph } from '../sphMath';

const D = Math.PI / 180;
const norm180 = (v)=>(((v % 360) + 540) % 360) - 180;

/** 赤经赤纬 → 回归黄经黄纬(度) */
export function equatorToEcliptic(ra, dec, eps){
	const a = ra * D, d = dec * D, e = eps * D;
	const x = Math.cos(d) * Math.cos(a);
	const y = Math.cos(d) * Math.sin(a) * Math.cos(e) + Math.sin(d) * Math.sin(e);
	const z = Math.sin(d) * Math.cos(e) - Math.cos(d) * Math.sin(a) * Math.sin(e);
	return { lon: ((Math.atan2(y, x) / D) + 360) % 360, lat: Math.asin(Math.max(-1, Math.min(1, z))) / D };
}

/** 从盘面取天球框架;缺数据回 null(调用方就不画这几圈) */
export function skyFrameOf(chartObj, fallbackLat){
	const objs = chartObj && chartObj.chart && chartObj.chart.objects;
	if(!Array.isArray(objs)){ return null; }
	const byId = {};
	objs.forEach((o)=>{ byId[o.id] = o; });
	const mc = byId.MC;
	if(!mc || !Number.isFinite(mc.ra) || !Number.isFinite(mc.lon)){ return null; }
	// 黄纬为 0 的点里挑 |sin α| 最大的一个来反推交角(接近分点时比值不稳)
	let best = null;
	['MC', 'Asc', 'Desc', 'IC'].forEach((id)=>{
		const o = byId[id];
		if(!o || !Number.isFinite(o.ra) || !Number.isFinite(o.decl) || Math.abs(o.lat || 0) > 1e-6){ return; }
		const s = Math.abs(Math.sin(o.ra * D));
		if(!best || s > best.s){ best = { s, o }; }
	});
	if(!best || best.s < 0.05){ return null; }
	const eps = Math.atan(Math.tan(best.o.decl * D) / Math.sin(best.o.ra * D)) / D;
	const params = chartObj.params || {};
	const latRaw = params.gpsLat !== undefined && params.gpsLat !== null ? params.gpsLat : fallbackLat;
	const lat = Number(latRaw);
	return {
		eps,
		ramc: mc.ra,
		lat: Number.isFinite(lat) ? lat : null,
		shift: norm180(equatorToEcliptic(mc.ra, mc.decl, eps).lon - mc.lon),
	};
}

/** 赤经赤纬 → 场景点 */
export function equatorPoint(frame, ra, dec, R){
	const p = equatorToEcliptic(ra, dec, frame.eps);
	return sph(p.lon - frame.shift, p.lat, R);
}

/** 地平方位(北 = 0,东 = 90)与高度 → 赤经赤纬 */
export function horizonToEquator(frame, az, alt){
	const phi = frame.lat * D, th = frame.ramc * D, A = az * D, h = alt * D;
	const ca = Math.cos(h) * Math.cos(A), sa = Math.cos(h) * Math.sin(A), u = Math.sin(h);
	// 北向、东向、天顶三个单位向量(赤道直角坐标)
	const x = ca * (-Math.sin(phi) * Math.cos(th)) + sa * (-Math.sin(th)) + u * Math.cos(phi) * Math.cos(th);
	const y = ca * (-Math.sin(phi) * Math.sin(th)) + sa * Math.cos(th) + u * Math.cos(phi) * Math.sin(th);
	const z = ca * Math.cos(phi) + u * Math.sin(phi);
	return { ra: ((Math.atan2(y, x) / D) + 360) % 360, dec: Math.asin(Math.max(-1, Math.min(1, z))) / D };
}

/** 地平方位高度 → 场景点 */
export function horizonPoint(frame, az, alt, R){
	const q = horizonToEquator(frame, az, alt);
	return equatorPoint(frame, q.ra, q.dec, R);
}

/**
 * 名牌错位:黄经相近的星(合相)把名牌沿黄经推开并分层抬高,免得叠成一团。
 * 输入 [{ id, lon }],回 { id: { dLon, level } };dLon = 名牌相对星体真实黄经的偏移(度),level = 第几层。
 */
export function spreadLabels(items, minGap = 7){
	const list = items.filter((i)=>Number.isFinite(i.lon)).map((i)=>({ id: i.id, lon: ((i.lon % 360) + 360) % 360 })).sort((a, b)=>a.lon - b.lon);
	const out = {};
	if(!list.length){ return out; }
	// 从最大的空档处断开成一条线,再按「相邻间距小于下限」分组
	let cut = 0, gapMax = -1;
	list.forEach((it, i)=>{
		const next = list[(i + 1) % list.length];
		const g = list.length === 1 ? 360 : (((next.lon - it.lon) % 360) + 360) % 360;
		if(g > gapMax){ gapMax = g; cut = (i + 1) % list.length; }
	});
	const line = list.slice(cut).concat(list.slice(0, cut));
	const base = line[0].lon;
	line.forEach((it)=>{ it.x = (((it.lon - base) % 360) + 360) % 360; it.y = it.x; });
	// 推开:来回扫几遍,每对不足下限的各让一半
	for(let k = 0; k < 24; k += 1){
		let moved = false;
		for(let i = 1; i < line.length; i += 1){
			const need = minGap - (line[i].y - line[i - 1].y);
			if(need > 1e-6){ line[i - 1].y -= need / 2; line[i].y += need / 2; moved = true; }
		}
		if(!moved){ break; }
	}
	let level = 0;
	line.forEach((it, i)=>{
		level = i > 0 && (it.x - line[i - 1].x) < minGap ? (level + 1) % 3 : 0;
		out[it.id] = { dLon: it.y - it.x, level };
	});
	return out;
}
