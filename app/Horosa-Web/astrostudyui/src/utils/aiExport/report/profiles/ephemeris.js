// 星历 · 导出文档。接下来最近的几件天象在前;留逆、食、朔望弦、换座按月排,行运触发本命把月亮分开列(月亮占去大半,慢星才是重点)。
import { raw, num, join, strong, table, kvs, section, inText, onPaper, note } from '../cells';
import { nowParts, minutePart } from '../nowInfo';
import { readBirth, dayAt, ageNow, starOf, signDeg, stamp, agoText, ymd, clock, lit } from './directionsKit';

const ASPECT = { 0: '合相', 60: '六合', 90: '刑', 120: '拱', 180: '冲' };
const SKY = '星历事件（入座 · 留逆 · 朔望弦 · 食相）';
const HIT = '行运触发本命';
const PHASE = { 新月: '新月', 满月: '满月', 上弦: '上弦', 下弦: '下弦' };

function readTables(snap){
	const by = (re)=>((snap.tables(SKY) || []).find((t)=>re.test((t.headers || []).join('|'))) || {}).rows || [];
	const take = (rows, f)=>rows.map((r)=>{ const at = stamp(r[0]); return at ? { ...at, ...f(r) } : null; }).filter(Boolean);
	return {
		ingress: take(by(/进入/), (r)=>({ kind: '入座', star: starOf(r[1]).name, sign: r[2], pos: r[3], back: Number((`${r[3]}`.match(/([\d.]+)[°˚]/) || [])[1] || 0) > 29 })),
		station: take(by(/方向/), (r)=>({ kind: '留', star: starOf(r[1]).name, turn: r[2], pos: r[3] })),
		phase: take(by(/月相/), (r)=>({ kind: '月相', phase: r[1], pos: r[2] })),
		eclipse: take(by(/食分/), (r)=>({ kind: '食', type: r[1], sub: r[2], pos: r[3], mag: r[4] })),
	};
}
const ingressText = (e)=>(e.back ? `退入${e.sign}` : `入${e.sign}`);
const turnText = (e)=>(e.turn === '逆行' ? '留，转逆行' : (e.turn === '顺行' ? '留，转顺行' : e.turn));
// 「11.60 大」:以 12 分为全食
const magCell = (v)=>{ const m = `${v || ''}`.match(/^([\d.]+)\s*(\S*)$/); return m ? join([raw(`${Number(m[1])} / 12`), m[2] ? `${m[2]}食` : ''], ' ') : ''; };

