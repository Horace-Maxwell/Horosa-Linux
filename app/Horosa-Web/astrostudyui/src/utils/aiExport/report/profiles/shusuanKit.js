// 数算九门共用:条文、四柱、岁数与公历年、此刻、考刻。条文照登底本原字,只把半角句读换成全角(与界面同一写法);
// 底本里的繁体短句(卦名、断语)先折成简体再交给翻译,四种语言才查得到译文。
import { verseInline, verseLines, catsOf, VERSE_CATS } from '../../../../components/shusuan/verseText';
import { enT2s } from '../../../scriptConvert/enT2s';
import { ganzhiYearBase, ganzhiOfSolarYear } from '../../../ganzhiYearBase';
import { addDisplayYears, displayYearDiff } from '../../../dateStrSafe';
import { raw, gz, num, list, join, strong, table, kvs, para, quote, quoteText, section, trimTable, isBlankCell, onPaper, inText } from '../cells';
import { GAN, ZHI } from '../ganzhi';
import { parseYmd, fullAge, addYmd, nowParts, pillarsOfNow, ymdText } from '../nowInfo';
import { infoHead, periodBar } from './kit';
import { birthCell } from './eastKit';
import { SPARE } from './ziweiKit';

export const P = (s)=>enT2s(`${s === undefined || s === null ? '' : s}`.trim());
// 库里没有这一条时后端给的占位话
const MISSING = /未找到代[码碼]|待[补補]充/;
export const hasVerse = (t)=>!isBlankCell(`${t || ''}`) && !MISSING.test(t);
export const verse = (t)=>(hasVerse(t) ? quoteText(verseInline(t), { plain: true }) : '');
// 大字条文:四言到八言的短句两句一行,长句一句一行
function coupletsOf(text){
	const l = verseLines(text);
	const size = (x)=>x.replace(/[，。；！？]/g, '').length;
	if(l.length < 3 || l.some((x)=>size(x) > 8)){ return l.length < 3 && size(l.join('')) <= 20 ? [verseInline(text)] : l; }
	const out = [];
	for(let i = 0; i < l.length; i += 2){ out.push([l[i], l[i + 1]].filter(Boolean).join(/[，。；！？]$/.test(l[i]) ? '' : '　')); }
	return out;
}
export const verseBlock = (text)=>(hasVerse(text) ? quote(coupletsOf(text), { plain: true }) : null);
// 全篇只有一两条、条文就是主角的:版面上一句一行排成表,字号随页放大;文字档照旧引原文。英文版照登原文,底下写明讲到哪些事
export function verseRows(head, text){
	if(!hasVerse(text)){ return []; }
	const about = kvs([{ k: '讲到', v: topicsOf(text) }]);
	const both = (b, on)=>({ ...b, ...(about.items.length ? { en: [b, on(about)] } : {}) });
	return [both(onPaper(table([head], coupletsOf(text).map((l)=>[quoteText(l, { plain: true, ink: true })]), { one: true })), onPaper), both(inText(verseBlock(text)), inText)];
}
// 条文上面那一行「条文 2749」。不用小标题:同一节里的几条要留在一处,不拆开排
export const verseHead = (name, no)=>para(join([name, no].filter(Boolean), ' '), { strong: true });
// 英文版照登原文,另加一列:这一条讲到哪些事(与条文库的归类同一张表)
const CAT_NAME = VERSE_CATS.reduce((m, c)=>({ ...m, [c.key]: c.label }), {});
export const topicsOf = (text)=>list(hasVerse(text) ? catsOf(text).map((k)=>CAT_NAME[k]) : []);
// 带条文的表:英文版在条文后面多一列「讲到」。at = 条文在第几列;enRows = 英文版另用的行(代码字附拼音)
export function verseTable(headers, rows, at, texts, opts, enRows){
	const t = trimTable(table(headers, rows, opts));
	const put = (l, v)=>l.slice(0, at).concat([v], l.slice(at));
	const wide = trimTable(table(put(headers, '讲到'), (enRows || rows).map((r, i)=>put(r, topicsOf(texts[i]))), { ...(opts || {}), widths: undefined, aligns: opts && opts.aligns ? put(opts.aligns, '') : undefined }));
	return { ...t, en: [wide] };
}

