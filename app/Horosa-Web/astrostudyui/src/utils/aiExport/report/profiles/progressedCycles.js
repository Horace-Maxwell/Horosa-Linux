// 周日小限、月相推运、多重回归、产前朔望 · 导出文档。前三门按时间走:此刻在前,近的先看,全程列在后;产前朔望是出生前最近一次朔望的盘。
import { raw, num, list, join, strong, table, section, onPaper, inText, trimTable } from '../cells';
import { SIGNS, SIGN_LORD, MAIN, signIndex, canonSign, fullName, orbText } from '../natalFacts';
import { nowParts, minutePart, dayPart, clockPart } from '../nowInfo';
import { PHASES_8 } from '../../../lunationPhase';
import { datePartOf } from '../../../dateStrSafe';
import { periodBar } from './kit';
import { sharpLon } from '../natalExtra';
import { signDeg, signLon, stamp, dayAt } from './directionsKit';
import { dignityOf } from './timelordKit';
import { natalHead, headOf, notesOf, koujing, nowPart, momentName, lonCellOf, wideEn, AXIS } from './progressionsKit';

const INFO = '起盘信息';
const lordOf = (cell)=>SIGN_LORD[signIndex(cell && cell.s)] || '';
const ageCell = (v)=>(Number.isFinite(v) ? num(v.toFixed(2)) : '');

// 距今:一年以内写天数,再远写年数
const ago = (d)=>{ const n = Math.abs(d); const w = d < 0 ? '前' : '后'; return n < 1 ? '当天' : (n < 366 ? `${Math.round(n)} 天${w}` : `${(n / 365.2422).toFixed(1)} 年${w}`); };

// 口径通栏压在最后,不插到题头旁边
const atFoot = (sec)=>(sec ? { ...sec, blocks: sec.blocks.map((b)=>({ ...b, span: '12' })) } : sec);

// ── 周日小限
export function buildDiurnalProfectionDoc(snap, { now, level = 'curated', extra = {} }){
	const t = snap.table('逐年小限');
	if(!t || !t.rows.length){ return null; }
	const birth = natalHead(snap, extra, now, INFO);
	const target = snap.kv('周日小限', '目标时刻');
	const age = parseFloat(snap.kv('周日小限', '年龄'));
	const points = t.headers.slice(3).map((h)=>(h === '福点(世俗)' ? '福点' : fullName(h)));
	const line = snap.lines('当前小限').join('；');
	const cur = {};
	line.split('；').forEach((x)=>{ const m = x.trim().match(/^(\S+?(?:\(世俗\))?) (\S+ [\d.]+[°˚])$/); if(m){ cur[m[1] === '福点(世俗)' ? '福点' : fullName(m[1])] = m[2]; } });
	const house = Number((line.match(/落本命第 (\d+) 宫/) || [])[1]) || 0;
	const rows = t.rows.map((r)=>({ age: Number(r[0]), at: r[1], house: Number(r[2]), pos: r.slice(3) }));
	const k = rows.findIndex((r)=>r.age === Math.floor(age));
	const here = k >= 0 ? rows[k] : null;
	const next = k >= 0 ? rows[k + 1] : null;
	const asc = cur['上升'] ? signDeg(cur['上升']) : '';
	const mc = cur['中天'] ? signDeg(cur['中天']) : '';
	const FROM = ['周日小限', '当前小限', '逐年小限'];
	const cike = nowPart([
		{ k: '时刻', v: raw(`${target}`.replace(/:00$/, '')) }, { k: '年龄', v: ageCell(age) },
		{ k: '小限上升', v: asc ? join([asc, house ? { k: 'house', v: house } : ''], ' · ') : '' }, { k: '上升主星', v: lordOf(asc) }, { k: '小限中天', v: mc }, { k: '中天主星', v: lordOf(mc) },
		{ k: '下一岁起', v: next ? join([raw(dayPart(next.at)), { k: 'house', v: next.house }], ' · ') : '' },
	], [], FROM.concat('当前时点'), `${momentName(snap, now, target)}的周日小限`);
	const cell = (r, i)=>(r ? signDeg(r.pos[i]) : '');
	const three = section('dangqian', 'chart', '各点的位置', trimTable(table(['点', '当前', '主星', '下一岁起'], points.map((p, i)=>[p, cur[p] ? strong(signDeg(cur[p])) : '', lordOf(signDeg(cur[p])), cell(next, i)]))), { from: ['当前小限', '逐年小限'], lead: true });
	// 版面上一岁一列(英文座名长,每排少放两岁),文字档一岁一行
	const grid = (per)=>{
		const out = [];
		for(let i = 0; i < rows.length; i += per){
			const part = rows.slice(i, i + per);
			const mark = (r, c)=>(r === here ? strong(c) : c);
			out.push(onPaper(table(['年龄'].concat(part.map((r)=>raw(`${r.age}`))), [
				['起'].concat(part.map((r)=>mark(r, raw(dayPart(r.at))))), ['时间'].concat(part.map((r)=>mark(r, raw(clockPart(r.at))))), ['落宫'].concat(part.map((r)=>mark(r, num(r.house)))), ['上升主星'].concat(part.map((r)=>mark(r, lordOf(signDeg(r.pos[0]))))),
			].concat(points.map((p, j)=>[p].concat(part.map((r)=>mark(r, signDeg(r.pos[j])))))), { span: '12' })));
		}
		return out;
	};
	const paper = grid(6);
	paper[0] = { ...paper[0], en: grid(4) };
	const near = level === 'full' || k < 0 ? rows : rows.filter((r, i)=>Math.abs(i - k) <= 3);
	const yearly = section('zhunian', 'timeline', '逐年小限', paper.map((b, i)=>(i ? { ...b, en: [] } : b)).concat(inText(table(['年龄', '起', '落宫', '上升主星'].concat(points), near.map((r)=>[r === here ? strong(num(r.age)) : num(r.age), raw(minutePart(r.at)), num(r.house), lordOf(signDeg(r.pos[0]))].concat(r.pos.map(signDeg))), { aligns: ['right', 'left', 'right'] }))), { from: ['逐年小限'] });
	const rules = koujing(notesOf(snap).filter((it)=>level === 'full' || it.k !== '读法'), birth, ['方法说明', '周日小限', INFO]);
	return { key: 'jayprofection', tech: '周日小限', title: '周日小限', head: headOf(birth), sections: [cike, three, yearly, rules].filter(Boolean) };
}

