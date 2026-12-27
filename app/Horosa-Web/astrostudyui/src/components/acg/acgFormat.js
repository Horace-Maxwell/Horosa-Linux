// 占星地图 · 经纬度与距离的写法(读数行、落点面板、线距同一份)
import { KM_PER_MILE } from '../../utils/acgGeometry';

export function formatPlace(lat, lon, digits = 1){
	const one = (v, a, b)=>`${Math.abs(v).toFixed(digits)}°${v >= 0 ? a : b}`;
	return `${one(lat, 'N', 'S')} ${one(lon, 'E', 'W')}`;
}

// 十公里以内写一位小数,再远取整;英文界面另附英里
export function formatKm(km, withMiles){
	const n = (v)=>(v < 9.95 ? v.toFixed(1) : `${Math.round(v)}`);
	return withMiles ? `${n(km)} km (${n(km / KM_PER_MILE)} mi)` : `${n(km)} 公里`;
}
