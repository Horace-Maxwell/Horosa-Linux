// 考刻(纯函数):同一个时辰分八刻,各刻条文不同,拿已知的事来对。
// 刻的序号一律 0–7(初刻、一刻 … 七刻),每刻十五分钟,从时辰头一分钟算起;各门自己的叫法见 KE_LABELS。
import { civilJdnOfYmd, civilYmdOfJdn } from '../../utils/civilCalendar';

export const KE_COUNT = 8;
const NAMES = ['初', '一', '二', '三', '四', '五', '六', '七'];
export const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

export const KE_LABELS = {
	shaozi: NAMES.map((n)=>`${n}刻`),
	chunzi: NAMES.map((n)=>`${n}刻`),
	beiji: ['初一刻', '初二刻', '初三刻', '初四刻', '正一刻', '正二刻', '正三刻', '正四刻'],
	tieban: ['初刻', '正一刻', '正二刻', '正三刻', '正四刻', '正五刻', '正六刻', '正七刻'],
};
export function keLabel(school, idx){
	const list = KE_LABELS[school] || KE_LABELS.shaozi;
	return list[idx] || '';
}

const pad = (n)=>`${n}`.padStart(2, '0');

// 时辰头一分钟(从 0 点数起;子时 = 23:00)
export function hourStart(branch){
	const i = BRANCHES.indexOf(branch);
	return i < 0 ? null : ((i * 2 + 23) % 24) * 60;
}

// 这一刻的钟点「09:45–10:00」
export function keClock(branch, idx){
	const start = hourStart(branch);
	if(start === null){ return ''; }
	const fmt = (m)=>`${pad(Math.floor((m % 1440) / 60))}:${pad(m % 60)}`;
	return `${fmt(start + idx * 15)}–${fmt(start + (idx + 1) * 15)}`;
}

// 出生钟点落在哪个时辰、第几刻、刻里第几分
export function keOfTime(hour, minute){
	const h = Number(hour); const m = Number(minute);
	if(!Number.isFinite(h) || !Number.isFinite(m)){ return null; }
	const total = ((h * 60 + m - 23 * 60) % 1440 + 1440) % 1440;
	const branch = BRANCHES[Math.floor(total / 120)];
	const off = total % 120;
	return { branch, idx: Math.floor(off / 15), rest: off % 15 };
}

// 条文原文点明的时辰与刻:「巳時三刻」「辰時生人二刻」「生逢申时五刻」。没点明 → null
const HOUR_KE_RE = /([子丑寅卯辰巳午未申酉戌亥])[时時](?:生人)?(初|[一二三四五六七])刻/;
export function hourKeOf(text){
	const m = HOUR_KE_RE.exec(`${text || ''}`);
	return m ? { branch: m[1], idx: NAMES.indexOf(m[2]) } : null;
}
// 只讲第几刻、没讲时辰的条文(「生逢五刻……」)也归进那一刻,供条文库按刻翻
const KE_RE = /(初|[一二三四五六七])刻/;
export function keOf(text){
	const m = KE_RE.exec(`${text || ''}`);
	return m ? NAMES.indexOf(m[1]) : -1;
}

// 这一条是给男命还是女命写的:讲夫主 / 姐妹的是女命,讲妻宫 / 兄弟的是男命;看不出 → ''
export function sexOfVerse(text){
	const s = `${text || ''}`;
	if(/夫[主君宫宮命男相配宜]|女命|[孤]孀|[姐姊]妹/.test(s) && !/妻/.test(s)){ return '0'; }
	if(/妻|兄弟|昆玉|佳人|雁行|手足/.test(s)){ return '1'; }
	return '';
}

// 条文写明时刻的两门(邵子 / 蠢子):挑出本时辰各刻的条文。entries:[{ id, no, text }]
export function verseRowsByKe(entries, branch, gender){
	const rows = Array.from({ length: KE_COUNT }, (_, idx)=>({ idx, cells: [] }));
	(entries || []).forEach((e)=>{
		const hk = hourKeOf(e.text);
		if(!hk || hk.branch !== branch){ return; }
		const sex = sexOfVerse(e.text);
		if(sex && gender && sex !== `${gender}`){ return; }
		rows[hk.idx].cells.push({ id: e.id, topic: '', no: e.no, text: e.text });
	});
	return rows;
}

