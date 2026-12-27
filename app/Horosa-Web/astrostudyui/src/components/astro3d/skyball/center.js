// 浑天仪 · 换个中心看:站在太阳、月亮或别的行星上,周围各星落在黄道哪里、绕着什么样的路走。
// 起盘那一刻的位置与轨道用计算服务给的;推动时间后 = 那份数 + 星历给出的移动量。
import * as AstroText from '../../../constants/AstroText';
import { fromSpherical, toSpherical, apply, mul, rotX, sub, len, norm360, wrap180, clamp } from '../../planetarium/sky/vec';
import { ZODIAC } from '../../planetarium/sky/lines';
import { CENTER_BODY_NAME } from '../ephemInterp';
import { TAU } from './brush';
import { AROUND } from './labels';
import { SIGN_IDS, signTone, bodyColor, aspectTone, rgbOf } from './palette';
import { signDegMin, signIndex } from './angles';
import { nameOf, glyphOf } from './chartSky';

const NAMES = { Earth: '地球' };
const RADIUS = { Sun: 9, Jupiter: 6.6, Saturn: 6, Moon: 4.4, Pluto: 3.8 };
const EARTH_COLOR = ['#6fb2ff', '#2b62ad'];
export const centreBody = (key)=>CENTER_BODY_NAME[key] || key;
export const centreName = (id)=>NAMES[id] || nameOf(id);
// 颜色跟「行星颜色」那一项走,与别的看法一致;当中心的那颗没有所在星座,按本色
const toneOf = (pal, id, by, sign)=>(id === 'Earth' ? EARTH_COLOR[pal.dark ? 0 : 1] : bodyColor(pal, { id, sign, kind: 'planet', obj: { id } }, by === 'sign' && sign === undefined ? 'own' : by));

const positionOf = (sample, id)=>(id === 'Earth' ? [0, 0, 0] : (sample.bodies[id] ? sample.bodies[id].pos : null));
/** 星历一刻:从 centre 看 id 的黄经、黄纬、距离 */
export function seenFrom(sample, centre, id){
	const a = positionOf(sample, id), c = positionOf(sample, centre);
	if(!a || !c){ return null; }
	const v = apply(mul(rotX(sample.eps), sample.rot), sub(a, c));
	const [lon, lat] = toSpherical(v);
	return { lon, lat, dist: len(v) };
}

/** 这一刻从某个中心看出去。state = 服务给的起盘那一刻;shift = 恒星黄道相对回归黄道差多少 */
export function centreMoment(state, sample, origin, still, shift){
	const centre = centreBody(state.center);
	const bodies = (state.bodies || []).map((b)=>{
		const a = still || !sample || !origin ? null : seenFrom(sample, centre, b.id), z = a ? seenFrom(origin, centre, b.id) : null;
		const lon = a ? norm360(b.lon + wrap180(a.lon - z.lon)) : norm360(b.lon), lat = a ? b.lat + a.lat - z.lat : b.lat;
		const own = norm360(lon - shift);
		return { ...b, lon, lat, dist: a ? b.dist * a.dist / (z.dist || 1) : b.dist, own, sign: signIndex(own), inside: own % 30 };
	});
	return { centre, bodies, byId: bodies.reduce((m, b)=>{ m[b.id] = b; return m; }, {}), orbits: state.orbits || {}, aspects: state.aspects || [], shift };
}