export function buildEphemerisDoc(snap, { now, level = 'curated', extra = {} }){
	const fullDoc = level === 'full';
	if(!snap.has(SKY)){ return null; }
	const birth = readBirth(snap, extra);
	const sky = readTables(snap);
	const hitTable = snap.table(HIT);
	const hits = (hitTable ? hitTable.rows : []).map((r)=>{ const at = stamp(r[0]); return at ? { ...at, p: starOf(r[1]).name, deg: `${r[2]}`.replace(/[^\d]/g, ''), n: starOf(r[3]).name, orb: r[4] } : null; }).filter(Boolean);
	const info = snap.lines(SKY);
	const span = (info.map((l)=>l.match(/^区间：(\S+)\s*至\s*(\S+?)（/)).filter(Boolean)[0] || []).slice(1, 3);
	const limit = (info.map((l)=>l.match(/^截断说明：(.+)$/)).filter(Boolean)[0] || [])[1] || '';
	const cap = Number((info.map((l)=>l.match(/最多列\s*(\d+)\s*行/)).filter(Boolean)[0] || [])[1] || 0);

	const nowT = nowParts(now);
	const today = dayAt(nowT);
	const from = span[0] ? stamp(span[0]) : null;
	const to = span[1] ? stamp(span[1]) : null;
	// 区间不含此刻时,以区间开头为起点说「最近」
	const start = from && (today < from.day - 1 || (to && today > to.day + 1)) ? from.day : today;
	const live = start === today;
	const next = (l, ok = ()=>true)=>l.find((e)=>e.day >= start && ok(e)) || null;
	const slow = sky.ingress.filter((e)=>e.star !== '月亮');
	const moonIn = sky.ingress.filter((e)=>e.star === '月亮');
	const item = (k, e, body, what, pos)=>(e ? { day: e.day, cells: [k, raw(minutePart(e.date)), live ? agoText(e.day, today) : '', body, what, pos || ''] } : null);
	const ph = next(sky.phase, (e)=>/新月|满月/.test(e.phase));
	const st = next(sky.station);
	const ec = next(sky.eclipse);
	const inn = next(slow);
	const moon = next(moonIn);
	const slowHits = hits.filter((h)=>h.p !== '月亮');
	const moonHits = hits.filter((h)=>h.p === '月亮');
	const first = next(slowHits);
	const soon = [
		item('朔望', ph, ph && (PHASE[ph.phase] || ph.phase), '', ph && signDeg(ph.pos)), item('换座', inn, inn && inn.star, inn && ingressText(inn)), item('留', st, st && st.star, st && turnText(st), st && signDeg(st.pos)),
		item('食', ec, ec && ec.type, ec && ec.sub, ec && signDeg(ec.pos)), item('月亮换座', moon, '月亮', moon && ingressText(moon)), item('行运触发', first, first && first.p, first && `${ASPECT[first.deg] || `${first.deg}°`} 本命${first.n}`),
	].filter(Boolean).sort((a, b)=>a.day - b.day).map((x)=>x.cells);
	const cike = soon.length ? section('cike', 'now', live ? '接下来' : '区间内最近', table(['事项', '时间', live ? '距今' : '', '天体', '事件', '位置'], soon), { from: [SKY, HIT, '当前时点'], lead: true }) : null;

	// ── 天象:留逆、食、朔望弦、行星换座合成一条,按月排
	const what = (e)=>{
		if(e.kind === '入座'){ return [e.star, ingressText(e)]; }
		if(e.kind === '留'){ return [e.star, turnText(e)]; }
		if(e.kind === '食'){ return [e.type, e.sub]; }
		return [PHASE[e.phase] || e.phase, ''];
	};
	const merged = [].concat(slow, sky.station, sky.phase, sky.eclipse).sort((a, b)=>a.day - b.day);
	// 每行写全日期与时刻,到秒;此刻插在它该在的位置
	const dated = (l, headers, row, opts)=>{
		const out = l.map((e)=>[raw(e.date)].concat(row(e)));
		const n = live && !(opts && opts.quiet) ? l.findIndex((e)=>e.day >= today) : -1;
		if(n >= 0){ out.splice(n, 0, [strong(raw(`${ymd(nowT)} ${clock(nowT)}`)), strong('此刻')].concat(headers.slice(2).map(()=>''))); }
		return onPaper(lit(table(headers, out, (opts && opts.block) || {})));
	};
	const placeOf = (e)=>(e.kind === '入座' ? '' : signDeg(e.pos));
	const skySec = merged.length ? section('tianxiang', 'now', '天象：换座、留逆、朔望弦、食', [
		dated(merged, ['时间', '天体', '事件'], (e)=>{ const w = what(e); const text = join([w[1] ? `短·${w[1]}` : '', placeOf(e)], ' '); return e.kind === '食' ? [strong(w[0]), text] : [w[0], text]; }, { block: { span: '12' } }),
		inText(table(['时间', '天体', '事件', '位置', '食分'], merged.map((e)=>[raw(e.date)].concat(what(e), [placeOf(e), e.kind === '食' ? magCell(e.mag) : ''])))),
	], { from: [SKY] }) : null;
	const eclipse = sky.eclipse.length ? section('shi', 'now', '食', onPaper(table(['时间', '类型', '细分', '位置', '食分'], sky.eclipse.map((e)=>[raw(e.date), e.type, e.sub, signDeg(e.pos), magCell(e.mag)]))), { from: [SKY] }) : null;

	// ── 行运触发本命
	const capped = cap && hits.length >= cap ? hits[hits.length - 1] : null;
	const hitRow = (h)=>[h.p, ASPECT[h.deg] || raw(`${h.deg}°`), h.n];
	const orbs = hits.some((h)=>Number(h.orb) !== 0);
	const hitText = (l)=>inText(table(['时间', '行运', '相位', '本命'].concat(orbs ? ['误差'] : []), l.map((h)=>[raw(h.date)].concat(hitRow(h), orbs ? [raw(h.orb)] : []))));
	const hitSec = (id, title, l, opts)=>{
		if(!l.length){ return null; }
		const moonOnly = l.every((h)=>h.p === '月亮');   // 全是月亮就不再逐行写「月亮」
		const short = (h)=>(moonOnly ? hitRow(h).slice(1) : hitRow(h));
		return section(id, moonOnly ? 'detail' : 'now', title, [dated(l, ['时间'].concat(moonOnly ? [] : ['行运'], ['相位', '本命']), short, { quiet: true }), hitText(l), id === 'xingyun' && capped ? note(`连同月亮只列最早的 ${cap} 次，到 ${ymd(capped.t)} 为止。`) : null].filter(Boolean), { from: [HIT], ...(opts || {}) });
	};
	const slowSec = hitSec('xingyun', '行运触发本命：日与诸行星', slowHits);
	const week = moonHits.filter((h)=>h.day >= start && h.day <= start + 7);
	const moonSec = hitSec('yuexing', fullDoc ? '行运触发本命：月亮' : '行运触发本命：月亮（七日内）', fullDoc ? moonHits : week);
	const missing = !hits.length ? snap.lines(HIT).filter((l)=>/^（?未纳入/.test(l.trim())) : [];

	const moonTable = moonIn.length ? section('yueru', 'detail', '月亮换座', [
		dated(moonIn, ['时间', '进入'], (e)=>[e.sign], { quiet: true }),
		inText(table(['时间', '进入'], moonIn.map((e)=>[raw(e.date), e.sign]))),
	], { level: 'full', from: [SKY] }) : null;

	const notes = section('dufa', 'glossary', '读法', kvs([
		{ k: '区间', v: span.length === 2 ? raw(`${span[0]} – ${span[1]}`) : '' }, { k: '时刻', v: '以本命盘地点与时区计。' },
		{ k: '未列全', v: limit }, { k: '行运触发', v: missing.length ? '本次未勾选。' : '所列为相位正合的时刻；吉凶看本命点的性质。' },
		{ k: '换座', v: '定阶段主题。' }, { k: '留', v: '前后事情易停滞反复。' }, { k: '食', v: '所落之处为重大转折；食分以 12 为全。' },
		fullDoc ? { k: '精度', v: '留是黄经停止变化的那一刻，取到分钟；换座、朔望弦、食取到秒。' } : null,
	]), { from: ['方法说明', SKY, HIT] });

	const age = ageNow(birth, now);
	return { key: 'ephemeris', tech: '星历', title: '星历', head: birth.head.concat(age !== null ? [{ k: '周岁', v: num(age) }] : []), sections: [cike, eclipse, skySec, slowSec, moonSec, moonTable, notes].filter(Boolean) };
}
