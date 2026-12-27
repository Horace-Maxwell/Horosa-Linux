// 神数正传 · 导出文档。五派各有自己的步骤:铁板(本命几条 + 一百零八年)、邵子(先后天命卦与断本命)、
// 大定(七位策数推一年)、六亲(属相、姓氏、动爻)、心易(按表查号)。底本的繁体短句折成简体,条文照原字。
import { kvs, table, section, trimTable, quoteText, mute, yao, strong } from '../cells';
import { restSections } from './kit';
import { P, verse, verseTable, guaBits, isGz, pillarTable, lifeOf, birthHead, nowSection, markRow, raw, gz, num, list, join } from './shusuanKit';
import { ymdText } from '../nowInfo';

const LOST = '古籍原缺';
// 快照里这几条写得生硬,改用页面上的说法
const GAPS = {
	姓氏偏旁五行之判据: ['姓氏归哪一行', '古籍只说「偏旁带木的」，没有列表。照它的算例看，偏旁就是木、火、土、金、水本字的才算，草头、竹头、禾旁都不算。271 个姓里只有 36 个合得上，所以多数格没有姓氏可对。'],
	'铁算心法·上卦': ['铁算心法的上卦', '要靠默念秘咒来定，秘咒的内容古籍没有写。上卦求不出，只列出各时辰的心法次序。'],
	'范围秘音·成数序': ['范围秘音的条文号', '要先查「六十四卦谱」，看姓氏入哪一卦，书里没有这张谱。推得出姓氏，推不出条文号。'],
	八门法断生肖: ['八门法断生肖', '两张盘转多少、取哪一门，古籍没有写，所以这一法没有做。'],
	起数入口: ['从生辰怎么起数', '「声音」「卦气」「余数」怎么从八字或玄机卦得来，古籍没有写，原作者也说暂不公开。所以这里要自己选，照表查号。'],
	条文正文: ['条文的正文', '古籍只留下秘数表，没有留下条文。它的条文号和别派的号码段相同，内容却完全不同，不能拿别派的条文来配。'],
	'命运/财运/福德/喜忌/祖坟 五项': ['命运、财运、福德、喜忌、祖坟', '这五项的秘数表古籍没有给出，所以没有列。'],
};
export const gapText = (item, reason)=>GAPS[item] || [P(item), P(reason)];
const rowsOf = (snap, t)=>snap.tables(t).reduce((l, x)=>l.concat(x.rows || []), []).map((r)=>r.map((c)=>{ const s = `${c === undefined || c === null ? '' : c}`.trim(); return s === '—' ? '' : s; }));
const mapOf = (rows)=>rows.reduce((m, r)=>({ ...m, [r[0]]: r[1] }), {});
const numeric = (s)=>/^-?\d+(\.\d+)?$/.test(s);
// 单个「徵」「羽」读不出是音,写成「徵音」
const word = (s)=>{ const t = P(s); return /^[宫商角徵羽]$/.test(t) ? `${t}音` : t; };
const val = (s)=>{
	const run = s.match(/^.(..) … .(..)$/);   // 十二宫干支:起讫两组
	if(run){ return join([gz(run[1]), '…', gz(run[2])], ' '); }
	return numeric(s) ? num(s) : (isGz(s) && s.length === 2 ? gz(s) : word(s));
};
// 「庚午22+辛巳15+…」:一柱一项,英日文才认得出干支
const working = (s)=>(/^[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]\d+\+/.test(s) ? list(s.split('+').map((x)=>join([gz(x.slice(0, 2)), num(x.slice(2))], ' ')), ' + ') : (/[㐀-鿿]/.test(s) ? word(s) : raw(s)));
const steps = (snap, t, heads)=>trimTable(table(heads, rowsOf(snap, t).map((r)=>[P(r[0]), /[+÷×→]|mod/.test(r[1]) ? working(r[1]) : val(r[1]), /[+÷×→]|mod/.test(r[2]) ? working(r[2]) : val(r[2] || '')])));

