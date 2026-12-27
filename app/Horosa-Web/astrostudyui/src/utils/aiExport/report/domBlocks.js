// 眼前这一块内容 → 文档的节。标题、表、定义列表、条目、键值行都认;按钮、输入框、页签、图不要。
// 页面上的字已经是当前界面语言,一律原样(raw),不再译。
import { raw, table, kvs, para, bullets, subhead, section, trimTable, strong } from './cells';

const SKIP_TAG = new Set(['script', 'style', 'svg', 'canvas', 'img', 'input', 'select', 'textarea', 'nav', 'iframe', 'video', 'audio', 'noscript', 'template', 'hr', 'br']);
const SKIP = '[data-export-skip],[aria-hidden="true"],[role="tab"],[role="tablist"],[role="toolbar"],[role="radiogroup"],[role="menu"],[role="tooltip"],.ant-select,.ant-pagination,.ant-segmented,.xq-segmented';
const HEAD = /^h([1-6])$/;
const clean = (t)=>`${t || ''}`.replace(/\u200b|\*\*/g, '').replace(/[ \t\u00a0]*\n\s*/g, ' ').replace(/[ \t]{2,}/g, ' ').trim();
const tagOf = (el)=>`${el.localName || ''}`.toLowerCase();
// 折起来的(details 没展开)也写出来:导出要的是全文
const onScreen = (el)=>{ const s = window.getComputedStyle(el); return s.visibility !== 'hidden' && s.display !== 'none' && (el.getClientRects().length > 0 || !!el.closest('details:not([open])')); };
const inline = (el)=>/^(inline|contents|ruby)/.test(window.getComputedStyle(el).display);

