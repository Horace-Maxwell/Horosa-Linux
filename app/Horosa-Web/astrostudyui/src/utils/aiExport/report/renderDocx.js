// 译好的导出文档 → Word。标题用真标题样式(导航窗格能跳),表头跨页重复,字体按语言指定,带页眉页脚与页码。
import { WUXING_HEX } from '../../../constants/wuxingColors';
import { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, ImageRun, Header, Footer, PageNumber, TabStopType, AlignmentType, SectionType, VerticalAlign } from 'docx';
import { dataUrlToUint8Array } from '../../docxCommon';
import { elementOf } from './ganzhi';
import { textWidth, longestWord, tickText } from './renderText';
import { paperSections, blockGroups, isFlowSection } from './renderHtml';
import { makePlanner } from './layoutEngine';

const INK = '23201B';
const MUTED = '8C8371';
const GOLD = 'A97A24';
// 五行色与页面亮色主题同一份(Word 的色值不带井号)
const EL = Object.keys(WUXING_HEX.light).reduce((m, k)=>{ m[k] = WUXING_HEX.light[k].slice(1).toUpperCase(); return m; }, {});
const FONTS = {
	hans: { ascii: 'Helvetica Neue', hAnsi: 'Helvetica Neue', cs: 'Helvetica Neue', eastAsia: 'PingFang SC' },
	hant: { ascii: 'Helvetica Neue', hAnsi: 'Helvetica Neue', cs: 'Helvetica Neue', eastAsia: 'PingFang TC' },
	ja: { ascii: 'Helvetica Neue', hAnsi: 'Helvetica Neue', cs: 'Helvetica Neue', eastAsia: 'Hiragino Sans' },
	en: { ascii: 'Helvetica Neue', hAnsi: 'Helvetica Neue', cs: 'Helvetica Neue', eastAsia: 'PingFang SC' },
};
const PAGE = { a4: { width: 11906, height: 16838 }, letter: { width: 12240, height: 15840 } };
const MARGIN = { top: 760, bottom: 700, left: 700, right: 700, header: 360, footer: 330 };
// 行高写死:纯数字格与汉字格的字体行高不同,按倍数排会一高一低,对不齐
const LINE = { head: 190, cell: 216, kv: 224, text: 262, h2: 300, h3: 240 };
let PADY = 20;              // 格子上下各留一点;页数不变时会再放宽(见 buildReportDocx)
const GAP = 280;            // 并排两块之间
const VGAP = 190;           // 上下两块之间
const TEXT_ROOM = 0.92;     // 正文字号比表格大一档,一行放得下的字少一些
const UNIT = 82;            // 表里半角一格的平均宽
const exact = (n)=>({ before: 0, after: 0, line: n, lineRule: 'exact' });
// 「酉 You · Metal」「Mercury · House 10」这类短格不从中间断开
const whole = (c)=>(c && c.t && !(c.items && c.items.some((x)=>x.gz || x.items)) && (c.gz || `${c.t}`.indexOf(' · ') > 0) && textWidth(c.t) <= 20 ? { ...c, t: `${c.t}`.replace(/ /g, '\u00a0') } : c);

// 量宽用的字:爻画出来是一整条线,按画的宽度算,不从中间断开
const sized = (c)=>{ const x = whole(c) || {}; return x.yao ? 'm'.repeat(x.move ? 14 : 11) : x.t; };

function runs(c0, opt = {}){
	if(!c0 || !c0.t || c0.t === '—'){ return [new TextRun({ text: '', ...opt })]; }
	// 双向箭头在一些字处理软件里会被画成彩色表情
	const c = `${c0.t}`.indexOf('↔') >= 0 ? { ...c0, t: `${c0.t}`.replace(/\s*↔\s*/g, ' – '), items: null } : c0;
	const base = { ...(c.strong ? { bold: true } : {}), ...(c.mute || c.quote ? { color: '6E6554' } : {}), ...opt };
	if(c.yao){ return [new TextRun({ text: c.yao === 1 ? '━━━━━' : '━━　━━', ...base, color: c.move ? 'C0392B' : INK })].concat(c.move ? [new TextRun({ text: c.move === 'o' ? ' ○' : ' ×', ...base, color: 'C0392B' })] : []); }
	const g = `${c.gz || ''}`;
	if(g && `${c.t}`.indexOf(g) === 0){
		const out = g.split('').map((ch)=>new TextRun({ text: ch, ...base, color: EL[(g.length === 1 && c.el) || elementOf(ch)] || INK }));
		const tail = `${c.t}`.slice(g.length);
		if(tail){ out.push(new TextRun({ text: tail, ...base, ...(c.el && tail === c.el ? { color: EL[c.el] } : {}) })); }
		return out;
	}
	if(c.items && c.items.some((x)=>x.gz || x.items)){
		let rest = `${c.t}`;
		const out = [];
		c.items.forEach((x)=>{ const at = Math.max(0, rest.indexOf(x.t)); if(at > 0){ out.push(new TextRun({ text: rest.slice(0, at), ...base })); } runs(x, base).forEach((r)=>out.push(r)); rest = rest.slice(at + x.t.length); });
		if(rest){ out.push(new TextRun({ text: rest, ...base })); }
		return out;
	}
	return [new TextRun({ text: `${c.t}`, ...base })];
}
const NONE = { style: 'none', size: 0, color: 'auto' };
const OPEN = { top: NONE, bottom: NONE, left: NONE, right: NONE, insideHorizontal: NONE, insideVertical: NONE };
const line = (color, size)=>({ style: 'single', size, color });
const para = (children, n = LINE.cell, opt = {})=>new Paragraph({ spacing: exact(n), children, ...opt });
const tableOf = (widths, rows)=>new Table({ width: { size: widths.reduce((a, b)=>a + b, 0), type: WidthType.DXA }, columnWidths: widths, layout: 'fixed', borders: OPEN, rows });

