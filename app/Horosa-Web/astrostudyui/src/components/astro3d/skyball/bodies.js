// 浑天仪 · 星体:行星与虚点的光点和名牌、相位线与相位符号、选中标记、量角、走过的路、日行迹。
import * as AstroConst from '../../../constants/AstroConst';
import * as AstroText from '../../../constants/AstroText';
import { clamp, norm360, D2R } from '../../planetarium/sky/vec';
import { toSpherical, apply, rotX, mul } from '../../planetarium/sky/vec';
import { TAU, arcBetween, gapBetween } from './brush';
import { AROUND, ABOVE } from './labels';
import { bodyColor, mixHex, aspectTone, signTone, SIGN_IDS, rgbOf } from './palette';
import { shortNameOf, glyphOf, MINOR, MAIN } from './chartSky';
import { signDegMin, degMin } from './angles';

const RADIUS = { Sun: 9, Moon: 8, Jupiter: 6, Saturn: 5.4, Venus: 5.4 };
const lighten = (hex, k)=>{ const n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x)=>Math.round(k >= 0 ? x + (255 - x) * k : x * (1 + k))); return `rgb(${c.join(', ')})`; };

/** 这一刻要画的星:行星照命盘勾选;虚点 / 希腊点归「交点与虚点」管;四颗小行星另有一档 */
export function visibleBodies(now, disp, layers, pick){
	return now.bodies.filter((x)=>{
		if(pick === `b:${x.id}`){ return true; }
		if(MINOR.includes(x.id) && layers.minor){ return true; }
		if(!disp.has(x.id)){ return false; }
		return x.kind === 'planet' || layers.points;
	});
}

const halos = {};
function halo(hex){
	if(!halos[hex]){
		const c = document.createElement('canvas');
		c.width = 96; c.height = 96;
		const g = c.getContext('2d'), r = g.createRadialGradient(48, 48, 0, 48, 48, 48), rgb = rgbOf(hex);
		r.addColorStop(0, `rgba(${rgb}, 0.95)`); r.addColorStop(0.22, `rgba(${rgb}, 0.5)`); r.addColorStop(0.55, `rgba(${rgb}, 0.13)`); r.addColorStop(1, `rgba(${rgb}, 0)`);
		g.fillStyle = r; g.fillRect(0, 0, 96, 96);
		halos[hex] = c;
	}
	return halos[hex];
}

function moonShade(b, p, r, alpha, sunP, lit, waxing){
	// 亮面朝着太阳那一侧:先画满月,再盖上暗的那块
	const { ctx } = b, turn = sunP ? Math.atan2(sunP[1] - p[1], sunP[0] - p[0]) : (waxing ? 0 : Math.PI), k = 1 - 2 * lit;
	ctx.save();
	ctx.translate(p[0], p[1]); ctx.rotate(turn);
	ctx.globalAlpha = alpha * 0.72; ctx.fillStyle = b.pal.dark ? '#20283c' : '#c9cdd3';
	ctx.beginPath(); ctx.arc(0, 0, r + 0.3, Math.PI / 2, Math.PI * 1.5);
	ctx.ellipse(0, 0, Math.abs(k) * r, r + 0.3, 0, Math.PI * 1.5, Math.PI / 2, k < 0);
	ctx.closePath(); ctx.fill();
	ctx.restore();
}

