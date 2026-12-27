// 天文馆 · 标注层:随视野重建的线(网格、赤道、黄道、子午圈、宿界、轨迹…)与画布上的文字(名字、方位、刻度、标记),按重要程度避让。
import { apply, applyT, transpose, mul, toSpherical, fromSpherical, clamp, norm360, R2D, D2R, IDENTITY, refractVector, J2000_TO_GALACTIC, angleBetween, dot, cross, unit, rotX } from './vec';
import { SegmentList } from './gl';
import { PALETTE, TRAIL_COLORS, MANSIONS, ZODIAC, mansionColor, asterismColor, gridLines, circlePoints, ringTicks, precessionCircle } from './lines';
import { rareSafeCanvasText } from '../../../utils/rareChars';
import { LabelStage } from './labels';
import { geoEcliptic, mansionStarts, signOf } from './astro';
import { starName, dsoName, figureName, translated } from './catalog';
import { starDirection, frameOf } from './scene';
import { BODY_NAMES, cardinals, say, mode, gridNumber, gridHour, dms } from './text';

const SERIF = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Hiragino Sans GB", "HorosaRareCJK", sans-serif';
const SERIF_LATIN = SERIF;
const rgba = (c, a)=>`rgba(${c[0]},${c[1]},${c[2]},${a})`;
const GOLD = [231, 197, 128], INK = [222, 212, 192], DIM = [176, 164, 142];

export class Overlay{
	constructor(catalog){
		this.catalog = catalog;
		this.list = new SegmentList(4096);
		this.anchors = null;
		this.stage = new LabelStage();
		this.pool = [];
	}

	// 预先译好、量好的名字(与 draw 里写它们的字样一致)
	words(){
		const an = this.centers(), lang = mode();
		if(!an){ return []; }
		return an.asterisms.map((x)=>[lang, x.a, x.a.mansion && x.a.name === x.a.mansion ? 14 : 12.5]);
	}

	measure([lang, a, size], dpr){
		this.stage.sheet.ready(dpr);
		this.stage.sheet.width(rareSafeCanvasText(asterismText(a, lang === 'en')), `400 ${size}px ${SERIF}`, 0);
	}

	// 星座与星官的名字放在各自恒星的重心
	centers(){
		if(this.anchors || !this.catalog.figureByKey){ return this.anchors; }
		const mean = (pts)=>unit(pts.reduce((m, p)=>[m[0] + p[0], m[1] + p[1], m[2] + p[2]], [0, 0, 0]));
		const con = {};
		this.catalog.lines.forEach((c)=>{ const pts = []; c.lines.forEach((l)=>l.forEach((p)=>pts.push(fromSpherical(p.ra, p.decl)))); if(pts.length){ (con[c.abbr] = con[c.abbr] || []).push(...pts); } });
		this.anchors = {
			constellations: Object.keys(con).map((k)=>({ key: k, dir: mean(con[k]), figure: this.catalog.figureByKey[k] })).filter((x)=>x.figure),
			asterisms: this.catalog.asterisms.map((a, i)=>({ i, a, dir: mean(a.stars.map((s)=>fromSpherical(s.ra, s.decl))), size: Math.max(...a.stars.map((s)=>angleBetween(fromSpherical(s.ra, s.decl), fromSpherical(a.stars[0].ra, a.stars[0].decl)))) })),
		};
		return this.anchors;
	}

	namedStars(){
		if(!this.named || this.namedTier !== !!this.catalog.tiers[1]){
			this.namedTier = !!this.catalog.tiers[1];
			this.named = [];
			this.catalog.names.forEach((n, hip)=>{ const s = this.catalog.starByHip(hip); if(s){ this.named.push({ hip, star: s, mag: s.mag, proper: n.names.length || n.zh.length, letter: n.bayer.length }); } });
			this.named.sort((a, b)=>a.mag - b.mag);
		}
		return this.named;
	}

