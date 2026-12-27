// 五兆 · 导出文档。本兆与兆支之断、五乡得失先出;纳甲、日支、所犯神煞一乡一行;类占九门一张表在后。
import { gz, num, list, alias, join, table, kvs, section, strong, mute, trimTable, quoteText as asIs } from '../cells';
import { artHead, simp, pillarsOf, pillarsTop, lunarRow } from './xiaoshuKit';

const SEATS = ['兆', '木乡', '火乡', '土乡', '金乡', '水乡'];
const HOME = { 木乡: '木', 火乡: '火', 土乡: '土', 金乡: '金', 水乡: '水' };
const ZHI = '子丑寅卯辰巳午未申酉戌亥';
const el = (v)=>({ k: 'text', v, el: v });
const wide = (v)=>simp(v).replace(/\(/g, '（').replace(/\)/g, '）');
// 原文照登;缺字、存疑的半角括号先换成全角
const quoteText = (v)=>asIs(wide(v), { plain: true });
const cut = (v)=>simp(v).split('、').map((x)=>x.trim()).filter((x)=>x && x !== '—');
// 「月大煞(未)、天医(左行)(午)」→ 名、支
const hits = (v)=>cut(v).map((x)=>{ const m = x.match(/^(.+)\((.)\)$/); return m ? { n: wide(m[1]), z: m[2] } : { n: x, z: '' }; });
const withZhi = (x)=>(x.z ? join([x.n, gz(x.z)], ' ') : x.n);

// 断辞一段:「木乡（子孙）见金支」「水兆土支」「候四时·水兆土支」「木乡·化鬼」
function readDuan(snap){
	const out = { seat: {}, zhao: null, sishi: '' };
	snap.kvs('断辞').forEach(({ k, v })=>{
		let m = k.match(/^(.乡)（(..)）见(.)支$/);
		if(m){ out.seat[m[1]] = { ...(out.seat[m[1]] || {}), role: m[2], zhi: m[3], text: v }; return; }
		m = k.match(/^(.乡)·(.+)$/);
		if(m){ out.seat[m[1]] = { ...(out.seat[m[1]] || {}), kind: m[2], image: v }; return; }
		if(k.indexOf('候四时') === 0){ out.sishi = v; return; }
		if(/^.兆.支$/.test(k)){ out.zhao = { k, v }; }
	});
	return out;
}
// 这三门用得少,只进完整档
const MINOR = ['卜数射覆', '卜怪异', '杂卜'];
// 「类占」里要填年命支、性别才能起的,名目后面带「待补」
const PENDING = /·待补(.+)$/;