const BELOW = 0.62;                       // 近侧、但在地平以下的星:淡一档
export function bodyDots(b, list){
	const { ctx, cam, pal, set, now, chosen } = b, by = set.bodyColor;
	const items = list.map((x)=>({ x, p: cam.project(x.hor), color: bodyColor(pal, x, by) })).sort((u, v)=>u.p[2] - v.p[2]);
	const sun = now.byId.Sun, sunP = sun ? cam.project(sun.hor) : null;
	items.forEach(({ x, p, color })=>{
		if(!b.globe && p[2] <= 0){ return; }
		const front = b.globe ? p[2] > 0 : x.hor[2] > 0, mine = chosen === `b:${x.id}`, alpha = front ? (x.hor[2] > 0 || !b.globe || mine ? 1 : BELOW) : 0.36, dot = x.kind === 'planet' || x.kind === 'minor';
		const r = (dot ? (RADIUS[x.id] || (x.kind === 'minor' ? 3.6 : 4.8)) : 3.2) * set.bodySize * (b.small ? 0.88 : 1);
		if(dot){
			const s = r * (x.id === 'Sun' ? 3.4 + set.glow * 1.4 : 3.2), tone = x.id === 'Sun' && pal.glowOwn ? pal.glowOwn : color;
			ctx.globalAlpha = alpha * (x.id === 'Sun' ? clamp(0.6 * set.glow, 0, 1) : 0.42) * (pal.dark ? 1 : 0.6);
			ctx.drawImage(halo(tone), p[0] - s, p[1] - s, s * 2, s * 2);
			const g = ctx.createRadialGradient(p[0] - r * 0.35, p[1] - r * 0.4, r * 0.1, p[0], p[1], r);
			g.addColorStop(0, lighten(color, 0.5)); g.addColorStop(0.55, color); g.addColorStop(1, lighten(color, -0.28));
			ctx.globalAlpha = alpha; ctx.fillStyle = g;
			ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, TAU); ctx.fill();
			if(x.id === 'Moon' && sun){ const e = norm360(x.lon - sun.lon); moonShade(b, p, r, alpha, sunP, (1 - Math.cos(e * D2R)) / 2, e < 180); }
			if(x.id === 'Saturn'){ ctx.globalAlpha = alpha * 0.9; ctx.strokeStyle = lighten(color, 0.35); ctx.lineWidth = 1.1; ctx.beginPath(); ctx.ellipse(p[0], p[1], r * 1.85, r * 0.55, -0.36, 0, TAU); ctx.stroke(); }
		}
		else {
			ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = 1.5;
			ctx.beginPath(); ctx.moveTo(p[0], p[1] - r - 1); ctx.lineTo(p[0] + r + 1, p[1]); ctx.lineTo(p[0], p[1] + r + 1); ctx.lineTo(p[0] - r - 1, p[1]); ctx.closePath(); ctx.stroke();
		}
		ctx.globalAlpha = 1;
		if(front){ b.board.block(p[0] - r, p[1] - r, p[0] + r, p[1] + r); }
		b.hit(p, `b:${x.id}`, front ? 22 : 13, front ? 6 : 0);
		bodyTag(b, x, p, r, color, front, mine);
	});
}

/** 名牌:符号 + 名字 + 座内度分 + 逆行记号。挤不下时依次省名字、再省度数;行星至少留符号 */
function bodyTag(b, x, p, r, color, front, picked){
	const main = x.kind === 'planet', ref = `b:${x.id}`, g = glyphOf(x.id), tone = color, L = b.layers;
	const glyph = g ? { t: g, px: b.px(main ? 21 : 17), color: tone, glyph: true } : null;
	const name = { t: shortNameOf(x.id, x.obj), px: b.px(main ? 13 : 12), color: tone, gap: glyph ? b.px(3) : 0 };
	const tail = L.degrees ? [{ t: AstroText.AstroMsg[SIGN_IDS[x.sign]], px: b.px(13), color: signTone(b.pal, x.sign), glyph: true, gap: b.px(4) }, { t: signDegMin(x.inside), px: b.px(12), color: b.pal.textOwn ? b.pal.text : mixHex(tone, b.pal.text, 0.45), num: true, gap: b.px(1.5) }] : [];
	if(x.retro){ tail.push({ t: AstroText.AstroMsg.Retrograde, px: b.px(13), color: b.pal.axisText, glyph: true, gap: b.px(3) }); }
	const base = (picked ? 93 : (front ? (main ? 88 : 64) : (main ? 46 : 12))), o = { spots: AROUND, gap: r + 2, alpha: front ? (picked || !b.globe || x.hor[2] > 0 ? 1 : BELOW + 0.16) : (main ? 0.78 : 0.6), ref, once: ref, pad: front ? 0.86 : 0.62 };
	const put = (runs, pri, extra)=>{ if(runs.length){ b.board.add(runs.map((q)=>({ ...q })), [p], { ...o, pri, ...extra }); } };
	if(front || picked || main){ put((glyph ? [glyph] : []).concat([name], tail), base); }
	if(glyph){ put([glyph].concat(tail), base - 0.3); put([glyph], base - 0.6, { must: main && front }); }
	else { put([name], base - 0.6); }
}

