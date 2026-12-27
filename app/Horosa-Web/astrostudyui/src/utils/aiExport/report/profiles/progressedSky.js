// 推运、返照各门要的几样天象换算:某一刻某颗星的黄经与快慢、两次推运之间走到正相位的日子。
// 快照只给位置不给快慢,所以用星历补;每次都先拿补出来的位置与快照对一遍,对不上就当没有,不出这几项。
import { Body, Ecliptic, EquatorFromVector, GeoVector, MakeTime, RotateVector, Rotation_EQJ_EQD } from 'astronomy-engine';
import { civilJdnOfYmd, civilPartsFromJd } from '../../../civilCalendar';
import { zoneOffsetMinutesOf } from '../../../zoneOffset';
import { parseYmd } from '../nowInfo';

const BODY = { 太阳: Body.Sun, 月亮: Body.Moon, 水星: Body.Mercury, 金星: Body.Venus, 火星: Body.Mars, 木星: Body.Jupiter, 土星: Body.Saturn, 天王星: Body.Uranus, 海王星: Body.Neptune, 冥王星: Body.Pluto };
const J2000 = 2451545;
export const YEAR = 365.2425;
export const norm360 = (v)=>((v % 360) + 360) % 360;
export const norm180 = (v)=>norm360(v + 180) - 180;
const p2 = (n)=>`${n}`.padStart(2, '0');

// 钟面时刻(民用历)+ 时区 → 世界时儒略日
export function jdOf(text, zone){
	const t = parseYmd(text);
	const off = zoneOffsetMinutesOf(zone);
	if(!t || off === null){ return null; }
	const s = `${text}`.match(/\d{1,2}:\d{2}:(\d{2})/);
	const jdn = civilJdnOfYmd(t.y, t.m, t.d);
	return Number.isFinite(jdn) ? jdn - 0.5 + (t.h + t.mi / 60 + (s ? Number(s[1]) : 0) / 3600) / 24 - off / 1440 : null;
}
// 世界时儒略日 → 该时区的钟面。part:'day' 到日、'month' 到月、缺省到分(不进位)
export function textOf(jd, zone, part = ''){
	const off = zoneOffsetMinutesOf(zone);
	const t = civilPartsFromJd(jd + (off || 0) / 1440 + 1e-6);
	const y = `${t.year < 0 ? '-' : ''}${`${Math.abs(t.year)}`.padStart(4, '0')}`;
	return part === 'month' ? `${y}-${p2(t.month)}` : `${y}-${p2(t.month)}-${p2(t.day)}${part ? '' : ` ${p2(t.hour)}:${p2(t.minute)}`}`;
}

// 上升、中天按推运那一刻的实际天象走:再走 gap 度,天球要转多少(中天看赤经,上升看这一纬度的斜升),折成寿数的天数
const R = Math.PI / 180;
const TILT = 23.44;
function ramcOf(name, lon, lat){
	const ra = Math.atan2(Math.sin(lon * R) * Math.cos(TILT * R), Math.cos(lon * R)) / R;
	if(name === '中天'){ return ra; }
	const x = Math.tan(lat * R) * Math.tan(Math.asin(Math.sin(TILT * R) * Math.sin(lon * R)));
	return Number.isFinite(x) && Math.abs(x) < 1 ? ra - Math.asin(x) / R - 90 : null;
}
export function angleDays(name, lon, gap, lat){
	const a = ramcOf(name, lon, lat);
	const b = ramcOf(name, lon + gap, lat);
	return a === null || b === null ? null : (norm180(b - a) / 360.98565) * YEAR;
}

const seen = new Map();
export function lonAt(name, jd){
	const body = BODY[name];
	if(!body || !Number.isFinite(jd)){ return null; }
	const key = `${name}|${jd}`;
	if(seen.has(key)){ return seen.get(key); }
	let v = null;
	try{ v = Ecliptic(GeoVector(body, MakeTime(jd - J2000), true)).elon; }catch(e){ v = null; }
	if(seen.size > 4000){ seen.clear(); }
	seen.set(key, v);
	return v;
}
const STEP = 0.02;
export function speedAt(name, jd){
	const a = lonAt(name, jd - STEP);
	const b = lonAt(name, jd + STEP);
	return a === null || b === null ? null : norm180(b - a) / (2 * STEP);
}

// 快照里的几颗星 [{ name, lon }] 与星历对一遍。黄道不同(恒星黄道)时差一个常数,给出这个常数;对不上 → null
export function matchSky(rows, jd, tol = 0.06){
	const d = rows.filter((r)=>BODY[r.name] && Number.isFinite(r.lon)).map((r)=>{ const v = lonAt(r.name, jd); return v === null ? null : norm180(r.lon - v); }).filter((x)=>x !== null);
	if(d.length < 2){ return null; }
	const mid = d.slice().sort((a, b)=>a - b)[Math.floor(d.length / 2)];
	return d.every((x)=>Math.abs(norm180(x - mid)) < tol) ? { shift: mid } : null;
}
// 从 jd 起,这颗星再走 gap 度(可正可负)是哪一刻;前后 span 天以内走不到 → null
export function reach(name, jd, gap, span){
	const from = lonAt(name, jd);
	return from === null ? null : solve((t)=>norm180(lonAt(name, t) - from) - gap, jd, gap, speedAt(name, jd), span);
}
// f 是单调一段上「已走 − 该走」的差,v 是此刻快慢
export function solve(f, jd, gap, speed, span){
	let v = speed;
	if(!v){ return null; }
	let a = jd;
	let b = jd + gap / v;
	for(let i = 0; i < 12; i += 1){
		if(!Number.isFinite(b) || Math.abs(b - jd) > span){ return null; }
		const fa = f(a);
		const fb = f(b);
		if(Math.abs(fb) < 1e-5){ return b; }
		v = (fb - fa) / (b - a);
		if(!v){ return null; }
		a = b;
		b -= fb / v;
	}
	return null;
}
// 往后数,黄经(加 shift)第一次到 lon 的时刻,每步 step 天,最多走 span 天。只给太阳、月亮这类只进不退的用
export function nextAt(fn, jd, step, span){
	let a = jd;
	let fa = fn(a);
	for(let t = jd + step; t <= jd + span; t += step){
		const fb = fn(t);
		if(fa < 0 && fb >= 0 && fb - fa < 180){
			let lo = a;
			let hi = t;
			for(let i = 0; i < 40; i += 1){ const mid = (lo + hi) / 2; if(fn(mid) < 0){ lo = mid; }else{ hi = mid; } }
			return hi;
		}
		a = t;
		fa = fb;
	}
	return null;
}

// 赤纬(当日真赤道)与每日变化
export function decAt(name, jd){
	const body = BODY[name];
	if(!body || !Number.isFinite(jd)){ return null; }
	const key = `δ${name}|${jd}`;
	if(seen.has(key)){ return seen.get(key); }
	let v = null;
	try{ const t = MakeTime(jd - J2000); v = EquatorFromVector(RotateVector(Rotation_EQJ_EQD(t), GeoVector(body, t, true))).dec; }catch(e){ v = null; }
	if(seen.size > 4000){ seen.clear(); }
	seen.set(key, v);
	return v;
}
export function decSpeedAt(name, jd){
	const a = decAt(name, jd - STEP);
	const b = decAt(name, jd + STEP);
	return a === null || b === null ? null : (b - a) / (2 * STEP);
}
