// 浑天仪 · 球心的小地球:真实海岸线逐帧按朝向投影(不贴图,放多大都不糊)、昼夜渐变、观测地、各星星下点、自转轴。
import { apply, fromSpherical, clamp, D2R } from '../../planetarium/sky/vec';
import { TAU } from './brush';
import { bodyColor, rgbOf } from './palette';

const SIZE = 0.2;
let rings = null, coarse = null, asked = null;

const thin = (ring, gap)=>{ let last = null; return ring.filter((p, i)=>{ const take = !last || i === ring.length - 1 || Math.hypot((p[0] - last[0]) * Math.cos(p[1] * D2R), p[1] - last[1]) > gap; if(take){ last = p; } return take; }); };
// 一圈圈轮廓收进一条数组:pts = 单位向量依次排,ends = 每一圈到哪一点为止。疏一档后剩不下几点的小岛照密的留
function packed(list, gap){
	const pts = [], ends = [];
	list.forEach((ring)=>{
		const fine = thin(ring, 0.35), few = gap > 0.35 ? thin(ring, gap) : fine, use = few.length > 5 ? few : fine;
		if(use.length > 3){ use.forEach((p)=>pts.push(...fromSpherical(p[0], p[1]))); ends.push(pts.length / 3); }
	});
	return { pts: new Float32Array(pts), ends: new Uint32Array(ends), at: new Float32Array(pts.length / 3 * 2) };
}

/** 陆地轮廓:取一次,转成单位向量;相邻不到 0.35 度的点略去(球小时用再疏一档的,省下的点还不到一个像素) */
export function loadLand(done){
	if(rings || asked){ return; }
	asked = true;
	import(/* webpackChunkName: "world-geo" */ '../../acg/world.geo.json').then((m)=>{
		const geo = m.default || m, out = [];
		geo.features.forEach((f)=>{ const g = f.geometry; (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).forEach((poly)=>out.push(poly[0])); });
		rings = packed(out, 0.35); coarse = packed(out, 0.7);
		done();
	}).catch(()=>{ asked = null; });
}

/** 地理坐标 → 地平方向:地理经度 λ 的赤经 = 此刻恒星时 + (λ − 观测地经度) */
export function geoToHor(now){
	const a = (now.lst - now.lon) * D2R, c = Math.cos(a), s = Math.sin(a), m = now.eqToHor;
	return [m[0] * c + m[1] * s, -m[0] * s + m[1] * c, m[2], m[3] * c + m[4] * s, -m[3] * s + m[4] * c, m[5], m[6] * c + m[7] * s, -m[6] * s + m[7] * c, m[8]];
}