export function buildWuZhaoDoc(snap, { level = 'curated' } = {}){
	const full = level === 'full';
	const seat = {};
	SEATS.forEach((s)=>{ const one = {}; snap.kvs(s).forEach((x)=>{ one[x.k] = simp(x.v); }); if(one.五行){ seat[s] = one; } });
	const omen = seat.兆 && seat.兆.五行;
	if(!omen || Object.keys(seat).length !== 6){ return null; }
	const duan = readDuan(snap);
	const day = `${snap.kv('起盘', '日柱')}`;

	// ── 本兆:先看兆支总断,再看君子小人、身命
	const qi = simp(snap.kv('君子小人', '本兆休王')).match(/^(.+?)（(.*?)）·(.)$/) || [];
	const people = simp(snap.kv('君子小人', '君子小人')).match(/^(君子|小人)（(.+?)。?）$/);
	const fate = simp(snap.kv('君子小人', '身命')).match(/^(.+?)：(.+?)。?$/);
	const sayings = snap.kvs('君子小人').filter((x)=>x.k === '兆辞').map((x)=>x.v);
	const main = section('zhao', 'chart', '兆与断', kvs([
		{ k: '本兆', v: strong(`${omen}兆`), hint: qi[1] ? list([`${qi[3]}令${qi[1]}`, qi[2]]) : '' },
		duan.zhao ? { k: '兆支', v: strong(duan.zhao.k) } : null,
		duan.zhao ? { k: '总断', v: asIs(wide(duan.zhao.v), { ink: true }) } : null,
		{ k: '候四时', v: quoteText(duan.sishi) },
		people ? { k: '君子小人', v: strong(people[1]), hint: people[2] } : null,
		fate ? { k: '身命', v: strong(fate[1]), hint: fate[2] } : null,
		{ k: '贵贱', v: quoteText(snap.kv('君子小人', '兆支贵贱')) },
		{ k: '剥落卦', v: quoteText(snap.kv('君子小人', '剥落卦')) },
		{ k: '兆辞', v: sayings.length ? quoteText((full ? sayings : sayings.slice(0, 1)).join('　')) : '' },
	]), { from: ['断辞', '君子小人', '兆'] });

	// ── 六位:宫、五行、六亲、旺相。六神依日干游宫;六兽在干支起盘依下柱之干,其余起法依上柱之干,两套各是各的
	const ride = {};
	simp(snap.kv('行神', '六神游宫')).split('；').forEach((x)=>{ const m = x.match(/^(兆|.乡)(..)$/); if(m){ ride[m[1]] = m[2]; } });
	const six = section('liuwei', 'chart', '六位', trimTable(table(['位', '宫', '乡', '支', '数', '六神', full ? '六兽' : '', '宫旺相', '标记'].filter(Boolean), SEATS.map((s)=>{
		const x = seat[s];
		return [strong(s), x.宫位, s === '兆' ? '' : join([el(HOME[s]), (duan.seat[s] || {}).role || ''], ' '), s === '兆' ? join([el(x.五行), '本兆'], ' ') : join([el(x.五行), x.六亲], ' '), num(x.数字), ride[s] || x.六兽, full ? x.六兽 : null, x.旺相, list(cut(x.特殊))].filter((c)=>c !== null);
	}), { aligns: ['', '', '', '', 'right'] })), { from: SEATS.concat(['特殊标记', '行神']) });
	const homes = SEATS.slice(1).filter((s)=>duan.seat[s]);
	const five = section('wuxiang', 'chart', '五乡断', table(['乡', '类', '断辞', '象'], homes.map((s)=>{ const d = duan.seat[s]; return [strong(s), strong(d.kind || ''), quoteText(d.text), (d.image || '').replace(/。$/, '')]; }), { widths: [11, 13, 34, 42], span: '7,8,12' }), { from: ['断辞'] });

	// ── 纳甲、日支、所犯神煞
	const rel = {};
	snap.kvs('纳甲').forEach(({ k, v })=>{ const m = k.match(/^(兆|.乡) (..)$/); const r = `${v}`.match(/：(.+)$/); if(m && r){ (rel[m[1]] = rel[m[1]] || {})[m[2]] = cut(r[1]); } });
	const pair = (s, tag)=>{ const m = `${snap.kv('纳甲', s)}`.match(new RegExp(`${tag}.：([^　]+)`)); return m ? cut(m[1]) : []; };
	const empty = {};
	SEATS.forEach((s)=>{ const m = `${snap.kv('纳甲', s)}`.match(/　?空亡：(.+)$/); empty[s] = m ? cut(m[1]) : []; });
	const kw = simp(snap.kv('纳甲', '空亡')).split('　');
	const quotes = ['带煞入墓', '身入墓', '鬼行入墓', '干转', '支转'].map((k)=>({ k, v: quoteText(snap.kv('纳甲', k)) }));
	const najia = section('najia', 'relation', '纳甲与日支', [
		trimTable(table(['位'].concat(full ? ['乡纳甲', '支纳甲'] : [], ['与日支', '空亡', '所犯神煞']), SEATS.map((s)=>[strong(s)].concat(full ? [
			list(pair(s, '乡').map((x)=>gz(x)), ' '), list((s === '兆' ? pair(s, '本兆') : pair(s, '支')).map((x)=>gz(x)), ' '),
		] : [], [
			list(Object.keys(rel[s] || {}).map((g)=>join([gz(g), list(rel[s][g])], ' '))), list(empty[s].map((x)=>gz(x))), list(hits(snap.kv('神煞', `${s}所犯`)).map(withZhi)),
		])))),
		kvs([
			{ k: '日支', v: day.length === 2 ? gz(day[1]) : '' },
			{ k: '旬空', v: kw[0] ? join([list(cut(kw[0]).map((x)=>gz(x))), (kw[1] || '').replace(/^.*，/, '').replace(/为?空亡。$/, '空亡')], ' ') : '', hint: snap.kv('纳甲', '所在旬') },
			{ k: '占空亡', v: quoteText(snap.kv('纳甲', '占空亡')) },
			...quotes,
		]),
	], { from: ['纳甲', '神煞'] });

	// ── 行神临伏神;十二支上的神煞与行神
	const walk = snap.kvs('行神').map(({ k, v })=>{ const m = k.match(/^(兆|.乡)·行(..)伏(..)$/); return m ? [strong(m[1]), simp(m[2]), simp(m[3]), quoteText(v)] : null; }).filter(Boolean);
	const xing = section('xingshen', 'relation', '行神临伏神', table(['位', '行神', '伏神', '断'], walk, { widths: [14, 18, 18, 50], span: '7,8,12' }), { from: ['行神'] });
	const onZhi = {};
	const put = (z, col, v)=>{ if(z && ZHI.indexOf(z) >= 0){ (onZhi[z] = onZhi[z] || [[], []])[col].push(v); } };
	snap.kvs('神煞').forEach(({ k, v })=>{
		if(/所犯$/.test(k)){ return; }
		`${v}`.split('；').forEach((x)=>{ const t = simp(x); if(t.length === 1){ put(t, 0, wide(k)); }else if(t.length === 2){ put(t[1], 0, `${t[0]}${simp(k)}`); } });
	});
	snap.kvs('行神').forEach(({ k, v })=>{ const m = `${v}`.match(/^(.)(?:（(.+)）)?$/); if(k.length === 2 && m){ put(m[1], 1, m[2] ? alias([simp(k), simp(m[2])]) : simp(k)); } });
	const zhi = section('shensha', 'detail', '十二支神煞', trimTable(table(['支', '神煞', '行神'], ZHI.split('').filter((z)=>onZhi[z]).map((z)=>[gz(z), list(onZhi[z][0]), list(onZhi[z][1])]))), { level: 'full', from: ['神煞', '行神'] });

	// ── 类占九门:一门一组,门名只写一次
	const items = snap.kvs('类占').map(({ k, v })=>{ const at = k.indexOf('·'); return { men: k.slice(0, at), t: k.slice(at + 1), v }; }).filter((x)=>x.men);
	const wait = items.filter((x)=>PENDING.test(x.t));
	const said = items.filter((x)=>!PENDING.test(x.t) && (full || (x.t !== '六亲看神' && MINOR.indexOf(x.men) < 0)));
	let last = '';
	const doorOf = (men)=>men.replace(/^卜/, '').replace('数射覆', '射覆').replace('杂卜', '杂占');
	const lei = section('leizhan', 'detail', '类占', [
		table(['门', '项', '断'], said.map((x)=>{ const first = x.men !== last; last = x.men; return [first ? strong(doorOf(x.men)) : mute(doorOf(x.men)), x.t, x.t === '五兆怪祟' ? quoteText(x.v) : wide(x.v)]; }), { widths: [14, 26, 60] }),
		full && wait.length ? kvs([{ k: '未断', v: list(wait.map((x)=>x.t.replace(PENDING, ''))), hint: `缺${wait.some((x)=>/性别/.test(x.t)) ? '年命支、性别' : '年命支'}` }]) : null,
	], { from: ['类占'] });

	// ── 起法
	const shi = snap.kvs('揲筮');
	const steps = shi.filter((x)=>SEATS.indexOf(x.k) >= 0);
	const detail = shi.find((x)=>/明细$|卜数$/.test(x.k));
	const count = `${snap.kv('起盘', '报数')}`;
	const how = section('qifa', 'glossary', '起法与口径', [
		steps.length ? table(['位', '所得'], steps.map((x)=>[x.k, simp(x.v).replace(/　+/g, ' ')])) : null,
		kvs([
			{ k: '起法', v: simp(snap.kv('起盘', '起盘方式')), hint: detail ? `${detail.v}`.replace(/（逐位\)$|^逐位$/, '') : '' },
			{ k: '上柱', v: gz(snap.kv('揲筮', '上柱')) }, { k: '下柱', v: gz(snap.kv('揲筮', '下柱')) },
			{ k: '报数', v: /^0?$/.test(count) ? '' : num(count) },
			{ k: '手动六数', v: list(`${snap.kv('揲筮', '手动六数')}`.split(/[、,，\s]+/).filter((x)=>/^\d+$/.test(x)).map((x)=>num(x))) },
			...(full ? [{ k: '六神', v: '依日干' }, { k: '六兽', v: /^干支/.test(simp(snap.kv('起盘', '起盘方式'))) ? '依下柱之干' : '依上柱之干' }] : []),
			{ k: '节气', v: snap.kv('起盘', '节气') },
			lunarRow(snap, '起盘'),
		]),
	], { from: ['揲筮', '起盘'] });
	return {
		key: 'wuzhao', tech: '五兆', title: '五兆', termNotes: true,
		head: artHead(snap, '起盘', [{ k: '四柱', top: true, v: pillarsTop(pillarsOf(snap, '起盘')) }]).filter((x)=>x.k !== '农历'),
		sections: [main, six, five, najia, xing, zhi, lei, how].filter(Boolean),
	};
}