// 精选只给得数,完整才列每一步怎么来
const result = (rows, keys)=>kvs(rows.filter((r)=>r[1] && (!keys || keys.indexOf(r[0]) >= 0)).map((r)=>({ k: P(r[0]), v: val(r[1]) })));
const pillarsOf = (s)=>{ const l = `${s || ''}`.split(/\s+/).filter(isGz); return l.length === 4 ? ['年柱', '月柱', '日柱', '时柱'].map((name, i)=>({ name, gz: l[i] })) : []; };

// ── 铁板
function tieban(snap, info, ctx){
	const { now, fullDoc, extra } = ctx;
	const cast = section('qishu', 'chart', '起数', fullDoc ? steps(snap, '起数', ['步骤', '取值', '依据']) : result(rowsOf(snap, '起数'), ['先天命数', '五音', '考刻', '本命数', '十二辟卦']), { from: ['起数'] });
	const natal = rowsOf(snap, '本命条文');
	const verses = section('benming', 'chart', '本命条文', trimTable(table(['讲什么', '条文号', '条文'], natal.map((r)=>[r[0], raw(r[1]), r[1] ? verse(r[2]) : mute(P(r[2]))]))), { from: ['本命条文'] });
	const plan = mapOf(rowsOf(snap, '流年总纲'));
	const seq = Object.keys(plan).find((k)=>/^天四声/.test(k));
	const rows = rowsOf(snap, '流年条文').filter((r)=>numeric(r[0]));
	// 有生年就按生年定虚岁;旧快照没有生年时只能凭干支认,六十年一轮,当年对得上的虚岁可能有两个,一并标出
	const birthText = (extra && extra.birth && extra.birth.date) || '';
	const life = lifeOf(now, { birthText, yearGz: rows.length ? rows[0][1] : '', base: Number(info.map['生年']) || 0 });
	const hits = !life.pn ? [] : rows.filter((r)=>(life.nominal ? Number(r[0]) === life.nominal : r[1] === life.pn.year));
	const cell = (r)=>(r[6] ? verse(r[6]) : mute(LOST));
	const cike = life.nominal ? nowSection(life, [{ k: '条文号', v: raw(hits[0] && hits[0][6] ? hits[0][5] : '') }, { k: '条文', v: hits[0] ? cell(hits[0]) : '' }], ['流年条文'])
		: (hits.length ? section('cike', 'now', '此刻', kvs([
			{ k: '日期', v: raw(ymdText(life.today)) },
			{ k: '流年', v: gz(life.pn.year), hint: raw(`${life.pn.yearNo}`) },
		].concat(hits.map((r)=>({ k: `虚岁${r[0]}`, v: cell(r), hint: r[6] ? raw(r[5]) : '' }))), { variant: 'now', span: '12' }), { from: ['流年条文'] }) : null);
	const near = fullDoc || !hits.length ? rows : rows.filter((r)=>hits.some((h)=>Number(r[0]) >= Number(h[0]) - 1 && Number(r[0]) <= Number(h[0]) + 4));
	const base = life.base;
	// 四声、标记、字母十二年一轮:完整档单列一张十二年表,一百零八行里不再重复,也才窄得折成两栏
	const keyOf = (r)=>[r[2], r[3], r[4]].join('|');
	const cyc = fullDoc && rows.length > 24 && rows.every((r, i)=>i < 12 || keyOf(r) === keyOf(rows[i - 12]));
	const yearTable = (heads)=>trimTable(table(heads, near.map((r)=>markRow([num(r[0]), join([base ? raw(`${base + Number(r[0]) - 1}`) : '', gz(r[1])], ' ')].concat(cyc ? [] : [r[2], P(r[3]), quoteText(r[4], { plain: true })], raw(r[6] ? r[5] : ''), cell(r)), hits.indexOf(r) >= 0)),
		{ span: '12', current: hits.length === 1 ? near.indexOf(hits[0]) : -1, breaks: near.map((r, i)=>(i && (Number(r[0]) % 12 === 1 || Number(r[0]) !== Number(near[i - 1][0]) + 1) ? i : -1)).filter((i)=>i > 0) }));
	const heads = [base ? '流年' : '干支'].concat(cyc ? [] : ['四声', '标记', '字母'], ['号', '条文']);
	const years = near.length ? section('liunian', 'timeline', '流年条文', [
		fullDoc ? kvs([{ k: '天四声', v: cyc ? '' : plan[seq] || '' }, { k: '后天命数', v: num(plan['后天命数'] || '') }]) : null,
		cyc ? table(['十二年一轮'].concat(rows.slice(0, 12).map((r, i)=>raw(`${i + 1}`))), [['四声'].concat(rows.slice(0, 12).map((r)=>r[2])), ['标记'].concat(rows.slice(0, 12).map((r)=>P(r[3]))), ['字母'].concat(rows.slice(0, 12).map((r)=>quoteText(r[4], { plain: true })))], { variant: 'matrix', span: '12' }) : null,
		{ ...yearTable(['虚岁'].concat(heads)), en: [yearTable(['岁'].concat(heads))] },
	], { from: ['流年条文', '流年总纲'] }) : null;
	const basis = section('koujing', 'glossary', '计算口径', kvs([
		{ k: '流年', v: fullDoc && rows.length && !cyc ? '天四声十二年一轮，共排一百零八年' : '' },
	]), { from: ['流年总纲'] });
	return { used: ['起数', '本命条文', '流年总纲', '流年条文'], life, sections: [cike, cast, verses, years, basis] };
}

