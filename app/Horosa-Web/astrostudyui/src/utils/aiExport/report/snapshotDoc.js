// 读一份技法快照(「[段名] + 正文」的纯文本):按段取键值、取表、取行。只读,不改写原文。
import { parseSectionTitleLine } from '../settingsModel';
import { splitDocxTableRow, isDocxTableSep, isTableBodyLine } from '../../mdTableParse';

const KV_RE = /^([^\s：:，,、。;；|][^：:，,。;；|]{0,23})[：:](.*)$/;

export function readSnapshot(text, { asIs = false } = {}){
	const order = [];
	const map = new Map();
	let cur = null;
	// 度数符号各处写法不一(° / º / ˚),入口先统一成一种,后面的取数只认这一种。asIs = 照原样排的通用版式:整句要拿去查译文,一个字不动
	const src = `${text || ''}`.replace(/\r\n/g, '\n');
	(asIs ? src : src.replace(/[°º]/g, '˚')).split('\n').forEach((line)=>{
		const title = parseSectionTitleLine(line.trim());
		if(title){
			cur = map.get(title);
			if(!cur){ cur = { title, lines: [] }; map.set(title, cur); order.push(title); }
			return;
		}
		if(cur){ cur.lines.push(line.replace(/\s+$/, '')); }
	});
	const linesOf = (title)=>{ const s = map.get(title); return s ? s.lines : []; };
	const snap = {
		titles: order,
		has: (title)=>map.has(title),
		// 段内全部非空行
		lines: (title)=>linesOf(title).map((l)=>l.trim()).filter(Boolean),
		rawLines: linesOf,
		kvs(title){
			return snap.lines(title).map((l)=>{ const m = l.match(KV_RE); return m ? { k: m[1].trim(), v: m[2].trim() } : null; }).filter(Boolean);
		},
		kv(title, key){
			const hit = snap.kvs(title).find((it)=>it.k === key);
			return hit ? hit.v : '';
		},
		// 段内全部表;sub = 表前最近的「◆ 小标题」
		tables(title){
			const out = [];
			const ls = linesOf(title);
			let sub = '';
			for(let i = 0; i < ls.length; i += 1){
				const l = ls[i].trim();
				const m = l.match(/^◆\s*(.+)$/);
				if(m){ sub = m[1].trim(); continue; }
				if(isTableBodyLine(l) && isDocxTableSep(ls[i + 1])){
					const headers = splitDocxTableRow(l);
					const rows = [];
					let j = i + 2;
					while(j < ls.length && isTableBodyLine(ls[j].trim()) && !isDocxTableSep(ls[j + 1])){ rows.push(splitDocxTableRow(ls[j].trim())); j += 1; }
					out.push({ sub, headers, rows });
					i = j - 1;
				}
			}
			return out;
		},
		table(title, sub){
			const all = snap.tables(title);
			return (sub ? all.find((t)=>t.sub === sub || t.sub.indexOf(sub) === 0) : all[0]) || null;
		},
		// 两列表 → 键值
		tableMap(title){
			const out = {};
			const t = snap.table(title);
			(t ? t.rows : []).forEach((r)=>{ if(r[0]){ out[r[0]] = r[1]; } });
			return out;
		},
	};
	return snap;
}

export const splitItems = (v)=>`${v || ''}`.split(/[、，,；;]\s*/).map((x)=>x.trim()).filter((x)=>x && x !== '无' && x !== '—');
