// 小术九门共用的取数件:题头、四柱、农历、卦画。九门同一种排法:先结果与断,再起法,再类象,经文在后。
import { raw, gz, join, yao, table, onPaper, isBlankCell } from '../cells';
import { whenCell } from '../castInfo';
import { Gua64 } from '../../../../components/gua/GuaConst';
import { enT2s } from '../../../scriptConvert/enT2s';

// 几句话接成一段:中日文紧接着写,英文句间空一格。先用一个不可见的记号连着,各语言再各自换掉(见 stitch / STITCHED)
const SEAM = '\u200a';
export const says = (items)=>(items || []).filter(Boolean).join(SEAM);
export const stitch = (text)=>`${text}`.split(SEAM).join('').replace(/^卦名·/, '');   // 「卦名·否」:前缀只给译名用
const each = (m, t)=>m.input.split(SEAM).map((x)=>t(x));
export const STITCHED = [/\u200a/, (m, t)=>each(m, t).join(' '), (m, t)=>each(m, t).join('')];

// 有几门的计算给的是繁体字:短词先归成简体再译;成段的经文留原字
export const simp = (v)=>enT2s(`${v === undefined || v === null ? '' : v}`);
const CN = '〇一二三四五六七八九';
const MON = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊'];
const DAY = '初一 初二 初三 初四 初五 初六 初七 初八 初九 初十 十一 十二 十三 十四 十五 十六 十七 十八 十九 二十 廿一 廿二 廿三 廿四 廿五 廿六 廿七 廿八 廿九 三十'.split(' ');
// 「4」「四」「二十四」「廿四」「初四」→ 数
function cnNumber(v){
	const s = `${v || ''}`.replace(/^初/, '').replace(/零/g, '〇');
	if(/^\d+$/.test(s)){ return Number(s); }
	const m = s.replace(/^廿/, '二十').match(/^([一二三四五六七八九])?(十)?([一二三四五六七八九])?$/);
	if(!m || !s){ return 0; }
	return m[2] ? (m[1] ? CN.indexOf(m[1]) : 1) * 10 + (m[3] ? CN.indexOf(m[3]) : 0) : CN.indexOf(m[1] || m[3]);
}
// 各门农历写法不一(「一九九〇年4月24日」「2003年冬月4日」),统一成「1990年四月廿四」;认不出的原样
export function lunarText(v){
	const s = `${v || ''}`.trim();
	const m = s.match(/^([\d〇零一二三四五六七八九]{1,5})年(闰?)(\d+|[正一二三四五六七八九十冬腊]+)月([\d初一二三四五六七八九十廿]+)日?$/);
	if(!m){ return s; }
	const y = m[1].replace(/[〇零一二三四五六七八九]/g, (c)=>(c === '零' ? 0 : CN.indexOf(c)));
	const mon = MON.indexOf(m[3]) >= 0 ? MON.indexOf(m[3]) + 1 : cnNumber(m[3]);
	const d = cnNumber(m[4]);
	return mon >= 1 && mon <= 12 && d >= 1 && d <= 30 ? `${y}年${m[2]}${MON[mon - 1]}月${DAY[d - 1]}` : s;
}

const EN_MON = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th', '11th', '12th'];
const monOf = (m)=>MON.indexOf(m[3]);
const dayOf = (m)=>DAY.indexOf(m[4]) + 1;
// 题头右上角只写值、不写名目,外文里要看得出是农历
export const LUNAR_DATE = [/^(-?\d+)年(闰?)([正二三四五六七八九十冬腊])月(..)$/, (m)=>`${m[2] ? 'Leap ' : ''}${EN_MON[monOf(m)]} lunar month, day ${dayOf(m)}, ${m[1]}`, (m)=>`${m[1]}年旧${m[2] ? '閏' : ''}${monOf(m) + 1}月${dayOf(m)}日`];