export function earthBall(b, list){
	const { ctx, cam, pal, now } = b, { cx, cy } = cam, r = cam.R * SIZE;
	if(b.layers.axis){
		const n = b.eq(0, 90), a = cam.project(n.map((x)=>x * SIZE * 1.42)), z = cam.project(n.map((x)=>-x * SIZE * 1.42));
		b.segment(a, z, pal.gold, 1.4, 0.9);
	}
	const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
	g.addColorStop(0, pal.ocean0); g.addColorStop(1, pal.ocean1);
	ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
	if(rings){
		// 直接合成「地理 → 画面」一个矩阵;背面的点按方向推到圆边上,整块陆地仍是一条闭合路径
		const M = geoToHor(now), V = cam.m, T = new Array(9);
		for(let i = 0; i < 3; i += 1){ for(let j = 0; j < 3; j += 1){ T[i * 3 + j] = V[i * 3] * M[j] + V[i * 3 + 1] * M[3 + j] + V[i * 3 + 2] * M[6 + j]; } }
		ctx.save();
		ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.clip();
		ctx.beginPath();
		const { pts, ends, at } = r < 140 ? coarse : rings;
		for(let k = 0, i = 0; k < ends.length; k += 1){
			const from = i;
			let any = false;
			for(; i < ends[k]; i += 1){
				const p0 = pts[i * 3], p1 = pts[i * 3 + 1], p2 = pts[i * 3 + 2];
				let x = T[0] * p0 + T[1] * p1 + T[2] * p2, y = T[3] * p0 + T[4] * p1 + T[5] * p2;
				if(T[6] * p0 + T[7] * p1 + T[8] * p2 < 0){ const n = Math.sqrt(x * x + y * y) || 1; x /= n; y /= n; } else { any = true; }
				at[i * 2] = cx + r * x; at[i * 2 + 1] = cy - r * y;
			}
			if(!any){ continue; }
			ctx.moveTo(at[from * 2], at[from * 2 + 1]);
			for(let j = from + 1; j < i; j += 1){ ctx.lineTo(at[j * 2], at[j * 2 + 1]); }
			ctx.closePath();
		}
		ctx.fillStyle = pal.land; ctx.fill();
		ctx.strokeStyle = pal.land; ctx.lineWidth = 0.7; ctx.stroke();
		night(b, r);
		ctx.restore();
	}
	const rim = ctx.createRadialGradient(cx, cy, r * 0.72, cx, cy, r), s = pal.shade;
	rim.addColorStop(0, `rgba(${s}, 0)`); rim.addColorStop(1, `rgba(${s}, ${pal.dark ? 0.42 : 0.2})`);
	ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
	ctx.strokeStyle = pal.gold; ctx.globalAlpha = 0.72; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
	if(b.layers.subPoints){
		list.forEach((x)=>{
			if(x.kind !== 'planet' && x.kind !== 'minor'){ return; }
			const p = cam.project(x.hor.map((q)=>q * SIZE));
			if(p[2] <= 0){ return; }
			b.dot(p, (x.id === 'Sun' ? 3.6 : 2.5) + (r > 120 ? 0.8 : 0), bodyColor(pal, x, b.set.bodyColor));
			ctx.strokeStyle = pal.dark ? '#15233a' : '#ffffff'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.arc(p[0], p[1], x.id === 'Sun' ? 3.6 : 2.5, 0, TAU); ctx.stroke();
			b.hit(p, `b:${x.id}`, 7, 2);
		});
	}
	const me = cam.project([0, 0, SIZE]);
	if(me[2] > 0){ b.cross(me, 4.5, pal.pick, 2); b.hit(me, 'p:here', 9, 3); }
}

// 背着太阳的半边:从晨昏线往里一层层叠,边缘化开(晨昏蒙影那一段)
function night(b, r){
	const { ctx, cam } = b, sun = b.now.byId.Sun;
	if(!sun){ return; }
	const s = apply(cam.m, sun.hor), turn = Math.atan2(-s[1], s[0]), z = clamp(s[2], -1, 1);
	ctx.save();
	ctx.translate(cam.cx, cam.cy); ctx.rotate(turn);
	ctx.fillStyle = b.pal.dark ? 'rgba(3, 7, 20, 0.09)' : `rgba(${rgbOf('#3c4a66')}, 0.07)`;
	// 日下点方向为 +x:圆面上太阳高度为 h 的边界是一条半椭圆,背阳侧 = 它左边
	[6, 4, 2, 0, -2, -4, -6, -8, -11, -14].forEach((h)=>{
		const c = Math.sqrt(1 - z * z), off = Math.sin(h * D2R) * c * r, ry = Math.cos(h * D2R) * r, rx = Math.abs(z) * ry;
		ctx.beginPath();
		ctx.moveTo(off, -ry);
		ctx.ellipse(off, 0, Math.max(0.01, rx), ry, 0, -Math.PI / 2, Math.PI / 2, z > 0);
		ctx.lineTo(-r * 1.1, r * 1.1); ctx.lineTo(-r * 1.1, -r * 1.1); ctx.closePath(); ctx.fill();
	});
	ctx.restore();
}
