// 验证页「现成的条件 / 结果」:点一下就写好的判据,以及把写好的判据认回人话。
//   条件 = 盘面要素(八字 / 紫微 / 占星),结果 = 生平事件、职业、资料。
// 每一条都是命题文件里通行的写法(看技法正文的哪一段、按什么式子找;或看简介 / 资料),不是另一种判据:
//   导出到命令行照样判,别人拿到命题文件看得见到底找的是什么。
// 式子对着各技法正文的固定表格写(行首的柱名 / 宫名 / 星名起算),不是整段里找字 —— 整段找字会撞上说明文字。
import { OCCUPATIONS, OCCUPATION_GROUPS } from '../astrodata/celebrityOccupations';
import { ALL_EVENT_TYPES } from './claimDraft';

const M = 'm';   // 逐行认
const tech = (technique, section, regex)=>({ technique, section, regex, flags: M });

// ── 八字 ──
// 「四柱与三元」表:| 年柱 | 庚子 | 癸伤 | 比·伤 | …(藏干逐个带十神;十神一格 = 天干十神 · 地支本气十神,日柱天干写「日元」)
export const BAZI_GODS = Object.freeze([['比', '比肩'], ['劫', '劫财'], ['食', '食神'], ['伤', '伤官'], ['才', '偏财'], ['财', '正财'], ['杀', '七杀'], ['官', '正官'], ['枭', '偏印'], ['印', '正印']]);
export const BAZI_GOD_PLACES = Object.freeze([
	Object.freeze({ value: 'gan', label: '天干透出', say: (g)=>`天干透出${g}`, re: (x)=>`^\\| [年月时]柱 \\| [^|]* \\| [^|]* \\| ${x}·` }),
	Object.freeze({ value: 'month', label: '月令', say: (g)=>`月令是${g}`, re: (x)=>`^\\| 月柱 \\| [^|]* \\| [^|]* \\| [^|·]*·${x} ` }),
	Object.freeze({ value: 'any', label: '四柱里有', say: (g)=>`四柱里有${g}`, re: (x)=>`^\\| [年月日时]柱 \\| [^|]* \\| (?:[^|]*${x}|[^|]* \\| ${x}·)` }),
]);
export const BAZI_DAYS = Object.freeze(['甲木', '乙木', '丙火', '丁火', '戊土', '己土', '庚金', '辛金', '壬水', '癸水']);
export const BAZI_STRENGTHS = Object.freeze(['身强', '中和', '身弱']);
export const BAZI_PATTERNS = Object.freeze(['正官格', '七杀格', '正财格', '偏财格', '正印格', '偏印格', '食神格', '伤官格', '建禄格', '阳刃格']);
export const BAZI_STARS = Object.freeze(['天乙贵人', '文昌贵人', '桃花', '红艳', '驿马', '华盖', '羊刃', '禄神', '将星', '孤辰', '寡宿', '学堂']);
export const BAZI_ANIMALS = Object.freeze(['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪']);
export const baziGod = (place, god)=>tech('bazi', '四柱与三元', BAZI_GOD_PLACES.find((p)=>p.value === place).re(god));
export const baziDay = (d)=>tech('bazi', '四柱与三元', `^\\| 日柱 \\| ${d.charAt(0)}`);
export const baziStrength = (s)=>tech('bazi', '五行力量', `^日主[^：]*：${s}`);
export const baziPattern = (p)=>tech('bazi', '格局', `^格局：${p}`);
export const baziStar = (s)=>tech('bazi', '神煞', `^[年月日时]柱：[^\\n]*[=、]${s}(?=[、；\\n]|$)`);
export const baziAnimal = (a)=>tech('bazi', '起盘信息', `^生肖：${a}`);

