// 浑天仪 · 一张命盘的天空。起盘那一刻的数全部取命盘自己的(黄经、宫头、四轴、相位、恒星黄道),一个数都不重算;
// 推动时间后 = 命盘的数 + 星历给出的移动量,推回起盘时刻自然回到原数。纯计算,不碰画面。
import * as AstroConst from '../../../constants/AstroConst';
import * as AstroText from '../../../constants/AstroText';
import DateTime from '../../comp/DateTime';
import { aspectPhasesOf } from '../../../utils/aspectLines';
import { skyFrameOf } from '../astro3dMain/skyFrames';
import { houseCusps, ascLon, mcLon } from '../pdHouseCusps';
import { computeScene } from '../../planetarium/sky/scene';
import { parseGeoDegree } from '../../planetarium/sky/observer';
import { mul, transpose, rotX, apply, fromSpherical, toSpherical, norm360, wrap180, equatorToHorizon, horizonAngles, refractionDeg, precessionFromJ2000, J2000, J2000_TO_GALACTIC } from '../../planetarium/sky/vec';
import { signIndex } from './angles';

const SIDEREAL_DAY = 360.98564736629;          // 一天里恒星时走的度数
const AYAN_PER_DAY = 50.29 / 3600 / 365.25;    // 恒星黄道相对分点每天退的度数
export const MAIN = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
export const MINOR = ['Ceres', 'Pallas', 'Juno', 'Vesta'];
const AXES = ['Asc', 'Desc', 'MC', 'IC'];
// 名牌上的短名(全名见右栏)
const SHORT = { 'North Node': '北交', 'South Node': '南交', 'Dark Moon': '暗月', 'Purple Clouds': '紫气', Chiron: '凯龙', Syzygy: '朔望点', Intp_Apog: '月远地点', Intp_Perg: '月近地点' };
export const nameOf = (id, obj)=>AstroText.AstroMsgCN[id] || (obj && obj.__name) || AstroText.AstroTxtMsg[id] || id;
export const shortNameOf = (id, obj)=>SHORT[id] || nameOf(id, obj);
export const glyphOf = (id)=>{ const g = AstroText.AstroMsg[id]; return g && g.length === 1 && g !== '{' ? g : null; };
export const houseNumber = (h)=>{ const n = Number(`${h || ''}`.replace('House', '')); return n >= 1 && n <= 12 ? n : null; };
// 各星自己的容许度(与排盘服务同一张表);没列的点不主动成相
const ORB = { Sun: 15, Moon: 12, Mercury: 7, Venus: 8, Mars: 8, Jupiter: 9, Saturn: 9, Uranus: 5, Neptune: 5, Pluto: 5, Chiron: 5, 'North Node': 12, 'South Node': 12, Pholus: 3, Ceres: 3, Pallas: 3, Juno: 3, Vesta: 3 };
const MAJOR = [0, 60, 90, 120, 180];
const PASSIVE = new Set(['North Node', 'South Node', 'Pars Fortuna', 'Dark Moon', 'Purple Clouds', 'Syzygy']);

