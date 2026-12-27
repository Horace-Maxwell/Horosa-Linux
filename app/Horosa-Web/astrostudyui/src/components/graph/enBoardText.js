import { toDisplayScript } from '../../utils/scriptMode';

// 英文界面的盘面小表:中文一两个字的格子,英文是一两个词。逐格各自缩字号会一格大一格小、最长的还被压扁 ——
// 先按译文估宽,放不下就按词折行;一张表里用同一个字号。只在英文档调用(换语言时盘会重画),中文 / 日文的画法不经过这里。

// 盘面用词:按分区取译文(查不到就是原文);盘上的单个汉字(干支、天将缩写)不译
export function enBoardWord(text, scope){
	const s = text === undefined || text === null ? '' : `${text}`;
	return `${toDisplayScript(s, scope) || s}`;
}

// 估宽(px):按字母宽窄分四档,汉字算一个字宽。只用来定折行,落笔后仍按实测收一次
export function estTextWidth(text, size){
	return Array.from(`${text || ''}`).reduce((sum, ch)=>{
		if(ch > '\u2e7f'){ return sum + 1; }
		if(/[MWmw]/.test(ch)){ return sum + 0.88; }
		if(/[ iljtfrI.,:;'’()|-]/.test(ch)){ return sum + 0.36; }
		return sum + (/[A-Z0-9]/.test(ch) ? 0.68 : 0.58);
	}, 0) * size;
}

// 按词折成至多 maxLines 行、每行不超过 maxW;放不下返回 null(由调用处换小一号再试)
export function wrapBoardWords(text, size, maxW, maxLines){
	const words = `${text || ''}`.split(/\s+/).filter(Boolean);
	if(!words.length){ return ['']; }
	const lines = [];
	let cur = '';
	for(let i = 0; i < words.length; i += 1){
		const next = cur ? `${cur} ${words[i]}` : words[i];
		if(estTextWidth(next, size) <= maxW){ cur = next; continue; }
		if(!cur || estTextWidth(words[i], size) > maxW){ return null; }
		lines.push(cur);
		cur = words[i];
	}
	lines.push(cur);
	return lines.length <= maxLines ? lines : null;
}

// 名 / 值两列的小表:名左值右,名太长时折成两行(值跟第一行)。从大到小试字号,取第一个整张都放得下的;
// 都放不下返回 null(调用处按最小字号一行一条画)
export function layoutKeyValueRows(rows, { width, height, max = 11.5, min = 8, gap = 6 }){
	for(let size = max; size >= min; size -= 0.5){
		const lineH = size * 1.2;
		const out = rows.map((r)=>({ ...r, lines: wrapBoardWords(r.k, size, width - (r.v ? estTextWidth(r.v, size) + gap : 0), 2) }));
		if(out.some((r)=>!r.lines)){ continue; }
		const text = out.reduce((sum, r)=>sum + r.lines.length * lineH, 0);
		const pad = Math.min(size * 0.9, (height - text) / Math.max(1, rows.length));
		if(pad < 2.5){ continue; }
		let y = 0;
		return { size, lineH, rows: out.map((r)=>{ const top = y; y += r.lines.length * lineH + pad; return { ...r, y: top + pad / 2 }; }) };
	}
	return null;
}
