// 各门版式共用的取数件:题头、时期、原样段、余下段。只排不断:这里不替技法下结论。
import { raw, list, table, kvs, section, trimTable, isBlankCell, onPaper } from '../cells';
import { placeCell, whenCell, solarCell, geoText } from '../castInfo';
import { parseYmd, nowParts, isBefore, minutePart } from '../nowInfo';
import { genericBlocks } from './generic';

// 【段名】写法的快照(三式合一、统摄法、一掌经)先换成 [段名],再交给 readSnapshot
export const bracketTitles = (text)=>`${text || ''}`.replace(/^[ \t]*【([^】\n]{1,40})】[ \t]*$/gm, '[$1]');

// 「键：值」段 → 题头。时刻、时区、经纬度、真太阳时各技法写法不一,这里统一;其余逐项照列。
// cfg:{ from:段名, when:['日期'], zone:'时区', lonlat:'经纬度', solar:'真太阳时', top:[放标题右边的键], skip:[不出的键], rename:{旧:新}, value:{键:(值,全部)=>单元格}, order:[先出的键] }
const WHEN = ['日期', '时间', '起课时间', '起卦时间', '占时', '出生时间', '时刻'];
const PLACE = ['经纬度', '地点'];
// 「36岁」;没填生年时快照写 0 岁,不出
export const ageText = (v)=>{ const m = `${v || ''}`.match(/^(\d+)岁$/); return m && Number(m[1]) > 0 ? { k: 'age', v: Number(m[1]) } : ''; };
export function infoHead(snap, cfg = {}){
	const all = snap.kvs(cfg.from || '起盘信息');
	const map = {};
	all.forEach((it)=>{ if(map[it.k] === undefined){ map[it.k] = it.v; } });
	const whenKey = (cfg.when ? [].concat(cfg.when) : WHEN).find((k)=>map[k] && parseYmd(`${map[k]}`.replace(/\//g, '-')));
	const when = whenKey ? `${map[whenKey]}`.replace(/\//g, '-').replace(/\s*\([+-]\d{1,2}:?\d{0,2}\)\s*$/, '') : '';
	const zone = map[cfg.zone || '时区'] || (whenKey ? (`${map[whenKey]}`.match(/\(([+-]\d{1,2}:?\d{0,2})\)\s*$/) || [])[1] : '') || '';
	const solarKey = cfg.solar || '真太阳时';
	const lonlat = map[cfg.lonlat || PLACE.find((k)=>/^\d{1,3}[ew]\d/i.test(map[k] || ''))] || '';
	const place = lonlat ? placeCell(...lonlat.split(/[\s,，]+/)) : (map['经度'] || map['纬度'] ? raw([geoText(map['经度']), geoText(map['纬度'])].filter(Boolean).join(' ')) : '');
	const top = cfg.top || [];
	const head = [];
	if(when){ head.push({ k: cfg.whenLabel || '时刻', top: true, v: whenCell(when, `${zone}`.replace(/[，,].*$/, '').trim()) }); }
	if(!isBlankCell(place)){ head.push({ k: '地点', top: true, v: place }); }
	if(map[solarKey]){ head.push({ k: '真太阳时', v: solarCell(map[solarKey], when) }); }
	const used = new Set([whenKey, cfg.zone || '时区', solarKey, cfg.lonlat, '经纬度', '经度', '纬度'].concat(cfg.skip || []));
	// 「直接时间」与时刻相同就不重复
	['直接时间', '钟表时间'].forEach((k)=>{ if(map[k] && minutePart(map[k]) === minutePart(when)){ used.add(k); } });
	const rest = Object.keys(map).filter((k)=>!used.has(k));
	const rank = (k)=>{ const i = (cfg.order || []).indexOf(k); return i < 0 ? 999 : i; };
	rest.map((k, i)=>({ k, i })).sort((a, b)=>rank(a.k) - rank(b.k) || a.i - b.i).forEach(({ k })=>{
		const v = cfg.value && cfg.value[k] ? cfg.value[k](map[k], map) : map[k];
		if(!isBlankCell(v)){ head.push({ k: (cfg.rename || {})[k] || k, v, ...(top.indexOf(k) >= 0 ? { top: true } : {}) }); }
	});
	return head;
}

// 一段照原样排(表、键值、条目都认),只管归到哪一部分、要不要进精选
export function plainSection(snap, title, { id, part = 'detail', name, level, tables } = {}){
	const blocks = genericBlocks(snap.rawLines(title).join('\n')).map((b)=>(b.type === 'table' ? trimTable(tables ? { ...b, ...tables } : b) : b));
	return section(id || `x_${title}`, part, name || title, blocks, { from: [title], ...(level ? { level } : {}) });
}
// 没被专门版块用到的段:一段不漏排在后面,默认只进完整档
export const restSections = (snap, used, { part = 'detail', level = 'full' } = {})=>snap.titles.filter((t)=>used.indexOf(t) < 0).map((t, i)=>plainSection(snap, t, { id: `rest${i}`, part, level })).filter(Boolean);

// 逐期的行(大运、法达、界推运……):标出此刻在哪一期。from / to 取日期;没有止日就用下一期的起日
export function markNow(rows, now, { from, to } = {}){
	const t = nowParts(now);
	const at = rows.map((r)=>parseYmd(`${from(r) || ''}`.replace(/\//g, '-')));
	const end = rows.map((r, i)=>parseYmd(`${(to && to(r)) || ''}`.replace(/\//g, '-')) || at[i + 1] || null);
	return rows.findIndex((r, i)=>at[i] && !isBefore(t, at[i]) && (!end[i] || isBefore(t, end[i])));
}
const yearOf = (t)=>(t ? t.y + (t.m - 1) / 12 + (t.d - 1) / 365 : null);
// 时期横轴:每一期按长短占宽,当前一期着色。items:{ name, from:'YYYY-MM-DD', to, el? }。只进 PDF 与 Word,文字档用表
export function periodBar(items, now, { legend = '' } = {}){
	const l = items.map((it)=>({ ...it, a: yearOf(parseYmd(`${it.from || ''}`)), b: yearOf(parseYmd(`${it.to || ''}`)) }));
	l.forEach((it, i)=>{ if(it.b === null && l[i + 1]){ it.b = l[i + 1].a; } });
	const ok = l.filter((it)=>it.a !== null && it.b !== null && it.b > it.a);
	if(ok.length < 2){ return null; }
	const n = yearOf(nowParts(now));
	return onPaper({ type: 'periods', span: '12', now: n, items: ok.map((it)=>({ name: it.name, a: it.a, b: it.b, from: raw(it.label || `${Math.floor(it.a)}`), el: it.el || '', on: n >= it.a && n < it.b })), legend });
}

// 几张同形的小表(每宫一张、每支一张)横过来合成一张:第一列是名,其余列是各项
export function foldRecords(records, columns, headName){
	const cols = columns.filter((c)=>records.some((r)=>!isBlankCell(r.values[c])));
	return table([headName].concat(cols), records.map((r)=>[r.name].concat(cols.map((c)=>r.values[c] || ''))));
}
// 「甲：乙　丙：丁」同一行几项 → 键值
export function inlinePairs(line, seps = /　+|\s{2,}|；/){
	return `${line || ''}`.split(seps).map((x)=>x.match(/^([^：:]{1,16})[：:]\s*(.+)$/)).filter(Boolean).map((m)=>({ k: m[1].trim(), v: m[2].trim() }));
}
export { raw, list, table, kvs, section, trimTable };