// ── 四柱
const PILLARS = ['年柱', '月柱', '日柱', '时柱'];
export const isGz = (v)=>GAN.indexOf(`${v || ''}`.charAt(0)) >= 0 && ZHI.indexOf(`${v || ''}`.charAt(1)) >= 0;
export const pillarsFrom = (snap, title = '四柱')=>PILLARS.map((n)=>({ name: n, gz: snap.kv(title, n) })).filter((p)=>isGz(p.gz));
// 一柱一列;more = [[行名, [四格]], …]
// 栏宽留着 12:后面没有能并排的窄块时,这一段还能自己排通栏,不然整份排不出来
export function pillarTable(pillars, more = [], opts){
	return trimTable(table(['柱', '天干', '地支'].concat(more.map((m)=>m[0])), pillars.map((p, i)=>[p.name, gz(p.gz.charAt(0).trim()), gz(p.gz.charAt(1))].concat(more.map((m)=>m[1][i] || ''))), { variant: 'pillars', span: '5,6,7,12', ...(opts || {}) }));
}

// ── 岁数。base = 虚岁一岁那年(按年柱,立春为界)
export function lifeOf(now, { birthText = '', yearGz = '', base = 0 } = {}){
	// 给的生日与快照的生年对不上(换了人而快照还是旧的):当作没给
	const given = parseYmd(birthText);
	const near = given ? base || (isGz(yearGz) ? ganzhiYearBase(given.y, yearGz) : 0) : 0;
	const fits = given && (base ? Math.abs(near - given.y) <= 1 : !yearGz || ganzhiOfSolarYear(near) === yearGz);
	const birth = fits ? given : null;
	const first = base || (birth ? near : 0);
	const pn = pillarsOfNow(now);
	const n = first && pn ? displayYearDiff(first, pn.yearNo) + 1 : 0;
	return { birth, base: first, pn, today: nowParts(now), age: birth ? fullAge(birth, now) : null, nominal: n >= 1 && n <= 130 ? n : 0 };
}
// 快照不写出生时刻的几门:软件另给的对得上才写进页头
export const birthHead = (life, extra)=>({ k: '出生', top: true, v: life.birth ? birthCell(extra, ()=>true) : '' });
export const yearAt = (life, age)=>(life.base ? addDisplayYears(life.base, Number(age) - 1) : 0);
export const span = (a, b)=>raw(`${a}–${b}`);
export const yearSpan = (life, a, b)=>(life.base ? span(yearAt(life, a), yearAt(life, b)) : '');
// 满岁起的运(铁板按出生那天起,每十年一步)
export const birthdayAt = (life, years)=>(life.birth ? ymdText(addYmd(life.birth, years, 0, 0)) : '');

export function nowSection(life, items, from){
	if(!life.nominal){ return null; }
	const { pn } = life;
	const box = (spare)=>kvs([
		{ k: '日期', v: raw(`${ymdText(life.today)}${spare}`) },
		{ k: '周岁', v: life.age === null ? '' : num(life.age) },
		{ k: '虚岁', v: num(life.nominal) },
		{ k: '流年', v: gz(pn.year), hint: raw(`${pn.yearNo}`) },
	].concat(items.map((it)=>(spare && it.v && it.v.k === 'quote' && it.v.v.length <= 12 ? { ...it, v: { ...it.v, v: it.v.v + spare } } : it))), { variant: 'now', span: '12' });
	return section('cike', 'now', '此刻', [onPaper(box(SPARE)), inText(box(''))], { from });
}
// 大运横轴:虚岁起讫换成立春起讫。rows:{ name, a, b }
export function luckBar(life, rows, now){
	if(!life.base){ return null; }
	return periodBar(rows.map((r)=>({ name: r.name, from: `${yearAt(life, r.a)}-02-04`, to: `${addDisplayYears(yearAt(life, r.b), 1)}-02-04`, label: `${yearAt(life, r.a)}` })), now);
}
// 逐行标当前:整行加重
export const markRow = (row, on)=>(on ? row.map((c)=>(isBlankCell(c) ? c : strong(c))) : row);