// ── 月相推运
export function buildLunationDoc(snap, { now, level = 'curated', extra = {} }){
	const T = '月相推运';
	const t = snap.table(T);
	if(!t || !t.rows.length){ return null; }
	const birth = natalHead(snap, extra, now, INFO);
	const short = (v)=>`${v || ''}`.replace(/^.+ · (?=\S+月$)/, '').trim();
	const rows = t.rows.map((r)=>({ age: parseFloat(r[0]), natal: /本命/.test(r[0]), from: r[1], phase: short(r[2]), words: `${r[3] || ''}`.split(' · ').filter(Boolean) }));
	const today = dayAt(nowParts(now));
	const at = rows.map((r)=>(stamp(r.from) || {}).day);
	const k = rows.reduce((a, r, i)=>(at[i] <= today ? i : a), -1);
	const own = snap.lines(T).join('').match(/本命月相=(.+?)（日月差 ([\d.]+)[°˚]）/);
	const cur = `${snap.kv('当前时点', '当前推运月相')}`.match(/^(.+?)（.*日月差 ([\d.]+)[°˚]）$/);
	const age = parseFloat(snap.kv('当前时点', '盘主当前年龄'));
	const here = k >= 0 ? rows[k] : null;
	const next = k >= 0 ? rows[k + 1] : null;
	const len = (i)=>(rows[i + 1] ? rows[i + 1].age - rows[i].age : NaN);
	const cike = nowPart([
		{ k: '推运月相', v: here ? here.phase : (cur ? short(cur[1]) : '') }, { k: '日月差', v: cur ? raw(`${cur[2]}°`) : '' },
		{ k: '本相起', v: here ? join([raw(here.from), `${here.age.toFixed(2)} 岁`], ' · ') : '' }, { k: '年龄', v: ageCell(age) },
		{ k: '下一相', v: next ? join([next.phase, raw(next.from)], ' · ') : '' }, { k: '本命月相', v: own ? join([short(own[1]), raw(`${own[2]}°`)], ' · ') : '' },
		{ k: '要义', v: here ? list(here.words) : '' },
	], [], [T, '当前时点']);
	// 一轮从新月起:版面上八相一行、几轮并列,文字档逐相一行
	const cycles = [];
	rows.forEach((r, i)=>{ const p = PHASES_8.findIndex((x)=>short(x.name) === r.phase); if(!cycles.length || p <= cycles[cycles.length - 1].last){ cycles.push({ by: {}, last: -1 }); } const c = cycles[cycles.length - 1]; c.by[p] = { ...r, i }; c.last = p; });
	const wheel = onPaper(table(['月相', '要义'].concat(cycles.map((c, i)=>`第 ${i + 1} 轮`)), PHASES_8.map((x, p)=>[short(x.name), list((rows.find((r)=>r.phase === short(x.name)) || { words: [] }).words)].concat(cycles.map((c)=>{ const r = c.by[p]; if(!r){ return ''; } return r.i === k ? strong(raw(r.from)) : raw(r.from); }))), { span: '12', ...(cycles.length < 5 ? { widths: [19, 34].concat(cycles.map(()=>47 / cycles.length)) } : {}) }));
	const near = level === 'full' || k < 0 ? rows : rows.slice(Math.max(0, k - 3), k + 6);
	const text = inText(trimTable(table(['起', '年龄', '月相', '历时（年）', '要义'], near.map((r)=>{ const i = rows.indexOf(r); const w = (c)=>(i === k ? strong(c) : c); return [w(raw(r.from)), w(num(r.age.toFixed(2))), w(r.phase), Number.isFinite(len(i)) ? num(len(i).toFixed(2)) : '', list(r.words)]; }), { aligns: ['left', 'right', 'left', 'right'] })));
	const bar = periodBar(rows.map((r)=>({ name: r.phase, from: r.from })), now);
	const main = section('gexiang', 'chart', '一生各相', [bar, wheel, text].filter(Boolean), { from: [T], lead: true });
	const span = section('lishi', 'chart', '各相历时', onPaper({ ...trimTable(table(['起', '年龄', '月相', '历时（年）', '距今'], rows.map((r, i)=>{ const w = (c)=>(i === k ? strong(c) : c); return [w(raw(r.from)), w(num(r.age.toFixed(2))), w(r.phase), Number.isFinite(len(i)) ? num(len(i).toFixed(2)) : '', at[i] !== undefined ? ago(at[i] - today) : '']; }), { aligns: ['left', 'right', 'left', 'right', 'right'] })), span: '12' }), { from: [T] });
	const rules = atFoot(koujing(notesOf(snap).filter((it)=>level === 'full' || it.k !== '读法'), birth, ['方法说明', INFO]));
	return { key: 'lunationphase', tech: '月相推运', title: '月相推运', head: headOf(birth), sections: [cike, main, span, rules].filter(Boolean) };
}

