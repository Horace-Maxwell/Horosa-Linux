// 浑天仪 · 星空:恒星、星官与星座连线、北斗指极、三垣、星云星团、星名。星表用全站那一份,这里只管怎么画。
import { apply, mul, fromSpherical, unit, D2R, clamp } from '../../planetarium/sky/vec';
import { temperatureRgb, starTemperature, starName, dsoName, figureName } from '../../planetarium/sky/catalog';
import { currentScriptMode } from '../../../utils/scriptMode';
import { TAU, arcBetween } from './brush';
import { ABOVE, AROUND } from './labels';
import { MANSION_GROUP } from './names';
import { onRing } from './ground';
import { loadMilky } from './milky';
import { MANSIONS } from '../../planetarium/sky/lines';

const dirOf = (s)=>fromSpherical(s.ra, s.decl);
const BINS = 7, MAGS = 9;
const binOf = (bv)=>clamp(Math.round((bv + 0.3) / 2 * (BINS - 1)), 0, BINS - 1);
const BIN_COLORS = Array.from({ length: BINS }, (_, i)=>{ const c = temperatureRgb(starTemperature(i / (BINS - 1) * 2 - 0.3)); return c.map((x)=>Math.round((0.35 + 0.65 * x) * 255)); });

/** 星空里不随时刻变的部分:连线的方向、色档、银河取样。星表到齐后建一次 */
export class StarField{
	constructor(catalog){
		this.catalog = catalog;
		this.asterisms = catalog.asterisms.map((a, i)=>{
			const main = a.mansion && a.name === a.mansion;
			return { i, name: a.name, english: a.english, dirs: a.stars.map(dirOf), hips: a.stars.map((s)=>s.hip), lines: a.lines || [], main, dipper: a.name === '北斗', group: main ? MANSION_GROUP(a.name.charAt(0)) : -1, src: a };
		});
		this.walls = catalog.walls.map((w, i)=>({ i, name: w.name, dirs: w.stars.map(dirOf) }));
		this.figures = catalog.lines.map((c)=>({ key: c.abbr, lines: c.lines.map((l)=>l.map(dirOf)) }));
		this.bounds = catalog.bounds.map((c)=>c.lines.map((l)=>l.map(dirOf)));
		this.leads = new Set(MANSIONS.map((m)=>m[1]));
		this.milky = null;
		this.colors = null;
	}

	/** 银河的浓淡表:要画时才取,到了补画 */
	wantMilky(done){
		if(this.milky || this.milkyAsked || typeof Image === 'undefined'){ return; }
		this.milkyAsked = true;
		loadMilky((t)=>{ this.milky = t; if(t){ done(); } });
	}

	/** 连线那几层会写到的名字:[字, 字号, 已是界面语言] */
	wordList(mode){
		const en = mode === 'en', by = this.catalog.figureByKey || {};
		return this.asterisms.map((a)=>[en && a.english ? a.english : a.name, a.main ? 13 : 12, en && !!a.english]).concat(Object.keys(by).map((k)=>[figureName(by[k], mode), 12, true]));
	}

	// 恒星此刻(年代)的方向:自行累积到肉眼分得出时才重算
	places(years){
		const d = this.catalog.tiers[0];
		if(!d){ return null; }
		if(!this.pos || Math.abs(years - this.posYears) > 40){
			const n = d.count, p = new Float32Array(n * 3);
			for(let i = 0; i < n; i += 1){
				const x = d.pos[i * 3] + d.move[i * 3] * years, y = d.pos[i * 3 + 1] + d.move[i * 3 + 1] * years, z = d.pos[i * 3 + 2] + d.move[i * 3 + 2] * years, l = Math.hypot(x, y, z) || 1;
				p[i * 3] = x / l; p[i * 3 + 1] = y / l; p[i * 3 + 2] = z / l;
			}
			this.pos = p; this.posYears = years;
			if(!this.bins){ this.bins = new Uint8Array(n); for(let i = 0; i < n; i += 1){ this.bins[i] = binOf(d.bv[i]); } }
		}
		return this.pos;
	}
}

const puffs = {};
function puff(rgb){
	if(!puffs[rgb]){
		const c = document.createElement('canvas');
		c.width = 64; c.height = 64;
		const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
		r.addColorStop(0, `rgba(${rgb}, 1)`); r.addColorStop(0.4, `rgba(${rgb}, 0.42)`); r.addColorStop(1, `rgba(${rgb}, 0)`);
		g.fillStyle = r; g.fillRect(0, 0, 64, 64);
		puffs[rgb] = c;
	}
	return puffs[rgb];
}

