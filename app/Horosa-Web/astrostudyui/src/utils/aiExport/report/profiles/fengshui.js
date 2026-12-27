// 风水 · 导出文档。纳气盘 / 八卦阳宅:户型图旁边一张八方表(这一方是什么、放了什么、合不合);理气各派:读成八方表、要点与口径。
import { raw, list, join, strong, table, kvs, bullets, para, section, trimTable, isBlankCell } from '../cells';
import { PALACE_FAMILY } from '../../../../components/fengshui/naqiRules';
import { SECTORS, WIND_NUMS } from '../../../../components/fengshui/engine/constants';
import { restSections } from './kit';
import { word } from './almanacKit';
import { SIDE_OF, guaOf, sideCell, schoolOf, readSchool, palaceTable } from './fengshuiSchools';

const INFO = '起盘信息';
const good = (v)=>strong({ k: 'text', v, el: '木' });
const bad = (v)=>strong({ k: 'text', v, el: '火' });
const LUCK = { 吉: good, 平: (v)=>strong(v), 慎: bad };
const kindOf = (v)=>(/气位/.test(v) ? '气位' : /水位/.test(v) ? '水位' : '');
const other = (k)=>(k === '气位' ? '水位' : k === '水位' ? '气位' : '');

// 起盘信息两行里横排着好几项
function infoOf(snap){
	const o = {};
	snap.lines(INFO).forEach((l)=>l.split(/\s{2,}|　+/).forEach((x)=>{ const m = x.match(/^(.+?)：(.+)$/); if(m && o[m[1]] === undefined){ o[m[1]] = m[2].trim(); } }));
	return o;
}
// 生成时间写到分;旧存档里按本机地区写法记的也认得
function stamp(v){
	const pad = (x)=>`${x}`.padStart(2, '0');
	const a = `${v || ''}`.match(/^(-?\d{4,})[/-](\d+)[/-](\d+)[,\s]+(\d+):(\d+)/);
	if(a){ return `${a[1]}-${pad(a[2])}-${pad(a[3])} ${pad(a[4])}:${a[5]}`; }
	const b = `${v || ''}`.match(/^(\d+)\/(\d+)\/(\d{4}),?\s+(\d+):(\d+)(?::\d+)?\s*([AP])M$/i);
	return b ? `${b[3]}-${pad(b[1])}-${pad(b[2])} ${pad(b[4] % 12 + (/p/i.test(b[6]) ? 12 : 0))}:${b[5]}` : v || '';
}
const angle = (v)=>(!v || v === '--' ? '未量' : raw(v));
const headOf = (o, more)=>[
	{ k: '单元门角度', v: angle(o['单元门角度']) }, { k: '入户门角度', v: angle(o['入户门角度']) },
	...more, { k: '盘旋转', v: raw(o['盘旋转'] || '') }, { k: '盘面样式', v: o['盘面样式'] === '绘制盘' ? '' : o['盘面样式'] || '' }, { k: '排盘时刻', v: raw(stamp(o['生成时间'])) },
].filter((x)=>!isBlankCell(x.v));

// 每件东西摆在哪一方、合不合、为什么不合
function readMarks(snap){
	const want = {};
	snap.lines('冲突清单').forEach((l)=>{ const m = l.match(/^(.+?)：.+（期望 (.位)）$/); if(m){ want[m[1]] = m[2]; } });
	const rows = ((snap.table('标记判定') || {}).rows || []).map((r)=>r.slice(-3));
	// 旧快照是「1. 大门：3·震·气位（位置合适）」一行一件
	const lines = rows.length ? rows : snap.lines('标记判定').map((l)=>l.match(/^\d+\. (.+?)：(.+?)（(.+?)）$/)).filter(Boolean).map((m)=>m.slice(1, 4));
	return lines.map(([name, pos, state])=>({ name, gua: /中宫/.test(pos) ? '中' : guaOf(pos), kind: kindOf(pos), state: /未定位/.test(pos) ? '未定位' : state, want: want[name] || '' }));
}
const markCell = (m)=>(m.state === '位置冲突' ? bad(m.name) : m.state === '位置合适' ? strong(m.name) : m.name);