// ── 紫微 ──
// 「宫位总览」表:| 夫妻宫·绝 | 丁亥 | 106~115 | 武曲（生年权，命宫禄）·平、破军·平、… |
export const ZIWEI_HOUSES = Object.freeze(['命宫', '兄弟宫', '夫妻宫', '子女宫', '财帛宫', '疾厄宫', '迁移宫', '交友宫', '官禄宫', '田宅宫', '福德宫', '父母宫']);
export const ZIWEI_MAIN = Object.freeze(['紫微', '天机', '太阳', '武曲', '天同', '廉贞', '天府', '太阴', '贪狼', '巨门', '天相', '天梁', '七杀', '破军']);
export const ZIWEI_AUX = Object.freeze(['左辅', '右弼', '文昌', '文曲', '天魁', '天钺', '禄存', '天马', '擎羊', '陀罗', '火星', '铃星', '地空', '地劫', '红鸾', '天喜']);
export const ZIWEI_HUA = Object.freeze([['禄', '生年化禄'], ['权', '生年化权'], ['科', '生年化科'], ['忌', '生年化忌']]);
const zwRow = (h)=>`^\\| ${h}(?:·[^|]*)? \\| [^|]* \\| [^|]* \\| `;
export const ziweiStar = (house, star)=>tech('ziwei', '宫位总览', `${zwRow(house)}(?:[^|]*、)?${star}(?=[·（、 ])`);
export const ziweiHua = (house, hua)=>tech('ziwei', '宫位总览', `${zwRow(house)}[^|]*[（，]生年${hua}`);
export const ziweiEmpty = (house)=>tech('ziwei', '宫位总览', `${zwRow(house)}(?!(?:[^|]*、)?(?:${ZIWEI_MAIN.join('|')})[·（、 ])`);

// ── 占星 ──
// 「宫位宫头」:| 第一宫 | 12˚巨蟹29分；… |;「星与虚点」:| 火 (10th; 5R10R) | 0˚牡羊32分；… | — |;
// 「相位」的标准相位表:| 金 (…) | 90˚ | 天 (…) | 入相 | 7.01 |(末列是误差,星座相位那张表没有,认得开)
export const ASTRO_ASC = '上升';
export const ASTRO_BODIES = Object.freeze([[ASTRO_ASC, '上升'], ['日', '太阳'], ['月', '月亮'], ['水', '水星'], ['金', '金星'], ['火', '火星'], ['木', '木星'], ['土', '土星'], ['天', '天王星'], ['海', '海王星'], ['冥', '冥王星']]);
export const ASTRO_PLANETS = Object.freeze(ASTRO_BODIES.slice(1));
export const ASTRO_SIGNS = Object.freeze([['牡羊', '牡羊座'], ['金牛', '金牛座'], ['双子', '双子座'], ['巨蟹', '巨蟹座'], ['狮子', '狮子座'], ['室女', '室女座'], ['天秤', '天秤座'], ['天蝎', '天蝎座'], ['射手', '射手座'], ['摩羯', '摩羯座'], ['宝瓶', '宝瓶座'], ['双鱼', '双鱼座']]);
export const ASTRO_ASPECTS = Object.freeze([
	Object.freeze({ value: 'conj', label: '合相', deg: '0', say: (a, b)=>`${a}与${b}合相` }),
	Object.freeze({ value: 'hard', label: '刑或冲', deg: '(?:90|180)', say: (a, b)=>`${a}与${b}刑或冲` }),
	Object.freeze({ value: 'soft', label: '拱或六合', deg: '(?:60|120)', say: (a, b)=>`${a}与${b}拱或六合` }),
]);
export const astroSign = (body, sign)=>(body === ASTRO_ASC ? tech('astrochart', '宫位宫头', `^\\| 第一宫 \\| \\d+.${sign}`) : tech('astrochart', '星与虚点', `^\\| ${body} [^|]*\\| \\d+.${sign}`));
export const astroHouse = (body, houses)=>tech('astrochart', '星与虚点', `^\\| ${body} \\((?:${houses.slice().sort((a, b)=>a - b).join('|')})th;`);
const aspRow = (a, deg, b)=>`\\| ${a} [^|]*\\| ${deg}\\D? \\| ${b} [^|]*\\| [^|]* \\| [\\d.]+ \\|`;
export const astroAspect = (a, kind, b)=>{ const deg = ASTRO_ASPECTS.find((x)=>x.value === kind).deg; return tech('astrochart', '相位', `^(?:${aspRow(a, deg, b)}|${aspRow(b, deg, a)})`); };

