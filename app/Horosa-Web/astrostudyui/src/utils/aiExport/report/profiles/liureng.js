// 大六壬 · 导出文档。数据全部取自六壬快照;神煞归到所在的支上,一行一宫。
import { DA_GE_META } from '../../../../components/lrzhan/main/referenceDaGe';
import { XIAO_JU_META } from '../../../../components/lrzhan/main/referenceXiaoJu';
import { raw, gz, gzEl, stage, alias, list, join, num, table, kvs, subhead, quote, section, trimTable, quoteText, isBlankCell, onPaper, inText } from '../cells';
import { splitItems } from '../snapshotDoc';
import { ZHI, GAN_HOME, elementOf, liuQin, upDown, relationOf, xunOf } from '../ganzhi';
import { placeCell, whenCell, solarCell } from '../castInfo';
import { ageText } from './kit';

const KE_NAMES = ['第一课', '第二课', '第三课', '第四课'];
// 同一神煞在不同表里的别名
const ALIAS = { 禄勋: '日禄', 劫杀: '劫煞', 墓神: '干墓', 金神: '破碎', 遁丁: '丁神', 旬丁: '丁神', 岁驾: '太岁' };
// 与天将同名的年神,只进全表,不进各宫标记(写在一起分不清是哪一个)
const GOD_NAME_CLASH = new Set(['太阴', '白虎', '太阳']);
const STEM_ONLY = new Set(['月德', '天德']);
// 标记先后:先判断常用的,后其余
const MARK_ORDER = ['旬空', '落空地', '太岁', '岁破', '月建', '月破', '日德', '日禄', '驿马', '丁神', '羊刃', '干墓', '破碎', '华盖', '咸池', '劫煞', '灾煞', '亡神', '将星'];

const zhiOf = (v)=>`${v || ''}`.split('').filter((c)=>ZHI.includes(c));

function collectShenSha(snap){
	const all = [];   // { name, zhi, brief, inCourse, group }
	const add = (name0, value, brief, inCourse, group)=>{
		const name = ALIAS[name0] || name0;
		zhiOf(value).forEach((z)=>{
			const hit = all.find((x)=>x.name === name && x.zhi === z);
			const alias = name0 !== name ? [name0] : [];
			if(hit){ hit.brief = hit.brief || brief || ''; hit.inCourse = hit.inCourse || inCourse; alias.forEach((a)=>{ if(!hit.alias.includes(a)){ hit.alias.push(a); } }); return; }
			all.push({ name, zhi: z, brief: brief || '', inCourse: !!inCourse, group, alias });
		});
	};
	snap.lines('常用神煞').forEach((l)=>{
		const m = l.match(/^([^：]+)：([^（]+)(（入课传）)?(?:（(.+)）)?$/);
		if(m){ add(m[1], m[2], m[4], !!m[3], 'day'); }
	});
	[['基础神煞', 'day'], ['干煞', 'day'], ['月煞', 'month'], ['支煞', 'day'], ['岁煞', 'year']].forEach(([title, group])=>{
		const map = snap.tableMap(title);
		Object.keys(map).forEach((k)=>{ if(k !== '长生'){ add(k, map[k], '', false, group); } });
	});
	snap.lines('年月神煞').forEach((l)=>{
		const m = l.match(/^([^：（]+)：([^（]+)(（入课传）)?$/);
		if(m){ add(m[1], m[2], '', !!m[3], /^(月|天)/.test(m[1]) ? 'month' : 'year'); }
	});
	return all;
}