// 把出生钟点挪到同一时辰的第 idx 刻(刻里第几分不变):年月日时四柱不变,只换刻。
// 子时跨午夜:挪到 23 点那一半 = 前一天,挪到 0 点那一半 = 后一天。payload 的 year/month/day/hour/minute 是钟表数字。
export function shiftToKe(payload, idx){
	const cur = keOfTime(payload && payload.hour, payload && payload.minute);
	if(!cur || !(idx >= 0 && idx < KE_COUNT) || cur.idx === idx){ return payload; }
	const abs = hourStart(cur.branch) + idx * 15 + cur.rest;
	const hour = Math.floor((abs % 1440) / 60);
	const minute = abs % 60;
	const before = Number(payload.hour);
	const next = { ...payload, hour, minute };
	if(cur.branch !== '子' || (before === 23) === (hour === 23)){ return next; }
	const jdn = civilJdnOfYmd(payload.year, payload.month, payload.day);
	if(!Number.isFinite(jdn)){ return next; }
	return { ...next, ...civilYmdOfJdn(jdn + (hour === 23 ? -1 : 1)), crossedMidnight: true };
}

// ── 随命盘记录存的那一份(record.shusuan):定下的刻与勾过的对 / 不对 ──
// { day:'1990-5-20', branch:'巳', ke:{ beiji:3 }, marks:{ 'beiji|3|parents': 1 } }
// 生日或时辰改过,旧的对照不作数:day / branch 与盘不同就当没有。
const MAX_MARKS = 240;
export const EMPTY_KE_RECORD = Object.freeze({ day: '', branch: '', ke: Object.freeze({}), marks: Object.freeze({}) });
export function normalizeShusuanRecord(x){
	const src = x && typeof x === 'object' ? x : {};
	if(BRANCHES.indexOf(src.branch) < 0 || !/^-?\d{1,6}-\d{1,2}-\d{1,2}$/.test(`${src.day || ''}`)){ return EMPTY_KE_RECORD; }
	const ke = {};
	Object.keys(KE_LABELS).forEach((k)=>{
		const v = src.ke ? src.ke[k] : undefined;
		if(Number.isInteger(v) && v >= 0 && v < KE_COUNT){ ke[k] = v; }
	});
	const marks = {};
	Object.keys(src.marks && typeof src.marks === 'object' ? src.marks : {}).slice(0, MAX_MARKS).forEach((k)=>{
		if(src.marks[k] === 1 || src.marks[k] === -1){ marks[k] = src.marks[k]; }
	});
	return { day: src.day, branch: src.branch, ke, marks };
}
// 这张盘的生日与时辰(payload 的 year/month/day/hour/minute 是钟表数字)
export function keAnchor(payload){
	const own = payload ? keOfTime(payload.hour, payload.minute) : null;
	return own ? { day: `${payload.year}-${payload.month}-${payload.day}`, branch: own.branch, idx: own.idx } : { day: '', branch: '', idx: -1 };
}
export function recordForAnchor(x, anchor){
	return x && x.day && anchor && x.day === anchor.day && x.branch === anchor.branch ? x : EMPTY_KE_RECORD;
}
export function chosenKe(rec, school){
	const v = rec && rec.ke ? rec.ke[school] : undefined;
	return Number.isInteger(v) ? v : -1;
}
export const markKey = (school, idx, id)=>`${school}|${idx}|${id}`;
export function markCounts(marks, school, idx){
	const pre = `${school}|${idx}|`;
	let yes = 0; let no = 0;
	Object.keys(marks || {}).forEach((k)=>{ if(k.indexOf(pre) === 0){ if(marks[k] === 1){ yes += 1; }else{ no += 1; } } });
	return { yes, no };
}
// 对得上最多、对不上最少的那一刻;并列或一条没勾 → -1
export function bestKe(marks, school){
	const scored = Array.from({ length: KE_COUNT }, (_, idx)=>{ const c = markCounts(marks, school, idx); return { idx, s: c.yes - c.no, yes: c.yes }; })
		.filter((x)=>x.yes > 0).sort((a, b)=>b.s - a.s);
	if(!scored.length || (scored[1] && scored[1].s === scored[0].s)){ return -1; }
	return scored[0].idx;
}
