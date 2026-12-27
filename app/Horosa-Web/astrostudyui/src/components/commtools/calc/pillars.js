// 四柱反查:四柱干支 → 符合的钟表时刻。逐个六十年窗按节气月圈出日期范围,找到日柱对得上的那一天,
// 再用八字页同一个本地引擎按给定的日界 / 晚子时口径回排,四柱全等才算。公元 1-9999 年;域外由计算服务给候选。
import { buildLocalNongliLite, baziAdjustJieqiValue } from '../../../utils/baziLunarLocal';
import { chartDayBoundary } from '../../../utils/dayBoundaryResolve';
import { storedBaziOptValue } from '../../../utils/baziStoredOpt';
import { isLunarJsYearReliable, LUNAR_JS_MIN_YEAR, LUNAR_JS_MAX_YEAR } from '../../../utils/lunarDomainGuard';
import { ymdOf } from './ymd';
import { BaziMonthTime, SixtyJiaZi } from '../../../constants/ZWConst';

export const GANS = '甲乙丙丁戊己庚辛壬癸'.split('');
export const ZHIS = '子丑寅卯辰巳午未申酉戌亥'.split('');
export const PILLAR_KEYS = ['year', 'month', 'day', 'time'];
export const PILLAR_NAMES = { year: '年柱', month: '月柱', day: '日柱', time: '时柱' };

const EL_GAN = { 甲: 'wood', 乙: 'wood', 丙: 'fire', 丁: 'fire', 戊: 'earth', 己: 'earth', 庚: 'metal', 辛: 'metal', 壬: 'water', 癸: 'water' };
const EL_ZHI = { 寅: 'wood', 卯: 'wood', 巳: 'fire', 午: 'fire', 辰: 'earth', 戌: 'earth', 丑: 'earth', 未: 'earth', 申: 'metal', 酉: 'metal', 亥: 'water', 子: 'water' };
const EL_CHAR = { 木: 'wood', 火: 'fire', 土: 'earth', 金: 'metal', 水: 'water' };
// 一个干 / 支 / 五行字 → 五行类名后缀
export function elementOf(ch){ return EL_GAN[ch] || EL_ZHI[ch] || EL_CHAR[ch] || ''; }

export function isGanzhi(gz){ return SixtyJiaZi.indexOf(gz) >= 0; }
export function monthOptions(yearGz){ return yearGz ? (BaziMonthTime.month[yearGz.charAt(0)] || []) : []; }
export function timeOptions(dayGz){ return dayGz ? (BaziMonthTime.time[dayGz.charAt(0)] || []) : []; }

// 换年柱时月支不变、月干跟着年干走(五虎遁);换日柱时时支不变、时干跟着日干走(五鼠遁)
export function withPillar(cur, key, gz){
	const next = { ...cur, [key]: gz || null };
	if(key === 'year' && cur.month){ next.month = monthOptions(gz).find((x)=>x.charAt(1) === cur.month.charAt(1)) || null; }
	if(key === 'day' && cur.time){ next.time = timeOptions(gz).find((x)=>x.charAt(1) === cur.time.charAt(1)) || null; }
	return next;
}
export function pillarsReady(p){
	return !!p && isGanzhi(p.year) && isGanzhi(p.day) && monthOptions(p.year).indexOf(p.month) >= 0 && timeOptions(p.day).indexOf(p.time) >= 0;
}

const pad = (n, w = 2)=>`${n}`.padStart(w, '0');
export function dateStrOf(year, month, day){ return `${year < 0 ? '-' : ''}${pad(Math.abs(year), 4)}-${pad(month)}-${pad(day)}`; }
const hm = (m)=>`${pad(Math.floor(m / 60))}:${pad(m % 60)}`;

function fourOf(result){
	const c = result && result.bazi && result.bazi.fourColumns;
	return c ? { year: c.year.ganzi, month: c.month.ganzi, day: c.day.ganzi, time: c.time.ganzi } : null;
}
export function samePillars(a, b){ return !!a && !!b && PILLAR_KEYS.every((k)=>a[k] === b[k]); }

// 某一天某一分的四柱(钟表时);geo = { zone, lon, lat },rule = { after23NewDay, lateZiHourUseNextDay }
export function pillarsAt(dateStr, minute, geo, rule){
	try{
		return fourOf(buildLocalNongliLite({ date: dateStr, time: `${hm(minute)}:00`, ...geo, gender: 1, timeAlg: 1, ...rule }));
	}catch(e){ return null; }
}