// 列宽按内容分:每列至少放得下自己最长的一个词(西文不许从词中间断开),剩下的按内容长短分
// 短格整格不折,长格至少放得下最长的一个词
const solid = (t)=>(textWidth(t) <= 15 ? textWidth(t) : longestWord(t));
export function columnShares(headers, rows, widths, room = 104, aligns = []){
	if(widths && widths.length === headers.length){ return widths.map((w)=>w / widths.reduce((a, b)=>a + b, 0)); }
	const col = (i, f)=>Math.max(f(headers[i]), ...rows.map((r)=>f(sized(r[i]))));
	const pad = (i)=>(aligns[i] === 'right' ? 3.6 : 2.4);
	const least = headers.map((h, i)=>Math.max(4, col(i, solid)) + pad(i));
	const want = headers.map((h, i)=>Math.max(least[i], Math.min(48, col(i, textWidth)) + pad(i)));
	const sum = (l)=>l.reduce((a, b)=>a + b, 0);
	if(sum(want) <= room){ return want.map((w)=>w / sum(want)); }
	const base = sum(least);
	// 差得少的列先给足(短列不折行),余下的由长列平分
	let free = Math.max(0, room - base);
	const out = least.slice();
	want.map((w, i)=>({ i, need: w - least[i] })).sort((x, y)=>x.need - y.need).forEach(({ i, need }, n, l)=>{
		const give = Math.min(need, free / (l.length - n));
		out[i] += give; free -= give;
	});
	// 最窄都放不下时:年份、度数、分数这类纯数字列不让,由文字列摊
	const figures = headers.map((h, i)=>rows.length && rows.every((r)=>/^[\d.,:°′″+\-–~%/ ]*$/.test(`${sized(r[i]) || ''}`)) && rows.some((r)=>/\d/.test(`${sized(r[i]) || ''}`)));
	const held = sum(out.filter((w, i)=>figures[i]));
	const rest = sum(out) - held;
	if(sum(out) > room + 0.1 && held && rest > 0 && room - held > rest * 0.5){ return out.map((w, i)=>(figures[i] ? w : w * (room - held) / rest) / room); }
	return out.map((w)=>w / sum(out));
}
// 一格要折几行
// 逐词排一遍:西文整词换行,汉字逐字换行
const TOKENS = new Map();
function tokensOf(t){
	const key = `${t || ''}`;
	let l = TOKENS.get(key);
	if(!l){
		l = (key.match(/[\u2e80-\uffef]|[^\s\u2e80-\uffef]+|\s+/g) || []).map((x)=>({ w: textWidth(x) * UNIT, gap: /^\s/.test(x) }));
		if(TOKENS.size > 4000){ TOKENS.clear(); }
		TOKENS.set(key, l);
	}
	return l;
}
function linesIn(t, w){
	const room = Math.max(200, w - 90);
	let n = 1;
	let at = 0;
	tokensOf(t).forEach((k)=>{
		if(k.gap){ at += k.w; return; }
		if(at > 0 && at + k.w > room){ n += 1; at = 0; }
		if(k.w > room){ n += Math.ceil(k.w / room) - 1; }
		at += k.w;
	});
	return n;
}
const natural = (b)=>b.headers.reduce((a, h, i)=>a + Math.max(textWidth(h) * 0.86, ...b.rows.map((r)=>textWidth(sized(r[i])))) * UNIT + 120, 0);
const canFold = (b)=>!b.widths && !b.groups && !b.variant && !b.one && b.rows.length >= 6;
// 又窄又长的表折成几组并排
function foldOf(b, w){ return canFold(b) ? Math.max(1, Math.min(4, Math.floor((w + 240) / (natural(b) * 1.1 + 240)), Math.floor(b.rows.length / 3))) : 1; }
// 列宽再微调:把富余的宽度挪给折行最多的列,直到整张表的总行数不再减少
const WIDTHS = new WeakMap();
function tuned(b, start){
	const STEP = 110;
	const n = start.length;
	const size = b.rows.map((r)=>r.map((c)=>{ const t = sized(c); return { t, least: longestWord(t) }; }));
	const least = start.map((_, i)=>Math.max(longestWord(b.headers[i]) * 0.86, ...size.map((r)=>r[i].least)) * UNIT + ((b.aligns || [])[i] === 'right' ? 240 : 130));
	const lines = (i, w)=>size.map((r)=>linesIn(r[i].t, w));
	let ws = start.slice();
	let cols = ws.map((w, i)=>lines(i, w));
	const total = (l)=>size.reduce((x, _, r)=>x + Math.max(...l.map((c)=>c[r])), 0);
	for(let turn = 0; turn < 40; turn += 1){
		const now = total(cols);
		if(now === size.length){ break; }
		let best = null;
		for(let to = 0; to < n; to += 1){
			for(let k = 1; k <= 4; k *= 2){
				const wide = lines(to, ws[to] + STEP * k);
				for(let from = 0; from < n; from += 1){
					if(from === to || ws[from] - STEP * k < least[from]){ continue; }
					const next = cols.slice(); next[to] = wide; next[from] = lines(from, ws[from] - STEP * k);
					const gain = (now - total(next)) / k;
					if(gain > 0 && (!best || gain > best.gain)){ best = { gain, next, to, from, by: STEP * k }; }
				}
			}
		}
		if(!best){ break; }
		cols = best.next; ws = ws.slice(); ws[best.to] += best.by; ws[best.from] -= best.by;
	}
	return ws;
}
function widthsFor(b, w){
	if(b.variant === 'matrix' || b.variant === 'dossier'){ const first = b.variant === 'matrix' ? 620 : 1100; const rest = Math.floor((w - first) / (b.headers.length - 1)); return [first].concat(b.headers.slice(1).map(()=>rest)); }
	const kept = WIDTHS.get(b) || {};
	if(kept[w]){ return kept[w]; }
	const ws = columnShares(b.headers, b.rows, b.widths, w / UNIT, b.aligns).map((x)=>Math.floor(x * w));
	kept[w] = b.widths || b.rows.length > 40 ? ws : tuned(b, ws);
	WIDTHS.set(b, kept);
	return kept[w];
}
// 折了栏的长表:先把一段左右读完再往下,不让左栏一直排到表尾。每段几行(一栏内)
const BATCH = 24;
function batches(n, k){
	const per = Math.ceil(n / k);
	if(k < 2 || per <= BATCH * 1.4){ return [[0, n, per]]; }
	const out = [];
	for(let at = 0; at < n;){
		const left = n - at;
		const size = left <= BATCH * 1.4 * k ? left : BATCH * k;
		out.push([at, at + size, Math.ceil(size / k)]);
		at += size;
	}
	return out;
}
// 整行加重 = 当前这一行,与 PDF 同一条规则
const litRow = (b, row, n)=>n === b.current || (b.rows.length > 1 && row.some((c)=>c && c.t) && row.every((c)=>!c || !c.t || c.t === '—' || c.strong));
function tableHeight(b, w){
	const k = foldOf(b, w);
	const own = Math.floor((w - 240 * (k - 1)) / k);
	const ws = widthsFor(b, own);
	const hs = b.rows.map((r)=>Math.max(...r.map((c, i)=>linesIn(sized(c), ws[i]))) * LINE.cell + PADY * 2 + 10);   // 10 = 行间细线
	const top = (Math.max(...b.headers.map((h, i)=>linesIn(h, ws[i] * 1.12))) + (b.groups ? 1 : 0)) * LINE.head + 40;
	return batches(hs.length, k).reduce((sum, [from, to, per], nth)=>sum + (nth ? 100 : top) + Math.max(...Array.from({ length: k }, (_, i)=>hs.slice(Math.min(to, from + i * per), Math.min(to, from + (i + 1) * per)).reduce((x, y)=>x + y, 0))), 0);
}
function tableBlock(b, w){
	const k = foldOf(b, w);
	const own = Math.floor((w - 240 * (k - 1)) / k);
	const ws = widthsFor(b, own);
	const n = ws.length;
	const small = b.variant === 'dossier';
	const align = (i)=>(b.variant === 'matrix' && i ? AlignmentType.CENTER : (i && (b.aligns || [])[i] === 'right' ? AlignmentType.RIGHT : AlignmentType.LEFT));
	const cell = (children, i, opt)=>new TableCell({
		width: { size: ws[i], type: WidthType.DXA }, margins: { top: PADY, bottom: PADY, left: 0, right: b.variant === 'matrix' ? 0 : (i === n - 1 ? 0 : (i && (b.aligns || [])[i] === 'right' ? 170 : 90)) },
		borders: { top: NONE, left: NONE, right: NONE, bottom: opt.bottom }, ...(opt.fill ? { shading: { type: 'clear', color: 'auto', fill: opt.fill } } : {}), ...(opt.span ? { columnSpan: opt.span } : {}),
		children: [para(children, opt.head ? LINE.head : LINE.cell, { alignment: align(i), keepNext: !!opt.keep })],
	});
	const blank = ()=>new TableCell({ width: { size: 240, type: WidthType.DXA }, borders: { top: NONE, left: NONE, right: NONE, bottom: NONE }, children: [para([], LINE.cell)] });
	const lined = (make)=>Array.from({ length: k }, (_, g)=>(g ? [blank()] : []).concat(make(g))).reduce((x, y)=>x.concat(y), []);
	const rows = [];
	// 几行的短表整张同页、长表头尾几行不落单;一行就好几层高的表不粘,否则整张挪走、前一页空出一大片
	const bulky = b.rows.length > 1 && tableHeight(b, w) / Math.ceil(b.rows.length / k) > 480;
	if(b.groups){ let at = 0; rows.push(new TableRow({ tableHeader: true, cantSplit: true, children: b.groups.map((g)=>{ const c = cell([new TextRun({ text: g.t, size: 14, color: '4C4437' })], at, { bottom: NONE, head: true, keep: true, span: g.n }); at += g.n; return c; }) })); }
	const headRow = ()=>new TableRow({ tableHeader: true, cantSplit: true, children: lined(()=>b.headers.map((h, i)=>cell([new TextRun({ text: h, color: small && i ? INK : MUTED, bold: small && i > 0, size: small && i ? 16 : 14 })], i, { bottom: line(GOLD, 6), keep: true, head: true }))) });
	batches(b.rows.length, k).forEach(([from, to, per], nth)=>{
	// 段与段之间只隔一道细线(表头由页首自动重复,不在页中间再写一遍)
	rows.push(nth ? new TableRow({ cantSplit: true, children: lined(()=>ws.map((_, i)=>new TableCell({ width: { size: ws[i], type: WidthType.DXA }, borders: { top: NONE, left: NONE, right: NONE, bottom: line(GOLD, 6) }, children: [para([], 90)] }))) }) : headRow());
	for(let r = 0; r < per; r += 1){
		rows.push(new TableRow({ cantSplit: true, children: lined((g)=>{
			const at = from + g * per + r;
			const row = at < to ? b.rows[at] : null;
			const end = at + 1 >= to || r === per - 1;
			return b.headers.map((h, i)=>cell(row ? (small && !i ? [new TextRun({ text: (row[0] || {}).t || '', color: MUTED, size: 14 })] : runs(whole(row[i]), { size: small ? 15 : 16 })) : [], i, { bottom: row ? (end ? line('CFC4AC', 6) : line('E6DFD0', 4)) : NONE, fill: row && litRow(b, row, at) ? 'FBF6EA' : '', keep: !bulky && (r < 2 || per <= 6 || r >= per - 3) && r < per - 1 }));
		}) }));
	}
	});
	return tableOf(Array.from({ length: k }, (_, g)=>(g ? [240] : []).concat(ws)).reduce((x, y)=>x.concat(y), []), rows);
}
// 名目:标签与值同行,一行排几项按最短的那种排法
const kwOf = (items)=>Math.min(20, Math.max(...items.map((it)=>textWidth(it.k)))) * 74 + 120;
const kvText = (it)=>`${it.v.t}${it.hint ? `  ${it.hint}` : ''}`;
function kvPlan(items, w, pad = 0){
	const kw = Math.min(kwOf(items) + pad, Math.floor(w * 0.45));
	let best = null;
	for(let k = 1; k <= Math.min(4, items.length); k += 1){
		const one = Math.floor(w / k);
		if(one < kw + 700){ break; }
		const rows = [];
		let at = 0;
		items.forEach((it)=>{
			const need = Math.max(kw, textWidth(it.k) * 74 + 120 + pad) + textWidth(kvText(it)) * 86 + 120;
			const span = Math.min(k, Math.max(1, Math.ceil(need / one)));
			if(!rows.length || at + span > k){ rows.push([]); at = 0; }
			rows[rows.length - 1].push({ it, span, lines: Math.max(linesIn(kvText(it), one * span - kw + 30), linesIn(it.k, kw + 60)) });
			at += span;
		});
		const h = rows.reduce((x, r)=>x + Math.max(...r.map((c)=>c.lines)) * LINE.kv + 26, 0);
		if(!best || h < best.h - 20){ best = { h, k, rows, kw, one }; }
	}
	return best;
}
function kvBlock(b, w){
	const p = kvPlan(b.items, w, b.variant === 'now' ? 90 : 0);
	const cell = (children, size, span)=>new TableCell({ width: { size, type: WidthType.DXA }, ...(span > 1 ? { columnSpan: span } : {}), margins: { top: 13, bottom: 13, left: b.variant === 'now' ? 90 : 0, right: 60 }, borders: { top: NONE, left: NONE, right: NONE, bottom: NONE }, ...(b.variant === 'now' ? { shading: { type: 'clear', color: 'auto', fill: 'FBF6EA' } } : {}), children: [para(children, LINE.kv)] });
	const vw = p.one - p.kw;
	const rows = p.rows.map((r)=>{
		const used = r.reduce((x, c)=>x + c.span, 0);
		const last = r.length - 1;
		return new TableRow({ cantSplit: true, children: r.map((c, i)=>{ const span = c.span + (i === last ? p.k - used : 0); return [cell([new TextRun({ text: c.it.k, color: MUTED, size: 14 })], p.kw, 1), cell(runs(c.it.v, { size: 16, ...(b.variant === 'now' ? { bold: true } : {}) }).concat(c.it.hint ? [new TextRun({ text: `  ${c.it.hint}`, color: '6E6554', size: 14 })] : []), vw + (span - 1) * p.one, span * 2 - 1)]; }).reduce((x, y)=>x.concat(y), []) });
	});
	return tableOf(Array.from({ length: p.k }, ()=>[p.kw, vw]).reduce((x, y)=>x.concat(y), []), rows);
}
// 五行力量:条形用底色格画(上下白边把条压细),任何文字处理软件里都一样
function barBlock(b, total){
	const N = 40;
	const kw = Math.max(420, (Math.max(...b.rows.map((r)=>textWidth(r[0].t))) + 1) * 95);
	const unit = Math.floor((total - kw - 700) / N);
	const max = Math.max(...b.rows.map((r)=>parseFloat(r[1].t) || 0), 1);
	const white = { style: 'single', size: 36, color: 'FFFFFF' };
	const cell = (children, w, opt = {})=>new TableCell({ width: { size: w, type: WidthType.DXA }, columnSpan: opt.span || 1, margins: { top: 0, bottom: 0, left: 0, right: 0 },
		borders: { top: opt.fill ? white : NONE, bottom: opt.fill ? white : NONE, left: NONE, right: NONE }, ...(opt.fill ? { shading: { type: 'clear', color: 'auto', fill: opt.fill } } : {}),
		children: [para(children, LINE.kv, { alignment: opt.right ? AlignmentType.RIGHT : AlignmentType.LEFT })] });
	const rows = b.rows.map((r)=>{
		const v = parseFloat(r[1].t) || 0;
		const n = v ? Math.min(N, Math.max(1, Math.round((v / max) * N))) : 0;
		return new TableRow({ cantSplit: true, children: [cell(runs(r[0], { size: 16 }), kw)].concat(n ? [cell([], unit * n, { span: n, fill: EL[r[0].el] || GOLD })] : [], n < N ? [cell([], unit * (N - n), { span: N - n, fill: 'F3EEE2' })] : [], [cell(runs(r[1], { size: 16 }), total - kw - unit * N, { right: true })]) });
	});
	return tableOf([kw].concat(Array(N).fill(unit), [total - kw - unit * N]), rows);
}
const boxed = (children, w, opt = {})=>new TableCell({ width: { size: w, type: WidthType.DXA }, margins: { top: 26, bottom: 26, left: 40, right: 40 }, verticalAlign: opt.top ? VerticalAlign.TOP : VerticalAlign.CENTER, borders: { top: NONE, left: NONE, right: opt.right || NONE, bottom: opt.bottom || line('E6DFD0', 4) }, ...(opt.fill ? { shading: { type: 'clear', color: 'auto', fill: opt.fill } } : {}), children });
const mid = (children, n)=>para(children, n, { alignment: AlignmentType.CENTER });
const pyOf = (c)=>(c && c.gz ? `${c.t}`.slice(c.gz.length).trim() : '');
const tiny = (t, color = '6E6554')=>new TextRun({ text: t, size: 13, color });
// 四柱:一柱一列
function pillarBlock(b, w){
	const kw = 900;
	const one = Math.floor((w - kw) / b.rows.length);
	const big = (c)=>{ const it = (c.items || []).find((x)=>x.gz) || (c.gz ? c : null); const other = (c.items || []).filter((x)=>!x.gz).map((x)=>x.t).join(' '); return [mid(it ? runs({ t: it.gz, gz: it.gz, el: it.el }, { size: 44 }) : runs(c), 520), mid([tiny([pyOf(it), other].filter(Boolean).join(' · '))], 190)]; };
	const rows = [new TableRow({ tableHeader: true, children: [boxed([para([], LINE.cell)], kw, { bottom: line(GOLD, 6) })].concat(b.rows.map((r)=>boxed([mid(runs(r[0], { size: 16, bold: true }), LINE.cell)], one, { bottom: line(GOLD, 6) }))) })];
	b.headers.slice(1).forEach((h, i)=>{
		if(!b.rows.some((r)=>(r[i + 1] || {}).t)){ return; }
		rows.push(new TableRow({ cantSplit: true, children: [boxed([para([new TextRun({ text: h, size: 14, color: MUTED })], LINE.cell)], kw, { top: true })].concat(b.rows.map((r)=>{
			const c = r[i + 1] || { t: '' };
			if(i < 2){ return boxed(big(c), one, {}); }
			return boxed(i === 2 && c.items && c.items.length > 1 ? c.items.map((x)=>mid(runs(x, { size: 16 }), LINE.cell)) : [mid(runs(c, { size: 16 }), LINE.cell)], one, { top: true });
		})) }));
	});
	return tableOf([kw].concat(b.rows.map(()=>one)), rows);
}
function pillarHeight(b, w){
	const one = (w - 900) / b.rows.length - 80 + 90;   // 去掉格子左右留白;折行函数自己再扣 90
	return b.headers.slice(1).reduce((a, h, i)=>{
		if(!b.rows.some((r)=>(r[i + 1] || {}).t)){ return a; }
		if(i < 2){ return a + 520 + 190 + 62; }
		const n = Math.max(1, ...b.rows.map((r)=>{ const c = r[i + 1] || {}; return i === 2 && c.items && c.items.length > 1 ? c.items.length : linesIn(c.t, one); }));
		return a + n * LINE.cell + 62;
	}, LINE.cell + 62);
}
// 大运 × 流年方阵。格子窄、宫名又长(英文)时,小限的干支另起一行:不从两个字中间折断
const LUCK_KEY = 760;
const luckTwo = (b, w)=>{ const room = Math.floor((w - LUCK_KEY) / b.cols.length) - 90; return b.rows.some((r)=>r.cells.some((c)=>c && c.god.t && textWidth(`${c.god.t} ${c.small.gz || ''}`) * 66 > room)); };
function luckBlock(b, w){
	const kw = LUCK_KEY;
	const two = luckTwo(b, w);
	const one = Math.floor((w - kw) / b.cols.length);
	const on = (i)=>(i === b.current ? 'FBF6EA' : '');
	const side = line('EFE9DC', 4);
	const rows = [new TableRow({ tableHeader: true, cantSplit: true, children: [boxed([para([], 200)], kw, { bottom: line(GOLD, 6) })].concat(b.cols.map((c, i)=>boxed(c.gz ? [mid([tiny([c.no.t, c.from.t].join(' · '), MUTED)], 180), mid(runs({ t: c.gz.gz, gz: c.gz.gz }, { size: 28, bold: true }), 330)].concat(pyOf(c.gz) ? [mid([tiny(pyOf(c.gz))], 180)] : [], [mid([tiny(c.gods.t)], 180), mid([tiny(c.age.t)], 180)]) : [mid([tiny(c.no.t, MUTED)], 200)], one, { top: true, fill: on(i), right: side, bottom: line(GOLD, 6) }))) })];
	b.rows.forEach((r)=>{
		rows.push(new TableRow({ cantSplit: true, children: [boxed([mid(runs(r.stem, { size: 18 }), 220), mid([tiny(r.god.t)], 180)], kw, {})].concat(r.cells.map((c, i)=>boxed(c ? [
			mid([tiny(c.year.t), tiny('  '), new TextRun({ text: c.age.t, size: 12, color: MUTED })], 180),
			mid(runs({ t: c.gz.gz, gz: c.gz.gz }, { size: 21, bold: true }), 250),
			...(two ? [mid([tiny(c.god.t)], 180), mid(runs({ t: c.small.gz, gz: c.small.gz }, { size: 13 }), 180)] : [mid([tiny(`${c.god.t} `)].concat(runs({ t: c.small.gz, gz: c.small.gz }, { size: 13 })), 180)]),
		] : [para([], 180)], one, { top: true, fill: c && c.now ? 'F2E2B8' : on(i), right: side }))) }));
	});
	return tableOf([kw].concat(b.cols.map(()=>one)), rows);
}
// 时期横轴:一行格子按长短分宽,当前一期着色
function periodBlock(b, w){
	const a = b.items[0].a;
	const z = b.items[b.items.length - 1].b;
	const ws = b.items.map((it)=>Math.max(60, Math.floor(((it.b - it.a) / (z - a)) * w)));
	ws[ws.indexOf(Math.max(...ws))] -= ws.reduce((x, y)=>x + y, 0) - w;
	const row = (f)=>new TableRow({ cantSplit: true, children: b.items.map((it, i)=>new TableCell({ width: { size: ws[i], type: WidthType.DXA }, margins: { top: 0, bottom: 0, left: 0, right: 0 }, ...f(it, ws[i]) })) });
	const white = { style: 'single', size: 8, color: 'FFFFFF' };
	return tableOf(ws, [
		row((it, one)=>({ borders: { top: NONE, bottom: NONE, left: white, right: NONE }, shading: { type: 'clear', color: 'auto', fill: it.on ? 'ECD9A8' : 'F3EEE2' }, children: [mid(textWidth(it.name.t) * UNIT + 60 <= one ? runs(it.name, { size: 16, ...(it.on ? { bold: true } : {}) }) : [], 270)] })),
		row((it, one)=>({ borders: { top: NONE, bottom: NONE, left: NONE, right: NONE }, children: [para([tickText(it.from.t, (t)=>textWidth(t) * 76 + 50 <= one)].filter(Boolean).map((t)=>tiny(t, MUTED)), 190)] })),
	]);
}
// 相位方阵:Word 里用字不用图形,哪台机器都显示得出
const ASP = { 0: ['合', 'Cnj'], 30: ['十二', 'SSx'], 45: ['半', 'SSq'], 60: ['六', 'Sxt'], 72: ['五', 'Qnt'], 90: ['刑', 'Sqr'], 120: ['拱', 'Tri'], 135: ['倍', 'Ses'], 150: ['梅', 'Qcx'], 180: ['冲', 'Opp'] };
const ASP_COLOR = { 0: INK, 60: '2F7D4A', 120: '2F7D4A', 90: 'C0392B', 180: 'C0392B' };
function gridBlock(b, w, lang){
	const kw = 460;
	const one = Math.floor((w - kw) / b.names.length);
	const side = line('E6DFD0', 4);
	const word = (x)=>new TextRun({ text: (ASP[x.deg] || [`${x.deg}°`, `${x.deg}°`])[lang === 'en' ? 1 : 0], size: 15, bold: true, color: ASP_COLOR[x.deg] || MUTED });
	const rows = [new TableRow({ children: [boxed([para([], 200)], kw, { bottom: line(GOLD, 6) })].concat(b.names.map((n)=>boxed([mid([new TextRun({ text: n.t, size: 15 })], 210)], one, { bottom: line(GOLD, 6) }))) })];
	b.names.forEach((n, r)=>{
		rows.push(new TableRow({ cantSplit: true, children: [boxed([mid([new TextRun({ text: n.t, size: 15 })], 210)], kw, {})].concat(b.names.map((_, c)=>{
			const x = b.cells[`${r}|${c}`];
			const fill = r === c ? 'F3EEE2' : (r < c ? 'FDFBF6' : '');
			if(!x || r === c){ return boxed([para([], 190)], one, { fill, right: side }); }
			return boxed(r > c ? [mid([word(x), tiny(` ${x.phase.t}`)], 200), mid([tiny(x.orb.t)], 170)] : [mid([word(x)].concat(x.over ? [tiny(x.over === 'row' ? ' ◂' : ' ▴', x.rule ? 'C0392B' : '6E6554')] : []), 200)], one, { fill, right: side });
		})) }));
	});
	return tableOf([kw].concat(b.names.map(()=>one)), rows);
}

