// 皇极经世 · 导出文档。心易所得一卦与体用先出,会运世到分的值卦一张表;年表、所选的经文在后。
import { gz, num, raw, join, list, table, kvs, section, strong, trimTable, quote, quoteText, subhead } from '../cells';
import { plainHead, lunarRow, simp, guaOf, guaOfLines, moved, guaFigure } from './xiaoshuKit';

const ZHI = '子丑寅卯辰巳午未申酉戌亥';
const ELEM = { 乾: '金', 兑: '金', 离: '火', 震: '木', 巽: '木', 坎: '水', 艮: '土', 坤: '土' };
// 三爻(自下而上)→ 卦
const TRI = { 111: '乾', 110: '兑', 101: '离', 100: '震', '011': '巽', '010': '坎', '001': '艮', '000': '坤' };
const NEXT = '木火土金水';
const NTH = ['初', '二', '三', '四', '五', '上'];
// 经文是整章照抄的书,只收一段;余下在软件的典籍页
const BOOK_MAX = 4000;
// 这一卦于体卦:生、克、泄、被克、比和
function toBody(tri, body){
	const d = (NEXT.indexOf(ELEM[body]) - NEXT.indexOf(ELEM[tri]) + 5) % 5;
	return ['比和', '生体', '克体', '体克', '体生'][d];
}
const el = (tri)=>({ k: 'text', v: ELEM[tri], el: ELEM[tri] });

// 经文一段动辄上千字,版面分不了栏:在句号处断成两百字上下的小段。引号没合上、或句子以引号收尾的地方不断
const cutLong = (t)=>{
	if(t.length < 320){ return [t]; }
	const out = ['']; let open = 0;
	Array.from(t).forEach((c, i, a)=>{
		const n = out.length - 1;
		out[n] += c;
		if(/[“「‘『]/.test(c)){ open += 1; }else if(/[”」’』]/.test(c)){ open -= 1; }
		if(c === '。' && open <= 0 && out[n].length >= 150 && a.length - i > 40){ out.push(''); }
	});
	return out.filter(Boolean);
};

