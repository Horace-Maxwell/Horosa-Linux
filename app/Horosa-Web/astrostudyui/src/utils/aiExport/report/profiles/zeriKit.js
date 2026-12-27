// 择日十门共用的骨架:搜索范围、条件(分层编号)、入选时刻表、逐条核对,后面接那一刻的整份盘。
// 盘的部分由各门自己的版式来排(八字、六壬、奇门……),这里只把择日三段收成版面、把盘的几节接在后面。
import { parseDateParts } from '../../../dateStrSafe';
import { weekdayOfJdn } from '../../../../components/zeri/zeriResultModel';
import { civilJdnOfYmd } from '../../../civilCalendar';
import { raw, list, join, strong, mute, table, kvs, subhead, section, trimTable, isBlankCell } from '../cells';
import { zoneText, geoText, shortTime } from '../castInfo';
import { word } from './almanacKit';
import { momentKey, clockPart, dayPart } from '../nowInfo';

// 三段的段名各门不同,按先后取
const NAMES = {
	setup: ['择时搜索配置', '择吉搜索配置', '征象搜索配置', '择日搜索配置'],
	tree: ['择时条件', '择吉条件', '征象条件', '择日条件'],
	hits: ['命中时段', '命中日段', '命中区间', '命中时辰'],
};
export const ZERI_SEGS = [].concat(NAMES.setup, NAMES.tree, NAMES.hits);
const OPS = { 且: 'all', 或: 'any', 异或: 'xor', 非: 'not' };
const JOIN = /^(且|或|异或) (.+)$/;
const NOT = /^非[· ]\s*/;
const GROUP = /^(?:分组(?:\(\d+ 条\))?:?|【分组】)$/;
// 时刻一律用斜线前的写法:「2027-01-05 22:21:30」
const DAY = '-?\\d{1,6}-\\d{1,2}-\\d{1,2}';
const STAMP = `${DAY}(?: \\d{1,2}:\\d{2}(?::\\d{2})?)?`;
const HIT = new RegExp(`^(\\d+)\\. (${STAMP})(?: 周.)?(?: ~ (${STAMP})(?: 周.)?)?(?:[(（]([^()（）]*)[)）])?[\\s　]*(.*)$`);

// 缩进两格一层 → 编号 1、2、2.1……
function readTree(lines, plain){
	const nodes = [];
	const count = [];
	lines.forEach((line)=>{
		const text = line.trim();
		if(!text || /^\(未设/.test(text)){ return; }
		const depth = Math.floor((line.length - line.replace(/^ +/, '').length) / 2);
		count.length = depth + 1;
		count[depth] = (count[depth] || 0) + 1;
		const j = text.match(JOIN);
		const body = j ? j[2] : text;
		const not = NOT.test(body);
		const own = (not ? body.replace(NOT, '') : body).replace(/^查找\s*/, '');
		nodes.push({ no: count.slice(0, depth + 1).map((n)=>n || 1).join('.'), depth, joiner: j ? j[1] : '', not, group: GROUP.test(own), ...(GROUP.test(own) ? {} : (plain ? { school: '', label: '', want: own } : splitCond(own))) });
	});
	return nodes;
}

// 命中清单:一行一段,后面跟着那一段的判读
function readHits(lines, leaves){
	const rows = [];
	const notes = [];
	let ops = [];
	lines.forEach((line)=>{
		const text = line.trim();
		if(!text){ return; }
		const m = text.match(HIT);
		if(m){ rows.push({ no: Number(m[1]), from: m[2], to: m[3] || '', len: m[4] || '', info: (m[5] || '').trim(), got: [], groups: [] }); return; }
		const cur = rows[rows.length - 1];
		if(cur && /^判读：/.test(text)){ const err = text.match(/不可得 (.+)\)$/); if(err){ cur.err = err[1]; } return; }
		const g = text.match(/^(非·)?(且|或|异或|非)\((?:全部满足|任一满足|奇数满足|取反)\) (✓|✗)$/);
		const depth = line.length - line.replace(/^ +/, '').length;
		if(cur && g){ cur.groups.push({ depth, op: g[2], not: !!g[1], ok: g[3] === '✓', at: cur.got.length }); if(rows.length === 1){ ops.push({ depth, op: g[2], not: !!g[1] }); } return; }
		const d = text.match(/^· 设定 (.+?) → 实际 (.*) (✓|✗)$/);
		if(cur && d){ cur.got.push({ depth, want: d[1], got: d[2] === '—' ? '' : d[2], ok: d[3] === '✓' }); if(rows.length === 1){ ops.push({ depth, leaf: cur.got.length - 1 }); } return; }
		notes.push(text);
	});
	return { rows, notes, formula: formulaOf(ops, leaves) };
}
// 且、或混着用时,把实际的结合次序写成一条式子:1 且 (2 或 3)
function formulaOf(ops, leaves){
	const groups = ops.filter((o)=>o.op);
	if(new Set(groups.map((o)=>o.op)).size < 2){ return ''; }
	const at = { i: 0 };
	const read = (depth)=>{
		const o = ops[at.i];
		if(!o){ return ''; }
		at.i += 1;
		if(!o.op){ const leaf = leaves[o.leaf]; return leaf ? leaf.no : `${o.leaf + 1}`; }
		const parts = [];
		while(ops[at.i] && ops[at.i].depth > o.depth){ parts.push(read(depth + 1)); }
		const text = parts.join(` ${o.op} `);
		return `${o.not ? '非' : ''}${depth || o.not ? `(${text})` : text}`;
	};
	return read(0);
}