// ── 邵子
function shaozi(snap, info, ctx){
	const data = rowsOf(snap, '五基础数据');
	const by = mapOf(data.map((r)=>[r[0], r[2]]));
	const change = P(by['动爻／变卦'] || '').match(/^(\d)爻动 → (.+)$/) || [];
	const names = [['先天命卦', P(by['先天命卦'])], ['后天命卦', P(by['后天命卦'])], ['变卦', change[2] || '']].filter((x)=>guaBits(x[1]));
	const dress = rowsOf(snap, '装卦');
	const at = (p)=>dress.find((r)=>Number(r[0]) === p) || [];
	const cast = section('qishu', 'chart', '起数', [
		info.pillars.length ? pillarTable(info.pillars) : null,
		trimTable(table(['项', '推导', '结果'], data.map((r)=>[P(r[0]), !ctx.fullDoc || /undefined/.test(r[1]) ? '' : P(r[1]).replace(/女 (天[上下])/, '女$1'), r[2] ? val(r[2].replace(/^(\d)爻动 → /, '')) : '求不出']))),
	], { from: ['五基础数据', '起盘信息'] });
	const gua = names.length ? section('minggua', 'chart', '命卦', [
		table(['爻'].concat(names.map((x)=>x[0])), [['卦名'].concat(names.map((x)=>x[1]))].concat([6, 5, 4, 3, 2, 1].map((p)=>[Number(change[1]) === p ? strong(`第${p}爻动`) : `第${p}爻`].concat(names.map((x)=>yao(guaBits(x[1])[p - 1])))))),
		trimTable(table(['爻', '纳甲', '五行', '六亲', '世应'], [6, 5, 4, 3, 2, 1].map((p)=>{ const r = at(p); return [r[1] ? `第${p}爻` : '', gz(r[1] || ''), r[2] || '', r[3] || '', r[4] ? strong(r[4]) : '']; }))),
	], { from: ['五基础数据', '装卦'] }) : null;
	const judge = rowsOf(snap, '断本命');
	const verses = judge.length ? section('benming', 'chart', '断本命', verseTable(['讲什么', '卦位', '声音', '条文号', '条文'], judge.map((r)=>[r[0], P(r[1]), raw(r[2]), raw(r[3]), r[4] ? verse(r[4]) : '']), 5, judge.map((r)=>r[4])), { from: ['断本命'] }) : null;
	const lack = !judge.length ? section('queshu', 'chart', '断本命', kvs([{ k: '条文', v: '人命数求不出，后天命卦与断本命四项都起不来' }]), { from: ['五基础数据'] }) : null;
	return { used: ['五基础数据', '装卦', '断本命'], sections: [cast, verses, lack, gua], ctx };
}

