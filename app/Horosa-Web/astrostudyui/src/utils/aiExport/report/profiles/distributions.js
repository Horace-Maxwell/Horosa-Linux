// 界推运 · 导出文档。此刻的分配星与伙伴星 → 界表 → 伙伴星期 → 两者交织的分段 → 规则。
import { raw, num, join, list, section, table, trimTable, strong, isBlankCell, onPaper, inText } from '../cells';
import { periodBar } from './kit';
import { bodyOf, canonSign, SEVEN } from '../natalFacts';
import { sharpLon } from '../natalExtra';
import { birthOf, currentIndex, natalOf, natalCells, natalHint, NATAL_HEADS, NATAL_ALIGNS, lonCell, signOfLon, periodTable, lit, nowSection, span, methodItems, ruleSection, pairsOf } from './timelordKit';
import { momentKey } from '../nowInfo';

const BASE = ['起盘信息'];
const DIST = '界推运（分配法 / Distributions）';
const PART = '伙伴星期';
const TURN = { 本体: 0, 六合: 60, 四分: 90, 三分: 120, 对冲: 180 };
const dayOf = (v)=>`${v || ''}`.split(' ')[0];
// 「2005-01-05 02:45:34」:完整档原样到秒
const exactOf = (v)=>{ const s = `${v || ''}`.trim(); return s === '-' ? '' : s; };
// 版面上日期与钟点不拆行(用不断行的空格),文字里照用普通空格
const exact = (make)=>[onPaper(make('\u00a0')), inText(make(' '))];

// 「三分·左（4.09°）」→ 相位、侧、黄经;由相位点反推那颗星的本命黄经(左 = 本命 + 角度,右 = 本命 − 角度)
export function readPoint(v){
	const m = `${v || ''}`.match(/^(\S+?)(?:·(左|右))?（([\d.]+)[°˚]）$/);
	if(!m || TURN[m[1]] === undefined){ return null; }
	const lon = Number(m[3]);
	const turn = TURN[m[1]];
	return { how: m[2] ? `${m[1]}·${m[2]}` : m[1], lon, natal: (lon - (m[2] === '右' ? -turn : turn) + 720) % 360 };
}