// 一块在给定宽度里多高;放不下 → null
function blockHeight(b, w){
	if(b.type === 'table'){
		if(b.variant === 'bars'){ return b.rows.length * (LINE.kv + 84); }   // 条与条之间的白边
		if(b.variant === 'pillars'){ return w < 6000 ? null : pillarHeight(b, w); }
		// 整宽时照实量,不判「放不下」
		if(w < 10000 && (!canFold(b) || foldOf(b, w) === 1)){ const least = columnLeast(b); if(least > w || natural(b) > w * 2){ return null; } }
		return tableHeight(b, w);
	}
	if(b.type === 'luckgrid'){ const py = b.cols.some((c)=>pyOf(c.gz)); return w < 9000 ? null : (py ? 1950 : 1200) + b.rows.length * (luckTwo(b, w) ? 860 : 680); }
	if(b.type === 'periods'){ return w < 9000 ? null : 470 + (b.legend ? 190 : 0); }
	if(b.type === 'aspectgrid'){ return w < 4600 ? null : 300 + b.names.length * 420; }
	if(b.type === 'kvs'){ return kvPlan(b.items, w, b.variant === 'now' ? 90 : 0).h; }
	if(b.type === 'subhead'){ return LINE.h3 + 60; }
	const texts = b.type === 'list' ? b.items.map((it)=>it.t) : (b.type === 'quote' ? b.lines : [b.text]);
	return texts.reduce((x, t)=>x + linesIn(t, w * TEXT_ROOM) * LINE.text + 40, 0);
}
const columnLeast = (b)=>(b.variant === 'dossier' || b.variant === 'matrix' ? 8200 : b.headers.reduce((a, h, i)=>a + (Math.max(4, longestWord(h) * 0.86, ...b.rows.map((r)=>Math.min(26, solid((r[i] || {}).t)))) + ((b.aligns || [])[i] === 'right' ? 3.6 : 2.4)) * UNIT, 0));
// side:在并排的格子里。那里标题不能「与下段同页」—— 标题后面跟着表时,整格会被粘成一块,拆不了页,前一页就空出一大片
function blockNodes(b, w, lang, side, flow){
	if(b.type === 'table'){ return [b.variant === 'bars' ? barBlock(b, w) : (b.variant === 'pillars' && b.rows.length <= 5 ? pillarBlock(b, w) : tableBlock(b, w))]; }
	if(b.type === 'luckgrid'){ return [luckBlock(b, w)].concat(b.legend ? [para([tiny(b.legend, MUTED)], 190)] : []); }
	if(b.type === 'periods'){ return [periodBlock(b, w)].concat(b.legend ? [para([tiny(b.legend, MUTED)], 190)] : []); }
	if(b.type === 'aspectgrid'){ return [gridBlock(b, w, lang)].concat(b.legend ? [para([tiny(b.legend, MUTED)], 190)] : []); }
	if(b.type === 'kvs'){ return [kvBlock(b, w)]; }
	if(b.type === 'subhead'){ return [new Paragraph({ heading: HeadingLevel.HEADING_2, ...(side ? { keepNext: false } : {}), children: [new TextRun({ text: b.text })] })]; }
	const texts = b.type === 'list' ? b.items : (b.type === 'quote' ? b.lines.map((t)=>({ t })) : [{ t: b.text, strong: b.strong }]);
	return texts.filter((t)=>t.t).map((t)=>new Paragraph({ spacing: { ...exact(LINE.text), after: 40 }, ...(flow ? { widowControl: false } : {}), children: runs(t, { size: 17 }) }));
}
const gap = (n)=>new Paragraph({ spacing: exact(n), children: [] });
const heading = (t, side)=>new Paragraph({ heading: HeadingLevel.HEADING_1, ...(side ? { keepNext: false } : {}), children: [new TextRun({ text: t })] });
const SPANS = [4, 5, 6, 7, 8, 12];
// 并排栏里的小节:标题(与小标题)放进表的头几行,与表头、第一行内容连在一起,换页时不会只剩标题留在上一页
function intoHead(t, node){
	const grid = t instanceof Table ? t.root.find((x)=>x && x.rootKey === 'w:tblGrid') : null;
	const at = grid ? t.root.findIndex((x)=>x instanceof TableRow) : -1;
	if(at < 0){ return false; }
	t.root.splice(at, 0, new TableRow({ tableHeader: true, cantSplit: true, children: [new TableCell({ columnSpan: grid.root.length, margins: { top: 0, bottom: 0, left: 0, right: 0 }, borders: { top: NONE, left: NONE, right: NONE, bottom: NONE }, children: [node] })] }));
	return true;
}
function titled(title, nodes, side){
	return side && intoHead(nodes[0], heading(title, side)) ? nodes : [heading(title, side)].concat(nodes);
}
// 一节的各块;并排栏里,小标题后面紧跟着表的,收进那张表的头一行
function bodyNodes(blocks, w, lang, side){
	let sub = null;
	return blocks.reduce((out, b, i)=>{
		const nodes = blockNodes(b, w, lang, side);
		const space = i && b.type !== 'subhead' && blocks[i - 1].type !== 'subhead' ? [gap(100)] : [];
		if(side && b.type === 'subhead' && blocks[i + 1]){ const before = sub || []; sub = nodes; return out.concat(before); }
		const held = sub || [];
		sub = null;
		return out.concat(space, held.length && intoHead(nodes[0], held[0]) ? [] : held, nodes);
	}, []);
}