// ── 大定:四柱、大运、小运、岁君七位的策数加起来,连除见尽
const SEVEN = ['年柱', '月柱', '日柱', '时柱', '大运', '小运', '岁君'];
function dading(snap, info, { fullDoc }){
	const seven = rowsOf(snap, '策数');
	const run = rowsOf(snap, '起数');
	const r45 = (run.find((r)=>/^45 除取余/.test(r[0])) || [])[2];
	const r12 = (run.find((r)=>/^12 除取余/.test(r[0])) || [])[2];
	const sum = (run.find((r)=>/策积$/.test(r[0])) || [])[2];
	const top = section('jielun', 'chart', '所推之年', kvs([
		{ k: '七位策积', v: num(sum) },
		{ k: '45 除余', v: num(r45) },
		{ k: '12 除余', v: num(r12) },
		{ k: '结论', v: r45 === undefined ? '' : (Number(r45) === 0 ? '数尽' : '数未尽') },
	]), { from: ['起数'] });
	const cast = section('qishu', 'chart', '七位策数', trimTable(table(['位', '干支', '干', '支', '纳音', '五行数', '策'], seven.map((r, i)=>[SEVEN[i] || '', gz(r[0]), num(r[1]), num(r[2]), r[3], num(r[4]), strong(num(r[5]))]))), { from: ['策数'] });
	const chain = section('buzhou', 'chart', '推数', steps(snap, '起数', ['步骤', '算式', '得数']), { level: 'full', from: ['起数'] });
	const month = snap.has('死月') ? section('siyue', 'pattern', '死月', fullDoc ? steps(snap, '死月', ['步骤', '算式', '得数']) : result(rowsOf(snap, '死月').map((r)=>[r[0], r[2]])), { from: ['死月'] }) : null;
	const scan = rowsOf(snap, '死月扫描');
	const all = scan.length ? section('saomiao', 'detail', '逐月推数', trimTable(table(['月', '干支', '算式', '余45', '三因', '余12', '尽'], scan.map((r)=>[num(`${r[0]}`.replace(/月$/, '')), gz(r[1]), raw(r[2]), num(r[3]), num(r[4]), num(r[5]), r[6] ? '数尽' : '']))), { level: 'full', from: ['死月扫描'] }) : null;
	const yearly = rowsOf(snap, '逐年总表');
	const perYear = yearly.length ? section('zhunian', 'detail', '逐年推数', trimTable(table(['年', '虚岁', '岁君', '大运', '小运', '七位策积', '余45', '余12', '尽'], yearly.map((r)=>[raw(r[0]), num(r[1]), gz(r[2]), r[3] === '未起' ? '' : gz(r[3]), gz(r[4]), num(r[5]), num(r[6]), num(r[7]), r[8] ? '数尽' : '']))), { level: 'full', from: ['逐年总表'] }) : null;
	return { used: ['策数', '起数', '死月', '死月扫描', '逐年总表'], sections: [top, cast, chain, month, all, perYear] };
}