// 「1. 名字」开头的条目
function numbered(lines){
	const out = [];
	lines.forEach((l)=>{
		const m = l.match(/^(\d+)\.\s*(.+)$/);
		if(m){ out.push({ no: Number(m[1]), name: m[2].trim(), body: [] }); }
		else if(out.length){ out[out.length - 1].body.push(l); }
	});
	return out;
}
const metaByName = (dict, name)=>Object.keys(dict).map((k)=>dict[k]).find((x)=>x.name === name) || null;
const GENERIC_EVIDENCE = /^(当前课式|三传|日干支|参考常驻)：/;
function evidenceOf(body){
	const l = body.filter((x)=>/^依据：./.test(x)).pop();
	if(!l){ return []; }
	// 「太阳丑；太阴申」是一句话的两半,括号里的分号也不是分项:先并住再拆
	return l.replace(/^依据：/, '').replace(/(太阳[^；]*)；(太阴)/g, '$1\u0001$2').replace(/（[^（）]*）/g, (x)=>x.replace(/；/g, '\u0001')).split('；').map((x)=>x.replace(/\u0001/g, '；').trim()).filter((x)=>x && !/：—$/.test(x) && !GENERIC_EVIDENCE.test(x) && !/^命中[^：]*：无/.test(x) && x !== '无');
}
const plain = (l)=>`${l || ''}`.replace(/~~[^~]*~~/g, '').trim();