// 字体与标题样式、页眉页脚:一份报告一套
function stylesOf(lang){
	const font = FONTS[lang] || FONTS.hans;
	return {
		paragraphStyles: [{ id: 'Normal', name: 'Normal', quickFormat: true, run: { font, size: 17, color: INK } }, { id: 'ReportFoot', name: 'Report Foot', basedOn: 'Normal', run: { font, size: 14, color: MUTED } }],
		default: {
			document: { run: { font, size: 17, color: INK, language: { value: 'en-US', eastAsia: { hans: 'zh-CN', hant: 'zh-TW', ja: 'ja-JP', en: 'zh-CN' }[lang] || 'zh-CN' } }, paragraph: { spacing: { line: 250 } } },
			title: { run: { font, size: 38, bold: true, color: INK }, paragraph: { spacing: { before: 0, after: 0 } } },
			heading1: { run: { font, size: 21, bold: true, color: INK }, paragraph: { spacing: { before: 0, after: 60, line: LINE.h2, lineRule: 'exact' }, keepNext: true } },
			heading2: { run: { font, size: 17, bold: true, color: '4C4437' }, paragraph: { spacing: { before: 60, after: 40, line: LINE.h3, lineRule: 'exact' }, keepNext: true } },
		},
	};
}
function frameOf({ brand, foot, title, total }){
	const tabs = [{ type: TabStopType.RIGHT, position: total }];
	const small = (t)=>new TextRun({ text: t, color: MUTED, size: 14 });
	return {
		headers: { default: new Header({ children: [new Paragraph({ style: 'ReportFoot', tabStops: tabs, children: [small(brand), small('\t'), small(title)] })] }) },
		footers: { default: new Footer({ children: [new Paragraph({ style: 'ReportFoot', tabStops: tabs, children: [small(foot), small('\t'), new TextRun({ color: MUTED, size: 14, children: [PageNumber.CURRENT] }), small(' / '), new TextRun({ color: MUTED, size: 14, children: [PageNumber.TOTAL_PAGES] })] })] }) },
	};
}
// 别处排 Word 时用同一套尺寸与零件
export const docxKit = { INK, MUTED, GOLD, PAGE, MARGIN, LINE, UNIT, NONE, line, para, gap, tableOf, kvBlock, stylesOf, frameOf };

