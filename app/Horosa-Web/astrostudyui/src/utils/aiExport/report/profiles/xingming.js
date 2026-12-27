// 姓名学 · 导出文档:一张表看完五格(数、五行、吉凶、数理),三才逐条,笔画的来历,候选名比较。
import { raw, list, join, num, strong, table, kvs, para, section, trimTable } from '../cells';
import { restSections } from './eastKit';

const GE = ['天格', '人格', '地格', '外格', '总格'];
const FLAGS = [['shortLife', '短命数'], ['destruction', '破坏数'], ['leader', '头领数']];
const PAGES = /[(（]([^()（）]*第 ([\d–]+) 页)[)）]/;
// 「吉;原书「イ」第 142–143 页」这一类括注只留判语,页码另放
const pageOf = (v)=>{ const m = `${v || ''}`.match(/第 ([\d–]+) 页/); return m ? `第 ${m[1]} 页` : ''; };
const noPage = (v)=>`${v || ''}`.replace(PAGES, '').trim();

function charRow(line){
	const m = line.match(/^(姓|名) (\S+)(?: → (\S+))? (\d+) 画(?:\((.+)\))?$/);
	if(!m){ return null; }
	const parts = (m[5] || '').match(/^(\S+) (\d+) \+ (\d+)$/);
	const hand = (m[5] || '').match(/^手填;康熙 (\S+)$/);
	return { role: m[1], ch: m[2], trad: m[3] || '', strokes: Number(m[4]), radical: parts ? parts[1] : '', a: parts ? Number(parts[2]) : 0, b: parts ? Number(parts[3]) : 0, note: hand ? `手填·${hand[1]}` : (parts ? '' : (m[5] || '')) };
}