// ── 题头(后端六门:出生时间、时区、性别;其余口径归最后一节)
export const kinHead = (snap, cfg = {})=>infoHead(snap, { from: '起盘', when: ['起盘时间'], whenLabel: '出生', top: ['性别'], ...cfg, skip: ['日界口径'].concat(cfg.skip || []) });
// 日界口径只在与缺省不同的盘上有,归到计算口径;括号里的话是给程序看的
export const dayRule = (snap)=>({ k: '日界口径', v: list(dots(snap.kv('起盘', '日界口径').replace(/[（(][^（(]*[)）]$/, ''))) });
// 「时区：UTC+08:00」→ 与别的技法同一种写法
export const readKin = (text)=>`${text || ''}`.replace(/^(时区：)UTC([+-]\d\d?:?\d*)[ \t]*$/m, '$1$2');

// 「宫 · 码 1162 · 姓 卞」这类一行几项
export const dots = (v)=>`${v || ''}`.split(/\s*·\s*/).map((x)=>x.trim()).filter(Boolean);

// ── 考刻:定下的刻、各刻对上几条、那一刻的条文(用户核对过的写明)
export function keSection(snap){
	if(!snap.has('考刻')){ return null; }
	const tally = [];
	const rows = [];
	const texts = [];
	let picked = '';
	snap.kvs('考刻').forEach(({ k, v })=>{
		const c = v.match(/^对得上(\d+)条，对不上(\d+)条$/);
		if(k === '定的刻'){ picked = v; return; }
		if(c){ tally.push([k, num(c[1]), num(c[2])]); return; }
		const said = v.match(/（用户说(不?对)）$/);
		const m = k.match(/^(\S+?)(?:\s+(\S+))?$/) || [k, k, ''];
		const t = said ? v.slice(0, said.index) : v;
		texts.push(t);
		rows.push([m[1], raw(m[2] || ''), verse(t), said ? (said[1] === '对' ? '对得上' : '对不上') : '']);
	});
	return section('kaoke', 'pattern', '考刻', [
		kvs([{ k: '定的刻', v: picked }]),
		rows.length ? verseTable(['事', '条文号', '条文', '核对'], rows, 3, texts) : null,
		tally.length ? table(['刻', '对得上', '对不上'], tally, { aligns: ['left', 'right', 'right'] }) : null,
	], { from: ['考刻'] });
}

// ── 六十四卦:由名认六爻(自下而上,1 阳 0 阴);写法已折成简体
const IMAGE = { 天: [1, 1, 1], 泽: [1, 1, 0], 火: [1, 0, 1], 雷: [1, 0, 0], 风: [0, 1, 1], 水: [0, 1, 0], 山: [0, 0, 1], 地: [0, 0, 0] };
const PURE = { 乾: '天', 兑: '泽', 离: '火', 震: '雷', 巽: '风', 坎: '水', 艮: '山', 坤: '地' };
export function guaBits(name){
	const s = P(name).replace(/^(.)爲/, '$1为');
	const [up, low] = s.charAt(1) === '为' ? [PURE[s.charAt(0)], PURE[s.charAt(0)]] : [s.charAt(0), s.charAt(1)];
	return IMAGE[up] && IMAGE[low] ? IMAGE[low].concat(IMAGE[up]) : null;
}
export { raw, gz, num, list, join, strong, quoteText };
