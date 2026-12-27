// 演进推运 · 导出文档。先给目标时刻的弧与速率、天顶与上升此刻前后过本命点,再是演进位、相位;完整档接前后二十年逐次。
import { raw, num, table, kvs, section, inText, onPaper } from '../cells';
import { orbText } from '../natalFacts';
import { nowParts, minutePart } from '../nowInfo';
import { readBirth, dayAt, ageNow, starOf, signDeg, sharpDeg, signLon, stamp, aroundTable, datedTable, inSpan } from './directionsKit';

const DEG = { 合: 0, 六合: 60, 刑: 90, 拱: 120, 冲: 180 };
const NAME = { 合: '合相' };
const aspect = (v)=>NAME[v] || v;
const arcBetween = (a, b)=>((a - b) % 360 + 540) % 360 - 180;

export function buildNeromanDoc(snap, { now, level = 'curated', extra = {} }){
	const fullDoc = level === 'full';
	const pos = snap.table('演进位置');
	if(!pos || !pos.rows.length){ return null; }
	const birth = readBirth(snap, extra);
	const set = {};
	snap.kvs('演进推运').forEach((it)=>{ set[it.k] = it.v; });
	const target = stamp(set['目标时刻']);
	const formula = `${set['演进弧'] || ''}`.match(/([\d.]+)\s*[×x*]\s*ln\(1\s*\+\s*年龄\s*[⁄/]\s*([\d.]+)\)/);
	const arc = `${set['演进弧'] || ''}`.match(/^-?[\d.]+/);
	const years = `${set['年龄'] || ''}`.match(/-?[\d.]+/);
	const rate = formula && years ? Number(formula[1]) / (Number(formula[2]) + Number(years[0])) : null;

	// ── 天顶、上升过本命点
	const EVENT = '天顶与上升过本命点';
	const events = ((snap.table(EVENT) || {}).rows || []).map((r)=>{ const at = stamp(r[1]); return at ? { ...at, age: r[0], p: starOf(r[2]).name, how: aspect(r[3]), n: starOf(r[4]).name } : null; }).filter(Boolean);
	const nowT = nowParts(now);
	const here = { t: nowT, day: dayAt(nowT) };
	const live = inSpan(events, here.day);
	const center = live ? { ...here, word: '此刻' } : (target ? { t: target.t, day: target.day, word: '目标时刻' } : null);
	const cike = events.length && center ? section('cike', 'now', live ? '此刻前后：天顶与上升过本命点' : '目标时刻前后：天顶与上升过本命点', aroundTable(events, { ...center, birthDay: birth.day, n: fullDoc ? 3 : 5, headers: ['演进点', '相位', '本命点'], row: (r)=>[r.p, r.how, r.n] }), { from: [EVENT, '当前时点'] }) : null;

	const basis = section('mubiao', 'now', '演进弧', kvs([
		{ k: '目标时刻', v: raw(target ? minutePart(target.date) : set['目标时刻']) }, { k: '年龄', v: years ? num(fullDoc ? years[0] : Number(years[0]).toFixed(2)) : set['年龄'], hint: /回归年/.test(set['年龄'] || '') ? '按回归年' : '' },
		{ k: '演进弧', v: arc ? raw(`${arc[0]}°`) : set['演进弧'] },
		{ k: '去整周后', v: arc && Math.abs(Number(arc[0])) > 360 ? raw(`${(Math.abs(Number(arc[0])) % 360).toFixed(2)}°`) : '' },
		{ k: '每年走弧', v: rate ? raw(`${rate.toFixed(2)}°`) : '' }, { k: '换到赤道', v: set['换到赤道'] },
	]), { from: ['演进推运'], lead: true });

	// ── 位置与相位
	const spots = pos.rows.map((r)=>({ name: starOf(r[0]).name, a: r[1], b: r[2] }));
	const lonOf = (n, k)=>{ const s = spots.find((x)=>x.name === n); return s ? signLon(s[k]) : null; };
	const where = section('weizhi', 'chart', '演进位置', table(['点', '本命', '演进'], spots.map((s)=>[s.name, sharpDeg(extra, s.name, s.a), signDeg(s.b)])), { from: ['演进位置'] });
	// 演进点黄经一直后退:走到相位点之前是入相,过了是离相
	const phase = (p, n, how)=>{
		const a = lonOf(p, 'b');
		const b = lonOf(n, 'a');
		if(a === null || b === null || DEG[how] === undefined){ return ''; }
		const dev = [1, -1].map((s)=>arcBetween(a, b + s * DEG[how])).sort((x, y)=>Math.abs(x) - Math.abs(y))[0];
		return dev > 0 ? '入相' : '离相';
	};
	const ASPECTS = '演进对本命相位';
	const hits = ((snap.table(ASPECTS) || {}).rows || []).filter((r)=>DEG[r[1]] !== undefined);
	const relate = hits.length ? section('xiangwei', 'relation', '演进位对本命的相位', table(['演进点', '相位', '本命点', '误差', '入离'], hits.map((r)=>{ const p = starOf(r[0]).name; const n = starOf(r[2]).name; return [p, aspect(r[1]), n, raw(orbText(r[3])), phase(p, n, r[1])]; }), { aligns: ['left', 'left', 'left', 'right'] }), { from: [ASPECTS] })
		: section('xiangwei', 'relation', '演进位对本命的相位', snap.lines(ASPECTS).filter((l)=>l.trim() && !/^\|/.test(l.trim())).map((l)=>({ type: 'p', text: l.trim() })), { from: [ASPECTS] });

	const all = events.length ? section('zhunian', 'timeline', '天顶与上升过本命点：前后各十年', [
		onPaper(datedTable(events, ['日期', '短·年龄', '短·演进点', '短·相位', '短·本命点'], (r)=>[`短·${r.p}`, `短·${r.how}`, `短·${r.n}`], live ? { ...here, age: birth.day === null ? '' : ((here.day - birth.day) / 365.2422).toFixed(2) } : null)),
		inText(table(['日期', '年龄', '演进点', '相位', '本命点'], events.map((r)=>[raw(r.date), num(r.age), r.p, r.how, r.n]), { aligns: ['left', 'right'] })),
	], { level: 'full', from: [EVENT] }) : null;

	const notes = section('koujing', 'glossary', '计算口径', kvs([
		{ k: '弧与年龄', v: formula ? raw(`${formula[1]} × ln(1 + t ⁄ ${formula[2]})`) : '', hint: formula && formula[2] === '0.75' ? 't 为年龄，0.75 年即孕期' : 't 为年龄' },
		{ k: '走向', v: '各点赤经逐年后退，越老越慢；出生时每年约 364 度。' },
		{ k: '天顶、上升', v: '演进天顶又称 Fatum，演进上升又称 Sensitif；过本命星与四轴的年份为人生节点，天顶约在 2、10、38 岁回到本位。' },
		{ k: '相位', v: '演进星与本命星成相位，为该段主题。' },
		fullDoc ? { k: '换到赤道的两档', v: '「按黄经度数」把点当黄道度数取赤经，减弧后换回黄经，黄纬留本命值；「保留本命赤纬」用真实赤经减弧，赤纬不变，再换回黄经黄纬。上升与天顶两档都按黄经度数。' } : null,
	]), { from: ['方法说明', '演进推运'] });

	const age = ageNow(birth, now);
	return { key: 'neroman', tech: '演进推运', title: '演进推运', head: birth.head.concat(age !== null ? [{ k: '周岁', v: num(age) }] : []), sections: [basis, cike, relate, where, all, notes].filter(Boolean) };
}
