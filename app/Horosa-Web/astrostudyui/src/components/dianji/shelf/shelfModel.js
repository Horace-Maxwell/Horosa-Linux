// 书架的纯计算:题签拆括注、断行与字号档、上架排位、方向键走到哪一本、作者行、书名 / 作者原地筛与命中处、书目排序、句读短说法、长地址断行点。
// 不碰界面状态,单测直接调。
import { containsNeutral, indexNeutral } from '../../../utils/scriptNeutralMatch';
import { civilJdnOfYmd } from '../../../utils/civilCalendar';
import { COMPLETENESS_TONE } from '../../../utils/dianjiText';
import { DIANJI_SHELF_SORTS } from '../../../utils/dianjiState';
import { titleLines } from './titleLines';

// 题签:书名本身一行,括注(校本、别名;全角 / 半角括号都认)另起小字
export function coverTitle(title){
	const full = `${title || ''}`.trim();
	const notes = [];
	const main = full.replace(/[(（]([^)）]*)[)）]/g, (m, x)=>{ if(x.trim()){ notes.push(x.trim()); } return ''; }).trim() || full;
	return { main, note: notes.join('；') };
}

// 朝代字段有的带一整句考订(「明清传本;具体刊刻年代待据扉页和版心核验」):卡片与书目表只写分号前那半句,全文在来历里
export function dynastyShort(d){ return `${d || ''}`.split(/[;；]/)[0].trim(); }
export function byLine(book, full){
	const b = book || {};
	return [full ? b.dynasty : dynastyShort(b.dynasty), b.author].filter(Boolean).join(' · ') || '佚名';
}

// 书名 / 作者原地筛(繁简都认:输「渊海」认《淵海子平》);空词 = 不筛
export function matchesTitleQuery(book, q){
	const w = `${q || ''}`.trim();
	if(!w){ return true; }
	return containsNeutral(`${(book && book.title) || ''}\u0000${(book && book.author) || ''}`, w);
}
// 命中处切段(给题签 / 作者行标亮):[{ text, hit }]。繁简互认按逐字对位,命中长度 = 检索词的字数;找不到就整段原样
export function splitTitleHit(text, q){
	const t = `${text || ''}`;
	const w = Array.from(`${q || ''}`.trim());
	if(!t || !w.length){ return [{ text: t, hit: false }]; }
	const at = indexNeutral(t, w.join(''));
	if(at < 0){ return [{ text: t, hit: false }]; }
	const chars = Array.from(t);
	// indexNeutral 回的是码元位置:换成字位置(扩展区汉字占两个码元)
	let units = 0; let ci = 0;
	while(ci < chars.length && units < at){ units += chars[ci].length; ci += 1; }
	const end = Math.min(chars.length, ci + w.length);
	return [{ text: chars.slice(0, ci).join(''), hit: false }, { text: chars.slice(ci, end).join(''), hit: true }, { text: chars.slice(end).join(''), hit: false }].filter((x)=>x.text);
}

// 书目表排序:书库次序(= 按门类分组)/ 书名 / 作者 / 完整程度 / 字数 / 卷数;中文按拼音排,地区参数写死(不随系统语言变)
export const SHELF_SORT_KEYS = DIANJI_SHELF_SORTS;
const COMP_ORDER = ['complete', 'complete-as-source', 'complete-as-anthology-witness', 'partial', 'fragment', 'scan-only'];
const pinyin = (a, b)=>`${a}`.localeCompare(`${b}`, 'zh-Hans-CN-u-co-pinyin');
const isScan = (b)=>(b && b.layout === 'scan' ? 1 : 0);
export function sortShelfBooks(books, key, dir){
	const list = (books || []).map((b, i)=>({ b, i }));
	const by = {
		cat: (x, y)=>x.i - y.i,
		title: (x, y)=>pinyin(coverTitle(x.b.title).main, coverTitle(y.b.title).main) || x.i - y.i,
		author: (x, y)=>pinyin(x.b.author || '佚名', y.b.author || '佚名') || x.i - y.i,
		comp: (x, y)=>((COMP_ORDER.indexOf(x.b.completeness) + 1 || 99) - (COMP_ORDER.indexOf(y.b.completeness) + 1 || 99)) || x.i - y.i,
		// 影印本没有字数:按页数排在有字数的书之后(倒序时也在最后),不和字数混比
		chars: (x, y)=>(isScan(x.b) - isScan(y.b)) || (isScan(x.b) ? (x.b.scanPages || 0) - (y.b.scanPages || 0) : (x.b.charCount || 0) - (y.b.charCount || 0)) || x.i - y.i,
		vol: (x, y)=>((x.b.chapterCount || 0) - (y.b.chapterCount || 0)) || x.i - y.i,
	}[SHELF_SORT_KEYS.indexOf(key) >= 0 ? key : 'cat'];
	const asc = list.slice().sort(by);
	if(dir !== 'desc'){ return asc.map((x)=>x.b); }
	if(key === 'chars'){ const desc = asc.slice().reverse(); return desc.filter((x)=>!isScan(x.b)).concat(desc.filter((x)=>isScan(x.b))).map((x)=>x.b); }
	return asc.reverse().map((x)=>x.b);
}

