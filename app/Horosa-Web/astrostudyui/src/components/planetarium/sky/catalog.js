// 天文馆 · 星空目录:恒星(四档,按需读)、星名、深空天体、照片、星座与星官、月面地名。数据由 scripts/planetarium/build-sky-data.py 生成。
import { fromSpherical, unit, dot, R2D, D2R, clamp, norm360, constellationAt } from './vec';
import asterismsData from '../../../data/chineseAsterisms.json';
import wallsData from '../../../data/sanyuanWalls.json';
import linesData from '../../../data/constellationLines.json';
import boundsData from '../../../data/constellationBounds.json';

export const SKY_BASE = './planetarium/sky/';
const MAS = Math.PI / 180 / 3600 / 1000;
export const DSO_KINDS = {
	galaxy: [0, 1, 2, 3, 4, 21, 22, 25, 34], cluster: [5, 6, 8, 9], clouded: [16], globular: [7], nebula: [10, 13, 14, 15, 17, 19, 20, 23, 24], planetary: [11, 26, 27], dark: [12], remnant: [18, 31, 32], galaxies: [33], other: [28, 29, 30, 35, 36],
};
const KIND_OF = {};
Object.keys(DSO_KINDS).forEach((k)=>DSO_KINDS[k].forEach((n)=>{ KIND_OF[n] = k; }));
export const dsoKind = (type)=>KIND_OF[type] || 'nebula';

// 色指数 → 屏幕颜色(先换成温度,再按黑体近似;略提饱和,肉眼才分得出冷暖)
export function starTemperature(bv){ return 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62)); }
export function temperatureRgb(kelvin){
	const t = clamp(kelvin, 1500, 40000) / 100;
	const r = t <= 66 ? 255 : 329.698727446 * ((t - 60) ** -0.1332047592);
	const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * ((t - 60) ** -0.0755148492);
	const b = t >= 66 ? 255 : (t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307);
	const c = [r, g, b].map((x)=>clamp(x, 0, 255) / 255);
	const m = (c[0] + c[1] + c[2]) / 3;
	return c.map((x)=>clamp(m + (x - m) * 1.35, 0, 1));
}

// 一档恒星 → 画图与点选用的数组。xyz = J2000 方向;move = 每年的位移(自行 + 视向运动,单位弧度)
export function decodeStars(buffer, tier){
	const job = starJob(buffer, tier);
	job.run(tier.count);
	return job.out;
}
// 分段解:run(n) 往下解 n 颗,全解完回 true。暗星有几十万颗,一口气解完会让画面顿一下
export function starJob(buffer, tier){
	const { stride, count } = tier, view = new DataView(buffer), detailed = stride >= 32;
	const pos = new Float32Array(count * 3), move = new Float32Array(count * 3), mag = new Float32Array(count), bv = new Float32Array(count);
	let at = 0;
	const run = (n)=>{
		const end = Math.min(count, at + n);
		for(let i = at; i < end; i += 1){
			const o = i * stride;
			const ra = view.getUint32(o, true) / 4294967296 * 2 * Math.PI, de = view.getInt32(o + 4, true) / 4294967296 * Math.PI;
			const cr = Math.cos(ra), sr = Math.sin(ra), cd = Math.cos(de), sd = Math.sin(de);
			const x = cd * cr, y = cd * sr, z = sd;
			const pr = view.getInt16(o + 8, true) * MAS, pd = view.getInt16(o + 10, true) * MAS;
			let radial = 0;
			if(detailed){ radial = (view.getInt16(o + 22, true) / 10) * (view.getUint16(o + 20, true) * 0.02) / 4.74047 * MAS; }
			pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
			move[i * 3] = -sr * pr - sd * cr * pd + x * radial;
			move[i * 3 + 1] = cr * pr - sd * sr * pd + y * radial;
			move[i * 3 + 2] = cd * pd + z * radial;
			mag[i] = view.getInt16(o + 12, true) / 1000;
			bv[i] = view.getInt8(o + 14) / 50;
		}
		at = end;
		return at >= count;
	};
	return { run, get at(){ return at; }, out: { pos, move, mag, bv, count, view, stride, detailed, cells: tier.cells, from: tier.from, to: tier.to } };
}
const SLICE = 20000;                                                              // 一段解多少颗:一两毫秒的事
const pause = ()=>new Promise((r)=>{ setTimeout(r, 0); });

