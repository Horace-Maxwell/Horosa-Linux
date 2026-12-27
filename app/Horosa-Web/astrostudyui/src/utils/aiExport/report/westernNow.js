// 星盘「此刻」:年小限与法达当前段。
import { fullAge, nowParts, isBefore, ymdText, addYmd } from './nowInfo';
import { SIGNS, SIGN_LORD } from './natalFacts';

const DAY = [['太阳', 10], ['金星', 8], ['水星', 13], ['月亮', 9], ['土星', 11], ['木星', 12], ['火星', 7], ['北交', 3], ['南交', 2]];
// 夜生:交点紧接在火星之后(与星运「法达」页同一次序)
const NIGHT = [['月亮', 9], ['土星', 11], ['木星', 12], ['火星', 7], ['北交', 3], ['南交', 2], ['太阳', 10], ['金星', 8], ['水星', 13]];
const SUB = ['太阳', '金星', '水星', '月亮', '土星', '木星', '火星'];
const YEAR = 365.2421904;

// 民用日 → 连续日数(格里历)
export function dayNumber(t){
	const a = Math.floor((14 - t.m) / 12);
	const y = t.y + 4800 - a;
	const m = t.m + 12 * a - 3;
	return t.d + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
}
export function dayToYmd(n){
	const a = Math.floor(n) + 32044;
	const b = Math.floor((4 * a + 3) / 146097);
	const c = a - Math.floor((146097 * b) / 4);
	const d = Math.floor((4 * c + 3) / 1461);
	const e = c - Math.floor((1461 * d) / 4);
	const m = Math.floor((5 * e + 2) / 153);
	return { d: e - Math.floor((153 * m + 2) / 5) + 1, m: m + 3 - 12 * Math.floor(m / 10), y: 100 * b + d - 4800 + Math.floor(m / 10) };
}

export function firdariaNow(birth, isDay, now){
	const list = isDay ? DAY : NIGHT;
	// 出生的时分也算进去:与法达页同一天换期
	const part = (x)=>((x.h || 0) * 60 + (x.mi || 0)) / 1440;
	const at0 = nowParts(now);
	const b = dayNumber(birth) + part(birth);
	const t = dayNumber(at0) + part(at0);
	const lived = (t - b) / YEAR;
	if(lived < 0 || lived >= 75){ return null; }
	let from = 0;
	for(let i = 0; i < list.length; i += 1){
		const [lord, years] = list[i];
		if(lived < from + years){
			const at = (y)=>ymdText(dayToYmd(Math.floor(b + y * YEAR)));
			const next = list[(i + 1) % list.length][0];
			if(SUB.indexOf(lord) < 0){ return { lord, sub: '', from: at(from), to: at(from + years), subFrom: '', subTo: '', next }; }
			const k = Math.min(6, Math.floor((lived - from) / (years / 7)));
			const base = SUB.indexOf(lord);
			return { lord, sub: SUB[(base + k) % 7], from: at(from), to: at(from + years), subFrom: at(from + (k * years) / 7), subTo: at(from + ((k + 1) * years) / 7), next: k < 6 ? SUB[(base + k + 1) % 7] : next, nextMain: k === 6 };
		}
		from += years;
	}
	return null;
}

export function profectionNow(birth, ascSignIdx, now){
	const age = fullAge(birth, now);
	if(age === null || ascSignIdx < 0){ return null; }
	const t = nowParts(now);
	// 2 月 29 日生的人,平年从 3 月 1 日起算(与满岁的算法同一天)
	const turn = (n)=>{ const a = addYmd(birth, n); return a.d === birth.d ? a : addYmd(a, 0, 0, 1); };
	const start = turn(age);
	const s = (ascSignIdx + age) % 12;
	return { age, house: (age % 12) + 1, sign: SIGNS[s], lord: SIGN_LORD[s], from: ymdText(start), to: ymdText(turn(age + 1)), started: !isBefore(t, start) };
}