// ── 职业 ──
// 名人库没有职业栏:按英文简介第一句「是一位……」里的职业名认,与「数据库」页的职业归类同一份词表。
//   「某某的妻子 / 儿子」以后说的是别人,不算;没有简介的人不知道职业,不进计数(unknown)
const VERB = '\\b(?:is|was|were|are|served|worked|serves|works)\\s';
const STOP = '\\.\\s|\\bwho\\b|\\bwhich\\b|\\bbest known\\b';
const KIN = '\\b(?:wife|husband|son|daughter|mother|father|sister|brother|widow|widower|mistress|child|grandson|granddaughter|grandchild|niece|nephew|cousin|spouse|consort) (?:of|to)\\b';
const LEAD = `(?:(?!${VERB})[\\s\\S])*${VERB}`;
const within = (kin)=>`(?:(?!${STOP}${kin ? '' : `|${KIN}`})[\\s\\S]){0,260}?`;
const occRegex = (re, kin)=>`${LEAD}${within(kin)}(?:${re})`;
const occSpec = (regex)=>({ field: 'summary', regex, flags: 'i', unknown: true });
// 「football player」在英美加澳以外的人身上是足球(与数据库页同一条规矩):这一句里提没提到美式足球的国别 / 联盟
const GRIDIRON = `${LEAD}${within(false)}\\b(?:American|Canadian|Australian|NFL|National Football League|gridiron)\\b`;
const FOOTBALLER = '\\bfootball (?:player|coach|manager)\\b';
// 「运动员」= 体育那一组的任一项
export const ANY_SPORT = 'athlete';
const SPORTS = (OCCUPATION_GROUPS.find((g)=>g.zh === '体育') || { items: [] }).items;
export function occupation(key){
	if(key === ANY_SPORT){ return occSpec(`^${occRegex(SPORTS.map((o)=>o.re).concat(FOOTBALLER).join('|'))}`); }
	const o = OCCUPATIONS.find((x)=>x.key === key);
	if(!o){ return null; }
	if(key === 'football'){ return occSpec(`^(?:${occRegex(o.re)}|(?!${GRIDIRON})${occRegex(FOOTBALLER)})`); }
	if(key === 'gridiron'){ return occSpec(`^(?:${occRegex(o.re.replace('|football player|football coach', ''))}|(?=${GRIDIRON})${occRegex(FOOTBALLER)})`); }
	return occSpec(`^${occRegex(o.re, key === 'royal')}`);
}
// 选择器里写的是哪一行(「棒球」「史学与考古」);嵌进句子里说的是哪种人(「如果是棒球运动员」「史学家或考古学家会更常见吗」)
const PERSON = Object.freeze({
	director: '导演或编剧', musician: '作曲家或演奏家', journalist: '记者或评论人', historian: '史学家或考古学家', scholar: '学者或教师', royal: '王室或贵族成员', lawyer: '律师或法官',
	engineer: '工程师或发明家', football: '足球运动员', gridiron: '美式足球或橄榄球运动员', baseball: '棒球运动员', basketball: '篮球运动员', tennis: '网球运动员', cyclist: '自行车运动员',
	racer: '赛车手', swimmer: '游泳或跳水运动员', winter: '冰雪项目运动员', track: '田径运动员', fighter: '拳击或格斗选手', sport: '其他项目的运动员', aviator: '飞行员或宇航员',
});
export const occupationLabel = (key)=>(key === ANY_SPORT ? '运动员' : (PERSON[key] || (OCCUPATIONS.find((x)=>x.key === key) || {}).zh || ''));
// 同一批人里每一千人约有几人是这一行(同下面生平事件的「每一千人」,只用来提示要取多少人)
const JOB_SHARE = Object.freeze({ actor: 116, director: 35, singer: 49, musician: 55, dancer: 7, comedian: 12, presenter: 19, producer: 17, model: 7, writer: 77, poet: 19, playwright: 10, journalist: 34, painter: 34, sculptor: 6, photographer: 4, architect: 5, designer: 8, scientist: 28, mathematician: 6, physician: 17, psychologist: 3, philosopher: 8, historian: 14, economist: 4, scholar: 35, astrologer: 1, politician: 69, royal: 9, soldier: 18, diplomat: 7, lawyer: 19, activist: 16, business: 23, engineer: 11, publisher: 4, chef: 2, athlete: 120, football: 31, gridiron: 14, baseball: 12, basketball: 6, tennis: 5, cyclist: 9, racer: 4, swimmer: 5, winter: 7, track: 6, fighter: 10, sport: 16, clergy: 14, aviator: 5, explorer: 2, socialite: 9, criminal: 6 });
export const OCCUPATION_CHOICES = Object.freeze(OCCUPATION_GROUPS.map((g)=>({ label: g.zh, items: (g.zh === '体育' ? [{ key: ANY_SPORT, zh: '运动员' }] : []).concat(g.items.map((o)=>({ key: o.key, zh: o.zh }))).map((o)=>({ ...o, per1000: JOB_SHARE[o.key] || 0 })) })));

