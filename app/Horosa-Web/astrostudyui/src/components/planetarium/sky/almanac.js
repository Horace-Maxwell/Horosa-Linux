// 天文馆 · 一天里的升、中天、落与晨昏:在当地这一天里取样高度,再求根。高度按观测地(含月亮视差)的真高度算,
// 出没以上边缘碰到地平为准(大气折射 34 角分)。
import { computeScene, starDirection } from './scene';
import { apply, equatorToHorizon, norm360, dot, clamp, horizonAngles, refractVector, R2D } from './vec';

export const HORIZON_REFRACTION = -34 / 60;
const SLOTS = 96;

function root(f, a, b, fa, fb){
	let x0 = a, x1 = b, y0 = fa, y1 = fb;
	for(let i = 0; i < 40 && x1 - x0 > 5e-7; i += 1){
		// 割线走一步,落在区间外或太靠边时改用二分
		let m = x0 - y0 * (x1 - x0) / (y1 - y0);
		if(!(m > x0 + (x1 - x0) * 0.02 && m < x1 - (x1 - x0) * 0.02)){ m = (x0 + x1) / 2; }
		const y = f(m);
		if(y === 0){ return m; }
		if((y > 0) === (y0 > 0)){ x0 = m; y0 = y; } else { x1 = m; y1 = y; }
	}
	return (x0 + x1) / 2;
}
function peak(f, a, b){
	let lo = a, hi = b;
	for(let i = 0; i < 60 && hi - lo > 5e-6; i += 1){ const m = lo + (hi - lo) / 3, n = hi - (hi - lo) / 3; if(f(m) < f(n)){ lo = m; } else { hi = n; } }
	return (lo + hi) / 2;
}

// 高度函数 → 这一段时间里全部的升、中天、落。state:一直在地平上 'up' / 一直在地平下 'down'
function track(times, values, f, h0){
	const out = { rises: [], sets: [], tops: [], state: null };
	for(let i = 1; i < times.length; i += 1){
		const a = values[i - 1] - h0, b = values[i] - h0;
		if((a > 0) !== (b > 0)){ (b > 0 ? out.rises : out.sets).push(root((x)=>f(x) - h0, times[i - 1], times[i], a, b)); }
		if(i < times.length - 1 && values[i] >= values[i - 1] && values[i] > values[i + 1]){ const t = peak(f, times[i - 1], times[i + 1]); out.tops.push([t, f(t)]); }
	}
	if(!out.rises.length && !out.sets.length){ out.state = Math.max(...values) > h0 ? 'up' : 'down'; }
	return out;
}
const first = (t)=>({ rise: t.rises.length ? t.rises[0] : null, set: t.sets.length ? t.sets[0] : null, transit: t.tops.length ? t.tops[0][0] : null, top: t.tops.length ? t.tops[0][1] : null, state: t.state });

const altitudeOf = (sc, id)=>(sc.bodies[id] ? Math.asin(clamp(sc.bodies[id].hor[2], -1, 1)) * R2D : -90);
const limitOf = (sc, id)=>HORIZON_REFRACTION - (id === 'Sun' || id === 'Moon' ? sc.bodies[id].radius * R2D : 0);

// only 见 computeScene:只求一颗的升落,就不替每一刻去算用不着的卫星与彗星
function walk(sampler, observer, from, to, slots, only = ''){
	const times = [], scenes = [];
	for(let i = 0; i <= slots; i += 1){
		const t = from + (to - from) * i / slots, s = sampler(t);
		if(!s){ return null; }
		times.push(t);
		scenes.push(computeScene(s, observer, only));
	}
	return { times, scenes };
}

// sampler(jd) → 星历取样;返回这一段(一天)里全部天体的第一次升、中天、落 + 晨昏
export function dayAlmanac(sampler, observer, from, to){
	const w = walk(sampler, observer, from, to, SLOTS);
	if(!w){ return null; }
	const out = { from, to, observer, bodies: {}, twilight: {} }, { times, scenes } = w;
	Object.keys(scenes[0].bodies).forEach((id)=>{
		if(scenes[0].bodies[id].point || scenes[0].bodies[id].parent || scenes[0].bodies[id].comet){ return; }
		out.bodies[id] = first(track(times, scenes.map((s)=>altitudeOf(s, id)), (t)=>altitudeOf(computeScene(sampler(t), observer, ''), id), limitOf(scenes[0], id)));
	});
	const v = scenes.map((s)=>altitudeOf(s, 'Sun')), f = (t)=>altitudeOf(computeScene(sampler(t), observer, ''), 'Sun');
	[['civil', -6], ['nautical', -12], ['astronomical', -18]].forEach(([k, h])=>{ const r = first(track(times, v, f, h)); out.twilight[k] = { dawn: r.rise, dusk: r.set, state: r.state }; });
	return out;
}

