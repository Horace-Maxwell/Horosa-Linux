// 名人库:几万人的四柱与紫微命宫。逐人起整张盘要几分钟,这里只推「四柱 + 命宫 + 五行局 + 紫微所在」这几样:
// 节气时刻与朔日取自八字引擎用的同一份历表(每年只取一次),换日 / 换月 / 换年与安命的规则逐条照八字页、紫微页,
// 口径也读同一处(「此刻点新命盘会用的设置」)。与主功能逐人一致由 __tests__/celebrityPillars.test.js 看着。
import { LunarYear, Solar } from 'lunar-javascript';
import { applyApparentSolarTime } from '../baziLunarLocal/timeFrame';
import { isSouthLatitude, latitudeJieqiShiftDays, baziAdjustJieqiValue } from '../baziLunarLocal';
import { bjShiftMinutes } from '../beijingTimeShift';
import { civilWallMs, civilPartsFromWallMs, civilJdnOfYmd } from '../civilCalendar';
import { defaultAfter23NewDay, defaultLateZiHourUseNextDay } from '../dayBoundary';
import { newChartSeedValue } from '../newChartSeeds';
import { baziOptFromRecord } from '../baziStoredOpt';
import { newChartZiweiSettings } from '../ziweiRecordSettings';
import { palaceGans, wuxingJu, ziweiPos, fourteenStars } from '../../components/ziwei/ziweiCore';

export const GAN = '甲乙丙丁戊己庚辛壬癸';
export const ZHI = '子丑寅卯辰巳午未申酉戌亥';
export const GZ60 = Array.from({ length: 60 }, (_, i)=>GAN[i % 10] + ZHI[i % 12]);
export const MAIN_STARS = ['紫微', '天机', '太阳', '武曲', '天同', '廉贞', '天府', '太阴', '贪狼', '巨门', '天相', '天梁', '七杀', '破军'];
const NONE = 255;
const mod = (n, m)=>((n % m) + m) % m;
// 天干序、地支序 → 六十甲子序
const gzIndex = (g, z)=>mod(6 * g - 5 * z, 60);

// 口径:与「此刻点新命盘」同一处取值(时间算法 / 换日 / 晚子时 / 八字盘法 / 紫微设置)
export function readCelebrityCalibre(){
	const opt = (k, def)=>baziOptFromRecord(null, k, def);
	return {
		timeAlg: Number(newChartSeedValue('timeAlg')) || 0,
		phaseType: newChartSeedValue('phaseType'),
		godKeyPos: newChartSeedValue('godKeyPos'),
		adjustJieqi: baziAdjustJieqiValue(newChartSeedValue('adjustJieqi')),
		after23NewDay: defaultAfter23NewDay(),
		lateZiHourUseNextDay: defaultLateZiHourUseNextDay(),
		minggongMethod: opt('minggongMethod', 'tongxing'),
		tianyiSchool: opt('tianyiSchool', 'xieji'),
		fenyeVersion: opt('fenyeVersion', 'common'),
		southMonth: opt('southMonth', 'none'),
		jieqiFrame: opt('jieqiFrame', 'apparent'),
		dayunPrecision: opt('dayunPrecision', 'precise'),
		cangVersion: opt('cangVersion', 'common'),
		luRenGe: opt('luRenGe', 'luren'),
		guaScheme: opt('guaScheme', 'najia'),
		ziwei: newChartZiweiSettings(),
	};
}
// 会动四柱 / 命宫的那几项:变了索引就要重推
export function calibreSignature(c){
	const z = c.ziwei || {};
	return [c.timeAlg, c.adjustJieqi, c.after23NewDay, c.lateZiHourUseNextDay, c.southMonth, c.jieqiFrame, z.lateZi, z.yearBoundary, z.leapMonth, z.sanPan].join('|');
}

const placeOf = (p)=>({ lon: p.lon, lat: p.lat, gpsLon: p.gpsLon, gpsLat: p.gpsLat, zone: p.zone });
// 起八字盘的参数(键与八字页 genParams 相同)
export function baziParamsOf(p, c){
	const [date, time] = p.birth.split(' ');
	return {
		date, time, ad: 1, ...placeOf(p), gender: p.gender,
		timeAlg: c.timeAlg, phaseType: c.phaseType, godKeyPos: c.godKeyPos,
		after23NewDay: c.after23NewDay, lateZiHourUseNextDay: c.lateZiHourUseNextDay, adjustJieqi: c.adjustJieqi,
		minggongMethod: c.minggongMethod, tianyiSchool: c.tianyiSchool, fenyeVersion: c.fenyeVersion, southMonth: c.southMonth,
		jieqiFrame: c.jieqiFrame, dayunPrecision: c.dayunPrecision, cangVersion: c.cangVersion, luRenGe: c.luRenGe, guaScheme: c.guaScheme,
	};
}

