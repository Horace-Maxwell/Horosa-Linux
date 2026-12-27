// 六爻 · 导出文档。一爻一行:六神、伏神、本卦、旺衰、日月作用、变卦合成一张装卦表,爻线直接画在表里。
import { raw, gz, gzEl, stage, list, join, strong, yao, table, kvs, para, bullets, subhead, quote, quoteText, section, trimTable, isBlankCell, onPaper, inText } from '../cells';
import { splitItems } from '../snapshotDoc';
import { elementOf } from '../ganzhi';
import { textWidth } from '../renderText';
import { shortTime, solarCell } from '../castInfo';
import { infoHead, restSections } from './kit';

const QIN = ['父母', '兄弟', '子孙', '妻财', '官鬼'];
const NUM = '一二三四五';
// 日月对一爻的作用,快照里连写(「泄气刑」),按词拆开
const RI_YUE = ['临日建', '临月建', '入日墓', '入月墓', '比和', '得生', '受克', '泄气', '月破', '日冲', '合', '刑', '平'];
const splitTags = (s)=>{
	const out = [];
	let rest = `${s || ''}`;
	while(rest){
		const hit = RI_YUE.find((t)=>rest.indexOf(t) === 0);
		if(!hit){ out.push(rest); break; }
		out.push(hit); rest = rest.slice(hit.length);
	}
	return out.some((t)=>/^临/.test(t)) ? out.filter((t)=>t !== '比和') : out;   // 临日月就是同一支,「比和」不必再说
};
const statusTags = (v)=>{ const l = splitItems(v); return l.indexOf('入墓') >= 0 ? l.filter((t)=>t !== '墓') : l; };
// 爻题:初九、六二……上六
const lineName = (pos, yang)=>{ const n = yang ? '九' : '六'; return pos === 1 ? `初${n}` : (pos === 6 ? `上${n}` : `${n}${NUM[pos - 1]}`); };

// 「子水子孙世」→ 支、五行、六亲、世应
const parseName = (s)=>{ const m = `${s || ''}`.match(/^(.)(.)(父母|兄弟|子孙|妻财|官鬼)?(世|应)?/); return m ? { zhi: m[1], el: m[2], qin: m[3] || '', sy: m[4] || '' } : null; };
function readLines(snap){
	const sets = { ben: [] };
	let cur = sets.ben;
	snap.lines('六爻与动爻').forEach((l)=>{
		const h = l.match(/^(之卦|互卦|伏神卦|综卦|错卦)(?:\(.+?\))?逐爻/);
		if(h){ cur = []; sets[h[1]] = cur; return; }
		const m = l.match(/^第(\d)爻：(阳爻|阴爻)(（动）|（静）)?/);
		if(!m){ return; }
		cur[Number(m[1]) - 1] = { pos: Number(m[1]), yang: m[2] === '阳爻', move: m[3] === '（动）', god: (l.match(/六神:([^，]+)/) || [])[1] || '', ...(parseName((l.match(/爻名:([^，]+)/) || [])[1]) || {}) };
	});
	return sets;
}
// 本宫首卦、互卦……一爻写成一格:爻线、支五行、六亲、世应
const lineCell = (y)=>(y ? join([yao(y.yang), y.zhi ? gzEl(y.zhi, y.el) : '', y.qin, y.sy ? strong(y.sy) : ''], ' ') : '');

// 「火天大有  乾宫金」→ 卦名 · 宫
const guaCell = (v)=>{ const [name, gong] = `${v || ''}`.split(/\s{2,}/); return name ? join([name, gong ? gong.replace(/[木火土金水]$/, '') : ''], ' · ') : ''; };

// 卦爻辞:本卦、互卦、之卦各一份
function readTexts(snap){
	const out = [];
	let cur = null;
	snap.lines('卦辞与断语').forEach((l)=>{
		const h = l.match(/^(本卦|互卦|之卦)：(.+)$/);
		if(h){ cur = { who: h[1], title: h[2], lines: [] }; out.push(cur); return; }
		if(!cur){ return; }
		const m = l.match(/^(卦辞|彖曰|象曰)：(.*)$/);
		if(m){ cur[m[1]] = m[2]; return; }
		const y = l.match(/^第(\d)爻辞：(.*?)(?:；象曰：(.*))?$/);
		if(y){ cur.lines.push({ pos: Number(y[1]), text: y[2], xiang: y[3] || '' }); }
	});
	return out;
}
// 经文整句照登,不逐词译(日文只换字形)
const classic = (v)=>quoteText(v, { plain: true });
// 「初九，无交害匪咎。」→ 爻题与正文
const splitYao = (t)=>{ const m = `${t}`.match(/^([初上用]?[九六][二三四五]?)[，：]\s*(.+)$/); return m ? { k: m[1], v: m[2] } : { k: '', v: t }; };

