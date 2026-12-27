// 「不知道出生时辰」单源。记录里不另设字段:生辰可信度(Rodden 评级)的 X 档就是「没有出生时刻」。
// 这样的盘照正午 12:00 起,但时柱、上升、宫位等都不可靠 —— 盘面、列表、底栏、AI 挂载与导出都按这里判、用同一句话。
import { datePartOf } from './dateStrSafe';
import { parseDateTimeParts } from './dateTimeParse';

export const RODDEN_NO_TIME = 'X';
export const NO_TIME_CLOCK = '12:00:00';

// 记录({ rodden: 'X' })与表单 / 当前命盘字段({ rodden: { value: 'X' } })都认
export function isBirthTimeUnknown(rec){
	if(!rec){ return false; }
	const r = rec.rodden;
	const v = r && typeof r === 'object' ? r.value : r;
	return `${v === undefined || v === null ? '' : v}`.trim().toUpperCase() === RODDEN_NO_TIME;
}

const two = (n)=>`${n}`.padStart(2, '0');
const dayOf = (v)=>(v && typeof v.format === 'function' ? v.format('YYYY-MM-DD') : datePartOf(`${v || ''}`));

// 页面上这张盘(astro 的 fields)排的是不是「时辰不详的当前命盘」:同一天才算(换时辰逐个看只动钟点);
// 步进到别的日子、点了「此刻」的,已经不是这个人的生辰,不标
export function fieldsShowUnknownTime(fields, currentChart){
	if(!isBirthTimeUnknown(currentChart)){ return false; }
	const shown = fields && fields.date ? fields.date.value : null;
	const birth = currentChart.birth && typeof currentChart.birth === 'object' && 'value' in currentChart.birth ? currentChart.birth.value : currentChart.birth;
	return !!shown && !!birth && dayOf(shown) === dayOf(birth);
}

// 给 AI 与导出的说明。hm = 盘实际按哪个时刻起(缺省正午;在底栏换过时辰的按换后的写)
export function birthTimeUnknownNote(birth){
	const p = parseDateTimeParts(`${birth || ''}`);
	const hm = p && p.hasTime ? `${two(p.hour)}:${two(p.minute)}` : '12:00';
	return `出生时辰不详：盘按 ${hm} 起，只为能排出来。时柱、上升点与各宫、紫微命宫与各宫、月亮的准确位置，以及由它们推出的判断都不可靠，不要当真；`
		+ '年柱、月柱、日柱（子时前后出生的除外）和其余行星所在的星座可以用。';
}

// 逐个时辰对照用的十三个时刻(子时分早晚,日柱不同)。取每个时辰的正中,用真太阳时的盘也不容易落到隔壁时辰
export const HOUR_CANDIDATES = Object.freeze([
	['早子时', 0, 30, '00:00–00:59'], ['丑时', 2, 0, '01:00–02:59'], ['寅时', 4, 0, '03:00–04:59'], ['卯时', 6, 0, '05:00–06:59'],
	['辰时', 8, 0, '07:00–08:59'], ['巳时', 10, 0, '09:00–10:59'], ['午时', 12, 0, '11:00–12:59'], ['未时', 14, 0, '13:00–14:59'],
	['申时', 16, 0, '15:00–16:59'], ['酉时', 18, 0, '17:00–18:59'], ['戌时', 20, 0, '19:00–20:59'], ['亥时', 22, 0, '21:00–22:59'],
	['晚子时', 23, 30, '23:00–23:59'],
].map(([label, hour, minute, range])=>Object.freeze({ key: `${two(hour)}${two(minute)}`, label, hour, minute, range })));

// 钟点落在哪个时辰(HOUR_CANDIDATES 的下标)
export function hourCandidateIndex(hour){
	const h = Number(hour);
	if(!Number.isFinite(h) || h < 0 || h > 23){ return -1; }
	return h === 23 ? 12 : Math.floor((h + 1) / 2);
}