export function drawCentre(b, m, spread){
	const { ctx, cam, pal, chosen } = b, R = 1, at = (v)=>cam.project(v), on = (lon, r, z = 0)=>{ const p = fromSpherical(lon, 0); return at([p[0] * r, p[1] * r, z]); };
	// 外圈:十二星座与逐度刻度
	for(let k = 0; k < 12; k += 1){
		ctx.beginPath();
		for(let i = 0; i <= 10; i += 1){ const p = on(k * 30 + m.shift + i * 3, R); if(i){ ctx.lineTo(p[0], p[1]); } else { ctx.moveTo(p[0], p[1]); } }
		for(let i = 10; i >= 0; i -= 1){ const p = on(k * 30 + m.shift + i * 3, 0.88); ctx.lineTo(p[0], p[1]); }
		ctx.closePath(); ctx.fillStyle = pal.gold; ctx.globalAlpha = k % 2 ? 0.17 : 0.08; ctx.fill(); ctx.globalAlpha = 1;
		const p = on(k * 30 + 15 + m.shift, 0.94);
		b.board.add([{ t: AstroText.AstroMsg[SIGN_IDS[k]], px: b.px(17), color: signTone(pal, k), glyph: true }, { t: ZODIAC[k], px: b.px(13), color: pal.gold, gap: b.px(3) }], [p], { pri: 71, pad: 0.6, once: `z${k}` });
		b.board.add([{ t: AstroText.AstroMsg[SIGN_IDS[k]], px: b.px(17), color: signTone(pal, k), glyph: true }], [p], { pri: 70, pad: 0.6, once: `z${k}` });
	}
	const ring = (r, w, a)=>{ ctx.beginPath(); for(let i = 0; i <= 120; i += 1){ const p = on(i * 3, r); if(i){ ctx.lineTo(p[0], p[1]); } else { ctx.moveTo(p[0], p[1]); } } ctx.strokeStyle = pal.gold; ctx.lineWidth = w; ctx.globalAlpha = a; ctx.stroke(); ctx.globalAlpha = 1; };
	ring(R, 1.5, 0.95); ring(0.88, 1.1, 0.75);
	ctx.strokeStyle = pal.gold; ctx.lineWidth = 0.8; ctx.globalAlpha = 0.7; ctx.beginPath();
	for(let i = 0; i < 360; i += 1){ const p = on(i + m.shift, 0.88), q = on(i + m.shift, 0.88 - (i % 30 === 0 ? 0.042 : (i % 10 === 0 ? 0.027 : (i % 5 === 0 ? 0.018 : 0.01)))); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }
	ctx.stroke(); ctx.globalAlpha = 1;
	if(b.layers.numbers){ for(let i = 0; i < 360; i += 30){ [10, 20].forEach((x)=>b.number(`${x}°`, on(i + x + m.shift, 0.815), 10.5, pal.goldSoft, 20, { pad: 0.3 })); } }

	// 远近:开方缩进圈里,近的不挤作一团;等距摆则按远近次序一圈一圈排
	let far = 0;
	m.bodies.forEach((x)=>{ far = Math.max(far, x.dist); });
	Object.keys(m.orbits).forEach((id)=>(m.orbits[id].samples || []).forEach((s)=>{ far = Math.max(far, s.dist); }));
	const mean = (id)=>{ const o = m.orbits[id], s = (o && o.samples) || []; return s.length ? s.reduce((n, x)=>n + x.dist, 0) / s.length : (m.byId[id] ? m.byId[id].dist : 0); };
	const rank = m.bodies.map((x)=>x.id).sort((x, y)=>mean(x) - mean(y));
	const radius = (id, d)=>(spread === 'even' ? 0.13 + 0.64 * (rank.indexOf(id) + 0.6) / rank.length : 0.09 + 0.7 * Math.sqrt(d / (far || 1)));
	const spot = (id, lon, lat, d)=>{ const r = radius(id, d), v = fromSpherical(lon, lat); return at([v[0] * r, v[1] * r, v[2] * r]); };
	m.bodies.forEach((x)=>{
		const o = m.orbits[x.id], s = o && o.samples;
		if(!s || s.length < 2){ return; }
		const P = s.map((q)=>spot(x.id, q.lon, q.lat, q.dist)), mine = chosen === `b:${x.id}`;
		if(o.closed){ P.push(P[0]); }
		ctx.strokeStyle = toneOf(pal, x.id, b.set.bodyColor, x.sign); ctx.lineWidth = mine ? 2 : 1.1; ctx.globalAlpha = mine ? 0.95 : 0.5;
		ctx.beginPath(); P.forEach((p, i)=>{ if(i){ ctx.lineTo(p[0], p[1]); } else { ctx.moveTo(p[0], p[1]); } }); ctx.stroke(); ctx.globalAlpha = 1;
	});
	const place = {};
	m.bodies.forEach((x)=>{ place[x.id] = spot(x.id, x.lon, x.lat, x.dist); });
	if(b.layers.aspects){
		m.aspects.forEach((a)=>{
			const p = place[a.a], q = place[a.b];
			if(!p || !q){ return; }
			const mine = chosen === `b:${a.a}` || chosen === `b:${a.b}`, color = aspectTone(pal, a.aspect), mark = AstroText.AstroMsg[`Asp${a.aspect}`];
			b.segment(p, q, color, mine ? 1.8 : 1, mine ? 0.9 : 0.34);
			if(b.layers.aspectMarks && Math.hypot(p[0] - q[0], p[1] - q[1]) > 34){
				const t = [0.5, 0.42, 0.58, 0.34, 0.66].map((k)=>[p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]);
				b.board.add({ t: mark || `${a.aspect}°`, px: b.px(15), color, glyph: !!mark, num: !mark }, t, { pri: mine ? 86 : 50, alpha: mine ? 1 : 0.75, pad: 0.7 });
			}
		});
	}
	const dot = (p, r, color)=>{
		const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], r * 3.2), c = rgbOf(color);
		g.addColorStop(0, `rgba(${c}, 0.5)`); g.addColorStop(1, `rgba(${c}, 0)`);
		ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], p[1], r * 3.2, 0, TAU); ctx.fill();
		b.dot(p, r, color);
	};
	const c = toneOf(pal, m.centre, b.set.bodyColor), middle = at([0, 0, 0]);
	dot(middle, m.centre === 'Sun' ? 13 : 10, c);
	b.board.block(middle[0] - 13, middle[1] - 13, middle[0] + 13, middle[1] + 13);
	b.board.add({ t: centreName(m.centre), px: b.px(14), color: c, bold: true }, [middle], { pri: 97, spots: AROUND, gap: 13, must: true });
	m.bodies.forEach((x)=>{
		const p = place[x.id], edge = on(x.lon, 0.88), color = toneOf(pal, x.id, b.set.bodyColor, x.sign), r = (RADIUS[x.id] || 5) * clamp(b.set.bodySize, 0.6, 2), mine = chosen === `b:${x.id}`;
		ctx.setLineDash([2, 4]); b.segment(p, edge, color, 1, mine ? 0.9 : 0.34); ctx.setLineDash([]);
		b.dot(edge, 2.6, color);
		dot(p, r, color);
		if(x.id === 'Earth'){ ctx.strokeStyle = pal.gold; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(p[0], p[1], r + 3, 0, TAU); ctx.stroke(); }
		if(mine){ ctx.strokeStyle = pal.pick; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.arc(p[0], p[1], r + 7, 0, TAU); ctx.stroke(); }
		b.board.block(p[0] - r, p[1] - r, p[0] + r, p[1] + r);
		const g = glyphOf(x.id), ref = `b:${x.id}`, head = g ? [{ t: g, px: b.px(20), color, glyph: true }] : [], name = [{ t: centreName(x.id), px: b.px(13), color, gap: g ? b.px(3) : 0 }];
		const tail = b.layers.degrees ? [{ t: AstroText.AstroMsg[SIGN_IDS[x.sign]], px: b.px(13), color: signTone(pal, x.sign), glyph: true, gap: b.px(4) }, { t: signDegMin(x.inside), px: b.px(12), color, num: true, gap: b.px(1.5) }] : [];
		if(x.speed < 0 && b.layers.degrees){ tail.push({ t: AstroText.AstroMsg.Retrograde, px: b.px(13), color: pal.axisText, glyph: true, gap: b.px(3) }); }
		const put = (runs, pri, must)=>b.board.add(runs.map((q)=>({ ...q })), [p], { pri, spots: AROUND, gap: r + 3, ref, once: ref, must });
		put(head.concat(name, tail), 88); put((g ? head : name).concat(tail), 87.7); put(g ? head : name, 87.4, true);
		b.hit(p, ref, 20, 6);
	});
}