export function readSearch(snap, { plain } = {}){
	const pick = (l)=>l.find((t)=>snap.has(t)) || '';
	const seg = { setup: pick(NAMES.setup), tree: pick(NAMES.tree), hits: pick(NAMES.hits) };
	if(!seg.setup && !seg.tree && !seg.hits){ return null; }
	const info = {};
	snap.lines(seg.setup).forEach((l)=>l.replace(/˚/g, '°').split('　').forEach((x)=>{ const m = x.match(/^([^:：]{1,8})[:：]\s*(.*)$/); if(m){ info[m[1]] = m[2].trim(); } }));
	// 度号在快照的读法里换过一次,这里换回来(各门的句式按原文认)
	const text = (t)=>(t ? snap.rawLines(t).map((l)=>l.replace(/˚/g, '°')) : []);
	const nodes = readTree(text(seg.tree), plain);
	const leaves = nodes.filter((n)=>!n.group);
	return { seg, info, nodes, leaves, ...readHits(text(seg.hits), leaves) };
}

const UNIT = { 天: 86400, 小时: 3600, 分钟: 60, 分: 60, 秒: 1 };
const p2 = (n)=>`${n}`.padStart(2, '0');
// 「2天7小时30分12秒」→ 2天 7:30(秒在起止里);整天只写天数,不到半分钟的写秒
export function lengthCell(v){
	const parts = `${v || ''}`.match(/(\d+)(天|小时|分钟|分|秒)/g);
	if(!parts){ return v || ''; }
	const sum = parts.reduce((a, x)=>{ const m = x.match(/^(\d+)(.+)$/); return a + Number(m[1]) * UNIT[m[2]]; }, 0);
	if(sum < 30){ return raw(`0:00:${p2(sum)}`); }
	const all = Math.round(sum / 60) * 60;
	const days = Math.floor(all / 86400);
	const rest = all - days * 86400;
	if(days && !rest){ return `${days} 天`; }
	const clock = raw(`${Math.floor(rest / 3600)}:${p2(Math.floor(rest / 60) % 60)}`);
	return days ? join([`${days} 天`, clock], ' ') : clock;
}
const seconds = (v)=>(`${v || ''}`.match(/(\d+)(天|小时|分钟|分|秒)/g) || []).reduce((a, x)=>{ const m = x.match(/^(\d+)(.+)$/); return a + Number(m[1]) * UNIT[m[2]]; }, 0);
const cutSec = (v, sec)=>(sec ? v : v.replace(/^(.*\d{1,2}:\d{2}):\d{2}$/, '$1'));
// 同一天结束的只写钟点,跨过半夜的(不满一天)写「次日」
const dayNo = (d)=>{ const p = parseDateParts(d); return p ? civilJdnOfYmd(p.year, p.month, p.day) : NaN; };
export const weekOf = (d)=>{ const n = dayNo(d); return Number.isFinite(n) ? weekdayOfJdn(n) : ''; };
const endText = (h, sec)=>{
	const [d1, t1] = `${h.to}`.split(' ');
	const d0 = h.from.split(' ')[0];
	if(!t1 || h.from.indexOf(' ') < 0){ return raw(cutSec(h.to, sec)); }
	if(d1 === d0){ return raw(cutSec(t1, sec)); }
	return seconds(h.len) < 86400 && dayNo(d1) - dayNo(d0) === 1 ? join([word('次日'), raw(cutSec(t1, sec))], ' ') : raw(cutSec(h.to, sec));
};
// 一格有多宽(半角算一个)
const wide = (c)=>{
	if(c === undefined || c === null){ return 0; }
	if(typeof c !== 'object'){ return `${c}`.split('').reduce((a, x)=>a + (x > '\u2e80' ? 2 : 1), 0); }
	return Array.isArray(c.v) ? c.v.reduce((a, x)=>a + wide(x) + 1, 0) : wide(c.v);
};
// 逐条核对的列分成几张表:条件多、写得又长时,一张放不下就接着排第二张,不挤出版面。grow = 译成那种语言大约长几倍
const PAGE_ROOM = 108;
export function inTables(cols, grow){
	const need = cols.map((c)=>{ const cell = Math.max(0, ...c.cells.map(wide)) * grow; const head = wide(c.head) * grow; return (cell + 2 >= head ? Math.max(12, head * 0.9) : Math.min(16, Math.max(10, cell))) + 2; });
	const n = Math.max(1, Math.ceil(need.reduce((a, x)=>a + x, 0) / PAGE_ROOM));
	const per = Math.ceil(cols.length / n);
	return Array.from({ length: Math.ceil(cols.length / per) }, (x, i)=>cols.slice(i * per, (i + 1) * per));
}