// 天区格子:中心方向 + 半径(弧度),放大时只画视野里的
export function cellCones(bands, sectors){
	const out = [];
	for(let b = 0; b < bands; b += 1){
		const lo = Math.asin(b / bands * 2 - 1) * R2D, hi = Math.asin((b + 1) / bands * 2 - 1) * R2D;
		for(let s = 0; s < sectors; s += 1){
			const a = s / sectors * 360, z = (s + 1) / sectors * 360;
			const pts = [];
			for(let i = 0; i <= 4; i += 1){ for(let j = 0; j <= 4; j += 1){ pts.push(fromSpherical(a + (z - a) * i / 4, lo + (hi - lo) * j / 4)); } }
			const c = unit(pts.reduce((m, p)=>[m[0] + p[0], m[1] + p[1], m[2] + p[2]], [0, 0, 0]));
			out.push({ dir: c, radius: Math.max(...pts.map((p)=>Math.acos(clamp(dot(p, c), -1, 1)))) });
		}
	}
	return out;
}

const getJson = (name)=>fetch(SKY_BASE + name).then((r)=>{ if(!r.ok){ throw new Error(`planetarium.asset.${name}`); } return r.json(); });
const getBuffer = (name)=>fetch(SKY_BASE + name).then((r)=>{ if(!r.ok){ throw new Error(`planetarium.asset.${name}`); } return r.arrayBuffer(); });

const FIRST_TIER = 'stars-1.bin';
function firstOf(list){ return Array.isArray(list) && list.length ? list[0] : ''; }

export class SkyCatalog{
	constructor(){
		this.meta = null;
		this.tiers = [null, null, null, null];
		this._loading = {};
		this.hip = new Map();            // 依巴谷编号 → [档, 序]
		this.names = new Map();          // 依巴谷编号 → 名字行
		this.dso = [];
		this.photos = [];
		this.photoCredits = [];
		this.figures = [];
		this.spans = [];
		this.features = {};
		this.cones = null;
		this.asterisms = asterismsData.asterisms;
		this.walls = wallsData.walls;
		this.lines = linesData.constellations;
		this.bounds = boundsData.constellations;
		this.listeners = new Set();
	}

	// 几个画面共用一份目录:各自登记「又到了一批」要做的事,返回撤销
	watch(fn){ this.listeners.add(fn); return ()=>{ this.listeners.delete(fn); }; }

	changed(){ this.listeners.forEach((fn)=>fn()); }

	// 下面几个 load* 取的是随包的静态文件,一个目录实例各只取一次(记着那次的 Promise),没有先发后回的问题
	// 开场要的:星名表 + 肉眼可见的一档 + 星座
	loadCore(){
		if(!this._core){ this._core = this.readCore().catch((e)=>{ this._core = null; throw e; }); }
		return this._core;
	}

	async readCore(){
		// 三样一起取:肉眼可见的那一档不等星名表。取坏了重取时,只认最后这一回
		const seq = this.readSeq = (this.readSeq || 0) + 1;
		this._loading = {};
		const first = getBuffer(FIRST_TIER);
		first.catch(()=>{});
		const [meta, figures] = await Promise.all([getJson('stars.json'), getJson('figures.json')]);
		if(seq !== this.readSeq){ return this; }
		this.first = first;
		this.meta = meta;
		this.cones = cellCones(meta.bands, meta.sectors);
		meta.stars.forEach((r)=>{ this.names.set(r[0], { hip: r[0], names: r[1] || [], zh: r[2] || [], ja: r[3] || '', bayer: r[4] || [], variable: r[5] || null, double: r[6] || null }); });
		this.figures = figures.constellations;
		this.spans = figures.spans;
		this.figureByKey = this.figures.reduce((m, f)=>{ m[f.k] = f; return m; }, {});
		await this.loadTier(0);
		if(seq === this.readSeq){ this.changed(); }
		return this;
	}