export function buildXingmingDoc(snap, { level = 'curated' }){
	const N = '姓名与笔画';
	const S = '三才';
	if(!snap.lines(N).length){ return null; }
	const full = level === 'full';
	const used = [];
	const from = (...t)=>{ t.forEach((x)=>used.push(x)); return t.filter((x)=>snap.has(x)); };
	const lines = (t)=>snap.lines(t).map((l)=>`${l}`.trim()).filter(Boolean);

	// ── 姓名与笔画
	const head = lines(N).map((l)=>l.match(/^姓名[:：](.+?)(?:\(姓「(.+?)」(.+?) · 名 (\d+) 字\))?[;；]\s*(?:性别[:：](.+)|(.+))$/)).filter(Boolean)[0] || [];
	const chars = lines(N).map(charRow).filter(Boolean);
	const reminders = lines('提醒').filter((l)=>l !== '无');
	const variants = (reminders.map((l)=>l.match(/^一简对多繁、笔画不同[:：](.+)$/)).filter(Boolean)[0] || ['', ''])[1].split('、').map((x)=>x.match(/^(\S+?)\(取 (\S+?)；可选 (.+)\)$/)).filter(Boolean);
	const altOf = (ch)=>{ const v = variants.filter((x)=>x[1] === ch)[0]; return v ? raw(v[3]) : ''; };
	const name = section('xingming', 'chart', '姓名与笔画', [
		kvs([
			{ k: '姓', v: head[2] ? join([raw(head[2]), `姓式·${head[3]}`], ' · ') : '' }, { k: '名', v: head[4] ? join([raw(chars.filter((c)=>c.role === '名').map((c)=>c.ch).join('')), `字数·${head[4]}`], ' · ') : '' },
			{ k: '查不到笔画的字', v: raw(((head[6] || '').match(/^查不到笔画的字[:：](.+?)(?:\(|$)/) || ['', ''])[1]) },
		]),
		chars.length ? trimTable(table(['位', '字', '康熙字形', '部首', '部首画', '余画', '笔画', '备注', '可选字形'], chars.map((c)=>[`位·${c.role}`, raw(c.ch), raw(c.trad || c.ch), raw(c.radical), c.radical ? num(c.a) : '', c.radical ? num(c.b) : '', strong(num(c.strokes)), c.note, altOf(c.ch)]), { aligns: ['left', 'left', 'left', 'left', 'right', 'right', 'right'] })) : null,
	], { from: from(N) });

	// ── 五格与八十一数理
	const ge = {};
	lines('五格').forEach((l)=>{ const m = l.match(/^(天格|人格|地格|外格|总格) (\d+)(\(含假数 1\))? · (\S+) · (.+)$/); if(m){ ge[m[1]] = { v: Number(m[2]), fake: !!m[3], wx: m[4], grade: m[5] }; } });
	const say = {};
	lines('八十一数理').forEach((l)=>{
		const m = l.match(/^(天格|人格|地格|外格|总格) (\d+)(?:\(过 81 折为 (\d+)\))?[:：](.+?) —— (.+)$/);
		if(!m){ return; }
		const bits = m[5].split(';');
		say[m[1]] = { reduced: m[3] || '', text: bits[0], listed: bits.filter((x)=>/^吉凶依据[:：]/.test(x))[0] || '', other: (bits.filter((x)=>/^另[:：]/.test(x))[0] || '').replace(/^另[:：]/, '') };
	});
	// 特别数:提醒段逐条写着「地格 9 是短命数」
	const flagOf = (k)=>FLAGS.filter((f)=>reminders.some((l)=>l.indexOf(`${k} `) === 0 && l.indexOf(f[1]) >= 0)).map((f)=>f[1]);
	// 取数:拿各字笔画重演一遍,和数对得上才写
	const s = chars.filter((c)=>c.role === '姓').map((c)=>c.strokes);
	const g = chars.filter((c)=>c.role === '名').map((c)=>c.strokes);
	const sum = (a)=>a.reduce((x, y)=>x + y, 0);
	const src = { 天格: ge.天格 && ge.天格.fake ? s.concat([1]) : s, 人格: s.slice(-1).concat(g.slice(0, 1)), 地格: ge.地格 && ge.地格.fake ? g.concat([1]) : g, 外格: (s.length === 1 ? [1] : s.slice(0, -1)).concat(g.length === 1 ? [1] : g.slice(1)), 总格: s.concat(g) };
	const srcOf = (k)=>(src[k].length > 1 && sum(src[k]) === ge[k].v ? raw(src[k].join(' + ')) : '');
	const bad = reminders.map((l)=>(l.match(/^四格中不吉[:：](.+)$/) || [])[1]).filter(Boolean)[0];
	const good = reminders.some((l)=>/^人 \/ 地 \/ 外 \/ 总四格都是吉数$/.test(l));
	const wuge = section('wuge', 'chart', '五格与八十一数理', [
		trimTable(table(['格', '数', '取数', '五行', '吉凶', '数理', '特别数'], GE.filter((k)=>ge[k]).map((k)=>{
			const t = say[k] || {};
			return [k === '人格' ? strong(k) : k, join([strong(num(ge[k].v)), t.reduced ? `折为·${t.reduced}` : ''], ' '), srcOf(k), ge[k].wx, ge[k].grade === '不论吉凶' ? '不论吉凶' : strong(ge[k].grade), list([t.text, t.other], '；'), list(flagOf(k))];
		}), { aligns: ['left', 'right', 'left'] })),
		bad || good ? kvs([{ k: '人地外总四格', v: good ? strong('四格全吉') : `不吉·${bad}` }, { k: '外格', v: reminders.some((l)=>/恒为 2/.test(l)) ? '单姓单名，外格恒为 2' : '' }, { k: '头领数', v: reminders.some((l)=>/未定性别/.test(l)) ? '男命吉，女命大凶；性别未定，按男命判' : (reminders.some((l)=>/头领数/.test(l)) ? '男命吉，女命大凶' : '') }]) : null,
		full && GE.some((k)=>(say[k] || {}).listed) ? kvs(GE.filter((k)=>(say[k] || {}).listed).map((k)=>({ k: `${k}依据`, v: /明列/.test(say[k].listed) ? '吉凶数表明列' : '吉凶数表未列，按简表与逐数详解归纳' }))) : null,
	], { from: from('五格', '八十一数理', '提醒') });

	// ── 三才
	const tri = snap.kv(S, '天 · 人 · 地五行').split(/\s*·\s*/).filter(Boolean);
	const rel = lines(S).map((l)=>l.match(/^(人格对天格|人格对地格|整体)[:：](.+?)\((.+?)\)—— (.+)$/)).filter(Boolean);
	const rows = rel.map((m)=>{ const parts = m[4].split(';'); return [m[1] === '整体' ? '整体' : m[1], strong(m[2].trim()), (m[3].match(/^(大凶|凶|吉凶参半|吉|平)/) || ['', ''])[1], list(parts, '；'), full ? pageOf(m[3]) : '']; });
	const extra = lines(S).map((l)=>l.match(/^(附|三字配置)[:：](.+)$/)).filter(Boolean).map((m)=>{ const t = m[2].match(/^([木火土金水]{3}) —— (.+)$/); return [m[1] === '附' ? '附注' : m[1], t ? list(t[1].split(''), '') : '', '', t ? t[2] : noPage(m[2]), full ? pageOf(m[2]) : '']; });
	const sancai = section('sancai', 'chart', '三才配置', [
		tri.length === 3 ? kvs(['天', '人', '地'].map((k, i)=>({ k: `${k}格五行`, v: strong(tri[i]) }))) : null,
		trimTable(table(['看什么', '关系', '吉凶', '断语', '原书页码'], rows.concat(extra))),
	], { from: from(S) });

	// ── 候选比较
	const cand = lines('候选比较').map((l)=>{
		const m = l.match(/^(\S+?)[:：]人 (\d+) (\S+) · 地 (\d+) (\S+) · 外 (\d+) (\S+) · 总 (\d+) ([^;；\s]+)[;；]三才 (.+?) \/ ([^;；]+)([;；]四格全吉)?$/);
		if(!m){ const x = l.match(/^(\S+?)[:：](.+)$/); return x ? [raw(x[1]), '', '', '', '', x[2], '', ''] : null; }
		const cell = (i)=>join([num(m[i]), m[i + 1]], ' ');
		return [strong(raw(m[1])), cell(2), cell(4), cell(6), cell(8), m[10], m[11].trim(), m[12] ? strong('四格全吉') : ''];
	}).filter(Boolean);
	const compare = cand.length ? section('houxuan', 'relation', '候选名比较', trimTable(table(['姓名', '人格', '地格', '外格', '总格', '天与人', '人与地', '合看'], cand)), { from: from('候选比较') }) : null;

	// ── 口径
	const strokeRule = lines(N).filter((l)=>/^笔画口径[:：]/.test(l))[0] || '';
	const books = lines('八十一数理').concat(lines(S), [strokeRule]).join('\n');
	const book = (t)=>(books.indexOf(t) >= 0 ? `《${t}》` : '');
	const caliber = section('koujing', 'glossary', '计算口径', [
		strokeRule ? para('笔画：康熙字典笔画，部首按本字，一至十按数值，简体先换繁体再数。') : null,
		ge.天格 ? para('五格：天格为姓的笔画和，人格为姓末字加名首字，地格为名的笔画和，总格为姓名笔画和，外格为总格减人格；单姓、单名各加假数 1。') : null,
		kvs([{ k: '数理依据', v: book('最新姓名学') ? join([book('最新姓名学'), full ? '第 42–53、198–223 页' : ''], ' ') : '' }, { k: '三才依据', v: book('熊崎式姓名学大奥義') ? join([book('熊崎式姓名学大奥義'), full ? '人之卷 第 142–155 页' : ''], ' ') : '' }, { k: '轻重', v: /以数理为主/.test(books) ? '数理为主，三才为辅' : '' }, { k: '数理释义', v: full && /为本软件概括/.test(books) ? '概括，非原文' : '' }]),
	], { from: from(N, '五格') });
	// 整段认不出格式时不当作已用,留给后面照原话放
	const read = { [N]: head[1] || chars.length, 五格: ge.人格, 八十一数理: say.人格, 提醒: true, [S]: rows.length, 候选比较: cand.length };
	return {
		key: 'xingming', tech: '姓名学', title: '姓名学', termNotes: true, head: [{ k: '姓名', top: true, v: head[1] ? strong(raw(head[1])) : '' }, { k: '性别', top: true, v: head[5] ? `性别·${head[5]}` : '' }].filter((it)=>it.v),
		sections: [wuge, sancai, name, compare].concat(restSections(snap, used.filter((t)=>read[t])), [caliber]).filter(Boolean),
	};
}
