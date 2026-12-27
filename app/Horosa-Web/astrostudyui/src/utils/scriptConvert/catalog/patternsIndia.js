// 印度盘一页里由引擎或页面拼出来的整行 → 英文。格式同 patternsSky.js;日文在 ../indiaJa.js,一条对一条。
import { need, ordinal, lcFirst } from './common';

const IN = ['indiachart'];
const P1 = { 日: 'Sun', 月: 'Moon', 火: 'Mars', 水: 'Mercury', 木: 'Jupiter', 金: 'Venus', 土: 'Saturn', 罗: 'Rahu', 计: 'Ketu' };
const SIGNS = '(白羊|金牛|双子|巨蟹|狮子|处女|天秤|天蝎|射手|摩羯|水瓶|双鱼)';
// 四组「态」:梵文名在前,意思在括号里(与报告里的写法一致)
const AGE = { 婴儿: 'Bala (infant)', 少年: 'Kumara (youth)', 青年: 'Yuva (adult)', 老年: 'Vriddha (old)', 死亡: 'Mrita (dead)' };
const WAKE = { 警觉: 'Jagrat (awake)', 梦: 'Swapna (dreaming)', 睡: 'Sushupti (asleep)' };
const MOOD = { 明耀: 'Deepta (blazing)', 安住: 'Swastha (content)', 欢喜: 'Mudita (delighted)', 安详: 'Shanta (calm)', 困弱: 'Deena (depressed)', 苦恼: 'Duhkhita (distressed)', 残损: 'Vikala (impaired)', 凶恶: 'Khala (wicked)', 愤激: 'Kopa (angry)' };
const ACT = { 卧: 'Sayana (lying down)', 坐: 'Upavesana (sitting)', 揉眼: 'Netrapani (hand on eyes)', 发光: 'Prakasana (shining)', 行进: 'Gamana (going)', 归来: 'Agamana (returning)', 在会: 'Sabha (in assembly)', 到来: 'Agama (arriving)', 进食: 'Bhojana (eating)', 欲舞: 'Nrityalipsa (wishing to dance)', 热切: 'Kautuka (eager)', 眠: 'Nidra (sleeping)' };
const FEEL = { 羞: 'Lajjita (ashamed)', 傲: 'Garvita (proud)', 饥: 'Kshudhita (starved)', 渴: 'Trishita (thirsty)', 喜: 'Mudita (delighted)', 扰: 'Kshobhita (agitated)' };
const one = (o)=>Object.keys(o).join('|');
const the = (p)=>(/^(Sun|Moon)$/.test(p) ? `the ${p}` : p);
const FROM = { 月: 'the Moon', 命: 'the Lagna', 日: 'the Sun', 上升: 'the Lagna', 月亮: 'the Moon', 金星: 'Venus' };
const and = (l)=>(l.length < 3 ? l.join(' and ') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);
const houses = (t)=>{ const l = t.match(/\d+/g) || []; return `${l.length > 1 ? 'houses' : 'house'} ${and(l)}`; };
const REL = { 友: 'Friend', 中: 'Neutral', 敌: 'Enemy', 临友: 'Friend', 临敌: 'Enemy', 大友: 'Great Friend', 大敌: 'Great Enemy' };
const GRAHA = '(太阳|月亮|火星|水星|木星|金星|土星|罗睺|计都)';
const DIG = { 精确旺相: 'exact exaltation', 旺相: 'exalted', 本三角: 'Moolatrikona', 本宫: 'own sign', 平常: 'neutral', 落陷: 'debilitated', 缺失: 'missing' };
const DIGS = `(${one(DIG)})`;