export async function buildReportDocx(doc, { paper = 'a4', figure = null, brand = '', foot = '' } = {}){
	const page = PAGE[paper] || PAGE.a4;
	const total = page.width - MARGIN.left - MARGIN.right;
	const col = (total - GAP * 11) / 12;
	const spanW = (s)=>Math.floor(col * s + GAP * (s - 1));
	const top = (doc.head || []).filter((it)=>it.top);
	const facts = (doc.head || []).filter((it)=>!it.top);
	const secs = paperSections(doc);
	const flowOne = (b)=>(b.type === 'kvs' ? b.items.reduce((z, it)=>z + linesIn(`${it.k}${it.v.t}`, spanW(6)) * LINE.kv + 40, 0) : blockHeight(b, spanW(6)));
	const flowOf = (f)=>500 + f.blocks.reduce((y, b)=>y + flowOne(b), 0) / 2;
	const tall = page.height - MARGIN.top - MARGIN.bottom - 360;
	// 大半页以内的成段文字排成左右两格(哪个软件都排得平);更长的用真正的分栏
	const flows = secs.filter((f)=>isFlowSection(f) && flowOf(f) > tall * 0.6);
	// 有分栏长文时「词义」放到最后:分栏之后要再接一段整宽的,Word 才会把末页两栏排平
	const tail = flows.length ? secs.find((x)=>x.id === 'ciyi') : null;
	// 两栏长文不守「段落至少两行同栏」:守着的话末页剩几行时分不平,会多出一张只有半栏字(甚至全白)的纸
	const flowNodes = (b)=>(b.type === 'kvs' ? b.items.map((it)=>new Paragraph({ spacing: { ...exact(LINE.kv), after: 40 }, widowControl: false, children: [new TextRun({ text: `${it.k}　${it.v.t}`, size: 15, color: '6E6554' })] })) : blockNodes(b, spanW(6), doc.lang, false, true));
	// 与 PDF 同一套拼版:每块按估算的高度比较各种并排法
	const measure = ()=>{
	const mods = [];
	const add = (m)=>{ const o = { i: mods.length, kind: 'block', h: {}, slack: {}, only: [], split: false, rows: 0, ...m }; mods.push(o); return o; };
	const pic = figure && figure.dataUrl ? dataUrlToUint8Array(figure.dataUrl) : null;
	if(pic){
		const m = add({ kind: 'fig' });
		const most = figure.wide ? 8800 : 6400;
		(figure.wide || figure.width > figure.height * 1.9 ? [12] : [6, 7, 12]).forEach((s)=>{ const k = Math.min(spanW(s) / figure.width, most / figure.height); m.h[s] = figure.height * k + 60; m.slack[s] = 1 - figure.width * k / spanW(s); });
		m.nodes = (s)=>{ const k = Math.min(spanW(s) / figure.width, most / figure.height) / 15; return [new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({ type: 'png', data: pic, transformation: { width: Math.round(figure.width * k), height: Math.round(figure.height * k) } })] })]; };
	}
	const block = (title, blocks, part, lead)=>{
		const only = ((blocks.find((b)=>b.span) || {}).span || '').split(',').filter(Boolean).map(Number);
		const rows = Math.max(0, ...blocks.filter((b)=>b.type === 'table').map((b)=>b.rows.length));
		const m = add({ part, rows, split: rows > 5, lead: !!lead });
		SPANS.forEach((s)=>{
			const off = only.length && !only.includes(s);
			if(off && s !== 12){ return; }
			const w = spanW(s);
			const hs = blocks.map((b)=>blockHeight(b, w));
			if(hs.some((h)=>h === null) && s !== 12){ return; }
			const high = hs.reduce((a, h)=>a + (h || 600) + 90, 0) + (title ? LINE.h2 + 60 : 0);
			if(off){ m.wide = high / 15; return; }   // 指定的窄栏找不到同伴时,排通栏用这个高度(排法函数按像素算)
			m.h[s] = high;
			const t = blocks.filter((b)=>b.type === 'table' && !b.variant).map((b)=>natural(b) * foldOf(b, w) / w);
			m.slack[s] = t.length ? Math.max(0, 0.86 - Math.min(1, Math.max(...t))) : 0;
		});
		m.title = title;
		const body = (s)=>bodyNodes(blocks, spanW(s), doc.lang, s !== 12);
		m.nodes = (s, bare)=>(title && !bare ? titled(title, body(s), s !== 12) : body(s));
	};
	if(facts.length){ block('', [{ type: 'kvs', items: facts }], 'head'); }
	secs.filter((s)=>s !== tail && !isFlowSection(s)).forEach((s)=>blockGroups(s).forEach((g, i)=>block(i ? '' : s.title, g, s.part, s.lead)));
	secs.filter((s)=>isFlowSection(s) && !flows.includes(s)).forEach((s)=>{
		const m = add({ part: s.part });
		m.h[12] = flowOf(s); m.slack[12] = 0;
		m.nodes = ()=>{
			// 从中间附近的小标题处分开,两边差得最少
			const hs = s.blocks.map(flowOne);
			const all = hs.reduce((x, y)=>x + y, 0);
			let cut = 1; let best = Infinity; let run = 0;
			s.blocks.forEach((b, i)=>{ const d = Math.abs(all / 2 - run) + (b.type === 'subhead' || (s.blocks[i - 1] || {}).type !== 'subhead' ? 0 : 9999); if(i && d < best){ best = d; cut = i; } run += hs[i]; });
			const side = (l)=>new TableCell({ width: { size: spanW(6), type: WidthType.DXA }, margins: { top: 0, bottom: 0, left: 0, right: 0 }, borders: { top: NONE, left: NONE, right: NONE, bottom: NONE }, children: [].concat(...l.map(flowNodes)) });
			return [heading(s.title), tableOf([spanW(6), GAP, spanW(6)], [new TableRow({ children: [side(s.blocks.slice(0, cut)), new TableCell({ width: { size: GAP, type: WidthType.DXA }, borders: { top: NONE, left: NONE, right: NONE, bottom: NONE }, children: [para([], 100)] }), side(s.blocks.slice(cut))] })])];
		};
	});
	// 排法函数里的分寸按像素写,这里换算过去(1 像素 = 15 缇)
	const px = mods.map((m)=>({ ...m, h: Object.keys(m.h).reduce((o, k)=>({ ...o, [k]: m.h[k] / 15 }), {}) }));
	const plan = makePlanner(px, (tall - 930) / 15, tall / 15, VGAP / 15).plan(mods.map((m)=>m.i), 0, 0);
	return { mods, plan };
	};
	// 先按最紧的行距定页数,再把行距放到不多出一页为止
	PADY = 20;
	let { mods, plan } = measure();
	// 末页只剩一点:行距再收一档,收得回来就省下这一页
	const flowTall = flows.reduce((x, f)=>x + flowOf(f), 0) + (tail ? tail.blocks.reduce((x, b)=>x + (blockHeight(b, total) || 600) + 90, 180 + LINE.h2) : 0);
	const whole1 = (pl)=>(pl.pages - 1) * tall + pl.y * 15 + flowTall;
	// 连同末尾两栏长文一共几页。各家文字处理软件折行略有出入,估算上下差得到百分之五
	const pagesOf = (pl, by = 1)=>Math.ceil(whole1(pl) * by / tall);
	const unsure = (pl)=>pagesOf(pl, 1.05) > pagesOf(pl);   // 正好排到页边上:多一点就多出一页
	if(whole1(plan) > tall && (whole1(plan) % tall < tall * 0.45 || unsure(plan))){
		PADY = 8;
		const next = measure();
		if(pagesOf(next.plan) < pagesOf(plan) || (unsure(plan) && pagesOf(next.plan) === pagesOf(plan))){ ({ mods, plan } = next); }else{ PADY = 20; ({ mods, plan } = measure()); }
	}
	const least = pagesOf(plan, 1.05);
	const pages = plan.pages;
	for(let pad = PADY + 6; pad <= 44 && !unsure(plan); pad += 6){
		PADY = pad;
		const next = measure();
		if(pagesOf(next.plan, 1.05) > least || next.plan.pages > pages){ PADY = pad - 6; ({ mods, plan } = measure()); break; }
		({ mods, plan } = next);
	}
	const tabs = [{ type: TabStopType.RIGHT, position: total }];
	const kids = [new Paragraph({ heading: HeadingLevel.TITLE, tabStops: tabs, border: { bottom: line(GOLD, 10) }, children: [new TextRun({ text: doc.title })].concat(doc.subject ? [new TextRun({ text: `  ${doc.subject}`, size: 21, bold: false, color: '5D5547' })] : [], top.length ? [new TextRun({ text: `\t${top.map((it)=>it.v.t).join('　')}`, size: 15, bold: false, color: '6E6554' })] : []) }), gap(150)];
	plan.filter((q)=>q.b).forEach((q)=>{
		const { t, c } = q.b;
		if(t.length === 1){ kids.push(...mods[c[0][0]].nodes(12), gap(VGAP)); return; }
		// 各栏都有标题:标题自成一行,与下一行同页 —— 内容照样能拆页,标题不会单独留在页底
		const lead = c.every((l)=>mods[l[0]].title);
		const plain = { margins: { top: 0, bottom: 0, left: 0, right: 0 }, borders: { top: NONE, left: NONE, right: NONE, bottom: NONE } };
		// 中间那格放一行 720 缇高的空段:页底剩得比这还少时整行挪到下一页,不会只断出一条空边、把标题留在上一页
		const rowOf = (make, least)=>t.reduce((l, s, i)=>l.concat(i ? [new TableCell({ width: { size: GAP, type: WidthType.DXA }, ...plain, children: [para([], least)] })] : [], [new TableCell({ width: { size: spanW(s), type: WidthType.DXA }, ...plain, children: make(s, i) })]), []);
		// 格子里最后必须是段落:留一条几乎没有高度的
		const body = rowOf((s, i)=>[].concat(...c[i].map((id, n)=>(n ? [gap(VGAP)] : []).concat(mods[id].nodes(s, lead && !n)))).concat([gap(20)]), q.b.h < 110 ? 100 : 720);
		kids.push(tableOf(t.map((s, i)=>(i ? [GAP, spanW(s)] : [spanW(s)])).reduce((x, y)=>x.concat(y), []), (lead ? [new TableRow({ cantSplit: true, children: rowOf((s, i)=>[heading(mods[c[i][0]].title)], 100) })] : []).concat([new TableRow({ cantSplit: q.b.h < 110, children: body })])), gap(VGAP));
	});
	// 末尾那一段只留一丝高:正好排满时不会多出一张白页
	kids.pop();
	kids.push(gap(20));
	const frame = frameOf({ brand, foot, title: doc.title, total });
	const base = { page: { size: page, margin: MARGIN } };
	const sections = [{ properties: base, ...frame, children: kids }];
	// 成段的原文用真正的两栏,改字之后 Word 自己会重排
	flows.forEach((s)=>{
		// 标题放在左栏头上:单独成一节的话,「与下段同页」管不到下一节,标题会落单在页底
		sections.push({ properties: { ...base, type: SectionType.CONTINUOUS, column: { count: 2, space: 340 } }, children: [heading(s.title)].concat(...s.blocks.map(flowNodes)) });
	});
	if(flows.length){ sections.push({ properties: { ...base, type: SectionType.CONTINUOUS }, children: tail ? [gap(120), heading(tail.title)].concat(...tail.blocks.map((b)=>blockNodes(b, total, doc.lang)), [gap(20)]) : [gap(20)] }); }
	const file = new Document({ title: doc.title, creator: brand || 'Horosa', styles: stylesOf(doc.lang), sections });
	return Packer.toBlob(file);
}