// ---------- 相位 ----------
// 合相的符号先试上下,再试斜角,最后左右(名牌多半在左右)
const BESIDE = [[0, -1], [0, 1], [1, -1], [-1, -1], [1, 1], [-1, 1], [0, -2.4], [0, 2.4], [1.2, 0], [-1.2, 0]].concat(AROUND.slice(8));
export function aspectLines(b, aspects, list){
	const { ctx, cam, pal, chosen, now } = b, on = new Set(list.map((x)=>x.id)), me = b.focus && chosen && chosen.indexOf('b:') === 0 ? chosen.slice(2) : null, mineAny = me && aspects.some((a)=>(a.a === me || a.b === me) && on.has(a.a) && on.has(a.b));
	const drawn = [];
	aspects.forEach((a)=>{
		if(!on.has(a.a) || !on.has(a.b)){ return; }
		const mine = mineAny && (a.a === me || a.b === me), tight = clamp(1 - a.orb / 9, 0, 1);
		if(!b.globe && !mine){ return; }
		const u = now.byId[a.a].hor, v = now.byId[a.b].hor, p = cam.project(u), q = cam.project(v), color = aspectTone(pal, a.asp);
		ctx.strokeStyle = color; ctx.lineWidth = mine ? 1.5 + tight * 0.8 : 0.8 + tight * 0.7; ctx.globalAlpha = mine ? 0.92 : (mineAny ? 0.13 : 0.22 + tight * 0.4);
		if(a.asp === 0 || a.asp === 60){ ctx.setLineDash([4, 4]); }
		if(b.globe){ ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); }
		else { b.curve(arcBetween(u, v), color, 1.5, 0.85, 0.2, [4, 4]); }
		ctx.setLineDash([]); ctx.globalAlpha = 1;
		drawn.push({ a, p, q, color, mine, tight });
	});
	if(!b.layers.aspectMarks){ return; }
	drawn.forEach(({ a, p, q, color, mine, tight })=>{
		// 抬头看时线是弯的,符号落在弧的正中;两颗挨在一起的(合相),符号摆在它们旁边
		const mid = b.globe ? null : arcBetween(now.byId[a.a].hor, now.byId[a.b].hor), top = mid && cam.project(mid[mid.length >> 1]), close = b.globe && Math.hypot(p[0] - q[0], p[1] - q[1]) < 30;
		if(top && top[2] <= 0){ return; }
		const at = top ? [top] : (close ? [[(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]] : [0.5, 0.42, 0.58, 0.34, 0.66, 0.27, 0.73].map((t)=>[p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t])), side = close ? { spots: BESIDE, gap: 11 } : null;
		b.board.add({ t: AstroText.AstroMsg[`Asp${a.asp}`] || `${a.asp}°`, px: b.px(mine ? 17 : 15), color, glyph: !!AstroText.AstroMsg[`Asp${a.asp}`], num: !AstroText.AstroMsg[`Asp${a.asp}`] }, at, { pri: mine ? 87 : 50 + tight * 6, alpha: mine ? 1 : (mineAny ? 0.4 : 0.9 + tight * 0.1), pad: 0.92, ref: `r:${a.a}|${a.b}|${a.asp}`, ...(side || {}) });
	});
}
/** 三王星之间的相位照命盘那一项:没勾「三王星互相成相」就不画 */
export function wantedAspects(aspects, chartDisp){
	const flags = (chartDisp || []).reduce((n, x)=>n | x, 0);
	return flags & AstroConst.CHART_THREEPLANETASP ? aspects : aspects.filter((a)=>!(AstroConst.THREE_PLANETS.has(a.a) && AstroConst.THREE_PLANETS.has(a.b)));
}

