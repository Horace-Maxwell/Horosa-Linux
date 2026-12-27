// 考刻进起盘:选定的刻怎样写进各门的起盘请求。页面与 AI 无头重算同一份。
import { shiftToKe, keLabel, keClock, keAnchor } from './kaoke';

const ORDINAL = ['初刻', '二刻', '三刻', '四刻', '五刻', '六刻', '七刻', '八刻'];

// 各门引擎自己的刻参数:
//   邵子 —— 只定六十四钥匙取哪一档时辰信息,序数从「初刻、二刻」数起;
//   北极 —— 取号的列;
//   蠢子 —— 只标在起盘信息里(条文里没有「一刻」以前的数字写法,初刻写「不取」);
//   铁板 —— 没有刻参数,由分钟定刻:挪出生分钟(见 postWithKe)。
export function kePatch(school, idx){
	if(!(idx >= 0)){ return {}; }
	if(school === 'shaozi'){ return { ke: ORDINAL[idx] }; }
	if(school === 'beiji'){ return { keMode: 'manual', beijiKeMode: 'manual', beijiKe: `${idx + 1}`, useKe: true }; }
	if(school === 'chunzi'){ return idx ? { chunziKeMode: 'manual', chunziKe: `${idx}` } : { chunziKeMode: 'none' }; }
	if(school === 'tieban'){ return { tiebanDingKe: idx }; }
	return {};
}

// 铁板:起盘时间一行写明用了哪一刻;出生时间照旧显示(挪的只是分钟,不是改生辰)
function restoreTime(pan, base, idx){
	const label = `考刻取${keLabel('tieban', idx)} ${keClock(keAnchor(base).branch, idx)}`;
	const own = `${base.date} ${base.time}`;
	const sections = (pan.sections || []).map((s)=>(s.title === '起盘' ? { ...s, rows: (s.rows || []).map((r)=>(r.label === '起盘时间' ? { ...r, value: `${own}（${label}）` } : r)) } : s));
	const snapshot = pan.snapshot ? pan.snapshot.replace(/起盘时间：[^\n]*/, `起盘时间：${own}（${label}）`) : pan.snapshot;
	return { ...pan, dateStr: base.date, timeStr: base.time, sections, snapshot };
}

// post(serviceKey, payload) → pan。payload 带 tiebanDingKe 时挪分钟再起;子时跨午夜先按原时间起一次,把四柱钉住再挪。
export async function postWithKe(post, serviceKey, payload){
	const { tiebanDingKe, ...base } = payload;
	if(serviceKey !== 'tieban' || !Number.isInteger(tiebanDingKe)){ return post(serviceKey, base); }
	const moved = shiftToKe(base, tiebanDingKe);
	if(moved === base){ return post(serviceKey, base).then((pan)=>(pan ? restoreTime(pan, base, tiebanDingKe) : pan)); }
	const { crossedMidnight, ...next } = moved;
	let pillars = {};
	if(crossedMidnight){
		const own = await post(serviceKey, base);
		((own && own.pillars) || []).forEach((p)=>{ pillars[`${p.key}Gz`] = p.ganzhi; });
	}
	const pad = (n)=>`${n}`.padStart(2, '0');
	const y = Number(next.year);
	const date = `${y < 0 ? '-' : ''}${`${Math.abs(y)}`.padStart(4, '0')}-${pad(next.month)}-${pad(next.day)}`;
	const pan = await post(serviceKey, { ...next, ...pillars, date, time: `${pad(next.hour)}:${pad(next.minute)}:${pad(base.second || 0)}` });
	return pan ? restoreTime(pan, base, tiebanDingKe) : pan;
}
