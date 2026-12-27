// 天空化成平面盘 · 镜头:从天球里面看(立体投影)到天球外面俯视黄道(正投影),是同一族投影,可以连续过渡。
//
// 投影中心在天球中心背后 D 倍半径处(视线反方向),画面垂直于视线:
//     x = v·右 × (D + 1) / (D + v·前)
// D = 1 就是立体投影(天文馆站在地面看的那种);D → ∞ 就是正投影(从极远处看一颗透明的天球)。
// 所以镜头只要从天球里往后退、退出球面、再转到黄道北极正上方,全程不翻面、不跳。
// 坐标一律用黄道直角坐标(x 指春分点,z 指黄道北极),单位球。
const D2R = Math.PI / 180;
export const lerp = (a, b, t)=>a + (b - a) * t;
export const clamp01 = (t)=>Math.max(0, Math.min(1, t));
export const ease = (t)=>{ const x = clamp01(t); return x * x * x * (x * (x * 6 - 15) + 10); };
// 某一段里的进度:整条时间线 t 落在 [a, b] 里走了多少(已缓动)
export const span = (t, a, b)=>ease((t - a) / (b - a));

export function ecliptic(lon, lat){ const c = Math.cos(lat * D2R); return [c * Math.cos(lon * D2R), c * Math.sin(lon * D2R), Math.sin(lat * D2R)]; }
export const dot = (a, b)=>a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b)=>[a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export function unit(v){ const n = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / n, v[1] / n, v[2] / n]; }

// 俯视黄道、上升点在正左的那个镜头(平面盘的样子):右 = 下降点,上 = 上升点之前 90°,前 = 从北极往下
export function chartFrame(asc){ const a = asc * D2R; return [[-Math.cos(a), -Math.sin(a), 0], [Math.sin(a), -Math.cos(a), 0], [0, 0, -1]]; }
// 视线 f、上方大致朝 up 的镜头
export function lookFrame(f, up){ const r = unit(cross(f, up)); return [r, cross(r, f), f]; }

// 三行旋转矩阵 ↔ 四元数,用来平滑转镜头。(右, 上, 前)是左手系,换成(右, 上, 后)才是真旋转
const flip = (m)=>[m[0], m[1], [-m[2][0], -m[2][1], -m[2][2]]];
function toQuat(m){
	const [[a, b, c], [d, e, f], [g, h, i]] = m, t = a + e + i;
	if(t > 0){ const s = Math.sqrt(t + 1) * 2; return [s / 4, (h - f) / s, (c - g) / s, (d - b) / s]; }
	if(a > e && a > i){ const s = Math.sqrt(1 + a - e - i) * 2; return [(h - f) / s, s / 4, (b + d) / s, (c + g) / s]; }
	if(e > i){ const s = Math.sqrt(1 + e - a - i) * 2; return [(c - g) / s, (b + d) / s, s / 4, (f + h) / s]; }
	const s = Math.sqrt(1 + i - a - e) * 2; return [(d - b) / s, (c + g) / s, (f + h) / s, s / 4];
}
function fromQuat([w, x, y, z]){
	return [
		[1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)],
		[2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
		[2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)],
	];
}
export function turn(from, to, t){
	if(t <= 0){ return from; }
	if(t >= 1){ return to; }
	const p = toQuat(flip(from));
	let q = toQuat(flip(to)), c = p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3];
	if(c < 0){ q = q.map((v)=>-v); c = -c; }
	const o = Math.acos(Math.min(1, c)), s = Math.sin(o);
	const a = s < 1e-6 ? 1 - t : Math.sin((1 - t) * o) / s, b = s < 1e-6 ? t : Math.sin(t * o) / s;
	const m = p.map((v, i)=>v * a + q[i] * b), n = Math.hypot(...m);
	return flip(fromQuat(m.map((v)=>v / n)));
}

// 镜头 = { frame, k: 1 / D(1 = 立体投影,0 = 正投影), scale: 画面中心每弧度多少像素, x, y: 视线落点 }
export function project(cam, v){
	const f = dot(cam.frame[2], v), w = 1 + cam.k * f;
	if(w < 0.06){ return null; }                                                  // 镜头背后
	const m = cam.scale * (1 + cam.k) / w;
	return [cam.x + dot(cam.frame[0], v) * m, cam.y - dot(cam.frame[1], v) * m, f];
}
export function between(a, b, t){
	// 倍率按比例变,不按差值变:从视场 4° 拉到整球时前半程才不会一晃而过
	return { frame: turn(a.frame, b.frame, span(t, 0.12, 1)), k: lerp(a.k, b.k, span(t, 0, 0.82)), scale: Math.exp(lerp(Math.log(a.scale), Math.log(b.scale), span(t, 0, 0.9))), x: lerp(a.x, b.x, ease(t)), y: lerp(a.y, b.y, ease(t)) };
}