/** 全部恒星。按颜色 × 星等分批,一批一条路径;亮星另加一圈光 */
export function starPoints(b, field){
	const { ctx, cam, now, set, pal } = b, d = field.catalog.tiers[0], pos = field.places((now.jd - 2451545) / 365.25);
	if(!pos){ return; }
	const T = mul(cam.m, now.j2000ToHor), up = now.j2000ToHor, globe = b.globe, shell = globe ? set.starShell : 1, R = cam.R, { cx, cy } = cam;
	const zr = Math.min(1.8, 0.74 + cam.zoom * 0.28) * clamp(cam.R / cam.zoom / 300, 0.72, 1) * set.starSize, limit = set.starLimit + Math.min(1.2, Math.log2(cam.zoom) * 0.5);
	const batch = new Map(), glows = [], light = set.starLight;
	const nearHit = limit < 4 || cam.zoom > 1.4;
	for(let i = 0; i < d.count; i += 1){
		const mag = d.mag[i];
		if(mag > limit){ continue; }
		const a = pos[i * 3], e = pos[i * 3 + 1], c = pos[i * 3 + 2];
		const x = T[0] * a + T[1] * e + T[2] * c, y = T[3] * a + T[4] * e + T[5] * c, z = T[6] * a + T[7] * e + T[8] * c;
		let sx, sy, front;
		if(globe){ sx = cx + R * shell * x; sy = cy - R * shell * y; front = z > 0; }
		else { if(z < -0.42){ continue; } const k = 2 * R / (1 + z); sx = cx + k * x; sy = cy - k * y; front = up[6] * a + up[7] * e + up[8] * c > 0; }
		if(sx < -4 || sy < -4 || sx > b.w + 4 || sy > b.h + 4){ continue; }
		const r = Math.max(0.55, 2.9 - mag * 0.48) * zr, key = (field.bins[i] * MAGS + clamp(Math.round(mag) + 1, 0, MAGS - 1)) * 2 + (front ? 1 : 0);
		let l = batch.get(key);
		if(!l){ l = []; batch.set(key, l); }
		l.push(sx, sy, r);
		if(front && mag < 1.8){ glows.push([sx, sy, r, field.bins[i], mag]); }
		if(front && (mag < 3.4 || nearHit)){ b.hits.push([sx, sy, `s:0.${i}`, mag < 2 ? 13 : 9, mag < 2 ? 1 : 0]); }
	}
	const tone = (bin)=>(pal.starOwn ? pal.star : (pal.dark ? `rgb(${BIN_COLORS[bin].join(', ')})` : pal.star));
	batch.forEach((l, key)=>{
		const front = key & 1, k = key >> 1, bin = Math.floor(k / MAGS), mag = k % MAGS - 1;
		ctx.fillStyle = tone(bin);
		ctx.globalAlpha = clamp((front ? 1 : 0.17) * clamp(1.08 - mag * 0.12, 0.36, 1) * light, 0, 1);
		ctx.beginPath();
		for(let i = 0; i < l.length; i += 3){ const r = l[i + 2]; if(r < 0.85){ ctx.rect(l[i] - r, l[i + 1] - r, r * 2, r * 2); } else { ctx.moveTo(l[i] + r, l[i + 1]); ctx.arc(l[i], l[i + 1], r, 0, TAU); } }
		ctx.fill();
	});
	if(pal.dark){
		glows.forEach(([x, y, r, bin, mag])=>{ const s = r * (3.2 + Math.max(0, 1.2 - mag) * 1.4); ctx.globalAlpha = clamp(0.34 * light, 0, 0.7); ctx.drawImage(puff(BIN_COLORS[bin].join(', ')), x - s, y - s, s * 2, s * 2); });
	}
	ctx.globalAlpha = 1;
}

// 一组连线。lines = [[i, j], …] 或整条多段线;近侧实、远侧淡
function strokeLinks(b, P, links, color, width, near, far){
	const { ctx } = b;
	ctx.strokeStyle = color; ctx.lineWidth = width;
	for(let pass = 0; pass < 2; pass += 1){
		ctx.beginPath();
		let any = false;
		links.forEach(([i, j])=>{ const p = P[i], q = P[j]; if(!p || !q || p.side < 0 || q.side < 0 || Math.min(p.side, q.side) !== pass){ return; } ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); any = true; });
		if(any){ ctx.globalAlpha = pass ? near : far; ctx.stroke(); }
	}
	ctx.globalAlpha = 1;
}
function placed(b, dirs){
	const m = b.now.j2000ToHor;
	return dirs.map((d)=>{ const v = apply(m, d), p = b.cam.project(v); p.side = b.globe ? (p[2] > 0 ? 1 : 0) : (p[2] > 0 ? (v[2] > 0 ? 1 : 0) : -1); return p; });
}
const chain = (n)=>Array.from({ length: Math.max(0, n - 1) }, (_, i)=>[i, i + 1]);
function centre(P){ let x = 0, y = 0; if(!P.length || P.some((p)=>p.side < 1)){ return null; } P.forEach((p)=>{ x += p[0]; y += p[1]; }); return [x / P.length, y / P.length]; }