export const INDIA_PATTERNS = [
	// 前面带「· 」的是一行里接着写的一项
	[new RegExp(`^(· )?(${one(AGE)})$`), (m)=>`${m[1] || ''}${AGE[m[2]]}`, IN],
	[new RegExp(`^(· )?觉(${one(WAKE)})(?:/情(${one(MOOD)}))?$`), (m)=>`${m[1] || ''}${WAKE[m[2]]}${m[3] ? ` / ${MOOD[m[3]]}` : ''}`, IN],
	[new RegExp(`^/情(${one(MOOD)})$`), (m)=>` / ${MOOD[m[1]]}`, IN],
	[new RegExp(`^(· )?态(${one(ACT)})$`), (m)=>`${m[1] || ''}${ACT[m[2]]}`, IN],
	[new RegExp(`^(${one(FEEL)}) [A-Z][a-z]+$`), (m)=>FEEL[m[1]], IN],
	[/^主([日月火水木金土])星?$/, (m)=>`Lord ${P1[m[1]]}`, IN],
	// 西方盘的注记「狮子·定宫·主日」「主水庙」:主 = 这一座的主星
	[/^主([日月火水木金土])(庙|旺|落|陷)?$/, (m)=>`ruler ${P1[m[1]]}${{ 庙: ' in domicile', 旺: ' exalted', 落: ' in fall', 陷: ' in detriment' }[m[2]] || ''}`, ['astrochart', 'auxchart', 'jieqichart', 'relativechart', 'direction', 'germanytech', 'hellenastro']],
	[/^居 ([日月火水木金土罗计、 ]+)$/, (m)=>`occupied by ${and((m[1].match(/[日月火水木金土罗计]/g) || []).map((x)=>P1[x]))}`, IN],
	[/^(\d{1,2})视$/, (m)=>`${ordinal(Number(m[1]))} Aspect`, IN],
	[new RegExp(`^主照 · ${SIGNS}$`), (m, tr)=>`Primary Aspect · ${need(tr, m[1])}`, IN],
	[/^(?:动|利|甘露|时|吉|病|扰)·([A-Z][a-z]+) ([日月火水木金土])$/, (m)=>`${m[1]} · ${P1[m[2]]}`, IN],
	[/^落宫 (.+)$/, (m, tr)=>`placed there: ${m[1].split('/').map((x)=>need(tr, x)).join('/')}`, IN],
	[/^从([月命日])第 ?(\d+) ?宫$/, (m)=>`House ${m[2]} from ${FROM[m[1]]}`, IN],
	[new RegExp(`^从([月命日])第 ?(\\d+) ?宫 · ${SIGNS}$`), (m, tr)=>`House ${m[2]} from ${FROM[m[1]]} · ${need(tr, m[3])}`, IN],
	[/^(?:(吉位|凶位) )?· 被(.+)遮 Vedha$/, (m, tr)=>`${m[1] ? `${need(tr, m[1])} ` : ''}· Vedha obstruction by ${need(tr, m[2])}`, IN],
	[/^(.*?)（从月第 (\d+) 宫(?: · (吉位|凶位))?(?: · 被(.+)遮 Vedha)?）$/, (m, tr)=>`${m[1] ? `${need(tr, m[1])} ` : ''}(house ${m[2]} from the Moon${m[3] ? ` · ${lcFirst(need(tr, m[3]))}` : ''}${m[4] ? ` · Vedha obstruction by ${need(tr, m[4])}` : ''})`, IN],
	[/^(是|否)?（土星过月 (\d+) 宫）$/, (m)=>`${m[1] ? `${m[1] === '是' ? 'Yes' : 'No'} ` : ''}(Saturn transiting house ${m[2]} from the Moon)`, IN],
	[/^土星过月 (\d+) 宫$/, (m)=>`Saturn transiting house ${m[1]} from the Moon`, IN],
	[/^被(.+)遮 Vedha$/, (m, tr)=>`obstructed by ${need(tr, m[1])} (Vedha)`, IN],
	[/^过运日（([\d-]+)）大运主$/, (m)=>`Dasha Lord on Transit Date (${m[1]})`, IN],
	[new RegExp(`^${SIGNS}(吉|凶)$`), (m, tr)=>`${need(tr, m[1])} (${m[2] === '吉' ? 'benefic' : 'malefic'})`, IN],
	[/^界([\d.]+|—) 旺([\d.]+|—) 宫([\d.]+|—) 旬([\d.]+|—) 九([\d.]+|—)$/, (m)=>`Bounds ${m[1]} · Exaltation ${m[2]} · Sign ${m[3]} · Decan ${m[4]} · Navamsa ${m[5]}`, IN],
	[/^自然 (友|中|敌) · 临时 (临友|临敌) · 复合 (大友|友|中|敌|大敌)$/, (m)=>`Natural: ${REL[m[1]]} · Temporary: ${REL[m[2]]} · Compound: ${REL[m[3]]}`, IN],
	[/^(\d+) 曜$/, (m)=>`${m[1]} planet${m[1] === '1' ? '' : 's'}`, IN],
	[/^(奇偶|昼夜) (Oja|Nat)$/, (m)=>`${m[1] === '奇偶' ? 'Odd/Even' : 'Day/Night'} (${m[2]})`, IN],
	// Yoga 的依据:宫主互相关联、落宫、起算处不同的几个宫位
	[/^第(\d+)宫主(.+?)与第(\d+)宫主(.+?)(?:发生)?关联$/, (m, tr)=>`The ${ordinal(Number(m[1]))} lord, ${the(need(tr, m[2]))}, is linked with the ${ordinal(Number(m[3]))} lord, ${the(need(tr, m[4]))}`, IN],
	[/^第(\d+)宫主位于第(\d+)宫$/, (m)=>`The ${ordinal(Number(m[1]))} lord is in house ${m[2]}`, IN],
	[/^第(\d+)宫主(.+?)位于第(\d+)宫$/, (m, tr)=>`The ${ordinal(Number(m[1]))} lord, ${the(need(tr, m[2]))}, is in house ${m[3]}`, IN],
	[/^(.+?)同时掌管角宫\/三分宫：(第\d+宫(?:、第\d+宫)*)$/, (m, tr)=>`${need(tr, m[1])} rules both an angle and a trine: ${houses(m[2])}`, IN],
	[/^火星位于：((?:上升|月亮|金星)第\d+宫(?:、(?:上升|月亮|金星)第\d+宫)*)$/, (m)=>`Mars is in ${and(m[1].split('、').map((x)=>{ const [, a, n] = x.match(/^(上升|月亮|金星)第(\d+)宫$/); return `the ${ordinal(Number(n))} from ${FROM[a]}`; }))}`, IN],
	[/^七曜（不含罗睺\/计都）落于第([\d、]+)宫$/, (m)=>`The seven planets (without Rahu / Ketu) fall in ${houses(m[1])}`, IN],
	[new RegExp(`^${GRAHA}在${SIGNS}座?，状态为${DIGS}$`), (m, tr)=>`${need(tr, m[1])} is in ${need(tr, m[2])} (dignity: ${DIG[m[3]]})`, IN],
	[new RegExp(`^(?:第(\\d+)宫主)?${GRAHA}位于第(\\d+)宫，状态为${DIGS}$`), (m, tr)=>`${m[1] ? `The ${ordinal(Number(m[1]))} lord, ${the(need(tr, m[2]))},` : need(tr, m[2])} is in house ${m[3]} (dignity: ${DIG[m[4]]})`, IN],
	[new RegExp(`^状态为${DIGS}$`), (m)=>`dignity: ${DIG[m[1]]}`, IN],
	// 年盘三套年内大运、三旗、三档寿限的标题行
	[/^Mudda 年内大运（首主 (.+?)）$/, (m, tr)=>`Mudda Annual Dasha (first lord: ${need(tr, m[1])})`, IN],
	[/^年 Yoginī 大运（起 (\S+) · 年基 ([\d.]+) 日）$/, (m)=>`Yoginī Annual Dasha (starts from ${m[1]} · ${m[2]}-day year)`, IN],
	[/^Patyāyinī 年内大运（共 (\S+) 天）$/, (m)=>`Patyāyinī Annual Dasha (${m[1]} days in all)`, IN],
	[/^Tripataki 宿距三旗（年盘月宿 (.+?) 为基准）$/, (m)=>`Tripataki: Three Flags by Nakshatra Count (from the annual Moon’s nakshatra, ${m[1]})`, IN],
	[/^(长寿|中寿|短寿) (Purna|Madhya|Alpa)\((约?)(\d+)-(\d+)\)$/, (m)=>`${{ 长寿: 'Long Life', 中寿: 'Medium Life', 短寿: 'Short Life' }[m[1]]} ${m[2]} (${m[3] ? 'about ' : ''}${m[4]}–${m[5]})`, IN],
];
