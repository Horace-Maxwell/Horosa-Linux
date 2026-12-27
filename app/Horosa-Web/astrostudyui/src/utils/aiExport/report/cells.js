// 导出文档 · 单元格。一格要么是一段文字(照界面语言整段译),要么是带类型的值:
// 干支、星座度数、并列项、数字、日期、名字 —— 各语言写法不同,由 localizeDoc 按类型写出,不拿拼好的中文去整段替换。

export const EMPTY = '—';

// 干支 / 单个天干地支。el = 五行(给版面上色用)
export const gz = (v, el)=>({ k: 'gz', v: `${v || ''}`, el: el || '' });
// 干 / 支后面跟五行:「酉金」
export const gzEl = (v, el)=>({ k: 'gzel', v: `${v || ''}`, el: el || '' });
// 星座度数:金牛 26°53′
export const zod = (sign, deg, min)=>({ k: 'zod', s: `${sign || ''}`, d: Number(deg), m: Number(min) });
// 并列项:每一项单独译,再按该语言的顿号 / 逗号连起来
export const list = (items, sep)=>({ k: 'list', v: (items || []).filter((x)=>x !== undefined && x !== null && x !== ''), sep: sep || '' });
// 依次相接(各段分别译),sep 照写
export const join = (items, sep)=>({ k: 'join', v: (items || []).filter((x)=>x !== undefined && x !== null && x !== ''), sep: sep === undefined ? ' ' : sep });
// 同一样东西的几个叫法
export const alias = (v, sep)=>({ ...list(v, sep), alias: true });
// 十二长生的一位
export const stage = (v)=>({ k: 'stage', v });
export const num = (v, unit)=>({ k: 'num', v, unit: unit || '' });
// 不译:日期、经纬度、用户自己起的名字
export const raw = (v)=>({ k: 'raw', v: `${v === undefined || v === null ? '' : v}` });
export const strong = (cell)=>(cell && typeof cell === 'object' ? { ...cell, strong: true } : { k: 'text', v: `${cell}`, strong: true });
export const mute = (cell)=>(cell && typeof cell === 'object' ? { ...cell, mute: true } : { k: 'text', v: `${cell}`, mute: true });
// 一爻:阳 / 阴,move = 'o'(老阳) / 'x'(老阴)。版面上画线,文字档写字
export const yao = (yang, move)=>({ k: 'yao', v: yang ? 1 : 0, move: move || '' });
// 古籍原文:英文 / 日文版照登原文(日文只换字形)
// opts.plain:一律照登原文、只换字形(条文、经文);opts.ink:正文墨色(本命条文这类主角)
export const quoteText = (v, opts)=>({ k: 'quote', v: `${v || ''}`, ...(opts || {}) });

export function isBlankCell(c){
	if(c === undefined || c === null || c === ''){ return true; }
	if(typeof c === 'string'){ return !c.trim() || c.trim() === EMPTY || c.trim() === '-' || c.trim() === '无'; }
	if(typeof c === 'number'){ return !Number.isFinite(c); }
	if(c.k === 'list' || c.k === 'join'){ return !c.v.length || c.v.every(isBlankCell); }
	if(c.k === 'zod'){ return !Number.isFinite(c.d); }
	return c.v === undefined || c.v === null || c.v === '';
}

// 块
export const table = (headers, rows, opts)=>({ type: 'table', headers, rows, ...(opts || {}) });
export const kvs = (items, opts)=>({ type: 'kvs', items: (items || []).filter((it)=>it && !isBlankCell(it.v)), ...(opts || {}) });
export const para = (v, opts)=>({ type: 'p', text: v, ...(opts || {}) });
export const bullets = (items)=>({ type: 'list', items: (items || []).filter((x)=>!isBlankCell(x)) });
export const subhead = (text)=>({ type: 'subhead', text });
export const quote = (lines, opts)=>({ type: 'quote', lines: Array.isArray(lines) ? lines : `${lines || ''}`.split('\n'), ...(opts || {}) });
export const note = (text)=>({ type: 'note', text });
// 同一份内容两种摆法:onPaper 只进 PDF / 网页 / Word 的版面,inText 只进 Markdown 与纯文本
export const onPaper = (b)=>(b ? { ...b, on: 'paper' } : null);
export const inText = (b)=>(b ? { ...b, on: 'text' } : null);

export function blockIsEmpty(b){
	if(!b){ return true; }
	if(b.type === 'table'){ return !(b.rows && b.rows.length); }
	if(b.type === 'kvs' || b.type === 'list'){ return !(b.items && b.items.length); }
	if(b.type === 'quote'){ return !b.lines.some((l)=>`${l}`.trim()); }
	if(b.type === 'luckgrid' || b.type === 'aspectgrid' || b.type === 'periods'){ return false; }
	return isBlankCell(b.text);
}

// 整列都空的列去掉(表头与对齐随之),整行空的行去掉
export function trimTable(t, keepCols){
	const n = t.headers.length;
	const rows = t.rows.filter((r)=>r.some((c)=>!isBlankCell(c)));
	const keep = [];
	for(let i = 0; i < n; i += 1){
		if((keepCols || []).includes(i) || rows.some((r)=>!isBlankCell(r[i]))){ keep.push(i); }
	}
	const pick = (arr)=>(arr ? keep.map((i)=>arr[i]) : arr);
	return { ...t, headers: pick(t.headers), rows: rows.map(pick), aligns: pick(t.aligns), widths: pick(t.widths) };
}

// 段:id 稳定(设置 / 目录用),part = 七部分之一
export const PARTS = ['now', 'chart', 'relation', 'pattern', 'timeline', 'detail', 'source', 'glossary'];
export function section(id, part, title, blocks, opts){
	const list0 = (Array.isArray(blocks) ? blocks : [blocks]).filter((b)=>!blockIsEmpty(b)).filter((b, i, a)=>b.type !== 'subhead' || (a[i + 1] && a[i + 1].type !== 'subhead'));   // 底下没有内容的小标题不出
	return list0.length ? { id, part, title, blocks: list0, ...(opts || {}) } : null;
}
