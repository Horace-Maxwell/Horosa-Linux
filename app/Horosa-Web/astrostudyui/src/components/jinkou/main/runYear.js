// 出生资料与行年:出生字段、卦年干支、行年表与回退推算、本命属相 / 虚岁派生
// 从 JinKouMain.js 按职责拆出(门面保留原导入路径与对外导出;读源码的检查读「子模块 + 门面」全集,见 scripts/source-sets.json)。
import DateTime from '../../comp/DateTime';
import * as Constants from '../../../utils/constants';
import { defaultAfter23NewDay, defaultLateZiHourUseNextDay } from '../../../utils/dayBoundary';
import { extractGanZi } from '../../../utils/runYear';
import * as LRConst from '../../liureng/LRConst';

export { extractGanZi, calcRunYearLocal, getSolarYearFromField, birthAfterCast, runYearOfAge, runYearByDates, resolveDisplayRunYear } from '../../../utils/runYear';

function cloneDateTimeSafe(val, fallback){
	if(val && val instanceof DateTime){
		return val.clone();
	}
	if(fallback && fallback instanceof DateTime){
		return fallback.clone();
	}
	return new DateTime();
}

export function buildBirthFields(source, fallbackNow){
	const now = fallbackNow && fallbackNow instanceof DateTime ? fallbackNow : new DateTime();
	const src = source || {};
	const dateVal = src.date && src.date.value ? cloneDateTimeSafe(src.date.value, now.startOf('date')) : now.startOf('date');
	const timeVal = src.time && src.time.value ? cloneDateTimeSafe(src.time.value, now) : now.clone();
	return {
		date: { value: dateVal },
		time: { value: timeVal },
		ad: { value: src.ad && src.ad.value !== undefined ? src.ad.value : now.ad },
		zone: { value: src.zone && src.zone.value ? src.zone.value : now.zone },
		lat: { value: src.lat && src.lat.value ? src.lat.value : Constants.DefLat },
		lon: { value: src.lon && src.lon.value ? src.lon.value : Constants.DefLon },
		gpsLat: { value: src.gpsLat && src.gpsLat.value !== undefined ? src.gpsLat.value : Constants.DefGpsLat },
		gpsLon: { value: src.gpsLon && src.gpsLon.value !== undefined ? src.gpsLon.value : Constants.DefGpsLon },
		gender: { value: src.gender && src.gender.value !== undefined ? src.gender.value : 1 },
		after23NewDay: { value: src.after23NewDay && src.after23NewDay.value !== undefined ? src.after23NewDay.value : defaultAfter23NewDay() },
		lateZiHourUseNextDay: { value: src.lateZiHourUseNextDay && src.lateZiHourUseNextDay.value !== undefined ? src.lateZiHourUseNextDay.value : defaultLateZiHourUseNextDay() },
	};
}

export function resolveGuaYearGanZi(liureng){
	if(!liureng){
		return '';
	}
	const fourYear = liureng.fourColumns ? liureng.fourColumns.year : null;
	if(fourYear){
		if(typeof fourYear === 'string'){
			const got = extractGanZi(fourYear);
			if(got){
				return got;
			}
		}else if(fourYear.ganzi){
			const got = extractGanZi(fourYear.ganzi);
			if(got){
				return got;
			}
		}
	}
	const nongli = liureng.nongli ? liureng.nongli : {};
	const fallback = [
		nongli.yearGanZi,
		nongli.yearJieqi,
		nongli.year,
	];
	for(let i=0; i<fallback.length; i++){
		const got = extractGanZi(fallback[i]);
		if(got){
			return got;
		}
	}
	return '';
}

// 本命属相 / 行年虚岁：单一真值源 = 问测人出生时间（不再手填，免两处输入打架）。
//   属相 = 生年干支之地支（runyear.birthGanZi 由 requestBirthYearGanZi 取回并留档）；
//   虚岁 = 卜卦年 − 生年 + 1（runyear.age 是年份差，0 即出生当年 → 虚岁 1）。
// 生年干支未取回时属相为空，专题引擎按「需填属相」提示而非乱算（缺参不臆造）。
export function deriveBenMingFromRunYear(runyear){
	const gz = runyear && runyear.birthGanZi ? `${runyear.birthGanZi}` : '';
	const zhi = gz.length >= 2 ? gz.charAt(1) : '';
	return LRConst.ZiList.indexOf(zhi) >= 0 ? zhi : '';
}
export function deriveXuSuiFromRunYear(runyear){
	const age = runyear && runyear.age !== undefined && runyear.age !== null ? Number(runyear.age) : NaN;
	return Number.isFinite(age) && age >= 0 ? age + 1 : '';
}

export function getAppliedBirth(state){
	if(state && state.calcBirth){
		return state.calcBirth;
	}
	return state ? state.birth : null;
}
