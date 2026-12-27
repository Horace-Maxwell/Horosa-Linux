// 译好的导出文档 → 版式化 HTML。分页版(PDF 用,固定页面)与连续版(网页报告)同一套样式。
import { textWidth, tickText, SHORT, UNIT_CELL } from './renderText';
import { elementOf } from './ganzhi';
import { WUXING_HEX } from '../../../constants/wuxingColors';

export const PAPERS = { a4: { w: 794, h: 1123, pt: [595.28, 841.89] }, letter: { w: 816, h: 1056, pt: [612, 792] } };
const EL_CLASS = { 木: 'w', 火: 'f', 土: 'e', 金: 'm', 水: 'a' };
const EL_COLOR = WUXING_HEX.light;   // 纸是白的:与页面亮色主题同一份
const FONT_STACK = {
	hans: '"HorosaSign","PingFang SC","Hiragino Sans GB","Noto Sans CJK SC","Microsoft YaHei","Source Han Sans SC","HorosaRareCJK",sans-serif',
	hant: '"HorosaSign","PingFang TC","Hiragino Sans CNS","Noto Sans CJK TC","Microsoft JhengHei","Source Han Sans TC","HorosaRareCJK",sans-serif',
	ja: '"HorosaSign","Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans CJK JP","Yu Gothic","Meiryo","HorosaRareCJK",sans-serif',
	en: '-apple-system,"Helvetica Neue",Arial,"PingFang SC","Noto Sans CJK SC","Microsoft YaHei","HorosaRareCJK",sans-serif',
};
// 加粗的 ° ′ ″ 在中日文黑体里会落到另一款全宽的字(13°  49′),圆点则忽大忽小:这几个记号单独指定字形
const SIGN_FACE = [['100 400', 'local("PingFangSC-Regular"),local("PingFang SC")', 'U+B0,U+2032-2033,U+25A0-25FF'], ['500 900', 'local("HelveticaNeue-Bold"),local("Arial-BoldMT"),local("Arial Bold")', 'U+B0,U+2032-2033'], ['500 900', 'local("PingFangSC-Regular"),local("PingFang SC")', 'U+25A0-25FF']]
	.map(([w, src, range])=>`@font-face{font-family:HorosaSign;font-weight:${w};src:${src};unicode-range:${range}}`).join('');
