// 起盘信息里各技法通用的几项:时刻、时区、经纬度 —— 统一写法。
import { raw, list } from './cells';

// 「118e27」「31n38」「118.45」→ 118°27′E;认不出的原样
export function geoText(v){
	const s = `${v || ''}`.trim();
	const m = s.match(/^(\d{1,3})([ewns])(\d{1,2})$/i);
	return m ? `${Number(m[1])}°${m[3].padStart(2, '0')}′${m[2].toUpperCase()}` : s;
}
export function placeCell(lon, lat){
	const parts = [geoText(lon), geoText(lat)].filter(Boolean);
	return parts.length ? raw(parts.join(' ')) : '';
}
// 「1990-05-18 10:00:00」→ 去掉整分钟的秒
export const shortTime = (v)=>`${v || ''}`.trim().replace(/^(.*\d{1,2}:\d{2}):00$/, '$1');
export function zoneText(z){
	const s = `${z || ''}`.trim();
	const m = s.match(/^([+-]?)(\d{1,2}):?(\d{2})?$/);
	if(!m){ return s; }
	return `UTC${m[1] === '-' ? '−' : '+'}${Number(m[2])}${m[3] && m[3] !== '00' ? `:${m[3]}` : ''}`;
}
export function whenCell(date, zone){
	const d = shortTime(date);
	return d ? raw(zone ? `${d} (${zoneText(zone)})` : d) : '';
}
// 只留时刻(与钟表日期同一天时)
export function solarCell(solar, date){
	const s = shortTime(solar);
	const [d1, t1] = s.split(' ');
	const d0 = `${date || ''}`.trim().split(' ')[0];
	return s ? raw(t1 && d1 === d0 ? t1 : s) : '';
}
// 「真太阳时(…)；晚子时归次日：是；23 点换日：是」→ 逐项
export const basisCell = (v)=>(v ? list(`${v}`.split('；').filter(Boolean), '；') : '');