function naqiDoc(snap){
	const info = infoOf(snap);
	const marks = readMarks(snap);
	const later = /^2044/.test(info['运期'] || '');
	const score = (snap.lines('吉凶评分')[0] || '').match(/综合 (\d+) 分（(.)）/) || [];
	const count = (snap.lines('标记判定')[0] || '').match(/\d+/g) || [];
	const harm = {};
	const house = [];
	((snap.table('破局危害') || {}).rows || []).forEach((r)=>{ if(guaOf(r[1])){ harm[r[0] + guaOf(r[1])] = r; }else{ house.push(r); } });
	const at = (g)=>marks.filter((m)=>m.gua === g);
	const eight = SECTORS.map((s)=>{
		const g = guaOf(s.name);
		const kind = WIND_NUMS.has(s.num) !== later ? '气位' : '水位';
		const l = at(g);
		const off = l.filter((m)=>m.state === '位置冲突');
		return [word(SIDE_OF[g]), g, raw(s.num), { k: 'text', v: kind, el: kind === '气位' ? '火' : '水' }, word(PALACE_FAMILY[s.num]), list(l.map(markCell)), off.length ? bad('冲突') : l.some((m)=>m.state === '位置合适') ? good('合适') : ''];
	});
	const loose = marks.filter((m)=>!SIDE_OF[m.gua]);
	const wrong = marks.filter((m)=>m.state === '位置冲突' && SIDE_OF[m.gua]);
	const affect = (v)=>{ const m = `${v || ''}`.match(/^(.+?)（尤不利(.+?)）$/); return m ? [m[1], m[2]] : [v || '', '']; };
	const conflicts = wrong.map((m)=>{ const h = harm[m.name + m.gua] || []; const [a, who] = affect(h[3]); return [strong(m.name), sideCell(m.gua), m.kind, m.want || other(m.kind), h[2] ? bad(h[2]) : '', a, who]; })
		.concat(house.map((r)=>['', '', '', '', bad(r[0]), r[3] || '', '']));
	const dt = (snap.lines('龙虎灶台')[0] || '').match(/^(..直|..行|.+?)·(.+)$/);
	const hint = dt ? '' : snap.lines('龙虎灶台')[0] || '';
	const probe = (snap.lines('移动盘')[0] || '').match(/^(.+?)为太极：(.*)$/);
	const put = (snap.lines('纳气建议').join('') || '').match(/^气位建议放置：(.+?)等。水位建议放置：(.+?)等。?$/);
	const advice = snap.lines('缓解建议').concat(snap.lines('建议汇总'));
	const used = [INFO, '标记判定', '冲突清单', '未定位标注', '破局危害', '龙虎灶台', '移动盘', '吉凶评分', '缓解建议', '使用要点', '建议汇总', '纳气建议'];
	return {
		title: '风水·纳气盘',
		head: headOf(info, [
			// 标题右边只写值,所以写成不看名目也懂的话;一件都没放时的 100 分不算断语
			{ k: '综合评分', top: true, v: !marks.length ? '尚未放标记' : score[1] ? join([strong({ k: 'text', v: `${score[1]}分` }), (LUCK[score[2]] || strong)(score[2])], ' · ') : '' },
			{ k: '运期', v: raw(info['运期'] || '') },
		]),
		sections: [
			section('bafang', 'chart', '八方', trimTable(table(['方位', '卦', '数', '气水', '家人', '所放', '判定'], eight)), { from: ['标记判定'], lead: true }),
			section('panding', 'chart', marks.length ? '判定' : '宜放之物', kvs([
				{ k: '气位', v: marks.length ? { k: 'text', v: `正确 ${count[0]}·冲突 ${count[1]}` } : '' }, { k: '水位', v: marks.length ? { k: 'text', v: `正确 ${count[2]}·冲突 ${count[3]}` } : '' },
				{ k: '盘心（不计）', v: list(loose.filter((m)=>m.gua === '中').map((m)=>m.name)) }, { k: '未定位', v: list(loose.filter((m)=>m.gua !== '中').map((m)=>m.name)) },
				{ k: '气位宜放', v: put ? list(put[1].split('、')) : '' }, { k: '水位宜放', v: put ? list(put[2].split('、')) : '' },
			].concat(put ? [] : snap.lines('纳气建议').map((v)=>({ k: '建议', v })))), { from: ['标记判定', '未定位标注', '纳气建议'] }),
			conflicts.length ? section('chongtu', 'pattern', '冲突与危害', trimTable(table(['标记', '现在', '现为', '应在', '破局', '影响', '尤不利'], conflicts)), { from: ['冲突清单', '破局危害'] }) : null,
			section('longhu', 'pattern', '龙虎灶台', kvs(dt ? [{ k: '水槽与灶口', v: strong(dt[1]) }, { k: '断', v: dt[2] }] : [{ k: '待补', v: hint }]), { from: ['龙虎灶台'] }),
			probe ? section('yidong', 'pattern', '移动盘', [kvs([{ k: '太极', v: probe[1] }]), table(['标记', '方位', '气水'], probe[2].split('；').map((x)=>x.match(/^(.+?)在(.+?)(?:·(.位))?$/)).filter(Boolean).map((m)=>[m[1], guaOf(m[2]) ? sideCell(m[2]) : m[2], m[3] || '']))], { from: ['移动盘'] }) : null,
			section('jianyi', 'pattern', '调整建议', bullets(advice), { from: ['缓解建议', '建议汇总'] }),
			section('koujing', 'glossary', '量法', bullets(snap.lines('使用要点')), { from: ['使用要点'], level: 'full' }),
		],
		used,
	};
}