export function asterismLines(b, field){
	const { layers: L, pal } = b, en = currentScriptMode() === 'en';
	field.asterisms.forEach((a)=>{
		if(a.dipper){ return; }
		if(a.main ? !(L.mansionLines || L.asterisms) : !L.asterisms){ return; }
		const P = placed(b, a.dirs), color = a.main ? pal.mansion[a.group] : pal.asterism;
		strokeLinks(b, P, a.lines, color, a.main ? 1.2 : 1, a.main ? 0.66 : 0.42, 0.12);
		const c = L.starNames ? centre(P) : null;
		if(!c || !b.inside(c, -10)){ return; }
		// 宿带开着时宿名已写在带上,这里不重复(放大后再写)
		if(a.main && L.mansions && b.cam.zoom < 1.8){ return; }
		b.word(en && a.english ? a.english : a.name, c, a.main ? 13 : 12, color, a.main ? 42 : 20, { said: en && !!a.english, spots: ABOVE, alpha: a.main ? 0.95 : 0.8, ref: `a:${a.i}`, pad: 0.4 });
	});
}
export function wallLines(b, field){
	field.walls.forEach((w)=>{
		const P = placed(b, w.dirs);
		strokeLinks(b, P, chain(P.length), b.pal.wall, 1.2, 0.6, 0.12);
		const c = b.layers.starNames ? centre(P) : null;
		if(c && b.inside(c, -10)){ b.word(w.name, c, 12, b.pal.wall, 34, { spots: ABOVE, alpha: 0.85, ref: `t:${w.i}` }); }
	});
}
/** 北斗与斗柄:七星连线,再顺着玉衡 → 摇光的方向虚线指出去 */
export function dipper(b, field){
	const a = field.asterisms.find((x)=>x.dipper);
	if(!a){ return; }
	const { ctx, pal } = b, P = placed(b, a.dirs), all = a.lines.concat([[3, 0]]);
	strokeLinks(b, P, all, pal.dipper, 2, 0.95, 0.16);
	P.forEach((p)=>{ if(p.side > 0){ b.dot(p, 2.4, pal.dipper, 0.95); } });
	const from = P[4], tip = P[6];
	if(!from || !tip || tip.side < 1){ return; }
	const u = unit([a.dirs[6][0] - a.dirs[4][0], a.dirs[6][1] - a.dirs[4][1], a.dirs[6][2] - a.dirs[4][2]]), far = unit([a.dirs[6][0] + u[0] * 0.3, a.dirs[6][1] + u[1] * 0.3, a.dirs[6][2] + u[2] * 0.3]);
	const Q = placed(b, arcBetween(a.dirs[6], far, 3)), end = Q[Q.length - 1], prev = Q[Q.length - 2];
	if(Q.some((q)=>q.side < 1)){ return; }
	ctx.strokeStyle = pal.dipper; ctx.lineWidth = 1.7; ctx.setLineDash([4, 4]);
	ctx.beginPath(); Q.forEach((q, i)=>{ if(i){ ctx.lineTo(q[0], q[1]); } else { ctx.moveTo(q[0], q[1]); } }); ctx.stroke(); ctx.setLineDash([]);
	const x = end[0] - prev[0], y = end[1] - prev[1], n = Math.hypot(x, y) || 1, ex = x / n, ey = y / n;
	ctx.fillStyle = pal.dipper;
	ctx.beginPath(); ctx.moveTo(end[0] + ex * 11, end[1] + ey * 11); ctx.lineTo(end[0] - ey * 5.5, end[1] + ex * 5.5); ctx.lineTo(end[0] + ey * 5.5, end[1] - ex * 5.5); ctx.closePath(); ctx.fill();
	const c = b.layers.starNames ? null : centre(P);
	if(c){ b.word('北斗', c, 13, pal.dipper, 43, { spots: ABOVE, ref: `a:${a.i}` }); }
}

export function figureLines(b, field){
	const mode = currentScriptMode();
	field.figures.forEach((f)=>{
		let x = 0, y = 0, n = 0, whole = true;
		f.lines.forEach((l)=>{ const P = placed(b, l); strokeLinks(b, P, chain(P.length), b.pal.figure, 1.1, 0.58, 0.1); P.forEach((p)=>{ if(p.side < 1){ whole = false; } x += p[0]; y += p[1]; n += 1; }); });
		const info = field.catalog.figureByKey && (field.catalog.figureByKey[f.key] || (f.key === 'Ser1' || f.key === 'Ser2' ? field.catalog.figureByKey.Ser : null));
		if(whole && n && info && b.layers.starNames && b.inside([x / n, y / n], -10)){ b.word(figureName(info, mode), [x / n, y / n], 12, b.pal.figure, 24, { said: true, spots: ABOVE, alpha: 0.9, ref: `f:${info.k}`, once: `f${info.k}` }); }
	});
}
export function boundLines(b, field){
	const m = b.now.j2000ToHor;
	field.bounds.forEach((ls)=>ls.forEach((l)=>b.curve(l.map((d)=>apply(m, d)), b.pal.bound, 0.8, 0.6, 0.06, [2, 3])));
}