// 种子:「真随机 b137eb50…」是硬件取的随机数,留作复算;手填的整数照写
export const seedRow = (snap, title)=>({ k: '起筮种子', v: simp(snap.kv(title, '起筮种子')) });
const WHEN = ['起卦时间', '起盘时间', '起筮时间', '起课时间', '日期'];
const PILLARS = [['年柱', '年'], ['月柱', '月'], ['日柱', '日'], ['时柱', '时'], ['分柱', '分']];
// 四柱:「庚午年 辛巳月 癸未日 丁巳时」一行,或逐柱一行
export function pillarsOf(snap, title){
	const one = snap.kv(title, '四柱');
	if(one){ return one.split(/\s+/).map((x)=>({ gz: x.slice(0, 2), u: x.slice(2) })).filter((x)=>x.gz.length === 2); }
	return PILLARS.map(([k, u])=>({ gz: snap.kv(title, k), u })).filter((x)=>/^[^—\s]{2}$/.test(x.gz));
}
export const pillarsCell = (l)=>(l.length ? join(l.map((x)=>({ k: 'gzu', v: x.gz, u: x.u })), ' ') : '');
const lunarOf = (snap, title)=>lunarText(snap.kv(title, '农历'));
// 没有盘图的几门:四柱跟时刻一起放在标题右边,第一眼就是卦;农历归到计算口径
export const pillarsTop = (l)=>(l.length ? join(l.map((x)=>gz(x.gz)), ' ') : '');
export const plainHead = (snap, title, rest)=>artHead(snap, title, [{ k: '四柱', top: true, v: pillarsTop(pillarsOf(snap, title)) }].concat(rest || [])).filter((it)=>it.k !== '农历');
export const lunarRow = (snap, title)=>({ k: '农历', v: lunarOf(snap, title) });
// 题头:时刻、农历在标题右边,四柱打头,其余由各门给;空的不出
export function artHead(snap, title, rest = []){
	const key = WHEN.find((k)=>snap.kv(title, k));
	const m = `${key ? snap.kv(title, key) : ''}`.match(/^(.+?)(?:\(([+-]\d{1,2}:?\d{0,2})\))?$/);
	const when = m ? m[1] : '';
	const hour = when.match(/^(\S+) (\d{1,2})时$/);   // 只记到时的(太玄):照原样写,不补「:00」
	return [
		{ k: '时刻', top: true, v: hour ? join([raw(hour[1]), `${hour[2]}时`], ' ') : (when ? whenCell(when, m[2]) : '') },
		{ k: '农历', top: true, v: lunarOf(snap, title) },
		...rest,
	].filter((it)=>!isBlankCell(it.v));
}
// 用户自己写的问事:照登
export const askedOf = (snap, title)=>{ const m = snap.lines(title).join(' ').match(/^所问[：:]\s*(.+)$/); return m ? raw(m[1]) : ''; };

// ── 六十四卦
const SAME = { 遯: '遁' };
const short = (name)=>(/为.$/.test(name) ? name.charAt(0) : name.slice(2));
// 「大有」「火天大有」→ { name:'火天大有', short:'大有', lines:自下而上六爻 };认不出 → null
export function guaOf(name){
	const n = `${name || ''}`.trim().replace(/^[䷀-䷿]\s*/, '').replace(/./g, (c)=>SAME[c] || c);
	const g = Gua64.find((x)=>x.name === n) || Gua64.find((x)=>short(x.name) === n);
	return g ? { name: g.name, short: short(g.name), lines: g.value } : null;
}
export const guaOfLines = (lines)=>{ const g = Gua64.find((x)=>x.value.join('') === lines.join('')); return g ? guaOf(g.name) : null; };
// 动第 n 爻 → 之卦
export const moved = (gua, n)=>(gua && n >= 1 && n <= 6 ? guaOfLines(gua.lines.map((v, i)=>(i === n - 1 ? 1 - v : v))) : null);
const YAO = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'];
// 卦画:一列一卦,自上爻排到初爻。只进版面,文字档里卦名已经写全。cols:[{ head, lines, move, tag? }]
export function guaFigure(cols, { span, notes } = {}){
	const l = cols.filter((c)=>c && c.lines);
	if(!l.length){ return null; }
	const rows = [5, 4, 3, 2, 1, 0].map((i)=>[YAO[i]].concat(l.map((c)=>yao(c.lines[i] === 1, c.move === i + 1 ? (c.lines[i] === 1 ? 'o' : 'x') : ''))).concat(notes ? [notes[i] || ''] : []));
	return onPaper(table(['爻'].concat(l.map((c)=>c.head)).concat(notes ? ['位'] : []), rows, { variant: 'matrix', ...(span ? { span } : {}) }));
}
