// 「验证」页两张选项表里能点的全部选项:条件按技法分(占星 / 八字 / 紫微 / 七政 / 基本资料),结果按生平的事分(各类事件 / 职业 / 基本资料)。
//   一项 = { id, side, cat, group, label(表里的字), text(嵌进句子的话), spec(命题文件里的判据), noun, tech, field, kw(搜得到的别名) }。
//   判据都是命题文件里通行的写法,导出到命令行照样判。现成的式子取自 claimCatalog;七政与四轴的几组在这里写(式子同样对着正文的固定表格)。
import { BAZI_GODS, BAZI_GOD_PLACES, BAZI_DAYS, BAZI_STRENGTHS, BAZI_PATTERNS, BAZI_STARS, BAZI_ANIMALS, baziGod, baziDay, baziStrength, baziPattern, baziStar, baziAnimal,
	ZIWEI_HOUSES, ZIWEI_MAIN, ZIWEI_AUX, ZIWEI_HUA, ziweiStar, ziweiHua, ziweiEmpty,
	ASTRO_BODIES, ASTRO_PLANETS, ASTRO_SIGNS, ASTRO_ASPECTS, astroSign, astroHouse, astroAspect,
	OCCUPATION_CHOICES, occupation, occupationLabel, eventSpec, genderIs, bornFrom, bornBefore } from '../../utils/verify/claimCatalog';
import { ALL_EVENT_TYPES } from '../../utils/verify/claimDraft';
import { FACT_PREFIX, EVENT_PREFIX, myChartFieldCatalog } from '../../utils/verify/myCharts';
import { EVENT_GROUPS, eventGroupOf } from '../../utils/astrodata/celebrityDirectory';
import { scoreItem } from '../../utils/commands/paletteSearch';

const tech = (technique, section, regex)=>({ technique, section, regex, flags: 'm' });
const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

// ── 占星 · 四轴 ──「宫位宫头」:| 第十宫 | 19˚双子7分;位于 火 界 |
const CUSPS = [['第十宫', '第十宫头（天顶）', '第十宫头'], ['第四宫', '第四宫头（天底）', '第四宫头'], ['第七宫', '第七宫头（下降）', '第七宫头']];
const cuspSign = (house, sign)=>tech('astrochart', '宫位宫头', `^\\| ${house} \\| \\d+.${sign}`);
const ANGULAR = [1, 4, 7, 10];
const HOUSE_SETS = [['角宫', ANGULAR], ['续宫', [2, 5, 8, 11]], ['果宫', [3, 6, 9, 12]]];

// ── 七政 ──「起盘信息」:命度:处女 21度18分(巳 · …);「宫位与二十八宿星曜」:| 丑—星纪—摩羯座—第5宫 | 斗 | 月 16˚斗10分;紫气 … |;
//   「星曜庙旺与星点动态」:| 土 | 巳 | 怒 | 留 |;「三主与化曜」:命主(宫主):水
// 同一个名字在各门里译法不同(太阳 = 紫微的星 / 天上的太阳):一行选项按自己那门取
export const I18N_SCOPE = { ziwei: 'ziwei verify', guolao: 'guolao verify' };
export const QZ_STARS = [['日', '太阳'], ['月', '月亮'], ['水', '水星'], ['金', '金星'], ['火', '火星'], ['木', '木星'], ['土', '土星'], ['紫气', '紫气'], ['暗月', '月孛'], ['罗睺', '罗睺'], ['计都', '计都']];
const QZ_HOUSES = ['命宫', '财帛宫', '兄弟宫', '田宅宫', '男女宫', '奴仆宫', '夫妻宫', '疾厄宫', '迁移宫', '官禄宫', '福德宫', '相貌宫'];
const QZ_STATUS = [['垣', '入垣'], ['庙', '入庙'], ['旺', '入旺'], ['乐', '居乐'], ['喜', '居喜'], ['怒', '居怒']];
const qzLife = (word, zhi)=>tech('guolao', '起盘信息', `^${word}：[^（\\n]*（${zhi} ·`);
const qzStar = (star, house)=>tech('guolao', '宫位与二十八宿星曜', `—第${house}宫 \\|[^|]*\\| (?:[^|]*；)?${star} `);
const qzMaster = (star)=>tech('guolao', '三主与化曜', `^命主\\((?:宫|度)主\\)：${star}`);
const qzStatus = (star, st)=>tech('guolao', '星曜庙旺', `^\\| ${star} \\| [^|]*\\| (?:[^|]*·)?${st}(?:·[^|]*)? \\|`);
const qzMove = (star, mv)=>tech('guolao', '星曜庙旺', `^\\| ${star} \\| [^|]*\\| [^|]*\\| [^|]*${mv}`);