export function buildLiurengDoc(snap, { level = 'curated' } = {}){
	const fullDoc = level === 'full';
	const pan = snap.table('十二地盘/十二天盘/十二贵神对应');
	if(!pan || !pan.rows.length){ return null; }
	const info = (k)=>snap.kv('起盘信息', k);
	const four = splitItems(info('四柱').replace(/\s+/g, '、')).map((x)=>({ gz: x.slice(0, 2), u: x.slice(2) }));
	const dayGz = (four[2] || {}).gz || '';
	const dayGan = dayGz.charAt(0);
	const xun = xunOf(dayGz);
	const hourXun = xunOf((four[3] || {}).gz);
	const season = snap.tableMap('旺衰');
	// 「土旺衰」可设成火土同宫:那时土支不随五行表,照三传旺衰里写明的那一支
	const ownWang = {};
	snap.lines('三传旺衰').join('、').split('、').forEach((x)=>{ const m = x.match(/^[初中末]传(.).(.)$/); if(m){ ownWang[m[1]] = m[2]; } });
	const wuTu = ['辰', '戌', '丑', '未'];
	const tuWang = wuTu.map((z)=>ownWang[z]).find(Boolean);
	const wang = (c)=>`${(wuTu.includes(c) ? tuWang : '') || ownWang[c] || season[elementOf(c)] || ''}`.replace('王', '旺');
	const stemOf = (z)=>(xun ? (xun.kong.includes(z) ? '空' : xun.dun[z] || '') : '');
	const shen = collectShenSha(snap);
	const seatOf = {};   // 天盘支 → 地盘支
	const godOf = {};    // 天盘支 → 天将
	pan.rows.forEach((r)=>{ seatOf[r[2]] = r[1]; godOf[r[2]] = r[3]; });
	const upOf = {};
	pan.rows.forEach((r)=>{ upOf[r[1]] = r[2]; });
	const marksOf = (z)=>{
		const names = shen.filter((s)=>s.zhi === z && !GOD_NAME_CLASH.has(s.name)).map((s)=>s.name);
		if(xun && xun.kong.includes(z)){ names.unshift('旬空'); }
		if(xun && xun.kong.includes(seatOf[z])){ names.push('落空地'); }
		if(xun && xun.head.charAt(1) === z){ names.push('旬首'); }
		const rank = (n)=>{ const i = MARK_ORDER.indexOf(n); return i < 0 ? 99 : i; };
		return Array.from(new Set(names)).map((n, i)=>({ n, i })).sort((a, b)=>rank(a.n) - rank(b.n) || a.i - b.i).map((x)=>x.n);
	};

	// ── 题头
	const panStyle = `${snap.lines('十二盘式').join('；')}`;
	const yue = (panStyle.match(/月将：(.)/) || [])[1] || '';
	const zhanShi = (panStyle.match(/占时：(.)/) || [])[1] || '';
	const qz = snap.table('七政');
	const sunRow = qz ? qz.rows.find((r)=>r[0] === '日') : null;
	const guiSeat = seatOf[Object.keys(godOf).find((z)=>/贵人|天乙/.test(godOf[z]))];
	const sheSeat = seatOf[Object.keys(godOf).find((z)=>/蛇/.test(godOf[z]))];
	const dir = guiSeat && sheSeat ? ((ZHI.indexOf(sheSeat) - ZHI.indexOf(guiSeat) + 12) % 12 === 1 ? '顺行' : '逆行') : '';
	const nianZhi = zhiOf(snap.kv('行年', '行年干支')).pop() || '';
	const mingText = snap.lines('年命上神').join('；');
	const benMing = (mingText.match(/本命(.)——/) || [])[1] || '';
	// 年命入不入课传:已入的以身应之,不入的专看上神
	const inCourse = (who)=>(new RegExp(`${who}.——.已入课传`).test(mingText) ? '已入课传' : '');
	const dage = numbered(snap.lines('大格'));
	const xiaoju = numbered(snap.lines('小局'));
	const course = snap.kv('三传', '课式');
	const head = [
		{ k: '时刻', top: true, v: whenCell(info('日期'), info('时区')) },
		{ k: '地点', top: true, v: placeCell(...info('经纬度').split(/\s+/)) },
		{ k: '真太阳时', v: solarCell(info('真太阳时'), info('日期')) },
		{ k: '农历', top: true, v: info('农历') },
		{ k: '节气', v: info('节气') },
		{ k: '四柱', v: join(four.map((x)=>({ k: 'gzu', v: x.gz, u: x.u })), ' ') },
		{ k: '旬首', v: xun ? gz(xun.head) : '' },
		...(fullDoc ? [{ k: '旬尾', v: gz(snap.tableMap('旬日')['旬尾']) }, { k: '旬丁', v: gz(snap.tableMap('旬日')['旬丁']) }] : []),
		{ k: '日空', v: xun ? gz(xun.kong.join('')) : '' },
		{ k: '时空', v: hourXun ? gz(hourXun.kong.join('')) : '' },
		{ k: '月将', v: gz(yue) },
		{ k: '太阳躔度', v: sunRow ? join([gz(sunRow[1]), sunRow[3].replace('˚', '°')], ' ') : '' },
		{ k: '占时', v: gz(zhanShi) },
		{ k: '昼夜', v: info('昼夜') },
		{ k: '贵人', v: join([info('贵人体系'), dir], ' · ') },
		{ k: '性别', v: info('问测人性别') },
		{ k: '本命', v: benMing ? join([gz(benMing), join(['上神', gz(upOf[benMing])], ' '), inCourse('本命')].filter(Boolean), ' · ') : '' },
		{ k: '行年', v: nianZhi ? join([gz(snap.kv('行年', '行年干支')), fullDoc ? ageText(snap.kv('行年', '年龄')) : '', join(['上神', gz(upOf[nianZhi])], ' '), inCourse('行年')].filter(Boolean), ' · ') : '' },
		{ k: '课体', v: list([course].concat(dage.map((x)=>x.name)).filter((x, i, a)=>x && a.indexOf(x) === i)) },
		{ k: '十二盘式', v: join([info('十二盘式'), fullDoc ? (panStyle.match(/位序：([^；]+)/) || [])[1] : ''].filter(Boolean), ' · ') },
		{ k: '起课法', v: join([info('起课法'), info('选时'), info('报数/端法(÷12定支)') || info('演数')].filter(Boolean), ' · ') },
		{ k: '换将', v: info('换将').replace(/（默认）$/, '') },
		{ k: '分昼夜', v: info('分昼夜').replace(/（默认）$/, '') },
		{ k: '涉害取舍', v: info('涉害取舍') },
		{ k: '十二长生', v: info('十二长生') || info('十二长生五行') },
	];

	// ── 三传
	const chuanRows = (snap.table('三传') || { rows: [] }).rows.map((r)=>{
		const z = zhiOf(r[1])[0] || '';
		return { name: r[0], z, row: [r[0], gzEl(z, elementOf(z)), stemOf(z) === '空' ? '空' : gz(stemOf(z)), r[2], r[3], wang(z), list(marksOf(z))] };
	});
	const chuanRel = [0, 1].map((i)=>{
		const a = chuanRows[i]; const b = chuanRows[i + 1];
		if(!a || !b || !a.z || !b.z){ return ''; }
		const rel = relationOf(a.z, b.z);
		return { 同我: `${a.name}与${b.name}比和`, 我生: `${a.name}生${b.name}`, 生我: `${b.name}生${a.name}`, 我克: `${a.name}克${b.name}`, 克我: `${b.name}克${a.name}` }[rel];
	}).filter(Boolean);
	const jie = snap.lines('课体结构').map((l)=>l.match(/^(.+?)（(.+?)）：(.+)$/)).filter(Boolean)[0];
	const jieKind = jie && !/^三会/.test(jie[2]) ? jie[2] : '';   // 「三会水方（三会·水）」名字里已经说了
	const kongKind = splitItems(snap.lines('空亡真假').join('、')).map((x)=>{ const m = x.match(/^(.).?(真空|假空|半空)/); return m ? join([gz(m[1]), m[2]], ' ') : x; });
	const chuan = section('sanchuan', 'chart', '三传', [
		table(['传', '支', '遁干', '六亲', '天将', '旺衰', '标记'], chuanRows.map((x)=>x.row), { variant: 'grid' }),
		kvs([
			{ k: '传间生克', v: list(chuanRel) },
			{ k: '结构', v: jie ? join([jie[1], jieKind].filter(Boolean), ' · ') : '', hint: jie ? jie[3] : '' },
			{ k: '旬空', v: list(kongKind) },
		]),
	]);

	// ── 四课
	const keRows = snap.lines('四课').map((l)=>l.match(/^(.课)：地盘=(.*?)，天盘=(.*?)，贵神=(.*)$/)).filter(Boolean).map((m, i)=>{
		const label = i === 0 ? '第一课（日干）' : (i === 2 ? '第三课（日支）' : (KE_NAMES[i] || m[1]));
		return [label, gzEl(m[3], elementOf(m[3])), gzEl(m[2], elementOf(m[2])), m[4], liuQin(dayGan, m[3]), upDown(m[3], m[2])];
	});
	const ke = section('sike', 'chart', '四课', table(['课', '上神', '下神', '天将', '六亲', '上下生克'], keRows, { variant: 'grid' }));

	// ── 天地盘:一行一宫
	const phaseOf = {};
	((snap.table('十二长生') || { rows: [] }).rows).forEach((r)=>{ phaseOf[r[1]] = r[0]; });
	const withPhase = fullDoc && Object.keys(phaseOf).length > 0;   // 完整档:日干十二长生并进来,不另出一张两列的表
	const pick = (l)=>(withPhase ? l : l.filter((x, i)=>i !== 6));
	const panRows = pan.rows.map((r)=>pick([gz(r[1], elementOf(r[1])), gzEl(r[2], elementOf(r[2])), stemOf(r[2]) === '空' ? '空' : gz(stemOf(r[2])), r[3], liuQin(dayGan, r[2]), wang(r[2]), phaseOf[r[2]] ? stage(phaseOf[r[2]]) : '', list(marksOf(r[2]))]));
	const plate = section('tiandipan', 'chart', '天地盘', table(pick(['地盘', '天盘', '遁干', '天将', '六亲', '旺衰', '日干长生', '标记']), panRows));

	// ── 成立的格局
	const rows = [];
	const seen = new Set();
	const push = (name, basis, main)=>{ if(name && !seen.has(name)){ seen.add(name); rows.push([name, basis, main]); } };
	dage.forEach((it)=>{
		const meta = metaByName(DA_GE_META, it.name);
		push(it.name, list([course].concat(evidenceOf(it.body)), '；'), meta ? meta.summary : '');
	});
	xiaoju.forEach((it)=>{
		const meta = metaByName(XIAO_JU_META, it.name);
		const yi = it.body.map((l)=>(l.match(/^局义：\s*(.+)$/) || [])[1]).find(Boolean);
		const ev = evidenceOf(it.body);
		push(it.name, ev.length ? list(ev, '；') : (meta ? meta.condition : ''), yi ? plain(yi) : (meta ? meta.summary : ''));
	});
	if(jie && !seen.has(jie[1].replace(/格$/, ''))){ push(jie[1], jieKind, jie[3]); }
	snap.lines('旬空落点').join('').replace(/）；/g, '）\n').split('\n').forEach((x)=>{
		const m = x.match(/^(.+?)(.)空（(.+)）$/);
		if(m){ push(`${m[1]}空亡`, join([m[1], gz(m[2])], ' '), m[3].replace(/——/g, '：')); }
		else if(/^三传全空/.test(x)){ push('三传全空', '', x.replace(/^三传全空，?/, '')); }
	});
	const dunLines = snap.lines('遁干特殊').join('；').split(/；(?=[初中末]传)/);
	dunLines.forEach((x)=>{
		const m = x.match(/^(.传)(.)遁(.)（(.+?)）：(.+)$/);
		if(!m){ return; }
		// 一传可以同时是「遁鬼、遁丁」:各占一行
		const names = m[4].split('、');
		const whys = m[5].split('；');
		const at = join([m[1], gz(`${m[3]}${m[2]}`)], ' ');
		names.forEach((nm, i)=>{ const w = (names.length === whys.length ? whys[i] : m[5]).match(/^(?:(.+?)——)?(.+)$/); push(w[1] ? list([nm, w[1]], ' · ') : nm, at, w[2]); });
	});
	numbered(snap.lines('概览')).forEach((it)=>{
		const [grp, nm] = it.name.split(' · ');
		if(grp === '天将发用来意诀' && nm){ push(nm, list([grp].concat(evidenceOf(it.body)), '；'), quoteText(it.body.filter((l)=>!/^(.注|依据|局.)：/.test(l)).slice(0, 2).join(''))); }
	});
	const pattern = section('geju', 'pattern', '已成立的格局', table(['格局', '依据', '主'], rows, { widths: [18, 40, 42] }));

	const bifaRows = numbered(snap.lines('毕法（已命中）')).map((it)=>{
		const shi = it.body.map((l)=>(l.match(/^释：(.+)$/) || [])[1]).find(Boolean) || '';
		return [num(it.no), it.name.split('：')[0], list(evidenceOf(it.body), '；'), shi];
	});
	const bifa = section('bifa', 'pattern', '已命中的毕法', table(['条', '毕法', '依据', '主'], bifaRows, { widths: [6, 26, 34, 34], aligns: ['right'] }));

	const guide = section('zhanduan', 'pattern', '占断向导', kvs(snap.kvs('占断向导').map((it)=>({ k: { 宜: '宜见', 忌: '忌见' }[it.k] || it.k, v: it.v }))));

	// ── 完整档:其余全部
	const others = shen.filter((s)=>!STEM_ONLY.has(s.name));
	const GROUP = { day: '日', month: '月', year: '年' };
	const month = snap.tableMap('月煞');
	// 入不入课传看支:三传、四课上下、日干寄宫。各表来的条目一样算
	const course4 = new Set(shen.filter((s)=>s.inCourse).map((s)=>s.zhi).concat(chuanRows.map((x)=>x.z), snap.lines('四课').map((l)=>zhiOf(l.replace(/^.课/, ''))).flat(), zhiOf(GAN_HOME[dayGan])));
	const mark = (s)=>(course4.has(s.zhi) ? '入' : '');
	const named = (s)=>alias([s.name].concat(s.alias), ' / ');
	const withUse = others.filter((s)=>s.brief);
	const rest = others.filter((s)=>!s.brief);
	const useCol = withUse.length && withUse.every((s)=>s.group === 'day');
	const grid = ['year', 'month', 'day'].filter((g)=>rest.some((s)=>s.group === g)).map((g)=>[GROUP[g]].concat(ZHI.map((z)=>list(rest.filter((s)=>s.group === g && s.zhi === z).map((s)=>s.name), ' '))));
	const deKv = kvs([{ k: '●', v: grid.length ? '入课传' : '', en: true }, { k: '天德', v: gz(month['天德']) }, { k: '月德', v: gz(month['月德']) }]);
	const shenTable = section('shensha', 'detail', '神煞全表', [
		inText(table(['神煞', '支', '起于', '入课传', '主'], others.map((s)=>[named(s), gz(s.zhi), GROUP[s.group], mark(s), s.brief]))),
		inText(kvs(deKv.items.slice(1))),
		onPaper(table(['神煞', '支', ...(useCol ? [] : ['起于']), '入课传', '主'], withUse.map((s)=>[named(s), gz(s.zhi), ...(useCol ? [] : [GROUP[s.group]]), mark(s), s.brief]), { span: '8,12' })),
		grid.length ? onPaper(table(['起于'].concat(ZHI.map((z)=>(course4.has(z) ? { k: 'join', v: [gz(z), raw('●')], sep: '' } : gz(z)))), grid, { variant: 'matrix', en: [table(['神煞', '支', '起于', '入课传'], rest.map((s)=>[named(s), gz(s.zhi), GROUP[s.group], mark(s)]))] })) : null,
		onPaper(deKv),
	], { level: 'full' });
	const qzSec = section('qizheng', 'detail', '七政临支', qz ? trimTable(table(['七政', '支', '五行', '度数', '顺逆', '备注'], qz.rows.map((r)=>[({ 日: '太阳', 月: '月亮', 水: '水星', 金: '金星', 火: '火星', 木: '木星', 土: '土星' })[r[0]] || r[0], gz(r[1]), r[2], `${r[3]}`.replace('˚', '°'), r[4], r[5]]))) : null, { level: 'full' });
	const src = [];
	[['大格', dage], ['小局', xiaoju], ['参考', numbered(snap.lines('参考'))], ['概览', numbered(snap.lines('概览'))]].forEach(([title, items])=>{
		items.forEach((it)=>{
			if(!it.body.length){ return; }
			src.push(subhead(it.name));
			src.push(quote(it.body.map((l)=>plain(l).replace(/^(?!局|增)[一-鿿]注：/, '注：')).filter((l)=>l && !/^依据：/.test(l))));
			const ev = evidenceOf(it.body);
			if(ev.length && !seen.has(it.name)){ src.push(kvs([{ k: '依据', v: list(ev, '；') }])); }
		});
	});
	const source = section('yuanwen', 'source', '格局原文与注', src, { level: 'full' });
	// 取象:在课传里的每一支一行(方位六亲 / 刑冲合害 / 类象各一张表),断用的说法各支相同,只写一次
	const xiangRows = [[], [], []];
	const useNotes = [];
	let at = null;
	snap.lines('取象').forEach((l)=>{
		const h = l.match(/^◆\s*(.)（(.+?)）(?:——(.+))?$/);
		if(h){
			at = { z: h[1], el: gzEl(h[1], elementOf(h[1])) };
			xiangRows[0].push([at.el, h[2], list(splitItems(h[3] || '').map((x)=>x.replace(/^(\d)课/, (a, n)=>`第${'一二三四'[n - 1]}课`))), '', '', '', '', '']);
			xiangRows[1].push([at.el, '', '', '', '', '', '']);
			xiangRows[2].push([at.el, '', '', '', '']);
			return;
		}
		if(!at){ return; }
		const [pos, rel, img] = xiangRows.map((r)=>r[r.length - 1]);
		if(/^五行：/.test(l)){
			const f = {}; l.split('　').forEach((x)=>{ const m = x.match(/^(.+?)：(.+)$/); if(m){ f[m[1]] = m[2]; } });
			pos[3] = (`${f['五行']}`.match(/（(.+)）/) || [])[1] || '';
			pos[4] = f['方位'] || ''; pos[5] = f['六亲'] || ''; pos[7] = gz(f['驿马'] || '');
			const ph = f[Object.keys(f).find((k)=>/长生$/.test(k))]; pos[6] = ph ? stage(ph) : '';
		}else if(/^类象：/.test(l)){ img[1] = { k: 'text', v: l.slice(3), bare: true }; }
		else if(/^刑冲合害：/.test(l)){
			l.slice(5).split('　').forEach((x)=>{ const m = x.match(/^(.+?)：(.+)$/); const c = ['', '刑', '冲', '六合', '害', '破', '三合'].indexOf(m ? m[1] : '刑'); if(c > 0){ rel[c] = m ? list(splitItems(m[2]).map((z)=>gz(z))) : x; } });
		}else if(/^五行取象：/.test(l)){
			l.slice(5).split('；').forEach((x)=>{ const m = x.match(/^(人物|身体|事)：(.+)$/); if(m){ img[{ 人物: 2, 身体: 3, 事: 4 }[m[1]]] = m[2]; } });
		}else if(/^断用：/.test(l)){
			l.slice(3).split('；').reduce((a, x)=>{ if(/^(刑|冲|六合|三合|害|破|蜜中砒霜)—/.test(x) || !a.length){ a.push(x); }else{ a[a.length - 1] += `；${x}`; } return a; }, [])
				.forEach((x)=>{ const m = x.match(/^(.+?)—(.+)$/); if(m && !useNotes.some((n)=>n.k === m[1])){ useNotes.push({ k: m[1], v: m[2] }); } });
		}
	});
	const byEl = [];
	xiangRows[2].forEach((r)=>{ const el = r[0].el; const hit = byEl.find((x)=>x[0] === el); if(hit){ hit[1].push(r); }else{ byEl.push([el, [r]]); } });
	const xiang = xiangRows[0].length ? [
		trimTable(table(['支', '神名', '所在', '性情', '方位', '六亲', '日干长生', '驿马', '刑', '冲', '六合', '害', '破', '三合'], xiangRows[0].map((r, i)=>r.concat(xiangRows[1][i].slice(1))), {
			en: [trimTable(table(['支', '神名', '所在', '性情', '方位', '六亲', '日干长生', '驿马'], xiangRows[0])), trimTable(table(['支', '刑', '冲', '六合', '害', '破', '三合'], xiangRows[1]))],
		})),
		kvs(useNotes),
		subhead('类象'),
		// 人物 / 身体 / 事只随五行变,同一五行的支只写一次
		trimTable(table(['五行', '支', '人物', '身体', '事'], byEl.map(([el, l])=>[{ k: 'text', v: el, el }, list(l.map((r)=>r[0])), l[0][2], l[0][3], l[0][4]]))),
		trimTable(table(['支', '类象'], xiangRows[2].map((r)=>[r[0], r[1]]))),
	] : [];
	const xiangSec = section('quxiang', 'source', '取象', xiang, { level: 'full' });

	const glossary = section('ciyi', 'glossary', '词义', kvs([
		{ k: '遁干', v: '本旬内与该支相配的天干；旬空两支没有遁干，写「空」。' },
		{ k: '旬空', v: '本旬轮不到的两支，力量落空。落空地：天盘支压在旬空的地盘上。' },
		{ k: '旺衰', v: '以月令五行为准：旺＞相＞休＞囚＞死。' },
		{ k: '标记', v: '落在该天盘支上的神煞。' },
	]));

	return {
		key: 'liureng', tech: '大六壬', title: '大六壬', termNotes: true,
		head: head.filter((it)=>!isBlankCell(it.v)),
		sections: [chuan, ke, plate, pattern, bifa, guide, shenTable, qzSec, xiangSec, source, glossary].filter(Boolean),
	};
}