// ── 资料 ──
export const genderIs = (g)=>({ field: 'gender', eq: g });
export const bornFrom = (y)=>({ field: 'birthYear', gte: y });
export const bornBefore = (y)=>({ field: 'birthYear', lte: y - 1 });

// ── 生平事件:常见的按事分组(其余类型在「自己写」里搜)──
//   每项后面的数 = 名人库 AA 级、有出生时刻的 45,704 人里,每一千人约有几人记着这件事(只用来提示要取多少人,不进判定)
const ev = (en, per1000)=>{ const t = ALL_EVENT_TYPES.find((x)=>x.en === en); return t ? { value: t.value, label: t.label, per1000 } : null; };
export const EVENT_CHOICES = Object.freeze([
	{ label: '感情', items: [ev('Relationship : Marriage', 103), ev('Relationship : Divorce dates', 21), ev('Death of Mate', 21)] },
	{ label: '事业', items: [ev('Work : Prize', 75), ev('Work : Published/ Exhibited/ Released', 56), ev('Work : New Job', 34), ev('Work : Gain social status', 31), ev('Work : New Career', 30), ev('Work : Retired', 15), ev('Work : Great Achievement', 12)] },
	{ label: '离世', items: [ev('Death by Disease', 73), ev('Death by Heart Attack', 21), ev('Death by Accident', 18), ev('Death by Homicide', 13), ev('Death by Suicide', 10)] },
	{ label: '家人与官非', items: [ev('Death of Father', 14), ev('Death of Mother', 10), ev('Crime : Trial dates', 11), ev('Crime : Arrest', 10)] },
].map((g)=>Object.freeze({ label: g.label, items: Object.freeze(g.items.filter(Boolean)) })));
export const eventSpec = (value)=>({ event: { type: value, flags: 'i' } });
const EVENT_SHARE = new Map(EVENT_CHOICES.reduce((all, g)=>all.concat(g.items), []).map((x)=>[x.value, x.per1000]));
// 选好的结果在名人库里每一千人约有几人(不知道 = 0)
export function resultShare(spec){
	if(spec && spec.event){ return EVENT_SHARE.get(`${spec.event.type || ''}`) || 0; }
	const hit = spec && spec.field === 'summary' ? catalogHit(spec) : null;
	return hit && hit.pick.tab === 'job' ? JOB_SHARE[hit.pick.value] || 0 : 0;
}