// 起一门技法时只取判据要看的那几段(正文短得多)
export const TECH_SECTIONS = { bazi: ['四柱与三元', '五行力量', '格局', '神煞', '起盘信息'], ziwei: ['宫位总览'], astrochart: ['宫位宫头', '星与虚点', '相位'], guolao: ['起盘信息', '宫位与二十八宿星曜', '三主与化曜', '星曜庙旺'] };
export const TECH_LABEL = { astrochart: '占星', bazi: '八字', ziwei: '紫微', guolao: '七政' };
export const TECH_ORDER = ['bazi', 'ziwei', 'astrochart', 'guolao'];

const SIGN_EN = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
const BODY_EN = { 上升: 'Ascendant', 日: 'Sun', 月: 'Moon', 水: 'Mercury', 金: 'Venus', 火: 'Mars', 木: 'Jupiter', 土: 'Saturn', 天: 'Uranus', 海: 'Neptune', 冥: 'Pluto' };
const ASPECT_EN = { conj: 'conjunction', hard: 'square opposition', soft: 'trine sextile' };

const list = [];
const put = (o)=>{ list.push(o); return o; };
// 一格 = 一个分类;groups = 分类里先选哪一颗 / 哪一宫。group 的名字直接写在选项表上面那一排
function cat(side, key, label, groups){ return { side, key, label, groups: groups.map((g)=>({ key: g.key, label: g.label, note: g.note || '', multi: !!g.multi, items: g.items.map((x)=>put({ side, cat: key, catLabel: label, group: g.key, groupLabel: g.label, noun: false, tech: x.spec && x.spec.technique ? x.spec.technique : '', field: '', kw: '', ...x })) })) }; }