// 一行放不下、要折行的表:列宽按各列最长的写法折中分,免得最长的一列占满、别的列一格折成五六行;放得下的不定宽
export function shares(cols, grow){
	const w = cols.map((c)=>Math.max(wide(c.head) * 0.6, ...c.cells.map(wide)) * grow);
	if(w.reduce((a, x)=>a + x, 0) <= PAGE_ROOM - 24){ return undefined; }
	const root = w.map(Math.sqrt);
	const sum = root.reduce((a, x)=>a + x, 0);
	return [4, 15].concat(root.map((x)=>(81 * x) / sum));
}

// 一条条件「类名·设定」:类名里自己带「·」的有两个,三式的前面还多一个式名;天星的只有一句「查找 ……」,不拆(cfg.plain)
const INNER = /^(贵人临支·顺逆|月\/年干支·生肖)·(.+)$/;
export function splitCond(text){
	const s = `${text || ''}`;
	const m = s.match(/^(六壬|奇门|太乙)·(.+)$/);
	const school = m ? m[1] : '';
	const own = m ? m[2] : s;
	const inner = own.match(INNER);
	if(inner){ return { school, label: inner[1], want: inner[2] }; }
	// 第一个不在括号里的「·」:「旺衰(星门干宫·旺相休囚死)·星旺衰:旺/相」
	let deep = 0;
	for(let i = 0; i < own.length; i += 1){
		const c = own.charAt(i);
		if(c === '(' || c === '（'){ deep += 1; }
		if(c === ')' || c === '）'){ deep -= 1; }
		if(c === '·' && !deep && i && i < own.length - 1){ return { school, label: own.slice(0, i), want: own.slice(i + 1) }; }
	}
	return { school, label: '', want: own };
}

