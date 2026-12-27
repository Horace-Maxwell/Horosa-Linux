// 浑天仪 · 向计算服务要的两样东西:推动时间后的十二宫头(按命盘自己的宫制与黄道)、换中心看的位置与轨道。
import { fetchPlanetariumState } from '../../../services/planetarium';
import { convertLatToStr, convertLonToStr } from '../../astro/AstroHelper';

const valueOf = (fields, k, fallback)=>(fields && fields[k] && fields[k].value !== undefined && fields[k].value !== null ? fields[k].value : fallback);

/** time = 当地民用时(DateTime);返回 12 个宫头黄经(命盘所用黄道),取不到 = null */
export async function fetchCusps(time, sky, fields){
	const rsp = await fetchPlanetariumState({
		date: time.format('YYYY/MM/DD'), time: time.format('HH:mm:ss'), ad: time.ad, zone: time.zone, lat: convertLatToStr(sky.lat), lon: convertLonToStr(sky.lon), gpsLat: sky.lat, gpsLon: sky.lon,
		hsys: valueOf(fields, 'hsys', sky.chartObj.params ? sky.chartObj.params.hsys : 1), zodiacal: valueOf(fields, 'zodiacal', 0), siderealAyanamsa: valueOf(fields, 'siderealAyanamsa', ''), doubingSu28: 0, southchart: 0, starLimit: 0, includeOverlays: true, includeTraditions: false,
	});
	const d = (rsp && rsp.Result) || rsp, h = d && d.overlays && d.overlays.houses;      // 经 Java 转发时结果包在 Result 里
	if(!Array.isArray(h) || h.length !== 12){ return null; }
	const out = Array.from({ length: 12 }, ()=>null);
	h.forEach((x, i)=>{ const n = Number(`${x.id || ''}`.replace('House', '')) || i + 1; out[n - 1] = Number(x.lon); });
	return out.every((x)=>Number.isFinite(x)) ? out : null;
}
