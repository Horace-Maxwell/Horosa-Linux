// 天文馆 · 宫头:按命盘的宫制由计算服务给出(黄经,度)。
import { fetchPlanetariumState } from '../../../services/planetarium';
import { convertLatToStr, convertLonToStr } from '../../astro/AstroHelper';

export async function fetchHouses(time, place, hsys){
	const rsp = await fetchPlanetariumState({
		date: time.format('YYYY/MM/DD'), time: time.format('HH:mm:ss'), ad: time.ad, zone: time.zone, lat: convertLatToStr(place.lat), lon: convertLonToStr(place.lon), gpsLat: place.lat, gpsLon: place.lon,
		hsys, zodiacal: 0, siderealAyanamsa: '', doubingSu28: 0, southchart: 0, starLimit: 0, includeOverlays: true, includeTraditions: false,
	});
	// 经 Java 转发时结果包在 Result 里
	const d = (rsp && rsp.Result) || rsp, h = d && d.overlays && d.overlays.houses;
	return Array.isArray(h) && h.length === 12 ? h.map((x)=>Number(x.lon)) : null;
}
