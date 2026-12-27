// 通用版式:照快照原有的分段与次序排,不取舍、不改写。自定义分段、还没有专门版式的技法、附加段(命主实况、图例)都走这里。
import { parseMarkdownSectionBlocks } from '../../../aiExportDocModel';
import { table, kvs, bullets, para, subhead, section, join, list, num, raw } from '../cells';
import { bodyOf, aspectName, orbText } from '../natalFacts';

const NUMERIC = /^[+\-−]?\d[\d.,]*\s*[%°′″]?$/;
const plain = (s)=>`${s || ''}`.replace(/\*\*(.+?)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/<br\s*\/?>/gi, '；').trim();

// 「日 (10th; 1R)」→ 太阳 · 第 10 宫 · 主宰宫 1;认不出的照写
const BODY = /^\S+ ?\S* \(\d+th; ?[^)]*\)$/;
const bodyCell = (v)=>{
	if(!BODY.test(v)){ return v; }
	const b = bodyOf(v);
	return join([b.name, { k: 'house', v: b.house }, b.rules.length ? join(['主宰宫', list(b.rules.map((x)=>num(x)), ', ')], ' ') : ''], ' · ');
};
const DEGREE = /^\d{1,3}\s*[˚°]$/;
const cellOf = (v, head)=>{
	if(head === '相位' && DEGREE.test(v) && aspectName(v)){ return aspectName(v); }
	if(head === '误差' && /^\d+(\.\d+)?$/.test(v)){ return raw(orbText(v)); }
	return bodyCell(v);
};
const sameHead = (a, b)=>a && a.type === 'table' && a.src && a.src.join('|') === b.join('|');

// 一段的正文 → 版面块;连续的键值行合成一组,接连几张同样表头的表并成一张
export function genericBlocks(text){
	const out = [];
	let pairs = [];
	const flush = ()=>{ if(pairs.length){ out.push(kvs(pairs)); pairs = []; } };
	parseMarkdownSectionBlocks(text).forEach((b)=>{
		if(b.type === 'kv'){
			if(plain(b.value)){ pairs.push({ k: plain(b.key), v: bodyCell(plain(b.value)) }); }
			else{ flush(); out.push({ type: 'subhead', text: plain(b.key) }); }
			return;
		}
		flush();
		if(b.type === 'table'){
			const rows = b.rows.map((r)=>b.headers.map((_, i)=>plain(r[i])));
			const aligns = b.headers.map((_, i)=>{ const v = rows.map((r)=>r[i]).filter(Boolean); return v.length && v.every((x)=>NUMERIC.test(x)) ? 'right' : 'left'; });
			const heads = b.headers.map(plain);
			const cells = rows.map((r)=>r.map((c, i)=>cellOf(c, heads[i])));
			const prev = out[out.length - 1];
			if(sameHead(prev, heads)){ prev.rows.push(...cells); }
			else{ out.push(table(heads, cells, { aligns, src: heads })); }
		}else if(b.type === 'subhead'){ out.push({ type: 'subhead', text: plain(b.text) }); }
		else if(b.type === 'list'){ out.push({ type: 'list', items: b.items.map((it)=>`${it.ordered ? `${it.marker} ` : ''}${plain(it.text)}`) }); }
		else if(b.type === 'quote' || b.type === 'code'){ out.push({ type: 'quote', lines: `${b.text}`.split('\n').map(plain).filter(Boolean) }); }
		else if(b.type === 'image' || b.type === 'hr'){ /* 不进导出 */ }
		else{ `${b.text || ''}`.split('\n').map(plain).filter(Boolean).forEach((t)=>out.push({ type: 'p', text: t })); }
	});
	flush();
	return out;
}
export function genericSections(snap, prefix = 'g'){
	return snap.titles.map((title, i)=>section(`${prefix}${i}`, 'chart', title, genericBlocks(snap.rawLines(title).join('\n')))).filter(Boolean);
}
export function buildGenericDoc(key, title, snap){
	const sections = genericSections(snap);
	return sections.length ? { key, tech: title, title, head: [], sections } : null;
}

// ── 释义 / 注释段
// 原文写法:【组名】→「### 名目」→ 一行题解 →「### 性质 / 征象」分目 → 正文,「==」是分隔线。
// 粗体记号与度号留着不动,查译文要用原句。
// 分目在同一组里反复出现,名目只出现一次:按这个分开两级,分目写成行首的小题,不再各占一个标题。
const PARTS = ['性质', '征象'];
export function noteSections(text){
	const groups = [];
	let g = null;
	`${text || ''}`.replace(/\r\n/g, '\n').split('\n').map((l)=>l.trim()).forEach((l)=>{
		if(/^\[[^\]]+(释义|注释)\]$/.test(l) || /^=+$/.test(l) || !l){ return; }
		const m = l.match(/^【(.+)】$/);
		if(m){ g = groups.find((x)=>x.title === m[1]) || null; if(!g){ g = { title: m[1], lines: [] }; groups.push(g); } return; }
		if(!g){ g = { title: '注释', lines: [] }; groups.push(g); }
		g.lines.push(l);
	});
	return groups.map((grp, i)=>{
		const heads = {};
		grp.lines.forEach((l)=>{ const m = l.match(/^#{2,4} (.+)$/); if(m){ heads[m[1]] = (heads[m[1]] || 0) + 1; } });
		const isPart = (h)=>PARTS.includes(h) || heads[h] > 2;
		const blocks = [];
		let items = null;
		let last = '';
		const flush = ()=>{ if(items && items.length){ blocks.push(bullets(items)); } items = null; };
		grp.lines.forEach((l)=>{
			const m = l.match(/^#{2,4} (.+)$/);
			if(m && isPart(m[1])){ flush(); blocks.push(para(plain(m[1]), { strong: true })); items = []; last = ''; return; }
			if(m){
				flush();
				// 「金牛」后面紧跟「金牛座（…）——我有」:后者就是它的全称
				if(last && plain(m[1]).indexOf(last) === 0){ blocks[blocks.length - 1] = subhead(plain(m[1])); }else{ blocks.push(subhead(plain(m[1]))); }
				last = plain(m[1]);
				return;
			}
			last = '';
			const t = l.replace(/^●/, '').replace(/`/g, '');
			const x = t.match(/^\**类象[：:]\**(.+)$/);
			if(x){ flush(); blocks.push(kvs([{ k: '类象', v: x[1] }])); }
			else if(items){ items.push(t); }else{ blocks.push(para(t)); }
		});
		flush();
		const s = section(`note${i}`, 'glossary', grp.title, blocks);
		return s ? { ...s, pages: 'astromeaning' } : null;
	}).filter(Boolean);
}
