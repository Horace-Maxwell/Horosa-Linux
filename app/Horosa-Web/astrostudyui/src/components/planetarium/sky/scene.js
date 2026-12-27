// 天文馆 · 某一刻、某一地的天空:星历取样 + 观测地 → 各天体站心位置、地平方位、相位、食象,以及坐标系之间的旋转矩阵。纯计算,不碰画面。
import { mul, transpose, apply, applyT, unit, sub, add, scale, len, dot, cross, norm360, horizonAngles, refractVector, toSpherical, equatorToHorizon, rotX, J2000, J2000_TO_GALACTIC, LIGHT_AU_PER_DAY, AU_KM, R2D, angleBetween } from './vec';
import { observerVector, appearance, bodyFrame, galileanVectors, isBehind, obscuration, earthShadowRadii, BODY_SIZE } from './solar';
import { SATURN_MOONS, saturnMoonOffsets } from './saturnMoons';
import { COMETS, cometAt } from './comets';

export const PLANETS = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
export const MINOR_PLANETS = ['Ceres', 'Pallas', 'Juno', 'Vesta'];
export const JUPITER_MOONS = ['Io', 'Europa', 'Ganymede', 'Callisto'];
export { SATURN_MOONS };
export const MOONS_OF = { Jupiter: JUPITER_MOONS, Saturn: SATURN_MOONS };
const MOON_MAG = { Io: 5.0, Europa: 5.3, Ganymede: 4.6, Callisto: 5.7 };          // 冲日平均星等
// 土星卫星的绝对星等(离太阳、离地球各一天文单位时)。土卫八一面亮一面暗:在土星西边时最亮,在东边时最暗,两头各是公布的平均冲日星等 10.2 与 11.9
const SATURN_MOON_MAG = { Mimas: 3.3, Enceladus: 2.1, Tethys: 0.6, Dione: 0.8, Rhea: 0.1, Titan: -1.28, Iapetus: 1.5 };
const IAPETUS_SWING = 0.85;