// cfg:{ info(一段的说明文字)→单元格数组, infoHeads:[表头], pages:译文先查哪几页, chartOf(盘的文档)→盘的时刻, dayGrain, seen(读数, 说明文字)→这一行别的列里已经写着 }
export function searchSections(s, cfg, { fullDoc, castAt }){
	const { seg, info, nodes, leaves, notes } = s;
	const pages = cfg.pages || 'zeri glyphtext';
	// 各门的读数写法不同,由 cfg.fact 收成话
	const rows = s.rows.map((h)=>({ ...h, got: h.got.map((g, i)=>(g && g.got && cfg.fact ? { ...g, got: cfg.fact(g.got, leaves[i] || {}) } : g)) }));
	const want = (n)=>(cfg.want ? cfg.want(n.want) : n.want);
	// 符不符合写在读数前面:一列对齐,长读数折行时也不会剩一个 ✓ 单独一行
	const markCell = (g)=>(g ? join([raw(g.ok ? '✓' : '✗'), g.got || ''], ' ') : '');
	// 取反的条件,表头也要写明「非」:✓ 说的是取反以后符合
	const headOf = (i, no)=>{ const n = leaves[i]; const l = [no ? raw(n.no) : '', n.not ? '非' : '', want(n)].filter(Boolean); return l.length > 1 ? join(l, ' ') : l[0]; };
	const from = [seg.setup, seg.tree, seg.hits].filter(Boolean);
	// 哪几条的实际值每一段都一样:写在条件表里,不必一段段重复
	const told = rows.filter((h)=>h.got.length);
	const cell = (h, i)=>h.got[i];
	// 读数在这一行的别的列里已经写着(紫微的命宫主星):入选表里只留符不符合
	const seen = (h, i)=>{ const g = cell(h, i); return !!(cfg.seen && g && typeof g.got === 'string' && cfg.seen(g.got, h.info)); };
	const brief = (h, i)=>{ const g = cell(h, i); return seen(h, i) ? { ...g, got: '' } : g; };
	const constant = leaves.map((n, i)=>{
		const first = told[0] && brief(told[0], i);
		return first && told.length === rows.length && told.every((h)=>{ const g = brief(h, i); return g && JSON.stringify(g.got) === JSON.stringify(first.got) && g.ok === first.ok; }) ? first : null;
	});
	const vary = leaves.map((n, i)=>i).filter((i)=>told.length && !constant[i]);
	const only = constant.some(Boolean);

	const tree = section('zeri_tiaojian', 'now', '择日条件', [
		trimTable(table(['编号', '连接', '条件', '设定', rows.length > 1 ? '各段实际' : '实际'], nodes.map((n)=>{
			const c = n.group ? null : constant[leaves.indexOf(n)];
			const logic = list([n.joiner, n.not ? '非' : ''].filter(Boolean).map(word), ' ');
			const label = n.group ? mute('分组') : (n.school ? join([n.school, n.label], ' · ') : n.label || want(n));
			return [raw(n.no), logic, label, n.label ? want(n) : '', only && c ? markCell(c) : ''];
		}), { aligns: ['left'] })),
		kvs([{ k: '结合次序', v: s.formula ? list(s.formula.split(/(且|或|异或|非)/).map((x)=>x.trim()).filter(Boolean).map((x)=>(OPS[x] ? x : raw(x))), ' ') : '' }]),
	], { from, lead: true, pages });

	// 入选时刻表
	const sec = fullDoc && rows.some((h)=>[h.from, h.to].some((x)=>/:\d{2}:\d{2}$/.test(x) && !/:00$/.test(x)));      // 秒只在完整档写;全是整分的不写
	const heads = cfg.infoHeads || [];
	const total = (notes.map((x)=>x.match(/^[…]*共 (\d+) (?:段|个区间)/)).filter(Boolean)[0] || [])[1];
	const more = (notes.map((x)=>x.match(/其余 (\d+) 条略/)).filter(Boolean)[0] || [])[1];
	const all = total ? Number(total) : (more ? rows.length + Number(more) : rows.length);
	// 清单为什么不全:到了上限、中途停下
	const state = notes.filter((x)=>/截断/.test(x) || (!/^[…]*共 \d+ (?:段|个区间)/.test(x) && !/其余 \d+ 条略/.test(x))).map((x)=>(/截断/.test(x) ? '搜索到了上限，清单不完整' : x.replace(/^\((.+)\)$/, '$1')));
	const merged = vary.length && vary.length <= 2 && told.length === rows.length && (fullDoc || rows.length <= 40) ? vary : [];
	const castKey = momentKey(castAt);
	const inHit = castKey === null ? null : rows.find((h)=>momentKey(h.from) !== null && momentKey(h.from) <= castKey && castKey < momentKey(clockPart(h.to) ? h.to : `${dayPart(h.to || h.from)} 24`));
	const hasTo = rows.some((h)=>h.to);
	// 每段一样长的(逐时辰),长短写一次就够
	const spans = rows.map((h)=>Math.round(seconds(h.len) / 60));
	const same = rows.length > 2 && spans[0] > 0 && spans.every((x)=>x === spans[0]);
	const list0 = rows.map((h, at)=>{
		const extra = heads.length ? cfg.info(h.info, s.rows[at]) : [h.info];
		const cells = [raw(`${h.no}`), raw(cutSec(h.from, sec)), h.to ? endText(h, sec) : '', same ? '' : lengthCell(h.len), ...extra, ...merged.map((i)=>markCell(brief(h, i)))];
		return h === inHit ? cells.map((c)=>(isBlankCell(c) ? c : strong(c))) : cells;
	});
	// 长短差不多的(逐时辰)不必指出哪段最长
	const sorted = rows.slice().sort((a, b)=>seconds(b.len) - seconds(a.len));
	const longest = rows.length > 2 && seconds(sorted[0].len) > 1.5 * seconds(sorted[Math.floor(rows.length / 2)].len) ? sorted[0] : null;
	const hits = section('zeri_ruxuan', 'now', cfg.hitTitle || '入选时刻', [
		kvs([
			{ k: '入选', v: rows.length ? `${all} 段` : '', hint: all > rows.length ? `以下为前 ${rows.length} 段` : '' },
			{ k: '每段长短', v: same ? lengthCell(rows[0].len) : '' },
			{ k: '最长一段', v: longest ? join([raw(cutSec(longest.from, sec)), lengthCell(longest.len)], ' · ') : '' },
			{ k: '结果', v: rows.length ? '' : (state[0] || '') },
			{ k: '清单', v: rows.length ? list(state, '；') : '' },
		]),
		trimTable(table(['次', '开始', hasTo ? '结束' : '', same ? '' : '长短'].concat(heads.length ? heads : ['说明'], merged.map((i)=>headOf(i))), list0, { aligns: ['right', 'left', 'left', 'right'] })),
	], { from, lead: true, pages });

	// 逐条核对:条件做列、时刻做行
	const cols = vary.map((i)=>({ head: headOf(i, true), cells: told.map((h)=>markCell(cell(h, i))) }));
	const checked = (grow)=>inTables(cols, grow).map((l)=>trimTable(table(['次', '开始'].concat(l.map((c)=>c.head)), told.map((h, r)=>[raw(`${h.no}`), raw(cutSec(h.from, false))].concat(l.map((c)=>c.cells[r]))), { aligns: ['right', 'left'], widths: shares(l, grow) })));
	const audit = !merged.length && vary.length ? section('zeri_hedui', 'detail', '逐条核对', [
		...checked(1).map((b, i)=>({ ...b, en: i ? [] : checked(2) })),
		kvs([{ k: '没有判读的', v: list(rows.filter((h)=>!h.got.length).map((h)=>raw(`${h.no}${h.err ? ` (${h.err})` : ''}`))) }]),
	], { from: [seg.hits], level: 'full', pages }) : null;

	const basis = section('zeri_koujing', 'glossary', '搜索口径', kvs([
		...(cfg.basis ? cfg.basis(info) : []),
	]), { from: [seg.setup], pages });
	return { tree, hits, audit, basis, inHit, all, empty: !rows.length };
}