// 一格大约占多宽(汉字约 10.7,爻线 46),只用来判断整张表放不放得下
const cellWidth = (c)=>{
	if(isBlankCell(c)){ return 0; }
	if(typeof c === 'string'){ return textWidth(c) * 5.35; }
	if(c.k === 'yao'){ return 46; }
	if(c.k === 'gzel'){ return textWidth(`${c.v}${c.el}`) * 5.35; }
	return Array.isArray(c.v) ? c.v.reduce((a, x)=>a + cellWidth(x) + 7, -7) : textWidth(`${c.v}`) * 5.35;
};
export function buildSixyaoDoc(snap, { level = 'curated' } = {}){
	const fullDoc = level === 'full';
	const sets = readLines(snap);
	const ben = sets.ben;
	if(ben.filter(Boolean).length !== 6){ return null; }
	const info = (k)=>snap.kv('起盘信息', k);
	const DU = '断卦结构';
	const du = (k)=>snap.kv(DU, k);
	const bian = sets['之卦'] || [];
	const moving = ben.filter((y)=>y.move);
	const nameAt = (p)=>(ben[p - 1] ? lineName(p, ben[p - 1].yang) : '');

	// ── 逐爻的各项
	const struct = snap.tables(DU).find((t)=>t.headers.indexOf('旺衰') >= 0);
	const rowOf = {};
	(struct ? struct.rows : []).forEach((r)=>{ const p = Number((`${r[0]}`.match(/\d/) || [])[0]); rowOf[p] = {}; struct.headers.forEach((h, i)=>{ rowOf[p][h] = r[i] === '—' ? '' : r[i]; }); });
	const at = (p, h)=>(rowOf[p] || {})[h] || '';
	const DJ = '断诀命中';
	const hits = snap.lines(DJ).map((l)=>{ const m = l.match(/^应期·/.test(l) ? /^(.+)：([^：]+)$/ : /^([^：]+?)：(.*)$/); return m ? { k: m[1], v: m[2] } : { k: l, v: '' }; });
	const hit = (k)=>(hits.find((x)=>x.k === k) || {}).v || '';
	const force = {};   // 爻位 → { gan, day, month }
	hit('日月生克').replace(/第(\d)爻(.)(.)(..)\[日:(.*?)·月:(.*?)\]/g, (a, p, gan, z, q, d, m)=>{ force[p] = { gan, day: splitTags(d), month: splitTags(m) }; return ''; });
	const byLine = (text, re)=>{ const o = {}; text.replace(re, (a, p, v)=>{ o[p] = v.split('·'); return ''; }); return o; };
	const shaEx = byLine(hit('扩展/月令神煞'), /第(\d)爻(?:\(.\))?:([^\s　]+)/g);
	const yueShen = byLine(hit('月建六神'), /第(\d)爻(?:\(.\))?:([^\s　]+)/g);
	const moveTable = snap.tables(DU).find((t)=>t.headers.indexOf('标记') >= 0 && t.headers.indexOf('变卦') >= 0);
	const change = {};
	(moveTable ? moveTable.rows : []).forEach((r)=>{ change[(`${r[0]}`.match(/\d/) || [])[0]] = r[3] && r[3] !== '—' ? r[3].split('·') : []; });
	// 一爻的干支五行:有纳甲天干就连着写「己未土」
	const zhiCell = (y)=>gzEl(`${(force[y.pos] || {}).gan || ''}${y.zhi}`, y.el);
	const fuOf = (p)=>{ const m = at(p, '伏神').match(/^伏(..)(.)(.)$/); return m ? { qin: m[1], zhi: m[2], el: m[3] } : null; };

	const down = [6, 5, 4, 3, 2, 1];
	const rows = down.map((p)=>{
		const y = ben[p - 1];
		const b = bian[p - 1];
		const fu = fuOf(p);
		const f = force[p] || {};
		const c = [
			nameAt(p), y.god || at(p, '六神'), fu ? join([gzEl(fu.zhi, fu.el), fu.qin], ' ') : '',
			yao(y.yang, y.move ? (y.yang ? 'o' : 'x') : ''), zhiCell(y), y.qin, y.sy ? strong(y.sy) : '',
			at(p, '旺衰'), list(f.month), list(f.day), list(statusTags(at(p, '状态')).map((t)=>(t === '死' || t === '胎' ? stage(t) : t))), list(splitItems(at(p, '神煞'))), list(yueShen[p]),
			b ? yao(b.yang) : '', b ? join([gzEl(b.zhi, b.el), b.qin, b.sy ? strong(b.sy) : ''], ' ') : '', list(change[p]),
		];
		return y.move ? c.map((x)=>(isBlankCell(x) ? x : strong(x))) : c;
	});
	const HEAD = ['爻', '六神', '伏神', '本卦', '纳甲', '六亲', '世应', '旺衰', '月建作用', '日辰作用', '状态', '神煞', '月建六神', '变卦', '变卦纳甲', '变化'];
	const guaLine = (k)=>snap.kv('卦象', k);
	const benName = guaLine('本卦').split(/\s{2,}/)[0];
	const bianName = moving.length ? guaLine('之卦(变卦)').split(/\s{2,}/)[0] : '';
	const all = table(HEAD, rows);
	const cut = (names)=>trimTable({ ...all, headers: names, rows: all.rows.map((r)=>names.map((h)=>r[HEAD.indexOf(h)])) });
	// 表上一行:左边是本卦,右边是变卦
	const named = (t)=>{ const n = t.headers.indexOf('变卦'); return n < 0 ? { ...t, span: '12' } : { ...t, span: '12', groups: [{ n, t: benName }, { n: t.headers.length - n, t: bianName }] }; };
	const main = named(trimTable(all));
	// 列多得一行放不下时(古法派逐爻标伏神、月建六神;英文版词长),分成「爻与变」「旺衰神煞」两张
	const FORCE = ['旺衰', '月建作用', '日辰作用', '状态', '神煞', '月建六神'];
	const two = [named(cut(HEAD.filter((h)=>FORCE.indexOf(h) < 0))), { ...cut(['爻'].concat(FORCE)), span: '12' }];
	const wide = main.headers.reduce((a, h, i)=>a + 8 + Math.max(textWidth(h) * 4.8, ...main.rows.map((r)=>cellWidth(r[i]))), 0) > 706;
	const zhuang = section('zhuanggua', 'chart', '装卦', wide ? [{ ...inText(main), en: two.map(inText) }].concat(two.map(onPaper)) : { ...main, en: two }, { from: ['卦象', '六爻与动爻', DU, DJ] });

	// ── 用神、世应、间爻
	const whoAt = (target, pos)=>pos.map((p)=>{ const y = ben[p - 1]; return y ? list([join([nameAt(p), zhiCell(y)], ' '), target === y.qin ? '' : y.qin, at(p, '旺衰'), y.move ? '动' : '']) : ''; });
	const godCell = (v)=>{
		const m = `${v || ''}`.match(/^(..?)\((.+)\)$/);
		if(!m){ return v; }
		const name = { 世: '世爻', 应: '应爻' }[m[1]] || m[1];
		if(m[2] === '不上卦'){
			const p = down.filter((x)=>(fuOf(x) || {}).qin === m[1]);
			return join([name, '不上卦', p.length ? join(['伏于', list(p.map((x)=>join([nameAt(x), gzEl(fuOf(x).zhi, fuOf(x).el)], ' ')))], ' ') : ''], ' · ');
		}
		return join([name, list(whoAt(m[1], (m[2].match(/\d/g) || []).map(Number)), '；')], ' · ');
	};
	const askLine = snap.lines(DU).find((l)=>/^占测：/.test(l)) || '';
	const ask = (askLine.match(/^占测：(.*?)(?:　|$)/) || [])[1] || '';
	const godLine = snap.lines(DU).find((l)=>/^原神：/.test(l)) || '';
	const godText = (k)=>(godLine.match(new RegExp(`${k}：([^　]+)`)) || [])[1] || '';
	const sy = hit('世应关系').match(/^世(\d)\(...\)(.*?)应(\d)\(...\)(·世应俱空)?(?:·(.+))?$/);
	const jian = hit('间爻');
	const jianCells = [];
	jian.replace(/第(\d)爻..(?:.)(?:.)?(?:\[(.*?)\])?(?=[、(])/g, (a, p, tags)=>{ jianCells.push(join([nameAt(Number(p)), list(`${tags || ''}`.split('·').filter((t)=>/[世应]/.test(t)))], ' ')); return ''; });
	const dong = hit('动态').match(/^(.+?)\((\d)爻动\)(?:·(.+))?$/);
	const shen = hit('世身').match(/^第(\d)爻 /);
	const guaBian = hit('卦变').match(/^(.+?)→(.+?)·(.+)$/);
	const body = du('卦身').match(/^(.)\((.+)\)$/);
	const god = section('yongshen', 'chart', '用神与世应', kvs([
		{ k: '占测', v: /·手选$/.test(ask) ? join([ask.replace(/·手选$/, ''), '手选用神'], ' · ') : ask },
		{ k: '用神', v: godCell((askLine.match(/用神：(.+)$/) || [])[1]) },
		{ k: '次用神', v: godCell(du('次用神')) },
		{ k: '原神', v: godCell(godText('原神')) }, { k: '忌神', v: godCell(godText('忌神')) }, { k: '仇神', v: godCell(godText('仇神')) },
		{ k: '取用说明', v: du('取用说明') },
		{ k: '世应', v: sy ? join([join(['世', nameAt(Number(sy[1]))], ' '), join(['应', nameAt(Number(sy[3]))], ' '), sy[2].replace(/^—$/, ''), sy[4] ? '世应俱空' : ''], ' · ') : '', hint: sy ? sy[5] : '' },
		{ k: '间爻', v: list(jianCells, '；'), hint: /发动：/.test(jian) ? '间爻发动：事多阻隔' : '' },
		{ k: '动态', v: dong ? dong[1] : '', hint: dong ? dong[3] : '' },
		{ k: '卦象', v: du('卦象').replace('(卦变)', '') ? list(du('卦象').replace('(卦变)', '').split('→'), ' → ') : '' },
		{ k: '卦变', v: guaBian ? guaBian[3] : '' },
		{ k: '成局', v: list(du('成局').split('、').map((x)=>{ const m = x.match(/^(三合|三会|.+?)([子丑寅卯辰巳午未申酉戌亥]{2,3})(.)(\(有动\))?$/); return m ? join([m[1], gzEl(m[2], m[3]), m[4] ? '有动爻' : ''], ' ') : x; })) },
		{ k: '卦身', v: body ? join([gz(body[1]), body[2]], ' · ') : du('卦身') },
		{ k: '世身', v: shen ? join(whoAt('', [Number(shen[1])]), '') : '' },
	]), { from: [DU, DJ] });

	// ── 断诀:命中的条目;精选档再配上持世、发动的诀
	const lines2 = (v)=>list((`${v}`.match(/第(\d)爻/g) || []).map((x)=>nameAt(Number(x.charAt(1)))));
	const verdict = [];
	// 同名的几条(飞伏逐爻各一条)并成一项;各带说明的分开列
	const add = (k, v, hint)=>{ const h = verdict.find((x)=>x.k === k && !x.hint); if(h && !hint){ h.v = list((h.all = h.all || [h.v]).concat([v]), '；'); h.all.push(v); }else{ verdict.push({ k, v, hint: hint || '' }); } };
	const DONE = ['三层环境', '日月生克', '扩展/月令神煞', '月建六神', '世应关系', '卦变', '动态', '间爻', '世身'];
	const env = hit('三层环境').match(/太岁(.)\(岁破(.)\)　月建(.)\(月破(.)\)　日建(.)\(日破(.)\)/);
	const po = env ? [['太岁', 1, '岁破'], ['月建', 3, '月破'], ['日建', 5, '日破']].filter(([, i])=>env[i] !== '—').map(([k, i, b])=>join([join([k, gz(env[i])], ' '), join([b, gz(env[i + 1])], ' ')], ' · ')) : [];
	hits.forEach(({ k, v })=>{
		if(DONE.indexOf(k) >= 0 || /^应期·/.test(k)){ return; }
		const wx = v.match(/^(.+?)\((.)\)$/);
		if(k === '日辰纳音' && wx){ add(k, wx[1]); return; }
		if(k === '承刚'){ add(k, lines2(v), '阴居阳下'); return; }
		if(k === '余气强'){ add(k, lines2(v), '月建余气助之'); return; }
		if(k === '暗动' || k === '日破冲散'){ add(k, lines2(v)); return; }
		const nw = k.match(/^新派量化\((.+)\)$/);
		if(nw){ const m = v.match(/^(-?[\d.]+)分→(.)$/); add(nw[1] === '世' ? '世爻量化' : '用神量化', m ? join([m[2], `${m[1]} 分`], ' · ') : v); return; }
		if(/^金锁八要素/.test(k)){ add('金锁八要素（世爻）', /^命中/.test(v) ? list(v.replace(/^命中 /, '').split('·')) : v); return; }
		const p1 = v.match(/^第(\d)爻(.*)$/);
		if(k === '泄气' && p1){ add(k, join([nameAt(Number(p1[1])), p1[2]], ' ')); return; }
		if(k === '飞伏' && p1){ const m = p1[2].match(/^(.+?)(?:\((伏可用|伏难出)\))?$/); add(k, join([join([nameAt(Number(p1[1])), m[1]], ' '), m[2] === '伏难出' ? m[2] : ''], ' · ')); return; }
		if(k === '绝处逢生' && p1){ const m = p1[2].match(/^(..)\(动爻(.+?)生之\)$/); add(k, m ? join([nameAt(Number(p1[1])), m[1], join(['得', list(m[2].split('/').map((x)=>nameAt(Number(x)))), '发动相生'], ' ')], ' ') : v); return; }
		if(k === '合处逢冲' && p1){ const m = p1[2].match(/^(..)被日(冲|害)$/); add(k, m ? join([nameAt(Number(p1[1])), m[1], `被日辰${m[2]}`], ' ') : v); return; }
		if(k === '碎金赋'){ const m = v.match(/^(.+?)\(第(\d)爻(..)\)(?:——(.+))?$/); add(k, m ? join([m[1], join([nameAt(Number(m[2])), m[3]], ' ')], ' · ') : v, m ? m[4] : ''); return; }
		if(k === '随鬼入墓'){ const kinds = v.replace(/·杀墓$/, ''); add(k, list(kinds.split('、').map((x)=>{ const m = x.match(/^(.+?)\(第(\d)爻\)$/); return m ? join([m[1], nameAt(Number(m[2]))], ' ') : x; })), /·杀墓$/.test(v) ? '杀墓' : ''); return; }
		// 快照里有的条目把名目写了两遍:「助鬼伤身：助鬼伤身：财动…」
		if(v){ add(k, v.indexOf(`${k}：`) === 0 ? v.slice(k.length + 1) : v); }else{ add('成例', k); }
	});
	const REF = '判语库·参考诀表';
	const ref = snap.lines(REF);
	const refOf = (k)=>{ const l = ref.find((x)=>x.indexOf(`${k}：`) === 0); return l ? l.slice(k.length + 1) : ''; };
	const shi = ben.find((y)=>y.sy === '世');
	const active = new Set([shi ? `${shi.qin}持世` : ''].concat(moving.map((y)=>`${y.qin}动`), moving.map((y)=>`${y.god}动`)).filter(Boolean));
	if(!fullDoc){ active.forEach((k)=>{ const v = refOf(k); if(v){ add(k, list(v.split('　'))); } }); }
	const judge = section('duanjue', 'pattern', '断诀', kvs([{ k: '岁月日', v: list(po, '；') }].concat(verdict)), { from: fullDoc ? [DJ] : [DJ, REF] });

	const when = hits.filter((x)=>/^应期·/.test(x.k)).map(({ k, v })=>{
		const m = v.match(/^(.+?)\[(.+?)\]$/);
		return [k.slice(3), m ? list(m[1].split('/').map((z)=>gz(z, elementOf(z)))) : v, m ? m[2] : ''];
	});
	const effects = {};
	du('盲派作用').replace(/第(\d)爻→第(\d)爻\(.*?\)([^、]+)/g, (a, f, t, r)=>{ (effects[f] = effects[f] || []).push(join([list(r.split(''), '/'), nameAt(Number(t))], ' ')); return ''; });
	const blind = section('mangpai', 'pattern', '变爻作用他爻', table(['变爻', '作用'], Object.keys(effects).map((f)=>[nameAt(Number(f)), list(effects[f])])), { from: [DU] });
	const timing = section('yingqi', 'pattern', '应期', table(['条件', '应于', '看'], when), { from: [DJ] });

	// ── 卦辞与动爻爻辞(第一页),全文在后
	const texts = readTexts(snap);
	const t0 = texts.find((t)=>t.who === '本卦');
	const t1 = moving.length ? texts.find((t)=>t.who === '之卦') : null;
	const yaoOf = (t, p)=>{ const y = t && t.lines.find((x)=>x.pos === p); return y ? { ...splitYao(y.text), xiang: y.xiang } : null; };
	const says = [];
	if(t0){
		says.push({ k: '卦辞', v: classic(t0['卦辞']) });
		if(!moving.length || !fullDoc){ says.push({ k: '彖', v: classic(moving.length ? '' : t0['彖曰']) }, { k: '大象', v: classic(t0['象曰']) }); }
		moving.forEach((y)=>{ const x = yaoOf(t0, y.pos); if(x){ says.push({ k: x.k || nameAt(y.pos), v: strong(classic(x.v)) }, { k: '小象', v: classic(x.xiang) }); } });
		const use = t0.lines.find((x)=>x.pos === 7);
		if(use && moving.length === 6){ says.push({ k: splitYao(use.text).k, v: strong(classic(splitYao(use.text).v)) }); }
		if(t1){ says.push({ k: '变卦卦辞', v: classic(t1['卦辞']) }); }
	}
	const saying = section('guaci', 'pattern', moving.length ? '卦辞与动爻爻辞' : '卦辞', kvs(says), { from: ['卦辞与断语'] });

	// ── 完整档
	const REL = ['互卦', '伏神卦', '综卦', '错卦'].filter((k)=>(sets[k] || []).filter(Boolean).length === 6);
	const relName = { 互卦: guaLine('互卦'), 综卦: guaLine('综卦(上下颠倒)'), 错卦: guaLine('错卦(阴阳全变)'), 伏神卦: '' };
	const names = down.map((p)=>`${p === 1 ? '初' : (p === 6 ? '上' : NUM[p - 1])}爻`);
	const title = (k)=>join([k, guaCell(relName[k]) || '本宫首卦'], ' · ');
	const related = section('guanlian', 'detail', '互、伏、综、错', [
		REL.length ? inText(table(['爻'].concat(REL.map(title)), down.map((p, i)=>[names[i]].concat(REL.map((k)=>lineCell(sets[k][p - 1])))))) : null,
		// 版面上一卦占两列:爻线、纳甲
		REL.length ? onPaper(table(['爻'].concat(...REL.map(()=>['', ''])), down.map((p, i)=>[names[i]].concat(...REL.map((k)=>{ const y = sets[k][p - 1]; return [yao(y.yang), join(lineCell(y).v.slice(1), ' ')]; }))), { span: '12', groups: [{ n: 1, t: '' }].concat(REL.map((k)=>({ n: 2, t: title(k) }))) })) : null,
		REL.length < 3 ? kvs(['互卦', '综卦', '错卦'].filter((k)=>REL.indexOf(k) < 0).map((k)=>({ k, v: guaCell(relName[k]) }))) : null,
	], { level: 'full', from: ['卦象', '六爻与动爻'] });

	const monthly = section('yuelingsha', 'detail', '月令神煞', table(['爻', '神煞'], down.filter((p)=>shaEx[p]).map((p)=>[nameAt(p), list(shaEx[p])])), { level: 'full', from: [DJ] });
	const MH = ['梅花体用', '梅花断语', '梅花应期'];
	const onMei = snap.kv(MH[0], '当前盘式') === '梅花';
	const mei = buildMei(snap, MH, onMei);

	const sources = [];
	texts.forEach((t)=>{
		const w = t.title.replace(/，/, ' ').split(/\s+/);   // 第14卦 大有 火天大有 离上乾下:短名与全名留全名
		sources.push(subhead(join([t.who].concat(w.length === 4 ? [w[0], w[2], w[3]] : w), ' · ')));
		sources.push(quote([t['卦辞'] ? `卦辞：${t['卦辞']}` : '', t['彖曰'] ? `彖曰：${t['彖曰']}` : '', t['象曰'] ? `象曰：${t['象曰']}` : ''].concat(t.lines.map((y)=>`${y.text}${y.xiang ? `象曰：${y.xiang}` : ''}`)).filter(Boolean), { plain: true }));
	});
	const texted = section('guacibu', 'source', '卦爻辞全文', sources, { level: 'full', from: ['卦辞与断语'] });

	return {
		key: 'sixyao', tech: '六爻', title: '六爻', termNotes: true, ownChart: true,
		head: sixyaoHead(snap, info, du, benName, bianName),
		sections: [zhuang, god, saying, judge, blind, timing, sky(snap, ask), ...(onMei ? mei : []), related, ...(onMei ? [] : mei), monthly, oldWays(snap, nameAt), zhanlei(snap), reference(ref, active), texted, terms(main, !!jian)]
			.concat(restSections(snap, ['起盘信息', '卦象', '六爻与动爻', DU, '卦辞与断语', REF, DJ, '占类断语'].concat(MH))).filter(Boolean),
	};
}

function sixyaoHead(snap, info, du, benName, bianName){
	const cast = info('起卦时间');
	const gzs = info('干支').match(/^年(..) 月(..) 日(..) 时(..)$/);
	const kong = info('旬空').match(/^月空(..) 日空(..)$/);
	const head = infoHead(snap, {
		when: ['日期'], skip: ['起卦时间', '干支', '旬空', '求测人性别'],
	});
	const date = info('日期');
	const t = cast.replace(/\s*..时$/, '');
	const add = (k, v)=>{ if(!isBlankCell(v)){ head.push({ k, v }); } };
	const gx = `${du('卦序')}`.match(/^(.宫)·(.+?)\(/);
	const mark = (`${du('变卦')}`.match(/\((卦[伏反]吟)\)/) || [])[1] || '';
	const gong = (k)=>(`${snap.kv('卦象', k)}`.split(/\s{2,}/)[1] || '').replace(/[木火土金水]$/, '');
	add('本卦', join([benName, gx ? gx[1] : gong('本卦'), gx ? gx[2] : ''], ' · '));
	add('变卦', bianName ? join([bianName, gong('之卦(变卦)'), mark], ' · ') : '无动爻');
	if(t && shortTime(t) !== shortTime(date)){ add('真太阳时', solarCell(t, date)); }
	add('四柱', gzs ? join(['年', '月', '日', '时'].map((u, i)=>({ k: 'gzu', v: gzs[i + 1], u })), ' ') : info('干支'));
	add('日空', kong ? gz(kong[2]) : '');
	add('月空', kong ? gz(kong[1]) : '');
	add('性别', info('求测人性别'));
	add('流派', du('流派'));
	return head;
}

// 梅花:同一卦的另一种看法。页面用梅花盘式起的,排在前面并进精选
function buildMei(snap, MH, on){
	const opt = (from)=>({ from: [from], ...(on ? {} : { level: 'full' }) });
	const part = on ? 'chart' : 'detail';
	const k1 = (k)=>snap.kv(MH[0], k);
	const t = snap.table(MH[0]);
	const el = (x)=>{ const m = `${x}`.match(/^(.)([木火土金水])$/); return m ? { k: 'text', v: x, el: m[2] } : x; };
	const pair = (v)=>{ const m = `${v}`.match(/上(..)，下(..)(?:（(.+?)）)?/); return m ? join([`上${m[1].charAt(0)}下${m[2].charAt(0)}`, m[3]], ' · ') : v; };
	const named = (v)=>{ const [a, ...b] = `${v}`.split('；'); const m = a.match(/^(.+?)（(.+)）$/); return m ? join([m[1], pair(m[2]), b.join('；')], ' · ') : v; };
	const ti = k1('体卦').split('，');
	const dang = snap.lines(MH[0]).find((l)=>/^体党 /.test(l)) || '';
	const dm = dang.match(/^体党 (\d+)，用党 (\d+)(?:：(.+))?$/);
	const xiang = k1('变象').match(/^(.+?变.)，(.+?)（(.+)）$/);
	const a = section('meihua', part, '梅花体用', [
		t ? table(t.headers, t.rows.map((r)=>r.map((c, i)=>(i === 1 ? el(c) : c)))) : null,
		kvs([
			{ k: '体卦', v: ti[0] ? list([el(ti[0])].concat(ti.slice(1))) : '' }, { k: '本卦', v: named(k1('本卦')) }, { k: '互卦', v: pair(k1('互卦')) }, { k: '变卦', v: named(k1('变卦')) },
			{ k: '体用之党', v: dm ? `体党 ${dm[1]}，用党 ${dm[2]}` : dang, hint: dm ? dm[3] : '' }, { k: '起法', v: k1('起法') }, { k: '动爻', v: k1('动爻').replace(/（.*$/, ''), hint: (k1('动爻').match(/（(.+)）$/) || [])[1] || '' },
			{ k: '变象', v: xiang ? quoteText(`${xiang[1]}，${xiang[2]}`) : k1('变象'), hint: xiang ? xiang[3] : '' },
		]),
	], opt(MH[0]));
	// 断语:先结论,再逐句,最后是引文
	const say = snap.lines(MH[1]);
	const items = [];
	const free = [];
	const general = [];
	say.forEach((l)=>{
		const m = l.match(/^(问.+?，别书|[^：，。]{1,20})：(.+)$/);
		if(!m){ free.push(l); return; }
		if(/通则$/.test(m[1])){ general.push(m[2]); return; }
		const src = m[2].match(/^(.+?)（((?:卷|《).+?)）$/);
		const isBook = src || /^(生体|克体)的|^看.卦/.test(m[1]);
		if(m[1] === '动爻爻辞'){ const n = m[2].match(/^(.+?)(?:（(.+)）)?$/); items.push({ k: m[1], v: quoteText(n[1]), hint: n[2] || '' }); return; }
		if(m[1] === '结论'){ items.push({ k: m[1], v: strong(m[2]) }); return; }
		items.push({ k: m[1].replace(/（.+）$/, '').replace('，别书', ''), v: isBook ? quoteText(src ? src[1] : m[2]) : m[2], hint: src ? src[2] : '' });
	});
	const b = section('meihuaduan', part, '梅花断语', [
		kvs([items.find((x)=>x.k === '结论')]), bullets(free.map((l)=>(/^(眼前|中间|末后|体卦)/.test(l) ? l : quoteText(l)))),
		kvs(items.filter((x)=>x.k !== '结论').concat(general.length ? [{ k: '通则', v: quoteText(general.join('')) }] : [])),
	], opt(MH[1]));
	const c = section('meihuaying', part, '梅花应期', kvs(snap.lines(MH[2]).map((l)=>{
		const m = l.match(/^(全卦之数|成卦之数) (\d+)：(.+?)(?:；(.+))?$/);
		if(m){ return { k: m[1], v: join([raw(m[2]), m[3]], ' = '), hint: m[4] || '' }; }
		const x = l.match(/^(转好|有阻)：(.+)$/);
		const z = l.match(/^既有生又有克，中间有阻：(.+)$/);
		return x ? { k: x[1], v: x[2] } : (z ? { k: '中间有阻', v: list(z[1].split('，')) } : { k: '说明', v: l });
	})), opt(MH[2]));
	return [a, b, c];
}

const ZL = '占类断语';
// 天时古法:一家一行一条。问天气时进精选
function sky(snap, ask){
	const rows = [];
	snap.lines(ZL).forEach((l)=>{
		const m = l.match(/^天时·([^：:]+)：(.+)$/);
		if(!m){ return; }
		const x = m[2].match(/^(.+?)\(((?:[^()]|\([^()]*\))*)\)$/);
		rows.push([m[1], x ? x[1] : m[2], x ? x[2] : '']);
	});
	return section('tianshi', 'pattern', '天时诸家', [
		table(['出处', '断语', '依据'], rows),
		rows.length ? para('各家自成体系，彼此有冲突，不可合成一个结论。') : null,
	], { from: [ZL], ...(/^天气/.test(ask) ? {} : { level: 'full' }) });
}
// 古法:三限、过去未来逐爻一行,其余逐项
function oldWays(snap, nameAt){
	const get = (re)=>snap.lines(ZL).map((l)=>l.match(re)).filter(Boolean)[0];
	const rows = {};
	const row = (p)=>(rows[p] = rows[p] || { limit: '', phase: '' });
	const san = get(/^三限荣枯：(.+)$/);
	if(san){ san[1].replace(/(内|外)\([^)]*\)·第(\d)爻(?:.)(?:.)(?:..)管(\d+)-(\d+)年(·动)?/g, (a, side, p, x, y)=>{ row(p).limit = join([`${side}卦`, `第 ${x}–${y} 年`], ' '); return ''; }); }
	const past = get(/^过去未来\(.*?\)：(.+)$/);
	if(past){ past[1].replace(/(\d)爻(过去|当位|未来)/g, (a, p, v)=>{ row(p).phase = v; return ''; }); }
	const six = get(/^十六变：第(\d+)变·(.+?)(?:\((.+)\))?$/);
	const lift = get(/^升降\((.+?)\)：(.+)$/);
	const fu = get(/^直符四建：(.+)$/);
	const born = get(/^卦生：(.+)$/);
	const jie = get(/^八节卦气\((.+?)\)：(.+?)(?:；内卦气=(.+))?$/);
	const spots = (v)=>list((`${v}`.match(/\d/g) || []).map((x)=>nameAt(Number(x))));
	return section('gufa', 'detail', '古法', [
		trimTable(table(['爻', '三限', '过去未来'], [6, 5, 4, 3, 2, 1].filter((p)=>rows[p]).map((p)=>[nameAt(p), rows[p].limit, rows[p].phase]))),
		kvs([
			{ k: '十六变', v: six ? join([{ k: 'nth', v: six[1], u: '变' }, six[2]], ' · ') : '', hint: six ? six[3] : '' },
			{ k: '升降', v: lift ? list(lift[2].split('；').map((x)=>{ const m = x.match(/^(升阴|降阳|升阳|降阴)=第(\d)爻\((.)\)(?:·(.+))?$/); return m ? join([m[1], nameAt(Number(m[2])), gz(m[3]), m[4]], ' ') : x; }), '；') : '', hint: lift ? lift[1] : '' },
			{ k: '直符四建', v: fu ? list(fu[1].split('；').map((x)=>{ const m = x.match(/^(.建)(..)\((.)(.)\)(?:临第(.+)爻|不上卦)$/); return m ? join([join([m[1], m[2]], ' '), gzEl(m[3], m[4]), m[5] ? spots(m[5]) : '不上卦'], ' ') : x; }), '；') : '' },
			{ k: '卦生', v: born ? born[1] : '' },
			{ k: '八节卦气', v: jie ? list(jie[2].split(/\s+/).map((x)=>join([`${x.charAt(0)}卦`, x.slice(1)], ' '))) : '', hint: jie ? jie[1] : '' },
			{ k: '内卦气', v: jie && jie[3] ? list(jie[3].replace(/\)$/, '').split('(')) : '' },
		]),
	], { level: 'full', from: [ZL] });
}
// 占例与占类断语。断语只收有内容的行:门目名、「初爻」这类空题与录入说明不列;旧快照截在第 70 字的,收到最后一句完整的话
const GU_FA = /^(十六变|升降\(|卦生|直符四建|三限荣枯|八节卦气|过去未来|天时)/;
const whole = (s)=>{ if(s.length < 69 || s.length > 70 || /[。！？）)]$/.test(s)){ return s; } const at = s.lastIndexOf('。'); const t = at > 10 ? s.slice(0, at + 1) : `${s}……`; return /^（/.test(t) && !/）$/.test(t) ? `${t}）` : t; };
function zhanlei(snap){
	const facts = [];
	const groups = [];
	snap.lines(ZL).forEach((l)=>{
		const d = l.match(/^断语·([^·：]+)·([^：]*)：(.+)$/);
		if(d){
			const s = d[3].trim();
			if(s.length < 6 || s.indexOf(d[2]) === 0 && s.length <= d[2].length + 4 || /录入/.test(s)){ return; }
			const name = `${d[1]}·${d[2]}`;
			let g = groups.find((x)=>x.name === name);
			if(!g){ g = { name, men: d[1], who: d[2], lines: [] }; groups.push(g); }
			g.lines.push(whole(s)); return;
		}
		if(GU_FA.test(l)){ return; }
		const m = l.match(/^([^：]{1,20})：(.+)$/);
		facts.push(m ? { k: m[1], v: m[2] } : { k: '说明', v: l });
	});
	return section('zhanlei', 'source', '占例与断语', [
		kvs(facts),
		...[].concat(...groups.map((g)=>[subhead(join([g.men, g.who], ' · ')), quote(g.lines)])),
	], { level: 'full', from: [ZL] });
}