// ── 历表:一年取一次 ──
const YEARS = new Map();
const YEARS_MAX = 1200;
function yearTable(year){
	const hit = YEARS.get(year);
	if(hit){ return hit; }
	const ly = LunarYear.fromYear(year);
	const wall = (jd)=>{ const s = Solar.fromJulianDay(jd); return civilWallMs(s.getYear(), s.getMonth(), s.getDay(), s.getHour(), s.getMinute(), s.getSecond()); };
	const jds = ly.getJieQiJulianDays();
	const jie = [];   // 十二节,从上一年大雪起;下标 2 = 本年立春
	for(let i = 0; i < jds.length; i += 2){ jie.push(wall(jds[i])); }
	const months = ly.getMonths().map((m)=>({ year: m.getYear(), month: m.getMonth(), days: m.getDayCount(), first: Math.round(m.getFirstJulianDay()) }));
	const t = { jie, months };
	if(YEARS.size >= YEARS_MAX){ YEARS.clear(); }
	YEARS.set(year, t);
	return t;
}

function partsOf(birth){
	const m = /^(\d+)-(\d+)-(\d+) (\d+):(\d+):(\d+)$/.exec(birth || '');
	return m ? { year: +m[1], month: +m[2], day: +m[3], hour: +m[4], minute: +m[5], second: +m[6] } : null;
}
const wallOf = (t)=>civilWallMs(t.year, t.month, t.day, t.hour, t.minute, t.second);

// 年柱、月柱:拿 wall(北京时间坐标里的那一刻)去比十二节
function yearMonthAt(wall){
	const y = civilPartsFromWallMs(wall).year;
	const { jie } = yearTable(y);
	const gy = wall >= jie[2] ? y : y - 1;
	let k = 0;
	for(let i = 1; i < jie.length && wall >= jie[i]; i += 1){ k = i; }
	return { gy, zhi: k % 12 };
}
const yearGz = (gy)=>mod(gy - 4, 60);
/** 某一天算在哪一年里:by = 'lichun' 立春换年(流年干支),'lunar' 正月初一换年(虚岁)。只知道年份的照年份,只知道月份的按月中。 */
export function yearOfDay({ year, month, day }, by){
	if(!month){ return year; }
	if(by === 'lichun'){ return yearMonthAt(civilWallMs(year, month, day || 15, 12, 0, 0)).gy; }
	const jdn = civilJdnOfYmd(year, month, day || 15);
	const row = yearTable(year).months.find((m)=>jdn >= m.first && jdn < m.first + m.days);
	return row ? row.year : year;
}
const monthGan = (yGan, zhi)=>mod((yGan % 5) * 2 + 2 + mod(zhi - 2, 12), 10);

/** 四柱(六十甲子序)。没有出生时辰的人照正午推,时柱由调用方决定显不显示。 */
export function fastPillars(p, c){
	const raw = partsOf(p.birth);
	if(!raw){ return null; }
	const app = applyApparentSolarTime(raw, { timeAlg: c.timeAlg, lon: p.lon, gpsLon: p.gpsLon, zone: p.zone }, true);
	const latSecs = Math.round(latitudeJieqiShiftDays({ adjustJieqi: c.adjustJieqi, lat: p.lat, gpsLat: p.gpsLat }) * 86400);
	const base = c.jieqiFrame === 'absolute' ? raw : app;
	const { gy, zhi } = yearMonthAt(wallOf(base) + (bjShiftMinutes(p.zone) * 60 - latSecs) * 1000);
	const y = yearGz(gy);
	const mz = c.southMonth === 'chong' && isSouthLatitude(p) ? (zhi + 6) % 12 : zhi;
	const today = mod(civilJdnOfYmd(app.year, app.month, app.day) + 49, 60);
	const late = app.hour >= 23;
	const day = late && Number(c.after23NewDay) === 1 ? (today + 1) % 60 : today;
	const hz = Math.floor((app.hour + 1) / 2) % 12;
	const hBase = late && Number(c.lateZiHourUseNextDay) !== 0 ? (today + 1) % 60 : today;
	return { year: y, month: gzIndex(monthGan(y % 10, mz), mz), day, hour: gzIndex(((hBase % 10) % 5 * 2 + hz) % 10, hz), app };
}

