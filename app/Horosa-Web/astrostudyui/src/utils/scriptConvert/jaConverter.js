// 日文界面对照(显示层,见 utils/scriptMode.js 的 UI_JA 档):页面上一段字 → 日文。
// 查法(前一层对上就不往下走):
//   ① 整段对照(该页分区 → 全站 → 帮助手册;繁体写法的原文按「折成简体」再查一次)
//   ② 句式模板(代码拼出来的整句,「第 {0} 宫」;槽里的字再逐个按本函数转)
//   ③ 正则句式(取值有限、拼法多变的短句:「出生后5年3个月起运」;见 jaPatterns.js)
//   ④ 只登记在别页分区里的词:各页译法一致(至少两个字)就借用
//   ⑤ 按分隔符逐段:从每段起先找能整条对上的最长连续几段,再退回单段
// 都对不上的段 → 汉字回落:经繁体转换器转成繁体、再逐字换成日本通行字形(kanji.json;「气 → 気」「择日 → 択日」)。
// 日文与中文同用汉字、排版相近,所以和英文档不同:没有译文的段不必整段保持原文,逐段回落即可。
// 回落过的段记进「未翻译清单」(window.__horosaI18nJa.misses()),那张清单就是日文译文工作量的实测仪表。
// 只改显示:存储、导出、发给 AI 的内容不经过这里(数据层永远是中文原文)。
// ja/*.json 是生成物(scripts/i18n-ja.js build),不手改;kanji.json 由 scripts/build-ja-kanji.js 生成。
import KANJI from './ja/kanji.json';
import GEN_PHRASES from './ja/phrases.json';
import GEN_SCOPED from './ja/scoped.json';
import GEN_TEMPLATES from './ja/templates.json';
import GEN_PATTERNS from './ja/patterns.json';
import { enT2s } from './enT2s';
import { foldedOf } from './foldedKeys';
import { byMarkWidth } from './markWidth';
import { makeJaPatterns, crossClause } from './jaPatterns';
import { taiyiJa } from './taiyiJa';
import { skyJa } from './skyJa';
import { vedicCondJa } from './jaVedicCond';

let EXTRA_PHRASES = {};
let EXTRA_TEMPLATES = [];
let EXTRA_SCOPED = {};
let EXTRA_PATTERNS = [];

const CJK = /[\u3400-\u9fff\uf900-\ufaff\u{20000}-\u{3FFFF}]/u;
const HAS = Object.prototype.hasOwnProperty;
const KANA = /[\u3041-\u30fa]/;

// 繁体转换器(scriptMode 加载繁体档的同一块后交进来;没交进来之前汉字回落只做逐字换形)
let hant = null;
let hantClassic = null;
export function setKanjiBase(toHant, toHantClassic){
	hant = typeof toHant === 'function' ? toHant : null;
	hantClassic = typeof toHantClassic === 'function' ? toHantClassic : null;
}

// 回落时只换的中文标点(逐字等长):逗号 → 読点、弯引号 → 鉤括弧。
// 夹在两个拉丁字母之间的 ’ / ‘ 是撇号(L’Arcane、Ruler’s),照原样
const FALLBACK_PUNCT = { '，': '、', '“': '「', '”': '」', '‘': '『', '’': '』' };
const LATIN = /[A-Za-z\u00C0-\u024F]/;
function shapeOnly(s){
	let out = '';
	const cs = Array.from(s);
	cs.forEach((ch, i)=>{
		if(HAS.call(KANJI, ch)){ out += KANJI[ch]; return; }
		if(!HAS.call(FALLBACK_PUNCT, ch)){ out += ch; return; }
		const apostrophe = (ch === '’' || ch === '‘') && LATIN.test(cs[i - 1] || '') && LATIN.test(cs[i + 1] || '');
		out += apostrophe ? ch : FALLBACK_PUNCT[ch];
	});
	return out;
}
// 繁体档换了、日本反倒写原字的几处(台湾写法 ≠ 日本写法,而原文的简体字本身就是日本通行写法):
// 着手 / 到着 / 執着(台湾一律「著」)、注釈 / 備注(台湾「註」)、台風(台湾「颱」)、晒(台湾「曬」)、
// 六冲 / 刑冲(台湾「沖」;四柱推命通行写「冲」)。
// 简体原文里「着」「著」分得开(著作 / 显著 仍是「著」),所以按原文那一位留字,不会误伤
const KEEP_SOURCE = { 着: '著', 注: '註', 台: '颱', 晒: '曬', 冲: '沖' };
// 「周」:台湾把周期 / 周年 / 周波 / 周游 / 周回写成「週」,日本只有星期义写「週」(週末 / 毎週 / 週刊 照旧)
const ZHOU_KEEP_NEXT = new Set(['期', '年', '波', '游', '遊', '回']);
function keepSourceForms(src, conv){
	const a = Array.from(src);
	const b = Array.from(conv);
	if(a.length !== b.length){ return conv; }
	let changed = false;
	for(let i = 0; i < a.length; i += 1){
		const c = a[i];
		if(HAS.call(KEEP_SOURCE, c) && b[i] === KEEP_SOURCE[c]){ b[i] = c; changed = true; continue; }
		if(c === '周' && b[i] === '週' && ZHOU_KEEP_NEXT.has(a[i + 1])){ b[i] = '周'; changed = true; }
	}
	return changed ? b.join('') : conv;
}
// 汉字回落:简体 → 繁体(术数用字按繁体档的逐位校正)→ 日本字形。逐码点等长。
// classic = 古籍原文 / 引文区域(繁体档在那里保留「范 / 里」原字,日文档同一口径)
export function toJaKanji(text, classic){
	const s = text === undefined || text === null ? '' : `${text}`;
	if(!s || !CJK.test(s)){ return s; }
	let t = s;
	try{
		const f = classic && hantClassic ? hantClassic : hant;
		if(f){ t = keepSourceForms(s, f(s)); }
	}catch(_){ t = s; }
	return shapeOnly(t);
}