	loadTier(t){
		if(this.tiers[t] || !this.meta){ return Promise.resolve(this.tiers[t]); }
		if(!this._loading[t]){
			const info = this.meta.tiers[t], seq = this.readSeq;
			this._loading[t] = (this.first && info.file === FIRST_TIER ? this.first : getBuffer(info.file)).then(async (buf)=>{
				if(seq !== this.readSeq){ return this.tiers[t]; }
				this.first = null;
				const job = starJob(buf, info), d = job.out;
				for(let from = 0, done = false; !done; from = job.at){
					done = job.run(SLICE);
					if(d.detailed){ for(let i = from; i < job.at; i += 1){ const h = d.view.getUint32(i * d.stride + 16, true); if(h && !this.hip.has(h)){ this.hip.set(h, [t, i]); } } }
					if(!done){ await pause(); if(seq !== this.readSeq){ return this.tiers[t]; } }
				}
				this.tiers[t] = d;
				this.changed();
				return d;
			}, (e)=>{ if(seq === this.readSeq){ this._loading[t] = null; this.first = null; } throw e; });
		}
		return this._loading[t];
	}

	loadDeep(){
		if(!this._deep){
			this._deep = Promise.all([getJson('dso.json'), getJson('photos.json')]).then(([d, p])=>{
				this.dso = d.objects.map((r, i)=>({ i, ids: r[0], ra: r[1], dec: r[2], mag: r[3], type: r[4], kind: dsoKind(r[4]), maj: r[5], min: r[6], pa: r[7], dist: r[8], names: r[9] || [], tr: r[10] || null, found: r[11] || null, zhOld: r[12] || '', morph: r[13] || '', dir: fromSpherical(r[1], r[2]) }));
				this.photoCredits = p.credits;
				this.photos = p.photos.map((r, i)=>{
					const c = [0, 1, 2, 3].map((k)=>fromSpherical(r[1][k * 2], r[1][k * 2 + 1]));
					const mid = unit([0, 1, 2].map((k)=>c[0][k] + c[1][k] + c[2][k] + c[3][k]));
					return { i, file: r[0], corners: c, uv: r[2], brightness: r[3], credit: p.credits[r[4]], dir: mid, radius: Math.max(...c.map((x)=>Math.acos(clamp(dot(x, mid), -1, 1)))) };
				});
				this.dso.forEach((o)=>{ o.photo = this.photoOf(o); });
				this.changed();
			}, (e)=>{ this._deep = null; throw e; });
		}
		return this._deep;
	}

	loadFeatures(){
		if(!this._features){ this._features = getJson('features.json').then((d)=>{ this.features = d; this.changed(); }, (e)=>{ this._features = null; throw e; }); }
		return this._features;
	}

	// 一颗星的资料
	star(tier, i){
		const d = this.tiers[tier];
		if(!d || i < 0 || i >= d.count){ return null; }
		const o = i * d.stride, out = { kind: 'star', key: `s${tier}.${i}`, tier, index: i, mag: d.mag[i], bv: d.bv[i], pos: [d.pos[i * 3], d.pos[i * 3 + 1], d.pos[i * 3 + 2]], move: [d.move[i * 3], d.move[i * 3 + 1], d.move[i * 3 + 2]], pmRa: d.view.getInt16(o + 8, true), pmDec: d.view.getInt16(o + 10, true) };
		if(d.detailed){
			out.hip = d.view.getUint32(o + 16, true);
			out.parallax = d.view.getUint16(o + 20, true) * 0.02;
			out.rv = d.view.getInt16(o + 22, true) / 10;
			out.spectrum = this.meta.spectra[d.view.getUint16(o + 24, true)] || '';
			out.hr = d.view.getUint16(o + 26, true);
			out.hd = d.view.getUint32(o + 28, true);
			out.info = out.hip ? this.names.get(out.hip) || null : null;
		}
		return out;
	}