export function buildHuangJiDoc(snap, { level = 'curated' } = {}){
	const full = level === 'full';
	const T = '心易发微';
	const kv = (t, k)=>simp(snap.kv(t, k));
	const sky = {};
	['正卦', '运卦', '世卦', '旬卦'].forEach((k)=>{ const m = kv('天道卦', k).match(/^(.+?)(?:，动爻：(\d))?$/); const g = m && guaOf(m[1]); if(g){ sky[k] = { g, move: Number(m[2]) || 0 }; } });
	if(!sky.正卦){ return null; }

	// ── 心易:本、互、变三卦与体用。键名原是繁体
	const xin = {};
	snap.kvs(T).forEach((x)=>{ xin[simp(x.k)] = simp(x.v); });
	const ben = guaOf(xin.本卦);
	const dong = Number(xin.动爻) || 0;
	const bian = guaOf(xin.变卦) || moved(ben, dong);
	const hu = guaOf(xin.互卦) || (ben ? guaOfLines([1, 2, 3, 2, 3, 4].map((i)=>ben.lines[i])) : null);
	const half = (g, up)=>(g ? TRI[g.lines.slice(up ? 3 : 0, up ? 6 : 3).join('')] : '');
	let main = null;
	let tiyong = null;
	if(ben && ELEM[xin.体卦] && ELEM[xin.用卦]){
		const body = xin.体卦;
		const usedUp = dong > 3;
		const how = `${xin.体用五行 || ''}`.match(/\) (\S+) 用/);
		const seen = [['体卦', body, ''], ['用卦', xin.用卦], ['体互', half(hu, !usedUp)], ['用互', half(hu, usedUp)], ['变出之卦', half(bian, usedUp)]].filter((x)=>ELEM[x[1]]);
		main = section('xinyi', 'chart', '心易', [
			guaFigure([['本卦', ben, dong], ['互卦', hu], ['变卦', bian]].filter((x)=>x[1]).map(([k, g, move])=>({ head: join([k, g.short], ' '), lines: g.lines, move }))),
			kvs([
				{ k: '本卦', v: strong(ben.name) }, { k: '动爻', v: NTH[dong - 1] ? `${NTH[dong - 1]}爻动` : '' }, { k: '变卦', v: bian ? strong(bian.name) : '' }, { k: '互卦', v: hu ? hu.name : '' },
				{ k: '体用', v: strong(how ? how[1] : '') },
				{ k: '当令', v: list([kv('起盘', '旺') ? `${kv('起盘', '旺')}旺` : '', kv('起盘', '相') ? `${kv('起盘', '相')}相` : '']) },
			]),
		], { from: [T, '起盘'] });
		tiyong = section('tiyong', 'chart', '体用', table(['位', '卦', '五行', '与体'], seen.map((x)=>[x[0], x[1], el(x[1]), x[0] === '体卦' ? '' : toBody(x[1], body)])), { from: [T] });
	}

	// ── 值卦:会运世旬由上一级动一爻而来
	const at = (k)=>{ const m = `${snap.kv('元会运世', k)}`.match(/^(\d+)（(\d+)\/(\d+)）$/); return m ? { n: Number(m[1]), i: Number(m[2]), of: Number(m[3]) } : null; };
	const seq = (k)=>{ const x = at(k); return x ? join([k === '会' ? `${ZHI[x.i - 1]}会` : `第${x.n}${k}`, raw(`${x.i}/${x.of}`)], ' · ') : ''; };
	const from = (k, up)=>{ const x = sky[k]; const p = sky[up]; if(!x || !x.move){ return ''; } return p && (moved(p.g, x.move) || {}).name === x.g.name ? join([p.g.name, `${NTH[x.move - 1]}爻动`], ' ') : `${NTH[x.move - 1]}爻动`; };
	const rows = [['会', '正卦', seq('会'), ''], ['运', '运卦', seq('运'), from('运卦', '正卦')], ['世', '世卦', seq('世'), from('世卦', '运卦')], ['旬', '旬卦', '', from('旬卦', '世卦')]]
		.filter((r)=>sky[r[1]]).map((r)=>[r[0], r[2], strong(sky[r[1]].g.name), r[3]]);
	['年', '月', '日', '时', '分'].forEach((u)=>{ const g = guaOf(kv('人事卦', `${u}卦`)); if(g){ rows.push([u, gz(snap.kv('起盘', `${u}柱`)), strong(g.name), '']); } });
	const zhi = section('zhigua', 'timeline', '值卦', table(['值', '时位', '值卦', '由来'], rows, { widths: [12, 26, 28, 34], span: '7,8,12' }), { from: ['元会运世', '天道卦', '人事卦'] });

	// ── 年表:只在有朝代、年号可写时出
	const recs = [];
	snap.kvs('历史年表').forEach(({ k, v })=>{ if(k === '年代'){ recs.push({}); } const r = recs[recs.length - 1]; if(r){ r[k] = simp(v); } });
	const tab = snap.table('历史年表');
	if(tab){ tab.rows.forEach((r)=>recs.push({ 年代: `${r[0]}起，${r[1]}年`, 朝代: simp(r[2]), 称号: simp(r[3]), 名讳: simp(r[4]), 年号: simp(r[5]) })); }
	const has = (v)=>v && !/^(无|—)$/.test(v);
	const era = recs.filter((r)=>['朝代', '称号', '名讳', '年号'].some((k)=>has(r[k])));
	const history = era.length ? section('nianbiao', 'timeline', '历史年表', trimTable(table(['起年', '年数', '朝代', '称号', '名讳', '年号'], era.map((r)=>{ const m = `${r.年代 || ''}`.match(/^(-?\d+)起，(\d+)年$/); return [m ? raw(m[1]) : raw(r.年代), m && Number(m[2]) < 9999 ? num(m[2]) : ''].concat(['朝代', '称号', '名讳', '年号'].map((k)=>(has(r[k]) ? quoteText(r[k]) : ''))); }))), { from: ['历史年表'] }) : null;

	// ── 所选的一章
	const S = '经典原文';
	const lines = snap.rawLines(S).map((l)=>`${l}`.trim());
	const start = lines.findIndex((l)=>/^◆/.test(l));
	let book = null;
	const title = kv(S, '典籍').match(/^(.+?)（(.+)）$/) || [];
	if(full && start >= 0){
		const text = [];
		let size = 0;
		lines.slice(start + 1).filter(Boolean).forEach((l)=>{
			if(size >= BOOK_MAX){ return; }
			const s = l.slice(0, BOOK_MAX - size);
			size += s.length;
			// 卷末校官题名一行一个名字,接成一行
			if(s.length < 16 && text.length && text[text.length - 1].length < 60){ text[text.length - 1] += `　${s.replace(/　/g, '')}`; }else{ text.push(s.length < 16 ? s.replace(/　/g, '') : s); }
		});
		const parts = [].concat(...text.map(cutLong));
		if(text.length && !/^本节无正文/.test(text[0])){
			book = section('jingwen', 'source', '经文', [subhead(join([title[1] || '', simp(lines[start].replace(/^◆\s*/, ''))], ' · ')), ...parts.map((x)=>({ ...quote(x, { plain: true }), span: '12' }))], { level: 'full', from: [S] });
		}
	}
	const basis = section('koujing', 'glossary', '计算口径', kvs([{ k: '节气', v: snap.kv('起盘', '节气') }, lunarRow(snap, '起盘'), full && title[1] ? { k: '典籍', v: title[1], hint: title[2].replace(/^（([^（）]+)）/, '$1·') } : null]), { from: ['起盘', S] });
	return {
		key: 'huangji', tech: '皇极经世', title: '皇极经世', termNotes: true, ownChart: true,
		head: plainHead(snap, '起盘'),
		sections: [main, tiyong, zhi, history, basis, book].filter(Boolean),
	};
}