// 日本字形折回繁体(检索用:照屏幕输入「黄暦」「択日」要命中简体数据,先折成「黃曆」「擇日」再由繁体转换器归一)。
// 只折日本通行字形(kanji.json 的值),其余原样;逐码点等长。一个日本字形对应几个繁体时取常用的那个(检索写法另全给)
const JA_PREFER = { 歳: '歲', 台: '臺', 汚: '污', 弁: '辯', 鉱: '礦', 麺: '麵' };
let jaRev = null;
function jaReverse(){
	if(jaRev){ return jaRev; }
	const rev = {};
	Object.keys(KANJI).forEach((t)=>{
		const j = KANJI[t];
		if(j === t){ return; }
		(rev[j] = rev[j] || []).push(t);
	});
	Object.keys(rev).forEach((j)=>{
		const p = JA_PREFER[j];
		if(p && rev[j].indexOf(p) > 0){ rev[j] = [p].concat(rev[j].filter((x)=>x !== p)); }
	});
	jaRev = rev;
	return rev;
}
export function foldJaForms(text){
	const s = text === undefined || text === null ? '' : `${text}`;
	if(!s || !CJK.test(s)){ return s; }
	const rev = jaReverse();
	return Array.from(s).map((ch)=>(HAS.call(rev, ch) ? rev[ch][0] : ch)).join('');
}
// 一个日本字形的全部繁体来处(没有 = [])
export function hantOfJaForm(ch){
	const rev = jaReverse();
	return HAS.call(rev, ch) ? rev[ch].slice() : [];
}

// 帮助手册对照(后台加载完才有)
let HELP = {};
export function setHelpTable(t){
	HELP = t && typeof t === 'object' ? t : {};
}

const misses = new Map();   // 回落过的原文 → { count, scope }
const MISS_MAX = 20000;
const MISS_KEY_MAX = 120;
const MIXED_HOLE = /[\uE000-\uE0FF]/;   // 夹着行内元素的整行试查(scriptMode 的占位符):不成就逐段转,漏的由逐段那次记
let lineTry = false;
let lineMiss = false;
function noteMiss(raw, scope){
	if(!raw || !CJK.test(raw)){ return; }
	if(lineTry){ lineMiss = true; return; }
	const s = raw.length > MISS_KEY_MAX ? `${raw.slice(0, 60)}…(长文)` : raw;
	const hit = misses.get(s);
	if(hit){ hit.count += 1; return; }
	if(misses.size < MISS_MAX){ misses.set(s, { count: 1, scope }); }
}

// 合参页里摆的是各单术页的同一批卡片:本页对照之后依次查所含单术页的分区
const SCOPE_PARENTS = { sanshiunited: ['dunjia', 'taiyi', 'liureng'] };
let scopeTables = [];
const nullGivesWay = new WeakMap();   // 公用分区表 → 同一分区的补充表:公用表里只占个空位(null)的句子,补充表译了就用译文
let curScopes = [];
let curScope;
function enterScope(scope){
	const scopes = scope ? `${scope}`.split(/\s+/).filter(Boolean) : [];
	const all = scopes.slice();
	scopes.forEach((sc)=>(SCOPE_PARENTS[sc] || []).forEach((p)=>{ if(all.indexOf(p) < 0){ all.push(p); } }));
	scopeTables = [];
	all.forEach((sc)=>[GEN_SCOPED, EXTRA_SCOPED].forEach((t)=>{ if(HAS.call(t, sc)){ scopeTables.push(t[sc]); nullGivesWay.set(t[sc], t === GEN_SCOPED ? EXTRA_SCOPED[sc] : undefined); } }));
	curScopes = scopes;
	curScope = scopes[0];
}

// 对照的键是简体;后端直接出繁体的字段(河洛「澤地萃」)按「折成简体」再查一次。典籍页的书名、作者留原字,不折
// 返回:字符串 = 日文;null = 对照明写「按汉字回落」(古籍原文之类);undefined = 没有这条
function lookup(key){
	for(let i = 0; i < scopeTables.length; i += 1){
		if(HAS.call(scopeTables[i], key)){
			const v = scopeTables[i][key], extra = v === null ? nullGivesWay.get(scopeTables[i]) : undefined;
			return extra && HAS.call(extra, key) ? extra[key] : v;
		}
	}
	if(HAS.call(GEN_PHRASES, key)){ return GEN_PHRASES[key]; }
	if(HAS.call(EXTRA_PHRASES, key)){ return EXTRA_PHRASES[key]; }
	if(HAS.call(HELP, key)){ return HELP[key]; }
	return undefined;
}
function exact(core){
	const v = lookup(core);
	if(v !== undefined || curScopes.indexOf('dianji') >= 0){ return v; }
	const folded = enT2s(core);
	const f = folded === core ? undefined : lookup(folded);
	if(f !== undefined){ return f; }
	const tables = scopeTables.concat([GEN_PHRASES, EXTRA_PHRASES]);
	const hit = CJK.test(core) ? tables.find((t)=>foldedOf(t).has(folded)) : undefined;
	return hit ? foldedOf(hit).get(folded) : byMarkWidth(folded, tables.concat([HELP]));
}

