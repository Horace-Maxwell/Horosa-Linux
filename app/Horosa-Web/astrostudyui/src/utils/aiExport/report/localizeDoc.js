// 导出文档 → 某一种界面语言。逐格译:文字整段交给翻译器,干支 / 星座度数 / 并列项按各语言的写法拼。
// 译完每格是 { t, el?, strong?, mute?, quote? },各格式的排版只读 t。
import { expandZh, wideParens } from './zhText';
import { elementOf, pinyinOf } from './ganzhi';
import { worthOriginal } from './craftTerms';
import { reportTerm } from './terms';

const EL_EN = { 木: 'Wood', 火: 'Fire', 土: 'Earth', 金: 'Metal', 水: 'Water' };
const UNIT_EN = { 年: 'year', 月: 'month', 日: 'day', 时: 'hour' };
const SEP_EN = { '：': ': ', '、': ', ', '，': ', ', '；': '; ' };
const KANA = /[\u3041-\u30fa]/;
// 夹着没译的白话:只换了字形的半截话。「精神的資質」这类日文词里也有「的」,一段里假名占到三成就是整句译好的
const HALF_WORDS = /其実|[一-鿿]的[一-鿿「]|[一-鿿]了[，、。]|毎一/;
const kanaShare = (o)=>(`${o}`.match(/[\u3041-\u30fa]/g) || []).length / Math.max(1, `${o}`.length);
const HALF_JA = { test: (o)=>HALF_WORDS.test(o) && kanaShare(o) < 0.3 };
const HAN = /[㐀-鿿豈-﫿]/;
const SHORT_TERM = /^[㐀-鿿]{1,6}$/;
// 星期、方位、生肖、吉凶、宜忌、农历日期、是否:日常用词,英文里不必附原文
const PLAIN_WORD = /^(?:[周週](?:[一二三四五六日])|星期[一二三四五六日]|[东南西北]{1,2}|东北|东南|西北|西南|中央|[鼠牛虎兔龙蛇马羊猴鸡狗猪]|[大小中]?[吉凶]|平|宜|忌|是|否|有|无|男|女|闰?[正一二三四五六七八九十冬腊]{1,2}月|(?:初[一二三四五六七八九十]|[十廿][一二三四五六七八九]|二十|三十)|春|夏|秋|冬|今[天日年]|本[年月日])$/;

export { pinyinOf };