export const HTML_LANG = { hans: 'zh-Hans', hant: 'zh-Hant', ja: 'ja', en: 'en' };
// 简体、繁体原文共用这一个标法:只管句读落在格子左下还是正中
const HAN_TEXT = /[\u4e00-\u9fff][，。；：！？、]/;
const zhOf = (l)=>(HAN_TEXT.test(l) && !/[\u3041-\u30fa]/.test(l) ? ' lang="zh-Hans"' : '');
const esc = (s)=>`${s === undefined || s === null ? '' : s}`.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// 干支着色:逐字按五行上色,拼音照旧
function gzHtml(c){
	const text = `${c.t}`;
	const g = `${c.gz || ''}`;
	if(!g || text.indexOf(g) !== 0){ return esc(text); }
	const colored = g.split('').map((ch)=>{ const el = c.el && g.length === 1 ? c.el : elementOf(ch); return EL_CLASS[el] ? `<span class="${EL_CLASS[el]}">${esc(ch)}</span>` : esc(ch); }).join('');
	const tail = text.slice(g.length);
	const all = colored + (c.el && tail === c.el ? `<span class="${EL_CLASS[c.el] || ''}">${esc(tail)}</span>` : esc(tail));
	return tail && textWidth(text) <= 20 ? `<span class="k0">${all}</span>` : all;   // 「甲辰 Jia Chen (day)」干支与读音同在一行
}
// 日期、时刻不从中间断开
const keepDates = (s)=>esc(s).replace(/-?\d{1,5}-\d\d-\d\d(?: \d\d:\d\d(?::\d\d)?)?/g, (m)=>`<span class="k0">${m}</span>`);
// 列头:连写的片假名词整个不断开
const headHtml = (s)=>esc(s).replace(/[ァ-ヺー]{2,9}/g, '<span class="k0">$&</span>');
// 一爻:阳爻一整条,阴爻中间断开;老阳加圈、老阴加叉
const yaoSvg = (c)=>`<svg class="yao" viewBox="0 0 46 10"><path d="${c.yao === 1 ? 'M1 5h30' : 'M1 5h12.5M18.5 5H31'}" stroke="${c.move ? '#c0392b' : '#23201b'}" stroke-width="3.4"/>${c.move === 'o' ? '<circle cx="39" cy="5" r="2.7" fill="none" stroke="#c0392b" stroke-width="1.1"/>' : (c.move === 'x' ? '<path d="M36.6 2.6l4.8 4.8M41.4 2.6l-4.8 4.8" stroke="#c0392b" stroke-width="1.1"/>' : '')}</svg>`;
// 时期横轴:每期按长短占宽,放不下名字的只留色块(名字在下面的表里都有)
function periodsHtml(b){
	const a = b.items[0].a;
	const z = b.items[b.items.length - 1].b;
	const pct = (v)=>Math.round(((v - a) / (z - a)) * 1e4) / 100;
	const fits = (t, w)=>textWidth(t) * 5.3 + 6 <= w * 7;
	const seg = b.items.map((it)=>{ const w = pct(it.b) - pct(it.a); return `<div class="${it.on ? 'on' : ''}" style="width:${w}%"><b>${fits(it.name.t, w) ? cellHtml(it.name) : ''}</b><small>${esc(tickText(it.from.t, (t)=>textWidth(t) * 5.4 + 4 <= w * 7))}</small></div>`; }).join('');
	const at = pct(b.now);
	return `<div class="prd"><div class="sg">${seg}</div>${at > 0 && at < 100 ? `<u style="left:${at}%"></u>` : ''}</div>${b.legend ? `<p class="lgd">${esc(b.legend)}</p>` : ''}`;
}
export function cellHtml(c){
	if(!c || !c.t || c.t === '—'){ return ''; }   // 版面上空格就是空格,不印横线
	let h;
	if(c.yao){ return yaoSvg(c); }
	if(c.gz){ h = gzHtml(c); }
	else if(c.items && c.items.some((x)=>x.gz || x.items)){
		// 并列项里有干支:逐项上色,原来的连接符从整段里取回
		let rest = `${c.t}`;
		h = c.items.map((x)=>{ const at = rest.indexOf(x.t); const pre = at > 0 ? rest.slice(0, at) : ''; rest = rest.slice(Math.max(0, at) + x.t.length); return esc(pre) + cellHtml(x); }).join('') + esc(rest);
	}else if(c.items && c.items.length > 1){
		// 并列项各自不从中间断开(太长的照常折行)
		let rest = `${c.t}`;
		h = c.items.map((x, i)=>{
			const at = rest.indexOf(x.t);
			const pre = at > 0 ? rest.slice(0, at) : '';
			rest = rest.slice(Math.max(0, at) + x.t.length);
			// 连接号跟着前一项走,不单独落到下一行
			const next = c.items[i + 1];
			const k = next ? rest.indexOf(next.t) : -1;
			const tie = (k > 0 ? rest.slice(0, k) : '').replace(/\s+$/, '');
			rest = rest.slice(tie.length);
			const own = x.t + tie;
			return esc(pre) + (textWidth(x.t) <= 24 ? `<span class="k0">${esc(own)}</span>` : esc(own));
		}).join('') + esc(rest);
	}else{ h = esc(c.t); }
	h = h.replace(/\(([\u4e00-\u9fff]{1,8})\)/g, '<span class="k0">($1)</span>').replace(/; ([\u4e00-\u9fff]{1,8}\))/g, '; <span class="k0">$1</span>');   // 英文里附的原文不从中间断开
	if(c.strong){ h = `<b>${h}</b>`; }
	const zh = c.han && HAN_TEXT.test(c.t) ? ' lang="zh-Hans"' : '';   // 英文版里照登的中文原文:标点按中文排,不居中
	return c.mute || c.quote ? `<span class="q"${zh}>${h}</span>` : (zh ? `<span${zh}>${h}</span>` : h);
}