// 句式模板:[中文句式, 日文句式, 只在这些页面分区生效?];槽写 {0} {1},{0?} 可空,{0|raw} 有对照就译、没有照原文(见 rawSlot),{0|keep} 用户起的名字、一律照原样
const TPL_EQ = { '（': '[（(]', '(': '[（(]', '）': '[）)]', ')': '[）)]', '：': '[：:]', ':': '[：:]', '，': '[，,]', ',': '[，,]', '；': '[；;]', ';': '[；;]' };
const SLOT = /^\{([a-z0-9]+)(\?)?(?:\|([a-z]+))?\}$/;
function compileTemplate(zh){
	const names = [];
	let src = '';
	const parts = zh.split(/(\{[a-z0-9]+\??(?:\|[a-z]+)?\})/).filter((x)=>x !== '');
	parts.forEach((part, i)=>{
		const slot = part.match(SLOT);
		if(slot){
			// quoted:槽外面就套着「」—— 边界是定死的,名字里自带逗号、句号也不算切错地方
			const quoted = /「$/.test(parts[i - 1] || '') && /^」/.test(parts[i + 1] || '');
			names.push({ name: slot[1], map: slot[3], quoted });
			src += slot[2] ? '(.*?)' : '(.+?)';
			return;
		}
		const nearSlot = (k)=>k >= 0 && k < parts.length && SLOT.test(parts[k]);
		const chars = [...part];
		chars.forEach((ch, k)=>{
			if(HAS.call(TPL_EQ, ch)){ src += TPL_EQ[ch]; return; }
			if(/\s/.test(ch)){
				if(k > 0 && /\s/.test(chars[k - 1])){ return; }
				const edge = (k === 0 && nearSlot(i - 1)) || (chars.slice(k).every((c)=>/\s/.test(c)) && nearSlot(i + 1));
				src += edge ? '\\s+' : '\\s*';
				return;
			}
			src += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
		});
	});
	return { re: new RegExp(`^\\s*${src}\\s*$`), names };
}
const TPL_CORE_MAX = 1200;
// 槽切错了地方:两头带着并列号(「第4宫、」),或不在句尾却跨过了分句(括号里的分号不算)
const SLOT_EDGE = /^\s*[、，；]|[、，；]\s*$/;
// 槽里只剩分隔号(「宫 · 」套「宫{0}」):界面把一行拆成几个节点,这一截后面的字在别的节点里,不是「宫」带编号
const BARE_SEP = /^[\s·•:：、，,;；/|→(（[【]+$/;
// 槽的取值表({1|asp}):取值有限、单独出现时另有所指的几组词;没列的取值照一般查法
const SLOT_MAPS = {
	asp: { 合相: 'コンジャンクション', 六合: 'セクスタイル', '四分(刑)': 'スクエア', 三合: 'トライン', '对分(冲)': 'オポジション' },
	appsep: { 入相: 'アプライング', 出相: 'セパレーティング' },
	dir: { 东: '東', 西: '西', 南: '南', 北: '北' },
	gb: { 偏凶: '凶寄り', 偏吉: '吉寄り' },
	paran: { 升: '上昇', 落: '下降', 中天: '南中', 天底: '北中' },
};
// 西洋占星几页里,句子槽中的单字星名(「{0} 逆行」的「水」)写全名;表格里单独一格的「日 / 月 / 水」照写一个字
const WEST_PAGES = ['astrochart', 'auxchart', 'babylon', 'relativechart', 'astrochart3D', 'indiachart', 'direction'];
const PLANET_SHORT = { 日: '太陽', 月: '月', 水: '水星', 金: '金星', 火: '火星', 木: '木星', 土: '土星', 天: '天王星', 海: '海王星', 冥: '冥王星' };
const PLANET_LIST = /^[日月水金火木土天海冥](?:\s*[、,，·/]\s*[日月水金火木土天海冥])*$/;
function slotPlanets(v){
	if(!PLANET_LIST.test(v) || WEST_PAGES.indexOf(curScope) < 0){ return undefined; }
	return shapeOnly(v).replace(/[日月水金火木土天海冥]/g, (c)=>PLANET_SHORT[c]);
}
let templateIndex = null;
function buildTemplateIndex(){
	const seen = new Set();
	const rows = [...GEN_TEMPLATES, ...EXTRA_TEMPLATES].filter((r)=>Array.isArray(r) && typeof r[0] === 'string' && typeof r[1] === 'string' && !seen.has(`${r[0]}\u0000${(r[2] || []).join(' ')}`) && seen.add(`${r[0]}\u0000${(r[2] || []).join(' ')}`));
	const bare = (zh)=>zh.replace(/\{[^}]*\}|\s/g, '');
	const freq = new Map();
	const list = rows.map(([zh, ja, only], i)=>{
		const han = [...new Set([...bare(zh)].filter((ch)=>CJK.test(ch)))];
		han.forEach((ch)=>freq.set(ch, (freq.get(ch) || 0) + 1));
		const lits = zh.replace(/\{[^}]*\}/g, '\n').match(/[㐀-䶿一-鿿]+/g) || [];
		return { zh, ja, only, w: bare(zh).length, i, han, lits, one: han.length <= 1, re: null, names: null };
	});
	const index = new Map();
	list.forEach((t)=>{
		const key = t.han.reduce((a, b)=>(a === null || freq.get(b) < freq.get(a) ? b : a), null);
		if(key === null){ return; }
		if(!index.has(key)){ index.set(key, []); }
		index.get(key).push(t);
	});
	return index;
}
function hasLiterals(core, lits){
	let at = 0;
	for(let i = 0; i < lits.length; i += 1){
		const k = core.indexOf(lits[i], at);
		if(k < 0){ return false; }
		at = k + lits[i].length;
	}
	return true;
}
// 量词前只能是数、「星期」后只能是星期几(同英文档):「太常/天后」的天后是神名,「星期：六/日」是带标签的清单
const COUNT_TPL = /\}\s*(?:(?:天|日|年|个月|周|小时|分钟|秒)(?:后|前)|小时|分钟|周岁|岁起)$/;
const COUNT_SLOT = /^[\d.,~–\-\s一二两三四五六七八九十百千半几数约\uE000-\uE0FF]+$/;
const WEEK_TPL = /星期\{\d+\}$/;
const WEEK_SLOT = /^[\d一二三四五六日天、至~–\-\s\uE000-\uE0FF]+$/;
function slotsMisfit(t, m){
	const last = m[m.length - 1];
	return !!last && ((COUNT_TPL.test(t.zh) && !COUNT_SLOT.test(last)) || (WEEK_TPL.test(t.zh) && !WEEK_SLOT.test(last)));
}
// 只写死一个汉字的句式(「行{0}」「{0}位」)太宽:槽里的中文必须整条有译文才用
function byTemplate(core){
	if(core.length > TPL_CORE_MAX){ return undefined; }
	if(!templateIndex){ templateIndex = buildTemplateIndex(); }
	const cand = [];
	new Set(core).forEach((ch)=>{ const l = templateIndex.get(ch); if(l){ cand.push(...l); } });
	if(!cand.length){ return undefined; }
	cand.sort((x, y)=>y.w - x.w || (y.only ? 1 : 0) - (x.only ? 1 : 0) || x.i - y.i);   // 写死的字一样多:本页专用的先于全站的
	for(let i = 0; i < cand.length; i += 1){
		const t = cand[i];
		if(t.only && !t.only.some((sc)=>curScopes.indexOf(sc) >= 0)){ continue; }
		if(!hasLiterals(core, t.lits)){ continue; }
		if(!t.re){ Object.assign(t, compileTemplate(t.zh)); }
		const m = core.match(t.re);
		if(!m || slotsMisfit(t, m)){ continue; }
		const vals = {};
		let ok = true;
		t.names.forEach((n, k)=>{
			if(!ok){ return; }
			const raw = m[k + 1];
			if(foldTry && n.map === 'keep' && CJK.test(raw)){ ok = false; return; }   // 折成简体再查的那一次:用户起的名字不许跟着变字
			// {名|keep}:用户起的名字照原样写(同英文档);没套「」的仍守下面两道切分闸
			if(n.map === 'keep' && n.quoted){ vals[n.name] = raw; return; }
			if(n.map === 'names'){ vals[n.name] = raw.trim().replace(/」、「/g, '」「').replace(/ ?等 (\d+) 个$/, 'など $1 件'); return; }   // 几个用户起的名字并列,同英文档
			if((t.one && BARE_SEP.test(raw)) || SLOT_EDGE.test(raw) || ((k < t.names.length - 1 || !/\}$/.test(t.zh)) && crossClause(raw))){ ok = false; return; }
			if(lineTry && (n.map === 'raw' || n.map === 'keep') && CJK.test(raw)){ ok = false; return; }   // 整行试查:照原文的槽不许吞掉一截句子
			if(n.map === 'keep' || !CJK.test(raw)){ vals[n.name] = raw.trim(); return; }
			if(n.map === 'raw'){ vals[n.name] = rawSlot(raw.trim()); return; }
			if(n.map && HAS.call(SLOT_MAPS, n.map) && HAS.call(SLOT_MAPS[n.map], raw.trim())){ vals[n.name] = SLOT_MAPS[n.map][raw.trim()]; return; }
			const star = slotPlanets(raw.trim());
			if(star !== undefined){ vals[n.name] = star; return; }
			const whole0 = t.one ? exact(raw.trim()) : piece(raw.trim(), false);   // 整条对照先于拆清单(同英文档)
			const whole = typeof whole0 === 'string' ? whole0 : quotedPiece(raw.trim(), t.one);
			const list = typeof whole === 'string' ? undefined : slotList(raw.trim(), t.one);
			if(list !== undefined){ vals[n.name] = list; return; }
			const v = typeof whole === 'string' ? whole : (t.one ? whole : piece(raw.trim(), true));
			if(typeof v !== 'string'){ ok = false; return; }
			vals[n.name] = v;
		});
		if(!ok){ continue; }
		return t.ja.replace(/\{([a-z0-9]+)\??(?:\|[a-z]+)?\}/g, (all, n)=>(HAS.call(vals, n) ? vals[n] : ''));
	}
	return undefined;
}

