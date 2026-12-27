// 当前命盘里的星:赤经赤纬原样取盘上的,黄经黄纬按那一刻的交角换回来(恒星黄道的盘,盘上黄经不能直接用)。
import { useMemo } from 'react';
import * as AstroConst from '../../constants/AstroConst';
import * as AstroText from '../../constants/AstroText';
import { getStore } from '../../utils/storageutil';
import { equatorialToEcliptic, trueObliquity } from './calc/coords';

const IDS = [AstroConst.SUN, AstroConst.MOON, AstroConst.MERCURY, AstroConst.VENUS, AstroConst.MARS, AstroConst.JUPITER, AstroConst.SATURN, AstroConst.URANUS, AstroConst.NEPTUNE, AstroConst.PLUTO, AstroConst.NORTH_NODE, AstroConst.SOUTH_NODE];

export function chartJd(fields){
	const d = fields && fields.date && fields.date.value;
	const t = (fields && fields.time && fields.time.value) || d;
	if(!d || typeof d.clone !== 'function'){ return null; }
	const m = d.clone();
	m.hour = t.hour; m.minute = t.minute; m.second = t.second;
	if(fields.zone && fields.zone.value){ m.zone = fields.zone.value; }
	try{ m.calcJdn(); }catch(e){ return null; }
	return Number.isFinite(Number(m.jdn)) ? Number(m.jdn) : null;
}

export function starsOfChart(chartObj, jd){
	const objs = chartObj && chartObj.chart && chartObj.chart.objects;
	if(!Array.isArray(objs) || jd === null){ return []; }
	const eps = trueObliquity(jd);
	return IDS.map((id)=>{
		const o = objs.find((x)=>x && x.id === id);
		const ra = o ? Number(o.ra) : NaN, dec = o ? Number(o.decl) : NaN;
		if(!Number.isFinite(ra) || !Number.isFinite(dec)){ return null; }
		const ec = equatorialToEcliptic(ra, dec, eps);
		return { id, name: AstroText.AstroMsgCN[id], ra, dec, lon: ec.lon, lat: ec.lat };
	}).filter(Boolean);
}

export function useChartStars(fields){
	const st = getStore();
	const chartObj = st && st.astro ? st.astro.chartObj : null;
	return useMemo(()=>{ const jd = chartJd(fields); return { jd, stars: starsOfChart(chartObj, jd) }; }, [chartObj, fields]);
}
