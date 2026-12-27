// 回归轴 · 导出文档。此刻所在的太阳返照年在前,逐年的太阳返照、首个月亮返照与两盘上升在后。
import { raw, num, join, strong, table, kvs, section, onPaper, inText } from '../cells';
import { nowParts, minutePart } from '../nowInfo';
import { SIGN_LORD, signIndex } from '../natalFacts';
import { readBirth, dayAt, ageNow, signDeg, stamp, agoText, lit } from './directionsKit';

const lordOf = (v)=>{ const i = signIndex(`${v || ''}`.trim().split(/\s+/)[0]); return i < 0 ? '' : SIGN_LORD[i]; };

export function buildReturnTimelineDoc(snap, { now, extra = {} }){
	const T = '太阳/月亮返照时间轴';
	const rows = ((snap.table(T) || {}).rows || []).map((r)=>({ year: r[0], sun: stamp(r[1]), moon: stamp(r[2]), sunAsc: r[3], moonAsc: r[4], raw: r })).filter((r)=>r.sun || r.moon);
	if(!rows.length){ return null; }
	const birth = readBirth(snap, extra);
	const today = dayAt(nowParts(now));
	const past = rows.filter((r)=>r.sun && r.sun.day <= today);
	const cur = past[past.length - 1] || null;
	const next = rows.find((r)=>r.sun && r.sun.day > today) || null;
	// 月亮返照一栏是「那一公历年的第一次」:按今天是哪一年取,不按生日年取
	const moonOf = (y)=>rows.find((r)=>r.moon && Number(r.year) === y) || null;
	const moonNow = moonOf(nowParts(now).y);
	const moonNext = moonOf(nowParts(now).y + 1);
	const moonText = (r)=>join([raw(minutePart(r.moon.date)), r.moon.day > today ? agoText(r.moon.day, today) : ''].filter(Boolean), ' · ');
	const live = cur && next ? cur : null;   // 表里要排得到此刻
	const rising = (v)=>{ const lord = lordOf(v); return lord ? join([signDeg(v), join(['主星', lord], ' ')], ' · ') : signDeg(v); };
	const ageAt = (r)=>(birth.t ? num(Number(r.year) - birth.t.y) : '');

	const cike = live ? section('cike', 'now', '此刻', kvs([
		{ k: '所在返照年', v: raw(`${minutePart(live.sun.date)} – ${minutePart(next.sun.date)}`), wide: true }, { k: '返照上升', v: rising(live.sunAsc) },
		{ k: '本年首个月亮返照', v: moonNow ? moonText(moonNow) : '' }, { k: '月亮返照上升', v: moonNow ? rising(moonNow.moonAsc) : '' },
		{ k: '下次太阳返照', v: join([raw(minutePart(next.sun.date)), agoText(next.sun.day, today)], ' · ') }, { k: '下次返照上升', v: rising(next.sunAsc) },
		moonNext ? { k: '明年首个月亮返照', v: moonText(moonNext) } : null,
	], { variant: 'now' }), { from: [T, '当前时点'], lead: true }) : null;

	const span = `${rows[0].year}–${rows[rows.length - 1].year}`;
	const heads = ['年份', '岁', '太阳返照', '返照上升', '上升主星', '首个月亮返照', '月返上升', '月返主星'];
	// 纸上日期与时刻不拆成两行,列头用短写
	const lines = (gap)=>rows.map((r)=>{
		const line = [raw(r.year), ageAt(r), raw(r.sun ? r.sun.date.replace(' ', gap) : ''), signDeg(r.sunAsc), lordOf(r.sunAsc), raw(r.moon ? r.moon.date.replace(' ', gap) : ''), signDeg(r.moonAsc), lordOf(r.moonAsc)];
		return r === live ? line.map((c)=>(c === '' ? '' : strong(c))) : line;
	});
	const aligns = ['left', 'right'];
	const main = section('zhunian', 'timeline', `逐年返照（${span}）`, [onPaper(lit(table(heads.map((h)=>`短·${h}`), lines('\u00a0'), { aligns }))), inText(table(heads, lines(' '), { aligns }))], { from: [T] });

	const words = section('dufa', 'glossary', '读法', kvs([
		{ k: '太阳返照', v: '太阳回到本命度的一刻，管这一生日到下一生日；返照上升落座定全年主色。' },
		{ k: '月亮返照', v: '月亮回到本命度，约 27 天一次，表中只列每年第一次；返照上升落座定该月主色。' },
		{ k: '焦点领域', v: '看返照上升落在本命盘第几宫；几年并列，可见上升轮转的次序。' },
	]), { from: ['方法说明', T] });

	const age = ageNow(birth, now);
	return { key: 'returntimeline', tech: '回归轴', title: '回归轴', head: birth.head.concat(age !== null ? [{ k: '周岁', v: num(age) }] : []), sections: [cike, main, words].filter(Boolean) };
}
