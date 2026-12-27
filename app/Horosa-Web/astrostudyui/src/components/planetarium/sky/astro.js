// 天文馆 · 占星读数:地心黄道位置 → 星座度数、每天走多少、第几宫、入哪一宿几度。
// 一律用回归黄道与真距星,不跟着命盘的黄道、岁差设置走。只算,不画。
import { apply, applyT, norm360, R2D } from './vec';
import { eclipticOf, equatorialOf, starDirection } from './scene';
import { MANSIONS, ZODIAC } from './lines';

const PRECESSION = 50.29 / 3600 / 365.25;                                        // 春分点每天西退多少度
// 有黄道位置可读的天体,按命盘的次序
export const CHART_BODIES = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto', 'Node', 'SouthNode'];
export const CHART_MINORS = ['Ceres', 'Pallas', 'Juno', 'Vesta'];

export function signOf(lon){ const l = norm360(lon), i = Math.floor(l / 30) % 12; return { i, name: ZODIAC[i], deg: l - i * 30 }; }

// 盘上写的是地心位置(月亮的站心位置可差到一度),所以用 geo,不用画面上那个方向
export function geoEcliptic(scene, b){
	const [lon, lat] = eclipticOf(scene, b.geo || b.dir);
	return { lon, lat, speed: lonSpeed(scene, b) };
}

// 黄经每天走多少度(逆行为负)
export function lonSpeed(scene, b){
	if(!b.vel){ return null; }
	const p = applyT(scene.eclToEq, apply(scene.rot, b.geo || b.dir)), v = applyT(scene.eclToEq, apply(scene.rot, b.vel));
	const q = p[0] * p[0] + p[1] * p[1];
	return q ? (p[0] * v[1] - p[1] * v[0]) / q * R2D + PRECESSION : null;
}

// 第几宫:cusps 是十二个宫头的黄经
export function houseOf(lon, cusps){
	if(!cusps || cusps.length !== 12){ return null; }
	for(let i = 0; i < 12; i += 1){ const w = norm360(cusps[(i + 1) % 12] - cusps[i]); if(norm360(lon - cusps[i]) < w){ return i + 1; } }
	return null;
}

// 二十八宿距星此刻的赤经;目录还没到就是 null
export function mansionStarts(catalog, scene){
	const list = MANSIONS.map(([, hip])=>{ const s = catalog.starByHip(hip); return s ? equatorialOf(scene, starDirection(s.pos, s.move, scene))[0] : null; });
	return list.some((x)=>x === null) ? null : list;
}
export function mansionOf(ra, starts){
	if(!starts){ return null; }
	for(let i = 0; i < 28; i += 1){ const w = norm360(starts[(i + 1) % 28] - starts[i]), d = norm360(ra - starts[i]); if(d < w && w < 180){ return { i, name: MANSIONS[i][0], deg: d }; } }
	return null;
}
const JUXING = new Map(MANSIONS.map(([name, hip])=>[hip, name]));
// 这颗恒星是不是哪一宿的距星
export const mansionByStar = (hip)=>JUXING.get(hip) || '';

// 一个方向(恒星、深空天体、随手点的一处)或一颗星体的全套盘上位置
export function chartPlace(scene, target, { cusps, starts }){
	const b = target.dir ? target : { dir: target }, e = b.geo || b.vel ? geoEcliptic(scene, b) : { lon: eclipticOf(scene, b.dir)[0], lat: eclipticOf(scene, b.dir)[1], speed: null };
	const ra = equatorialOf(scene, b.geo || b.dir)[0];
	return { ...e, ra, sign: signOf(e.lon), house: houseOf(e.lon, cusps), mansion: mansionOf(ra, starts) };
}
