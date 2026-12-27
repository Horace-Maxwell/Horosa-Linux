// 浑天仪 · 银河:全景照片收成一张小表(整个天球摊成八面体的一方),画时逐格反查方向取浓淡,铺在一张小画布上再放大贴一次。
// 一帧只贴一次图,照片里的分叉与暗带也留得住;照片按赤道坐标铺,左边 = 赤经 90 度,向右赤经减小。
import { mul, D2R } from '../../planetarium/sky/vec';
import { SKY_BASE } from '../../planetarium/sky/catalog';
import { dayness } from './ground';

const W = 360, H = 180, SIDE = 256, HALF = (SIDE - 1) / 2, CELL = 5;

// 横竖各抹三遍,近似高斯;横向按赤纬放宽,极区不挤
function soften(src, half){
	let a = src;
	for(let pass = 0; pass < 3; pass += 1){
		const b = new Float32Array(W * H), c = new Float32Array(W * H);
		for(let y = 0; y < H; y += 1){
			const r = Math.min(80, Math.round(half / Math.max(0.03, Math.cos((89.5 - y) * D2R)))), n = r * 2 + 1;
			let sum = 0;
			for(let i = -r; i <= r; i += 1){ sum += a[y * W + ((i % W) + W) % W]; }
			for(let x = 0; x < W; x += 1){ b[y * W + x] = sum / n; sum += a[y * W + (x + r + 1) % W] - a[y * W + ((x - r) % W + W) % W]; }
		}
		for(let x = 0; x < W; x += 1){ for(let y = 0; y < H; y += 1){ let sum = 0, n = 0; for(let i = -half; i <= half; i += 1){ const q = y + i; if(q >= 0 && q < H){ sum += b[q * W + x]; n += 1; } } c[y * W + x] = sum / n; } }
		a = c;
	}
	return a;
}

// 浓淡 → 不透明度(255 = 全不透)
const strength = (gain, w)=>Math.round(255 * (1 - Math.exp(-gain * w * (0.55 + 0.9 * w))));

/** 亮度(每度一格)→ 三张表:球外看的近侧、远侧,抬头看。横竖各 SIDE 格,方向 → 格子见 spot */
export function milkyTable(light){
	const soft = soften(light, 1), out = { near: new Uint8Array(SIDE * SIDE), far: new Uint8Array(SIDE * SIDE), dome: new Uint8Array(SIDE * SIDE) };
	for(let j = 0; j < SIDE; j += 1){
		for(let i = 0; i < SIDE; i += 1){
			let x = i / HALF - 1, y = j / HALF - 1;
			const z = 1 - Math.abs(x) - Math.abs(y);
			if(z < 0){ const t = (1 - Math.abs(y)) * (x < 0 ? -1 : 1); y = (1 - Math.abs(x)) * (y < 0 ? -1 : 1); x = t; }
			const ra = Math.atan2(y, x) / D2R, dec = Math.asin(z / (Math.hypot(x, y, z) || 1)) / D2R;
			const w = soft[Math.min(H - 1, Math.max(0, Math.floor(90 - dec))) * W + Math.min(W - 1, Math.floor((((0.25 - ra / 360) % 1) + 1) % 1 * W))], k = j * SIDE + i;
			out.near[k] = strength(1.35, w); out.far[k] = strength(0.32, w); out.dome[k] = strength(2.8, w);
		}
	}
	return out;
}

/** 把照片收成表;交回 done(表)。取不到 = 不画银河,别的照常 */
export function loadMilky(done){
	const img = new Image();
	img.onload = ()=>{
		let table = null;
		try{
			const c = document.createElement('canvas');
			c.width = W; c.height = H;
			const g = c.getContext('2d', { willReadFrequently: true });
			g.drawImage(img, 0, 0, W, H);
			const d = g.getImageData(0, 0, W, H).data, l = new Float32Array(W * H);
			for(let i = 0; i < l.length; i += 1){ l[i] = Math.min(1, Math.max(0, ((d[i * 4] * 0.35 + d[i * 4 + 1] * 0.4 + d[i * 4 + 2] * 0.25) / 255 - 0.1) * 2.1)); }
			table = milkyTable(l);
		}catch(e){ table = null; }
		done(table);
	};
	img.src = `${SKY_BASE}milkyway.webp`;
}

