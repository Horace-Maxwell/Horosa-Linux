// 黄历 · 导出文档。看过哪几页就有哪几页:当日日课在前,通书断、吉日榜其次,整月表在后;同一天的事不分两处写。
import { raw, num, list, join, strong, table, kvs, section, onPaper, inText, isBlankCell } from '../cells';
import { placeCell, zoneText } from '../castInfo';
import { pageOf, pagesIn, readDate, dateCell, lunarOf, pillarsOf, pillarsCell, gzCell, dayNo, monthKey, some, word } from './almanacKit';
import { readDay, daySections, dayHead, dayNotes, yearBest } from './huangli';
import { readTongshu, tongshuSections, tongshuNotes, monthTable } from './tongshu';
import { readRizi, riziSections, riziNotes, riziHead, pickedDay } from './rizi';

const [INFO, MONTH, SEL, FANGFA] = ['起盘信息', '当月月历', '选中日详情', '方法说明'];
const hm = (v)=>`${v || ''}`.replace(/^.*?(\d{1,2}:\d{2})(?::\d{2})?$/, '$1');

// ── 农历页
export function readMoon(s){
	const t = s.table(MONTH);
	const sel = {};
	s.kvs(SEL).forEach((it)=>{ sel[it.k] = it.v; });
	if(!t && !sel['公历']){ return null; }
	const rows = (t ? t.rows : []).map((r)=>({
		d: Number(`${r[0]}`.split('-').pop()), md: r[0], week: r[1], lunar: r[2], gz: r[3],
		notes: `${r[4] || ''}`.split('；').map((x)=>x.trim().match(/^(\S+)\s*(.*)$/)).filter(Boolean).map((m)=>join([m[1], m[2] ? raw(hm(m[2])) : ''], ' ')),
		exact: `${r[4] || ''}`.split('；').map((x)=>x.trim().match(/^(\S+)\s+(.+)$/)).filter(Boolean),
	}));
	return { rows, sel, date: readDate(sel['公历']), lunar: lunarOf(sel['农历']), pillars: pillarsOf(sel['干支']), month: s.kv(INFO, '查询月份'), zone: s.kv(INFO, '时区').replace(/^UTC/, ''), lon: s.kv(INFO, '历算经度') };
}
const moonDay = (m)=>{
	const gua = `${m.sel['奇门年卦'] || ''}`.match(/^(.+?)（(.+?) (.+?)）$/) || [];
	return [
		{ k: '节候', v: list(`${m.sel['节候'] || ''}`.split('，')) },
		...['节气', '朔', '上弦', '望', '下弦'].map((k)=>({ k, v: m.sel[k] ? join(`${m.sel[k]}`.split(/\s+(?=\d)|（|）/).filter(Boolean).map((x)=>(/^[\d:\- ]+$/.test(x) ? raw(x) : x.replace(/^jdn /, '儒略日 '))), ' ') : '' })),
		{ k: '年纳音', v: m.sel['年纳音'] },
		{ k: '奇门年卦', v: gua[1] ? join([gua[2], gua[3]], ' · ') : m.sel['奇门年卦'] },
	];
};
const WEEKS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
// 版面上排成月历格:日子加粗,跟着农历(初一写月名)、日柱、节气与月相;选中的那天整格加粗
function monthGrid(m){
	const cells = m.rows.map((r)=>({ at: WEEKS.indexOf(r.week), v: join([strong(num(r.d)), r.lunar.replace(/^(.*月)初一$/, '$1'), gzCell(r.gz), ...r.notes].map((x)=>(monthKey(m.date.ymd) === m.month && dayNo(m.date.ymd) === r.d ? strong(x) : x)), ' ') }));
	if(cells.some((c)=>c.at < 0)){ return null; }
	const weeks = [];
	cells.forEach((c)=>{ if(!weeks.length || c.at === 0){ weeks.push(WEEKS.map(()=>'')); } weeks[weeks.length - 1][c.at] = c.v; });
	return table(WEEKS, weeks, { widths: WEEKS.map(()=>100 / 7), span: '12' });
}
const moonTable = (m)=>table(['日期', '星期', '农历', '干支', '节气与月相'], m.rows.map((r)=>[raw(r.md), word(r.week), word(r.lunar), gzCell(r.gz), list(r.exact.map((x)=>join([word(x[1]), raw(x[2].replace(/^-?\d+-\d\d-\d\d /, ''))], ' ')))]));
// 版面的月历格只写到分,确切时刻另列一张小表(文字档的整月表里本来就有)
const termTable = (m)=>onPaper(table(['节气与月相', '日期', '星期', '农历', '时刻'], [].concat(...m.rows.map((r)=>r.exact.map((x)=>[x[1], raw(r.md), r.week, r.lunar, raw(x[2].replace(/^-?\d+-\d\d-\d\d /, ''))])))));
const moonNotes = ()=>[
	{ k: '干支', v: '年柱以立春换年；月柱看当日正午是否已交节。农历年月日以朔望月与置闰为准' },
	{ k: '节气朔望', v: '历算经度下的真时刻；上弦、望、下弦取日月黄经差 90°、180°、270°，准到分（公历 1583～9999 年）' },
];
const moonHead = (m)=>[
	{ k: '历算经度', v: m.lon ? placeCell(m.lon) : '' },
	{ k: '时区', v: m.zone ? raw(zoneText(m.zone)) : '' },
];

