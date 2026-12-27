// 行星年龄 · 导出文档。此刻由哪颗星主政 → 人生七段(带本命座度与尊贵)→ 七政四档年数 → 规则。
import { raw, num, join, strong, section, table } from '../cells';
import { periodBar } from './kit';
import { bodyOf, canonSign, signIndex, SIGN_LORD } from '../natalFacts';
import { addCivilYears } from '../../../dateStrSafe';
import { birthOf, currentIndex, natalOf, natalCells, natalHint, NATAL_HEADS, NATAL_ALIGNS, periodTable, lit, nowSection, span, methodItems, ruleSection, punct } from './timelordKit';

const BASE = ['起盘信息'];
const SEG = '行星年龄（Ages of Man）';
const LAST = 30;   // 土星一段不设止岁,横轴上按其年数画

export function buildPlanetaryagesDoc(snap, { now, extra = {} }){
	const seg = snap.has(SEG) ? SEG : snap.titles.find((t)=>/^行星年龄/.test(t));
	const t = seg ? snap.table(seg) : null;
	if(!t || !t.rows.length){ return null; }
	const birth = birthOf(snap, BASE, { now, extra });
	const natal = {};
	const bands = t.rows.map((r)=>{
		const age = `${r[0]}`.match(/^(\d+)(?:-(\d+)|\+)/);
		const b = bodyOf(r[1]);
		const p = `${r[2] || ''}`.match(/^(\S+?)\s*(\d+)[°˚]?$/);
		if(p && signIndex(p[1]) >= 0){ natal[b.name] = { sign: canonSign(p[1]), deg: Number(p[2]) }; }
		return age ? { name: b.name, a: Number(age[1]), b: age[2] ? Number(age[2]) : null, on: /●/.test(r[3] || '') } : null;
	}).filter(Boolean);
	if(!bands.length){ return null; }
	const dated = bands.map((x)=>({ ...x, from: birth.ymd ? addCivilYears(birth.ymd, x.a) : '', to: birth.ymd && x.b !== null ? addCivilYears(birth.ymd, x.b) : '' }));
	const at = natalOf(extra, natal);
	const lordOf = (name)=>{ const b = at(name); const i = b ? signIndex(b.sign) : -1; return i < 0 ? '' : SIGN_LORD[i]; };
	let cur = currentIndex(dated, now);
	if(cur < 0){ cur = dated.findIndex((x)=>x.on); }
	const c = dated[cur];
	const next = dated[cur + 1];
	const ages = (x)=>num(x.b === null ? `${x.a}+` : `${x.a}–${x.b}`);
	const FROM = [seg, '当前时点'];

	const nowSec = c ? nowSection([
		{ k: '当前主政', v: join([c.name, natalHint(c.name, at(c.name))].filter(Boolean), ' · ') }, { k: '定位星', v: lordOf(c.name) },
		{ k: '年龄段', v: ages(c) }, { k: '起止', v: span(c.from, c.to) },
		{ k: '下一主政', v: next ? join([next.name, raw(next.from)], ' · ') : '' },
	].map((x)=>[x]), FROM) : null;
	const main = section('qiduan', 'now', '人生七段', [
		periodBar(dated.map((x)=>({ name: x.name, from: x.from, to: x.to || (x.from ? addCivilYears(x.from, LAST) : '') })), now),
		periodTable(['主政', '年龄段', '年数'].concat(NATAL_HEADS, '定位星', '起', '止'), dated.map((x)=>[x.name, ages(x), num(x.b === null ? '' : x.b - x.a)].concat(natalCells(x.name, at(x.name)), lordOf(x.name), raw(x.from), raw(x.to))), cur, { aligns: ['left', 'left', 'right'].concat(NATAL_ALIGNS) }),
	], { from: FROM });

	// 「土：小年 30 · 中年 43.5 · 大年 57 · 极大年 465」
	const years = snap.lines(seg).map((l)=>{
		const m = l.match(/^(\S+?)：(小年 .+)$/);
		if(!m){ return null; }
		const v = {};
		m[2].split(/\s*·\s*/).forEach((x)=>{ const k = x.match(/^(\S+)\s+([\d.]+)$/); if(k){ v[k[1]] = k[2]; } });
		return { name: bodyOf(m[1]).name, v };
	}).filter(Boolean);
	const kinds = years.length ? Object.keys(years[0].v) : [];
	const four = section('nianshu', 'chart', '七政四档年数', lit(table(['星'].concat(kinds), years.map((y)=>[y.name].concat(kinds.map((k)=>num(y.v[k]))).map((x)=>(c && y.name === c.name ? strong(x) : x))), { aligns: ['left'].concat(kinds.map(()=>'right')) })), { from: [seg] });
	const about = snap.lines(seg).filter((l)=>/^(托勒密人生七阶|七政各有四档)/.test(l)).map((l)=>{ const m = l.match(/^托勒密人生七阶：(.+)$/); return m ? { k: '人生七段', v: m[1] } : { k: '四档年数', v: punct(l) }; });

	return {
		key: 'planetaryages', tech: '行星年龄', title: '行星年龄',
		head: birth.head.concat(birth.full !== null ? [{ k: '周岁', v: num(birth.full) }] : []),
		sections: [nowSec, main, four, ruleSection(about, methodItems(snap), birth, [seg, '方法说明'].concat(BASE), { full: true })].filter(Boolean),
		from: BASE,
	};
}