// 完整程度的「形」:完整的打勾;残本半圆、片段几道短线、影印本取景框、辑录本叠页 —— 不只靠颜色区分
export const COMPLETENESS_ICON = { complete: 'tick', 'complete-as-source': 'tick', 'complete-as-anthology-witness': 'stack', partial: 'half', fragment: 'frag', 'scan-only': 'scan' };
export function completenessTone(c){ return COMPLETENESS_TONE[c] || 'info'; }

// 可靠性小表里「句读」一行的短说法与提醒级别(长句接在后面)
const READING_SHORT = {
	'machine-punctuated-initial': { label: '机器初步', tone: 'warn' },
	'source-punctuation-reflowed': { label: '来源自带', tone: 'good' },
	'source-unpunctuated': { label: '白文未加', tone: 'warn' },
	'scan-only': { label: '无文字', tone: 'info' },
};
export function readingShort(status){ return READING_SHORT[`${status || ''}`] || { label: '未登记', tone: 'warn' }; }

// 长地址断行:只在「/」后给断行机会,短段整段不拆(网址不在词中间断开);过长的段才逐字断
export function urlSegments(u){
	const parts = `${u || ''}`.split('/');
	return parts.map((seg, i)=>({ text: seg + (i < parts.length - 1 ? '/' : ''), keep: Array.from(seg).length <= 22 }));
}

// 书目窄了收哪几列:tight 收门类 / 卷数;tighter 只留书名与作者(其余来历里都有)。
// 正按哪一列排,那一列不收(收了看不出是按什么排的);按门类排时组名行(或顶条的门类名)已写明门类,门类列照收
const TIGHT_HIDE = { tight: ['cat', 'vol'], tighter: ['cat', 'vol', 'comp', 'chars', 'era'] };
export function hiddenTableCols(tight, sortKey){
	return (TIGHT_HIDE[tight] || []).filter((k)=>k === 'cat' || k !== sortKey);
}

// 题签横写:书名按词断成几行(titleLines),字号按行数与最长的一行定档。free = 自己加的书里夹着西文 / 数字或特别长的书名,交给版面自然折行。
// 回 { free, rows: [[{ text, hit }]], size }:rows 一行一组,组里按检索词命中切段(标亮能跨行);size = 字号档
const PLAIN_TITLE = /^[\u2E80-\uFFFF\uD800-\uDFFF\u00B7]+$/;
export function slipLayout(main, q){
	const text = `${main || ''}`;
	const segs = splitTitleHit(text, q);
	const n = Array.from(text).length;
	if(!PLAIN_TITLE.test(text) || n > 18){ return { free: true, rows: [segs], size: 'free' }; }
	const flat = segs.reduce((a, x)=>a.concat(Array.from(x.text).map((c)=>({ c, hit: x.hit }))), []);
	const lines = titleLines(text);
	let p = 0;
	const rows = lines.map((ln)=>{
		const out = [];
		Array.from(ln).forEach((c)=>{
			while(p < flat.length && flat[p].c !== c){ p += 1; }   // 行末省掉的间隔号
			const hit = !!(flat[p] && flat[p].hit); p += 1;
			const last = out[out.length - 1];
			if(last && last.hit === hit){ last.text += c; }else{ out.push({ text: c, hit }); }
		});
		return out;
	});
	const wide = Math.max(1, ...lines.map((ln)=>Array.from(ln).length));
	return { free: false, rows, size: lines.length > 3 ? 'r4' : wide > 4 ? 'w5' : lines.length === 3 ? 'r3' : lines.length === 2 ? 'r2' : wide <= 2 ? 'n2' : wide === 3 ? 'n3' : 'r2' };
}
// 书名下面的小字注(校本、别本、辑录本):只取第一句(后半句多是附了哪几篇,来历里有全文),太长的不写;「《某书》輯錄本」在书名号后折行
export const SLIP_NOTE_MAX = 14;
export function slipNote(note){
	const first = `${note || ''}`.split(/[,，;；]/)[0].trim();
	const n = Array.from(first).length;
	if(!n || n > SLIP_NOTE_MAX){ return null; }
	const at = n > 9 ? first.indexOf('》') + 1 : 0;
	return at > 0 && at < first.length ? [first.slice(0, at), first.slice(at)] : [first];
}
// 封面底下的作者:只写放得下一行的人名;「佚名、不著撰者、传统著录、诸家汇编」一类的话与长考订不上封面(悬停与来历里有全文)
export const COVER_AUTHOR_MAX = 8;
export function coverAuthor(author){
	const a = `${author || ''}`.replace(/\s+/g, '');
	return a && Array.from(a).length <= COVER_AUTHOR_MAX && !/佚名|不著|不詳|待考|待据|题署|責任|责任|著录|著錄|汇编|彙編|《/.test(a) ? a : '';
}