// 八卦阳宅:一方一行,谁住、成什么卦、灶厕厅门落在哪
function baguaDoc(snap){
	const info = infoOf(snap);
	const seats = snap.lines('八卦定位').map((l)=>l.match(/^(东北|东南|西南|西北|东|南|西|北)(.)（(.+)）$/)).filter(Boolean).map((m)=>({ side: m[1], gua: m[2], family: m[3] }));
	const people = [];
	const lost = [];
	snap.lines('成员卦象').forEach((l)=>{
		const m = l.match(/^(.+?)·居(东北|东南|西南|西北|东|南|西|北)·(.+?)(（名位相同.*?）)?：(.*)$/);
		if(m){ people.push({ who: m[1], side: m[2], hex: m[3], same: !!m[4], text: m[5] }); return; }
		const n = l.match(/^(.+?)（(.)）(?:·居(.+?))?：(.+)$/);
		if(n){ lost.push({ who: n[1], v: n[4] }); }
	});
	const none = !people.length && !lost.length;
	const time = {};
	snap.lines('应期成格').forEach((l)=>{ const m = l.match(/^(.+?)·(.+?)：(\d.+?~\d+[^·，]*)(?:·(偏快|偏缓))?(?:，排位(.+?)约 (\d+) 年)?$/); if(m){ time[`${m[1]}·${m[2]}`] = m; } });
	const advice = {};
	snap.lines('改运建议').forEach((l)=>{ const m = l.match(/^(.+?)·(.+?)：(.+)$/); if(m){ advice[`${m[1]}·${m[2]}`] = m[3]; } });
	const shape = snap.lines('四类象格局').map((l)=>{ const m = l.match(/^(.+?)落于(.)（(.+?)位）(.*)$/); return m ? { name: m[1].replace(/（灶）$/, '灶'), gua: m[2], text: l } : { name: (l.split('：')[0] || ''), gua: '', text: l.split('：')[1] || l }; });
	const rows = seats.map((s)=>[s.side, s.gua, s.family, list(people.filter((p)=>p.side === s.side).map((p)=>strong(p.who))), list(people.filter((p)=>p.side === s.side).map((p)=>p.hex)), list(shape.filter((x)=>x.gua === s.gua).map((x)=>x.name))]);
	return {
		title: '风水·八卦阳宅',
		head: headOf(info, [{ k: '正北角度', v: raw(snap.kv('八卦定位', '正北角度')) }]),
		sections: [
			section('dingwei', 'chart', '八方', trimTable(table(['方位', '卦', '家人位', '所住', '得卦', '格局'], rows)), { from: ['八卦定位'], lead: true }),
			section('chengyuan', 'chart', '成员卦象', none ? para('尚未放成员') : [
				trimTable(table(['成员', '居', '得卦', '名位', '应期', '迟速', '排位'], people.map((p)=>{ const t = time[`${p.who}·${p.hex}`] || []; return [strong(p.who), p.side, strong(p.hex), p.same ? '相同' : '', { k: 'text', v: t[3] || '' }, t[4] || '', t[5] ? { k: 'text', v: `${t[5]}约 ${t[6]} 年` } : '']; }).concat(lost.map((x)=>[x.who, x.v, '', '', '', '', ''])))),
			], { from: ['成员卦象', '应期成格'] }),
			section('xiang', 'pattern', '卦象与改运', people.reduce((o, p)=>o.concat([
				kvs([{ k: join([p.who, p.hex], ' · '), v: p.text }, { k: '改运', v: advice[`${p.who}·${p.hex}`] || '' }]),
			]), []), { from: ['成员卦象', '改运建议'] }),
			section('geju', 'pattern', '四类象格局', kvs(shape.map((x)=>({ k: x.name, v: x.text }))), { from: ['四类象格局'] }),
		],
		used: [INFO, '八卦定位', '成员卦象', '四类象格局', '应期成格', '改运建议'],
	};
}