// ── 六亲
function liuqin(snap, info, { fullDoc }){
	const kin = rowsOf(snap, '六亲属相');
	const wife = rowsOf(snap, '妻室姓氏');
	const w = mapOf(wife);
	const moving = (rowsOf(snap, '玄机卦动爻').find((r)=>r[0] === '动爻') || [])[1];
	const names = w['所得姓氏'] || '';
	const top = section('jielun', 'chart', '断得', kvs(kin.map((r)=>({ k: `${r[0]}属相`, v: r[5] ? join([r[5], gz(r[4])], ' ') : '求不出' })).concat([
		{ k: '妻家姓氏', v: names ? (/^此格/.test(names) ? '没有合得上的姓' : list(names.split('、'))) : (w['本格不推'] ? '这一格不推' : '') },
		{ k: '玄机卦', v: moving ? `第${moving.replace(/\s*爻动$/, '')}爻动` : '' },
	])), { from: ['六亲属相', '妻室姓氏', '玄机卦动爻'] });
	const gong = section('gong', 'chart', '十二宫与六亲宫', fullDoc ? steps(snap, '十二宫与六亲宫', ['步骤', '取值', '依据']) : result(rowsOf(snap, '十二宫与六亲宫'), ['命宫', '夫妻宫', '父母宫']), { from: ['十二宫与六亲宫'] });
	const chain = section('shuxiang', 'pattern', '旬遁断属相', trimTable(table(['六亲', '宫', '宫干支', '旬遁', '所得', '属相'], kin.map((r)=>[r[0], gz(r[1]), gz(r[2]), P(r[3]), gz(r[4]), r[5]]))), { level: 'full', from: ['六亲属相'] });
	const wives = wife.length ? section('xingshi', 'pattern', '妻家姓氏', w['本格不推'] ? kvs([{ k: '不推', v: /其支属阴/.test(w['本格不推']) ? '动爻纳甲的支属阴，古籍只写了阳支的例子，没有写阴支怎么遁' : P(w['本格不推']) }]) : trimTable(table(['步骤', '取值', '依据'], wife.filter((r)=>r[0] !== '所得姓氏').map((r)=>[P(r[0]), /栏/.test(r[1]) ? list(r[1].split('、')) : val(r[1]), /^成数序/.test(r[2]) ? '成数序要由姓氏所入之卦起算（支序×1000＋下卦先天数×100＋先天五行卦先天数×10＋上卦先天数），姓氏入哪一卦的谱书里没有' : P(r[2])]))), { level: w['本格不推'] ? '' : 'full', from: ['妻室姓氏'] }) : null;
	const xuan = snap.has('玄机卦动爻') ? section('xuanji', 'pattern', '玄机卦动爻', steps(snap, '玄机卦动爻', ['步骤', '取值', '依据']), { level: 'full', from: ['玄机卦动爻'] }) : null;
	return { used: ['十二宫与六亲宫', '六亲属相', '妻室姓氏', '玄机卦动爻'], sections: [top, gong, chain, wives, xuan] };
}

// ── 心易:查号
function xinyi(snap, info){
	const bake = rowsOf(snap, '八刻分命')[0];
	const xiang = rowsOf(snap, '条文秘数查询')[0];
	const xing = rowsOf(snap, '性情项查询')[0];
	const note = xiang ? P(xiang[4]) : '';
	const mark = note.match(/按([乾坤])造取 (●○|×) 之值/);
	const bracket = note.match(/直接取条文数(\d+)/);
	const nums = (s)=>list(`${s || ''}`.split('、').filter(Boolean).map((x)=>raw(P(x))));
	const top = section('chahao', 'chart', '查得', trimTable(table(['查什么', '取', '条文号', '本格全数'], [
		bake ? ['八刻分命', join([bake[0], `${P(bake[1])}宫`], ' '), P(bake[2]), ''] : null,
		xiang ? [P(xiang[0]), `${P(xiang[1])}声`, nums(xiang[2]), nums(xiang[3])] : null,
		xing ? ['性情', join([gz(xing[0]), `余 ${xing[1]}`], ' '), nums(xing[2]), ''] : null,
	].filter(Boolean))), { from: ['八刻分命', '条文秘数查询', '性情项查询'] });
	const notes = section('beizhu', 'detail', '备注', kvs([
		{ k: '取值', v: mark ? `按${mark[1]}造取 ${mark[2]} 的数` : '' },
		{ k: '括号里的声音', v: bracket ? `声音在括号里的不取，直接用 ${bracket[1]}` : '' },
		{ k: '存疑', v: xing && xing[3] ? (/唯一破例/.test(xing[3]) ? '这一格与同表别的格规律不合，没有算例可以判定，照原书数字' : P(xing[3])) : '' },
		{ k: '性质', v: info.map['体例'] ? '只能查号：古籍只写了部分口诀和秘数表，没有写从生辰怎么起数' : '' },
		{ k: '条文正文', v: info.map['条文正文'] ? '古籍没有留下这一支的条文，所以只给条文号' : '' },
	]), { from: ['条文秘数查询', '性情项查询', '起盘信息'] });
	return { used: ['八刻分命', '条文秘数查询', '性情项查询'], sections: [top, notes] };
}