// ── 多重回归:「土星返照（≈29.5 年）：第1回 日期/日期(逆)/日期，…；时刻：第1回 …；本命黄经 295.2°」
export function buildPlanetReturnsDoc(snap, { now, level = 'curated', extra = {} }){
	const T = '多重回归';
	const bodies = snap.lines(T).map((l)=>{
		const m = l.match(/^(.+?)返照(?:（(平|真)交点）)?（≈([\d.]+) (年|天)）：(.+?)(?:；时刻：(.+?))?(?:；本命黄经 ([\d.]+)[°˚])?$/);
		if(!m){ return null; }
		const clock = {};
		`${m[6] || ''}`.split('，').forEach((x)=>{ const c = x.match(/^第(\d+)回 (.+)$/); if(c){ clock[c[1]] = c[2].split('/'); } });
		const hits = [];
		m[5].split('，').forEach((x)=>{
			const c = x.match(/^第(\d+)回 (.+)$/);
			if(!c){ return; }
			const days = c[2].split('/');
			days.filter((d)=>/\d-\d/.test(d)).forEach((d, i)=>{ const date = d.replace(/\(逆\)/, '').trim(); hits.push({ turn: Number(c[1]), pass: days.length > 1 ? i + 1 : 0, retro: /\(逆\)/.test(d), date: `${date} ${((clock[c[1]] || [])[i] || (i === 0 ? (clock[c[1]] || [])[0] : '') || '').slice(0, 5)}`.trim() }); });
		});
		const name = m[1] === '月交' ? '北交' : fullName(m[1]);
		const lost = m[5].split('，').map((x)=>x.match(/^第(\d+)回 范围内未找到$/)).filter(Boolean).map((x)=>num(x[1]));
		return { name, lost, node: m[2] || '', cycle: m[3], unit: m[4], lon: m[7] === undefined ? null : sharpLon(extra, name, Number(m[7])), hits: hits.map((h)=>({ ...h, name, ...(stamp(h.date) || { day: null }) })) };
	}).filter((b)=>b && (b.hits.length || b.lost.length));
	if(!bodies.length){ return null; }
	const birth = natalHead(snap, extra, now, INFO);
	const today = dayAt(nowParts(now));
	const born = stamp(birth.text);
	const age = (d)=>(born ? num(((d - born.day) / 365.2422).toFixed(2)) : '');
	const events = [].concat(...bodies.map((b)=>b.hits)).filter((h)=>h.day !== null).sort((a, b)=>a.day - b.day);
	const pass = (h)=>(h.pass ? join([`第 ${h.pass} 过`, h.retro ? '逆行' : ''], ' · ') : '');
	const last = (b)=>b.hits.filter((h)=>h.day < today).pop();
	const next = (b)=>b.hits.find((h)=>h.day >= today);
	const day = (h)=>(h ? raw(datePartOf(h.date)) : '');
	const inDays = bodies.some((b)=>b.unit === '天');   // 月亮一周以天计:列里各写各的单位
	const cike = section('cike', 'now', '各星的上次与下次', { ...trimTable(table(['星', '本命位置', inDays ? '周期' : '一周（年）', '上次', '下次', '距今'], bodies.map((b)=>{ const l = last(b); const n = next(b); return [b.name, b.lon === null ? '' : lonCellOf(b.lon), inDays ? `${b.cycle} ${b.unit}` : num(b.cycle), day(l), n ? strong(day(n)) : '', n ? ago(n.day - today) : '']; }), { aligns: ['left', 'left', 'right', 'left', 'left', 'right'] })), span: '8,12' }, { from: [T, '当前时点'], lead: true });
	const heads = ['日期', '时间', '星', '回', '经过', '年龄'];
	const row = (h)=>[raw(datePartOf(h.date)), raw(h.date.split(' ')[1] || ''), h.name, num(h.turn), pass(h), age(h.day)];
	const opts = { aligns: ['left', 'left', 'left', 'right', 'left', 'right'], span: '6,12' };
	const after = events.filter((h)=>h.day >= today);
	const before = events.filter((h)=>h.day < today).reverse();
	const cut = (l, n)=>(level === 'full' ? l : l.slice(0, n));
	const coming = after.length ? section('cihou', 'chart', '此后的返照', trimTable(table(heads, cut(after, 12).map(row), opts)), { from: [T], lead: true }) : null;
	const gone = before.length ? section('yiguo', 'chart', '已过的返照', trimTable(table(heads, cut(before, 6).map(row), opts)), { from: [T] }) : null;
	// 每颗星一条横轴:出生起一圈接一圈,红标是此刻
	const bars = born ? bodies.map((b)=>periodBar([{ name: join([b.name, '第 1 圈'], ' · '), from: birth.text }].concat(b.hits.filter((h)=>h.pass < 2).map((h)=>({ name: join([b.name, `第 ${h.turn + 1} 圈`], ' · '), from: h.date }))), now)).filter(Boolean) : [];
	const wheel = bars.length ? section('zhouqi', 'chart', '各星走到第几圈', bars, { from: [T] }) : null;
	const node = bodies.find((b)=>b.node);
	const rules = atFoot(koujing([node ? { k: '交点', v: `${node.node}交点` } : null, { k: '回', v: '走满几圈；逆行时同一回会经过三次。' }].concat(bodies.filter((b)=>b.lost.length).map((b)=>({ k: '范围内未找到', v: join([b.name, join(['第 ', list(b.lost, ', '), ' 回'], '')], ' · ') }))).filter(Boolean).concat(notesOf(snap).filter((it)=>level === 'full' || it.k !== '读法')), birth, ['方法说明', INFO]));
	return { key: 'extrareturns', tech: '多重回归', title: '多重回归', head: headOf(birth), sections: [cike, coming, gone, wheel, rules].filter(Boolean) };
}