// 短列不折行(列头太长的让列头自己折);放不下时由拼版改用更宽的一档,不在这里猜
function colKinds(b){
	return b.headers.map((h, i)=>{
		const col = b.rows.map((r)=>`${(r[i] || {}).t || ''}`);
		const w = Math.max(0, ...col.map((t)=>textWidth(t)));
		return { w, keep: w <= SHORT || (w <= 19 && col.every((t)=>!t || t === '—' || UNIT_CELL.test(t))), head: textWidth(h) <= Math.min(16, Math.max(8, w + 2)) };   // 列头太长的一律可折:列多时不把表撑出页外
	});
}
// 一列全是同一档空白的,格子留白;空白不印横线
function tableHtml(b){
	const kinds = colKinds(b);
	const cls = (i, on, more)=>{ const k = [more, i && (b.aligns || [])[i] === 'right' ? 'n' : '', on ? 'k0' : ''].filter(Boolean).join(' '); return k ? ` class="${k}"` : ''; };
	const strongRow = (r)=>r.length && r.every((c)=>!c.t || c.strong);
	const col = b.widths ? `<colgroup>${b.widths.map((w)=>`<col style="width:${w}%">`).join('')}</colgroup>` : '';
	const top = b.groups ? `<tr class="gr">${b.groups.map((g)=>`<th colspan="${g.n}">${esc(g.t)}</th>`).join('')}</tr>` : '';
	const attrs = [b.variant === 'matrix' || b.variant === 'dossier' ? ` class="${b.variant === 'matrix' ? 'mx' : 'dos'}"` : '', b.one || b.widths || b.groups || b.variant ? ' data-one="1"' : ''].join('');
	return `<table${attrs}>${col}<thead>${top}<tr>${b.headers.map((h, i)=>`<th${cls(i, kinds[i].head)}>${headHtml(h)}</th>`).join('')}</tr></thead><tbody>${b.rows.map((r, n)=>`<tr${[strongRow(r) ? 'on' : '', (b.breaks || []).includes(n) ? 'gap' : ''].filter(Boolean).join(' ') ? ` class="${[strongRow(r) ? 'on' : '', (b.breaks || []).includes(n) ? 'gap' : ''].filter(Boolean).join(' ')}"` : ''}>${r.map((c, i)=>`<td${cls(i, kinds[i].keep && b.variant !== 'dossier', !kinds[i].keep && kinds[i].w > SHORT && kinds[i].w <= 26 ? 'k1' : '')}>${cellHtml(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
// 四柱:一柱一列,干支放大,其余逐项一行
function pillarsHtml(b){
	const split = (c)=>{ const it = (c.items || []).find((x)=>x.gz); const other = (c.items || []).filter((x)=>!x.gz).map((x)=>x.t).join(' '); return { gz: it || (c.gz ? c : null), other }; };
	const big = (c)=>{
		const s = split(c);
		const g = s.gz ? `<span class="${EL_CLASS[s.gz.el || elementOf(`${s.gz.gz}`.charAt(0))] || ''}">${esc(s.gz.gz)}</span>` : esc(c.t);
		const py = s.gz ? `${s.gz.t}`.slice(`${s.gz.gz}`.length).trim() : '';
		return { g, small: [py, s.other].filter(Boolean).join(' · ') };
	};
	const rows = b.headers.slice(1).map((h, i)=>{
		const col = i + 1;
		if(!b.rows.some((r)=>(r[col] || {}).t)){ return ''; }
		return `<tr><th>${esc(h)}</th>${b.rows.map((r)=>{
			const c = r[col] || { t: '' };
			if(col === 1 || col === 2){ const x = big(c); return `<td class="g">${x.g}${x.small ? `<small>${esc(x.small)}</small>` : ''}</td>`; }
			if(c.items && c.items.length > 1){ return `<td>${c.items.map((x)=>`<span class="li">${cellHtml(x)}</span>`).join(' ')}</td>`; }
			return `<td>${cellHtml(c)}</td>`;
		}).join('')}</tr>`;
	}).join('');
	return `<table class="pil" data-one="1"><thead><tr><th></th>${b.rows.map((r)=>`<th>${cellHtml(r[0])}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`;
}
function barsHtml(b){
	const max = Math.max(1, ...b.rows.map((r)=>parseFloat(r[1].t) || 0));
	return `<div class="bars">${b.rows.map((r)=>{ const v = parseFloat(r[1].t) || 0; return `<div class="bar"><span>${cellHtml(r[0])}</span><u><s style="width:${((v / max) * 100).toFixed(1)}%;background:${EL_COLOR[r[0].el] || '#a97a24'}"></s></u><span class="n">${esc(r[1].t)}</span></div>`; }).join('')}</div>`;
}
// 大运 × 流年:一列一步大运,一行一个年尾数
function luckGridHtml(b){
	const gzB = (c)=>`<b>${gzHtml({ t: c.gz || c.t, gz: c.gz || c.t })}</b>`;
	const py = (c)=>(c.gz ? `${c.t}`.slice(c.gz.length).trim() : '');
	const on = (i)=>(i === b.current ? ' class="on"' : '');
	const head = b.cols.map((c, i)=>`<th${on(i)}>${c.gz ? `<small>${esc([c.no.t, c.from.t].filter(Boolean).join(' · '))}</small>${gzB(c.gz)}${py(c.gz) ? `<small>${esc(py(c.gz))}</small>` : ''}<small>${esc(c.gods.t)}</small><small class="q">${esc(c.age.t)}</small>` : `<small>${esc(c.no.t)}</small>`}</th>`).join('');
	const body = b.rows.map((r)=>`<tr><th>${gzHtml(r.stem)}<small>${esc(r.god.t)}</small></th>${r.cells.map((c, i)=>(c ? `<td class="${[i === b.current ? 'on' : '', c.now ? 'here' : ''].filter(Boolean).join(' ')}"><i>${esc(c.year.t)}<em>${esc(c.age.t)}</em></i><b>${gzHtml({ t: c.gz.gz || c.gz.t, gz: c.gz.gz || c.gz.t })}</b><small>${py(c.gz) ? `${esc(py(c.gz))}<br>` : ''}${esc(c.god.t)}<br>${gzHtml({ t: c.small.gz || c.small.t, gz: c.small.gz || c.small.t })}</small></td>` : `<td${on(i)}></td>`)).join('')}</tr>`).join('');
	return `<table class="lg" data-one="1"><thead><tr><th></th>${head}</tr></thead><tbody>${body}</tbody></table>${b.legend ? `<p class="lgd">${esc(b.legend)}</p>` : ''}`;
}
// 相位方阵:左下 = 度数相位,右上 = 星座相位
const GLYPH = { 0: '<circle cx="5" cy="7" r="2.6"/><path d="M6.9 5.1 10 2"/>', 60: '<path d="M6 1.5v9M2.1 3.8l7.8 4.5M9.9 3.8 2.1 8.3"/>', 90: '<path d="M2.2 2.2h7.6v7.6H2.2z"/>', 120: '<path d="M6 2 10.4 9.8H1.6z"/>', 180: '<circle cx="3.6" cy="8.4" r="2"/><circle cx="8.4" cy="3.6" r="2"/><path d="M5 7l2-2"/>', 45: '<path d="M2 9.6h8M2 9.6 8.6 3"/>', 135: '<path d="M2.4 3h7v7h-7zM9.4 3l2-2"/>', 30: '<path d="M2 9.6h8M6 9.6V6M2.6 4.2 6 9.6l3.4-5.4"/>', 150: '<path d="M2 2.6h8M6 2.6v3.6M2.6 8.4 6 2.6l3.4 5.8"/>', 72: '<path d="M6 1.8 10.2 5 8.6 10H3.4L1.8 5z"/>' };
const A_COLOR = { 0: '#23201b', 60: '#2f7d4a', 90: '#c0392b', 120: '#2f7d4a', 180: '#c0392b' };
export const glyph = (deg)=>(GLYPH[deg] ? `<svg class="gl" viewBox="0 0 12 12" fill="none" stroke="${A_COLOR[deg] || '#8c8371'}" stroke-width="1.15">${GLYPH[deg]}</svg>` : `<em>${deg}°</em>`);
function aspectGridHtml(b){
	const n = b.names.length;
	const cell = (r, c)=>{
		if(r === c){ return '<td class="dg"></td>'; }
		const x = b.cells[`${r}|${c}`];
		if(!x){ return `<td class="${r > c ? 'lo' : 'up'}"></td>`; }
		if(r > c){ return `<td class="lo">${glyph(x.deg)}<i>${esc(x.phase.t)}</i><small>${esc(x.orb.t)}</small></td>`; }
		return `<td class="up${x.rule ? ' ru' : ''}">${glyph(x.deg)}${x.over ? `<i>${x.over === 'row' ? '◂' : '▴'}</i>` : ''}</td>`;
	};
	return `<table class="ag" data-one="1"><thead><tr><th></th>${b.names.map((x)=>`<th>${esc(x.t)}</th>`).join('')}</tr></thead><tbody>${Array.from({ length: n }, (_, r)=>`<tr><th>${esc(b.names[r].t)}</th>${Array.from({ length: n }, (__, c)=>cell(r, c)).join('')}</tr>`).join('')}</tbody></table>${b.legend ? `<p class="lgd">${esc(b.legend)}</p>` : ''}`;
}
// 说明长、标签也长的一行:标签占去一半以上时,说明另起一行排满栏宽(不挤成一条窄柱)
const longText = (it)=>[...`${(it.v && it.v.t) || ''}${it.hint || ''}`].reduce((n, c)=>n + (c > '\u2e7f' ? 2 : 1), 0) > 44;
function kvsHtml(b){
	const n = lenOf(b.items);
	const kw = n * (n > 13 ? 4.75 : 5) + 8;
	return `<div class="kvs${b.variant === 'now' ? ' now' : ''}" style="--kw:${Math.round(kw)}px">${b.items.map((it)=>`<div${longText(it) ? ' class="kvw"' : ''}><i>${esc(it.k)}</i><span>${cellHtml(it.v)}${it.hint ? ` <small>${keepDates(it.hint)}</small>` : ''}</span></div>`).join('')}</div>`;
}
const lenOf = (items)=>Math.max(0, ...items.map((it)=>textWidth(it.k)).filter((w)=>w <= 20));
export function blockHtml(b){
	if(b.type === 'table'){
		if(b.variant === 'pillars' && b.rows.length <= 5){ return pillarsHtml(b); }
		if(b.variant === 'bars'){ return barsHtml(b); }
		return tableHtml(b);
	}
	if(b.type === 'luckgrid'){ return luckGridHtml(b); }
	if(b.type === 'periods'){ return periodsHtml(b); }
	if(b.type === 'aspectgrid'){ return aspectGridHtml(b); }
	if(b.type === 'kvs'){ return kvsHtml(b); }
	if(b.type === 'list'){ return `<div class="ls">${b.items.map((it)=>`<p>${cellHtml(it)}</p>`).join('')}</div>`; }
	if(b.type === 'quote'){ return `<div class="qt">${b.lines.map((l)=>`<p${zhOf(l)}>${esc(l)}</p>`).join('')}</div>`; }
	if(b.type === 'subhead'){ return `<h3>${esc(b.text)}</h3>`; }
	if(b.strong){ return `<p class="mini">${esc(b.text)}</p>`; }
	return `<div class="ls"><p>${esc(b.text)}</p></div>`;
}

// 内容只有大半页的报告把字号整体放大一档排满(倍数 --z 由拼版脚本定);时期横轴的字宽在这边就算好了,不跟着放
const scalable = (css)=>css.replace(/([^{}]+)\{([^{}]*)\}/g, (all, sel, body)=>(/\.prd|^html/.test(sel.trim()) ? all : `${sel}{${body.replace(/(^|;)(border[^:]*|box-shadow|border-radius):[^;]*/g, (x)=>x.replace(/px/g, 'PX')).replace(/(-?\d*\.?\d+)px/g, 'calc($1px*var(--z,1))').replace(/PX/g, 'px')}}`));
export function reportCss({ lang = 'hans', paper = 'a4', paged = true } = {}){
	const p = PAPERS[paper] || PAPERS.a4;
	const en = lang === 'en';
	const base = `*{box-sizing:border-box;margin:0;padding:0}html{-webkit-text-size-adjust:100%}
${SIGN_FACE}
body{font-family:${FONT_STACK[lang] || FONT_STACK.hans};color:#23201b;background:#fff;font-size:11.2px;line-height:1.4;-webkit-print-color-adjust:exact;print-color-adjust:exact;font-variant-numeric:lining-nums;line-break:strict}
#out,.lab{font-size:11.2px}
i,em,small,u,s{font-style:normal;text-decoration:none}
.ttl{display:flex;align-items:baseline;gap:14px;border-bottom:1.3px solid #a97a24;padding-bottom:7px}h1{font-size:25px;line-height:1.15;font-weight:600;letter-spacing:.01em}.ttl .sub{font-size:13.5px;color:#5d5547}.ttl .one i{font-style:normal;display:inline-block;margin-left:1.1em}.ttl .one{margin-left:auto;font-size:10.4px;color:#6e6554;text-align:right;line-height:1.5}
h2{font-size:14px;font-weight:600;line-height:1.25;margin:0 0 5px}h3{font-size:11.4px;font-weight:600;line-height:1.3;margin:0 0 4px;color:#4c4437}*+h3{margin-top:9px}.mini{font-weight:600;margin:5px 0 2px}
table{width:100%;border-collapse:collapse;font-size:10.7px;line-height:1.3}.m>*+table,.m>*+.kvs,.m>*+.nup,.m>*+.ls{margin-top:7px}.m>h2+*,.m>h3+*{margin-top:0!important}
th{font-weight:400;font-size:9.4px;line-height:1.25;color:#8c8371;text-align:left;padding:0 8px 2.5px 0;border-bottom:.9px solid #a97a24;vertical-align:bottom}
td{padding:calc(1.9px + var(--rp,0px)) 8px calc(1.9px + var(--rp,0px)) 0;border-bottom:.5px solid #e9e3d5;vertical-align:top;overflow-wrap:break-word}th:last-child,td:last-child{padding-right:0}tbody tr:last-child td{border-bottom:.7px solid #cfc4ac}
td.n,th.n{text-align:right;font-variant-numeric:tabular-nums;padding-right:12px}td.n:last-child,th.n:last-child{padding-right:0}.k0,x-w{white-space:nowrap}tr.on td{background:#fbf6ea}td b{font-weight:600}tr.gap td{padding-top:calc(6px + var(--rp,0px))}
.gr th{border-bottom:0;padding-bottom:1px;color:#4c4437}
.kvs{display:grid;gap:calc(2.4px + var(--rp,0px)*1.6) 14px;align-items:start}.kvs>div{display:flex;min-width:0;font-size:10.9px;line-height:1.36}.kvs i{flex:none;min-width:calc(var(--kw,40px)*var(--z,1));padding-right:7px;font-size:9.6px;line-height:14.9px;color:#8c8371}.kvs span{min-width:0;overflow-wrap:break-word}.kvs>.kvw{flex-wrap:wrap}.kvs>.kvw>span{flex:1 1 52%}.kvs small{color:#6e6554;font-size:9.8px}
.kvs.now{background:#fbf6ea;padding:7px 10px;border-radius:4px}.kvs.now span{font-weight:600}.kvs.now small{font-weight:400}
.w{color:${EL_COLOR.木}}.f{color:${EL_COLOR.火}}.e{color:${EL_COLOR.土}}.m{color:inherit}span.m{color:${EL_COLOR.金}}.a{color:${EL_COLOR.水}}.q{color:#6e6554}
.nup{display:grid;gap:0 20px;align-items:start}
.pil{table-layout:fixed;text-align:center}.pil thead th{text-align:center;font-size:10.6px;color:#23201b;font-weight:600}.pil th:first-child{width:${en ? 78 : 56}px;text-align:left}.pil tbody th{border-bottom:.5px solid #e9e3d5;vertical-align:top;padding-top:calc(2.5px + var(--rp,0px))}.pil td{padding-left:3px;padding-right:3px!important}.pil .g{font-size:33px;line-height:1.12;padding:3px 0 2px}.pil .g small{display:block;font-size:9.8px;line-height:1.35;color:#5d5547}.pil .li{white-space:nowrap;margin:0 2px}
.bar{display:grid;grid-template-columns:${en ? 40 : 20}px 1fr 40px;align-items:center;gap:8px;padding:calc(1.6px + var(--rp,0px)) 0;font-size:10.8px}.bar u{display:block;height:8px;background:#f3eee2;border-radius:2px}.bar s{display:block;height:8px;border-radius:2px}.bar .n{text-align:right;font-variant-numeric:tabular-nums}
.mx{table-layout:fixed;text-align:center}.mx th{text-align:center}.mx th,.mx td{padding-left:2px;padding-right:2px!important}.mx .k0,.mx x-w{white-space:normal}.mx th:first-child,.mx td:first-child{text-align:left;width:52px;color:#8c8371}
.dos{table-layout:fixed}.dos th:first-child{width:${en ? 82 : 66}px}.dos td:first-child{color:#8c8371;font-size:9.6px;line-height:1.45}.dos th{color:#23201b;font-size:10.8px;font-weight:600}.dos td{padding-right:7px;font-size:10.3px}.dos .k0,.dos x-w,.ls .k0{white-space:normal}
.lg{table-layout:fixed;text-align:center}.lg th,.lg td{padding:calc(1.6px + var(--rp,0px)) 2px;border-right:.5px solid #e9e3d5;text-align:center}.lg tr>:last-child{border-right:0}.lg th:first-child{width:${en ? 62 : 38}px;border-bottom:.5px solid #e9e3d5;vertical-align:middle;color:#23201b;font-size:12px}.lg th small{display:block;font-size:9px;line-height:1.35;color:#8c8371}.lg thead th{color:#23201b;vertical-align:top;border-bottom:.9px solid #a97a24}.lg thead b{display:block;font-size:19px;line-height:1.2;font-weight:600}
.lg td{position:relative;vertical-align:top}.lg td i{display:flex;justify-content:space-between;font-size:8.8px;line-height:1.3;color:#6e6554;padding:0 2px;font-variant-numeric:tabular-nums}.lg td b{font-size:13.4px;font-weight:600;line-height:1.3;vertical-align:middle}.lg td small{display:inline-block;font-size:8.8px;line-height:1.25;color:#5d5547;margin-left:4px;text-align:left;vertical-align:middle}${en ? '.lg td b{display:block}.lg td small{display:block;margin:0;text-align:center}' : ''}.lg .on{background:#fbf6ea}.lg td.here{box-shadow:inset 0 0 0 1.1px #a97a24}
.yao{width:46px;height:10px;vertical-align:-1px}.prd{position:relative;padding-top:6px}.prd .sg{display:flex}.prd .sg>div{flex:none;border-left:1px solid #fff;overflow:hidden;white-space:nowrap}.prd b{display:block;height:19px;line-height:19px;background:#f3eee2;font-weight:400;font-size:10.4px;text-align:center;overflow:hidden}.prd .on b{background:#ecd9a8;font-weight:600}.prd small{display:block;height:13px;line-height:13px;font-size:8.8px;color:#8c8371;font-variant-numeric:tabular-nums}.prd u{position:absolute;top:0;width:0;height:0;margin-left:-4px;border:4px solid transparent;border-top:6px solid #c0392b;border-bottom:0}
.lgd{font-size:9.2px;line-height:1.4;color:#8c8371;margin-top:4px}
.ag{table-layout:fixed;text-align:center}.ag th,.ag td{text-align:center;padding:calc(1px + var(--rp,0px)) 0;border:.5px solid #e9e3d5;vertical-align:middle;line-height:1.1}.ag th{font-size:10.6px;color:#23201b;border-color:transparent;padding:2px 0}.ag tbody tr:last-child td{border-bottom:.5px solid #e9e3d5}.ag td{height:26px}.ag .gl{width:11px;height:11px;vertical-align:-1.5px}.ag i{font-size:8.6px;color:#6e6554;margin-left:1px}.ag small{display:block;font-size:8.6px;color:#6e6554;font-variant-numeric:tabular-nums}.ag .dg{background:#f3eee2}.ag .up{background:#fdfbf6}.ag .ru{box-shadow:inset 0 0 0 1px #c0392b}
.ls p{margin:0 0 2.5px}.fl{columns:2;column-gap:24px;font-size:11.1px;line-height:calc(17.2px + var(--rp,0px)*1.6)}.fl p{margin:0 0 calc(3px + var(--rp,0px)*.8);text-align:${en ? 'left' : 'justify'};orphans:2;widows:2}.fl .ft0{font-weight:600;font-size:11.6px;margin:7px 0 2px;text-align:left;break-after:avoid;break-inside:avoid}.fl .tie{break-inside:avoid;-webkit-column-break-inside:avoid}.fl>.tie:first-child .ft0{margin-top:0}.fl .vs{color:#4c4437;text-align:left}.fl .ev{color:#6e6554;font-size:10px}
.fig{text-align:center}.fig>div{display:block;margin:0 auto!important}.fig svg,.fig img{display:inline-block;max-width:100%}`;
	if(!paged){ return `${base}\nmain{max-width:920px;margin:0 auto;padding:30px 24px 60px;display:grid;gap:18px}.kvs{grid-template-columns:repeat(auto-fill,minmax(240px,1fr))}.m{overflow-x:auto}`; }
	return `${scalable(base)}
html,body{width:${p.w}px}.pg{width:${p.w}px;height:${p.h}px;position:relative;overflow:hidden;background:#fff}.run{position:absolute;left:46px;right:46px;top:24px;display:flex;justify-content:space-between;font-size:9px;color:#8c8371}
.ft{position:absolute;left:46px;right:46px;bottom:21px;display:flex;justify-content:space-between;font-size:9px;color:#8c8371}.bd{position:absolute;left:46px;right:46px;top:47px;bottom:45px;display:flex;flex-direction:column;row-gap:var(--vg,13px)}.bd.one{top:36px}
.band{display:grid;column-gap:18px;flex:none}.band.flow{display:block}.col{display:flex;flex-direction:column;row-gap:var(--vg,13px);min-width:0}.m{min-width:0}
#src,.lab{position:absolute;left:0;top:0;width:${p.w - 92}px;visibility:hidden}`;
}

// 一节 → 几块:长文归「流文」(两栏接着排),其余按小标题分成可以并排的块
const FLOW_CHARS = 700;
const onPaper = (b)=>b.on !== 'text';
const flowType = (b)=>b.type === 'quote' || b.type === 'subhead' || b.type === 'p' || (b.type === 'kvs' && b.items.length === 1);
export function paperSections(doc){
	return doc.sections.filter(onPaper).map((s)=>{
		const blocks = s.blocks.filter(onPaper);
		return { ...s, blocks: blocks.filter((b, i)=>b.type !== 'subhead' || (blocks[i + 1] && blocks[i + 1].type !== 'subhead')) };
	}).filter((s)=>s.blocks.length);
}
// 条名与底下第一行绑在一起,不单独落在栏尾
const tieTitles = (h)=>h.replace(/<p class="ft0">[^<]*<\/p><p(?: class="\w+")?>[^<]*<\/p>/g, (m)=>`<div class="tie">${m}</div>`);
function flowHtml(s){
	const verse = (l)=>textWidth(l) <= 34 && /[，。；！？]$/.test(l);
	return `<div class="fl">${tieTitles(s.blocks.map((b)=>{
		if(b.type === 'subhead'){ return `<p class="ft0">${esc(b.text)}</p>`; }
		if(b.type === 'kvs'){ return b.items.map((it)=>`<p class="ev">${esc(it.k)}　${esc(it.v.t)}</p>`).join(''); }
		if(b.type === 'p'){ return `<p>${esc(b.text)}</p>`; }
		// 诗句两句并一行,成段的照排
		const out = [];
		const lines = [];
		b.lines.map((l)=>`${l}`.trim()).filter(Boolean).forEach((l)=>{
			const last = lines[lines.length - 1];
			// 「注：」「刑，」这种只有一个引子的行,接上后面一行;局式、局义都短,并排写
			if(last && textWidth(last) <= 10 && /[：:，,]$/.test(last)){ lines[lines.length - 1] = `${last}${/[,:]$/.test(last) ? ' ' : ''}${l}`; }
			else if(last && /^·/.test(l) && /^·|：·|，·|，寅|，甲/.test(last) && textWidth(last) + textWidth(l) <= 120){ lines[lines.length - 1] = `${last}　${l}`; }
			else if(last && /^(注：|注: ?)?局式/.test(last) && /^局义/.test(l) && textWidth(last) + textWidth(l) <= 120){ lines[lines.length - 1] = `${last}　${l}`; }
			else{ lines.push(l); }
		});
		for(let i = 0; i < lines.length; i += 1){
			const l = lines[i];
			const nx = lines[i + 1] || '';
			if(verse(l) && nx && verse(nx) && !/^·|：/.test(l + nx) && textWidth(l) + textWidth(nx) <= 58){ out.push(`<p class="vs">${esc(l)}　${esc(nx)}</p>`); i += 1; }else{ out.push(`<p${verse(l) ? ' class="vs"' : ''}>${esc(l)}</p>`); }
		}
		return out.join('');
	}).join(''))}</div>`;
}
const charsOf = (s)=>s.blocks.reduce((a, b)=>a + (b.type === 'quote' ? b.lines.join('').length : `${b.text || ''}`.length), 0);
export const isFlowSection = (s)=>s.blocks.every(flowType) && charsOf(s) > FLOW_CHARS;
export function blockGroups(s){
	const groups = [[]];
	s.blocks.forEach((b)=>{ if(b.type === 'subhead' && groups[groups.length - 1].length){ groups.push([]); } groups[groups.length - 1].push(b); });
	return groups;
}
export function sectionModules(s){
	const wrap = (inner, kind, span)=>`<div class="m" data-kind="${kind}" data-part="${esc(s.part || '')}"${s.lead ? ' data-lead="1"' : ''}${span ? ` data-span="${span}"` : ''}>${inner}</div>`;
	const h2 = `<h2>${esc(s.title)}</h2>`;
	if(isFlowSection(s)){ return [wrap(h2 + flowHtml(s), 'flow')]; }
	const spanOf = (g)=>((g.find((b)=>b.span) || {}).span || '');
	return blockGroups(s).map((g, i)=>wrap((i ? '' : h2) + g.map(blockHtml).join(''), 'block', spanOf(g)));
}
// 日文:一个片假名词(九个字以内)不从中间折行。用自己的标签,免得沾上键名、着色那几处对 span 的样式
const keepKana = (html)=>html.replace(/>([^<>]*[ァ-ヺー]{4}[^<>]*)</g, (all, t)=>`>${t.replace(/[ァ-ヺー]{4,}/g, (w)=>(w.length <= 9 ? `<x-w>${w}</x-w>` : w))}<`);
function bodyBlocks(doc, figure){
	const top = (doc.head || []).filter((it)=>it.top);   // 时刻、地点放在标题右边,不占题头的行
	const facts = (doc.head || []).filter((it)=>!it.top);
	const out = [`<div class="m" data-kind="title"><div class="ttl"><h1>${esc(doc.title)}</h1>${doc.subject ? `<span class="sub">${esc(doc.subject)}</span>` : ''}${top.length ? `<span class="one">${top.map((it)=>`<i>${cellHtml(it.v)}</i>`).join(' ')}</span>` : ''}</div></div>`];
	if(figure){ out.push(`<div class="m fig" data-kind="fig" data-w="${figure.w}" data-h="${figure.h}"${figure.wide ? ' data-wide="1"' : ''}>${figure.html}</div>`); }
	if(facts.length){ out.push(`<div class="m" data-kind="block" data-part="head">${kvsHtml({ items: facts })}</div>`); }
	// 成篇的文章:块已经排好,照原来的先后放,文字两栏、宽表通栏
	if(doc.modules){
		doc.modules.forEach((m)=>out.push(`<div class="m" data-kind="${m.flow ? 'flow' : 'block'}" data-part="${esc(m.part || '')}">${m.title ? `<h2>${esc(m.title)}</h2>` : ''}${m.flow ? `<div class="fl${m.solo ? ' one1' : ''}">${m.html}</div>` : m.html}</div>`));
		return out;
	}
	// 成段的原文排在最后,接着前面的表往下排,末页不留半页空
	const all = paperSections(doc).map((s)=>sectionModules(s));
	const isFlow = (l)=>l.length === 1 && l[0].indexOf('data-kind="flow"') > 0;
	all.filter((l)=>!isFlow(l)).concat(all.filter(isFlow)).forEach((l)=>out.push(...l));
	return out;
}

// 排 PDF 的页面不联网、不跑脚本
const PDF_CSP = "default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:";
export function buildReportHtml(doc, { paper = 'a4', paged = true, figure = null, extraCss = '', brand = '', foot = '' } = {}){
	const blocks = bodyBlocks(doc, figure).map((h)=>(doc.lang === 'ja' && h.indexOf('data-kind="fig"') < 0 ? keepKana(h) : h));
	const head = `<!doctype html><html lang="${HTML_LANG[doc.lang] || 'zh-Hans'}"><head><meta charset="utf-8"><meta name="viewport" content="width=${paged ? (PAPERS[paper] || PAPERS.a4).w : 'device-width'}">${paged ? `<meta http-equiv="Content-Security-Policy" content="${PDF_CSP}">` : ''}<title>${esc(doc.title)}</title><style>${reportCss({ lang: doc.lang, paper, paged })}\n${extraCss}</style></head>`;
	if(!paged){ return `${head}<body><main>${blocks.join('\n')}</main></body></html>`; }
	return `${head}<body><div id="src" data-run="${esc(brand)}" data-tech="${esc(doc.title)}" data-foot="${esc(foot)}">${blocks.join('\n')}</div><div id="out"></div></body></html>`;
}
export { PAGINATOR } from './layoutEngine';