function astroCats(){
	const sign = cat('cond', 'astro.sign', '行星落座', ASTRO_BODIES.map(([b, bz])=>({ key: b, label: bz, items: ASTRO_SIGNS.map(([s, sz], i)=>({ id: `astro.sign.${b}.${s}`, label: sz, text: `${bz}在${sz}`, spec: astroSign(b, s), kw: `${BODY_EN[b]} in ${SIGN_EN[i]} ${BODY_EN[b]} ${SIGN_EN[i]}` })) })));
	const house = cat('cond', 'astro.house', '行星落宫', ASTRO_PLANETS.map(([b, bz])=>({ key: b, label: bz, multi: true, items: Array.from({ length: 12 }, (_, i)=>({ id: `astro.house.${b}.${i + 1}`, label: `第 ${i + 1} 宫`, text: `${bz}在第 ${i + 1} 宫`, spec: astroHouse(b, [i + 1]), house: i + 1, body: b, kw: `${BODY_EN[b]} house ${i + 1}` }))
		.concat(HOUSE_SETS.map(([nm, hs])=>({ id: `astro.house.${b}.${nm}`, label: `${nm}（${hs.join('、')}）`, text: `${bz}在第 ${hs.join('、')} 宫`, spec: astroHouse(b, hs), kw: `${nm} ${BODY_EN[b]} ${nm === '角宫' ? 'angular 四轴' : (nm === '续宫' ? 'succedent' : 'cadent')}` }))) })));
	const order = ASTRO_PLANETS.map((p)=>p[0]);
	const zhOf = (k)=>ASTRO_PLANETS.find((p)=>p[0] === k)[1];
	const aspect = cat('cond', 'astro.aspect', '相位', ASTRO_PLANETS.slice(0, -1).map(([a, az], ai)=>({ key: a, label: az, items: order.slice(ai + 1).reduce((all, b)=>all.concat(ASTRO_ASPECTS.map((x)=>({ id: `astro.aspect.${a}.${x.value}.${b}`, label: `${zhOf(b)} · ${x.label}`, parts: [zhOf(b), x.label], text: x.say(az, zhOf(b)), spec: astroAspect(a, x.value, b), kw: `${BODY_EN[a]} ${ASPECT_EN[x.value]} ${BODY_EN[b]}` }))), []) })));
	const angle = cat('cond', 'astro.angle', '四轴', CUSPS.map(([h, lb, say])=>({ key: h, label: lb, items: ASTRO_SIGNS.map(([s, sz], i)=>({ id: `astro.angle.${h}.${s}`, label: sz, text: `${say}在${sz}`, spec: cuspSign(h, s), kw: `${h === '第十宫' ? 'MC Midheaven' : (h === '第四宫' ? 'IC' : 'Descendant DSC')} ${SIGN_EN[i]}` })) }))
		.concat([{ key: 'ang', label: '角宫里的行星', items: ASTRO_PLANETS.map(([b, bz])=>({ id: `astro.angle.ang.${b}`, label: bz, text: `${bz}在第 ${ANGULAR.join('、')} 宫`, spec: astroHouse(b, ANGULAR), dup: true, kw: `angular ${BODY_EN[b]}` })) }]));
	return [sign, house, aspect, angle];
}
function baziCats(){
	const one = (key, label, items, make, say)=>cat('cond', `bazi.${key}`, label, [{ key: 'all', label: '', items: items.map((v)=>({ id: `bazi.${key}.${v}`, label: v, text: say(v), spec: make(v) })) }]);
	return [
		cat('cond', 'bazi.god', '十神', BAZI_GOD_PLACES.slice().reverse().map((p)=>({ key: p.value, label: p.label, items: BAZI_GODS.map(([k, zh])=>({ id: `bazi.god.${p.value}.${k}`, label: zh, text: p.say(zh), spec: baziGod(p.value, k) })) }))),
		one('day', '日主', BAZI_DAYS, baziDay, (v)=>`日主是${v}`),
		one('strength', '强弱', BAZI_STRENGTHS, baziStrength, (v)=>`日主${v}`),
		one('pattern', '格局', BAZI_PATTERNS, baziPattern, (v)=>`格局是${v}`),
		one('star', '神煞', BAZI_STARS, baziStar, (v)=>`四柱带${v}`),
		one('animal', '生肖', BAZI_ANIMALS, baziAnimal, (v)=>`生肖属${v}`),
	];
}
function ziweiCats(){
	const byHouse = (key, label, make)=>cat('cond', `ziwei.${key}`, label, ZIWEI_HOUSES.map((h)=>({ key: h, label: h, items: make(h) })));
	const star = (h, s)=>({ id: `ziwei.star.${h}.${s}`, label: s, text: `${h}有${s}`, spec: ziweiStar(h, s) });
	return [
		byHouse('main', '主星入宫', (h)=>ZIWEI_MAIN.map((s)=>star(h, s)).concat([{ id: `ziwei.empty.${h}`, label: '没有主星', text: `${h}没有主星`, spec: ziweiEmpty(h) }])),
		byHouse('aux', '辅星入宫', (h)=>ZIWEI_AUX.map((s)=>star(h, s))),
		byHouse('hua', '四化', (h)=>ZIWEI_HUA.map(([k, zh])=>({ id: `ziwei.hua.${h}.${k}`, label: zh, text: `${h}有${zh}`, spec: ziweiHua(h, k) }))),
	];
}
function qizhengCats(){
	const five = QZ_STARS.slice(2, 7); const seven = QZ_STARS.slice(0, 7);
	return [
		cat('cond', 'qz.life', '命度', [{ key: 'life', label: '命度在', items: BRANCHES.map((z)=>({ id: `qz.life.${z}`, label: z, text: `七政命度在${z}`, spec: qzLife('命度', z) })) }, { key: 'body', label: '身度在', items: BRANCHES.map((z)=>({ id: `qz.body.${z}`, label: z, text: `七政身度在${z}`, spec: qzLife('身度', z) })) }]),
		cat('cond', 'qz.master', '命主', [{ key: 'all', label: '', items: seven.map(([k, zh])=>({ id: `qz.master.${k}`, label: zh, text: `七政命主是${zh}`, spec: qzMaster(k) })) }]),
		cat('cond', 'qz.star', '星曜入宫', QZ_STARS.map(([k, zh])=>({ key: k, label: zh, items: QZ_HOUSES.map((h, i)=>({ id: `qz.star.${k}.${i + 1}`, label: h, text: `七政${zh}在${h}`, spec: qzStar(k, i + 1) })) }))),
		cat('cond', 'qz.status', '庙旺', seven.map(([k, zh])=>({ key: k, label: zh, items: QZ_STATUS.map(([s, lb])=>({ id: `qz.status.${k}.${s}`, label: lb, text: `七政${zh}${lb}`, spec: qzStatus(k, s) })) }))),
		cat('cond', 'qz.move', '逆留伏', [['逆', '逆行', '逆行'], ['留', '留', '留（停住不动）'], ['伏', '伏', '伏（近日看不见）']].map(([m, lb, tab])=>({ key: m, label: tab, items: five.map(([k, zh])=>({ id: `qz.move.${k}.${m}`, label: zh, text: `七政${zh}${lb}`, spec: qzMove(k, m) })) }))),
	];
}
const YEARS = [1850, 1900, 1920, 1940, 1960];
const SPANS = [[1800, 1849], [1850, 1899], [1900, 1919], [1920, 1939], [1940, 1959], [1960, 1979], [1980, 2009]];
function factCats(side){
	return [
		cat(side, 'fact.gender', '性别', [{ key: 'all', label: '', items: [['male', '男性'], ['female', '女性']].map(([v, zh])=>({ id: `${side}.fact.gender.${v}`, label: zh, text: zh, spec: genderIs(v), noun: true, field: 'gender', kw: v })) }]),
		cat(side, 'fact.born', '出生年代', [
			{ key: 'span', label: '哪些年', items: SPANS.map(([a, b])=>({ id: `${side}.fact.span.${a}`, label: `${a}–${b} 年`, text: `出生在 ${a}–${b} 年`, spec: { field: 'birthYear', gte: a, lte: b }, field: 'birthYear' })) },
			{ key: 'before', label: '哪年以前', items: YEARS.map((y)=>({ id: `${side}.fact.before.${y}`, label: `${y} 年以前`, text: `${y} 年以前出生`, spec: bornBefore(y), field: 'birthYear' })) },
			{ key: 'from', label: '哪年以后', items: YEARS.map((y)=>({ id: `${side}.fact.from.${y}`, label: `${y} 年以后`, text: `${y} 年以后出生`, spec: bornFrom(y), field: 'birthYear' })) },
		]),
	];
}
const EVENT_ORDER = ['love', 'family', 'work', 'health', 'death', 'mourning', 'social', 'money', 'crime', 'misc'];
function eventCats(){
	return EVENT_ORDER.map((k)=>EVENT_GROUPS.findIndex((g)=>g.key === k)).filter((i)=>i >= 0).map((i)=>[EVENT_GROUPS[i], i]).map(([g, i])=>cat('result', `event.${g.key}`, g.zh, [{ key: 'all', label: '', items: ALL_EVENT_TYPES.filter((t)=>eventGroupOf(t.en) === i).map((t)=>({ id: `event.${t.en}`, label: t.label, text: t.label, spec: eventSpec(t.value), field: 'event', kw: t.en })) }])).filter((c)=>c.groups[0].items.length);
}
function jobCats(){
	return [cat('result', 'job', '职业', OCCUPATION_CHOICES.map((g)=>({ key: g.label, label: g.label, items: g.items.map((o)=>({ id: `job.${o.key}`, label: o.zh, text: occupationLabel(o.key), spec: occupation(o.key), noun: true, field: 'job', kw: `${o.key} ${occupationLabel(o.key)}` })) })))];
}