// 整截套在一对「」里的设置名 / 术语(「宿占人事十二宫起宫」):去掉括号查,查到再套回日文括号
function quotedPiece(x, one){
	const m = x.match(/^「([^「」]+)」$/);
	if(!m || !CJK.test(m[1])){ return undefined; }
	const r = one ? exact(m[1]) : piece(m[1], false);
	return typeof r === 'string' ? `「${r}」` : undefined;
}
// 槽里的并列清单(「宫制、黄道」「甲 / 乙」):逐项查,同英文档;查不到的项字形回落。带句读的不是清单
function slotList(v, one){
	if(/[：:。；;]/.test(v)){ return undefined; }
	const items = v.split(/\s+\/\s+|、/);
	if(items.length < 2){ return undefined; }
	let hit = false;
	let miss = false;
	const tr = items.map((it)=>{
		const x = it.trim();
		if(!CJK.test(x)){ return it; }
		const star = slotPlanets(x);
		const r0 = star !== undefined ? star : (one ? exact(x) : piece(x, false));
		const r = typeof r0 === 'string' ? r0 : quotedPiece(x, one);
		if(typeof r === 'string'){ hit = true; return r; }
		miss = true;
		return toJaKanji(x);
	});
	// 只写死一个汉字的句式(one):每项都得查到,否则不认这条句式(「主{0}」不许吞「主星、副星」)
	if(one && miss){ return undefined; }
	return hit ? tr.join(v.indexOf('、') >= 0 ? '、' : ' / ') : undefined;
}
// {名|raw}:文件名、报错原文、多半在对照里的片段 —— 对照里有就译(整条对照 / 句式),没有就照写,同英文档;
// 不切段(名字不拆开半译)。「(覆盖了…);方案已满…」这种几截拼起来的,按分号逐截查
function rawPiece(v){
	const r = piece(v, false);
	if(typeof r === 'string'){ return r; }
	const m = v.match(/^([；;]?\s*[（(])([\s\S]*)([）)])$/);   // 整截在括号里:「(覆盖了同名的旧方案)」
	if(m && CJK.test(m[2])){
		const q = piece(m[2], false);
		if(typeof q === 'string'){ return `${shapeOnly(m[1])}${q}${shapeOnly(m[3])}`; }
	}
	return undefined;
}
function rawSlot(v){
	const r = rawPiece(v);
	if(typeof r === 'string'){ return r; }
	if(/[；;]/.test(v)){
		const tr = v.split(/(?=[；;])/).map((p)=>{
			if(!CJK.test(p)){ return p; }
			const whole = rawPiece(p);   // 句式自带开头分号的(「;方案已满…」)整截先查
			if(typeof whole === 'string'){ return whole; }
			const m = p.match(/^([；;]\s*)([\s\S]+)$/);
			const body = m ? rawPiece(m[2]) : undefined;
			return typeof body === 'string' ? `${shapeOnly(m[1])}${body}` : undefined;
		});
		if(tr.every((t)=>typeof t === 'string')){ return tr.map((t)=>t.replace(/^;\s*/, '；')).join(''); }
	}
	// 「命盘库、事盘库」这类并列清单(同英文档):每一项都有整条对照才逐项换;有一项查不到(用户起的名字等)整串照写,不半译
	if(/、/.test(v) && !/[：:。；;]/.test(v)){
		const items = v.split('、');
		const tr = items.map((it)=>(CJK.test(it) ? rawPiece(it.trim()) : it));
		if(items.length > 1 && tr.every((t)=>typeof t === 'string')){ return tr.join('、'); }
	}
	return v;
}