// 过黄道上某点与另一方向的大圆(地平圈过上升点与天顶之外的东点……):返回 n 个方向;第一个点就是 a
export function greatCircle(a, pole, n = 120){
	const u = unit(a), w = unit(cross(pole, u)), out = [];
	for(let i = 0; i <= n; i += 1){ const t = i / n * 2 * Math.PI; out.push([u[0] * Math.cos(t) + w[0] * Math.sin(t), u[1] * Math.cos(t) + w[1] * Math.sin(t), u[2] * Math.cos(t) + w[2] * Math.sin(t)]); }
	return out;
}
// 大圆收成一根轴:沿轴的分量留着,离轴的分量收掉(地平圈 → 升降轴,子午圈 → 天顶天底轴)
export function foldToAxis(points, a, t){
	const u = unit(a);
	return t <= 0 ? points : points.map((p)=>{ const d = dot(p, u); return [lerp(p[0], u[0] * d, t), lerp(p[1], u[1] * d, t), lerp(p[2], u[2] * d, t)]; });
}
// 沿黄纬落到黄道上:天体 → 它的黄经所在
export function dropToEcliptic(lon, lat, t){ return ecliptic(lon, lat * (1 - t)); }

const wrap180 = (d)=>((d + 540) % 360 + 360) % 360 - 180;
/**
 * 盘上的黄道圈和俯视天球差多少度(逆时针为正):各家的盘朝向不同(上升在左 / 子在下 / 白羊在上……),照着星的落点量出来。
 * 盘上写着「罗、计」两个字的可能与南北交点对调过,量方位不用它们,量完再认:哪个字离得近就归哪个交点。
 * @param {Array} bodies [{ id, lon }] @param {object} at 天体标识 → { x, y } @param {{x, y}} ring 圈心 @param {number} asc
 * @returns {{ turn: number, swap: boolean }} turn 为 null = 不是同一种转法(顺时针的盘),不转圈、直接飞过去
 */
export function fitRing(bodies, at, ring, asc){
	const NODES = ['North Node', 'South Node'], seen = (id)=>at[id] && Math.atan2(ring.y - at[id].y, at[id].x - ring.x) / D2R, flat = (lon)=>180 + lon - asc;
	let sx = 0, sy = 0, mx = 0, my = 0, n = 0;
	bodies.forEach((b)=>{
		if(!at[b.id] || NODES.includes(b.id)){ return; }
		const a = seen(b.id), d = (a - flat(b.lon)) * D2R, m = (a + flat(b.lon)) * D2R;
		sx += Math.cos(d); sy += Math.sin(d); mx += Math.cos(m); my += Math.sin(m); n += 1;
	});
	const fit = n ? Math.hypot(sx, sy) / n : 0;
	if(!n || fit < 0.8 || Math.hypot(mx, my) / n > fit){ return { turn: null, swap: false }; }
	const turned = Math.atan2(sy, sx) / D2R, north = bodies.find((b)=>b.id === NODES[0]);
	return { turn: wrap180(turned), swap: !!(north && at[NODES[0]] && at[NODES[1]] && Math.abs(wrap180(seen(NODES[0]) - flat(north.lon) - turned)) > 90) };
}
// 绕圆心走弧线的过渡(不从圆心中间穿过去)
export function arc(from, to, c, t){
	const a = Math.atan2(from[1] - c.y, from[0] - c.x), b = Math.atan2(to[1] - c.y, to[0] - c.x), p = a + wrap180((b - a) / D2R) * D2R * t;
	const r = lerp(Math.hypot(from[0] - c.x, from[1] - c.y), Math.hypot(to[0] - c.x, to[1] - c.y), t);
	return [c.x + Math.cos(p) * r, c.y + Math.sin(p) * r];
}
// 天球画布的中心落在动画那块的哪里(布局像素;box = 动画盖住的矩形,不给就当与画布同一块)
export function stageCentre(canvas, box, w, h){
	const r = box ? canvas.getBoundingClientRect() : null, k = r && r.width ? r.width / w : 1;
	return r ? [(r.left - box.left) / k + w / 2, (r.top - box.top) / k + h / 2] : [w / 2, h / 2];
}
