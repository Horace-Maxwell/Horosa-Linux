// 主限法、星历、回归一组共用:出生与盘制、日期与年龄、写全日期的应期长表、此刻前后几次。只排不断。
import { raw, num, strong, zod, table, kvs, section, subhead, onPaper, inText, isBlankCell } from '../cells';
import { placeCell, whenCell, solarCell } from '../castInfo';
import { parseYmd, nowParts, fullAge, minutePart } from '../nowInfo';
import { dayNumber } from '../westernNow';
import { SIGNS, bodyOf, posOf, houseNo, signIndex, canonSign, degText } from '../natalFacts';
import { sharpLon } from '../natalExtra';
import { lit } from './timelordKit';

const p2 = (n)=>`${n}`.padStart(2, '0');
// 连续日数,带钟点
export const dayAt = (t)=>(t ? dayNumber(t) + (t.h || 0) / 24 + (t.mi || 0) / 1440 : null);
const monthDay = (t)=>`${p2(t.m)}-${p2(t.d)}`;
export const clock = (t)=>`${p2(t.h)}:${p2(t.mi)}`;
export const ymd = (t)=>`${t.y < 0 ? '-' : ''}${`${Math.abs(t.y)}`.padStart(4, '0')}-${monthDay(t)}`;

// 出生、地点、昼夜、黄道、宫制。这一组有两种写法:「起盘信息」一段,或「出生时间」「星盘信息」两段
export const HEAD_FROM = ['起盘信息', '出生时间', '星盘信息'];
const ZODIAC = { Tropical: '回归黄道', Sidereal: '恒星黄道' };
export function readBirth(snap, extra = {}){
	const map = {};
	HEAD_FROM.forEach((t)=>snap.kvs(t).forEach((it)=>{ if(map[it.k] === undefined){ map[it.k] = it.v; } }));
	const given = extra.birth || {};
	const when = `${map['出生时间'] || ''}`.replace(/\s*周.\s*$/, '') || (given.date ? `${given.date} ${given.time || ''}`.trim() : '');
	const zone = map['时区'] || given.zone || '';
	const z = `${zone}`.match(/^([+-]?)(\d{1,2}):?(\d{2})?/);
	const zoneDays = z ? ((z[1] === '-' ? -1 : 1) * (Number(z[2]) + Number(z[3] || 0) / 60)) / 24 : 0;
	const t = parseYmd(when);
	const lonlat = `${map['经纬度'] || ''}`.split(/[\s,，]+/);
	const head = [
		{ k: '出生', top: true, v: whenCell(when === '无' ? '' : when, zone) },
		{ k: '地点', top: true, v: placeCell(...lonlat) },
		{ k: '真太阳时', v: solarCell(map['真太阳时'], when) },
		{ k: '昼夜', v: map['盘型'] },
		{ k: '黄道', v: ZODIAC[map['黄道']] || map['黄道'] },
		{ k: '宫制', v: map['宫制'] },
	].filter((it)=>!isBlankCell(it.v));
	return { t, day: dayAt(t), utcDay: t ? dayAt(t) - zoneDays : null, head, map };
}

// 应期那一天的年龄:与软件表格同一算法(一年 365.25 日,一位小数)
export const ageOn = (birthDay, day)=>(birthDay === null || day === null ? '' : ((day - birthDay) / 365.25).toFixed(1));
export const ageNow = (birth, now)=>(birth.t ? fullAge(birth.t, now) : null);

// 「天 (6th; -)」→ 全名、宫、主宰宫;「牡羊 13.81°」→ 星座度分
export const starOf = (v)=>bodyOf(`${v || ''}`.trim());
export function signDeg(v){
	const m = `${v || ''}`.trim().match(/^(\S+?)\s*(\d+(?:\.\d+)?)[°˚]$/);
	if(!m){ return v && v !== '-' ? degText(v) : ''; }
	let d = Math.floor(Number(m[2]));
	let mi = Math.round((Number(m[2]) - d) * 60);
	if(mi === 60){ d += 1; mi = 0; }
	return zod(canonSign(m[1]), d, mi);
}
// 同一格换成黄经;认不出给 null
export function signLon(v){
	const m = `${v || ''}`.trim().match(/^(\S+?)\s*(\d+(?:\.\d+)?)[°˚]$/);
	const i = m ? signIndex(m[1]) : -1;
	return i < 0 ? null : i * 30 + Number(m[2]);
}
// 本命点:命盘上有准确度分的用命盘的(快照只写两位小数,换算成分会差一分)
export function sharpDeg(extra, name, v){
	const lon = signLon(v);
	const x = sharpLon(extra, name, lon);
	return x === lon ? signDeg(v) : signDeg(`${SIGNS[Math.floor(x / 30)]} ${(x % 30).toFixed(6)}°`);
}
// 小数度 → 36°42′;带号的另给
export function arcText(v){
	const n = Math.abs(Number(v));
	if(!Number.isFinite(n)){ return `${v || ''}`; }
	let d = Math.floor(n);
	let m = Math.round((n - d) * 60);
	if(m === 60){ d += 1; m = 0; }
	return `${d}°${p2(m)}′`;
}

