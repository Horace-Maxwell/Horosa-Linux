// 天球坐标换算:黄道 ⇄ 赤道(给定黄赤交角的球面旋转)、赤道 / 黄道 → 地平(含大气折射)。纯函数。
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const wrap = (x)=>((x % 360) + 360) % 360;

export const FIXED_OBLIQUITY = 23.44;   // 计算服务「黄赤换算」用的固定交角

// 某一天的平黄赤交角(IAU 1976 多项式)
export function meanObliquity(jd){
	const T = (jd - 2451545) / 36525;
	return 23.4392911 - 0.0130042 * T - 1.64e-7 * T * T + 5.04e-7 * T * T * T;
}

function rotate(lon, lat, eps){
	const l = lon * D2R, b = lat * D2R, e = eps * D2R;
	const x = Math.cos(b) * Math.cos(l), y = Math.cos(b) * Math.sin(l), z = Math.sin(b);
	const y2 = y * Math.cos(e) - z * Math.sin(e), z2 = y * Math.sin(e) + z * Math.cos(e);
	return { lon: wrap(Math.atan2(y2, x) * R2D), lat: Math.asin(Math.max(-1, Math.min(1, z2))) * R2D };
}
export function eclipticToEquatorial(lon, lat, eps){ return rotate(lon, lat, eps); }
export function equatorialToEcliptic(ra, dec, eps){ return rotate(ra, dec, -eps); }

// 赤经度数 → 时分秒(24 小时 = 360 度)
export function hoursOf(ra){
	let s = Math.round(wrap(ra) / 15 * 3600);
	if(s >= 86400){ s -= 86400; }
	return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60];
}

// 时刻 + 观测点 + 黄道(coordType 0)或赤道(1)坐标 → 真高度、视高度、方位角(0 = 南,顺时针,90 = 西)。
// 恒星时取 IAU 1982 平恒星时,交角取当天平交角。
export function calcAzimuthLocal({ jdn, latObs, lonObs, coordLon, coordLat, coordType, temp, press }){
	const T = (jdn - 2451545.0) / 36525.0;
	const eq = coordType === 0 ? eclipticToEquatorial(coordLon, coordLat, meanObliquity(jdn)) : { lon: coordLon, lat: coordLat };
	const dec = eq.lat * D2R;
	const gmst = wrap(280.46061837 + 360.98564736629 * (jdn - 2451545.0) + 0.000387933 * T * T - (T * T * T) / 38710000.0);
	const H = wrap(gmst + lonObs - eq.lon) * D2R;
	const phi = latObs * D2R;
	const sinAlt = Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H);
	const altTrue = Math.asin(Math.max(-1, Math.min(1, sinAlt))) * R2D;
	const az = wrap(Math.atan2(Math.sin(H) * Math.cos(dec), Math.cos(H) * Math.sin(phi) * Math.cos(dec) - Math.sin(dec) * Math.cos(phi)) * R2D);
	// 大气折射(只对地平线附近及以上)
	let altAppa = altTrue;
	if(altTrue > -1){
		const tanv = Math.tan((altTrue + 10.3 / (altTrue + 5.11)) * D2R);
		if(Math.abs(tanv) > 1e-9){ altAppa = altTrue + (press / 1010.0) * (283.0 / (273.0 + temp)) * 1.02 / tanv / 60; }
	}
	return { azimuth: az, altitudeTrue: altTrue, altitudeAppa: altAppa };
}

// 自北起顺时针的方位(罗盘读法)与二十四山(每山 15 度,子山以正北为中)
export function bearingFromNorth(azFromSouth){ return wrap(azFromSouth + 180); }
export const MOUNTAINS = '子癸丑艮寅甲卯乙辰巽巳丙午丁未坤申庚酉辛戌乾亥壬'.split('');
export function mountainOf(bearing){ return MOUNTAINS[Math.floor(wrap(bearing + 7.5) / 15) % 24]; }

// 「南偏西 23.4°」一类的说法(离哪个正方位近就从哪个数起)
export function directionWords(bearing){
	const b = wrap(bearing), q = Math.floor(wrap(b + 45) / 90) % 4;
	const main = '北东南西'.charAt(q), d = wrap(b - q * 90 + 180) - 180;
	const rounded = Math.round(Math.abs(d) * 100) / 100;
	if(!rounded){ return { main, side: '', deg: 0 }; }
	const side = { 北: ['东', '西'], 东: ['南', '北'], 南: ['西', '东'], 西: ['北', '南'] }[main][d > 0 ? 0 : 1];
	return { main, side, deg: rounded };
}

// 真黄赤交角 = 平交角 + 交角章动(主要四项,与星历相差约 0.1 角秒)
export function trueObliquity(jd){
	const T = (jd - 2451545) / 36525;
	const om = (125.04452 - 1934.136261 * T) * D2R, ls = (280.4665 + 36000.7698 * T) * D2R, lm = (218.3165 + 481267.8813 * T) * D2R;
	return meanObliquity(jd) + (9.2 * Math.cos(om) + 0.57 * Math.cos(2 * ls) + 0.1 * Math.cos(2 * lm) - 0.09 * Math.cos(2 * om)) / 3600;
}

// 一颗星(赤经赤纬不变)在某地一整天走过的路:每隔几度时角取一点
export function dayTrack(dec, lat, step = 4){
	const out = [], d = dec * D2R, p = lat * D2R;
	for(let h = -180; h <= 180; h += step){
		const H = h * D2R;
		const alt = Math.asin(Math.max(-1, Math.min(1, Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(H)))) * R2D;
		const az = wrap(Math.atan2(Math.sin(H) * Math.cos(d), Math.cos(H) * Math.sin(p) * Math.cos(d) - Math.sin(d) * Math.cos(p)) * R2D);
		out.push({ alt, bearing: wrap(az + 180) });
	}
	return out;
}