export function buildDistributionsDoc(snap, { now, level = 'curated', extra = {} }){
	const seg = snap.has(DIST) ? DIST : snap.titles.find((x)=>/^界推运/.test(x));
	const t = seg ? snap.table(seg) : null;
	if(!t || !t.rows.length){ return null; }
	const full = level === 'full';
	const birth = birthOf(snap, BASE, { now, extra });
	const dist = t.rows.map((r)=>({ name: bodyOf(r[0]).name, sign: canonSign(r[1]), age: Number(r[2]), years: r[3], from: dayOf(r[4]), to: dayOf(r[5]), at: exactOf(r[4]), end: exactOf(r[5]), with: r[6] }));
	const natal = {};
	const part = ((snap.has(PART) && snap.table(PART)) || { rows: [] }).rows.map((r)=>{
		const p = readPoint(r[1]);
		const name = bodyOf(r[0]).name;
		if(p && SEVEN.includes(name) && !natal[name]){ const m = Math.round(p.natal * 60) % 21600; natal[name] = { sign: signOfLon(m / 60), deg: Math.floor((m % 1800) / 60), min: m % 60 }; }
		return { name, how: p ? p.how : r[1], lon: p ? p.lon + sharpLon(extra, name, p.natal) - p.natal : null, age: Number(r[2]), years: r[3], from: dayOf(r[4]), to: dayOf(r[5]), at: exactOf(r[4]), end: exactOf(r[5]) };
	});
	const at = natalOf(extra, natal);
	const years = (v)=>num(`${Math.round(Number(v) * 100) / 100}`);
	const age = (v)=>num(`${Number(Number(v).toFixed(full ? 2 : 1))}`);
	const when = (x, k, gap)=>raw(full ? x[k === 'from' ? 'at' : 'end'].replace(' ', gap) : x[k]);

	const d = currentIndex(dist, now);
	const p = currentIndex(part, now);
	const D = dist[d];
	const P = part[p];
	const FROM = [seg, PART, '当前时点'];
	const bound = (x)=>`${x.sign}界`;
	const nowSec = D || P ? nowSection([
		D ? [{ k: '分配星', v: join([D.name, natalHint(D.name, at(D.name))].filter(Boolean), ' · ') }, { k: '所在界', v: D.sign }, { k: '分配星起止', v: span(D.from, D.to) }] : [],
		P ? [{ k: '伙伴星', v: join([P.name, P.how, natalHint(P.name, at(P.name))].filter(Boolean), ' · ') }, { k: '伙伴星起止', v: span(P.from, P.to) }] : [],
		[{ k: '下一伙伴星', v: part[p + 1] && p >= 0 ? join([part[p + 1].name, part[p + 1].how, raw(part[p + 1].from)], ' · ') : '' }, { k: '下一分配星', v: dist[d + 1] && d >= 0 ? join([dist[d + 1].name, bound(dist[d + 1]), raw(dist[d + 1].from)], ' · ') : '' }],
	], FROM) : null;

	const met = (v)=>(v && v !== '—' ? list(`${v}`.split('、').map((x)=>{ const m = x.match(/^(\S+?)((?:本体|六合|四分|三分|对冲)(?:·[左右])?)$/); return m ? join([bodyOf(m[1]).name, m[2]], ' ') : bodyOf(x).name; })) : '');
	const one = section('jie', 'now', '分配星（界主）', [
		periodBar(dist.map((x)=>({ name: `${x.name}短`, from: x.from, to: x.to })), now),
	].concat(exact((gap)=>periodTable(['分配星', '界', '起始岁', '年数', '起', '止', '期内伙伴星'], dist.map((x)=>[x.name, x.sign, age(x.age), years(x.years), when(x, 'from', gap), when(x, 'to', gap), met(x.with)]), d, { aligns: ['left', 'left', 'right', 'right'] }))), { from: FROM });
	const two = part.length ? section('huoban', 'now', '伙伴星', exact((gap)=>periodTable(['伙伴星', '相位', '相位点', '起始岁', '年数', '起', '止'], part.map((x)=>[x.name, x.how, x.lon === null ? '' : lonCell(x.lon), age(x.age), years(x.years), when(x, 'from', gap), when(x, 'to', gap)]), p, { aligns: ['left', 'left', 'left', 'right', 'right'] })), { from: FROM }) : null;

	const stars = SEVEN.filter((n)=>at(n));
	const seven = stars.length ? section('benming', 'chart', '七星本命', trimTable(table(['星'].concat(NATAL_HEADS), stars.map((n)=>[n].concat(natalCells(n, at(n)))), { aligns: ['left'].concat(NATAL_ALIGNS) })), { from: [PART] }) : null;

	// 换界、换伙伴都算换段:按日期合成一条线
	const cuts = dist.map((x)=>x.from).concat(part.map((x)=>x.from), part.length ? [part[part.length - 1].to] : []).filter((x, i, a)=>x && a.indexOf(x) === i).map((x)=>({ from: x }));
	const inside = (l, x)=>l.find((r)=>r.at && key(x) >= key(r.from) && key(x) < key(r.to));
	const key = (v)=>momentKey(v) || 0;
	const end = dist[dist.length - 1].to;
	const segs = cuts.sort((x, y)=>key(x.from) - key(y.from)).filter((x)=>key(x.from) < key(end)).map((x)=>({ from: x.from, d: inside(dist, x.from), p: inside(part, x.from) })).filter((x)=>x.d);
	const c = currentIndex(segs.map((x, i)=>({ from: x.from, to: segs[i + 1] ? segs[i + 1].from : end })), now);
	const pick = full || c < 0 ? segs : segs.slice(Math.max(0, c - 2), c + 7);
	const ageAt = (from)=>{ const hit = dist.find((x)=>x.from === from) || part.find((x)=>x.from === from); if(hit){ return hit.age; } const gone = part.find((x)=>x.to === from); return gone ? gone.age + Number(gone.years) : null; };
	const row = (x)=>{ const cells = [raw(x.from), ageAt(x.from) === null ? '' : age(ageAt(x.from)), x.d.name, x.d.sign, x.p ? x.p.name : '', x.p ? x.p.how : '']; return x === segs[c] ? cells.map((v)=>(isBlankCell(v) ? '' : strong(v))) : cells; };
	const both = part.length ? section('jiaozhi', full ? 'timeline' : 'now', full ? '分配星与伙伴星逐段' : '此刻前后各段', lit(trimTable(table(['起', '起始岁', '分配星', '界', '伙伴星', '相位'], pick.map(row), { aligns: ['left', 'right'] }))), { from: FROM }) : null;

	const head = snap.lines(seg).find((l)=>/发放点=/.test(l)) || '';
	const set = pairsOf(head, ['发放点', '时间算法', '年长', '年限']);
	const lon = head.match(/黄经 ([\d.]+)[°˚]/);
	const rules = ruleSection([
		{ k: '发放点', v: join([set['发放点'] || '', lon ? lonCell(Number(lon[1])) : ''].filter(Boolean), ' · ') }, { k: '时间算法', v: set['时间算法'] }, { k: '年长', v: set['年长'] }, { k: '推算年限', v: `${set['年限'] || ''}`.replace(/（.*$/, '').trim() },
		{ k: '左、右', v: '左为顺黄道一侧（本命黄经加角度），右为逆黄道一侧（减角度）。' },
	], methodItems(snap, { names: { 1: '时间与伙伴' } }), birth, [seg, '方法说明'].concat(BASE), { full });

	return {
		key: 'distributions', tech: '界推运', title: '界推运',
		head: birth.head.concat(birth.full !== null ? [{ k: '周岁', v: num(birth.full) }] : []),
		sections: [nowSec, full ? null : both, two, one, seven, full ? both : null, rules].filter(Boolean),
		from: BASE,
	};
}
