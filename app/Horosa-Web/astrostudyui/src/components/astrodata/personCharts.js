// 名人录:给这个人起盘。记录的构造与「存进我的命盘」同一处(buildCelebrityChartValues),
// 八字 / 紫微走本机引擎,占星 / 七政走与主功能同一个排盘接口与同一套参数 —— 看到的与点进主功能看到的是同一张盘。
import DateTime from '../comp/DateTime';
import * as Constants from '../../utils/constants';
import { fetchChart } from '../../services/astro';
import { newEmptyFields, fieldsToParams } from '../../models/astro/fields';
import { applyRecordToFields } from '../../utils/recordFieldsRestore';
import { buildCelebrityChartValues } from '../../utils/astrodata/celebrityDedupe';
import { buildLocalBaziResult } from '../../utils/baziLunarLocal';
import { calcZiwei, deriveSanPan } from '../ziwei/ZiweiCalc';
import { collectEngineOpts, sanPanLifeMasterOf } from '../ziwei/ziweiOptions';
import { baziParamsOf } from '../../utils/astrodata/celebrityPillars';

/** 名人 → 命盘记录要的几样 + 来源(评级、回源链接、有没有出生时刻)。 */
export function celebrityChartOf(store, i, row){
	const p = store.personAt(i);
	const { text, columns: c } = store;
	const rodden = c.aa[i] ? 'AA' : 'A';
	return {
		chart: {
			cid: row.cid, celebrityId: row.cid, name: text.name[i], birth: p.birth, zone: p.zone, lat: p.lat, lon: p.lon,
			gpsLat: p.gpsLat, gpsLon: p.gpsLon, pos: text.pos[i], gender: p.gender, isPub: 0, group: ['Astrodatabank', rodden], creator: 'local',
		},
		meta: { rodden, sourceUrl: row.adb_url || '', hasTime: c.time[i] === 1 },
	};
}
export const recordOf = ({ chart, meta })=>buildCelebrityChartValues(chart, meta);

/** 命盘记录 → 盘面字段(与载入命盘同一套还原)。 */
export function fieldsOfRecord(record){
	const tm = new DateTime();
	tm.parse(record.birth, 'YYYY-MM-DD HH:mm:ss');
	tm.setAd(1);
	tm.setZone(record.zone);
	const f = applyRecordToFields(newEmptyFields(), record);
	const own = { cid: null, date: tm, time: tm, zone: tm.zone, lat: record.lat, lon: record.lon, name: record.name, pos: record.pos, ad: tm.ad };
	Object.keys(own).forEach((key)=>{ f[key] = { ...(f[key] || { name: [key] }), value: own[key] }; });
	return f;
}

export function baziChartOf(person, calibre){
	return buildLocalBaziResult(baziParamsOf(person, calibre)).bazi;
}
export function ziweiChartOf(person, calibre){
	const z = calibre.ziwei;
	const [date, time] = person.birth.split(' ');
	const birth = { date, time, ad: 1, zone: person.zone, lon: person.lon, lat: person.lat, gpsLon: person.gpsLon, gpsLat: person.gpsLat, gender: person.gender };
	const chart = calcZiwei(birth, {
		timeAlg: calibre.timeAlg === 1 ? 1 : 0, after23NewDay: calibre.after23NewDay, lateZiHourUseNextDay: calibre.lateZiHourUseNextDay,
		lateZi: z.lateZi, yearBoundary: z.yearBoundary, ...collectEngineOpts(z), lifeMasterBy: z.lifeMasterBy || 'ming_branch',
	});
	return z.sanPan && z.sanPan !== 'tian' ? deriveSanPan(chart, z.sanPan, sanPanLifeMasterOf(z)) : chart;
}
/** 闰月按节气分界那一档要用盘上的「已过节」,快推推不了,起整张盘取这三样。 */
export function exactZiwei(person, calibre){
	try{
		const c = ziweiChartOf(person, calibre);
		return { life: c.lifeHouseIndex, ju: c.wuxingJu, ziwei: c.ziweiIndex };
	}catch(e){ return null; }
}

export async function skyChartOf(record){
	const rsp = await fetchChart(fieldsToParams(fieldsOfRecord(record)), { silent: true });
	const res = rsp && rsp[Constants.ResultKey];
	if(!res || !res.chart || !Array.isArray(res.chart.objects)){ throw new Error('排盘没有返回结果'); }
	return res;
}
const loadQizheng = ()=>import('./qizhengFacts');
export async function qizhengChartOf(record){
	const m = await loadQizheng();
	return m.qizhengFactsOf(fieldsOfRecord(record));
}
export async function qizhengSettingsNow(store){
	const m = await loadQizheng();
	return m.qizhengSettingsOf(fieldsOfRecord(recordOf(celebrityChartOf(store, 0, { cid: null }))));
}