// ── 产前朔望
export function buildSyzygyDoc(snap, { now, level = 'curated', extra = {} }){
	const T = '产前朔望';
	const P = '产前朔望盘·星体位置';
	const get = (k)=>snap.kv(T, k);
	const t = snap.table(P);
	const deg = `${get('取度')}`.match(/^(\S+) ([\d.]+)[°˚]$/);
	if(!deg){ return null; }
	const full = level === 'full';
	const birth = natalHead(snap, extra, now, INFO);
	const by = {};
	const names = [];
	((t || {}).rows || []).forEach((r)=>{ const v = `${canonSign(r[1])} ${r[2]}`; const lon = signLon(v); const n = fullName(r[0]); if(lon !== null && !by[n]){ by[n] = { lon, cell: signDeg(v), sign: canonSign(r[1]) }; names.push(n); } });
	const isNew = /^朔/.test(get('类型'));
	const ascSign = by['上升'] ? SIGNS.indexOf(by['上升'].sign) : -1;
	const houseOf = (n)=>(ascSign < 0 || !by[n] ? '' : num(((SIGNS.indexOf(by[n].sign) - ascSign + 12) % 12) + 1));
	const lord = lordOf(signDeg(`${canonSign(deg[1])} ${deg[2]}°`));
	const light = /^日/.test(get('取度发光体')) ? '太阳' : '月亮';
	const degree = signDeg(`${canonSign(deg[1])} ${deg[2]}°`);
	const near = names.filter((n)=>n !== light && !(isNew && n === '太阳') && !(isNew && n === '月亮') && !['月亮朔望点', '日月中点'].includes(n)).map((n)=>({ n, d: Math.abs(((by[n].lon - signLon(`${canonSign(deg[1])} ${deg[2]}°`)) % 360 + 540) % 360 - 180) })).filter((x)=>x.d <= 3).sort((a, b)=>a.d - b.d);
	const main = nowPart([
		{ k: '类型', v: isNew ? '朔 · 日月合' : '望 · 日月冲' }, { k: '朔望时刻', v: raw(minutePart(get('时刻'))) }, { k: '出生前', v: parseFloat(get('出生前')) >= 0 ? `${parseFloat(get('出生前')).toFixed(2)} 天` : '' },
		{ k: '取度', v: degree }, { k: '取度之光', v: light }, { k: '取度座主', v: lord },
		{ k: '座主位置', v: by[lord] ? join([by[lord].cell, list(dignityOf(lord, by[lord].sign))], ' · ') : '' }, { k: '座主整宫', v: houseOf(lord) },
		{ k: '同度 3° 内', v: list(near.map((x)=>join([x.n, raw(orbText(x.d))], ' '))) },
	], [], [T, P], '出生前最近一次朔望');
	const first = MAIN.concat(AXIS).filter((n)=>by[n]);
	const other = names.filter((n)=>!first.includes(n));
	const line = (n)=>[n, by[n].cell, houseOf(n), lordOf(by[n].cell), list(dignityOf(n, by[n].sign))];
	const heads = ['星', '位置', '整宫', '座主', '状态'];
	const opts = { aligns: ['left', 'left', 'right'] };
	const chart = first.length ? section('xingwei', 'chart', '朔望盘的星位', trimTable(table(heads, first.map(line), opts)), { from: [P], lead: true }) : null;
	const inSign = (s)=>list(first.filter((n)=>by[n].sign === s && !AXIS.includes(n)));
	const signs = ascSign >= 0 ? section('zhenggong', 'chart', '朔望盘十二宫（整宫）', table(['宫', '座', '宫主', '宫主整宫', '宫内星'], SIGNS.map((s, i)=>{ const sg = SIGNS[(ascSign + i) % 12]; const l = SIGN_LORD[(ascSign + i) % 12]; return [num(i + 1), sg, l, houseOf(l), inSign(sg)]; }), { aligns: ['right', 'left', 'left', 'right'] }), { from: [P] }) : null;
	const rest = full && other.length ? section('xudian', 'detail', '小行星与虚点', wideEn(trimTable(table(heads.slice(0, 4), other.map(line).map((r)=>r.slice(0, 4)), opts))), { from: [P], level: 'full' }) : null;
	const rules = koujing([
		{ k: '取度', v: isNew ? '朔取日月相合的度数。' : '望取当时在地平之上那颗光体的度数。' }, { k: '朔望盘', v: '以朔望时刻、出生地起盘。' }, first.length ? { k: '整宫', v: '从朔望盘上升所在的座起数。' } : null,
	].filter(Boolean).concat(notesOf(snap).filter((it)=>full || it.k !== '读法')), birth, ['方法说明', INFO]);
	return { key: 'prenatalsyzygy', tech: '产前朔望', title: '产前朔望', head: headOf(birth), sections: [main, chart, signs, rest, rules].filter(Boolean) };
}