const SCHOOL = [[/^铁板/, tieban], [/^邵子/, shaozi], [/^大定/, dading], [/^六亲/, liuqin], [/^铁算心易/, xinyi]];

export function buildZhengchuanDoc(snap, { now, level = 'curated', extra } = {}){
	const map = mapOf(rowsOf(snap, '起盘信息'));
	const school = map['流派'] || '';
	const one = SCHOOL.find((x)=>x[0].test(school));
	if(!one){ return null; }
	const info = { map, pillars: pillarsOf(map['四柱']) };
	const got = one[1](snap, info, { now, fullDoc: level === 'full', extra });
	const gaps = rowsOf(snap, '古籍未载之格');
	const lack = gaps.length ? section('weizai', 'source', '古籍没有写的', table(['项', '说明'], gaps.map((r)=>gapText(r[0], r[1])), { widths: [22, 78], span: '12' }), { level: 'full', from: ['古籍未载之格'] }) : null;
	const [da, xiao, sui] = `${map['大运／小运／岁君'] || ''}`.split('／').map((x)=>x.trim());
	const sex = { 乾造: '男', 坤造: '女' }[map['性别']] || map['性别'];
	const head = [
		got.life ? birthHead(got.life, extra) : null,
		{ k: '流派', v: P(school).replace(/（.+）$/, '') },
		{ k: '性别', top: true, v: sex },
		{ k: '生日', v: map['农历'] ? `农历${map['农历']}` : '' },
		{ k: '四柱', v: info.pillars.length && !/^邵子/.test(school) ? list(info.pillars.map((p)=>gz(p.gz)), ' ') : '' },
		{ k: '生年', v: map['生年'] ? raw(map['生年']) : '' },
		{ k: '求测时辰', v: map['求测时辰'] ? val(map['求测时辰']) : '' },
		{ k: '父生我时年龄', v: num(map['父生我时年龄'] || '') },
		{ k: '母生我时年龄', v: num(map['母生我时年龄'] || '') },
		{ k: '所推之年', v: map['所推之年'] ? (numeric(map['所推之年']) ? raw(map['所推之年']) : '没有选年，大运小运岁君用本命月柱时柱年柱') : '' },
		{ k: '虚岁', v: num(map['虚岁'] || '') },
		{ k: '大运', v: gz(da || '') },
		{ k: '小运', v: gz(xiao || '') },
		{ k: '岁君', v: gz(sui || '') },
		{ k: '大运之注', v: `${map['大运之注'] || ''}`.replace(/^(\d+) 年其时未行大运.*$/, '$1 年还没有行大运，用月柱代替') },
	].filter((h)=>h && h.v && (typeof h.v === 'string' || `${h.v.v}` !== ''));
	return {
		key: 'zhengchuan', tech: '神数正传', title: '神数正传', termNotes: true, head,
		sections: got.sections.concat([lack], restSections(snap, ['起盘信息', '古籍未载之格'].concat(got.used))).filter(Boolean),
	};
}
