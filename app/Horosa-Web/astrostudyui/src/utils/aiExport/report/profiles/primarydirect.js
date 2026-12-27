// 主限法 · 导出文档。第一页:此刻前后各三次、起算口径、近 15 年;完整档再接其余年份与全部设置。
// 主限天球没有自己的快照,导出的也是这一份(多一段「当前动画所指」)。
import { raw, num, list, join, strong, table, kvs, para, section, inText, onPaper, isBlankCell } from '../cells';
import { nowParts, ymdText, minutePart } from '../nowInfo';
import { periodBar, plainSection } from './kit';
import { readBirth, dayAt, ageOn, ageNow, starOf, aroundNow, agoText, datedTable, byYearSpans, brief, stamp, lit } from './directionsKit';

const ASPECT = { 0: '合相', 60: '六合', 90: '刑', 120: '拱', 180: '冲' };
const ORDER = ['上升', '中天', '太阳', '月亮', '福点', '水星', '金星', '火星', '木星', '土星', '天王星', '海王星', '冥王星', '北交', '南交', '宿命点'];
const rank = (n)=>{ const i = ORDER.indexOf(n); return i < 0 ? 99 : i; };
// 古典推主限取这五个应星:上升、中天、日、月、福点
const FIVE = ORDER.slice(0, 5);