// 「点位 / 位置 / 逆行」表与「宫位 / 宫头」表(同一段里各有一张)
export function bodyRows(snap, title){
	const t = (snap.tables(title) || []).find((x)=>/^点位/.test(x.headers[0] || ''));
	return (t ? t.rows : []).map((r)=>({ ...starOf(r[0]), pos: posOf(r[1]), retro: /逆行/.test(r[2] || '') })).filter((x)=>x.pos);
}
export function cuspRows(snap, title){
	const t = (snap.tables(title) || []).find((x)=>/^宫位/.test(x.headers[0] || ''));
	return (t ? t.rows : []).map((r)=>({ house: houseNo(r[0]), pos: posOf(r[1]) })).filter((x)=>x.house && x.pos).sort((a, b)=>a.house - b.house);
}
// 两个黄经位置之差(后减前),带正负号,到分
export function moved(a, b){
	if(!a || !b || a.lon === null || b.lon === null){ return ''; }
	const n = Math.round((((b.lon - a.lon) % 360 + 540) % 360 - 180) * 60);
	return `${n < 0 ? '-' : '+'}${Math.floor(Math.abs(n) / 60)}°${p2(Math.abs(n) % 60)}′`;
}

// 事件表(每条带 day、t):此刻前 n 次、后 n 次
export function aroundNow(list, today, n = 3){
	const past = list.filter((r)=>r.day !== null && r.day < today);
	const next = list.filter((r)=>r.day !== null && r.day >= today);
	return { past: past.slice(-n), next: next.slice(0, n), started: past.length > 0, ended: !next.length };
}
export const agoText = (day, today)=>{ const d = Math.floor(day) - Math.floor(today); return d === 0 ? '当天' : `${Math.abs(d)} 天${d < 0 ? '前' : '后'}`; };

// 应期长表:每行写全日期到秒与年龄,栏尾不会落下孤零零的年份行;此刻插在当天的位置,整行着色。
// row(r) 给出日期、年龄之后的各格;mark = { t, day, age } 不给就不标此刻
export function datedTable(list, headers, row, mark, aligns = []){
	const width = headers.length;
	const rows = list.map((r)=>[raw(r.date.replace(' ', '\u00a0')), num(Number(r.age) >= 100 ? `${r.age}`.replace(/\..*$/, '') : r.age)].concat(row(r)));
	const at = mark ? list.findIndex((r)=>r.day >= mark.day) : -1;
	if(mark){ rows.splice(at < 0 ? rows.length : at, 0, [strong(raw(ymd(mark.t))), strong(num(mark.age)), strong('短·此刻')].concat(Array(width - 3).fill(''))); }
	return table(headers, rows, { current: mark ? (at < 0 ? rows.length - 1 : at) : undefined, aligns: ['left', 'right'].concat(aligns), span: '12' });
}
// 「2026-12-26 02:22:30」→ 时刻与连续日
export function stamp(v){
	const m = `${v || ''}`.match(/(-?\d{1,5})[-/](\d{1,2})[-/](\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/);
	if(!m){ return null; }
	const t = { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]), h: Number(m[4] || 0), mi: Number(m[5] || 0) };
	return { t, day: dayAt(t), date: `${v}`.trim() };
}
// 此刻前后几次:日期、距今、年龄三列在前,其余各列由 row 给;now 落不进表的范围时以所选时刻为中心。
// exact 写到秒。版面上日期与钟点不拆行(用不断行的空格),文字里照用普通空格
export function aroundTable(list, { t, day, word = '此刻', birthDay, n = 3, headers, row, aligns = [], exact = false }){
	const around = aroundNow(list, day, n);
	// 快照给了年龄(两位小数)就用快照的,此刻那一行也写到两位
	const given = list.length > 0 && list.every((r)=>/^-?\d+\.\d\d$/.test(`${r.age}`));
	const line = (gap)=>(r)=>[raw((exact ? r.date : minutePart(r.date)).replace(' ', gap)), agoText(r.day, day), num(given ? r.age : ageOn(birthDay, r.day))].concat(row(r));
	const mark = [strong(raw(ymd(t))), strong(word), strong(num(given && birthDay !== null ? ((day - birthDay) / 365.2422).toFixed(2) : ageOn(birthDay, day)))].concat(headers.map(()=>''));
	const make = (gap)=>lit(table(['日期', '距今', '年龄'].concat(headers), around.past.map(line(gap)).concat([mark], around.next.map(line(gap))), { aligns: ['left', 'left', 'right'].concat(aligns) }));
	return [onPaper(make('\u00a0')), inText(make(' '))];
}
export const inSpan = (list, day)=>list.length > 0 && list[0].day <= day && list[list.length - 1].day >= day;

// 很长的一生应期切成几段(每段都是整年),各带小标题,便于按年查
export function byYearSpans(list, size, headers, row, aligns){
	const out = [];
	let cur = [];
	list.forEach((r, i)=>{
		cur.push(r);
		const nx = list[i + 1];
		// 剩得太少就并进这一段,不另起一个只有几行的小段
		if(!nx || (nx.t.y !== r.t.y && cur.length >= size && list.length - i > size / 2)){ out.push(cur); cur = []; }
	});
	return [].concat(...out.map((l)=>{
		const a = l[0].t.y;
		const b = l[l.length - 1].t.y;
		return [out.length > 1 ? onPaper(subhead(a === b ? `${a} 年` : `${a}–${b} 年`)) : null, onPaper(datedTable(l, headers, row, null, aligns))];
	}));
}
// 窄表里用的短名:中文照旧,英文、日文另有短写(译法里以「短·」开头)
export const brief = (n)=>`短·${n}`;
export const zhPlain = (s)=>`${s}`.replace(/\s*[,，;；]\s*见扩展设置行/g, '').replace(/^短·([天海冥]王)星$/, '$1').replace(/^短·/, '').replace(/^(迫星|应星) [PS]$/, '$1').replace(/([一-鿿）)」])[,，]\s*(?=[一-鿿「(（])/g, '$1，').replace(/([一-鿿）)」])[;；]\s*/g, '$1；');
export { raw, num, kvs, section, nowParts, lit };