// 正则句式:槽里的字再走整套查法(一组里可能是并列清单)
let patterns = null;
const SLOT_CONV = {
	kanji: (t)=>toJaKanji(t),
	piece: (t)=>{
		const v = t.trim();
		if(!CJK.test(v)){ return v; }
		const star = slotPlanets(v);
		return star === undefined ? convertCore(v) : star;
	},
};
function byPattern(core){
	if(core.length > TPL_CORE_MAX){ return undefined; }
	if(!patterns){ patterns = makeJaPatterns([...GEN_PATTERNS, ...EXTRA_PATTERNS]); }
	const ty = taiyiJa(core, SLOT_CONV.kanji);
	return ty !== undefined ? ty : patterns(core, curScopes, SLOT_CONV);
}
// 只登记在别页分区里的词(「月亮」登记在星盘页,合盘、辅盘页也会出):各页译法一致才借,译法不一的不猜。
// 建除十二日(「平日」「成日」)在黄历以外多半是普通话里的意思,不外借
const ANYWHERE_SKIP = /^[建除满滿平定执執破危成收开開闭閉]日$/;
const AMBIGUOUS = Symbol('ambiguous');
let anywhereMap = null;
function anywhere(core){
	if(Array.from(core).length < 2 || ANYWHERE_SKIP.test(core)){ return undefined; }
	if(!anywhereMap){
		anywhereMap = new Map();
		[GEN_SCOPED, EXTRA_SCOPED].forEach((tbl)=>Object.keys(tbl).forEach((pg)=>Object.keys(tbl[pg]).forEach((k)=>{
			const v = tbl[pg][k];
			if(!anywhereMap.has(k) || (anywhereMap.get(k) === null && v !== null && tbl === EXTRA_SCOPED && HAS.call(GEN_SCOPED, pg) && GEN_SCOPED[pg][k] === null)){ anywhereMap.set(k, v); return; }
			if(anywhereMap.get(k) !== v){ anywhereMap.set(k, AMBIGUOUS); }
		})));
	}
	const v = anywhereMap.has(core) ? anywhereMap.get(core) : anywhereMap.get(enT2s(core));
	return v === AMBIGUOUS ? undefined : v;
}
// 两头的图形符号(「▾ 月亮」「← 返回」):符号照原样,只查中间的字
const EDGE_MARK = /^([^\p{L}\p{N}（(【[「『《〈“‘+\-−]*)([\s\S]*?)([^\p{L}\p{N}）)】\]」』》〉”’。！？!?%％°º'"′″]*)$/u;

// 单段:整段 → 句式。返回字符串 = 有日文;undefined = 没有(调用方回落)
// fallback = true:都没有时直接给汉字回落的结果(句式槽里用)
const inFlight = new Set();
// 「第4宫主」套「{0}宫主 → 第{0}ハウス…」:槽里已带「第」,不写两遍
// 句式拼出来的句子收尾:「第第」并成一个;成句的(带句号,或十四字以上且有假名)括注与夹在日文里的冒号写全角,
// 与译文批次的规矩一致(scripts/i18n-ja-core.js 的 jaTypo),免得同一句里一半全角一半半角
const JA_NOTE = /\(([^()]*[\u3040-\u30ff\u3400-\u9fff][^()]*)\)/g;
function oneDai(s0){
	let s = s0.replace(/第\s*第/g, '第');
	if(s.indexOf('(') < 0 || !/[\u3040-\u30ff]/.test(s) || !(s.length >= 14 || s.indexOf('。') >= 0)){ return s; }
	if((s.match(/\(/g) || []).length !== (s.match(/\)/g) || []).length){ return s; }
	for(let i = 0; i < 3; i += 1){ s = s.replace(JA_NOTE, (m, a)=>`（${a.replace(/([\u3040-\u30ff\u3400-\u9fff]):(?=[\u3040-\u30ff\u3400-\u9fff])/g, '$1：')}）`); }
	return s.replace(/([^\s]) （/g, '$1（');
}
// 印占瑜伽的成立条件(括号 + 且 / 或 嵌套):按它的文法拆,先于句式(句式会把并列的两条切错位)
const VEDIC_COND = /[宫座]|入旺|照|[昼夜]生/;
// 「-0.04度；逆行；平均」是一项读数:整条照句式译,不让「{0}度；{1}」那类句式先切开
const SPEED_LINE = /^-?[\d.]+度(?:；逆行)?[;；]\s*(?:平均|慢速|快速|停滞)$/;
// 后端直接出繁体的整句(太乙断法「看風雲飛鳥從哪一方來…」):句式按简体写,原样套不上时折成简体再套一次(同英文档)
let foldTry = false;
function byFolded(core){
	if(foldTry || curScopes.indexOf('dianji') >= 0){ return undefined; }
	const plain = enT2s(core);
	if(plain === core){ return undefined; }
	foldTry = true;
	try{
		const t = byTemplate(plain);
		return t !== undefined ? t : byPattern(plain);
	}finally{ foldTry = false; }
}
// 首尾是同一对括号时给出里面的字;「（甲）→（乙）」这种首尾不成对的不算
function wrapped(s){
	if(!/^[（(][\s\S]*[（(][\s\S]*[）)]$/.test(s)){ return undefined; }
	let d = 0;
	for(let i = 0; i < s.length; i += 1){
		if(/[（(]/.test(s[i])){ d += 1; }else if(/[）)]/.test(s[i])){ d -= 1; if(d === 0 && i < s.length - 1){ return undefined; } }
	}
	return d === 0 ? s.slice(1, -1) : undefined;
}
// 只走整行写法(skyJa),不走句式与别页借词
function byRule(core){
	if(inFlight.has(core)){ return undefined; }
	inFlight.add(core);
	try{
		const line = skyJa(core, (x)=>piece(x.trim(), true), curScopes);
		return line === undefined ? undefined : oneDai(line);
	}finally{ inFlight.delete(core); }
}
function piece(core, fallback){
	const e = exact(core);
	if(typeof e === 'string'){ return e; }
	if(e === null){ return byRule(core) || toJaKanji(core); }   // 「不另译」的键也先看有没有整行写法(六十甲子的日期、「态卧」一类拼出来的短行)
	// 对照里的整句带句号、页面上显示时去了句号
	if(core.length >= 6 && /[㐀-鿿]$/.test(core)){
		const p = exact(`${core}。`);
		if(typeof p === 'string'){ return p.replace(/。$/, ''); }
	}
	if(!inFlight.has(core)){
		inFlight.add(core);
		try{
			if(curScopes.indexOf('indiachart') >= 0 && VEDIC_COND.test(core)){
				const v = vedicCondJa(core);
				if(v !== undefined){ return v; }
			}
			// 卜卦 / 择日的整行写法先于句式:这些行里的顿号、「与」会被宽的句式从中间切开
			const slot = (x)=>piece(x.trim(), true);
			const simp = curScopes.indexOf('dianji') < 0 ? enT2s(core) : core;   // 这些行写法按简体写;原文是繁体的折成简体再套一次
			const sky = skyJa(core, slot, curScopes);
			const line = sky === undefined && simp !== core ? skyJa(simp, slot, curScopes) : sky;
			if(line !== undefined){ return oneDai(line); }
			const t = SPEED_LINE.test(core) ? undefined : byTemplate(core);
			if(t !== undefined){ return oneDai(t); }
			const r = byPattern(core);
			const f = r === undefined || !KANA.test(r) ? byFolded(core) : undefined;   // 句式写着「照汉字显示」的繁体整句,折成简体有真译文就用真译文
			if(f !== undefined && (r === undefined || KANA.test(f))){ return oneDai(f); }
			if(r !== undefined){ return oneDai(r); }
			const a = anywhere(core);
			if(a !== undefined){ return a === null ? toJaKanji(core) : a; }
			const mk = core.match(EDGE_MARK);
			if(mk && (mk[1] || mk[3]) && CJK.test(mk[2])){
				const q = piece(mk[2], false);
				if(q !== undefined){ return `${shapeOnly(mk[1])}${q}${shapeOnly(mk[3])}`; }
			}
			// 整条包在一对括号里、里面还套着括号的(「（朦胧·损视力(合受克发光体则失明)）」):去掉外层再查
			const inner = wrapped(core);
			if(inner !== undefined && CJK.test(inner)){
				const q = piece(inner, false);
				if(q !== undefined){ return `${shapeOnly(core[0])}${q}${shapeOnly(core[core.length - 1])}`; }
			}
		}finally{ inFlight.delete(core); }
	}
	if(fallback){
		const seg = /[^，；（][，；（]/.test(core) ? bySegments(core) : undefined;   // 槽里是用逗号 / 分号并列的几句、或后面带括注(「主大将内宫迫，主参将外宫迫」「……合上升星座（自评确认）」):逐段查
		if(seg !== undefined){ return seg; }
		noteMiss(core, curScope);
		return toJaKanji(core);
	}
	return undefined;
}

const SEP = /(\s*[：:、，,；;／/|·•．（）()【】[\]「」《》〈〉。！？]\s*|\s+)/;
const CLAUSE = /[；;。]/;
const JOIN_MAX = 24;
// 逐段拼出来的句子,夹在两段字之间的半角逗号 / 冒号 / 分号写成全角(时刻、比例一类两边是数字的不动)
const WIDE_SEP = { ',': '、', ':': '：', ';': '；' };
const ENDS_CJK = /[\u3040-\u30ff\u3400-\u9fff」』）】]$/;
function wideSep(sep, before, after){
	const w = WIDE_SEP[sep.trim()];
	return w && ENDS_CJK.test(before || '') && /^[\u3040-\u30ff\u3400-\u9fff「『（【]/.test(after || '') ? w : sep;
}
function bySegments(core){
	const parts = core.split(SEP);
	if(parts.length < 2){ return undefined; }
	const out = [];
	let hit = false;
	for(let i = 0; i < parts.length; i += 1){
		const p = parts[i];
		if(i % 2 === 1){ out.push(shapeOnly(wideSep(p, parts[i - 1], parts[i + 1]))); continue; }
		if(!p || !CJK.test(p)){ out.push(p); continue; }
		// 选项名后面括注的「（默认）」:窄下拉里写短名
		if(p === '默认' && /[（(]\s*$/.test(parts[i - 1] || '') && /^\s*[）)]/.test(parts[i + 1] || '')){ out.push('既定'); hit = true; continue; }
		let t; let to = i;
		for(let j = Math.min(parts.length - 1, i + JOIN_MAX); j > i; j -= 2){
			if(!parts[j] && !/[）)】\]」』》]\s*$/.test(parts[j - 1] || '')){ continue; }   // 以括号收尾的一段(「甲(乙)、丙」里的「甲(乙)」)后面切出来的是空段,也要试
			const span = parts.slice(i, j + 1).join('');
			// 词条自带句尾标点、后面还接着别的(「……控制。 · 流派默认」):连标点一起试,标点后的空格留着
			const tail = parts[j + 1] && /^[。！？]/.test(parts[j + 1]) ? parts[j + 1] : '';
			const whole = tail ? exact(span + tail[0]) : undefined;
			if(typeof whole === 'string'){ t = whole + tail.slice(1); to = j + 1; break; }
			const e = exact(span);
			if(typeof e === 'string'){ t = e; to = j; break; }
		}
		// 「甲：乙 1；丙：丁 2」:每个分句先整句试一次(句式、正则句式),不成再逐段
		if(t === undefined && (i === 0 || CLAUSE.test(parts[i - 1]))){
			let end = i;
			while(end + 1 < parts.length && !CLAUSE.test(parts[end + 1])){ end += 2; }
			if(end > i && (i > 0 || end < parts.length - 1)){
				const span = parts.slice(i, end + 1).join('').trim();
				const q = piece(span, false);
				if(q !== undefined){ t = q; to = end; }
				// 句式本身写着句号的(「约主{0}应。」):连句号一起再试一次
				else if(/^。/.test(parts[end + 1] || '')){
					const whole = piece(`${span}。`, false);
					if(whole !== undefined){ t = whole + parts[end + 1].slice(1); to = end + 1; }
				}
			}
		}
		if(t === undefined){ t = piece(p, false); }
		if(t === undefined){ noteMiss(p, curScope); out.push(toJaKanji(p)); continue; }
		hit = true;
		out.push(t);
		i = to;
	}
	return hit ? out.join('') : undefined;
}

// 多行块:逐行
function byLines(core){
	const lines = core.split('\n');
	if(lines.length < 2 || lines.length > 60){ return undefined; }
	return lines.map((ln)=>{
		const mm = ln.match(/^(\s*)([\s\S]*?)(\s*)$/);
		if(!CJK.test(mm[2])){ return ln; }
		return `${mm[1]}${convertCore(mm[2])}${mm[3]}`;
	}).join('\n');
}

function convertCore(core){
	const p = piece(core, false);
	if(p !== undefined){ return p; }
	if(/\s\s|[\t\n\r\f\v]/.test(core)){
		const q = piece(core.replace(/\s+/g, ' '), false);
		if(q !== undefined){ return q; }
	}
	if(core.indexOf('\n') >= 0){ const l = byLines(core); if(l !== undefined){ return l; } }
	const s = bySegments(core);
	if(s !== undefined){ return s; }
	noteMiss(core, curScope);
	return toJaKanji(core);
}

// 夹着行内元素的整行:对照 / 句式把整句译全了才算数;只译出其中一截的不如逐段转,原样退回(调用方据此不采用)
function wholeLine(core){
	lineTry = true;
	lineMiss = false;
	try{
		const p = piece(core, false);
		return p === undefined || lineMiss ? core : p;
	}finally{ lineTry = false; }
}

// scope:页面分区(见 scriptMode 的 I18N_SCOPE_ATTR)。帮助手册正文与页面同一套查法(手册对照排在全站之后)
// inHelp:手册里夹在两个加粗词之间、单独成节点的连接字
const HELP_LINK = { 和: 'と', 与: 'と', 跟: 'と', 及: 'と', 或: 'または', 以及: 'および' };
// 两个日文字之间不带空格的「·」(中文间隔号)换成日文中黒「・」;带空格的「 · 」是全站共用的分隔符,不动。
// 不用后行断言:macOS 12 的 WebKit 不认,写了整包解析失败
const JA_DOT = /([\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff々〆])·(?=[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff々〆])/g;
// 中文排版在数字与量词、「第」与数字之间留一格,日文不留:「8 歳」「第 3 宮」「2026 年 12 月 26 日」→ 紧排。
// 「3 日柱」「2 年運」一类后头接着干支 / 命理词的不是量词,不动
const JA_COUNT = /(\d) (?=(?:歳|年|か月|日|時間|時|分|秒|件|人|回|個|枚|度|条|種|行|段|位|倍|点|週|番|字|組|か所|ページ)(?![柱干支命運主破空]))/g;
const JA_MONTH = /(\d) (?=月(?: ?\d|日|生|$))/g;
const JA_ORD = /第 (?=\d)/g;
const JA_ORD_UNIT = /(第\d+) (?=(?:[宮爻局巻章節課卦籤首法旬図歩元会世]|ハウス|セクション))/g;
const JA_YMD = /([年月])  ?(?=\d{1,2}[月日])/g;
// 名词与后面的助词之间也不留(「坤2宮 にある」「南西 で」)。只收前面是假名 / 汉字 / 收括号的
const JA_PARTICLE = /([\u30a0-\u30ff\u3400-\u9fff々）」』]) (?=(?:にある|による|から|まで|より|または|および|[がはをにで]))/g;
// 「艮（北東)」:拼起来的一句里左右括号一全一半,按左边那个配
const MIXED_PAREN = /（([^（）()]*)\)|\(([^（）()]*)）/g;
function jaDots(s0){
	let s = /（[^（）()]*\)|\([^（）()]*）/.test(s0) ? s0.replace(MIXED_PAREN, (m, a, b)=>(a !== undefined ? `（${a}）` : `(${b})`)) : s0;
	if(s.indexOf(' ') >= 0){
		if(/\d/.test(s)){ s = s.replace(JA_ORD, '第').replace(JA_COUNT, '$1').replace(JA_MONTH, '$1').replace(JA_YMD, '$1').replace(JA_ORD_UNIT, '$1'); }
		s = s.replace(JA_PARTICLE, '$1');
	}
	return s.indexOf('·') < 0 ? s : s.replace(JA_DOT, '$1・');
}
export function toJa(text, scope, inHelp){
	const s = text === undefined || text === null ? '' : `${text}`;
	if(!s || !CJK.test(s)){ return s; }
	const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/);
	if(inHelp && HAS.call(HELP_LINK, m[2])){ return `${m[1]}${HELP_LINK[m[2]]}${m[3]}`; }
	enterScope(scope);
	try{
		// 夹着行内元素的整行没译全:原样退回(连「·」都不换),调用方才认得出「没对上」,不会拿原文盖掉逐段译好的
		if(MIXED_HOLE.test(m[2])){ const w = wholeLine(m[2]); return w === m[2] ? s : `${m[1]}${jaDots(w)}${m[3]}`; }
		return `${m[1]}${jaDots(convertCore(m[2]))}${m[3]}`;
	}finally{
		scopeTables = [];
		curScopes = [];
		curScope = undefined;
	}
}
// 只查整条:对照里收着这一整句(整段)的译文才给,不拆、不套句式。没有 → undefined
toJa.whole = (text, scope)=>{
	enterScope(scope);
	try{ const v = exact(`${text || ''}`.trim()); return typeof v === 'string' ? jaDots(v) : undefined; }
	finally{ scopeTables = []; curScopes = []; curScope = undefined; }
};
// 带占位的句子原样取它的日文句式(占位处要放图形的地方用;与英文那份同一口径)
toJa.pattern = (zh, scope)=>{
	const pages = `${scope || ''}`.split(/\s+/).filter(Boolean);
	const same = [...GEN_TEMPLATES, ...EXTRA_TEMPLATES].filter((r)=>r[0] === zh);
	const hit = same.find((r)=>r[2] && r[2].some((p)=>pages.indexOf(p) >= 0)) || same.find((r)=>!r[2]);
	return hit ? jaDots(hit[1]) : undefined;
};
// 这几个分区里自己写了译法的字(含「照汉字」):显示层据此不再连前面的字形整行去套「{0} 月 → {0} か月」一类句式
toJa.keepsInScope = (text, scope)=>{
	const key = `${text || ''}`.trim();
	return !!key && `${scope || ''}`.split(/\s+/).some((sc)=>sc && [GEN_SCOPED, EXTRA_SCOPED].some((t)=>HAS.call(t, sc) && HAS.call(t[sc], key)));
};