// only:只求某一颗的去向时给它的名字('' = 只要日月行星),别的卫星与彗星就不算;不给 = 全都算
export function computeScene(sample, observer, only){
	const { rot, gast, bodies, eps, jd } = sample;
	const lst = norm360(gast + observer.lon);
	const eqToHor = equatorToHorizon(lst, observer.lat);
	const toHor = mul(eqToHor, rot);                                             // J2000 → 地平
	const obs = applyT(rot, observerVector(observer.lat, lst, observer.height || 0));
	const jdTT = jd + sample.deltaT / 86400;
	const out = {
		jd, jdTT, lst, eps, observer, rot, eqToHor, toHor, bodies: {}, years: (jd - J2000) / 365.25,
		eclToEq: transpose(rotX(eps)),                                           // 当日黄道 → 当日赤道
		// 地球公转速度 / 光速:恒星的周年光行差
		beta: scale(bodies.Sun.vel, -1 / LIGHT_AU_PER_DAY),
	};
	out.eclToHor = mul(eqToHor, out.eclToEq);
	out.galToHor = mul(toHor, transpose(J2000_TO_GALACTIC));
	const place = (id, geo, mag, vel)=>{
		const pos = sub(geo, obs);
		const dir = unit(pos), hor = apply(toHor, dir);
		const b = { id, geo, pos, dir, hor, seen: observer.refraction === false ? hor : refractVector(hor), mag, vel };
		out.bodies[id] = b;
		return b;
	};
	Object.keys(bodies).forEach((id)=>{
		if(id === 'Node'){
			const g = unit(bodies.Node.pos);                                       // 月亮升交点:方向点,没有距离
			['Node', 'SouthNode'].forEach((k, i)=>{ const dir = i ? scale(g, -1) : g, hor = apply(toHor, dir); out.bodies[k] = { id: k, geo: null, vel: scale(bodies.Node.vel, (i ? -1 : 1) / (len(bodies.Node.pos) || 1)), pos: dir, dir, hor, seen: observer.refraction === false ? hor : refractVector(hor), mag: null, point: true }; });
			return;
		}
		place(id, bodies[id].pos, bodies[id].mag, bodies[id].vel);
	});
	const sun = out.bodies.Sun;
	Object.values(out.bodies).forEach((b)=>{ if(!b.point){ Object.assign(b, appearance(b.id, b.pos, sun.pos)); } });
	if(out.bodies.Jupiter && (only === undefined || JUPITER_MOONS.indexOf(only) >= 0)){
		const jup = bodies.Jupiter.pos, extra = 5 * Math.log10(out.bodies.Jupiter.dist * out.bodies.Jupiter.sunDist / (4.2 * 5.2));
		galileanVectors(jup, jdTT).forEach((m)=>{
			const b = place(m.id, m.pos, MOON_MAG[m.id] + extra);
			Object.assign(b, appearance(m.id, b.pos, sun.pos), { parent: 'Jupiter', front: m.front });
			b.hidden = isBehind('Jupiter', out.bodies.Jupiter.pos, b.pos, jdTT);      // 被木星挡住:不画
		});
	}
	if(out.bodies.Saturn && (only === undefined || SATURN_MOONS.indexOf(only) >= 0)){
		const p = out.bodies.Saturn, west = unit(cross(p.dir, [0, 0, 1]));              // 从地球看出去,天球上的西边
		saturnMoonOffsets(jdTT - p.dist / LIGHT_AU_PER_DAY).forEach(({ id, offset })=>{
			const b = place(id, add(bodies.Saturn.pos, offset), 0);
			Object.assign(b, appearance(id, b.pos, sun.pos), { parent: 'Saturn', front: dot(offset, p.dir) < 0 });
			b.mag = SATURN_MOON_MAG[id] + 5 * Math.log10(b.dist * b.sunDist) - (id === 'Iapetus' ? IAPETUS_SWING * dot(unit(offset), west) : 0);
			b.hidden = isBehind('Saturn', p.pos, b.pos, jdTT);
		});
	}
	COMETS.forEach((id)=>{
		if(only !== undefined && only !== id){ return; }
		const c = cometAt(id, jdTT, bodies.Sun.pos, out.beta);
		if(c){ const b = place(id, c.pos, c.mag); Object.assign(b, appearance(id, b.pos, sun.pos), { comet: true }); }
	});
	const moon = out.bodies.Moon;
	const sep = angleBetween(moon.dir, sun.dir);
	out.solarEclipse = obscuration(sun.radius, moon.radius, sep);
	// 日全食:月面盖住整个日面
	out.totality = sep + sun.radius <= moon.radius;
	// 月食:月球离地影轴多远(千米),与本影 / 半影半径比
	const axis = scale(unit(bodies.Sun.pos), -1), along = dot(bodies.Moon.pos, axis);
	const off = sub(bodies.Moon.pos, scale(axis, along)), r = earthShadowRadii(len(bodies.Moon.pos), len(bodies.Sun.pos));
	out.shadow = { axis, offset: scale(off, AU_KM / BODY_SIZE.Moon[0]), umbra: r.umbra / BODY_SIZE.Moon[0], penumbra: r.penumbra / BODY_SIZE.Moon[0], near: along > 0 && len(off) * AU_KM < r.penumbra + BODY_SIZE.Moon[0] };
	out.lunarEclipse = out.shadow.near ? Math.max(0, Math.min(1, (out.shadow.umbra + 1 - len(out.shadow.offset)) / 2)) : 0;
	const phaseLon = norm360(eclipticOf(out, moon.geo)[0] - eclipticOf(out, sun.geo)[0]);
	out.moonAge = phaseLon;                                                      // 日月黄经差 0..360
	out.sunAlt = horizonAngles(sun.hor)[1];
	return out;
}

// 方向在各坐标系里的度数
export const equatorialOf = (scene, dir)=>toSpherical(apply(scene.rot, dir));          // 当日真赤道:赤经、赤纬
export const j2000Of = (dir)=>toSpherical(dir);
export const eclipticOf = (scene, dir)=>toSpherical(applyT(scene.eclToEq, apply(scene.rot, dir)));
export const galacticOf = (dir)=>toSpherical(apply(J2000_TO_GALACTIC, dir));
export const horizontalOf = (scene, dir)=>horizonAngles(apply(scene.toHor, dir));
export const frameOf = (scene, id)=>bodyFrame(id, scene.jdTT, scene.bodies[id] ? scene.bodies[id].dist : 0);
export const degrees = (r)=>r * R2D;

// 恒星:J2000 位置 + 自行 + 周年光行差 → 此刻方向(J2000 坐标系)
export function starDirection(p, pmPerYear, scene){
	const y = scene.years, b = scene.beta;
	return unit([p[0] + pmPerYear[0] * y + b[0], p[1] + pmPerYear[1] * y + b[1], p[2] + pmPerYear[2] * y + b[2]]);
}
