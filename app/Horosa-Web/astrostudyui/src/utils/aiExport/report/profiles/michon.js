// 双黄道 · 导出文档。回归黄道叠恒星黄道:十二叠合的守护与谐波族在前,按族归类接着,完整档列全部有族的互动。
import { raw, num, list, join, strong, table, kvs, section, note, onPaper, inText } from '../cells';
import { fullName, degText } from '../natalFacts';
import { readBirth, ageNow } from './directionsKit';

const FAMILIES = ['12 谐', '18 谐', '20 谐', '14 谐', '24 谐奇族'];
const family = (v)=>{ const s = `${v || ''}`.trim(); return !s || s === '无' || s === '-' ? '' : s.replace(/[(（].*$/, '').trim(); };
const pairOf = (v)=>{ const m = `${v || ''}`.trim().match(/^(\S+?)—(\S+?)(?:\s+(-?[\d.]+)[°˚]?)?$/); return m ? { a: fullName(m[1]), b: fullName(m[2]), deg: m[3] || '' } : null; };
const lords = (p)=>(p ? list([p.a, p.b], '–') : '');

export function buildMichonDoc(snap, { now, level = 'curated', extra = {} }){
	const fullDoc = level === 'full';
	const OVER = '叠合';
	const MUTUAL = '互动';
	const over = ((snap.table(OVER) || {}).rows || []).map((r)=>({ no: r[0], t: r[1], s: r[2], pair: pairOf(r[3]), deg: r[4], fam: family(r[5]), dev: r[6], house: r[7] }));
	if(!over.length){ return null; }
	const birth = readBirth(snap, extra);
	const set = {};
	snap.lines('双黄道').forEach((l)=>l.split(/[；;]/).forEach((x)=>{ const m = x.match(/^\s*(守护|宫位|恒星黄道岁差)：(.+)$/); if(m){ set[m[1]] = m[2].trim(); } const o = x.match(/容许度\s*([\d.]+)[°˚]/); if(o){ set['容许度'] = `${o[1]}°`; } }));
	const pre = `${set['恒星黄道岁差'] || ''}`.match(/^([\d.]+)[°˚]\s*[(（]([^)）]*)[)）]?/);

	const paint = (f, c)=>(f ? strong(c) : c);
	const overlay = section('diehe', 'chart', '十二叠合', table(['序', '回归座', '恒星座', '宫', '守护', '距角', '族', '偏差'], over.map((o)=>[num(o.no), paint(o.fam, o.t), paint(o.fam, o.s), raw(`${o.house || ''}`.replace('/', ' / ')), lords(o.pair), raw(`${o.deg}°`), o.fam ? strong(o.fam) : '', o.dev && o.dev !== '-' ? raw(`${/^-/.test(o.dev) ? '' : '+'}${o.dev}°`) : '']), { aligns: ['right', 'left', 'left', 'left', 'left', 'right', 'left', 'right'] }), { from: [OVER], lead: true });

	const mutual = ((snap.table(MUTUAL) || {}).rows || []).map((r)=>({ id: r[0], t: pairOf(r[1]), tf: family(r[2]), s: pairOf(r[3]), sf: family(r[4]) }));
	const both = mutual.filter((m)=>m.tf && m.sf);
	const nameOf = (id)=>{ const o = over.find((x)=>x.no === id); return o ? list([o.t, o.s], '–') : raw(id); };

	// ── 按族归类:哪些叠合、哪些互动属同一族
	const known = FAMILIES.concat(over.map((o)=>o.fam), mutual.map((m)=>m.tf), mutual.map((m)=>m.sf)).filter((x, i, a)=>x && a.indexOf(x) === i);
	const groups = known.map((f)=>({ f, o: over.filter((x)=>x.fam === f), t: mutual.filter((m)=>m.tf === f), s: mutual.filter((m)=>m.sf === f) })).filter((g)=>g.o.length || g.t.length || g.s.length);
	// 版面上序号与座名不拆在两行
	const byKind = (gap)=>table(['族', '叠合', '互动：回归守护', '互动：恒星守护'], groups.map((g)=>[strong(g.f), list(g.o.map((x)=>join([num(x.no), nameOf(x.no)], gap))), list(g.t.map((m)=>raw(m.id)), ', '), list(g.s.map((m)=>raw(m.id)), ', ')]));
	const kinds = groups.length ? section('zu', 'pattern', '按族归类', [onPaper(byKind('\u00a0')), inText(byKind(' '))], { from: [OVER, MUTUAL] }) : null;

	const side = (p)=>(p ? [lords(p), raw(`${p.deg}°`)] : ['', '']);
	const shown = fullDoc ? mutual : both;
	const skipped = snap.lines(MUTUAL).map((l)=>l.match(/共?\s*(\d+)\s*组互动中两侧皆无族的\s*(\d+)\s*组/)).filter(Boolean)[0];
	const links = shown.length ? section('hudong', 'relation', fullDoc ? '叠合之间的互动' : '两侧皆有族的互动', [
		table(['叠合对', '回归守护', '距角', '回归族', '恒星守护', '距角', '恒星族'], shown.map((m)=>[m.tf && m.sf ? strong(raw(m.id)) : raw(m.id)].concat(side(m.t), m.tf, side(m.s), m.sf)), { aligns: ['left', 'left', 'right', 'left', 'left', 'right', 'left'] }),
		fullDoc && skipped ? note(`共 ${skipped[1]} 组，两侧皆无族的 ${skipped[2]} 组不列。`) : null,
	], { from: [MUTUAL] }) : null;

	const basis = section('shezhi', 'now', '两黄道', kvs([
		{ k: '恒星黄道岁差', v: raw(pre ? `${pre[1]}°` : degText(set['恒星黄道岁差'])) }, { k: 'J2000 岁差', v: raw(degText((`${pre ? pre[2] : ''}`.match(/\d+[°˚]\d+′\d+″/) || [''])[0])), hint: /随标准岁差/.test(pre ? pre[2] : '') ? '随标准岁差' : '' },
		{ k: '守护', v: set['守护'] }, { k: '宫位', v: set['宫位'] }, { k: '容许度', v: raw(set['容许度']) },
	]), { from: ['双黄道'] });
	const words = section('ciyi', 'now', '读法', kvs([
		{ k: '叠合', v: '回归第几座叠恒星的前一座，如回归牡羊叠恒星双鱼；两座守护星的本命距角落在哪一族，就是这个叠合的族。' },
		{ k: '互动', v: '两个叠合之间，回归守护对与恒星守护对各自的族。' },
		{ k: '有族', v: '有族的叠合与互动是盘中被点亮的主题。' },
		{ k: '五族', v: '12 谐为 30 度的倍数，18 谐为 20 度，20 谐为 18 度，14 谐为一周的十四分之一，24 谐奇族为 15 度的奇数倍；同时合于几族时取偏差最小的。' },
		fullDoc ? { k: '水金互换', v: '打开时，金牛、天秤与双子、室女的守护对调。' } : null,
	]), { from: ['方法说明'] });

	const age = ageNow(birth, now);
	return { key: 'michon', tech: '双黄道', title: '双黄道', head: birth.head.concat(age !== null ? [{ k: '周岁', v: num(age) }] : []), sections: [basis, words, overlay, kinds, links].filter(Boolean) };
}