// 「冥 (4th; -)的120度左相位处」「水 (10th; 2R11R)的映点」「牡羊的火 (8th; 4R9R)界」「第3宫头」→ 星、相位
export function readPoint(text){
	const s = `${text || ''}`.trim();
	const a = s.match(/^(.+?)的(\d+)度(左|右)?相位处$/);
	if(a){ return { star: starOf(a[1]), deg: Number(a[2]), side: a[3] || '', how: `${a[3] || ''}${ASPECT[a[2]] || `${a[2]}°`}` }; }
	const b = s.match(/^(.+?)的(映点|反映点|赤纬平行点|反平行点)$/);
	if(b){ return { star: starOf(b[1]), how: b[2] }; }
	const c = s.match(/^(.+?)的(世界平行|急动平行)·(\S+)$/);
	if(c){ return { star: starOf(c[1]), how: `${c[2]}·${c[3]}` }; }
	const d = s.match(/^(\S+?)的(.+?)界$/);
	if(d && /\(\d+th;/.test(d[2])){ return { star: starOf(d[2]), how: `${d[1]}界` }; }
	return { star: starOf(s.replace(/^恒星 /, '')), deg: 0, how: '合相' };
}
function readRows(snap, birth){
	const t = snap.table('主限法表格');
	return (t ? t.rows : []).filter((r)=>r[3] && r[3] !== '无').map((r)=>{
		const m = `${r[0]}`.match(/^(-?)(\d+)度(\d+)分$/);
		const p = readPoint(r[1]);
		const s = readPoint(r[2]);
		const at = stamp(r[3]);
		if(!at){ return null; }
		return { ...at, conv: !!(m && m[1]), arc: m ? Number(m[2]) + Number(m[3]) / 60 : null, arcText: m ? `${Number(m[2])}°${m[3].padStart(2, '0')}′` : `${r[0] || ''}`, p, s, age: ageOn(birth.utcDay, at.day) };
	}).filter(Boolean);
}
const dirWord = (r)=>(r.conv ? '逆向' : '顺向');
const howText = (p)=>(p.deg ? join([p.how, raw(`${p.deg}°`)], ' ') : p.how);
const paperHead = ['日期（UTC）', '短·年龄', '短·弧', '短·迫星', '短·相位', '短·应星'];
// 弧照快照的写法:逆向带负号
const paperRow = (r)=>[raw(`${r.conv ? '-' : ''}${r.arcText}`), brief(r.p.star.name), brief(r.p.how), brief(r.s.star.name)];
const textTable = (rows)=>table(['日期（UTC）', '年龄', '弧', '顺逆', '迫星', '相位', '应星'], rows.map((r)=>[raw(r.date), num(r.age), raw(r.arcText), dirWord(r), r.p.star.name, howText(r.p), r.s.star.name]), { aligns: ['left', 'right', 'right'] });

export function buildPrimaryDirectDoc(snap, { now, level = 'curated', extra = {} }){
	const fullDoc = level === 'full';
	if(!snap.has('主限法表格') || !snap.has('主限法设置')){ return null; }
	const birth = readBirth(snap, extra);
	const rows = readRows(snap, birth);
	const set = {};
	snap.kvs('主限法设置').forEach((it)=>{ set[it.k] = it.v; });
	const TABLE = ['主限法表格'];

	const nowT = nowParts(now);
	const today = dayAt(nowT);
	const around = aroundNow(rows, today, 3);
	const live = around.started && !around.ended;   // 表里排到了现在(古人的盘排不到)

	// ── 此刻前后
	const event = (r)=>[raw(minutePart(r.date)), agoText(r.day, today), num(r.age), raw(r.arcText), dirWord(r), r.p.star.name, howText(r.p), r.s.star.name];
	let nowSec = null;
	let nowArc = '';
	if(live){
		// 弧与年数同步增减,按前后两次应期取此刻的弧
		const a = around.past[around.past.length - 1];
		const b = around.next[0];
		const arc = a.arc !== null && b.arc !== null && b.day > a.day && b.arc >= a.arc ? a.arc + ((b.arc - a.arc) * (today - a.day)) / (b.day - a.day) : null;
		if(arc !== null){ nowArc = `${Math.floor(arc)}°${`${Math.floor((arc % 1) * 60)}`.padStart(2, '0')}′`; }
		const mark = [ymdText(nowT), '此刻', num(ageOn(birth.day, today)), '', '', '', '', ''];
		nowSec = section('cike', 'now', '此刻前后', [
			lit(table(['日期（UTC）', '距今', '年龄', '弧', '顺逆', '迫星', '相位', '应星'], around.past.map(event).concat([mark.map((c)=>(isBlankCell(c) ? '' : strong(typeof c === 'string' && /^\d/.test(c) ? raw(c) : c)))], around.next.map(event)), { aligns: ['left', 'left', 'right', 'right'] })),
		], { from: TABLE.concat('当前时点') });
	}

	// ── 起算口径
	const uniq = (l)=>l.filter((x, i, a)=>a.indexOf(x) === i).sort((x, y)=>rank(x) - rank(y));
	const sigs = uniq(rows.map((r)=>r.s.star.name));
	const proms = uniq(rows.map((r)=>r.p.star.name));
	const hows = uniq(rows.map((r)=>`${r.p.how}`.replace(/^[左右]/, '').replace(/^.+界$/, '界').replace(/·.+$/, ''))).sort((a, b)=>Object.values(ASPECT).concat(a, b).indexOf(a) - Object.values(ASPECT).concat(a, b).indexOf(b));
	const RATE = { Ptolemy: '1° 合 1 年', Naibod: '0°59′08″ 合 1 年' };
	const shown = ['弧算法（投影）', '盘面宫制（分宫）', '度数换算', '方向类型', '向运方向', '框架', '推运方法', '自定义钥匙率', '界系'];
	const basis = section('qisuan', 'now', '起算口径', kvs([
		{ k: '推运方法', v: set['推运方法'] }, { k: '弧算法', v: set['弧算法（投影）'] }, { k: '盘面宫制', v: set['盘面宫制（分宫）'] },
		{ k: '度数换算', v: set['度数换算'], hint: RATE[set['度数换算']] || set['自定义钥匙率'] || '' },
		{ k: '方向类型', v: set['方向类型'] }, { k: '向运方向', v: `${set['向运方向'] || ''}`.split(' + ').length > 1 ? list(['顺向', '逆向']) : set['向运方向'] }, { k: '框架', v: set['框架'] }, { k: '界系', v: set['界系'] },
		{ k: '应星 S', v: list(sigs.length > 24 ? sigs.slice(0, 24).concat('等') : sigs) }, { k: '迫星 P', v: list(proms.length > 24 ? proms.slice(0, 24).concat('等') : proms) }, { k: '相位', v: list(hows) },
	]), { from: ['主限法设置'] });

	// ── 近 15 年:今年之前四年到之后十年
	const from = nowT.y - 4;
	const to = nowT.y + 10;
	const near = live ? rows.filter((r)=>r.t.y >= from && r.t.y <= to) : [];
	const mark = { t: nowT, day: today, age: ageOn(birth.day, today) };
	const years = live ? Array.from({ length: 15 }, (_, i)=>from + i) : [];
	const count = (y)=>rows.filter((r)=>r.t.y === y).length;
	const bar = years.length ? periodBar(years.map((y)=>({ name: num(count(y)), from: `${y}-01-01`, to: `${y + 1}-01-01`, label: `${y}` })), now, { legend: '每格一年，数字是当年应期次数。' }) : null;
	const nearSec = near.length ? section('jin15', 'now', `近 15 年应期（${from}–${to}）`, [bar, onPaper(datedTable(near, paperHead, paperRow, mark, ['right'])), inText(textTable(near))], { from: TABLE }) : null;

	// ── 其余年份
	const rest = (id, title, l)=>(l.length ? section(id, 'timeline', title, byYearSpans(l, 72, paperHead, paperRow, ['right']).concat(inText(textTable(l))), { level: 'full', from: TABLE }) : null);
	const later = rest('yihou', `其后应期（${to + 1} 年起）`, live ? rows.filter((r)=>r.t.y > to) : []);
	const before = rest('yiqian', `往年应期（${from - 1} 年以前）`, live ? rows.filter((r)=>r.t.y < from) : []);
	// 排不到现在的盘:完整档全列;精选档只列五个古典应星的
	const wuying = !live && rows.length ? section('quanbu', 'timeline', fullDoc ? '全部应期' : '应期（上升、中天、太阳、月亮、福点为应星）', (()=>{ const l = fullDoc ? rows : rows.filter((r)=>FIVE.includes(r.s.star.name)); return byYearSpans(l, 72, paperHead, paperRow, ['right']).concat(inText(textTable(l))); })(), { from: TABLE }) : (rows.length ? null : section('quanbu', 'timeline', '全部应期', para('此设置下没有应期。'), { from: TABLE }));

	// ── 迫星、应星在本命盘的宫与主宰
	const seen = {};
	rows.forEach((r)=>[r.p.star, r.s.star].forEach((b)=>{ if(b.house && !seen[b.name]){ seen[b.name] = b; } }));
	const bodies = Object.keys(seen).sort((x, y)=>rank(x) - rank(y)).map((n)=>seen[n]);
	const natalRows = [['落宫'].concat(bodies.map((b)=>num(b.house))), ['主宰宫'].concat(bodies.map((b)=>list(b.rules.map((x)=>num(x)), ', ')))];
	const natal = section('benming', 'now', '各星的本命宫位', [
		onPaper(table(['项'].concat(bodies.map((b)=>brief(b.name))), natalRows, { variant: 'matrix', span: '12' })),
		inText(table(['星', '落宫', '主宰宫'], bodies.map((b)=>[b.name, num(b.house), list(b.rules.map((x)=>num(x)), ', ')]), { aligns: ['left', 'right', 'left'] })),
	], { from: TABLE });

	const pointed = snap.lines('主限天球·当前动画所指').length ? plainSection(snap, '主限天球·当前动画所指', { id: 'tianqiu', part: 'now', name: '天球上选中的向运' }) : null;

	// ── 口径:精选只留与缺省不同的
	const DEFAULT = { 映点迫星: '否', 界迫星: '否', 相位侧: '两侧都出', 传统逆向: '是', 忽略应星黄纬: '否', 忽略迫星黄纬: '否', 月亮视差: '否', 真位置: '否', 逆向弧用出生前太阳: '否', 日期年长: '实际天数', 相位点黄纬: '在黄道上', 显示界限法: '是' };
	const others = Object.keys(set).filter((k)=>!shown.includes(k) && (fullDoc || DEFAULT[k] !== set[k]));
	const notes = snap.kvs('方法说明').filter((it)=>fullDoc || it.k === '__');
	const caliber = section('koujing', 'glossary', '计算口径', kvs(others.map((k)=>({ k, v: /扩展$/.test(k) ? list(`${set[k] || ''}`.split('、')) : set[k] })).concat(notes)), { from: ['主限法设置', '方法说明'] });
	const terms = section('ciyi', 'now', '词义', kvs([
		{ k: '迫星', v: '走动的一方，定事情的性质。' }, { k: '应星', v: '被触及的一方，定事情落在哪一面。' },
		{ k: '顺向、逆向', v: '弧为正是顺向，为负是逆向。' }, { k: '左、右', v: '相位点在迫星黄经之后（加相位）为左，之前（减相位）为右。' },
	]), { from: TABLE });

	const age = ageNow(birth, now);
	return {
		key: 'primarydirect', tech: '主限法', title: extra.sphere ? '主限天球' : '主限法',
		head: birth.head.concat(age !== null ? [{ k: '周岁', v: num(age) }] : [], nowArc ? [{ k: '此刻弧', v: raw(nowArc) }] : []),
		sections: [nowSec, pointed, basis, terms, natal, nearSec, wuying, later, before, caliber].filter(Boolean),
	};
}
