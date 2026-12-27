// 天文馆 · 观测时刻与观测地:从命盘字段取,儒略日 ↔ 当地民用时。
import DateTime from '../../comp/DateTime';

export function parseGeoDegree(value){
	if(value === undefined || value === null || value === ''){ return null; }
	if(typeof value === 'number'){ return Number.isFinite(value) ? value : null; }
	// 只有纯数字才当数字读:「119e19」是东经 119 度 19 分,不是科学记数法
	const text = `${value}`.trim().toLowerCase();
	if(/^[+-]?\d+(\.\d+)?$/.test(text)){ return Number(text); }
	const sign = /[ws]/.test(text) ? -1 : 1, parts = text.replace(/[nsew]/g, ' ').trim().split(/[^0-9.]+/).filter(Boolean).map(Number);
	if(!parts.length || !Number.isFinite(parts[0])){ return null; }
	return sign * (Math.abs(parts[0]) + (Number(parts[1]) || 0) / 60 + (Number(parts[2]) || 0) / 3600);
}
const valueOf = (f)=>(f ? f.value : null);
const firstGeo = (...v)=>{ for(let i = 0; i < v.length; i += 1){ const x = parseGeoDegree(v[i]); if(x !== null){ return x; } } return 0; };

export function placeFromFields(fields){
	const f = fields || {};
	return { lat: firstGeo(valueOf(f.gpsLat), valueOf(f.lat)), lon: firstGeo(valueOf(f.gpsLon), valueOf(f.lon)), name: `${valueOf(f.pos) || ''}`.trim() };
}

export function timeFromFields(fields){
	const f = fields || {}, t = valueOf(f.time), d = valueOf(f.date);
	const dt = t && t.clone ? t.clone() : new DateTime();
	if(d){ dt.year = d.year; dt.month = d.month; dt.date = d.date; dt.ad = d.ad; }
	if(f.zone && f.zone.value){ dt.zone = f.zone.value; }
	dt.calcJdn();
	return dt;
}

// 同一个时区里另一个儒略日(世界时)的民用时
export function timeAt(jd, base){
	const dt = base && base.clone ? base.clone() : new DateTime();
	dt.jdn = jd;
	dt.calcDateTime();
	return dt;
}
export const zoneDays = (dt)=>(dt && dt.getZoneJdn ? dt.getZoneJdn() : 0);
// 当地这一天 0 点(世界时儒略日)
export function dayStart(jd, zone){ return Math.floor(jd + zone + 0.5) - 0.5 - zone; }
export function clock(jd, base){ return jd === null || jd === undefined ? '' : timeAt(jd, base).format('HH:mm'); }