// 搜索范围、地点进题头
export function searchHead(info, { day } = {}, castZone){
	const range = `${info['时间范围'] || info['时间段'] || ''}`.replace(/\(日粒度.*\)$/, '').split(/\s*[~→]\s*/).filter((x)=>x && x !== '未设' && x.indexOf('?') < 0);
	const at = `${info['地点'] || info['搜索地点'] || ''}`;
	const m = at.match(/^(.*?)\s*时区\s*(\S+)$/);
	const place = (m ? m[1] : at).replace(/^\((未名)\)$/, '').replace(/^未设$/, '').trim();
	const zone = m ? m[2] : (info['时区'] || castZone || '');
	const geo = place.split(',').map((x)=>x.trim());
	const dec = geo.length === 2 && geo.every((x)=>/^-?\d+(\.\d+)?$/.test(x)) ? raw(geo.map((x, i)=>decGeo(Number(x), i)).join(' ')) : (place && /^[\d°′]/.test(place) ? raw(place.replace(/, ?/, ' ')) : geoText(place));
	return [
		{ k: '搜索范围', top: true, v: range.length ? raw(`${range.map((x)=>(day ? x : shortTime(x))).join(' → ')}${zone && zone !== '?' && zone !== '—' ? ` (${zoneText(zone)})` : ''}`) : '' },
		{ k: '地点', top: true, v: dec },
	].filter((it)=>!isBlankCell(it.v));
}
function decGeo(v, i){
	const a = Math.abs(v);
	let d = Math.floor(a);
	let m = Math.round((a - d) * 60);
	if(m === 60){ d += 1; m = 0; }
	return `${d}°${p2(m)}′${i ? (v < 0 ? 'S' : 'N') : (v < 0 ? 'W' : 'E')}`;
}

