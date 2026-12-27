// 黄道星释 · 导出文档。此刻各级 → 一级期 → 当前一级期的二级期 → 当前二级期的三级期 → 其余一级期的二级期 → 规则。
// 快照默认只列一级期,往下各级按软件同一套算法接着排;排出来的日期与快照对不上就只用快照里有的。
import { raw, num, join, list, strong, note, onPaper, section, table } from '../cells';
import { periodBar } from './kit';
import { SIGNS, SIGN_LORD, signIndex } from '../natalFacts';
import { civilWallMsOfStr, civilDateStrOfMs } from '../../../dateStrSafe';
import { birthOf, ageSpan, ageCell, sinceBirth, currentIndex, natalOf, natalCells, natalHint, NATAL_HEADS, NATAL_ALIGNS, periodTable, nowSection, span, subGrid, methodItems, ruleSection } from './timelordKit';

const DAY = 86400000;
const BASE = ['起盘信息', '星盘信息'];
// 一年 360 日、一月 30 日,再往下各除以 12
const SIGN_YEARS = [15, 8, 20, 25, 19, 20, 8, 15, 12, 27, 30, 12];
const UNIT = [360, 30, 2.5, 2.5 / 12];
const CENTURY = 36524.21904;

// 一期之下的子期:从本座起逐座;转满十二座本该回到起始座时跳到对座(只一次);末一段截到上一级期满
export function releaseSubs(p){
	const out = [];
	let at = 0;
	let i = p.sign;
	let loosed = false;
	while(at < p.days - 1e-6 && out.length < 60){
		const days = UNIT[p.level] * SIGN_YEARS[i];
		const cut = at + days > p.days + 1e-6;
		out.push({ level: p.level + 1, no: out.length + 1, sign: i, start: p.start + at, days: cut ? p.days - at : days, lb: loosed && !out.some((x)=>x.lb), cut });
		at += days;
		i = (i + 1) % 12;
		if(i === p.sign && !loosed){ i = (i + 6) % 12; loosed = true; }
	}
	return out;
}
export function releaseTop(sign){
	const out = [];
	let at = 0;
	for(let i = sign; at < CENTURY; i = (i + 1) % 12){
		const days = UNIT[0] * SIGN_YEARS[i];
		out.push({ level: 1, no: out.length + 1, sign: i, start: at, days, lb: false, cut: false });
		at += days;
	}
	return out;
}
const LINE = /^L([1-4])-(\d+)：(\S+?)-(-?\d{1,6}-\d{1,2}-\d{1,2})(-LB)?(-截)?(?:（福点第(\d+)座）)?$/;
// 段名「基于福点推运」读进来会归成「基于X点推运」,起算点的名字先抄进段里
export const readReleaseText = (text)=>`${text || ''}`.replace(/^[ \t]*\[基于(.+?)推运\][ \t]*$/gm, (all, point)=>`${all}\n起算点：${point}`);
export function readRelease(snap){
	const title = snap.titles.find((t)=>/^基于.+推运$/.test(t));
	const rows = title ? snap.lines(title).map((l)=>`${l}`.trim().match(LINE)).filter(Boolean).map((m)=>({ level: Number(m[1]), no: Number(m[2]), sign: signIndex(m[3]), from: m[4], lb: !!m[5], cut: !!m[6], place: Number(m[7] || 0) })).filter((r)=>r.sign >= 0) : [];
	const point = title ? snap.kv(title, '起算点') || '' : '';
	// 福点在哪一座:由「福点第几座」反推;从福点起算而快照没标的,起始座就是
	const mark = rows.find((r)=>r.place) || (point === '福点' ? rows.filter((r)=>r.level === 1).map((r)=>({ sign: r.sign, place: (r.no - 1) % 12 + 1 }))[0] : null);
	return { title, point, rows, fortune: mark ? (mark.sign - (mark.place - 1) + 24) % 12 : -1 };
}