// 两边的分类表(名人库样本)
export const COND_TREE = Object.freeze([
	{ head: '八字', cats: baziCats() }, { head: '紫微', cats: ziweiCats() }, { head: '占星', cats: astroCats() }, { head: '七政', cats: qizhengCats() }, { head: '基本资料', cats: factCats('cond') },
]);
export const RESULT_TREE = Object.freeze([{ head: '生平', cats: eventCats() }, { head: '职业', cats: jobCats() }, { head: '基本资料', cats: factCats('result') }]);
export const COND_OPTIONS = Object.freeze(list.filter((o)=>o.side === 'cond'));
export const RESULT_OPTIONS = Object.freeze(list.filter((o)=>o.side === 'result'));
Object.freeze(list);

// 「我的命盘」:盘面条件照旧;另有标签、命主实况、人生事件(都是命盘上记着的东西),随用随取
const yesOf = (field)=>({ field, eq: 'yes', unknown: true });
const reEsc = (x)=>`${x}`.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function myTrees(){
	const c0 = myChartFieldCatalog();
	// 同一类人生事件并成一组(目录里一件事一组)
	const evs = []; c0.events.forEach((g)=>{ const has = evs.find((x)=>x.label === g.label); if(has){ has.options = has.options.concat(g.options); }else{ evs.push({ ...g }); } });
	const c = { ...c0, events: evs };
	const mk = (side)=>{
		const tags = c.tags.length ? [{ side, key: 'my.tag', label: '标签', groups: [{ key: 'all', label: '', note: '', items: c.tags.map((t)=>({ side, cat: 'my.tag', catLabel: '标签', id: `${side}.tag.${t}`, label: t, userText: true, text: `标签是「${t}」`, spec: { field: '标签', regex: `(^|、)(${reEsc(t)})(、|$)` }, field: `标签：${t}`, noun: false, tech: '', kw: '' })) }] }] : [];
		const facts = c.facts.map((g)=>({ side, key: `my.${g.label}`, label: g.label.replace('命主实况 · ', ''), groups: [{ key: 'all', label: '', note: '', items: g.options.map((o)=>({ side, cat: `my.${g.label}`, catLabel: '命主实况', id: `${side}.${o.value}`, label: o.numeric ? `${o.label} ≥ 1` : o.label, text: o.numeric ? `命主实况「${o.label}」 ≥ 1` : `命主实况「${o.label}」是「是」`, spec: o.numeric ? { field: o.value, gte: 1, unknown: true } : yesOf(o.value), field: o.value, noun: false, tech: '', kw: '' })) }] }));
		const events = c.events.map((g)=>({ side, key: `my.${g.label}`, label: g.raw || g.label, groups: [{ key: 'all', label: '', note: '', items: g.options.map((o)=>({ side, cat: `my.${g.label}`, catLabel: '人生事件', id: `${side}.${o.value}`, label: o.label, text: `人生事件里有「${o.label}」`, spec: yesOf(o.value), field: o.value, noun: false, tech: '', kw: '' })) }] }));
		return { tags, facts, events };
	};
	const a = mk('cond'); const b = mk('result');
	const basic = (tree, side)=>[{ head: '基本资料', cats: (tree[tree.length - 1] || { cats: [] }).cats.concat((side === 'cond' ? a : b).tags) }];
	return {
		cond: COND_TREE.slice(0, -1).concat(basic(COND_TREE, 'cond')),
		result: [{ head: '人生事件', cats: b.events }, { head: '命主实况', cats: b.facts }].filter((g)=>g.cats.length).concat(basic(RESULT_TREE, 'result')),
	};
}
export const itemsOfTree = (tree)=>tree.reduce((all, g)=>g.cats.reduce((a, c)=>c.groups.reduce((x, y)=>x.concat(y.items), a), all), []);