// 这一趟:正在天上的给它这次升起到落下;还没升起的给下一趟
export function choosePass(t, jd){
	if(t.state){ return { rise: null, set: null, transit: null, top: null, state: t.state }; }
	const lastRise = t.rises.filter((x)=>x <= jd).pop(), lastSet = t.sets.filter((x)=>x <= jd).pop();
	const up = lastRise !== undefined ? (lastSet === undefined || lastRise > lastSet) : t.sets.some((x)=>x > jd && !t.rises.some((r)=>r > jd && r < x));
	const rise = up ? (lastRise === undefined ? null : lastRise) : (t.rises.find((x)=>x > jd) || null);
	const after = up ? jd : rise, set = after === null ? null : t.sets.find((x)=>x > after) || null;
	const top = t.tops.find(([x])=>x > (rise === null ? jd - 0.6 : rise) && x < (set === null ? jd + 0.9 : set)) || null;
	return { rise, set, transit: top ? top[0] : null, top: top ? top[1] : null, state: null };
}

// 某颗太阳系天体此刻这一趟
export function bodyPass(sampler, observer, jd, id){
	const w = walk(sampler, observer, jd - 1, jd + 1.6, 180, id);
	if(!w || !w.scenes[0].bodies[id] || w.scenes[0].bodies[id].point){ return null; }
	return choosePass(track(w.times, w.scenes.map((s)=>altitudeOf(s, id)), (t)=>altitudeOf(computeScene(sampler(t), observer, id), id), limitOf(w.scenes[0], id)), jd);
}

// 固定在星空上的方向(恒星、深空天体)此刻这一趟
export function fixedPass(sampler, observer, jd, star){
	const mid = sampler(jd);
	if(!mid){ return null; }
	const sc = computeScene(mid, observer, ''), dir = apply(sc.rot, star.move ? starDirection(star.pos, star.move, sc) : star.dir);
	const f = (t)=>{ const s = sampler(t); return s ? Math.asin(clamp(dot([0, 0, 1], apply(equatorToHorizon(norm360(s.gast + observer.lon), observer.lat), dir)), -1, 1)) * R2D : NaN; };
	const times = [], values = [];
	for(let i = 0; i <= 180; i += 1){ const t = jd - 1 + 2.6 * i / 180, v = f(t); if(!Number.isFinite(v)){ return null; } times.push(t); values.push(v); }
	return choosePass(track(times, values, f, HORIZON_REFRACTION), jd);
}

// 一段时间里的高度曲线:每一点 { t, alt:看上去的高度(含大气折射), sun:太阳高度, moon:月亮高度, lit:月面照亮多少 }。目标给天体名,或恒星,或星空里的方向
export function altitudeTrack(sampler, observer, from, to, target, steps = 96){
	const out = [];
	for(let i = 0; i <= steps; i += 1){
		const t = from + (to - from) * i / steps, s = sampler(t);
		if(!s){ return null; }
		const sc = computeScene(s, observer, target.kind === 'body' ? target.id : ''), b = target.kind === 'body' ? sc.bodies[target.id] : null;
		if(target.kind === 'body' && !b){ return null; }
		const seen = b ? b.seen : refractVector(apply(sc.toHor, target.star ? starDirection(target.star.pos, target.star.move, sc) : target.dir));
		out.push({ t, alt: horizonAngles(seen)[1], sun: sc.sunAlt, moon: horizonAngles(sc.bodies.Moon.seen)[1], lit: sc.bodies.Moon.lit });
	}
	return out;
}
// 天够暗的时候里它最高的那一刻;整段都不够暗或都在地平线下 = null
export function bestMoment(track, dark = -12){
	return (track || []).reduce((m, p)=>(p.sun < dark && p.alt > 0 && (!m || p.alt > m.alt) ? p : m), null);
}