// 起盘时刻(世界时儒略日)与当地民用时
export function chartClock(chartObj){
	const c = chartObj.chart || {}, p = chartObj.params || {};
	const base = new DateTime();
	if(p.zone){ base.setZone(p.zone); }
	const birth = `${p.birth || ''}`;
	if(birth){ base.parse(birth, birth.length > 11 ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD'); }
	if(p.ad !== undefined && p.ad !== null){ base.ad = p.ad; }
	base.calcJdn();
	const jd = c.date && Number.isFinite(Number(c.date.jd)) ? Number(c.date.jd) : base.jdn;
	return { jd, base };
}

/** 宫头 → 某黄经落第几宫(1–12) */
export function houseOf(cusps, lon){
	if(!cusps){ return null; }
	for(let i = 0; i < 12; i += 1){
		const size = norm360(cusps[(i + 1) % 12] - cusps[i]);
		if(norm360(lon - cusps[i]) < size){ return i + 1; }
	}
	return null;
}

/** 各星之间按给定容许度成的相。orb 为数 = 一律用它;为 null = 各星自己的容许度,有一颗够得着就算 */
export function findAspects(list, angles, orb){
	const out = [];
	for(let i = 0; i < list.length; i += 1){
		for(let j = i + 1; j < list.length; j += 1){
			const a = list[i], b = list[j], sep = Math.abs(wrap180(a.lon - b.lon));
			let best = null;
			angles.forEach((asp)=>{ const d = Math.abs(sep - asp); if(!best || d < best.orb){ best = { asp, orb: d }; } });
			const limit = orb === null ? Math.max(ORB[a.id] || 0, ORB[b.id] || 0) : orb;
			if(!best || best.orb > limit || (PASSIVE.has(a.id) && PASSIVE.has(b.id))){ continue; }
			const closing = Math.abs(Math.abs(wrap180(a.lon + (a.speed || 0) * 0.01 - b.lon - (b.speed || 0) * 0.01)) - best.asp) < best.orb;
			out.push({ a: a.id, b: b.id, asp: best.asp, orb: best.orb, phase: best.orb < 1 / 60 ? 'Exact' : (closing ? 'Applicative' : 'Separative') });
		}
	}
	return out;
}

export class ChartSky{
	constructor(chartObj){
		this.chartObj = chartObj;
		const c = chartObj.chart, p = chartObj.params || {};
		const clock = chartClock(chartObj);
		this.jd = clock.jd;
		this.base = clock.base;
		const byId = {};
		(c.objects || []).forEach((o)=>{ byId[o.id] = o; });
		(chartObj.lots || []).forEach((o)=>{ if(!byId[o.id]){ byId[o.id] = { ...o, lot: true }; } });
		this.objects = byId;
		const lat = parseGeoDegree(p.gpsLat !== undefined && p.gpsLat !== null ? p.gpsLat : p.lat), lon = parseGeoDegree(p.gpsLon !== undefined && p.gpsLon !== null ? p.gpsLon : p.lon);
		this.lat = lat === null ? 0 : lat;
		this.lon = lon === null ? 0 : lon;
		const f = skyFrameOf(chartObj, this.lat), t = (this.jd - J2000) / 36525;
		this.eps = f ? f.eps : 23.4392911 - 0.0130042 * t;
		this.ramc = f ? f.ramc : norm360(280.46061837 + SIDEREAL_DAY * (this.jd - J2000) + this.lon);
		this.shift = f ? f.shift : 0;                          // 回归黄经 − 盘上黄经(回归盘为 0)
		if(Math.abs(this.shift) < 0.02){ this.shift = 0; }
		this.cusps = Array.from({ length: 12 }, ()=>null);
		(c.houses || []).forEach((h)=>{ const n = houseNumber(h.id); if(n){ this.cusps[n - 1] = Number(h.lon); } });
		if(this.cusps.some((x)=>x === null || !Number.isFinite(x))){ this.cusps = null; }
		this.axes = {};
		AXES.forEach((id)=>{ if(byId[id] && Number.isFinite(byId[id].lon)){ this.axes[id] = byId[id].lon; } });
		if(this.axes.Asc === undefined){ this.axes.Asc = norm360(ascLon(this.ramc, this.lat, this.eps) - this.shift); }
		if(this.axes.MC === undefined){ this.axes.MC = norm360(mcLon(this.ramc, this.eps) - this.shift); }
		if(this.axes.Desc === undefined){ this.axes.Desc = norm360(this.axes.Asc + 180); }
		if(this.axes.IC === undefined){ this.axes.IC = norm360(this.axes.MC + 180); }
		this.system = this.matchSystem();
		this.bySign = !!this.cusps && this.cusps.every((x)=>Math.abs(wrap180(x - Math.round(x / 30) * 30)) < 0.01);   // 按整座分宫:宫头就是座头
		this.fortune = this.matchFortune();
		this.aspects = this.chartAspects();
		this.aspectAngles = Array.from(new Set(MAJOR.concat(this.aspects.map((x)=>x.asp)))).sort((a, b)=>a - b);
	}

	// 命盘自己的宫制能不能就地推:找一个算出来与命盘十二宫头逐个相合的公式;找不到 = 推动时先不画宫,停下来再问服务
	matchSystem(){
		if(!this.cusps){ return null; }
		const fits = (list)=>list && list.every((x, i)=>x !== null && x !== undefined && Math.abs(wrap180(x - this.cusps[i])) < 0.03);
		const found = ['core_alchabitius', 'regiomontanus', 'placidus', 'topocentric', 'porphyry', 'equal_ecliptic', 'meridian'].find((s)=>fits(this.cuspsAt(s, this.ramc, this.eps, this.shift)));
		if(found){ return found; }
		return ['sign', 'signMiddle'].find((s)=>fits(this.cuspsAt(s, this.ramc, this.eps, this.shift))) || null;
	}

	cuspsAt(system, ramc, eps, shift){
		try{
			if(system === 'sign' || system === 'signMiddle'){
				const asc = norm360(ascLon(ramc, this.lat, eps) - shift), first = system === 'sign' ? Math.floor(asc / 30) * 30 : asc - 15;
				return Array.from({ length: 12 }, (_, i)=>norm360(first + i * 30));
			}
			const r = houseCusps(system, ramc, this.lat, eps);
			return r && r.full ? r.cusps.map((x)=>(x === null ? null : norm360(x - shift))) : null;
		}catch(e){ return null; }
	}

	// 福点按哪条式子来的(昼:升 + 月 − 日;夜:升 + 日 − 月),推动时间后照同一条式子走
	matchFortune(){
		const o = this.objects['Pars Fortuna'], s = this.objects.Sun, m = this.objects.Moon;
		if(!o || !s || !m){ return 0; }
		const d = norm360(o.lon - this.axes.Asc);
		if(Math.abs(wrap180(d - (m.lon - s.lon))) < 0.05){ return 1; }
		return Math.abs(wrap180(d - (s.lon - m.lon))) < 0.05 ? -1 : 0;
	}

	chartAspects(){
		const table = (this.chartObj.aspects && this.chartObj.aspects.normalAsp) || {}, seen = new Set(), out = [];
		Object.keys(table).forEach((id)=>aspectPhasesOf(this.chartObj, id).forEach((phase)=>(table[id][phase] || []).forEach((x)=>{
			const key = `${[id, x.id].sort().join('|')}|${x.asp}`;
			if(seen.has(key)){ return; }
			seen.add(key);
			out.push({ a: id, b: x.id, asp: Number(x.asp), orb: Math.abs(Number(x.orb)) || 0, phase });
		})));
		return out;
	}

	frameAt(jd, sample){
		const days = jd - this.jd;
		const lst = norm360(this.ramc + SIDEREAL_DAY * days), eps = this.eps - 0.0130042 / 36525 * days, shift = this.shift ? norm360(this.shift + AYAN_PER_DAY * days) : 0;
		const eqToHor = equatorToHorizon(lst, this.lat), eclToEq = transpose(rotX(eps));
		const j2000ToHor = mul(eqToHor, sample ? sample.rot : precessionFromJ2000(jd));
		return { jd, days, lst, eps, shift, lat: this.lat, lon: this.lon, eqToHor, eclToEq, eclToHor: mul(eqToHor, eclToEq), j2000ToHor, galToHor: mul(j2000ToHor, transpose(J2000_TO_GALACTIC)) };
	}

	/** 某一刻的天空。sample = 那一刻的星历取样,origin = 起盘那一刻的取样(两者之差 = 移动量);没有星历时按命盘给的日速走;cusps = 服务给的那一刻的宫头(没有就按同一宫制就地推) */
	moment(jd, sample, origin, cusps){
		const still = Math.abs(jd - this.jd) < 1e-7;
		const f = this.frameAt(jd, sample), out = { ...f, still, bodies: [], byId: {}, sky: this };
		const now = sample && origin && !still ? motionTable(sample) : null, then = now ? motionTable(origin) : null;
		const moveOf = (id, o)=>{
			if(still){ return { dLon: 0, dLat: 0, speed: o.lonspeed }; }
			const a = now && now[id], b = then && then[id];
			if(a && b){ return { dLon: wrap180(a[0] - b[0]), dLat: a[1] - b[1], speed: a[2] }; }
			const v = id === 'Purple Clouds' ? 0.0352 : (Number(o.lonspeed) || 0);
			// 没有星历可查的点:匀速的(交点、暗月、紫气)照匀速走;别的只在头两天内按日速走
			const steady = id === 'Purple Clouds' || id === 'Dark Moon' || id === 'North Node' || id === 'South Node';
			return steady || (Math.abs(f.days) < 2 && !now && MAIN.includes(id)) ? { dLon: v * f.days, dLat: 0, speed: v } : null;
		};
		out.axes = still ? this.axes : axesAt(f, this.lat);
		out.cusps = still ? this.cusps : cusps || (this.system ? this.cuspsAt(this.system, f.lst, f.eps, f.shift) : null);
		const slide = f.shift ? wrap180(f.shift - this.shift) : 0;
		Object.keys(this.objects).forEach((id)=>{
			if(AXES.includes(id)){ return; }
			const o = this.objects[id], lon0 = Number(o.lon);
			if(!Number.isFinite(lon0)){ return; }
			const m = moveOf(id, o);
			if(!m){ return; }
			const lon = still ? lon0 : norm360(lon0 + m.dLon - slide), lat = (Number(o.lat) || 0) + m.dLat;
			this.put(out, id, o, lon, lat, m.speed, still);
		});
		if(!still && this.fortune && out.byId.Sun && out.byId.Moon){
			this.put(out, 'Pars Fortuna', this.objects['Pars Fortuna'], norm360(out.axes.Asc + this.fortune * (out.byId.Moon.lon - out.byId.Sun.lon)), 0, 0, false);
		}
		out.aspects = still ? this.aspects : null;
		return out;
	}

	put(out, id, o, lon, lat, speed, still){
		const hor = apply(out.eclToHor, fromSpherical(lon + out.shift, lat));
		const eq = still && Number.isFinite(o.ra) && !o.lot ? [o.ra, o.decl] : toSpherical(apply(out.eclToEq, fromSpherical(lon + out.shift, lat)));
		const [az, alt] = horizonAngles(hor), own = still && Number.isFinite(o.altitudeTrue) && !o.lot;
		const kind = o.lot || id === 'Pars Fortuna' ? 'lot' : (MAIN.includes(id) ? 'planet' : (ORB[id] === 3 || id === 'Chiron' || id === 'Eris' ? 'minor' : 'point'));
		const sign = still && o.sign ? Math.max(0, AstroConst.LIST_SIGNS.indexOf(o.sign)) : signIndex(lon);
		const b = {
			id, obj: o, kind, lon, lat, trop: norm360(lon + out.shift), ra: eq[0], decl: eq[1], hor,
			alt: own ? o.altitudeTrue : alt, altSeen: own && Number.isFinite(o.altitudeAppa) ? o.altitudeAppa : alt + refractionDeg(alt), az: own ? norm360(o.azimuth + 180) : az,
			speed: Number.isFinite(speed) ? speed : null, retro: speed < 0 && id !== 'North Node' && id !== 'South Node',
			sign, inside: still && Number.isFinite(o.signlon) ? o.signlon : norm360(lon) - signIndex(lon) * 30,
			house: still && houseNumber(o.house) ? houseNumber(o.house) : houseOf(out.cusps, lon),
		};
		if(!out.byId[id]){ out.bodies.push(b); } else { out.bodies[out.bodies.indexOf(out.byId[id])] = b; }
		out.byId[id] = b;
	}
}

function axesAt(f, lat){
	const asc = norm360(ascLon(f.lst, lat, f.eps) - f.shift), mc = norm360(mcLon(f.lst, f.eps) - f.shift);
	return { Asc: asc, MC: mc, Desc: norm360(asc + 180), IC: norm360(mc + 180) };
}

// 星历一刻 → 各星的地心黄经、黄纬、日速。算一次记在取样上(同一刻反复画不重算)
export function motionTable(sample){
	if(sample.motion){ return sample.motion; }
	const eqToEcl = rotX(sample.eps), toEcl = mul(eqToEcl, sample.rot), out = {};
	Object.keys(sample.bodies).forEach((id)=>{
		const b = sample.bodies[id], p = apply(toEcl, b.pos), v = b.vel ? apply(toEcl, b.vel) : [0, 0, 0], [lon, lat] = toSpherical(p), r2 = p[0] * p[0] + p[1] * p[1];
		const speed = r2 ? (p[0] * v[1] - p[1] * v[0]) / r2 * 180 / Math.PI : 0;
		if(id === 'Node'){ return; }                            // 交点命盘另有取法(平 / 真),不拿星历这份混用
		out[id] = [lon, lat, speed + 50.29 / 3600 / 365.25];
	});
	sample.motion = out;
	return out;
}

/** 观测地看到的样子(星等、照亮多少、距离、圆面):星历取样 + 观测地 */
export function skyLooks(sample, sky){
	return sample ? computeScene(sample, { lat: sky.lat, lon: sky.lon, height: 0 }) : null;
}
