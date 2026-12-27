// 达摩一掌经 · 导出文档:四柱一柱一列,命宫十二宫一表,格局与叠断,限运,古本诗文与四柱文献归原文。
import { raw, gz, list, join, num, strong, table, kvs, bullets, subhead, quote, note, section, trimTable, isBlankCell } from '../cells';
import { nowParts, ymdText } from '../nowInfo';
import { lunarYearOf, bornOf, birthCell, restSections } from './eastKit';
import { enT2s } from '../../../scriptConvert/enT2s';

const PILLARS = ['年', '月', '日', '时'];
const BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
const ANIMALS = '鼠牛虎兔龙蛇马羊猴鸡狗猪';
// 断语库里繁简混写,先统一成简体(繁体版随后按古籍字形转回去)
export const readYizhang = (text)=>enT2s(`${text || ''}`);
// 同一组冲害出现两次(两柱同支)记成 ×2
const counted = (l)=>l.filter((x, i)=>l.indexOf(x) === i).map((x)=>{ const n = l.filter((y)=>y === x).length; return n > 1 ? join([x, raw(`×${n}`)], ' ') : x; });
// 「◆ 小标题」分开的一段
function groupsOf(lines){
	const out = [];
	lines.forEach((l)=>{ const m = l.match(/^◆\s*(.+)$/); if(m){ out.push({ name: m[1].trim(), body: [] }); }else if(out.length){ out[out.length - 1].body.push(l); }else if(l.trim()){ out.push({ name: '', body: [l] }); } });
	return out;
}
// 七言四句排成两行一联;「诗曰」「男命」这类单行小题带上冒号,排版时接着下一行
const VERSE4 = /^([^，。]{7}，[^，。]{7}[，。])([^，。]{7}，[^，。]{7}[，。]?)$/;
const tidyLines = (ls)=>[].concat(...ls.map((l)=>l.replace(/^📍\s*/, '').trim()).filter(Boolean).map((l)=>{ const m = l.match(VERSE4); return m ? [m[1], m[2]] : [/^(总论|诗曰|男命|女命)$/.test(l) ? `${l}：` : l]; }));