// 此刻的年支(立春换年,按电脑的时区);算不出时退回公历年的那一支
export function branchOfToday(now = new Date()){
	const off = -now.getTimezoneOffset();
	const zone = `${off < 0 ? '-' : '+'}${pad(Math.floor(Math.abs(off) / 60))}:${pad(Math.abs(off) % 60)}`;
	const four = pillarsAt(dateStrOf(now.getFullYear(), now.getMonth() + 1, now.getDate()), now.getHours() * 60 + now.getMinutes(), { zone, lon: '120e00', lat: '30n00' });
	return four && four.year ? four.year.charAt(1) : ZHIS[((now.getFullYear() - 4) % 12 + 12) % 12];
}

// 立春年 y 的节气月(寅 = 0)大致从儒略日几号起、到几号止,两头各放宽几天
const TROPICAL = 365.2422;
export function monthWindow(lichunYear, monthIndex){
	const start = 2451579.4 + (lichunYear - 2000) * TROPICAL + monthIndex * (TROPICAL / 12);
	return [Math.floor(start - 5), Math.ceil(start + TROPICAL / 12 + 5)];
}

// 时支在当天的分钟段;子时分两截:当天 0-1 点、前一天 23-24 点,另有当天 23-24 点(24 点换日时仍算当天)
function hourSlots(zhi, jdn){
	const b = ZHIS.indexOf(zhi);
	if(b > 0){ return [[jdn, (b * 2 - 1) * 60, (b * 2 + 1) * 60]]; }
	return [[jdn, 0, 60], [jdn - 1, 23 * 60, 24 * 60], [jdn, 23 * 60, 24 * 60]];
}

// 一段时间里四柱对得上的那几分钟(交节那天只有前半或后半对得上)
function matchSpan(jdn, from, to, want, geo, rule){
	const [y, m, d] = ymdOf(jdn);
	if(!isLunarJsYearReliable(y)){ return null; }
	const date = dateStrOf(y, m, d);
	const ok = (min)=>samePillars(pillarsAt(date, min, geo, rule), want);
	const mid = (from + to) / 2, last = to - 1;
	const okMid = ok(mid), okA = ok(from), okB = ok(last);
	if(!okMid && !okA && !okB){ return null; }
	const edge = (good, bad)=>{ let a = good, b = bad; while(Math.abs(a - b) > 1){ const c = Math.round((a + b) / 2); if(ok(c)){ a = c; }else{ b = c; } } return a; };
	const good = okMid ? mid : (okA ? from : last);
	const start = okA ? from : edge(good, from);
	const end = okB ? last : edge(good, last);
	return { date, jdn, from: start, to: end + 1, at: start === from && end === last ? mid : Math.floor((start + end) / 2), cut: start !== from || end !== last };
}

// 立春年 y 里四柱全对得上的时刻(至多一天);没有 → null
export function momentInYear(lichunYear, want, geo, rule){
	const mi = (ZHIS.indexOf(want.month.charAt(1)) + 10) % 12;
	const [a, b] = monthWindow(lichunYear, mi);
	const target = SixtyJiaZi.indexOf(want.day);
	for(let j = a; j <= b; j += 1){
		if(((j + 49) % 60 + 60) % 60 !== target){ continue; }
		const spans = hourSlots(want.time.charAt(1), j).map(([dj, f, t])=>matchSpan(dj, f, t, want, geo, rule)).filter(Boolean);
		if(spans.length){
			const main = spans[0];
			const more = spans.slice(1).map((s)=>({ date: s.date, from: s.from, to: s.to }));
			return { date: main.date, time: hm(main.at), minute: main.at, from: main.from, to: main.to, cut: main.cut, jdn: main.jdn, lichunYear, more };
		}
	}
	return null;
}

// 本地引擎管不到的年代(公元前):挑出那个节气月里日柱对得上的一天,逐个钟点问计算服务四柱是不是全对。
// check(日期, 分钟) → 四柱;isStale() 为真就停
async function farMomentInYear(lichunYear, want, check, isStale){
	const mi = (ZHIS.indexOf(want.month.charAt(1)) + 10) % 12;
	const [a, b] = monthWindow(lichunYear, mi);
	const target = SixtyJiaZi.indexOf(want.day);
	for(let j = a - 4; j <= b + 4; j += 1){
		if(((j + 49) % 60 + 60) % 60 !== target){ continue; }
		for(const [dj, f, t] of hourSlots(want.time.charAt(1), j)){
			const [y, m, d] = ymdOf(dj);
			const minute = (f + t) / 2;
			const four = await check(dateStrOf(y, m, d), minute, y);
			if(isStale()){ return null; }
			if(samePillars(four, want)){ return { date: dateStrOf(y, m, d), time: hm(minute), minute, from: f, to: t, cut: false, jdn: dj, lichunYear, more: [], far: true }; }
		}
	}
	return null;
}