// 封面布色按门类归成几组:命 / 卜 / 式 / 天文历法 / 形法 / 其余
const CLOTH = {
	命: ['七政四余', '八字', '紫微斗数'],
	卜: ['六爻', '易占', '易经', '梅花易数', '测字', '杂占', '灵签', '象数易学'],
	式: ['大六壬', '太乙', '奇门遁甲', '兵阴阳'],
	天: ['天文占候', '择日历法', '天文历算'],
	形: ['堪舆'],
};
const CLOTH_KEY = { 命: 'ming', 卜: 'bu', 式: 'shi', 天: 'tian', 形: 'xing' };
export function clothOf(category){
	const g = Object.keys(CLOTH).find((k)=>CLOTH[k].indexOf(category) >= 0) || (/^相/.test(category || '') ? '形' : '');   // 相人之书与堪舆同属形法
	return g ? CLOTH_KEY[g] : 'plain';
}

// 上架:一层放 cols 本,门类按次序往下排。放得进上一层剩下位置的门类与前一门并排(中间空一格,空不出就紧挨着),放不下另起一层。
// 回 { groups: [{ name, books, line, col, span, cells: [{ id, line, col }] }], lines, flat }
export function packShelves(groups, cols){
	const n = Math.max(1, Math.floor(cols) || 1);
	const out = [];
	let line = 0; let col = 0;
	(groups || []).forEach((g)=>{
		const size = g.books.length;
		if(!size){ return; }
		let at = col;
		if(col > 0){
			if(col + 1 + size <= n){ at = col + 1; }
			else if(col + size > n){ line += 1; at = 0; }
		}
		const cells = g.books.map((b, i)=>({ id: b.id, line: line + Math.floor((at + i) / n), col: (at + i) % n }));
		out.push({ name: g.name, books: g.books, line, col: at, span: Math.min(size, n - at), cells });
		const last = cells[cells.length - 1];
		line = last.line; col = last.col + 1;
		if(col >= n){ line += 1; col = 0; }
	});
	// 门类名能占到同一层下一门之前(只有一两本的门类,名字比书宽)
	out.forEach((g, i)=>{ const next = out[i + 1]; g.span = Math.max(g.span, (next && next.line === g.line ? next.col : n) - g.col); });
	const flat = out.reduce((a, g)=>a.concat(g.cells), []);
	return { groups: out, lines: flat.length ? flat[flat.length - 1].line + 1 : 0, flat };
}

// 方向键在书架 / 书目上走:左右 = 前后一本,上下 = 上下一层里最近的那本;Home / End 到头尾。走不动回 ''
export function moveOnShelf(flat, id, key){
	const list = flat || [];
	const i = list.findIndex((c)=>c.id === id);
	if(i < 0){ return ''; }
	if(key === 'Home'){ return list[0].id; }
	if(key === 'End'){ return list[list.length - 1].id; }
	if(key === 'ArrowLeft' || key === 'ArrowRight'){ const c = list[i + (key === 'ArrowRight' ? 1 : -1)]; return c ? c.id : ''; }
	if(key !== 'ArrowUp' && key !== 'ArrowDown'){ return ''; }
	const cur = list[i];
	const row = list.filter((c)=>c.line === cur.line + (key === 'ArrowDown' ? 1 : -1));
	if(!row.length){ return ''; }
	return row.reduce((best, c)=>(Math.abs(c.col - cur.col) < Math.abs(best.col - cur.col) ? c : best), row[0]).id;
}

// 「上次读到」离现在几天:按本机日历日算。0 = 今天、1 = 昨天;没记时间回 -1
export function daysAgo(ts, now){
	if(!ts){ return -1; }
	const day = (ms)=>{ const d = new Date(ms); return civilJdnOfYmd(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
	return Math.max(0, day(now === undefined ? Date.now() : now) - day(ts));
}
