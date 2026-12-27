// 铁板神数 · 导出文档:四柱 → 命身刻分 → 铁板号码与坤集号,两条本命条文并排;十二宫条文、大运条文随后,考刻与八卦滚等推演在完整档。
import { PLAIN_KIN } from '../craftTerms';
import { quoteText, kvs, table, quote, section, onPaper, inText, yao, strong } from '../cells';
import { restSections, periodBar } from './kit';
import { P, hasVerse, verse, verseHead, verseBlock, verseTable, guaBits, pillarsFrom, pillarTable, lifeOf, nowSection, birthdayAt, span, markRow, kinHead, dayRule, keSection, raw, gz, num, list, join } from './shusuanKit';
import { monthPart, yearPart } from '../nowInfo';

const PALACES = ['命宫', '兄弟宫', '夫妻宫', '子女宫', '财帛宫', '疾厄宫', '迁移宫', '交友宫', '官禄宫', '田宅宫', '福德宫', '父母宫'];
const paren = (s)=>`${s || ''}`.match(/^([^(（]+)[(（](.+)[)）]$/) || [s, s, ''];

// ── 框架各段
function kinFrame(snap){
	const out = { kin: [] };
	snap.lines('框架·考刻六亲').forEach((l)=>{
		const m = l.match(/^(.柱)→(.+?)\((.+)\)：(\S+)\s*(?:属(\S))?\s*太玄干(\d+)\/支(\d+)$/);
		if(m){ out.kin.push({ pillar: m[1], who: m[2], what: m[3], animal: m[5] || '', gan: m[6], zhi: m[7] }); }
	});
	const kv = (k)=>snap.kv('框架·考刻六亲', k);
	out.rhyme = kv('起卦诀');
	out.ke = kv('八刻天干').split(/\s+/).map((x)=>x.match(/^(.{1,2}刻)(.)(\(考刻\))?$/)).filter(Boolean).map((m)=>({ ke: m[1], gan: m[2], on: !!m[3] }));
	out.beyond = kv('考刻');
	out.keFrom = kv('考刻刻位');
	out.ju = kv('九十六局').split(' · ');
	return out;
}

export function buildTiebanDoc(snap, { now, level = 'curated' } = {}){
	const pillars = pillarsFrom(snap);
	if(pillars.length !== 4){ return null; }
	const fullDoc = level === 'full';
	const at = (t, k)=>snap.kv(t, k);
	const life = lifeOf(now, { birthText: at('起盘', '起盘时间'), yearGz: pillars[0].gz });
	const fr = kinFrame(snap);
	const who = (k)=>pillars.map((p)=>{ const f = fr.kin.find((x)=>x.pillar === p.name); return f ? k(f) : ''; });
	const suanpan = snap.has('算盘定部');
	const mainNo = at('神数号码', '铁板号码');
	const kunNo = at('神数号码', '坤集条文号');

	// ── 起数
	const steps = section('qishu', 'chart', '起数', [
		pillarTable(pillars, fr.kin.length === 4 ? [['六亲', who((f)=>f.who)], ['生肖', who((f)=>f.animal)], ['太玄数', who((f)=>raw(`${f.gan} / ${f.zhi}`))]] : []),
		suanpan ? kvs(snap.kvs('算盘定部').map((it)=>({ k: it.k, v: /^\d+$/.test(it.v) ? num(it.v) : it.v }))) : kvs([
			{ k: '命宫', v: gz(at('命身刻分', '命宫')) },
			{ k: '身宫', v: gz(at('命身刻分', '身宫')) },
			{ k: '五行局', v: at('命身刻分', '五行局') },
			{ k: '年纳音', v: at('命身刻分', '年纳音') },
			{ k: '刻', v: at('命身刻分', '刻').replace(/（\d+）$/, '') },
			{ k: '分', v: num(at('命身刻分', '分')) },
			{ k: '河洛数', v: num(at('命身刻分', '河洛数')) },
			{ k: '铁板号码', v: num(mainNo) },
			{ k: '坤集条文号', v: num(kunNo) },
			{ k: '扣入天干', v: list(at('神数号码', '扣入天干').split('、').map((x)=>gz(x))) },
		]),
	], { from: ['四柱', '命身刻分', '神数号码', '框架·考刻六亲'] });

	// ── 本命条文。主条文的号就是铁板号码
	const spNo = at('条文', '条文编号');
	const natal = section('benming', 'chart', '本命条文', suanpan ? [
		verseHead('条文', raw(spNo)),
		verseBlock(at('条文', '条文')),
		kvs([{ k: '原始键', v: fullDoc ? quoteText(at('条文', '原始键')) : '' }]),
	] : [
		verseHead('主条文', num(mainNo)),
		verseBlock(at('条文', '主条文')),
		verseHead('坤集条文', num(kunNo)),
		verseBlock(at('条文', '足本条文')),
		kvs([
			{ k: '九十六刻看父母兄弟', v: P(at('条文', '九十六刻')) },
			{ k: '六亲刻分看妻', v: P(at('条文', '六亲刻分')) },
			{ k: '足本备注', v: fullDoc ? raw(at('条文', '足本备注').replace(/^[0\s]+$/, '')) : '' },
		], { cols: 1 }),
	], { from: ['条文'] });

	// ── 大运:从出生那天起,每十年一步
	// 算盘打数那一法,快照里只写「岁」没写几岁:按起运年龄起、每步十年
	const first = Number(at('起盘', '起运年龄')) || 0;
	const luck = snap.kvs('大运').map((it, i)=>{ const m = it.k.match(/^(\d*)岁$/); const v = it.v.match(/^(?:条文\s*(\S+?)｜)?([\s\S]*)$/); return m && (v[1] || v[2]) ? { age: m[1] ? Number(m[1]) : first + i * 10, no: v[1] || '', text: v[2] } : null; }).filter(Boolean);
	luck.forEach((r, i)=>{ r.end = luck[i + 1] ? luck[i + 1].age : r.age + 10; r.from = birthdayAt(life, r.age); r.to = birthdayAt(life, r.end); });
	const age = life.age === null ? (life.nominal ? life.nominal - 1 : null) : life.age;
	const cur = age === null ? -1 : luck.findIndex((r)=>age >= r.age && age < r.end);
	const at0 = luck[cur];
	const cike = nowSection(life, at0 ? [
		{ k: '大运', v: join([`第${cur + 1}步`, raw(`${monthPart(at0.from)} – ${monthPart(at0.to)}`)], ' ') },
		{ k: '条文号', v: raw(at0.no) },
		{ k: '条文', v: verse(at0.text) },
	] : [], ['大运']);
	const shown = fullDoc || cur < 0 ? luck : luck.filter((r, i)=>Math.abs(i - cur) <= 1);
	const dayun = section('dayun', 'timeline', '大运条文', [
		periodBar(luck.map((r, i)=>({ name: `第${i + 1}步`, from: r.from, to: r.to, label: yearPart(r.from) })), now),
		verseTable(['步', '周岁', '起讫', '条文号', '条文'], shown.map((r)=>markRow([num(luck.indexOf(r) + 1), span(r.age, r.end - 1), r.from ? raw(`${monthPart(r.from)} – ${monthPart(r.to)}`) : '', raw(r.no), verse(r.text)], r === at0)), 5, shown.map((r)=>r.text), { current: at0 ? shown.indexOf(at0) : -1, span: '12' }),
	], { from: ['大运'] });

	// ── 十二宫
	const stars = snap.kvs('紫微安星');
	const texts = [];
	const palaces = PALACES.map((name)=>{
		const zhi = at('十二宫', name);
		const [z, no, ...t] = at('十二宫条文', name).split('｜');
		if(!zhi && !z){ return null; }
		texts.push(t.join('｜'));
		return [name, gz(zhi || z), list(stars.filter((s)=>s.v === (zhi || z)).map((s)=>s.k)), raw(no || ''), verse(t.join('｜'))];
	}).filter(Boolean);
	const gong = palaces.length ? section('gong', 'pattern', '十二宫条文', verseTable(['宫', '支', '星', '条文号', '条文'], palaces, 5, texts), { from: ['十二宫', '十二宫条文', '紫微安星'] }) : null;

	// ── 六亲佐证、算盘步骤
	const proof = section('zuozheng', 'pattern', '六亲佐证', kvs(snap.kvs('六亲佐证').map((it)=>({ k: it.k, v: /^\d+$/.test(it.v) ? raw(it.v) : it.v }))), { from: ['六亲佐证'] });
	const calc = section('buzhou', 'detail', '打数步骤', table(['步', '算式'], snap.kvs('计算摘要').map((it, i)=>[num(i + 1), P(it.v)])), { level: 'full', from: ['计算摘要'] });

	// ── 考刻
	const kaoke = section('kuangke', 'detail', '考刻与九十六局', [
		fr.rhyme ? quote([fr.rhyme], { plain: true }) : null,
		fr.ke.length ? table(['刻'].concat(fr.ke.map((k)=>(k.on ? strong(k.ke) : k.ke))), [['天干'].concat(fr.ke.map((k)=>gz(k.gan)))], { variant: 'matrix' }) : null,
		kvs([
			{ k: '考刻刻位', v: join(fr.keFrom.split(/[（）]/).filter(Boolean), ' · ') },
			{ k: '补刻', v: fr.beyond },
			{ k: '九十六局', v: fr.ju[0] || '' },
			{ k: '定局', v: fr.ju[1] || '' },
		].concat(fr.kin.map((f)=>({ k: `${f.pillar}看${f.who}`, v: f.what })))),
	], { level: 'full', from: ['框架·考刻六亲'] });

	// ── 八卦滚
	const rollLines = snap.rawLines('框架·八卦滚').join('\n');
	const base = (rollLines.match(/框架起卦\(太玄配数\)：(\S+)　/) || [])[1];
	const seq = ((rollLines.match(/八卦滚八卦：(.+)/) || [])[1] || '').split('、').filter(Boolean);
	const w = rollLines.match(/三元取数\((.+?)\)：权重 (\d+)　变爻余\(÷9\)(\d+)→(\d)·(\d)爻　\(÷6\)(\d+)→(\d)爻/);
	const all = base && seq.length === 8 ? [base].concat(seq) : [];
	const bits = all.map(guaBits);
	const gun = all.length && w ? section('gun', 'detail', '八卦滚', [
		bits.every(Boolean) ? onPaper(table(all.map((g, i)=>join([i ? raw(`${i}`) : '起始卦', g], ' ')), [5, 4, 3, 2, 1, 0].map((i)=>bits.map((b)=>yao(b[i]))), { widths: all.map(()=>11.1), span: '12' })) : null,
		(bits.every(Boolean) ? inText : (b)=>b)(kvs([{ k: '起始卦', v: base }, { k: '滚出八卦', v: list(seq) }])),
		kvs([
			{ k: '太玄数合', v: num((rollLines.match(/框架数序\(示例\)：(\d+)/) || [])[1] || '') },
			{ k: '三元取数', v: join([w[1], num(w[2])], ' ') },
			{ k: '除九余数定变爻', v: raw(`${w[3]} → ${w[4]}、${w[5]}`) },
			{ k: '除六余数定变爻', v: raw(`${w[6]} → ${w[7]}`) },
			{ k: '条数', v: '每卦六条，八卦共四十八条；各条的号要查坤集密码表' },
		]),
	], { level: 'full', from: ['框架·八卦滚'] }) : null;

	const order = snap.rawLines('框架·批断顺序').join(' ').split(' → ').map((x)=>x.trim().match(/^\d+\.(.+)\(([^()]+)\)$/)).filter(Boolean);
	const pi = order.length ? section('piduan', 'detail', '批断顺序', table(['次序', '断什么', '看哪里'], order.map((m, i)=>[num(i + 1), m[1], m[2] === '—' ? '' : m[2]])), { level: 'full', from: ['框架·批断顺序'] }) : null;

	const parts = snap.lines('框架·借用子系统').map((l)=>l.match(/^([^:：]+)[:：](.+)（源\s*(.+)）$/)).filter(Boolean);
	const borrow = parts.length ? section('jieyong', 'detail', '借用的零件', table(['名目', '内容', '出处'], parts.map((m)=>[m[1], m[2], m[3]]), { span: '12', widths: [16, 60, 24] }), { level: 'full', from: ['框架·借用子系统'] }) : null;

	// ── 口径
	const sch = paren(at('框架·流派刻制', '流派').replace(/^(.+?\))\((.+)\)$/, '$1（$2）').replace(/^([^(]+\([^)]*\))（(.+)）$/, '$1|$2').split('|')[0]);
	const schAll = at('框架·流派刻制', '流派').match(/主算柱 (.+?)·卦数偏好 (.+?)·条文 (.+?)\)$/) || [];
	const keLine = snap.rawLines('框架·流派刻制').join('　');
	const ks = keLine.match(/刻制：(.+?)\((.+)\)　三元：(\S+)/) || [];
	const lib = ['条文总数'].map((k)=>at('条文库', k))[0];
	const basis = section('koujing', 'glossary', '计算口径', kvs([
		dayRule(snap),
		{ k: '算法', v: at('起盘', '算法') },
		{ k: '流派', v: sch[2] ? `${sch[1]}(${sch[2]})` : sch[1] },
		{ k: '主算柱', v: schAll[1] || '' },
		{ k: '卦数', v: schAll[2] || '' },
		{ k: '刻制', v: fullDoc && ks[2] ? join([ks[1], ks[2]], '：') : (ks[1] || '') },
		{ k: '三元', v: ks[3] || '' },
		{ k: '双胞胎', v: at('框架·流派刻制', '双胞胎') },
		{ k: '过房 / 养子', v: at('框架·流派刻制', '过房 / 养子') },
		...(fullDoc ? [{ k: '条文库', v: num(lib) }, { k: '起运年龄', v: num(at('起盘', '起运年龄')) }, { k: '大运步数', v: num(at('起盘', '大运步数')) }, { k: '四柱来源', v: at('起盘', '四柱来源') }] : []),
	]), { from: ['框架·流派刻制', '条文库', '起盘'] });

	const used = ['起盘', '四柱', '命身刻分', '神数号码', '条文', '十二宫', '十二宫条文', '紫微安星', '条文库', '大运', '算盘定部', '计算摘要', '六亲佐证', '考刻', '框架·流派刻制', '框架·考刻六亲']
		.concat(gun ? ['框架·八卦滚'] : [], pi ? ['框架·批断顺序'] : [], borrow ? ['框架·借用子系统'] : []);
	if(!hasVerse(at('条文', '主条文')) && !hasVerse(at('条文', '条文')) && !luck.length){ return null; }
	return {
		key: 'tieban', tech: '铁板神数', title: '铁板神数', termNotes: PLAIN_KIN,
		head: kinHead(snap, { skip: ['算法', '四柱来源', '起运年龄', '大运步数'] }),
		sections: [cike, steps, natal, proof, keSection(snap), gong, dayun, gun, kaoke, pi, borrow, calc, basis].concat(restSections(snap, used)).filter(Boolean),
	};
}