const PLATE = /^(月将|日马|值符|值使|太乙|局|计式)$/;
// 整份文档。base = 那一刻的盘(各门自己的 build 的结果,没有盘就是 null)
export function zeriDoc(snap, { key, title, cfg, base, castAt, level, extraHead }){
	const s = readSearch(snap, cfg);
	if(!s){ return null; }
	const fullDoc = level === 'full';
	const parts = searchSections(s, cfg, { fullDoc, castAt });
	const baseHead = base ? base.head || [] : [];
	const natal = s.info['用事人本命'];
	const whenItems = [
		{ k: '与入选时刻', v: s.rows.length ? (parts.inHit ? `在第 ${parts.inHit.no} 段内` : '不在入选的时刻里') : '' },
		...baseHead.map((it)=>({ k: it.k === '出生' ? '时刻' : it.k, v: it.v })),
	].filter((it)=>!isBlankCell(it.v));
	// 项目多的(六壬、三式)分成时间与盘式两块,不在盘图旁边拖成一长条
	const cut = whenItems.length > 13 ? whenItems.findIndex((it, i)=>i > 6 && PLATE.test(it.k)) : -1;
	const when = base && baseHead.length ? section('zeri_pan', 'now', '选中时刻', cut > 0 ? [kvs(whenItems.slice(0, cut)), subhead('盘中要目'), kvs(whenItems.slice(cut))] : kvs(whenItems), { from: (cfg.baseFrom || ['起盘信息']), lead: true }) : null;
	// 纸面上有盘图时,条件与选中时刻补在盘图旁边,入选时刻紧接着通栏往下排;文字版仍是条件在前
	const paper = base && cfg.figure !== false;
	const treeOn = (on)=>(parts.tree ? { ...parts.tree, on } : null);
	// 只有一项的搜索口径并进盘的「计算口径」,不单占一节(那一节精选档也出的才并)
	const lone = parts.basis && parts.basis.blocks.length === 1 && parts.basis.blocks[0].items.length === 1 ? { ...parts.basis.blocks[0].items[0], k: '搜索口径' } : null;
	const home = lone && base ? base.sections.find((x)=>x.id === 'koujing' && x.level !== 'full' && x.blocks.length === 1 && x.blocks[0].type === 'kvs') : null;
	const plate = (base ? base.sections : []).map((x)=>(x === home ? { ...x, from: x.from.concat(parts.basis.from), blocks: [{ ...x.blocks[0], items: x.blocks[0].items.concat([lone]) }] } : x));
	const first = paper ? [treeOn('text'), parts.hits, treeOn('paper'), when] : [parts.tree, parts.hits, when];
	return {
		key, tech: title, title, ...(base && base.ownChart ? { ownChart: true } : {}), ...(base && base.termNotes ? { termNotes: true } : {}), ...(base && base.pages ? { pages: base.pages } : {}),
		head: searchHead(s.info, cfg, `${snap.kv('起盘信息', '时区') || ''}`.split(/\s/)[0]).concat([{ k: '用事人本命', v: natal && natal !== '(未设)' ? raw(natal) : '' }], extraHead || []).filter((it)=>!isBlankCell(it.v)),
		sections: [...first, ...plate, parts.audit, home ? null : parts.basis].filter(Boolean),
	};
}
// 快照里属于盘的几段(去掉择日三段)另成一份,交给那一门的 build
export const withoutSearch = (snap)=>{
	const drop = (t)=>ZERI_SEGS.indexOf(t) >= 0;
	return { ...snap, titles: snap.titles.filter((t)=>!drop(t)), has: (t)=>!drop(t) && snap.has(t) };
};