export function deepSky(b, field){
	const { ctx, pal, cam } = b, m = b.now.j2000ToHor, mode = currentScriptMode();
	field.catalog.dso.forEach((o)=>{
		if(!(o.mag < (cam.zoom > 1.6 ? 8 : 6.6))){ return; }
		const v = apply(m, o.dir), p = cam.project(v);
		if(!b.seen(p, v) || !b.inside(p, 10)){ return; }
		const r = clamp((o.maj || 6) / 60 * D2R * cam.R / 2, 4, 26);
		ctx.strokeStyle = pal.dso; ctx.lineWidth = 1.1; ctx.globalAlpha = 0.9; ctx.setLineDash([2, 2]);
		ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
		ctx.globalAlpha = 0.14; ctx.fillStyle = pal.dso; ctx.fill(); ctx.globalAlpha = 1;
		b.hit(p, `d:${o.i}`, Math.max(13, r));
		if(b.layers.starNames){ b.word(dsoName(o, mode), p, 11, pal.dso, 26, { said: true, spots: ABOVE, gap: r / 2, alpha: 0.92, ref: `d:${o.i}` }); }
	});
}

// 牌上只写有专名的星(中文界面要有中国星名);北斗七星用天枢、天璇 … 这一套
function nameFor(s, mode){
	const n = s.info;
	if(mode === 'en'){ return n.names.length ? starName(s, mode) : ''; }
	if(mode === 'ja'){ return n.ja || ''; }
	if(!n.zh.length){ return ''; }
	return /^北斗/.test(n.zh[0]) && n.zh[1] ? n.zh[1] : n.zh[0];
}

/** 星名:亮的先写,放大后往暗里写;北斗七星开着指极时一定写 */
export function starLabels(b, field, dipperOn){
	const { catalog } = field, d = catalog.tiers[0], pos = field.pos;
	if(!d || !pos){ return; }
	const m = b.now.j2000ToHor, mode = currentScriptMode(), limit = Math.min(b.set.starLimit, (b.cam.R < 250 && b.globe ? 0.9 : 1.72) + Math.log2(b.cam.zoom) * 1.25), seen = new Set(), avoid = onRing(b);
	const write = (i, pri, color)=>{
		if(seen.has(i)){ return; }
		seen.add(i);
		const v = apply(m, [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]), p = b.cam.project(b.globe && b.set.starShell !== 1 ? v.map((x)=>x * b.set.starShell) : v);
		if(!b.seen(p, v) || !b.inside(p)){ return; }
		let name = field.names.get(i);
		if(name === undefined){ const s = catalog.star(0, i); name = s && s.info ? nameFor(s, mode) : ''; field.names.set(i, name); }
		if(name){ b.board.add({ t: name, px: b.px(12), color, said: mode === 'en' || mode === 'ja' }, [p], { pri, spots: ABOVE.concat(AROUND.slice(4, 8)), gap: 3, alpha: 0.9, ref: `s:0.${i}`, pad: 0.45, avoid }); }
	};
	if(field.mode !== mode || !field.names){ field.names = new Map(); field.mode = mode; }
	if(dipperOn){ const a = field.asterisms.find((x)=>x.dipper); a.hips.forEach((h)=>{ const k = catalog.hip.get(h); if(k){ write(k[1], 48, b.pal.dipper); } }); }
	for(let i = 0; i < d.count; i += 1){ if(d.mag[i] <= limit){ write(i, 36 - d.mag[i], b.pal.star); } }
}
/** 二十八宿距星:小圆圈标出来 */
export function leadStars(b, field){
	const { ctx } = b;
	field.asterisms.forEach((a)=>{
		if(!a.main){ return; }
		const i = a.hips.findIndex((h)=>field.leads.has(h));
		if(i < 0){ return; }
		const [p] = placed(b, [a.dirs[i]]);
		if(p.side < 1 || (b.globe && p[2] < 0.06)){ return; }
		ctx.strokeStyle = b.pal.mansion[a.group]; ctx.globalAlpha = 0.85; ctx.lineWidth = 1;
		ctx.beginPath(); ctx.arc(p[0], p[1], 4.6, 0, TAU); ctx.stroke();
	});
	ctx.globalAlpha = 1;
}
