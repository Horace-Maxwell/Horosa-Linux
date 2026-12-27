// 译好的导出文档 → 文本。Markdown(复制、.md、挂载同一份)与纯文本(.txt,去记号、按字宽对齐)。
const REPEAT_HEAD_EVERY = 25;
const colon = (lang)=>(lang === 'en' ? ': ' : '：');
const kvText = (it, lang)=>`${oneLine(it.v.t)}${it.hint ? (lang === 'en' ? ` (${it.hint})` : `（${it.hint}）`) : ''}`;
const oneLine = (s)=>`${s === undefined || s === null ? '' : s}`.replace(/\s*\n\s*/g, ' ').trim();

// 只给版面用的块(方阵、档案)不进文本;文本里是同一份内容的整表
export const textSections = (doc)=>doc.sections.filter((s)=>s.on !== 'paper').map((s)=>{ const l = s.blocks.filter((b)=>b.on !== 'paper'); return { ...s, blocks: l.filter((b, i)=>b.type !== 'subhead' || (l[i + 1] && l[i + 1].type !== 'subhead')) }; }).filter((s)=>s.blocks.length);

function mdTable(b){
	const esc = (s)=>oneLine(s).replace(/\|/g, '／') || '—';
	const row = (cells)=>`| ${cells.map(esc).join(' | ')} |`;
	const sep = `| ${b.headers.map((h, i)=>((b.aligns || [])[i] === 'right' ? '---:' : '---')).join(' | ')} |`;
	const out = [];
	// 加重的格子(当前这一步、今年)在文字里也标出来;整列都加重的是版面样式,不标
	const few = b.headers.map((h, i)=>{ const n = b.rows.filter((x)=>x[i] && x[i].strong && x[i].t).length; const all = b.rows.filter((x)=>x[i] && x[i].t).length; return n > 0 && (n * 3 <= b.rows.length || n < all); });
	const cellOf = (x, i)=>(few[i] && x.strong && x.t && x.t.indexOf('*') < 0 ? `**${oneLine(x.t)}**` : x.t);
	// 长表每 25 行重复一次表头;余下不到 8 行就不另起一段
	const parts = [];
	for(let i = 0; i < b.rows.length; i += REPEAT_HEAD_EVERY){ const l = b.rows.slice(i, i + REPEAT_HEAD_EVERY); if(parts.length && l.length < 8){ parts[parts.length - 1].push(...l); }else{ parts.push(l); } }
	parts.forEach((l, i)=>{
		if(i){ out.push(''); }
		out.push(row(b.headers), sep, ...l.map((r)=>row(r.map(cellOf))));
	});
	return out;
}

export function renderMarkdown(doc){
	const c = colon(doc.lang);
	const out = [`# ${doc.title}`, ''];
	(doc.head || []).forEach((it)=>out.push(`- ${it.k}${c}${oneLine(it.v.t)}`));
	textSections(doc).forEach((s)=>{
		out.push('', `## ${s.title}`, '');
		s.blocks.forEach((b, i)=>{
			if(i){ out.push(''); }
			if(b.type === 'table'){ out.push(...mdTable(b)); }
			else if(b.type === 'kvs'){ b.items.forEach((it)=>out.push(`- ${it.k}${c}${kvText(it, doc.lang)}`)); }
			else if(b.type === 'list'){ b.items.forEach((it)=>out.push(`- ${oneLine(it.t)}`)); }
			else if(b.type === 'subhead'){ out.push(`### ${oneLine(b.text)}`); }
			else if(b.type === 'quote'){ b.lines.forEach((l)=>out.push(l.trim() ? `> ${l}` : '>')); }
			else{ out.push(b.strong ? `**${oneLine(b.text)}**` : oneLine(b.text)); }
		});
	});
	return `${out.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

// 显示宽度:汉字、假名、全角标点算 2 格
// 时期横轴下的小刻度:「75~78」放不下就只写起点「75」,起点也放不下才空着
export function tickText(t, fits){
	const s = `${t || ''}`;
	const from = (s.match(/^(-?\d+)\s*[~～–—-]/) || [])[1];
	return fits(s) ? s : (from && fits(from) ? from : '');
}
export function textWidth(s){
	let w = 0;
	for(const ch of `${s || ''}`){ w += /[ᄀ-ᅟ⺀-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦]/.test(ch) ? 2 : 1; }
	return w;
}
// 一格里最长的一个不可断开的词(不断行空格连着的、连写的片假名都算一整个)
// 短格整格不折;位置、日期、片假名词折成两行就难读,长一点也不折
export const SHORT = 15;
export const UNIT_CELL = /\d°|^-?\d{1,5}-\d\d-\d\d|^[ァ-ヺー・]+$/;
export const longestWord = (t)=>Math.max(0, ...`${t || ''}`.split(/(?:[^\S\u00a0]|[,，、;；/])+/).map((w)=>(w.indexOf('\u00a0') < 0 && /[\u3000-\u9fff\uf900-\ufaff]/.test(w) ? Math.max(Math.min(6, textWidth(w)), ...(w.match(/[ァ-ヺー]+/g) || []).map((k)=>Math.min(14, textWidth(k)))) : textWidth(w))));
const pad = (s, w, right)=>{ const sp = ' '.repeat(Math.max(0, w - textWidth(s))); return right ? sp + s : s + sp; };

function txtTable(b){
	const rows = b.rows.map((r)=>r.map((c)=>oneLine(c.t) || '—'));
	const all = [b.headers.map(oneLine), ...rows];
	const w = b.headers.map((h, i)=>Math.max(...all.map((r)=>textWidth(r[i] || ''))));
	const line = (r)=>r.map((v, i)=>(i === r.length - 1 && (b.aligns || [])[i] !== 'right' ? v : pad(v || '', w[i], (b.aligns || [])[i] === 'right'))).join('  ').replace(/\s+$/, '');
	return all.map(line);
}

export function renderPlainText(doc){
	const out = [doc.title, ''];
	const kv = (items)=>{
		const w = Math.min(20, Math.max(0, ...items.map((it)=>textWidth(it.k))));
		items.forEach((it)=>out.push(`${pad(it.k, w)}  ${kvText(it, doc.lang)}`));
	};
	kv(doc.head || []);
	textSections(doc).forEach((s)=>{
		out.push('', '', s.title, '');
		s.blocks.forEach((b, i)=>{
			if(i){ out.push(''); }
			if(b.type === 'table'){ out.push(...txtTable(b)); }
			else if(b.type === 'kvs'){ kv(b.items); }
			else if(b.type === 'list'){ b.items.forEach((it)=>out.push(oneLine(it.t))); }
			else if(b.type === 'subhead'){ out.push(oneLine(b.text)); }
			else if(b.type === 'quote'){ b.lines.forEach((l)=>out.push(`    ${l}`.replace(/\s+$/, ''))); }
			else{ out.push(oneLine(b.text)); }
		});
	});
	return `${out.join('\n').replace(/\n{4,}/g, '\n\n\n').trim()}\n`;
}
export { colon as kvColon };