	// 这颗星属于哪个星官
	asterismOf(hip){
		if(!this._asterismOf){ this._asterismOf = new Map(); this.asterisms.forEach((a, i)=>a.stars.forEach((s)=>{ if(s.hip && !this._asterismOf.has(s.hip)){ this._asterismOf.set(s.hip, i); } })); }
		const i = this._asterismOf.get(hip);
		return i === undefined ? null : { i, name: this.asterisms[i].name, english: this.asterisms[i].english };
	}

	// 一个星座里最亮的几颗
	brightestIn(key, n){
		const d = this.tiers[0], out = [];
		if(!d){ return out; }
		for(let i = 0; i < d.count && out.length < n; i += 1){ if(constellationAt([d.pos[i * 3], d.pos[i * 3 + 1], d.pos[i * 3 + 2]], this.spans) === key){ out.push(this.star(0, i)); } }
		return out;
	}

	starByHip(hip){ const k = this.hip.get(hip); return k ? this.star(k[0], k[1]) : null; }

	// 照片中心落在天体圆面里(或离得很近)的那张
	photoOf(o){
		let best = null, near = Math.max(o.maj, 6) / 60 * D2R * 0.6;
		this.photos.forEach((p)=>{ const a = Math.acos(clamp(dot(p.dir, o.dir), -1, 1)); if(a < near && a < p.radius){ near = a; best = p; } });
		return best;
	}
}

// 名字按界面语言取:中文用中国星名,英文用通用名,日文优先片假名
export function starName(star, mode){
	const n = star.info;
	if(n){
		if(mode === 'en'){ if(n.names.length){ return n.names[0]; } }
		else if(mode === 'ja'){ if(n.ja || n.names.length){ return n.ja || n.names[0]; } }
		else if(n.zh.length){ return n.zh[0]; }
		if(n.bayer.length){ return n.bayer[0]; }
		if(n.names.length){ return n.names[0]; }
		if(n.zh.length){ return n.zh[0]; }
	}
	if(star.hip){ return `HIP ${star.hip}`; }
	if(star.hd){ return `HD ${star.hd}`; }
	return '';
}
const LANG_INDEX = { hans: 0, hant: 1, ja: 2 };
export function translated(tr, english, mode){ return (mode !== 'en' && tr && tr[LANG_INDEX[mode]]) || (mode === 'hant' && tr && tr[0]) || english || ''; }
// 日文没有通行名的,写编号,不拿英文绰号顶上(绰号仍列在别名里)
const DSO_JA = { 'M 44': 'プレセペ星団' };
export function dsoName(o, mode){ return mode === 'ja' ? (o.tr && o.tr[2]) || DSO_JA[o.ids[0]] || o.ids[0] : translated(o.tr, firstOf(o.names), mode) || o.ids[0]; }
// 日文的星座名一律带「座」字
export function figureName(f, mode){ const n = mode === 'en' ? f.la : translated(f.tr, f.la, mode); return mode === 'ja' && f.tr && n === f.tr[2] && !/座$/.test(n) ? `${n}座` : n; }
export const magnitudeLimitForFov = (fovDeg, base)=>base + clamp(Math.log2(60 / Math.max(fovDeg, 0.05)), -0.6, 12) * 0.85;
export const raHours = (deg)=>norm360(deg) / 15;

// 全软件共用的一份:天文馆与别的星空画面不各读一遍
let shared = null;
export function sharedCatalog(){ if(!shared){ shared = new SkyCatalog(); } return shared; }
