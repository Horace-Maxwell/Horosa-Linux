// 法达星限 · 导出文档。此刻主限与子限 → 九段主限 → 当前主限的子限 → 其余主限的子限 → 规则。
import { raw, num, join, section } from '../cells';
import { periodBar } from './kit';
import { bodyOf } from '../natalFacts';
import { addYmd, parseYmd, ymdText } from '../nowInfo';
import { birthOf, ageCell, ageSpan, sinceBirth, withEnds, currentIndex, natalOf, natalCells, NATAL_HEADS, NATAL_ALIGNS, periodTable, nowSection, phase, subGrid, methodItems, ruleSection, fullName } from './timelordKit';

// 各星主政年数(合 75 年)
const YEARS = { 太阳: 10, 金星: 8, 水星: 13, 月亮: 9, 土星: 11, 木星: 12, 火星: 7, 北交: 3, 南交: 2 };
const TABLE = '法达星限表格';
const BASE = ['出生时间', '星盘信息'];

export function buildFirdariaDoc(snap, { now, level = 'curated', extra = {} }){
	const t = snap.table(TABLE);
	if(!t || !t.rows.length){ return null; }
	const full = level === 'full';
	const birth = birthOf(snap, BASE, { now, extra });
	const natal = {};
	const flat = t.rows.map((r)=>{
		const major = bodyOf(r[0]);
		const sub = bodyOf(r[1]);
		[major, sub].forEach((b)=>{ if(b.house && !natal[b.name]){ natal[b.name] = { house: b.house, rules: b.rules }; } });
		return { major: major.name, name: sub.name, from: `${r[2] || ''}`.trim() };
	}).filter((r)=>r.major && r.from);
	if(!flat.length){ return null; }
	const at = natalOf(extra, natal);

	// 主限:相邻同名的行并成一期
	const majors = [];
	flat.forEach((r)=>{
		const last = majors[majors.length - 1];
		if(last && last.name === r.major){ last.subs.push({ ...r }); }else{ majors.push({ name: r.major, from: r.from, subs: [{ ...r }] }); }
	});
	const tail = majors[majors.length - 1];
	const lastDay = parseYmd(tail.from);
	const end = lastDay && YEARS[tail.name] ? ymdText(addYmd(lastDay, YEARS[tail.name])) : '';
	withEnds(majors, end).forEach((m, i)=>{ majors[i] = { ...m, subs: withEnds(m.subs, m.to) }; });
	const theme = {};
	snap.lines(TABLE).forEach((l)=>{ const m = l.match(/^[·•]\s*(\S+?)主限\s*[—-]+\s*(.+)$/); if(m){ theme[{ 龙首: '北交', 龙尾: '南交' }[m[1]] || fullName(m[1])] = m[2].trim(); } });

	const cur = currentIndex(majors, now);
	const m = majors[cur];
	const k = m ? currentIndex(m.subs, now) : -1;
	const s = k >= 0 ? m.subs[k] : null;
	const nextSub = s ? (m.subs[k + 1] || (majors[cur + 1] ? majors[cur + 1].subs[0] : null)) : null;
	const nextMajor = m ? majors[cur + 1] : null;
	const starts = (x)=>(x ? join([x.name, raw(x.from)], ' · ') : '');
	const node = (x)=>x.name === '北交' || x.name === '南交';

	const nowSec = m ? nowSection([
		phase('主限', m.name, at(m.name), m.from, m.to),
		s && !node(m) ? phase('子限', s.name, at(s.name), s.from, s.to) : null,
		{ k: '下一子限', v: nextSub && !node(m) && nextSub.major === m.name ? starts(nextSub) : '' }, { k: '下一主限', v: starts(nextMajor) },
	], [TABLE, '当前时点']) : null;

	const all = section('zhuxian', 'now', '主限一览', [
		periodBar(majors.map((x)=>({ name: x.name, from: x.from, to: x.to })), now),
		periodTable(['主限', '年数', '年龄', '起'].concat(NATAL_HEADS, '主题'), majors.map((x)=>[x.name, num(YEARS[x.name] || ''), ageSpan(sinceBirth(birth, x.from), sinceBirth(birth, x.to)), raw(x.from)].concat(natalCells(x.name, at(x.name)), theme[x.name] || '')), cur, { aligns: ['left', 'right', 'left', 'left'].concat(NATAL_ALIGNS, 'left') }),
	], { from: [TABLE] });
	const live = m && !node(m) ? section('dangqian', 'now', '当前主限的子限', periodTable(['子限', '起始岁', '起', '止'].concat(NATAL_HEADS), m.subs.map((x)=>[x.name, ageCell(sinceBirth(birth, x.from)), raw(x.from), raw(x.to)].concat(natalCells(x.name, at(x.name)))), k, { aligns: ['left', 'right', 'left', 'left'].concat(NATAL_ALIGNS) }), { from: [TABLE] }) : null;

	const near = majors.filter((x, i)=>!node(x) && i !== cur && (full || (cur >= 0 && Math.abs(i - cur) === 1) || cur < 0));
	const rest = section('qiyu', 'timeline', full ? '其余主限的子限' : '前后主限的子限', subGrid(near.map((x)=>({ name: x.name, rows: x.subs.map((y)=>({ cell: join([`${y.name}短`, raw(y.from)], ' '), text: [x.name, y.name, ageCell(sinceBirth(birth, y.from)), raw(y.from), raw(y.to)] })) })), ['主限', '子限', '起始岁', '起', '止'], { per: 6, order: true, unit: '序', aligns: ['left', 'left', 'right'] }), { from: [TABLE] });

	return {
		key: 'firdaria', tech: '法达星限', title: '法达星限',
		head: birth.head.concat(birth.full !== null ? [{ k: '周岁', v: num(birth.full) }] : []),
		sections: [nowSec, live, all, rest, ruleSection([], methodItems(snap), birth, ['方法说明'].concat(BASE), { full })].filter(Boolean),
		from: BASE,
	};
}
