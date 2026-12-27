// 129 年系统、Balbillus · 导出文档。两门同形:七星依次各管一期,期内再按同一次序分子限。
// 此刻主限与子限 → 主限一览 → 当前主限的子限 → 其余主限的子限 → 口径。
import { raw, num, join, list, section, note, onPaper } from '../cells';
import { periodBar } from './kit';
import { fullName } from '../natalFacts';
import { birthOf, ageSpan, ageCell, sinceBirth, shiftDays, currentIndex, natalOf, natalCells, NATAL_HEADS, NATAL_ALIGNS, periodTable, nowSection, phase, span, subGrid, methodItems, ruleSection, ymdOf } from './timelordKit';

const BASE = ['起盘信息'];
// Balbillus 主限基数;年数 = 基数 ×(360 − 距擢升度)⁄ 360,由年数反推角距
const BASE_YEARS = { 水星: 20, 金星: 8, 木星: 12, 土星: 30, 太阳: 18, 月亮: 24, 火星: 14 };
const REST = '余下无子限';

function readMajors(t, yearDays){
	const out = [];
	t.rows.forEach((r)=>{
		const m = `${r[0] || ''}`.match(/^(\S+?)\(([\d.]+)年/);
		if(m){ out.push({ name: fullName(m[1]), years: Number(m[2]), from: `${r[2]}`.trim(), subs: [] }); }
		const last = out[out.length - 1];
		if(last && r[1]){ last.subs.push({ name: fullName(r[1]), from: `${r[2]}`.trim(), years: Number(r[3]) }); }
	});
	return out.map((p, i)=>{
		const to = out[i + 1] ? out[i + 1].from : shiftDays(p.from, p.years * yearDays);
		const subs = p.subs.map((s, k)=>({ ...s, to: p.subs[k + 1] ? p.subs[k + 1].from : shiftDays(s.from, s.years * yearDays) }));
		// 一轮不填满主限的:余下一截没有子限
		const tail = subs[subs.length - 1];
		const gap = p.years - subs.reduce((a, s)=>a + s.years, 0);
		if(tail && gap > 0.1){ subs.push({ name: REST, rest: true, from: tail.to, to, years: gap }); }else if(tail){ tail.to = to; }
		return { ...p, to, subs };
	});
}
// 「起始星=日、次序=黄道顺序（…）、年制=回归年（…）、子限=…。」
function settingsOf(lines){
	const s = lines.find((l)=>/年制=/.test(l)) || '';
	const out = {};
	(s.match(/(?:起始星|次序|年制|距离口径|子限)=.+?(?=、(?:起始星|次序|年制|距离口径|子限)=|。\s*$|$)/g) || []).forEach((x)=>{ const i = x.indexOf('='); out[x.slice(0, i)] = x.slice(i + 1); });
	const from = s.match(/从\s*(\S+)\s*起铺开/);
	return { text: s, set: out, start: from ? fullName(from[1]) : `${out['起始星'] || ''}`.split(/\s*→\s*/).map(fullName).pop() };
}

const make = (key, title, seg)=>function build(snap, { now, level = 'curated', extra = {} }){
	const t = snap.table(seg);
	if(!t || !t.rows.length){ return null; }
	const full = level === 'full';
	const { set, start, text } = settingsOf(snap.lines(seg));
	const yearDays = Number((`${set['年制'] || ''}`.match(/([\d.]+)\s*日/) || [])[1]) || 365.2422;
	const majors = readMajors(t, yearDays);
	if(!majors.length || !ymdOf(majors[0].from)){ return null; }
	const birth = birthOf(snap, BASE, { now, extra });
	const at = natalOf(extra);
	const balb = key === 'balbillus';
	const FROM = [seg, '当前时点'];

	const cur = currentIndex(majors, now);
	const m = majors[cur];
	const k = m ? currentIndex(m.subs, now) : -1;
	const s = k >= 0 ? m.subs[k] : null;
	const starts = (x)=>(x ? join([x.name, raw(x.from)], ' · ') : '');
	const nowSec = m ? nowSection([
		phase('主限', m.name, at(m.name), m.from, m.to),
		s ? (s.rest ? [{ k: '子限', v: REST }, { k: '子限起止', v: span(s.from, s.to) }] : phase('子限', s.name, at(s.name), s.from, s.to)) : [],
		[{ k: '下一子限', v: m.subs[k + 1] && !m.subs[k + 1].rest ? starts(m.subs[k + 1]) : '' }, { k: '下一主限', v: starts(majors[cur + 1]) }],
	], FROM) : null;

	const nat = (x)=>natalCells(x.name, at(x.name));
	const years = (x)=>num(`${Math.round(x.years * 100) / 100}`);
	const apart = (x)=>{ const d = BASE_YEARS[x.name] ? Math.round(360 * (1 - x.years / BASE_YEARS[x.name])) : NaN; return Number.isFinite(d) ? raw(`${d}°`) : ''; };
	const all = section('zhuxian', 'now', '主限一览', [
		periodBar(majors.map((x)=>({ name: x.name, from: x.from, to: x.to })), now),
		periodTable(['主限'].concat(NATAL_HEADS, balb ? '距擢升度' : [], '年数', '年龄', '起', '止'), majors.map((x)=>[x.name].concat(nat(x), balb ? apart(x) : [], years(x), ageSpan(sinceBirth(birth, x.from), sinceBirth(birth, x.to)), raw(x.from), raw(x.to))), cur, { aligns: ['left'].concat(NATAL_ALIGNS, balb ? 'right' : [], 'right') }),
	], { from: FROM });
	const live = m ? section('dangqian', 'now', '当前主限的子限', periodTable(['子限'].concat(NATAL_HEADS, '年数', '起始岁', '起', '止'), m.subs.map((x)=>[x.name].concat(nat(x), years(x), ageCell(sinceBirth(birth, x.from)), raw(x.from), raw(x.to))), k, { aligns: ['left'].concat(NATAL_ALIGNS, 'right', 'right') }), { from: FROM }) : null;
	const near = majors.filter((x, i)=>i !== cur && (full || cur < 0 || Math.abs(i - cur) === 1));
	// 子限年数:129 年按日数算,各主限不同,逐格写在日期后面,一排三列;
	// Balbillus 同一颗星的子限在哪一期都一样长,上面那张表里已有,只另写被主限末尾截短的
	const base = (m || majors[0]).subs;
	const odd = (y)=>!y.rest && !base.some((z)=>z.name === y.name && Math.abs(z.years - y.years) <= 0.02);
	const cells = [].concat(...near.map((x)=>x.subs)).filter((y)=>!y.rest);
	const varies = cells.filter(odd).length > cells.length / 2;
	const cellOf = (y)=>{ const at0 = join([y.rest ? '空' : y.name, raw(y.from)], ' '); return varies && !y.rest ? join([at0, `${years(y).v} 年`], ' · ') : at0; };
	const cut = varies ? [] : [].concat(...near.map((x)=>x.subs.filter(odd).map((y)=>`${x.name}主限末尾的${y.name}子限截短为 ${years(y).v} 年。`))).filter((x, k0, a)=>a.indexOf(x) === k0);
	const rest = section('qiyu', 'timeline', full ? '其余主限的子限' : '前后主限的子限', subGrid(near.map((x)=>({ name: x.name, rows: x.subs.map((y)=>({ cell: cellOf(y), text: [x.name, y.name, years(y), raw(y.from), raw(y.to)] })) })), ['主限', '子限', '年数', '起', '止'], { per: varies ? 3 : 5, order: true, unit: '序', aligns: ['left', 'left', 'right'] }).concat(cut.map((x)=>onPaper(note(x)))), { from: FROM });

	const order = [];
	majors.forEach((x)=>{ if(order.indexOf(x.name) < 0){ order.push(x.name); } });
	const rules = ruleSection([
		{ k: '起始星', v: /区分光体/.test(set['起始星'] || '') ? join(['区分光体', start], ' · ') : start || '' },
		{ k: '次序', v: join([set['次序'] || (/按本命黄经序/.test(text) ? '本命黄经序' : ''), list(order)], ' · ') },
		{ k: '年制', v: set['年制'] }, { k: '距离口径', v: set['距离口径'] }, { k: '子限算法', v: set['子限'] },
	], methodItems(snap, { names: { 1: '子限' }, edit: (l)=>l.replace(/,铺法见快照首行\([^)]*\)/, '') }).filter((it)=>full || it.k !== '子限' || !set['子限']), birth, [seg, '方法说明'].concat(BASE), { full });

	return {
		key, tech: title, title,
		head: birth.head.concat(birth.full !== null ? [{ k: '周岁', v: num(birth.full) }] : []),
		sections: [nowSec, live, all, rest, rules].filter(Boolean),
		from: BASE,
	};
};
export const buildYearSystem129Doc = make('yearsystem129', '129 年系统', '129年系统表格');
export const buildBalbillusDoc = make('balbillus', 'Balbillus', 'Balbillus');