// tr(text, pages) 译一段文字,pages = 这一节另外先查的词表;classic(text) 古籍原文(只换字形,英文照登)
// 十二长生里与旺衰、胎元同字的两位
const ABBR_ZH = { 太阳: '日', 月亮: '月', 水星: '水', 金星: '金', 火星: '火', 木星: '木', 土星: '土', 天王星: '天', 海王星: '海', 冥王星: '冥', 北交: '北', 南交: '南', 上升: '升', 中天: '顶', 福点: '福' };
const ABBR_JA = { 上升: '昇', 中天: '天頂', 天王星: '天', 海王星: '海' };
const ABBR_EN = { 太阳: 'Sun', 月亮: 'Mon', 水星: 'Mer', 金星: 'Ven', 火星: 'Mar', 木星: 'Jup', 土星: 'Sat', 天王星: 'Ura', 海王星: 'Nep', 冥王星: 'Plu', 北交: 'NN', 南交: 'SN', 上升: 'Asc', 中天: 'MC', 福点: 'PoF' };
const STAGE_EN = { 死: 'Si (Death)', 胎: 'Tai (Conception)' };
export function localizeDoc(doc, { lang, tr, classic }){
	const en = lang === 'en';
	const ja = lang === 'ja';
	const comma = en ? ', ' : '、';
	const semi = en ? '; ' : '；';
	// 译出来了没有:英文不许还剩汉字;日文长句要有假名(只换了字形的不算),「注：」这类短的照原样就行
	const done = (src, o)=>(en ? o !== src && !HAN.test(o) : (KANA.test(o) && !HALF_JA.test(o)) || `${src}`.length < 8);
	// 度号与「**」译完再收拾:译文是按原文整句收的,先改就查不到了
	const tidy = (s)=>s.replace(/˚/g, '°').replace(/\*\*(.+?)\*\*/g, '$1');
	const deg = en ? tidy : (ja ? (s)=>wideParens(tidy(s)).replace(/“/g, '「').replace(/”/g, '」') : (s)=>wideParens(tidy(s)));
	let pages = '';   // 注释段的译文收在另一处,逐节告诉翻译器先去哪里找
	const T = (s)=>{
		const v = `${s === undefined || s === null ? '' : s}`;
		if(!v || !HAN.test(v)){ return deg(v); }
		const z = ja && v.match(/^([子丑寅卯辰巳午未申酉戌亥])——(.+?)。?$/);   // 支名加象,日文词表只收后半句
		if(z){ return `${z[1]}——${T(z[2]).replace(/。?$/, '。')}`; }
		const look1 = (x)=>{ const own = reportTerm(doc.key, lang, x, T); return deg(own === null ? tr(en || ja ? x : expandZh(doc.key, x, lang), pages) : own); };
		// 取数时度号统一成了「˚」,译文多按「°」收:前一种查不到就换后一种再查
		const look = (x)=>{ const a = look1(x); if((!en && !ja) || !/˚/.test(x) || done(x, a)){ return a; } const b = look1(x.replace(/˚/g, '°')); return done(x, b) ? b : a; };
		const o = look(v);
		// 带「**」的一句,有的连记号一起收、有的只收正文:前一种查不到再查后一种
		const bare = v.replace(/\*\*(.+?)\*\*/g, '$1');
		if(bare === v || (!en && !ja) || done(v, o)){ return o; }
		const o2 = look(bare);
		// 日文里整句只换字形的,也以不带记号的整句为准(带记号的会被拆开,「主」字误成占星的主星)
		return done(bare, o2) || ja ? o2 : o;
	};
	const C = (s)=>(classic ? classic(`${s || ''}`) : `${s || ''}`);
	// 原文:界面有整句译文就用译文,没有就照登原文
	// 英文里夹着干支、括注的原字不算没译完;日文没有假名的只是换了字形,也照登原文
	const left = (o)=>HAN.test(o.replace(/\([^()]*\)/g, '').replace(/[甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥]/g, ''));
	const Q = (s)=>{ if(!en && !ja){ return C(s); } const o = T(s); return (en ? left(o) : !KANA.test(o) || HALF_JA.test(o)) ? C(s) : o; };
	// 注文:逐行有整句译文就逐行;哪行查不到、或译得是一截一截拼的,再把连着的几行合起来查(有些译文是按整段收的)
	const rough = (o)=>en && /[,;] [A-Z][a-z]+,? [a-z]/.test(o);
	// 日文:较长的一行里一个假名都没有,多半只是换了字形,先往整段里找译文
	const solid = (src, o)=>done(src, o) && !rough(o) && !(ja && o.length > 9 && !KANA.test(o));
	// 假名占几成:整句译的约四成以上,逐词换字形拼出来的少得多。两种译法里取更像日文的一种
	const better = (a, b)=>ja && kanaShare(a) > kanaShare(b) + 0.06;
	// 「局注：……」这类:带着小标签查不到,就把标签和正文分开查
	// 整句有现成译文的直接用(有的连小标签一起收、有的只收正文),查不到才逐段译
	const whole = (l)=>{ const o = (en || ja) && tr.whole ? tr.whole(`${l}`.trim(), pages) : ''; return o && done(l, deg(o)) ? deg(o) : ''; };
	const wholeLine = (l)=>{
		const m = whole(l) ? null : `${l}`.match(/^([\u4e00-\u9fff]{1,4})：\s*(.+)$/);
		const r = m ? whole(m[2]) : '';
		const tag = r ? T(m[1]) : '';
		return r && !(en && HAN.test(tag)) ? `${tag}${en ? ': ' : '：'}${r}` : whole(l);
	};
	const join0 = (o)=>(ja ? o.replace(/([。、」）：；…]) +/g, '$1') : o);
	const oneLine = (l)=>{
		const ready = wholeLine(l);
		if(ready){ return ready; }
		const o = T(l);
		const m = !ja && solid(l, o) ? null : `${l}`.match(/^([\u4e00-\u9fff]{1,4})：\s*(.+)$/);
		const r = m ? T(m[2]) : '';
		return m && solid(m[2], r) && (!solid(l, o) || better(r, o)) ? `${T(m[1])}${en ? ': ' : '：'}${r}` : o;
	};
	// 逐条列的(「· 」起头):并成一段译完再按条拆回去;条数对不上就不用并出来的
	const isItem = (l)=>/^\s*· /.test(l);
	const layOut = (src, o)=>{
		const items = src.filter(isItem).length;
		if(!items){ return [o]; }
		const rows = o.split(/\s*(?=· )/).filter(Boolean);
		return rows.length === items + (isItem(src[0]) ? 0 : 1) ? rows : null;
	};
	const quoteLines = (lines)=>{
		if(!en && !ja){ return lines.map(Q); }
		const out = [];
		for(let i = 0; i < lines.length;){
			let j = i;
			while(j < lines.length && `${lines[j]}`.trim()){ j += 1; }
			if(j === i){ out.push(lines[i]); i += 1; continue; }
			const run = lines.slice(i, j);
			const each = run.map(oneLine);
			if(!(ja && run.length > 1) && each.every((o, n)=>solid(run[n], o) || o !== T(run[n]) || !HAN.test(run[n]))){ out.push(...each); i = j; continue; }
			// 整段有现成译文的几行先圈出来:前面的行凑成一段时不许吃进它的头一行,否则后面整段就查不到了
			const ready = run.map((l, a)=>{
				for(let k = Math.min(run.length, a + 14); k > a + 1; k -= 1){
					const text = run.slice(a, k).every(wholeLine) ? '' : whole(run.slice(a, k).join(' '));   // 几行各有现成译文的不并成一段
					const rows = text && layOut(run.slice(a, k), join0(text));
					if(rows){ return { n: k - a, rows }; }
				}
				return null;
			});
			for(let a = 0; a < run.length;){
				let used = 0;
				if(ready[a]){ out.push(...ready[a].rows); a += ready[a].n; continue; }
				const next = ready.findIndex((x, n)=>n > a && x);
				for(let k = Math.min(next < 0 ? run.length : next, a + 14); k > a + 1 && !used; k -= 1){
					const src = run.slice(a, k).join(' ');
					const o = tr(src, pages);
					if(done(src, o) && (ja ? better(o, each.slice(a, k).join('')) : !rough(o) || each.slice(a, k).some((x, n)=>!done(run[a + n], x)))){
						const rows = layOut(run.slice(a, k), join0(o));
						if(rows){ out.push(...rows); used = k - a; }
					}
				}
				if(!used){ out.push(each[a] !== T(run[a]) ? each[a] : Q(run[a])); used = 1; }
				a += used;
			}
			i = j;
		}
		return out;
	};
	const seen = new Set();
	// 英文版:中国术语第一次出现时附原文(「Officer (官鬼)」);哪些词附见 craftTerms;西方占星的词不附
	const withOriginal = (src, out)=>{
		if(!en || !doc.termNotes || /^\d/.test(out) || !SHORT_TERM.test(src) || PLAIN_WORD.test(src) || HAN.test(out) || seen.has(src) || !worthOriginal(src, out, doc.termNotes)){ return out; }
		seen.add(src);
		return /\)$/.test(out) ? `${out.slice(0, -1)}; ${src})` : `${out} (${src})`;
	};
	// 英文:每格、每个并列项首字母大写,读起来是同一种写法
	const cap = (s)=>(en && /^[a-z]/.test(s) ? s.charAt(0).toUpperCase() + s.slice(1) : s);
	const cell = (c, term)=>capCell(rawCell(c, term));
	const capCell = (o)=>{ if(en && o.t){ o.t = cap(o.t); } return o; };
	const rawCell = (c, term)=>{
		if(c === undefined || c === null || c === ''){ return { t: '' }; }
		if(typeof c === 'number'){ return { t: `${c}` }; }
		if(typeof c === 'string'){ const o = T(c); return { t: term ? withOriginal(c, o) : o }; }
		const extra = { ...(c.strong ? { strong: true } : {}), ...(c.mute ? { mute: true } : {}) };
		if(c.k === 'text'){ const o = cell(c.v, term); return { ...o, ...(c.bare ? { t: o.t.replace(/[。.]$/, '') } : {}), ...(c.el ? { el: c.el } : {}), ...extra }; }
		if(c.k === 'raw' || c.k === 'num'){ return { t: `${c.v}${c.unit ? T(c.unit) : ''}`, ...extra }; }
		if(c.k === 'gz'){
			if(!c.v){ return { t: '' }; }
			return { t: en ? `${c.v} ${pinyinOf(c.v)}` : C(c.v), gz: C(c.v), el: c.el || elementOf(c.v.charAt(c.v.length === 2 ? 0 : 0)), ...extra };
		}
		if(c.k === 'gzu'){ return { t: en ? `${c.v} ${pinyinOf(c.v)} (${UNIT_EN[c.u] || T(c.u)})` : `${C(c.v)}${T(c.u)}`, gz: C(c.v), ...extra }; }
		if(c.k === 'age'){ return { t: en ? `Age ${c.v}` : `${c.v}${ja ? '歳' : C('岁')}`, ...extra }; }
		if(c.k === 'stage'){ return { t: (en && STAGE_EN[c.v]) || T(c.v), ...extra }; }
		if(c.k === 'yao'){ const w = c.v ? ['阳', 'Yang', '陽'] : ['阴', 'Yin', '陰']; return { t: `${en ? w[1] : (ja ? w[2] : C(w[0]))}${c.move ? (en ? ', moving' : (ja ? '・動' : C('·动'))) : ''}`, yao: c.v ? 1 : 2, move: c.move, ...extra }; }
		if(c.k === 'gzel'){ return { t: c.v ? (en ? `${c.v} ${pinyinOf(c.v)} · ${EL_EN[c.el] || ''}` : `${c.v}${c.el}`) : '', gz: c.v, el: c.el, ...extra }; }
		if(c.k === 'zod'){
			if(!Number.isFinite(c.d)){ return { t: '' }; }
			const at = `${c.d}°${`${Number.isFinite(c.m) ? c.m : 0}`.padStart(2, '0')}′`;
			const s = T(c.s);
			return { t: en ? `${at} ${s}` : `${s} ${at}`, ...extra };
		}
		// 宫位、第几:中日文「第 10 宫」,英文「House 10」
		if(c.k === 'house'){ return { t: c.v ? (en ? `House ${c.v}` : (ja ? `第${c.v}ハウス` : `第 ${c.v} ${C('宫')}`)) : '', ...extra }; }
		if(c.k === 'cusp'){ return { t: en ? `House ${c.v} cusp` : (ja ? `第${c.v}ハウスのカスプ` : `第 ${c.v} ${C('宫头')}`), ...extra }; }
		// 「标签：正文」拆成两格的:译文按整行收的,先译整行再拆
		if(c.k === 'half'){ const m = whole(c.full).match(/^(.{1,60}?)(?:：|: ?)([\s\S]+)$/); return { t: m ? m[c.side] : T(c.v), ...extra }; }
		if(c.k === 'nth'){ return { t: c.v ? (en ? `${{ 日: 'Day', 时: 'Hour', 带: 'Climate' }[c.u] || 'No.'} ${c.v}` : (ja ? `第${c.v}${C(c.u || '')}` : `第 ${c.v} ${C(c.u || '')}`.trim())) : '', ...extra }; }
		if(c.k === 'list'){
			const all = c.v.map((x)=>cell(x, term)).filter((x)=>x.t);
			// 别名译出来是同一个词(或前一个已带着它),外文里只留一个
			const bare = (x)=>x.t.replace(/ ?[(（].*$/, '');
			const items = (en || ja) && c.alias ? all.filter((x, i)=>!all.slice(0, i).some((y)=>bare(y) === bare(x))) : all;
			return { t: items.map((x)=>x.t).join(c.sep === '；' ? semi : (c.sep || comma)), items, ...extra };
		}
		if(c.k === 'join'){
			const items = c.v.map((x, i)=>(i ? rawCell(x, term) : cell(x, term))).filter((x)=>x.t);
			return { t: items.map((x)=>x.t).join((en && SEP_EN[c.sep]) || c.sep), items, ...extra };
		}
		if(c.k === 'quote'){ return { t: c.plain ? C(c.v) : Q(c.v), quote: !c.ink, han: true, ...extra }; }
		return { t: T(c.v), ...extra };
	};
	const block = (b)=>{
		if(b.type === 'luckgrid'){
			const one = (o)=>Object.keys(o).reduce((a, k)=>({ ...a, [k]: k === 'now' ? o[k] : cell(o[k]) }), {});
			return { ...b, cols: b.cols.map(one), rows: b.rows.map((r)=>({ stem: cell(r.stem), god: cell(r.god), cells: r.cells.map((c)=>(c ? one(c) : null)) })), legend: T(b.legend || '') };
		}
		if(b.type === 'periods'){ return { ...b, items: b.items.map((it)=>({ ...it, name: cell(it.name), from: cell(it.from) })), legend: T(b.legend || '') }; }
		if(b.type === 'aspectgrid'){
			return { ...b, names: b.names.map((n)=>({ t: en ? ABBR_EN[n] || T(n) : C((ja && ABBR_JA[n]) || ABBR_ZH[n] || n) })), cells: Object.keys(b.cells).reduce((a, k)=>({ ...a, [k]: { ...b.cells[k], phase: { t: en ? { 入: 'a', 离: 's', 正: '=' }[b.cells[k].phase] || '' : C(b.cells[k].phase || '') }, orb: cell(b.cells[k].orb) } }), {}), legend: b.legend ? cell(b.legend).t : '' };
		}
		if(b.type === 'table'){
			return { ...b, headers: b.headers.map((h)=>cell(h).t), ...(b.groups ? { groups: b.groups.map((g)=>({ n: g.n, t: cell(g.t).t })) } : {}), rows: b.rows.map((r)=>r.map((c)=>cell(c, !['pillars', 'bars', 'luck', 'matrix', 'dossier'].includes(b.variant)))) };
		}
		if(b.type === 'kvs'){ return { ...b, items: b.items.filter((it)=>!(en && it.en)).map((it)=>({ k: cell(it.k).t, v: cell(it.v), hint: it.hint ? rawCell(it.hint).t : '' })) }; }
		if(b.type === 'list'){ return { ...b, items: b.items.map((x)=>cell(x)) }; }
		if(b.type === 'quote'){ return { ...b, lines: b.plain ? b.lines.map(C) : quoteLines(b.lines) }; }
		if(b.type === 'subhead' && typeof b.text === 'string'){ const own = reportTerm(doc.key, lang, `#${b.text}`, T); if(own){ return { ...b, text: own }; } }
		return { ...b, text: cell(b.text).t };
	};
	// 题名、节名多是一个词;书名、人名、已经是当前语言的名目给的是单元格
	const name = (v, own)=>(v && typeof v === 'object' ? cell(v).t : (own && reportTerm(doc.key, lang, `#${v}`, T)) || T(v));
	pages = doc.pages || '';
	return {
		...doc,
		lang,
		tech: name(doc.tech),
		title: name(doc.title),
		subject: doc.subject || '',
		head: (doc.head || []).map((it)=>({ k: cap(T(it.k)), v: cell(it.v), ...(it.top ? { top: true } : {}) })).filter((it)=>it.v.t),
		sections: (doc.sections || []).map((s)=>{ pages = s.pages || ''; return { ...s, title: cap(name(s.title, true)), blocks: [].concat(...s.blocks.map((b)=>(en && b.en ? b.en.map((x)=>block({ ...x, ...(b.on ? { on: b.on } : {}) })) : [block(b)]))) }; }),
	};
}