export function buildZodialreleaseDoc(snap, { now, level = 'curated', extra = {} }){
	const z = readRelease(snap);
	const first = z.rows.find((r)=>r.level === 1);
	if(!first){ return null; }
	const full = level === 'full';
	const birth = birthOf(snap, BASE, { now, extra });
	const base = civilWallMsOfStr(birth.text);
	// 正落在零点的,软件记前一天:往回让半秒
	const dayOf = (n)=>civilDateStrOfMs(base + n * DAY - (n ? 500 : 0));
	const dated = (l)=>l.map((p)=>({ ...p, from: dayOf(p.start), to: dayOf(p.start + p.days) }));
	const at = natalOf(extra);
	const lordOf = (p)=>SIGN_LORD[p.sign];

	// 从快照的第一条反推起始座,整棵期表与快照逐行对过才用
	let tops = Number.isFinite(base) ? dated(releaseTop((first.sign - (first.no - 1) % 12 + 12) % 12)) : [];
	const picked = [];   // 用户在页面上选的那一支
	let same = tops.length > 0;
	let kids = tops;
	z.rows.forEach((r, i)=>{
		const hit = kids[r.no - 1];
		if(!hit || hit.sign !== r.sign || hit.from !== r.from){ same = false; return; }
		const next = z.rows[i + 1];
		if(same && next && next.level === r.level + 1){ picked.push(hit); kids = dated(releaseSubs(hit)); }
	});
	const own = z.rows.filter((r)=>r.level === 1);
	if(!same){ tops = own.map((r, i)=>({ ...r, to: own[i + 1] ? own[i + 1].from : '' })); }
	const subs = (p)=>(same && p ? dated(releaseSubs(p)) : []);

	const c1 = currentIndex(tops, now);
	const p1 = tops[c1];
	const l2 = subs(p1);
	const c2 = currentIndex(l2, now);
	const p2 = l2[c2];
	const l3 = subs(p2);
	const c3 = currentIndex(l3, now);
	const p3 = l3[c3];
	const l4 = subs(p3);
	const c4 = currentIndex(l4, now);

	// 离福点第几座;四正为高峰,第 10 座最显
	const placeNo = (p)=>(z.fortune < 0 ? 0 : (p.sign - z.fortune + 12) % 12 + 1);
	const peak = (p)=>[1, 4, 7, 10].includes(placeNo(p));
	const placeCell = (p)=>(placeNo(p) ? num(placeNo(p)) : '');
	const marks = (p)=>list([peak(p) ? (placeNo(p) === 10 ? '高峰（最显）' : '高峰') : '', p.lb ? '解结' : '', p.cut ? '截短' : '']);
	const signShort = (p)=>`${SIGNS[p.sign]}座`;
	const cell = (p)=>{ const c = join([signShort(p), raw(p.from), p.lb ? raw('LB') : ''], ' '); return peak(p) ? strong(c) : c; };
	const who = (p)=>{ const h = natalHint(lordOf(p), at(lordOf(p))); return join([SIGNS[p.sign], join(['期主', lordOf(p)], ' '), h], ' · '); };
	const FROM = [z.title, '当前时点'];

	const HEAD = ['座', '期主', '福点起'].concat(NATAL_HEADS);
	const nat = (p)=>[SIGNS[p.sign], lordOf(p), placeCell(p)].concat(natalCells(lordOf(p), at(lordOf(p))));
	const ALIGN = ['left', 'left', 'right'].concat(NATAL_ALIGNS);
	// variant 不折栏:列多,折成两栏时座名会从中间断开
	const levelTable = (l, cur, unit, size)=>periodTable(['序'].concat(HEAD, unit, '起', '止', '标记'), l.map((p)=>[num(p.no)].concat(nat(p), size(p), raw(p.from), raw(p.to), marks(p))), cur, { aligns: ['left'].concat(ALIGN, 'right', 'left', 'left', 'left'), variant: 'one' });
	const days = (p)=>num(Math.round(p.days * 10) / 10);

	const nextPeak = l2.slice(c2 + 1).find((p)=>placeNo(p) === 10);
	const nextLoose = l2.slice(c2 + 1).find((p)=>p.lb);
	const soon = (p)=>(p ? join([SIGNS[p.sign], raw(p.from)], ' · ') : '');
	const nowSec = p1 ? nowSection([
		[{ k: '一级期', v: who(p1) }, { k: '一级期起止', v: span(p1.from, p1.to) }],
		p2 ? [{ k: '二级期', v: who(p2) }, { k: '二级期起止', v: span(p2.from, p2.to) }] : [],
		p3 ? [{ k: '三级期', v: who(p3) }, { k: '三级期起止', v: span(p3.from, p3.to) }] : [],
		full && l4[c4] ? [{ k: '四级期', v: who(l4[c4]) }, { k: '四级期起止', v: span(l4[c4].from, l4[c4].to) }] : [],
		[{ k: '下一二级期', v: soon(l2[c2 + 1]) }, { k: '下一解结', v: soon(nextLoose) }, { k: '下一第10座', v: soon(nextPeak) }],
	], FROM) : null;

	const one = section('yiji', 'now', '一级期', [
		periodBar(tops.map((p)=>({ name: SIGNS[p.sign], from: p.from, to: p.to })), now),
		periodTable(['序'].concat(HEAD, '年数', '年龄', '起', '止', '标记'), tops.map((p)=>[num(p.no)].concat(nat(p), num(SIGN_YEARS[p.sign]), ageSpan(sinceBirth(birth, p.from), p.to ? sinceBirth(birth, p.to) : NaN), raw(p.from), raw(p.to), marks(p))), c1, { aligns: ['left'].concat(ALIGN, 'right', 'left', 'left', 'left', 'left') }),
	], { from: FROM });
	const two = l2.length ? section('erji', 'now', '当前一级期的二级期', periodTable(['序'].concat(HEAD, '起始岁', '起', '止', '标记'), l2.map((p)=>[num(p.no)].concat(nat(p), ageCell(sinceBirth(birth, p.from)), raw(p.from), raw(p.to), marks(p))), c2, { aligns: ['left'].concat(ALIGN, 'right', 'left', 'left', 'left') }), { from: FROM }) : null;
	const three = l3.length ? section('sanji', 'now', '当前二级期的三级期', levelTable(l3, c3, '天数', days), { from: FROM }) : null;
	const four = full && l4.length ? section('siji', 'timeline', '当前三级期的四级期', levelTable(l4, c4, '天数', days), { level: 'full', from: FROM }) : null;

	const group = (p)=>({ name: SIGNS[p.sign], text: [SIGNS[p.sign], span(p.from, p.to)], rows: subs(p).map((x)=>({ cell: cell(x), text: [] })) });
	const near = same ? tops.filter((p, i)=>i !== c1 && (full || c1 < 0 || Math.abs(i - c1) === 1)) : [];
	const others = section('qiyu', 'timeline', full ? '其余一级期的二级期' : '前后一级期的二级期', subGrid(near.map(group), ['一级期', '起止', '二级期（起日）'], { per: 6, order: true, unit: '序', brief: true }).concat(onPaper(note('加粗的是高峰期；LB 是解结。'))), { from: FROM });
	const deep = full && l2.length ? section('sanjiquan', 'timeline', '当前一级期内其余各二级期的三级期', subGrid(l2.filter((p, i)=>i !== c2).map(group), ['二级期', '起止', '三级期（起日）'], { per: 6, order: true, unit: '序', brief: true }), { level: 'full', from: FROM }) : null;

	// 页面上另选了别的一支来输出:那一支照列
	const leaf = picked[picked.length - 1];
	const known = [p1, p2, p3].filter(Boolean);
	const shown = leaf && (known.some((p)=>p.level === leaf.level && p.start === leaf.start) || leaf.level === 1 || (leaf.level === 2 && p1 && picked[0].start === p1.start));
	const chosen = leaf && !shown && full ? section('suoxuan', 'timeline', '页面上选中的一支', [table(['级', '座', '期主', '起', '止'], picked.map((p)=>[raw(`L${p.level}`), SIGNS[p.sign], lordOf(p), raw(p.from), raw(p.to)])), levelTable(subs(leaf), -1, '天数', days)], { level: 'full', from: FROM }) : null;
	// 对不上时,快照里二级以下的行照原样列
	const kept = !same && z.rows.some((r)=>r.level > 1) ? section('yuanbiao', 'timeline', '各级期', table(['级', '序', '座', '期主', '起', '标记'], z.rows.filter((r)=>r.level > 1).map((r)=>[raw(`L${r.level}`), num(r.no), SIGNS[r.sign], SIGN_LORD[r.sign], raw(r.from), marks(r)])), { from: FROM }) : null;

	const rules = ruleSection([
		{ k: '起算点', v: z.point },
		z.fortune >= 0 ? { k: '福点起', v: '从福点所在座数到该座是第几座；第 1、4、7、10 座为高峰期，第 10 座最显。' } : null,
		{ k: '各座年数', v: list(SIGNS.map((s, i)=>join([s, num(SIGN_YEARS[i])], ' '))) },
	].filter(Boolean), methodItems(snap), birth, ['方法说明'].concat(BASE, FROM), { full: true });

	return {
		key: 'zodialrelease', tech: '黄道星释', title: '黄道星释',
		head: birth.head.concat([{ k: '起算点', v: z.point }], birth.full !== null ? [{ k: '周岁', v: num(birth.full) }] : []),
		sections: [nowSec, one, two, three, four, kept, others, deep, chosen, rules].filter(Boolean),
		from: BASE.concat(FROM),
	};
}