// 理气一派:题头几项 → 八方 → 逐项的表 → 要点 → 口径
function schoolSections(title, o, alone){
	const table8 = palaceTable(o);
	const name = (t)=>(alone ? t : { k: 'join', v: [title, t], sep: ' · ' });
	return [
		table8 ? section(`${title}_8`, 'chart', name('八方'), table8, { from: [title], lead: alone }) : null,
		...o.tables.map((t, i)=>section(`${title}_t${i}`, 'chart', name(t.title), t.block, { from: [title], ...(alone && !table8 && !i ? { lead: true } : {}) })),
		section(`${title}_f`, 'chart', name('要点'), kvs(o.facts), { from: [title], ...(alone && !table8 && !o.tables.length ? { lead: true } : {}) }),
		section(`${title}_n`, 'glossary', name('口径'), [kvs(o.notes.filter((x)=>x.k)), bullets(o.notes.filter((x)=>!x.k).map((x)=>x.v))], { from: [title], level: 'full' }),
	];
}

export function buildFengshuiDoc(snap){
	const plan = snap.has('标记判定') ? naqiDoc(snap) : snap.has('八卦定位') ? baguaDoc(snap) : null;
	const schools = snap.titles.filter(schoolOf);
	if(!plan && !schools.length){ return null; }
	const read = schools.map((t)=>({ title: `风水·${schoolOf(t)}`, from: t, o: readSchool(t, snap.lines(t)) }));
	const alone = !plan && read.length === 1;
	const sections = (plan ? plan.sections : []).concat(...read.map((r)=>schoolSections(r.title, r.o, alone).map((s)=>(s ? { ...s, from: [r.from] } : s))));
	return {
		key: 'fengshui', tech: 'fengshui', title: plan ? plan.title : read[0].title, termNotes: true,
		head: plan ? plan.head : read[0].o.heads,
		sections: sections.concat(restSections(snap, (plan ? plan.used : []).concat(schools))).filter(Boolean),
	};
}