// 参考诀表:本卦用得上的几行标出来
function reference(ref, active){
	const parts = {};
	let cur = '';
	ref.forEach((l)=>{ const m = l.match(/^◆\s*(.+?)(?:\(.+\))?$/); if(m){ cur = m[1]; parts[cur] = []; }else if(cur){ parts[cur].push(l.split('：')); } });
	const rowsOf = (k)=>parts[k] || [];
	const on = (hit, cells)=>(hit ? cells.map(strong) : cells);
	const hold = {}; rowsOf('诸爻持世诀').forEach(([k, ...v])=>{ hold[k.slice(0, 2)] = v.join('：'); });
	const move = {}; rowsOf('六亲发动诀').forEach(([k, ...v])=>{ move[k.slice(0, 2)] = v.join('：').split('　'); });
	return section('cankao', 'source', '参考诀', [
		subhead('六亲持世与发动'),
		table(['六亲', '持世', '发动'], QIN.filter((q)=>hold[q] || move[q]).map((q)=>[active.has(`${q}持世`) || active.has(`${q}动`) ? strong(q) : q, active.has(`${q}持世`) ? strong(hold[q]) : hold[q], active.has(`${q}动`) ? strong(list(move[q])) : list(move[q])])),
		subhead('六神发动'),
		table(['六神', '发动主'], rowsOf('六神发动歌').map(([k, ...v])=>on(active.has(k), [k.replace(/动$/, ''), v.join('：')]))),
		subhead('爻位象'),
		table(['爻', '身', '宅', '人事'], rowsOf('爻位象').map(([k, ...v])=>[k].concat(v.join('：').split('｜')))),
		subhead('占类取用'),
		table(['占类', '用神', '吉', '凶'], rowsOf('常见占类断法纲要').map(([k, ...v])=>{ const m = v.join('：').match(/^用神(.+?)；吉：(.*?)；凶：(.*)$/); return m ? [k, m[1], m[2], m[3]] : [k, v.join('：'), '', '']; })),
	], { level: 'full', from: ['判语库·参考诀表'] });
}

function terms(main, betweens){
	const has = (h)=>main.headers.indexOf(h) >= 0;
	return section('ciyi', 'glossary', '词义', kvs([
		{ k: '世应', v: '世是问卦的人，应是对方或所问的事。' },
		betweens ? { k: '间爻', v: '世应之间的爻，看中介、媒人、第三方。' } : null,
		has('月建作用') ? { k: '月建、日辰作用', v: '占卜当月、当日的地支对这一爻的作用；「平」是没有生克冲合。' } : null,
		has('旺衰') ? { k: '旺衰', v: '以月令五行为准：旺＞相＞休＞囚＞死。' } : null,
		has('状态') ? { k: '状态', v: '旬空、月破、入墓、暗动，以及该爻五行在日支的十二长生。' } : null,
		{ k: '六亲', v: '以本卦所在宫的五行为我；变卦、互卦也按本卦的宫取。' },
	]), { from: ['断卦结构', '六爻与动爻'] });
}