	// ---------- 线 ----------
	lines(scene, view, st){
		const L = st.layers, out = [], { fov } = view, c = view.center(), rad = view.radius() * R2D;
		const batch = (fill, frame, color, alpha, width, extra)=>{ const s = (this.pool[out.length] || (this.pool[out.length] = new SegmentList(256))).reset(); fill(s); if(s.count){ out.push({ list: s, frame, color, alpha, width, ...(extra || {}) }); } };
		const grid = [];
		const addGrid = (key, frame, color, hours, bend)=>{
			const g = gridLines(frame, c, rad, fov, hours);
			batch((s)=>{ g.lat.concat(g.lon).forEach((l)=>{ for(let i = 1; i < l.pts.length; i += 1){ s.add(l.pts[i - 1], l.pts[i], null, 1); } }); }, frame, color, 0.30, 1, { bend });
			grid.push({ key, frame, color, hours, g, bend });
		};
		if(L.horizontalGrid){ addGrid('hor', IDENTITY, PALETTE.horizon, false, false); }
		if(L.equatorialGrid){ addGrid('eq', scene.eqToHor, PALETTE.equator, true); }
		if(L.eclipticGrid){ addGrid('ecl', scene.eclToHor, PALETTE.ecliptic, false); }
		if(L.galacticGrid){ addGrid('gal', scene.galToHor, PALETTE.galactic, false); }
		this.grids = grid;

		const pxDeg = 1 / view.pxPerRad * R2D;                                  // 一像素多少度
		const ring = (frame, color, alpha, width, ticks, bend)=>{
			batch((s)=>{ const p = circlePoints(frame, c, Math.min(fov, 60)); for(let i = 1; i < p.length; i += 1){ s.add(p[i - 1], p[i], null, 1); } }, frame, color, alpha, width, { bend });
			if(!ticks){ return; }
			batch((s)=>{ ringTicks(fov, toSpherical(applyT(frame, c))[0], rad).forEach(([a, k])=>{ const h = [3, 5.5, 9][k] * pxDeg; s.add(fromSpherical(a, -h), fromSpherical(a, h), null, k ? 1 : 0.7); }); }, frame, color, alpha * 0.85, 1, { bend });
		};
		if(L.horizon){ ring(IDENTITY, PALETTE.horizon, 0.8, 1.3, L.azimuthScale || L.horizontalGrid, false); }
		if(L.meridian){
			batch((s)=>{ [0, 180].forEach((az)=>{ for(let h = -88; h < 90; h += 2){ s.add(horizonPoint(az, h), horizonPoint(az, h + 2), null, 1); } }); }, IDENTITY, PALETTE.meridian, 0.55, 1.1, { bend: false });
		}
		if(L.equator){ ring(scene.eqToHor, PALETTE.equator, 0.75, 1.3, true); }
		if(L.galacticEquator){ ring(scene.galToHor, PALETTE.galactic, 0.6, 1.2, L.galacticScale); }
		if(L.ecliptic){ ring(scene.eclToHor, PALETTE.ecliptic, 0.8, 1.4, true); }
		if(L.zodiacSectors){ batch((s)=>{ for(let i = 0; i < 12; i += 1){ s.path([-9, -4.5, 0, 4.5, 9].map((b)=>fromSpherical(i * 30, b)), null, 1); } }, scene.eclToHor, PALETTE.ecliptic, 0.55, 1.1); }
		if(L.houses && st.houses){ batch((s)=>{ st.houses.forEach((h, i)=>{ const w = i % 3 === 0 ? 1 : 0.8; s.path([-60, -40, -20, 0, 20, 40, 60].map((b)=>fromSpherical(h, b)), null, w); }); }, scene.eclToHor, PALETTE.house, 0.42, 1.2); }
		if(L.su28Sectors && this.mansionRa(scene)){ this.mansionRa(scene).forEach((m, i)=>batch((s)=>{ for(let d = -90; d < 90; d += 5){ s.add(fromSpherical(m, d), fromSpherical(m, d + 5), null, 1); } }, scene.eqToHor, mansionColor(i), 0.34, 1.1)); }
		// 宿度网格:过每一宿距星与两极的大圆,四象之首略重;腰线就是天赤道
		if(L.su28Grid && this.mansionRa(scene)){
			this.mansionRa(scene).forEach((m, i)=>batch((s)=>{ for(let d = -90; d < 90; d += 5){ s.add(fromSpherical(m, d), fromSpherical(m, d + 5), null, 1); } }, scene.eqToHor, mansionColor(i), i % 7 ? 0.5 : 0.8, i % 7 ? 1.1 : 1.5));
			if(!L.equator){ ring(scene.eqToHor, PALETTE.equator, 0.6, 1.2, true); }
		}
		if(L.precessionCircle){
			const pc = precessionCircle(scene.eps), f = mul(scene.toHor, transposeEcl(scene));
			batch((s)=>{ for(let i = 1; i < pc.pts.length; i += 1){ s.add(pc.pts[i - 1], pc.pts[i], null, 1); } }, f, PALETTE.precession, 0.6, 1.2);
			this.precession = { marks: pc.marks, frame: f };
		}
		if(L.planetTrails && st.trails){ Object.keys(st.trails).forEach((id)=>batch((s)=>{ const p = st.trails[id].points; for(let i = 1; i < p.length; i += 1){ s.add(p[i - 1], p[i], null, 1); } }, scene.toHor, TRAIL_COLORS[id] || PALETTE.ecliptic, 0.7, 1.3)); }
		if(L.analemma && st.analemma){ batch((s)=>{ const p = st.analemma.points; for(let i = 1; i < p.length; i += 1){ s.add(p[i - 1].dir, p[i].dir, null, 1); } }, IDENTITY, PALETTE.analemma, 0.8, 1.4); }
		// 流星雨:从辐射点向四面飞出的示意短线(长短与快慢固定,不闪)
		if(st.selected && st.selected.kind === 'radiant'){
			const d = st.selected.dir, u = unit(cross(Math.abs(d[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], d)), w = cross(d, u);
			const out1 = (r, a)=>unit([0, 1, 2].map((i)=>Math.cos(r) * d[i] + Math.sin(r) * (Math.cos(a) * u[i] + Math.sin(a) * w[i])));
			batch((s)=>{ for(let i = 0; i < 18; i += 1){ const a = i * 2.39996, r = (7 + (i * 7 % 18) * 1.7) * D2R, n = (3 + (i * 5 % 7)) * D2R; for(let k = 0; k < 6; k += 1){ s.add(out1(r + n * k / 6, a), out1(r + n * (k + 1) / 6, a), null, 0.4 + k * 0.16); } } }, scene.toHor, PALETTE.measure, 0.75, 1.6, { top: true });
		}
		if(st.measure && st.measure.a){
			const b = st.measure.b || st.measure.hover;
			if(b){ batch((s)=>s.arc(st.measure.a, b, null, 1, 0.02), scene.toHor, PALETTE.measure, 0.95, 1.5, { top: true }); }
		}
		return out;
	}

	mansionRa(scene){
		if(this._mj === scene.jd && this._ma){ return this._ma; }
		const list = mansionStarts(this.catalog, scene);
		if(!list){ return null; }
		this._mj = scene.jd; this._ma = list;
		return list;
	}

	// ---------- 字 ----------
	draw(ctx, scene, view, st, renderer){
		const L = st.layers, W = view.width, H = view.height, lang = mode(), cat = this.catalog;
		const latin = lang === 'en', family = latin ? SERIF_LATIN : SERIF;
		const taken = (st.blocked || []).slice(), items = [];                  // 界面上的字与面板先占位
		const groundOn = L.ground !== false && !view.globe;
		const bend = scene.observer.refraction !== false && !view.globe;
		const see = (h)=>(bend ? refractVector(h) : h);
		const above = (h)=>!groundOn || h[2] > 0.018;
		const at = (dirJ)=>{ const h = see(apply(scene.toHor, dirJ)); return above(h) ? view.toScreen(h) : null; };
		const day = renderer.limit < 0.5;
		const fog = day ? 0.72 : 1;
		const push = (p, text, o)=>{ if(text && view.inside(p, 60)){ items.push({ x: p[0], y: p[1], text: rareSafeCanvasText(text), ...o }); } };
		ctx.clearRect(0, 0, W, H);
		ctx.textBaseline = 'middle';

		// 天体
		const bodies = Object.values(scene.bodies).filter((b)=>!b.hidden);
		if(L.bodies !== false){
			bodies.forEach((b)=>{
				if(b.point){ if(!L.nodes){ return; } }
				else if(['Ceres', 'Pallas', 'Juno', 'Vesta'].indexOf(b.id) >= 0 && !L.minorPlanets){ return; }
				else if(b.comet && !L.comets && !(st.selected && st.selected.id === b.id)){ return; }
				if(!above(b.seen)){ return; }
				const p = view.toScreen(b.seen), px = b.px || (b.comet ? 0 : 2);
				if(!view.inside(p, px + 40)){ return; }
				const selected = st.selected && st.selected.kind === 'body' && st.selected.id === b.id;
				if(b.parent && !selected){ const j = scene.bodies[b.parent]; if(!j || !j.screen || Math.hypot(p[0] - j.screen[0], p[1] - j.screen[1]) < j.px + 14 || angleBetween(b.dir, j.dir) * view.pxPerRad * 1 < 14){ return; } }
				if(!b.point && b.mag !== null && b.mag > renderer.limit + 0.3 && px < 2 && !selected){ return; }
				if(b.comet){
					// 名字写在没有尾巴的那一边;选中时让开框住它的弧
					const tail = tailTo(scene, b, see, view), up = tail[1] > 0.3;
					cometSign(ctx, p, tail);
					push(p, say(BODY_NAMES[b.id]), { dy: (up ? -17 : 21) + (selected ? (up ? -18 : 18) : 0), size: 12.5, color: INK, pr: 5, keep: selected, key: `b${b.id}` });
					return;
				}
				if(b.point){ ctx.strokeStyle = rgba(PALETTE.ecliptic, 0.9); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(p[0], p[1], 5, 0, 7); ctx.stroke(); }
				if(px > Math.min(W, H) * 0.62){ return; }
				if(b.parent){
					// 卫星的名字写在背着行星的那一边,不压到圆面和光环上;挤在一处时先写亮的
					const j = scene.bodies[b.parent], left = !!(j && j.screen && p[0] < j.screen[0]), gap = Math.max(selected ? 16 : 8, px + (selected ? 12 : 6));
					push(p, say(BODY_NAMES[b.id]), { dx: left ? -gap : gap, align: left ? 'right' : 'left', size: 12.5, color: INK, alpha: 0.8, pr: 5 + clamp(b.mag || 0, 0, 15) / 30, keep: selected, key: `b${b.id}` });
					return;
				}
				const main = !b.point;
				push(p, say(BODY_NAMES[b.id]), { dy: Math.max(8, px) + 13, size: main ? 14 : 12.5, color: main ? GOLD : INK, pr: b.id === 'Sun' || b.id === 'Moon' ? 1 : (main ? 2 : 5), keep: selected, key: `b${b.id}` });
				// 星座度数:盘上写的那个数(地心黄经),逆行带记号;放得很大、只看圆面时不写
				if(L.signDegrees && view.fov > 3){ const e = geoEcliptic(scene, b), z = signOf(e.lon); push(p, `${say(z.name)} ${st.coarse ? `${Math.floor(z.deg)}°` : dms(Math.floor(z.deg * 60) / 60, { seconds: false })}${e.speed < 0 && !b.point ? ' ℞' : ''}`, { dy: Math.max(8, px) + 30, size: 11.5, color: INK, alpha: 0.82, pr: main ? 2.5 : 5.5, key: `d${b.id}`, under: `b${b.id}` }); }
			});
		}

		// 恒星名:视场越小,标到越暗
		if(L.starNames && L.stars !== false){
			const lim = Math.min(renderer.limit - 0.3, 1.5 + clamp(Math.log2(75 / Math.max(view.fov, 0.05)), -0.4, 9) * 1.55), named = this.namedStars();
			const c = applyT(scene.toHor, view.center()), near = Math.cos(Math.min(Math.PI, view.radius() * 1.02 + 0.03));
			let n = 0;
			for(let i = 0; i < named.length && n < 110; i += 1){
				const s = named[i];
				if(s.mag > lim){ break; }
				if(!s.proper && !s.letter && view.fov > 1.4){ continue; }                  // 只有编号的星:放得很大才标
				if(dot(s.star.pos, c) < near){ continue; }
				const p = at(starDirection(s.star.pos, s.star.move, scene));
				if(!view.inside(p, 10)){ continue; }
				n += 1;
				push(p, latin || lang === 'ja' ? starName(s.star, lang) : say(starName(s.star, lang)), { dx: 9 + Math.max(0, 2.2 - s.mag), size: s.mag < 1.6 ? 13 : 12, color: INK, alpha: (s.mag < 1.6 ? 0.92 : 0.72) * fog, align: 'left', pr: 6 + s.mag, latin: !s.proper, key: `s${s.hip}` });
			}
		}

		// 星座名与星官名
		const an = this.centers();
		if(an && (L.constellationNames || L.figures) && view.fov > 9){
			an.constellations.forEach((c)=>{ const p = at(c.dir); if(p){ push(p, lang === 'hant' ? figureName(c.figure, 'hant') : figureName(c.figure, lang), { size: view.fov < 50 ? 15 : 13, color: [204, 184, 146], alpha: 0.86 * fog, spacing: 2, pr: 9, key: `c${c.key}` }); } });
		}
		if(an && (L.xingguan || L.su28 || L.beidou)){
			an.asterisms.forEach((x)=>{
				const mansion = x.a.mansion && x.a.name === x.a.mansion, dipper = x.a.name === '北斗';
				if(!(L.xingguan || (L.su28 && mansion) || (L.beidou && dipper))){ return; }
				if(!mansion && !dipper && x.size * view.pxPerRad < 14 && view.fov > 25){ return; }
				const p = at(x.dir);
				if(p){ push(p, asterismText(x.a, latin), { size: mansion ? 14 : 12.5, color: asterismColor(x.a), alpha: 0.9 * fog, pr: mansion || dipper ? 8 : 11, key: `a${x.i}` }); }
			});
		}
		if(L.threeEnclosures && an){ cat.walls.forEach((w)=>{ const s = w.stars[Math.floor(w.stars.length / 2)], p = at(fromSpherical(s.ra, s.decl)); if(p){ push(p, say(w.name), { dx: 12, align: 'left', size: 13, color: PALETTE.violet, alpha: 0.9 * fog, pr: 8, key: `w${w.key}` }); } }); }

		if(st.hover && st.hover.text && (st.hover.kind !== 'body' || scene.bodies[st.hover.id])){
			const h = st.hover, p = h.kind === 'body' ? view.toScreen(scene.bodies[h.id].seen) : at(h.kind === 'star' ? starDirection(h.star.pos, h.star.move, scene) : h.dir);
			if(p){ const r = h.kind === 'body' ? Math.max(9, (scene.bodies[h.id].px || 0) + 5) : 9; push(p, h.text, { dy: -r - 11, size: 13.5, color: INK, pr: -1, keep: true }); ctx.strokeStyle = rgba(GOLD, 0.5); ctx.lineWidth = 1; if(r < 200){ ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.stroke(); } }
		}
		if(L.dso !== false){ this.deepSky(ctx, scene, view, st, renderer, at, push, lang, fog); }
		this.scales(scene, view, st, push, see, above, latin);
		if(view.globe){ this.globeMarks(ctx, view); }
		this.features(ctx, scene, view, push, lang);

		// 画字:先重要的;放不下的不画
		items.forEach((it)=>{
			it.size = it.size || 13;
			it.font = `400 ${it.size}px ${it.latin ? SERIF_LATIN : family}`;
			it.look = `${it.font}|${it.spacing || 0}`;
			it.blur = it.plate ? 0 : (it.soft ? 5 : 3);
			// 字落在明暗不一的底上:一层柔和的暗影托着;白天底是蓝天,字色往白里靠
			it.shade = it.soft ? 'rgba(0,0,0,1)' : (day ? 'rgba(16,34,64,0.55)' : 'rgba(8,7,6,0.8)');
			it.color = rgba(day ? (it.color || INK).map((v)=>Math.round(v + (255 - v) * 0.72)) : it.color || INK, 1);
		});
		const busy = this.stage.draw(ctx, items, { taken, width: W, height: H, dpr: st.dpr || window.devicePixelRatio || 1, now: performance.now(), calm: st.calm, still: st.still, whole: st.whole || st.calm });
		this.reticle(ctx, scene, view, st, at);
		return busy;
	}

	deepSky(ctx, scene, view, st, renderer, at, push, lang, fog){
		const zoom = clamp(Math.log2(70 / Math.max(view.fov, 0.05)), -0.3, 9), lim = Math.min(renderer.limit + 1.2, 4.2 + zoom * 1.6), named = 4 + zoom * 1.5;
		if(fog < 1){ return; }
		let n = 0;
		for(let i = 0; i < this.catalog.dso.length && n < 160; i += 1){
			const o = this.catalog.dso[i], known = /^M \d/.test(o.ids[0]) || /^C \d/.test(o.ids[0]);      // 梅西耶、科德韦尔表里的先标名
			if(o.mag !== null && o.mag > lim + 1){ break; }
			if(o.mag !== null && o.mag > lim && !known){ continue; }
			if(o.mag === null && (view.fov > 25 || !o.photo || view.radiusPx([0, 0, 1], o.photo.radius) < 40)){ continue; }
			const p = at(o.dir);
			if(!view.inside(p, 20)){ continue; }
			n += 1;
			const shown = o.photo && renderer.photoShown && renderer.photoShown.has(o.photo.i);
			const r = clamp(Math.max(o.maj, o.min) / 60 * D2R * view.pxPerRad / 2, 4, 400);
			if(!shown){ marker(ctx, o, p, Math.min(r, 26)); }
			if(o.mag === null || (view.fov > 40 ? known && o.mag < named + 0.6 : o.mag < named + (known ? 1 : 0)) || view.fov < 6){ push(p, lang === 'hant' && !(o.tr && o.tr[1]) ? say(dsoName(o, lang)) : dsoName(o, lang), { dy: (shown ? Math.min(r, 90) : Math.min(r, 26)) + 11, size: 12, color: [178, 190, 186], alpha: 0.85, pr: 12 + (o.mag === null ? 8 : o.mag) - (known ? 5 : 0), key: `o${o.i}` }); }
		}
	}

	// 网格数字、圈名、方位字、宿名、宫名、刻度
	scales(scene, view, st, push, see, above, latin){
		const L = st.layers, W = view.width, H = view.height;
		const at = (frame, v, bend = true)=>{ const h = apply(frame, v), k = bend ? see(h) : h; return above(k) ? view.toScreen(k) : null; };
		if(L.horizon && !view.globe){
			cardinals().forEach((n, i)=>{ const p = view.toScreen(horizonPoint(i * 45, view.fov > 40 ? -1.6 : -1.2 * view.fov / 40)); if(p){ push(p, n, { dy: 13, size: i % 2 ? 13 : 17, color: i % 2 ? DIM : GOLD, alpha: i % 2 ? 0.8 : 1, pr: 0, keep: true }); } });
			if(L.azimuthScale){ ringTicks(view.fov, 90 - Math.atan2(view.center()[0], view.center()[1]) * R2D, view.radius() * R2D).forEach(([a, k])=>{ if(k === 2){ const az = norm360(90 - a); if(az % 45){ const p = view.toScreen(fromSpherical(a, 0)); if(p){ push(p, `${Math.round(az * 10) / 10}°`, { dy: 14, size: 11, color: DIM, alpha: 0.85, pr: 14 }); } } } }); }
		}
		if(L.meridian && L.altitudeScale){ for(let h = 10; h < 90; h += 10){ [0, 180].forEach((az)=>{ const p = view.toScreen(horizonPoint(az, h)); if(p){ push(p, `${h}°`, { dx: 8, align: 'left', size: 11, color: PALETTE.meridian, alpha: 0.85, pr: 15 }); } }); } }
		const ringName = (frame, text, color, bend)=>{
			// 圈名贴在圈与画面左右边缘相交处附近
			const [l0] = toSpherical(applyT(frame, view.center()));
			for(let d = Math.min(80, view.fov * 0.62); d > 2; d *= 0.72){
				const v = fromSpherical(l0 + d, 0), p = at(frame, v, bend);
				if(view.inside(p, -46)){ push(p, say(text), { dy: -12, size: 12.5, color, alpha: 0.95, pr: 7 }); return; }
			}
		};
		if(L.equator){ ringName(scene.eqToHor, '天赤道', PALETTE.equator); }
		if(L.ecliptic){ ringName(scene.eclToHor, '黄道', PALETTE.ecliptic); }
		if(L.galacticEquator){ ringName(scene.galToHor, '银道', PALETTE.galactic); }
		if(L.meridian){ [180, 0].forEach((az)=>{ const p = view.toScreen(horizonPoint(az, 62)); if(p){ push(p, say('子午圈'), { dx: 10, align: 'left', size: 12, color: PALETTE.meridian, alpha: 0.85, pr: 13 }); } }); }
		{
			const tickText = (frame, color, fmt)=>ringTicks(view.fov, toSpherical(applyT(frame, view.center()))[0], view.radius() * R2D).forEach(([a, k])=>{ if(k === 2){ const p = at(frame, fromSpherical(a, 0)); if(p){ push(p, fmt(norm360(a)), { dy: 15, size: 11, color, alpha: 0.8, pr: 15 }); } } });
			if(L.equator && (L.raHourScale || L.coordLabels)){ tickText(scene.eqToHor, PALETTE.equator, (a)=>gridHour(a, view.fov > 60 ? 15 : 1)); }
			if(L.ecliptic && (L.eclipticDegreeScale || L.coordLabels)){ tickText(scene.eclToHor, PALETTE.ecliptic, (a)=>(view.fov > 4 ? `${Math.round(a) % 360}°` : dms(a, { seconds: false }))); }
			if(L.galacticEquator && (L.galacticScale || L.coordLabels)){ tickText(scene.galToHor, PALETTE.galactic, (a)=>`${Math.round(a) % 360}°`); }
		}
		if(L.zodiacSectors){ ZODIAC.forEach((z, i)=>{ const p = at(scene.eclToHor, fromSpherical(i * 30 + 15, 6)); if(p){ push(p, say(`${z}宫`), { size: 13, color: PALETTE.ecliptic, alpha: 0.9, pr: 9, key: `z${i}` }); } }); }
		if(L.houses && st.houses){ st.houses.forEach((h, i)=>{ const next = st.houses[(i + 1) % 12], mid = h + norm360(next - h) / 2, p = at(scene.eclToHor, fromSpherical(mid, -7)); if(p){ push(p, latin ? `${say('宫')} ${i + 1}` : say(`${i + 1}宫`), { size: 12.5, color: PALETTE.house, alpha: 0.95, pr: 9, key: `h${i}` }); } }); }
		if(L.su28Sectors || L.su28Grid){
			const ra = this.mansionRa(scene);
			if(ra){ ra.forEach((a, i)=>{ const w = norm360(ra[(i + 1) % 28] - a), near = clamp(toSpherical(applyT(scene.eqToHor, view.center()))[1], -60, 60), p = at(scene.eqToHor, fromSpherical(a + w / 2, near + Math.min(12, view.fov * 0.18))); if(p){ push(p, `${latin && MANSIONS[i][0] === '星' ? 'Xing Mansion' : say(`${MANSIONS[i][0]}宿`)} ${w.toFixed(1)}°`, { size: 12.5, color: mansionColor(i), alpha: 0.95, pr: 8, key: `m${i}` }); } }); }
		}
		if(L.poles || L.eclipticPoles || L.galacticPoles){
			const mark = (h, text, color)=>{ const p = above(h) ? view.toScreen(h) : null; if(p){ push(p, '+', { size: 18, color, pr: 3, keep: true }); push(p, say(text), { dy: 15, size: 12, color, alpha: 0.95, pr: 4 }); } };
			[[scene.eqToHor, '北天极', '南天极', PALETTE.equator, L.poles], [scene.eclToHor, '北黄极', '南黄极', PALETTE.ecliptic, L.eclipticPoles], [scene.galToHor, '北银极', '南银极', PALETTE.galactic, L.galacticPoles]].filter((x)=>x[4]).forEach(([f, n, s, c])=>{ mark(see(apply(f, [0, 0, 1])), n, c); mark(see(apply(f, [0, 0, -1])), s, c); });
			if(L.poles){ mark([0, 0, 1], '天顶', PALETTE.horizon); mark([0, 0, -1], '天底', PALETTE.horizon); }
		}
		if(L.precessionCircle && this.precession){ this.precession.marks.forEach((m)=>{ const p = at(this.precession.frame, m.dir); if(p){ push(p, '·', { size: 22, color: PALETTE.precession, pr: 12, keep: true }); push(p, say(m.year < 1 ? `公元前${1 - m.year}` : `${m.year}`), { dy: 13, size: 11.5, color: PALETTE.precession, alpha: 0.95, pr: 13 }); } }); }
		if(L.planetTrails && st.trails){ Object.keys(st.trails).forEach((id)=>st.trails[id].marks.forEach((m)=>{ const p = at(scene.toHor, m.dir); if(p){ push(p, say(m.text), { dx: 7, align: 'left', size: 11, color: TRAIL_COLORS[id] || INK, alpha: 0.85, pr: 16 }); } })); }
		if(L.analemma && st.analemma){ st.analemma.points.forEach((m)=>{ if(!m.text){ return; } const p = above(m.dir) ? view.toScreen(m.dir) : null; if(p){ push(p, say(m.text), { dx: 8, align: 'left', size: 11, color: PALETTE.analemma, alpha: 0.9, pr: 14 }); } }); }
		if(L.coordLabels){ (this.grids || []).forEach((g)=>gridNumbers(g, view, push, see, above, W, H)); }
		if(st.measure && st.measure.a){
			const b = st.measure.b || st.measure.hover;
			[st.measure.a, st.measure.b].filter(Boolean).forEach((v)=>{ const p = view.toScreen(see(apply(scene.toHor, v))); if(p){ push(p, '◇', { size: 13, color: PALETTE.measure, pr: 0, keep: true }); } });
			if(b){ const m = unit([0, 1, 2].map((i)=>st.measure.a[i] + b[i])), p = view.toScreen(see(apply(scene.toHor, m))); if(p){ push(p, dms(angleBetween(st.measure.a, b) * R2D), { size: 15, color: PALETTE.measure, pr: 0, keep: true, plate: true, latin: true }); } }
		}
	}

	// 月面与行星表面的地名:圆面够大才标
	features(ctx, scene, view, push, lang){
		['Moon', 'Mars', 'Mercury', 'Venus'].forEach((id)=>{
			const b = scene.bodies[id], list = this.catalog.features[id.toLowerCase()];
			if(!b || !b.screen || b.px < 150 || !list || !this.showFeatures){ return; }
			const m = mul(view.localFrame(b.seen), mul(scene.toHor, transpose(frameOf(scene, id))));   // 固连坐标 → 局部视野
			const kmPx = b.px / { Moon: 1737, Mars: 3396, Mercury: 2440, Venus: 6052 }[id];
			let n = 0;
			for(let i = 0; i < list.length && n < 60; i += 1){
				const f = list[i], size = f[5] * kmPx;
				if(size < 34 && !(f[2] === 'crater' && size > 26)){ if(f[5] < 40){ break; } continue; }
				const v = apply(m, fromSpherical(f[4], f[3]));
				if(v[2] > -0.24){ continue; }                                       // 背面与太靠边的不标
				const p = [b.screen[0] + v[0] * b.px, b.screen[1] - v[1] * b.px];
				if(!view.inside(p, 0)){ continue; }
				n += 1;
				if(f[2] === 'crater'){ ctx.strokeStyle = 'rgba(240,214,150,0.28)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(p[0], p[1], size / 2, size / 2 * Math.max(0.2, -v[2]), Math.atan2(-v[1], v[0]) + Math.PI / 2, 0, 7); ctx.stroke(); }
				push(p, translated(f[1], f[0], lang), { size: f[2] === 'crater' ? 12 : 13.5, color: [255, 246, 226], alpha: 1, soft: true, pr: 4 + i / 200, dy: f[2] === 'crater' ? size / 2 + 8 : 0, key: `f${id}${i}` });
			}
		});
	}

	globeMarks(ctx, view){
		const r = view.pxPerRad;
		ctx.strokeStyle = rgba(GOLD, 0.35); ctx.lineWidth = 1;
		ctx.beginPath(); ctx.arc(view.width / 2, view.height / 2, r, 0, 7); ctx.stroke();
	}

	// 选中的天体:四段细弧框住
	reticle(ctx, scene, view, st, at){
		const s = st.selected;
		if(!s){ return; }
		let p = null, r = 13;
		if(s.kind === 'body'){ const b = scene.bodies[s.id]; if(b){ if(b.px > 30){ return; } p = view.toScreen(b.seen); r = b.comet ? 27 : Math.max(13, (b.px || 0) + 7); } }
		else if(st.selectedDir){ p = at(st.selectedDir) || view.toScreen(refractVector(apply(scene.toHor, st.selectedDir))); if(s.kind === 'dso' && s.size){ r = clamp(s.size * view.pxPerRad / 2 + 6, 13, 420); } }
		if(!p || !view.inside(p, r) || r > 64){ return; }                                 // 已经放得很大:看得清是哪颗,不再框
		ctx.strokeStyle = rgba(GOLD, 0.95);
		ctx.lineWidth = 1.4;
		for(let i = 0; i < 4; i += 1){ const a = Math.PI / 4 + i * Math.PI / 2; ctx.beginPath(); ctx.arc(p[0], p[1], r, a - 0.34, a + 0.34); ctx.stroke(); }
	}
}

const asterismText = (a, latin)=>(latin ? a.english.replace(/\s*\(.*\)$/, '') : say(a.name).replace('(', '（').replace(')', '）'));
const horizonPoint = (az, alt)=>fromSpherical(90 - az, alt);
// J2000 黄道 → J2000 赤道(岁差圈按 J2000 黄道画)
function transposeEcl(scene){ return transpose(rotX(scene.eps)); }

// 彗尾在画面上朝哪边:背着太阳的方向(彗星再往外挪一点会落在哪里)
function tailTo(scene, b, see, view){
	const sun = scene.bodies.Sun.pos, out = unit([0, 1, 2].map((i)=>b.pos[i] - sun[i])), k = b.dist * 0.004;
	const p = view.toScreen(b.seen), q = view.toScreen(see(apply(scene.toHor, unit([0, 1, 2].map((i)=>b.pos[i] + out[i] * k)))));
	const x = p && q ? q[0] - p[0] : 0, y = p && q ? q[1] - p[1] : 0, l = Math.hypot(x, y);
	return l > 1e-9 ? [x / l, y / l] : [0, -1];
}
// 彗星的记号:一个小圆,三根背着太阳的短线(长短固定,不表示尾巴真有多长)
function cometSign(ctx, p, [x, y]){
	ctx.strokeStyle = 'rgba(196,222,226,0.85)'; ctx.lineWidth = 1.2;
	ctx.beginPath(); ctx.arc(p[0], p[1], 4, 0, 7);
	[[0, 22], [0.42, 16], [-0.42, 16]].forEach(([a, l])=>{ const c = Math.cos(a), s = Math.sin(a), u = x * c - y * s, v = x * s + y * c; ctx.moveTo(p[0] + u * 5.5, p[1] + v * 5.5); ctx.lineTo(p[0] + u * l, p[1] + v * l); });
	ctx.stroke();
}

function marker(ctx, o, p, r){
	ctx.lineWidth = 1.1;
	ctx.strokeStyle = 'rgba(178,190,186,0.62)';
	ctx.beginPath();
	if(o.kind === 'galaxy' || o.kind === 'galaxies'){ ctx.ellipse(p[0], p[1], r, Math.max(2.2, r * 0.45), -0.5, 0, 7); ctx.stroke(); return; }
	if(o.kind === 'cluster'){ ctx.setLineDash([2.2, 2.6]); ctx.arc(p[0], p[1], r, 0, 7); ctx.stroke(); ctx.setLineDash([]); return; }
	if(o.kind === 'globular'){ ctx.arc(p[0], p[1], r, 0, 7); ctx.moveTo(p[0] - r, p[1]); ctx.lineTo(p[0] + r, p[1]); ctx.moveTo(p[0], p[1] - r); ctx.lineTo(p[0], p[1] + r); ctx.stroke(); return; }
	if(o.kind === 'planetary'){ ctx.arc(p[0], p[1], Math.max(2.5, r * 0.6), 0, 7); [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([x, y])=>{ ctx.moveTo(p[0] + x * r * 0.6, p[1] + y * r * 0.6); ctx.lineTo(p[0] + x * r * 1.15, p[1] + y * r * 1.15); }); ctx.stroke(); return; }
	const q = Math.max(3, r * 0.45);
	[[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, y])=>{ ctx.moveTo(p[0] + x * r, p[1] + y * (r - q)); ctx.lineTo(p[0] + x * r, p[1] + y * r); ctx.lineTo(p[0] + x * (r - q), p[1] + y * r); });
	ctx.stroke();
}

// 网格数字:经线标在碰到画面上下缘处,纬线标在左右缘处
function gridNumbers(g, view, push, see, above, W, H){
	const place = (pts, text, vertical)=>{
		let last = null;
		for(let i = 0; i < pts.length; i += 1){
			const h = apply(g.frame, pts[i]), k = g.bend === false ? h : see(h), p = above(k) ? view.toScreen(k) : null;
			if(p && last){
				const inP = view.inside(p, -14), inL = view.inside(last, -14);
				if(inP !== inL){
					const q = inP ? p : last, edgeOk = vertical ? (q[1] < H * 0.25 || q[1] > H * 0.72) : (q[0] < W * 0.3 || q[0] > W * 0.7);
					if(edgeOk){ push([clamp(q[0], 26, W - 26), clamp(q[1], 14, H - 14)], text, { size: 11, color: g.color, alpha: 0.85, pr: 17 }); return; }
				}
			}
			last = p;
		}
	};
	g.g.lat.forEach((l)=>place(l.pts, gridNumber(l.value, g.g.latStep), false));
	g.g.lon.forEach((l)=>{ const v = g.key === 'hor' ? norm360(90 - l.value) : l.value; place(l.pts, g.hours ? gridHour(v, g.g.lonStep) : gridNumber(v, g.g.lonStep), true); });
}
export { horizonPoint, dot, J2000_TO_GALACTIC };