// ── 写好的判据 → 是哪一条(人话 + 选择器里该亮哪几个)──
const specKey = (s)=>(s && s.technique !== undefined ? `t|${s.technique}|${s.section || ''}|${s.regex || ''}` : (s && s.field === 'summary' ? `s|${s.regex || ''}` : ''));
let index = null;
function buildIndex(){
	const m = new Map();
	const add = (spec, text, pick, noun)=>m.set(specKey(spec), { text, pick, noun: !!noun });
	BAZI_GOD_PLACES.forEach((p)=>BAZI_GODS.forEach(([k, zh])=>add(baziGod(p.value, k), p.say(zh), { tab: 'bazi', group: 'god', place: p.value, value: k })));
	BAZI_DAYS.forEach((d)=>add(baziDay(d), `日主是${d}`, { tab: 'bazi', group: 'day', value: d }));
	BAZI_STRENGTHS.forEach((s)=>add(baziStrength(s), `日主${s}`, { tab: 'bazi', group: 'strength', value: s }));
	BAZI_PATTERNS.forEach((p)=>add(baziPattern(p), `格局是${p}`, { tab: 'bazi', group: 'pattern', value: p }));
	BAZI_STARS.forEach((s)=>add(baziStar(s), `四柱带${s}`, { tab: 'bazi', group: 'star', value: s }));
	BAZI_ANIMALS.forEach((a)=>add(baziAnimal(a), `生肖属${a}`, { tab: 'bazi', group: 'animal', value: a }));
	ZIWEI_HOUSES.forEach((h)=>{
		ZIWEI_MAIN.concat(ZIWEI_AUX).forEach((s)=>add(ziweiStar(h, s), `${h}有${s}`, { tab: 'ziwei', house: h, group: 'star', value: s }));
		ZIWEI_HUA.forEach(([k, zh])=>add(ziweiHua(h, k), `${h}有${zh}`, { tab: 'ziwei', house: h, group: 'hua', value: k }));
		add(ziweiEmpty(h), `${h}没有主星`, { tab: 'ziwei', house: h, group: 'empty', value: 'empty' });
	});
	ASTRO_BODIES.forEach(([k, zh])=>ASTRO_SIGNS.forEach(([sk, sz])=>add(astroSign(k, sk), `${zh}在${sz}`, { tab: 'astro', group: 'sign', body: k, value: sk })));
	ASTRO_PLANETS.forEach(([a, az], i)=>ASTRO_PLANETS.slice(i + 1).forEach(([b, bz])=>ASTRO_ASPECTS.forEach((x)=>add(astroAspect(a, x.value, b), x.say(az, bz), { tab: 'astro', group: 'aspect', body: a, other: b, value: x.value }))));
	[ANY_SPORT].concat(OCCUPATIONS.map((o)=>o.key)).forEach((k)=>add(occupation(k), occupationLabel(k), { tab: 'job', value: k }, true));
	return m;
}
const HOUSE_RE = /^\^\\\| (.) \\\(\(\?:(\d+(?:\|\d+)*)\)th;$/;
function housePick(spec){
	const h = spec && spec.technique === 'astrochart' && spec.section === '星与虚点' ? HOUSE_RE.exec(`${spec.regex || ''}`) : null;
	const p = h ? ASTRO_PLANETS.find((x)=>x[0] === h[1]) : null;
	if(!p){ return null; }
	const houses = h[2].split('|').map(Number);
	return { text: `${p[1]}在第 ${houses.join('、')} 宫`, noun: false, pick: { tab: 'astro', group: 'house', body: p[0], value: houses } };
}
// 资料里的两项:性别、出生年的早晚(写法简单,不进上面的表)
function factPick(spec){
	if(!spec || spec.technique !== undefined || spec.event){ return null; }
	if(spec.field === 'gender' && (spec.eq === 'male' || spec.eq === 'female')){ return { text: spec.eq === 'male' ? '男性' : '女性', noun: true, pick: { tab: 'fact', group: 'gender', value: spec.eq } }; }
	if(spec.field === 'birthYear' && spec.eq === undefined && spec.in === undefined && spec.regex === undefined){
		const a = Number(spec.gte); const b = Number(spec.lte);
		const lo = spec.gte !== undefined && Number.isFinite(a); const hi = spec.lte !== undefined && Number.isFinite(b);
		if(lo && hi){ return { text: `出生在 ${a}–${b} 年`, noun: false, pick: { tab: 'own' } }; }
		if(lo){ return { text: `${a} 年以后出生`, noun: false, pick: { tab: 'fact', group: 'from', value: a } }; }
		if(hi){ return { text: `${b + 1} 年以前出生`, noun: false, pick: { tab: 'fact', group: 'before', value: b + 1 } }; }
	}
	return null;
}
// 认得 = { text, pick, noun };不认得 = null。text = 句子里的说法;noun = 说的是「哪种人」(演员、女性),当条件时前面要加「是」
export function catalogHit(spec){
	const f = factPick(spec);
	if(f){ return f; }
	const k = specKey(spec);
	if(!k){ return null; }
	if(!index){ index = buildIndex(); }
	return index.get(k) || housePick(spec);
}
// 按简介第一句认职业的式子(词表改过以后,早先存下的断语认不回是哪一种职业,至少说得出看的是什么)
export const looksLikeOccupation = (spec)=>!!(spec && spec.field === 'summary' && `${spec.regex || ''}`.indexOf(VERB) >= 0);
