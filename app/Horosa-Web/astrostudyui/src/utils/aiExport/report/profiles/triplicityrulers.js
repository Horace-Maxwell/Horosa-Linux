// 三分主星推运 · 导出文档。此刻在哪一段 → 各阶段主星 → 十二宫三分主星象征 → 规则。
import { raw, num, join, list, section, table, trimTable } from '../cells';
import { periodBar } from './kit';
import { bodyOf } from '../natalFacts';
import { parseYmd, nowParts, isBefore } from '../nowInfo';
import { birthOf, natalOf, natalCells, periodTable, nowSection, span, methodItems, ruleSection } from './timelordKit';

const BASE = ['起盘信息'];
const SEG = '三分主星推运';
const MINOR = { 太阳: 19, 月亮: 25, 水星: 20, 金星: 8, 火星: 15, 木星: 12, 土星: 30 };

export function buildTriplicityDoc(snap, { now, level = 'curated', extra = {} }){
	const t = snap.table(SEG);
	if(!t || !t.rows.length){ return null; }
	const birth = birthOf(snap, BASE, { now, extra });
	const at = natalOf(extra);
	const day = nowParts(now);
	const rows = t.rows.map((r)=>{
		const age = `${r[2] || ''}`.match(/(\d+)\D+(\d+)/);
		const date = `${r[3] || ''}`.split('~').map((x)=>x.trim());
		const place = `${r[4] || ''}`.match(/^第(\d+)宫(?:·(\S+?))?(?:·(\S+))?$/);
		const name = bodyOf(r[1]).name;
		const from = parseYmd(date[0]);
		const to = parseYmd(date[1]);
		return { role: r[0], name, a: age ? age[1] : '', b: age ? age[2] : '', from: from ? date[0] : '', to: to ? date[1] : '', house: place ? place[1] : '', kind: place ? place[2] || '' : '', power: place ? place[3] || '' : '', state: `${r[5] || ''}`.split('/').map((x)=>(x === '平' ? '无尊贵' : x)), on: !!from && !!to && !isBefore(day, from) && isBefore(day, to) };
	});
	const live = rows.filter((r)=>r.on);
	const FROM = [SEG, '当前时点'];
	const condition = (r)=>join([r.house ? { k: 'house', v: r.house } : '', r.kind, r.power].concat(r.state).filter(Boolean), ' · ');
	const nowSec = live.length ? nowSection(live.map((r)=>[{ k: r.role, v: join([r.name, condition(r)], ' · ') }, { k: '年龄段', v: num(`${r.a}–${r.b}`) }, { k: '起止', v: span(r.from, r.to) }]).concat((()=>{
		const next = rows.find((r)=>r.from && isBefore(day, parseYmd(r.from)));
		return [[{ k: '下一阶段', v: next ? join([next.role, next.name, raw(next.from)], ' · ') : '' }]];
	})()), FROM) : null;

	// 贯穿全程的协作主星与前两段重叠,不上横轴
	const line = rows.filter((r, i)=>!rows.some((x, k)=>k < i && x.to && r.from && isBefore(parseYmd(r.from), parseYmd(x.to))));
	const cur = rows.findIndex((r)=>r.on);
	const table1 = periodTable(['阶段', '主星', '本命位置', '宫', '宫性', '强弱', '状态', '年龄段', '起', '止', '小年'], rows.map((r)=>[r.role, r.name, natalCells(r.name, at(r.name))[0], num(r.house), r.kind, r.power, list(r.state), num(`${r.a}–${r.b}`), raw(r.from), raw(r.to), num(MINOR[r.name] || '')]), live.length === 1 ? cur : -1, { aligns: ['left', 'left', 'left', 'right', 'left', 'left', 'left', 'left', 'left', 'left', 'right'] });
	const main = section('jieduan', 'now', '各阶段主星', [periodBar(line.map((r)=>({ name: r.name, from: r.from, to: r.to })), now), table1], { from: FROM });

	const sig = snap.lines(SEG).map((l)=>{
		const m = l.match(/^(\d+)宫：(一主：.+)$/);
		if(!m){ return null; }
		const v = {};
		m[2].split('；').forEach((x)=>{ const k = x.match(/^([一二三]主)：(.+)$/); if(k){ v[k[1]] = k[2]; } });
		return [num(m[1]), v['一主'] || '', v['二主'] || '', v['三主'] || ''];
	}).filter(Boolean);
	const houses = level === 'full' && sig.length ? section('xiangzheng', 'glossary', '十二宫三分主星象征', trimTable(table(['宫', '一主', '二主', '三主'], sig, { aligns: ['left'] })), { level: 'full', from: [SEG] }) : null;

	// 「昼生盘，区间光体=日（金牛），三分体系＝…，…（三分（0–25 / 25–50 / 50–75））。」
	const first = snap.lines(SEG).find((l)=>/区间光体[=＝]/.test(l)) || '';
	const light = first.match(/区间光体[=＝](\S+?)（(\S+?)）/);
	const system = first.match(/三分体系[=＝](.+?)，三分主星/);
	const division = first.match(/主导人生各阶段（(.+)）。?$/);
	const note = snap.lines(SEG).find((l)=>/^注：/.test(l));
	const rules = ruleSection([
		{ k: '得时光体', v: light ? join([bodyOf(light[1]).name, light[2]], ' · ') : '' }, { k: '三分体系', v: system ? system[1] : '' }, { k: '分段', v: division ? division[1] : '' },
		{ k: '强弱', v: note ? note.replace(/^注：/, '') : '' },
	], methodItems(snap), birth, [SEG, '方法说明'].concat(BASE), { full: true });

	return {
		key: 'triplicityrulers', tech: '三分主星', title: '三分主星',
		head: birth.head.concat(birth.full !== null ? [{ k: '周岁', v: num(birth.full) }] : []),
		sections: [nowSec, main, houses, rules].filter(Boolean),
		from: BASE,
	};
}