// 未翻译清单(按出现次数排;scope = 首次出现所在的页面分区);reset 清零。只读本次运行的统计
export function jaMisses(){
	return Array.from(misses.entries()).sort((a, b)=>b[1].count - a[1].count).map(([text, v])=>({ text, count: v.count, scope: v.scope }));
}
export function resetJaMisses(){
	misses.clear();
}
export function jaPhraseCount(){
	return Object.keys(GEN_PHRASES).length + Object.keys(EXTRA_PHRASES).length;
}
// 反查:屏幕上显示成假名的词(ニューヨーク / アメリカ)对应的原文(纽约 / 美国)。只收全站对照里原文是纯汉字短词、
// 译文带假名的条目(地名 / 国名一类),供日文档按屏幕所见检索(城市快搜)。先收前缀命中,不够再收包含命中
const KANA_RE = /[\u3040-\u30ff]/;
const SHORT_HAN_RE = /^[\u3400-\u9fff]{1,12}$/;
let kanaRev = null;
// 某个中文原词有没有假名译文(日文档城市列表:有就显示原词、交显示层换成片假名;没有就显示英文名,不出中文音译)
export function jaPhraseHasKana(zh){
	const v = HAS.call(GEN_PHRASES, zh) ? GEN_PHRASES[zh] : (HAS.call(EXTRA_PHRASES, zh) ? EXTRA_PHRASES[zh] : null);
	return typeof v === 'string' && KANA_RE.test(v);
}
// accept(原词) 为真的才收(城市检索只收城市名 / 地区名,不让「パ」「シ」先撞上一串术语占满名额)
export function jaPhraseSources(query, limit = 20, accept){
	const q = `${query || ''}`.trim();
	if(!q){ return []; }
	if(!kanaRev){
		kanaRev = [];
		[GEN_PHRASES, EXTRA_PHRASES].forEach((tab)=>Object.keys(tab).forEach((k)=>{
			const v = tab[k];
			if(typeof v === 'string' && SHORT_HAN_RE.test(k) && KANA_RE.test(v)){ kanaRev.push([v, k]); }
		}));
	}
	const head = [];
	const mid = [];
	for(const [v, k] of kanaRev){
		if(accept && !accept(k)){ continue; }
		if(v.startsWith(q)){ head.push(k); }else if(mid.length < limit && v.includes(q)){ mid.push(k); }
		if(head.length >= limit){ break; }
	}
	return head.concat(mid).slice(0, limit);
}
if(typeof window !== 'undefined'){
	window.__horosaI18nJa = { misses: jaMisses, reset: resetJaMisses, phraseCount: jaPhraseCount };
}

export default toJa;