export function buildYizhangDoc(snap, { now, level = 'curated', extra }){
	const fullDoc = level === 'full';
	const L0 = snap.lines('起盘信息').join('　');
	const pick = (k, stop = '　')=>{ const m = L0.match(new RegExp(`${k}：([^${stop}]+)`)); return m ? m[1].trim() : ''; };
	const four = snap.lines('四柱四宫断语').map((l)=>l.match(/^([年月日时])宫 (.)\((.)\)·(天.)·(.+?道)·(..)：(.*)$/)).filter(Boolean)
		.reduce((a, m)=>({ ...a, [m[1]]: { branch: m[2], animal: m[3], star: m[4], dao: m[5], grade: m[6], text: m[7] } }), {});
	const cols = PILLARS.filter((p)=>four[p]);
	if(!cols.length){ return null; }
	const used = [];
	const from = (...t)=>{ t.forEach((x)=>used.push(x)); return t.filter((x)=>snap.has(x)); };
	const byPillar = (title, re)=>snap.lines(title).map((l)=>l.match(re)).filter(Boolean).reduce((a, m)=>({ ...a, [m[1]]: m }), {});

	// ── 四柱
	const world = ((snap.table('四世与权重') || {}).rows || []).reduce((a, r)=>({ ...a, [r[0]]: r }), {});
	const quick = byPillar('位置速断', /^([年月日时])柱(天.)：(.+)$/);
	const meet = byPillar('各柱逢星速断', /^([年月日时])柱（.+?）：(.+)$/);
	const nature = byPillar('主星象义与星性', /^([年月日时])柱 (天.)：象义：(.*?)(?:　星性：(.*))?$/);
	const stack = snap.lines('叠断').map((l)=>l.replace(/^◆\s*/, ''));
	const vigor = {};
	(stack.find((l)=>/^四柱旺衰：/.test(l)) || '').replace(/^四柱旺衰：/, '').split('　').forEach((x)=>{ const m = x.match(/^([年月日时])(.)\((.)\)(.)$/); if(m){ vigor[m[1]] = [m[3], m[4]]; } });
	const KIN = { 年: '祖上', 月: '父母事业', 日: '夫妻', 时: '子女自身' };
	const rowOf = (k, f)=>[k].concat(cols.map((p)=>f(four[p], p) || ''));
	const pillars = section('sizhu', 'chart', '四柱四宫', table([''].concat(cols.map((p)=>`${p}柱`)), [
		rowOf('主管', (_, p)=>KIN[p]),
		rowOf('地支', (o)=>join([gz(o.branch), `生肖·${o.animal}`], ' ')),
		rowOf('星', (o)=>strong(o.star)),
		rowOf('道', (o)=>o.dao),
		rowOf('品级', (o)=>o.grade),
		rowOf('五行旺衰', (_, p)=>(vigor[p] ? join([`行·${vigor[p][0]}`, `旺衰·${vigor[p][1]}`], ' ') : '')),
		rowOf('四世', (_, p)=>(world[p] ? `世·${world[p][1]}` : '')),
		rowOf('年龄段', (_, p)=>(world[p] ? `段·${world[p][2]}` : '')),
		rowOf('权重', (_, p)=>(world[p] ? raw(world[p][3]) : '')),
		rowOf('位置速断', (_, p)=>(quick[p] ? quick[p][3] : '')),
		rowOf('逢星速断', (_, p)=>(meet[p] ? meet[p][2] : '')),
		rowOf('宫断', (o)=>o.text),
	].filter((r)=>r.slice(1).some((c)=>!isBlankCell(c))), { variant: 'dossier', span: '12' }), { from: from('四柱四宫断语', '四世与权重', '位置速断', '各柱逢星速断') });

	// ── 命宫与十二宫
	const ming = (snap.lines('命宫与人事十二宫')[0] || '').match(/^命宫 (.)宫·(天.)$/) || [];
	const mean = snap.lines('人事十二宫寓意').map((l)=>l.match(/^(.+?)（(.)(天.)）：(.+)$/)).filter(Boolean).reduce((a, m)=>({ ...a, [m[1]]: m[4] }), {});
	const pal = ((snap.table('命宫与人事十二宫') || {}).rows || []).map((r)=>({ name: r[0], b: r[1].charAt(0), star: r[1].slice(1) }));
	const at = (b)=>cols.filter((p)=>four[p].branch === b).map((p)=>`${p}柱`);
	const NAME12 = { 命: '命宫', '田宅(父母)': '田宅（父母）' };
	const palaces = section('shiergong', 'chart', '命宫与十二宫', trimTable(table(['宫位', '地支', '星', '入宫的柱', '所主'], pal.map((x)=>{ const c = [NAME12[x.name] || x.name, gz(x.b), x.star, list(at(x.b)), mean[x.name] || '']; return x.name === '命' ? c.slice(0, 4).map((v)=>(isBlankCell(v) ? v : strong(v))).concat(c.slice(4)) : c; }))), { from: from('命宫与人事十二宫', '人事十二宫寓意') });

	// ── 格局
	const P = snap.lines('格局判定').join('　');
	const pk = (k)=>{ const m = P.match(new RegExp(`${k}：([^　（]+)(?:（([^）]+)）)?`)); return m ? [m[1].trim(), m[2] || ''] : ['', '']; };
	const cnt = (g)=>(P.match(new RegExp(`${g}×(\\d)`)) || [])[1];
	const nine = snap.lines('九品定格').map((l)=>l.match(/^（(.+?)）(.+)$/)).filter(Boolean)[0];
	const totalW = snap.kv('四世与权重', '加权总分');
	const cross = snap.lines('交互格').map((l)=>l.match(/^([年月日时])(天.)×([年月日时])(天.)：(.+)$/)).filter(Boolean);
	const say = (re)=>stack.map((l)=>l.match(re)).filter(Boolean);
	const paired = ([v, why])=>(why ? { v, hint: why } : { v });
	const pattern = section('geju', 'pattern', '格局', [
		kvs([
			{ k: '四宫等第', ...paired(pk('四宫等第')) }, { k: '命格', ...paired(pk('命格')) },
			{ k: '九品', v: nine ? nine[2] : pk('九品估')[0], hint: nine ? nine[1] : '' },
			{ k: '四柱品级', v: list(['上品', '中品', '下品'].filter((g)=>cnt(g) !== undefined).map((g)=>join([g, num(cnt(g))], ' '))) },
			{ k: '加权总分', v: raw(totalW), hint: totalW ? '年一成、月一成半、日二成半、时五成；上品 +1、中品 0、下品 −1' : '' },
			...say(/^阴阳（星曜六阳(\d)·六阴(\d)）：(.+)$/).map((m)=>({ k: '阴阳', v: m[3], hint: join(['阳', num(m[1]), '阴', num(m[2])], ' ') })),
			...say(/^兄弟数：(.+?)(?:（.+）)?$/).map((m)=>({ k: '兄弟数', v: raw(m[1].replace(/\s*人$/, '')) })),
		]),
		trimTable(table(['叠断', '断语'], [
			...say(/^刑冲害：(.+)$/).map((m)=>['刑冲害', list(counted(m[1].split(/[、，\s]+/)))]),
			...say(/^互见 (.+)$/).map((m)=>['互见', m[1]]),
			...cross.map((m)=>['交互格', join([join([`${m[1]}柱`, m[2], '×', `${m[3]}柱`, m[4]], ' '), m[5]], ' · ')]),
		])),
	], { from: from('格局判定', '九品定格', '叠断', '交互格') });
	const other = stack.filter((l)=>!/^(刑冲害|互见 .+?|四柱旺衰|兄弟数|阴阳（.+?）)：/.test(l));
	if(other.length && pattern){ pattern.blocks.push(bullets(other)); }

	// ── 重犯:同一颗星见两次以上。所宗的一组在前
	const rpt = snap.lines('重犯');
	const repeats = [];
	rpt.forEach((l)=>{ const m = l.match(/^(天.)×(\d)：(.*)$/); if(m){ repeats.push([strong(m[1]), num(m[2]), m[3], '', '']); }else if(repeats.length){ l.split(/　(?=速断)/).forEach((x)=>{ const v = x.trim().match(/^速断\((常见组|异传组)(★当前)?\)：(.*)$/); if(v){ repeats[repeats.length - 1][v[1] === '常见组' ? 3 : 4] = v[3]; } }); } });
	const chosen = (rpt.join('').match(/速断\((常见组|异传组)★当前\)/) || [])[1];
	const twice = repeats.length ? section('chongfan', 'pattern', '重犯', [trimTable(table(['星', '次数', '断语', `常见组口诀`, `异传组口诀`], repeats, { aligns: ['left', 'right'] })), kvs([{ k: '本盘所宗', v: chosen }])], { from: from('重犯') }) : null;

	// ── 六道
	const six = snap.lines('六道分布').map((l)=>l.match(/^(.+?道)×(\d)：(.*?)(?:　前世：(.+))?$/)).filter(Boolean);
	const sixTable = (opts)=>trimTable(table(['道', '柱数', '共通特质', '前世身份'], six.map((m)=>[m[1], num(m[2]), m[3], m[4] ? list(m[4].split('；'), '；') : '']), { aligns: ['left', 'right'], ...opts }));
	const sixDao = section('liudao', 'pattern', '六道分布', { ...sixTable(), en: [sixTable({ widths: [21, 8, 41, 30] })] }, { from: from('六道分布') });

	// ── 断语:年上、职业、四柱象义
	const yl = snap.lines('年上运程');
	const zy = (snap.lines('职业适性')[0] || '').match(/^（月柱(天.)）：(.+)$/);
	const main = nature.时;
	const words = section('duanyu', 'pattern', '主星与断语', [
		main && !fullDoc ? kvs([{ k: '本命主星', v: join([main[2], main[3]], '：') }]) : null,
		kvs([{ k: '年上运程', v: yl.filter((l)=>!/^（/.test(l)).join(''), hint: '' }, { k: '职业适性', v: zy ? zy[2] : '' }, { k: '流年总论', v: snap.lines('流年总论').map((l)=>l.replace(/^（主星天.）：/, '')).join('') }]),
	], { from: from('年上运程', '职业适性', '主星象义与星性', '流年总论') });
	// 每颗星两段长文,做成表格每行太高、一页放不下几行;按条目排成分栏的正文
	const stars = section('xiangyi', 'detail', '各柱主星象义与星性', [].concat(...cols.filter((p)=>nature[p]).map((p)=>[subhead(`柱·${p}柱·${KIN[p]}·${nature[p][2]}`), kvs([{ k: '象义', v: nature[p][3] }]), kvs([{ k: '星性', v: nature[p][4] || '' }])])), { level: 'full', from: from('主星象义与星性') });

	// ── 限运
	const dx = ((snap.table('大限') || {}).rows || []);
	const lun = lunarYearOf(now);
	const yb = pick('生年支').charAt(0);
	const spans = dx.map((r)=>({ m: `${r[0]}`.match(/^(\d+)-(\d+)/), r })).filter((x)=>x.m);
	const birthLunar = (L0.match(/　?农历((?:闰)?\d+月\d+日)/) || [])[1] || '';
	const born = lun ? bornOf(extra, { zhi: yb, month: Number((birthLunar.match(/(\d+)月/) || [])[1]) }) : null;
	const nominal = born ? lun.no - born.no + 1 : 0;
	const inSpan = nominal > 0 ? spans.find((x)=>nominal >= Number(x.m[1]) && nominal <= Number(x.m[2])) : null;
	const how = snap.lines('大限').filter((l)=>/^从/.test(l))[0] || '';
	const limits = section('daxian', 'timeline', '大限', [
		trimTable(table(['虚岁', '地支', '星', '道', '品级', '旺衰', '运势'], dx.map((r)=>{ const c = [raw(`${r[0]}`.replace(/岁$/, '').replace('-', '–')), gz(r[1]), r[2], r[3], r[4], `旺衰·${r[5]}`, r[6]]; return inSpan && inSpan.r === r ? c.map((x)=>(isBlankCell(x) ? x : strong(x))) : c; }))),
		kvs([{ k: '起法', v: how ? list(how.split('·')) : '' }]),
	], { from: from('大限') });
	const tong = snap.lines('童限').join('　').split('　').map((x)=>x.match(/^(\d+)岁=(.+?)\((.)(天.)\)$/)).filter(Boolean);
	const YS = '小限与流年十二神';
	const xm = snap.lines(YS).map((l)=>l.match(/^小限一宫一年·起(.+?)·(.+?)：(.+)$/)).filter(Boolean)[0] || [];
	const xl = (xm[3] || '').split(/\s+/).map((x)=>x.match(/^(\d+)=(天.)$/)).filter(Boolean);
	const gods = snap.lines(YS).map((l)=>l.match(/^流年十二神（(.+?)组）.*?：(.+)$/)).filter(Boolean)[0];
	const godCells = gods ? gods[2].split(/\s+/).map((x)=>x.split('=')).filter((x)=>x[1]) : [];
	const rounds = snap.lines(YS).filter((l)=>/^巡宫四位：/.test(l)).join('').replace(/^巡宫四位：/, '').split('　').map((x)=>x.match(/^([年月日时])(.+?)=(.+)$/)).filter(Boolean);
	const step = lun && BRANCHES.indexOf(yb) >= 0 ? ((BRANCHES.indexOf(lun.gz.charAt(1)) - BRANCHES.indexOf(yb) + 12) % 12) + 1 : 0;
	const flow = (snap.lines('流月流日流时').find((l)=>/^流月：/.test(l)) || '').split('　').map((x)=>x.match(/^(流.)：(.)(天.)$/)).filter(Boolean);
	const small = section('xiaoxian', 'timeline', '小限、童限与流月', [
		xl.length ? table(['虚岁'].concat(xl.map((m)=>num(m[1]))), [['小限'].concat(xl.map((m)=>(Number(m[1]) === step ? strong(m[2]) : m[2])))], { variant: 'matrix', span: '12' }) : null,
		kvs([{ k: '小限起法', v: xl.length ? list([`起${xm[1]}`, xm[2], '一宫一年', '十二年一轮']) : '' }]),
		godCells.length ? table(['流年十二神'].concat(godCells.map((x)=>(x[0] === '命' ? '命宫' : `${x[0]}柱`))), [['值神'].concat(godCells.map((x)=>`值神·${x[1]}`))], { variant: 'matrix', span: '12' }) : null,
		kvs([{ k: '十二神口径', v: gods ? `${gods[1]}组` : '' }].concat(rounds.map((m)=>({ k: `${m[1]}柱${m[2]}`, v: `值神·${m[3]}` })))),
		kvs([{ k: '童限（虚岁）', v: list(tong.map((m)=>join([num(m[1]), NAME12[m[2]] || m[2], gz(m[3]), m[4]], ' '))) }, { k: '童限起法', v: tong.length ? '未交大限以前用，从命宫逆行，一宫一年' : '' }].concat(flow.map((m)=>({ k: `本命年起${m[1]}`, v: join([gz(m[2]), m[3]], ' ') })))),
	], { from: from('童限', YS, '流月流日流时') });
	const ages = step ? [0, 1, 2, 3, 4, 5, 6, 7].map((i)=>step + i * 12) : [];
	const nowStar = step ? xl.find((m)=>Number(m[1]) === step) : null;
	const child = nominal > 0 && !inSpan ? tong.find((m)=>Number(m[1]) === nominal) : null;
	const nowSec = section('cike', 'now', '此刻', kvs([
		{ k: '日期', v: raw(ymdText(nowParts(now))) }, { k: '流年', v: lun ? gz(lun.gz) : '', hint: lun ? raw(`${lun.no}`) : '' },
		{ k: '小限', v: nowStar ? nowStar[2] : '' },
		...(nominal > 0 ? [
			{ k: '虚岁', v: num(nominal) },
			{ k: '大限', v: inSpan ? join([inSpan.r[2], inSpan.r[3], inSpan.r[4]], ' · ') : '', hint: inSpan ? raw(`${inSpan.m[1]}–${inSpan.m[2]}`) : '' },
			{ k: '童限', v: child ? join([gz(child[3]), child[4]], ' ') : '' },
			{ k: '大限运势', v: inSpan ? inSpan.r[6] : '' },
		] : [{ k: '虚岁与大限', v: list(ages.map((a)=>{ const hit = spans.find((x)=>a >= Number(x.m[1]) && a <= Number(x.m[2])); return hit ? join([num(a), hit.r[2]], ' ') : ''; }).filter(Boolean)), hint: ages.length ? '快照没有生年，按生年支列出可能的年龄' : '' }]),
	], { variant: 'now' }), { from: from(YS) });

	// 神煞合参:一宫几个神煞的,宫位只写在头一行
	const HC = '神煞合参';
	const hc = (snap.table(HC) || { rows: [] }).rows;
	const mates = section('hecan', 'detail', HC, [
		table(['宫位', '星', '神煞', '断语'], hc.map((r)=>{ const s = `${r[1] || ''}`.match(/^(.)·(天.)$/); const same = r[0] === '—'; return [same ? '' : (NAME12[r[0]] || r[0]), same || !s ? '' : join([gz(s[1]), s[2]], ' '), r[2], r[3]]; })),
		hc.length ? note(snap.lines(HC).filter((l)=>/^（.+）$/.test(l)).join('')) : null,
	], { from: from(HC) });

	// ── 原文
	const poems = [];
	[['诗文', ''], ['逐日值星', ''], ['时辰细断', '']].forEach(([t])=>groupsOf(snap.lines(t).filter((l)=>!/^（古本.+文献保留）$/.test(l))).forEach((g)=>poems.push({ name: g.name, body: g.body })));
	// 古文照登原文:外文版也不逐句拆译,免得半句译半句不译
	const verse = section('shiwen', 'source', '古本诗文', [].concat(...poems.map((g)=>[g.name ? subhead(g.name) : null, quote(tidyLines(g.body), { plain: true })].filter(Boolean))), { level: 'full', from: from('诗文', '逐日值星', '时辰细断') });
	const books = groupsOf(snap.rawLines('四柱文献').filter((l)=>!/^（.+）$/.test(l.trim())));
	const lore = section('wenxian', 'source', '四柱文献', [].concat(...books.map((g)=>[g.name ? subhead(`柱·${g.name.replace(/ · /g, '·')}`) : null, quote(tidyLines(g.body), { plain: true })].filter(Boolean))), { level: 'full', from: from('四柱文献') });

	const caliber = section('koujing', 'glossary', '计算口径', kvs([
		{ k: '命宫定法', v: pick('命宫定法') }, { k: '大限起运', v: pick('大限起运') }, { k: '大限年数', v: num((pick('大限一宫7年') || L0.match(/大限一宫(\d+)年/) || [])[1] || '', '年') }, { k: '逐年法', v: list(pick('逐年法').split('·')) }, { k: '重犯口诀', v: pick('重犯口诀') },
	]), { from: from('起盘信息') });

	const hb = pick('生时支').charAt(0);
	const head = [
		{ k: '性别', top: true, v: pick('性别') }, { k: '出生', top: true, v: birthCell(extra, ()=>!!born) },
		{ k: '生年支', top: !born, v: yb ? join([gz(yb), `生肖·${ANIMALS.charAt(BRANCHES.indexOf(yb))}`], ' ') : '' },
		{ k: '农历生日', top: !born, v: birthLunar ? `农历·${birthLunar}` : '' }, { k: '生时支', top: !born, v: hb ? gz(hb) : '' },
		{ k: '命宫', v: ming[1] ? join([gz(ming[1]), ming[2]], ' ') : '' }, { k: '本命主星', v: four.时 ? join([four.时.star, four.时.dao, four.时.grade], ' · ') : '' }, { k: '本命阴阳', v: pick('本命阴阳') },
	];
	return {
		key: 'yizhangjing', tech: '一掌经', title: '一掌经命盘', termNotes: true,
		head: head.filter((it)=>!isBlankCell(it.v)),
		sections: [nowSec, pillars, palaces, pattern, twice, sixDao, words, limits, small, stars, mates, verse, lore].concat(restSections(snap, used), [caliber]).filter(Boolean),
	};
}