export function domSections(root, { visible = onScreen, id = 'd', firstTitle = '', skip = '', head = '' } = {}){
	// head:不是 h1~h6 却是标题的(卡片上的名字),写成小标题
	const isHead = (el)=>!!head && !HEAD.test(tagOf(el)) && el.matches(head);
	const ok = (el)=>!SKIP_TAG.has(tagOf(el)) && !el.matches(SKIP) && !(skip && el.matches(skip)) && visible(el);
	// 真按钮多半是操作;里头是一整张卡片(几样东西、或一长句)的才算内容。标了 data-export-keep 的(标签墙)照收
	const isAction = (el)=>(tagOf(el) === 'button' || el.getAttribute('role') === 'button') && !el.closest('[data-export-keep]') && el.children.length < 2 && clean(el.textContent).length <= 20;
	const kids = (el)=>Array.from(el.children).filter((x)=>ok(x) && !isAction(x));
	// 符号字体画的星座、行星(<i title="双子">C</i>):写它的名字,不写那个字母
	const glyph = (n)=>(tagOf(n) === 'i' && n.title && n.childNodes.length === 1 && `${n.firstChild.nodeValue || ''}`.trim().length < 3 ? n.title : '');
	const textOf = (el)=>{
		let out = '';
		el.childNodes.forEach((n)=>{
			if(n.nodeType === 3){ out += n.nodeValue; return; }
			if(n.nodeType !== 1){ return; }
			if(tagOf(n) === 'br'){ out += '\n'; return; }
			if(!ok(n) || isAction(n)){ return; }
			const t = glyph(n) || textOf(n);
			out += (!inline(n) || glyph(n)) && t ? ` ${t} ` : (/[.!?;:,]$/.test(out) && /^[A-Za-z0-9“"(]/.test(t) ? ` ${t}` : t);   // 西文一句接一句,中间要空格
		});
		return clean(out);
	};
	const leaf = (el)=>!Array.from(el.querySelectorAll(`h1,h2,h3,h4,h5,h6,table,dl,ul,ol,p${head ? `,${head}` : ''}`)).some(ok) && kids(el).every((x)=>inline(x) || (!kids(x).length && textOf(x).length <= 40));
	const pairOf = (el)=>{ const k = kids(el); if(k.length !== 2 || k.some(isHead) || !k.every(leaf)){ return null; } const [a, b] = k.map(textOf); return a && b && a.length <= 14 && b.length <= 60 && !/\d$/.test(a) ? { k: raw(a), v: raw(b) } : null; };

	const secs = [];
	let cur = null;
	const open = (title, level)=>{ cur = { title, level, blocks: [] }; secs.push(cur); };
	const push = (b)=>{ if(!cur){ open(firstTitle, 0); } const last = cur.blocks[cur.blocks.length - 1]; if(b.type === 'kvs' && last && last.type === 'kvs'){ last.items.push(...b.items); }else{ cur.blocks.push(b); } };
	const tableOf = (t)=>{
		const row = (tr)=>Array.from(tr.children).filter((c)=>/^t[hd]$/.test(tagOf(c))).map((c)=>raw(textOf(c)));
		const trs = Array.from(t.querySelectorAll('tr')).filter((tr)=>tr.closest('table') === t && ok(tr));
		if(!trs.length){ return null; }
		const headed = trs[0].parentElement && tagOf(trs[0].parentElement) === 'thead';
		const rows = (headed ? trs.slice(1) : trs).map(row).filter((r)=>r.some((c)=>c.v));
		const n = Math.max(0, ...rows.map((r)=>r.length), headed ? trs[0].children.length : 0);
		const fill = (r)=>r.concat(Array.from({ length: n - r.length }, ()=>raw('')));
		return rows.length ? trimTable(table(fill(headed ? row(trs[0]) : []), rows.map(fill))) : null;
	};
	const walk = (el)=>{
		const tag = tagOf(el);
		const h = tag.match(HEAD) || (el.getAttribute('role') === 'heading' ? ['', el.getAttribute('aria-level') || 3] : null);
		if(h){
			const t = clean(Array.from(el.childNodes).map((n)=>(n.nodeType === 3 ? n.nodeValue : (n.nodeType === 1 && tagOf(n) !== 'small' && ok(n) ? textOf(n) : ''))).join('')) || textOf(el);   // 标题后面的小字(条数)不进标题
			if(!t){ return; }
			const lv = Number(h[1]);
			if(!cur || !cur.level || lv <= cur.level || (!cur.blocks.length && !cur.title)){ open(t, lv); }else{ push(subhead(raw(t))); }
			return;
		}
		if(isHead(el)){ const t = textOf(el); if(t){ push(subhead(raw(t))); } return; }
		if(tag === 'summary'){ const [first, ...rest] = kids(el); const t = first ? textOf(first) : textOf(el); if(t){ if(!cur || !cur.level || cur.level >= 3){ open(t, 3); }else{ push(subhead(raw(t))); } } rest.map(textOf).filter(Boolean).forEach((x)=>push(para(raw(x)))); return; }
		if(tag === 'table'){ const t = tableOf(el); if(t){ push(t); } return; }
		if(tag === 'dl'){ const items = Array.from(el.querySelectorAll('dt')).filter(ok).map((dt)=>{ const dd = []; for(let n = dt.nextElementSibling; n && tagOf(n) === 'dd'; n = n.nextElementSibling){ dd.push(textOf(n)); } return { k: raw(textOf(dt)), v: raw(dd.filter(Boolean).join('；')) }; }); if(items.length){ push(kvs(items)); } return; }
		// 每行都是同样几格的清单(星体、星座、度数、宫):第一格作名目,其余并在后面
		if(tag === 'ul' || tag === 'ol'){
			const rows = kids(el).map((li)=>kids(li).map((x)=>glyph(x) || textOf(x)));
			if(rows.length > 2 && rows[0].length > 2 && rows.every((r)=>r.length === rows[0].length) && kids(el).every((li)=>leaf(li))){ push(kvs(rows.map((r)=>({ k: raw(r[0]), v: raw(r.slice(1).filter(Boolean).join(' ')) })))); return; }
		}
		if((tag === 'ul' || tag === 'ol') && kids(el).every((li)=>leaf(li) || textOf(li).length <= 160)){ const l = kids(el).map((li)=>raw(textOf(li))).filter((x)=>x.v); if(l.length){ push(bullets(l)); } return; }
		const pair = pairOf(el);
		if(pair){ push(kvs([pair])); return; }
		if(leaf(el)){
			const k = kids(el);
			const parts = k.length > 1 && k.every((x)=>!inline(x)) ? k.map(textOf).filter(Boolean) : [];
			const t = parts.length > 1 ? parts.join(' · ') : textOf(el);
			if(t){ push(para(/^(b|strong)$/.test(tag) ? strong(raw(t)) : raw(t))); }
			return;
		}
		// 容器:直接写在里面的字也要
		const bare = clean(Array.from(el.childNodes).filter((n)=>n.nodeType === 3).map((n)=>n.nodeValue).join(' '));
		if(bare){ push(para(raw(bare))); }
		kids(el).forEach(walk);
	};
	if(root){ kids(root).forEach(walk); }
	return secs.map((s, i)=>section(`${id}${i}`, 'detail', s.title && s.title !== firstTitle ? raw(s.title) : firstTitle, s.blocks)).filter(Boolean);
}