// ---------- 选中与量角 ----------
export function pickRing(b, v){
	if(!v){ return; }
	const { ctx, pal } = b, p = b.cam.project(v), front = b.globe ? p[2] > 0 : p[2] > 0;
	if(!b.globe && !front){ return; }
	ctx.strokeStyle = pal.pick; ctx.lineWidth = 1.7; ctx.globalAlpha = front ? 1 : 0.5;
	ctx.beginPath(); ctx.arc(p[0], p[1], 15 * Math.max(1, b.set.bodySize * 0.9), 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
}
export function measureMarks(b, points){
	const { ctx, pal } = b;
	if(points.length > 1){ b.curve(arcBetween(points[0], points[1]), pal.measure, 2.1, 1, 0.4); }
	points.forEach((v, i)=>{
		const p = b.cam.project(v);
		if(!b.globe && p[2] <= 0){ return; }
		ctx.globalAlpha = p[2] > 0 ? 1 : 0.45; b.cross(p, 9, pal.measure, 2); ctx.globalAlpha = 1;
		b.word(i ? 'B' : 'A', p, 13, pal.measure, 99, { spots: AROUND, gap: 6, must: true });
	});
	if(points.length > 1){ const arc = arcBetween(points[0], points[1]), mid = arc[arc.length >> 1]; b.board.add({ t: degMin(gapBetween(points[0], points[1])), px: b.px(15), color: pal.measure, num: true, bold: true }, [b.cam.project(mid)], { pri: 98, must: true, spots: ABOVE, pad: 0.75 }); }
}

// ---------- 走过的路 ----------
const HALF = { Moon: 14, Jupiter: 190, Saturn: 190, Uranus: 190, Neptune: 190, Pluto: 190 };
/** 选中那颗前后各半年(月亮半个月)走过的路,逐月一个点。year.at(jd) = 那一刻的星历取样 */
export function trailOf(b, id, year, monthOf){
	if(!MAIN.includes(id) && !MINOR.includes(id)){ return; }
	const half = HALF[id] || 182, step = half / 72, pts = [], color = bodyColor(b.pal, b.now.byId[id], b.set.bodyColor), marks = [];
	let month = null;
	for(let k = -72; k <= 72; k += 1){
		const jd = b.now.jd + k * step, s = year.at(jd);
		if(!s || !s.bodies[id]){ return; }
		const ecl = toSpherical(apply(mul(rotX(s.eps), s.rot), s.bodies[id].pos)), v = b.ecl(ecl[0] - b.now.shift, ecl[1]), m = monthOf(jd);
		pts.push(v);
		if(id === 'Moon' ? k % 12 === 0 : (month !== null && m.month !== month)){ marks.push([v, m]); }
		month = m.month;
	}
	b.curve(pts.slice(0, 73), color, 1.5, 0.6, 0.12, [3, 4]);
	b.curve(pts.slice(72), color, 2, 0.95, 0.2);
	marks.forEach(([v, m])=>{ const p = b.at(v); if(!b.seen(p, v)){ return; } b.dot(p, 2.6, color); b.number(id === 'Moon' ? `${m.month}-${m.date}` : `${m.year}-${String(m.month).padStart(2, '0')}`, p, 11, color, 48, { spots: AROUND, gap: 3 }); });
}
/** 日行迹:一年里每天同一钟点太阳在天上哪里 */
export function analemmaOf(b, year, monthOf){
	const pts = [], marks = [];
	let month = null;
	for(let k = -182; k <= 183; k += 3){
		const jd = b.now.jd + k, s = year.at(jd);
		if(!s){ return; }
		const f = b.now.sky.frameAt(jd, s), v = apply(f.eqToHor, apply(s.rot, s.bodies.Sun.pos)), n = Math.hypot(v[0], v[1], v[2]), u = [v[0] / n, v[1] / n, v[2] / n], m = monthOf(jd);
		pts.push(u);
		if(month !== null && m.month !== month){ marks.push([u, m]); }
		month = m.month;
	}
	b.curve(pts, b.pal.sun, 1.8, 0.95, 0.25);
	marks.forEach(([v, m])=>{ const p = b.at(v); if(!b.seen(p, v)){ return; } b.dot(p, 2.6, b.pal.sun); b.number(`${m.year}-${String(m.month).padStart(2, '0')}`, p, 11, b.pal.sun, 47, { spots: AROUND, gap: 3 }); });
}