// 一个方向落在表的哪一格(横、竖两个小数,写进 at)
const at = new Float64Array(2);
export function spot(x, y, z){
	const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y, k = 1 / (ax + ay + (z < 0 ? -z : z));
	let u = x * k, v = y * k;
	if(z < 0){ u = (1 - ay * k) * (x < 0 ? -1 : 1); v = (1 - ax * k) * (y < 0 ? -1 : 1); }
	at[0] = (u + 1) * HALF; at[1] = (v + 1) * HALF;
	return at;
}
/** 表里取一格;between = 四邻平滑过去(放大看时用) */
export function lookup(t, x, y, z, between){
	const p = spot(x, y, z), a = p[0], b = p[1];
	if(!between){ return t[((b + 0.5) | 0) * SIDE + ((a + 0.5) | 0)]; }
	const i = a >= SIDE - 1 ? SIDE - 2 : a | 0, j = b >= SIDE - 1 ? SIDE - 2 : b | 0, s = a - i, r = b - j, k = j * SIDE + i;
	return (t[k] * (1 - s) + t[k + 1] * s) * (1 - r) + (t[k + SIDE] * (1 - s) + t[k + SIDE + 1] * s) * r;
}

function fillGlobe(d, nx, ny, x0, y0, step, T, table, between){
	const { near, far } = table, [m0, m1, m2, m3, m4, m5, m6, m7, m8] = T;
	let o = 3;
	for(let j = 0; j < ny; j += 1){
		const py = y0 - j * step, a0 = py * m3, a1 = py * m4, a2 = py * m5;
		for(let i = 0; i < nx; i += 1, o += 4){
			const px = x0 + i * step, q = px * px + py * py;
			if(q > 1.06){ d[o] = 0; continue; }
			const z = q < 1 ? Math.sqrt(1 - q) : 0, x = px * m0 + a0, y = px * m1 + a1, w = px * m2 + a2, zx = z * m6, zy = z * m7, zz = z * m8;
			const n = lookup(near, x + zx, y + zy, w + zz, between);
			d[o] = n + lookup(far, x - zx, y - zy, w - zz, between) * (1 - n / 255);
		}
	}
}
function fillDome(d, nx, ny, x0, y0, step, T, table, between, up){
	const { dome } = table, [m0, m1, m2, m3, m4, m5, m6, m7, m8] = T, [, , , , , , u0, u1, u2] = up;
	let o = 3;
	for(let j = 0; j < ny; j += 1){
		const b = y0 - j * step;
		for(let i = 0; i < nx; i += 1, o += 4){
			const a = x0 + i * step, q = a * a + b * b, z = (1 - q) / (1 + q), px = a * (1 + z), py = b * (1 + z);
			const x = px * m0 + py * m3 + z * m6, y = px * m1 + py * m4 + z * m7, w = px * m2 + py * m5 + z * m8, h = (u0 * x + u1 * y + u2 * w) * 14 + 1;
			d[o] = h <= 0 ? 0 : lookup(dome, x, y, w, between) * (h < 1 ? h : 1);                 // 到地平线下就收掉,不透过地面
		}
	}
}

let sheet = null;
export function milkyWay(b, field){
	const t = field.milky;
	if(!t){ return; }
	const { ctx, cam, now, globe } = b, shade = globe || !b.layers.air ? 1 : 1 - 0.8 * dayness(now.byId.Sun);
	// 放得越大,照片在画面上越平缓,格子也跟着放宽
	const near = cam.zoom > 1.8, cell = near ? Math.min(18, CELL * cam.zoom / 1.8) : CELL;
	const R = globe ? cam.R * Math.max(1, b.set.starShell) : 2 * cam.R, x0 = globe ? Math.max(0, cam.cx - R) : 0, y0 = globe ? Math.max(0, cam.cy - R) : 0, x1 = globe ? Math.min(b.w, cam.cx + R) : b.w, y1 = globe ? Math.min(b.h, cam.cy + R) : b.h;
	const nx = Math.ceil((x1 - x0) / cell) + 1, ny = Math.ceil((y1 - y0) / cell) + 1;
	if(nx < 2 || ny < 2){ return; }
	if(!sheet || sheet.nx !== nx || sheet.ny !== ny){
		const c = document.createElement('canvas');
		c.width = nx; c.height = ny;
		const g = c.getContext('2d', { willReadFrequently: true });
		sheet = { nx, ny, c, g, data: g.createImageData(nx, ny), tone: null };
	}
	const d = sheet.data.data;
	if(sheet.tone !== b.pal.milky){ const rgb = b.pal.milky.split(',').map(Number); for(let i = 0; i < d.length; i += 4){ d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; } sheet.tone = b.pal.milky; }
	(globe ? fillGlobe : fillDome)(d, nx, ny, (x0 - cam.cx) / R, (cam.cy - y0) / R, cell / R, mul(cam.m, now.j2000ToHor), t, near, now.j2000ToHor);
	sheet.g.putImageData(sheet.data, 0, 0);
	ctx.globalAlpha = shade;
	// 每格的数落在格心上:贴的时候往左上让半格
	ctx.drawImage(sheet.c, 0, 0, nx, ny, x0 - cell / 2, y0 - cell / 2, nx * cell, ny * cell);
	ctx.globalAlpha = 1;
}