export const FAR_MIN_YEAR = -4999;   // 天文年:公元前 5000 年
// 同 findMoments,但接着往公元前找(每一步问一次计算服务)
export async function findMomentsFar({ pillars, fromYear, past, count, check, isStale }){
	const step = past ? -60 : 60;
	let y = startYear(pillars.year, fromYear, past);
	const hits = [];
	while(hits.length < count && y >= FAR_MIN_YEAR && y < LUNAR_JS_MIN_YEAR){
		const hit = await farMomentInYear(y, pillars, check, isStale);
		if(isStale()){ return null; }
		if(hit){ hits.push(hit); }
		y += step;
	}
	return { hits, nextYear: y < FAR_MIN_YEAR ? null : y };
}
// 从 fromYear 往前 / 往后第一个年柱对得上的立春年(天文年,公元 4 年甲子)
export function startYear(yearGz, fromYear, past){
	const y = Math.trunc(fromYear);
	const off = (((y - 4) % 60 + 60) % 60 - SixtyJiaZi.indexOf(yearGz) + 60) % 60;
	return past ? y - off : y + ((60 - off) % 60);
}

// 从 fromYear 起往前(past)或往后找 count 个;回 { hits, nextYear }。nextYear = 接着找该从哪一年起(null = 本地年代域找完了)
export function findMoments({ pillars, fromYear, past, count, geo, rule }){
	const step = past ? -60 : 60;
	let y = startYear(pillars.year, fromYear, past);
	const hits = [];
	while(hits.length < count){
		if(y < LUNAR_JS_MIN_YEAR || y > LUNAR_JS_MAX_YEAR){ return { hits, nextYear: null, stopYear: y }; }   // 出了本地年代域
		const hit = momentInYear(y, pillars, geo, rule);
		if(hit){ hits.push(hit); }
		y += step;
	}
	return { hits, nextYear: y };
}

// ---------- 当前命盘 ----------
const fv = (fields, k)=>(fields && fields[k] ? fields[k].value : undefined);
const has = (x)=>x !== undefined && x !== null && x !== '';
export function geoOfFields(fields){
	return { zone: has(fv(fields, 'zone')) ? fv(fields, 'zone') : '+08:00', lon: has(fv(fields, 'lon')) ? fv(fields, 'lon') : '120e00', lat: has(fv(fields, 'lat')) ? fv(fields, 'lat') : '30n00' };
}
export function genderOfFields(fields){ const g = Number(fv(fields, 'gender')); return g === 0 || g === 1 ? g : 1; }

// 当前命盘按八字页同一套设置起盘的参数
export function baziParamsOfFields(fields){
	const date = fv(fields, 'date'), time = fv(fields, 'time') || date;
	if(!date || typeof date.format !== 'function'){ return null; }
	const alg = Number(fv(fields, 'timeAlg'));
	return {
		date: date.format('YYYY-MM-DD'), time: time.format('HH:mm:ss'), ad: date.ad,
		...geoOfFields(fields), gpsLat: fv(fields, 'gpsLat'), gpsLon: fv(fields, 'gpsLon'),
		gender: genderOfFields(fields), timeAlg: Number.isFinite(alg) ? alg : 0,
		...chartDayBoundary(fields),
		adjustJieqi: baziAdjustJieqiValue(fv(fields, 'adjustJieqi')),
		southMonth: storedBaziOptValue('southMonth') || 'none',
		jieqiFrame: storedBaziOptValue('jieqiFrame') || 'apparent',
		luRenGe: storedBaziOptValue('luRenGe') || 'luren',
	};
}
export function pillarsOfResult(result){ return fourOf(result); }

// 反查到的时刻换成起盘用的钟点:当前命盘的时间算法是真太阳时一类时,同一钟点排出的时柱可能差一格,
// 就近挪到按那套算法也对得上的钟点;挪不到就用原来的
export function clockForChart(hit, want, fields){
	const base = baziParamsOfFields(fields);
	if(!base || Number(base.timeAlg) === 1){ return { jdn: hit.jdn, minute: hit.minute }; }
	const tries = [0];
	for(let k = 10; k <= 240; k += 10){ tries.push(k, -k); }
	for(let i = 0; i < tries.length; i += 1){
		let j = hit.jdn, m = hit.minute + tries[i];
		if(m < 0){ m += 1440; j -= 1; }else if(m >= 1440){ m -= 1440; j += 1; }
		const [y, mo, d] = ymdOf(j);
		try{
			if(samePillars(fourOf(buildLocalNongliLite({ ...base, date: dateStrOf(y, mo, d), time: `${hm(m)}:00` })), want)){ return { jdn: j, minute: m }; }
		}catch(e){ return { jdn: hit.jdn, minute: hit.minute }; }
	}
	return { jdn: hit.jdn, minute: hit.minute };
}

export { hm };