// 晚子时各档 → 日柱是否进位、安星取哪一天(与 ZiweiCalc.lateZiParams / lateZiFollowsGlobalPillars 同)
function lateZiRule(mode){
	if(!mode || mode === 'global'){ return { calendar: true }; }
	if(mode === 'quanshu_hai'){ return { calendar: true, hai: true }; }
	return { calendar: false, shift: mode === 'zi_chu' };
}
const JU_MEMO = new Map();
function juAt(yGan, zhi){
	const key = yGan * 12 + zhi;
	if(!JU_MEMO.has(key)){ JU_MEMO.set(key, wuxingJu(palaceGans(GAN[yGan])[zhi], zhi).ju); }
	return JU_MEMO.get(key);
}

/** 紫微:命宫支、五行局、紫微所在支;闰月按节气分界那一档要用盘上的「已过节」,返回 null 由调用方起整张盘。 */
export function fastZiwei(p, c){
	const s = c.ziwei || {};
	const raw = partsOf(p.birth);
	if(!raw){ return null; }
	const place = { lon: p.lon, gpsLon: p.gpsLon, zone: p.zone };
	const app = applyApparentSolarTime(raw, { ...place, timeAlg: c.timeAlg === 1 ? 1 : 0 }, true);
	const lz = lateZiRule(s.lateZi);
	const jdn = civilJdnOfYmd(app.year, app.month, app.day) + (!lz.calendar && lz.shift && app.hour === 23 ? 1 : 0);
	const at = civilPartsFromWallMs((jdn - 2440588) * 86400000);
	const row = yearTable(at.year).months.find((m)=>jdn >= m.first && jdn < m.first + m.days);
	if(!row){ return null; }
	const day = jdn - row.first + 1;
	const leap = row.month < 0;
	let month = Math.abs(row.month);
	if(leap){
		const rule = s.leapMonth || 'mid_split';
		if(rule === 'solar_term'){ return null; }
		if(rule === 'next' || rule === 'split_star_month'){ month += 1; }
		else if(rule === 'split_days'){ if(day > Math.floor(row.days / 2)){ month += 1; } }
		else if(rule === 'mid_split' && day >= 16){ month += 1; }
	}
	const y = s.yearBoundary === 'lichun'
		? yearGz(yearMonthAt(wallOf(app) + bjShiftMinutes(p.zone) * 60000).gy)
		: yearGz(row.year);
	const hour = lz.hai && app.hour === 23 ? 11 : Math.floor((app.hour + 1) / 2) % 12;
	let life = mod(month + 1 - hour, 12);
	if(s.sanPan === 'di'){ life = mod(month + 1 + hour, 12); }
	else if(s.sanPan === 'ren'){ life = mod(life + 2, 12); }
	const ju = juAt(y % 10, life);
	return { life, ju, ziwei: ziweiPos(day, ju), year: y, month, day, leap };
}

const STAR_ROWS = Array.from({ length: 12 }, (_, i)=>{ const at = fourteenStars(i); return MAIN_STARS.map((s)=>at[s]); });
/** 紫微在某支时,某支上坐哪几颗主星。 */
export function mainStarsAt(ziweiAt, zhi){
	return MAIN_STARS.filter((_, k)=>STAR_ROWS[ziweiAt][k] === zhi);
}

/** 全库索引:逐人推好存进定长数组,筛选只比数字。personAt(i) → { birth, zone, lat, lon, gpsLat, gpsLon }。 */
export function createPillarIndex(n, personAt, calibre, { exactZiwei } = {}){
	const make = ()=>new Uint8Array(n).fill(NONE);
	const cols = { year: make(), month: make(), day: make(), hour: make(), life: make(), ju: make(), ziwei: make() };
	let done = 0;
	const fill = (i)=>{
		if(cols.day[i] !== NONE){ return; }
		const p = personAt(i);
		const f = fastPillars(p, calibre);
		if(f){ cols.year[i] = f.year; cols.month[i] = f.month; cols.day[i] = f.day; cols.hour[i] = f.hour; }
		const z = fastZiwei(p, calibre) || (exactZiwei ? exactZiwei(p, calibre) : null);
		if(z){ cols.life[i] = z.life; cols.ju[i] = z.ju; cols.ziwei[i] = z.ziwei; }
	};
	return {
		cols,
		signature: calibreSignature(calibre),
		at(i){
			fill(i);
			return { year: cols.year[i], month: cols.month[i], day: cols.day[i], hour: cols.hour[i], life: cols.life[i], ju: cols.ju[i], ziwei: cols.ziwei[i] };
		},
		// 按 order 的次序推一小段(ms 毫秒),返回还剩多少
		step(order, ms){
			const until = Date.now() + ms;
			while(done < n && Date.now() < until){ for(let k = 0; k < 40 && done < n; k += 1){ fill(order ? order[done] : done); done += 1; } }
			return n - done;
		},
		get done(){ return done; },
		total: n,
	};
}
export const NO_PILLAR = NONE;