// ── 判据认回是哪一项 ──
const plain = (v)=>JSON.stringify(v, Object.keys(v || {}).sort());
// 事件的写法带不带 flags 都认同一种;其余按键排序后逐字比
export const specKey = (s)=>{ if(!s || typeof s !== 'object'){ return ''; } if(s.event){ return `e|${s.event.type || ''}`; } return plain(s); };
let bySpec = null;
export function optionOfSpec(spec, side, extra){
	if(!bySpec){ bySpec = { cond: new Map(), result: new Map() }; list.forEach((o)=>{ if(!o.dup){ bySpec[o.side].set(specKey(o.spec), o); } }); }
	const k = specKey(spec);
	if(!k){ return null; }
	const m = bySpec[side === 'result' ? 'result' : 'cond'];
	return m.get(k) || (extra ? extra.find((o)=>specKey(o.spec) === k) || null : null);
}
// 事件在条件里(自己写)、盘面在结果里(自己写)也认得出说法
export const anyOptionOfSpec = (spec)=>optionOfSpec(spec, 'cond') || optionOfSpec(spec, 'result');

// 「第 9、12 宫」这种点了几个的:回 { body, houses }
const HOUSE_RE = /^\^\\\| (.) \\\(\(\?:(\d+(?:\|\d+)*)\)th;$/;
export function housesOf(spec){ const m = spec && spec.technique === 'astrochart' && spec.section === '星与虚点' ? HOUSE_RE.exec(`${spec.regex || ''}`) : null; return m ? { body: m[1], houses: m[2].split('|').map(Number) } : null; }
export function toggleHouse(spec, opt){
	const cur = housesOf(spec);
	if(!cur || cur.body !== opt.body){ return opt.spec; }
	const next = cur.houses.indexOf(opt.house) >= 0 ? cur.houses.filter((x)=>x !== opt.house) : cur.houses.concat(opt.house);
	return next.length ? astroHouse(opt.body, next) : null;
}

// 搜:名字、整句、分类名、拼音首字母、英文都认(与顶栏搜索同一套找法);从最像的排起,最多 limit 条
export function searchOptions(items, query, limit = 120){
	const q = `${query || ''}`.trim();
	if(!q){ return []; }
	const hits = [];
	items.forEach((o, i)=>{
		if(o.dup){ return; }
		const it = { title: o.text, keywords: `${o.label} ${o.kw}`, hint: `${o.catLabel} ${o.groupLabel || ''}` };
		const s = scoreItem(it, q);
		if(s >= 0){ hits.push({ o, i, s }); }
	});
	return hits.sort((a, b)=>(a.s - b.s) || (a.i - b.i)).slice(0, limit).map((x)=>x.o);
}
export { FACT_PREFIX, EVENT_PREFIX };