export function buildCalendarDoc(snap, { now, level = 'curated' } = {}){
	const named = pagesIn(snap);
	const at = (p)=>(named.length ? (named.indexOf(p) >= 0 ? pageOf(snap, p) : null) : snap);
	const [sMoon, sDay, sTong, sRizi] = ['农历', '老黄历', '通书择日', '日子馆'].map(at);
	const moon = sMoon && readMoon(sMoon);
	const day = sDay && readDay(sDay);
	const tong = sTong && readTongshu(sTong);
	const rizi = sRizi && readRizi(sRizi);
	const n = [moon, day, tong, rizi].filter(Boolean).length;
	if(!n){ return null; }
	const same = moon && day && moon.date.ymd === day.date.ymd;
	const date = day ? day.date.ymd : (moon ? moon.date.ymd : '');

	// ── 题头:当日的公历、农历、四柱;农历页与老黄历看的是同一天就合成一份
	let head;
	if(day){
		head = dayHead(day).map((it)=>(it.k === '干支' && same && moon.pillars.length > 3 ? { ...it, v: pillarsCell(moon.pillars) } : it));
	}else if(moon){
		head = [{ k: '公历', top: true, v: dateCell(moon.date) }, { k: '农历', top: true, v: moon.lunar }, { k: '干支', v: pillarsCell(moon.pillars) }];
	}else{ head = []; }
	if(n === 1 && moon){ head = head.concat(moonDay(moon)); }
	if(moon){ head = head.concat(moonHead(moon)); }
	if(tong && !day && !moon){ head.push({ k: '用事日期', top: true, v: raw(tong.ymd) }, { k: '日柱', v: tong.day[1] ? gzCell(tong.day[1]) : '' }); }
	if(rizi && n === 1){ head = head.concat(riziHead(rizi)); }

	const sections = [];
	if(n === 1 && moon){
		const grid = monthGrid(moon);
		// 英文的农历日与干支都长,格子里挤不下:改用逐日表
		sections.push(section('yueli', 'chart', join([raw(moon.month), '月历'], ' '), grid ? [{ ...onPaper(grid), en: [moonTable(moon)] }, inText(moonTable(moon))] : moonTable(moon), { from: [MONTH], lead: true }));
		if(grid){ sections.push(section('jieqiyuexiang', 'timeline', '节气与月相', { ...termTable(moon), en: [] }, { from: [MONTH], on: 'paper' })); }
	}
	if(day){
		sections.push(...daySections(day, now));
		if(same){
			const i = sections.findIndex((s)=>s && s.id === 'shiling');
			const extra = kvs(moonDay(moon));
			if(i >= 0){ sections[i] = { ...sections[i], blocks: [{ ...sections[i].blocks[0], items: extra.items.concat(sections[i].blocks[0].items.filter((it)=>!extra.items.some((x)=>x.k === it.k))) }], from: sections[i].from.concat([SEL]) }; }
		}
	}
	if(moon && n > 1 && !same){
		sections.push(section('nongliri', 'chart', join(['农历', dateCell(moon.date)], ' '), kvs([{ k: '农历', v: moon.lunar }, { k: '干支', v: pillarsCell(moon.pillars) }].concat(moonDay(moon))), { from: [SEL] }));
	}
	if(tong){
		const name = join([tong.school, tong.use, tong.ymd === date ? '' : raw(tong.ymd)], ' · ');
		// 第一页只放当日宜忌与吉日榜,三份合排时通书断语往后让
		sections.push(...tongshuSections(tong, { bare: true, level, name: n > 1 ? name : undefined }).map((s)=>(s && day && rizi ? { ...s, lead: false } : s)));
	}
	if(rizi){ sections.push(...riziSections(rizi, { level, alone: n === 1 })); }
	if(n > 1 || tong){
		// 整月表:农历月历与通书逐日表是同一个月就并成一张
		const joined = tong && moon && tong.month === moon.month;
		if(tong && tong.kind === 'donggong'){ sections.push(section('zhengyue', 'timeline', join([raw(tong.month), '整月'], ' '), monthTable(tong, joined ? moon.rows : null), { from: [MONTH, '本月逐日表'], level: 'full' })); }
		if(moon && n > 1 && !(joined && tong.rows.length && tong.kind === 'donggong')){ sections.push(section('yueli', 'timeline', join([raw(moon.month), '月历'], ' '), moonTable(moon), { from: [MONTH], level: 'full' })); }
	}
	if(day){ sections.push(yearBest(sDay)); }
	if(rizi){ sections.push(pickedDay(sRizi, { now, skip: day ? day.date.ymd : '' })); }

	const notes = [].concat(day ? dayNotes(day, sDay) : [], moon ? moonNotes() : [], tong ? tongshuNotes(tong).notes : [], rizi ? riziNotes(sRizi) : []);
	const once = some(notes).filter((it, i, a)=>a.findIndex((x)=>x.k === it.k) === i);
	sections.push(section('koujing', 'glossary', '计算口径', kvs(once), { from: [FANGFA, INFO] }));
	const title = n > 1 ? '黄历' : (moon ? '农历' : (day ? '老黄历' : (tong ? '通书择日' : '日子馆')));
	return { key: 'calendar', tech: '黄历', title, termNotes: true, head: some(head).filter((it)=>!isBlankCell(it.v)), sections: sections.filter(Boolean) };
}
