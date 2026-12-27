// 卜卦 / 西方择日 / 太乙格局 / 紫微成立条件 / 六爻占天时:引擎按盘拼出来的整行 → 英文。
// 格式同 patterns.js:[正则, 换法, 只在这些分区用]。一行里的各部分来自固定几张小表,名字(星 / 恒星 / 事项)再交给 tr。
import { need, ok, lcFirst, ordinal, cnNum, lunarMonth, DIR_EN, ELEM4_EN, ELEM5_EN, BRANCH_PY, STEM_PY, SY_EN, tySituation, XIU_PY, JIANCHU_EN, ZODIAC_EN, MON } from './common';
import { INDIA_PATTERNS } from './patternsIndia';
import { TIMING_PATTERNS } from './patternsTiming';
import { GUA_PATTERNS } from './patternsGua';
import { DESK_PATTERNS } from './patternsDesk';
import { WEST_PATTERNS } from './patternsWest';

const HOR = ['auxchart'];
const ZW = ['ziwei'];
const FS = ['fengshui'];
const PILLAR_EN = { 年: 'year', 月: 'month', 日: 'day', 时: 'hour' };
const DAY_GODS = { 青龙: 'Qing Long', 明堂: 'Ming Tang', 天刑: 'Tian Xing', 朱雀: 'Zhu Que', 金匮: 'Jin Kui', 天德: 'Tian De', 白虎: 'Bai Hu', 玉堂: 'Yu Tang', 天牢: 'Tian Lao', 玄武: 'Xuan Wu', 司命: 'Si Ming', 勾陈: 'Gou Chen' };   // 与黄历页同名
const LR_KEY = { 干: 'Day Stem', 支: 'Day Branch', 现: 'Present', 缺: 'Absent', 年命: 'Natal Year' };
const TAROT = ['tarot'];
const TAROT_ONE = { 肠: 'intestines', 胸: 'chest', 胆: 'gallbladder', 腹: 'belly', 头: 'head', 口: 'mouth', 胃: 'stomach', 肝: 'liver', 怒: 'anger', 笑: 'laughter' };
const TAROT_COURT = { '学徒(蓄而待学)': 'apprentice, ready to learn', '使者(赴新层级)': 'messenger to a new level', 内化掌握: 'inner mastery', 外化施行: 'outward application' };
const TAROT_NAME = /^(?:[火水风土日月金木]|太阳|月亮|[水金火木土]星|权杖.*|圣杯.*|宝剑.*|(?:钱|星)币.*|.+座)$|[A-Za-z]|愚人|魔术师|女祭司|皇后|皇帝|教皇|恋人|战车|隐士|倒吊人|死神|恶魔|高塔|审判/;   // 行星 / 元素 / 牌名是专名,不小写
const PLANET = { 太阳: 'Sun', 月亮: 'Moon', 水星: 'Mercury', 金星: 'Venus', 火星: 'Mars', 木星: 'Jupiter', 土星: 'Saturn' };
const PL = `(${Object.keys(PLANET).join('|')})`;
const SGN = '(白羊|金牛|双子|巨蟹|狮子|处女|天秤|天蝎|射手|摩羯|水瓶|双鱼)';
const STATE = { 有力: 'Strong', 失势: 'Debilitated', 中平: 'Average', 角宫: 'Angular', 果宫: 'Cadent' };
const ASPECT = { 合相: 'conjunction', 六合: 'sextile', '四分(刑)': 'square', 三合: 'trine', '对分(冲)': 'opposition', 合: 'conjunction', 刑: 'square', 拱: 'trine', 冲: 'opposition' };
const ASP = '(合相|六合|四分\\(刑\\)|三合|对分\\(冲\\))';
const ASP1 = '(六合|合|刑|拱|冲)';
const DIR4 = '([东西南北]{1,2})';
// 比较两造的一行:两边各是谁(「→ 某方占优」里的叫法放在句中,小写带冠词)
const SIDE = {
	本方: ['Own side', 'own side has'], 对方: ['Other side', 'the other side has'], 行人: ['Traveler', 'the traveler has'], 旅程: ['Journey', 'the journey has'],
	买方: ['Buyer', 'the buyer has'], 卖方: ['Seller', 'the seller has'], 求职者: ['Applicant', 'the applicant has'], '职位/上司': ['Post / superior', 'the post / superior has'], 问者: ['Querent', 'the querent has'], 所愿: ['The wish', 'the wish has'],
	对象: ['Partner', 'the partner has'], 本人: ['Querent', 'the querent has'], '暗敌/禁锢': ['Secret enemies / confinement', 'the secret enemies / confinement have'],
};
const SD = `(${Object.keys(SIDE).join('|')})`;
const STATES = `(有力|失势|中平)(?:·(角宫|果宫))?(·逆行)?(·燃烧)?`;
const PSTATE = `${PL}·${STATES}`;
const stateEn = (a, b, r, c)=>`${STATE[a]}${b ? ` · ${STATE[b]}` : ''}${r ? ' · Retrograde' : ''}${c ? ' · Combust' : ''}`;
const re = (...x)=>new RegExp(`^${x.join('')}$`);
const each = (t, tr, fn = (x)=>x, sep = '、')=>{ const l = t.split(sep).map((x)=>tr(x)); return l.every(ok) ? l.map(fn) : undefined; };
// 接在 and / or 后面的半句:句首的虚词改小写,星名、宫名照旧大写
export const midClause = (t)=>(/^(The|None|At|Neither|Any|No|All|Both|Only|With|Without) /.test(t) ? lcFirst(t) : t);

const andList = (l)=>(l.length < 3 ? l.join(' and ') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);

// 一掌经的农历注:「（闰月排作5月）」「（节气排作5月）」
const lunarNote = (why, n)=>(why ? ` (${why === '闰月' ? 'leap month counted as month' : 'by solar term, month'} ${n})` : '');
export const SKY_PATTERNS = [
	...INDIA_PATTERNS,
	...TIMING_PATTERNS,
	...GUA_PATTERNS,
	...DESK_PATTERNS,
	...WEST_PATTERNS,
	// 按住时间框拖动时的气泡:报的是那一刻的月 / 日 / 时,不是几个月、几天
	[/^(前)?(\d+) ([年月日时分秒])$/, (m)=>({ 年: `${m[2]}${m[1] ? ' BCE' : ''}`, 月: MON[m[2] - 1], 日: `Day ${m[2]}`, 时: `Hour ${m[2]}`, 分: `Min ${m[2]}`, 秒: `Sec ${m[2]}` }[m[3]]), ['scrubtime']],
	// 360 天档的名义岁段(过了一百岁也认);前面没有「名义」字样、数目过两百的当纪年,不动
	[/^(名义：)?(\d+)年(?:(\d+)个月)? - (\d+)年(?:(\d+)个月)?$/, (m)=>(!m[1] && Number(m[4]) > 200 ? undefined : `${m[1] ? 'Nominal: ' : ''}${m[2]} yr${m[3] ? ` ${m[3]} mo` : ''} - ${m[4]} yr${m[5] ? ` ${m[5]} mo` : ''}`), ['direction', 'returntimeline']],
	// 藏历日期:月是阴历月,不写成西历月名
	[/^(\d+) 年 (闰)?(\d+) 月 (\d+) 日(\(重日\))?(?:\(本日跳过 (\d+) 日\))?$/, (m)=>`Year ${m[1]}, ${m[2] ? 'leap ' : ''}month ${m[3]}, day ${m[4]}${m[5] ? ' (repeated day)' : ''}${m[6] ? ` (day ${m[6]} skipped)` : ''}`, ['dongya', 'mingother']],
	[/^([男女])命 · ([子丑寅卯辰巳午未申酉戌亥])（(.)）年 农历(闰)?(\d+)月(\d+)日 ([子丑寅卯辰巳午未申酉戌亥])时(?:（(闰月|节气)排作(\d+)月）)?$/, (m)=>(ZODIAC_EN[m[3]] ? `${m[1] === '男' ? 'Male' : 'Female'} Chart · ${BRANCH_PY[m[2]]} (${ZODIAC_EN[m[3]]}) Year, Lunar ${m[4] ? 'Leap ' : ''}${ordinal(Number(m[5]))} Month, Day ${m[6]}, ${BRANCH_PY[m[7]]} Hour${lunarNote(m[8], m[9])}` : undefined), ['yizhangjing', 'mingother']],
	[/^(闰)?(\d+)月(\d+)日 ([子丑寅卯辰巳午未申酉戌亥])时(?:（(闰月|节气)排作(\d+)月）)?$/, (m)=>`${m[1] ? 'Leap ' : ''}${ordinal(Number(m[2]))} Month, Day ${m[3]}, ${BRANCH_PY[m[4]]} Hour${lunarNote(m[5], m[6])}`, ['mingother']],
	// 设置项写成一行(「博弈分析：关闭」):这里的开、关是状态,不是按钮
	[/^([^：:。；，]{2,14})[：:]\s*(关闭|开启|启用)$/, (m, tr)=>`${need(tr, m[1])}: ${m[2] === '关闭' ? 'Off' : 'On'}`],
	// 南极神数·星图(第 2 至 18 图):图号、宫、建除配宿与度数;下面两行是密码的解与底本的提示
	[/^星图(\d+) ([子丑寅卯辰巳午未申酉戌亥])宫 ([建除满平定执破危成收开闭])([角亢氐氏房心尾箕斗牛女虚危室壁奎娄胃昴毕觜参井鬼柳星张翼轸])([\d.]+)度。?$/, (m)=>`Chart ${m[1]}, ${BRANCH_PY[m[2]]} palace: ${JIANCHU_EN[m[3]]} · ${XIU_PY[m[4].replace('氏', '氐')]} ${m[5]}°.`, ['shusuan']],
	[/^密码解：(.+?)。?$/, (m, tr)=>`Code meaning: ${need(tr, m[1])}`, ['shusuan']],
	[/^([初一二三四五六七八九十])刻（十二刻·斗宫补刻；八刻天干与九十六局只列到八刻）$/, (m)=>`Ke ${m[1] === '初' ? 1 : cnNum(m[1])} (12 Ke · Dou Palace added ke; the eight-ke stems and ninety-six patterns list only up to ke 8)`, ['shusuan']],
	// —— 卜卦:两造对照、状态串、某宫主是谁 ——
	[re(SD, '（(\\d+)宫）（', PSTATE, '） 对 ', SD, '（(\\d+)宫）（', PSTATE, '） → (?:(双方旗鼓相当)|', SD, '（\\d+宫）占优)。'), (m)=>{
		const side = (i)=>`${SIDE[m[i]][0]} (${ordinal(Number(m[i + 1]))} house: ${PLANET[m[i + 2]]} · ${stateEn(m[i + 3], m[i + 4], m[i + 5], m[i + 6])})`;
		return `${side(1)} vs. ${side(8)} → ${m[15] ? 'evenly matched' : `${SIDE[m[16]][1]} the advantage`}.`;
	}, HOR],
	[re(PSTATE), (m)=>`${PLANET[m[1]]} · ${stateEn(m[2], m[3], m[4], m[5])}`, HOR],
	[re(STATES), (m)=>stateEn(m[1], m[2], m[3], m[4]), HOR],
	[re(PL, '(?=·)(·逆行)?(·燃烧)?(·陷弱)?'), (m)=>`${PLANET[m[1]]}${m[2] ? ' · retrograde' : ''}${m[3] ? ' · combust' : ''}${m[4] ? ' · debilitated' : ''}`],
	[re('(.+?) ＝ (\\d+)宫主(?: ', PL, ')?'), (m, tr)=>{ const a = tr(m[1]); return ok(a) ? `${a} = ${ordinal(Number(m[2]))} ruler${m[3] ? ` ${PLANET[m[3]]}` : ''}` : undefined; }, HOR],
	[re('(.+?)：', PL, '（落', SGN, '）(?:（性情(.+?)）)?'), (m, tr)=>{ const a = tr(m[1]); const s = tr(m[3]); const n = m[4] ? tr(m[4]) : ''; return ok(a) && ok(s) && ok(n) ? `${a[0].toUpperCase()}${a.slice(1)}: ${PLANET[m[2]]} (in ${s})${n ? ` (temperament: ${n.toLowerCase()})` : ''}` : undefined; }, HOR],
	[re('落 ', SGN, '座 · 第(\\d+)宫 · (角宫·有力|续宫·中等|果宫·偏弱) · (入庙旺·有力|尊贵平平|落陷失势·无力)(?: · (逆行)?(?:\\/|(?=[燃日居]))?(燃烧受灼|日光束下|居日心·极强)?)?'), (m, tr)=>{
		const s = tr(m[1]); if(!ok(s)){ return undefined; }
		const more = [m[5] ? 'Retrograde' : '', { 燃烧受灼: 'Combust', 日光束下: 'Under the Beams', '居日心·极强': 'Cazimi · very strong' }[m[6]] || ''].filter(Boolean).join(' / ');
		return `In ${s} · H${m[2]} · ${{ '角宫·有力': 'Angular · strong', '续宫·中等': 'Succedent · medium', '果宫·偏弱': 'Cadent · rather weak' }[m[3]]} · ${{ '入庙旺·有力': 'Dignified · strong', 尊贵平平: 'Average dignity', '落陷失势·无力': 'Debilitated · weak' }[m[4]]}${more ? ` · ${more}` : ''}`;
	}, HOR],
	[re('(命主\\/事项|命主|事项)·', PL), (m)=>`${{ 命主: 'Chart ruler', 事项: 'Quesited', '命主/事项': 'Chart ruler / quesited' }[m[1]]} · ${PLANET[m[2]]}`],
	[re(PL, '：(月亮在燃烧之路.+|月亮落陷于.+)'), (m, tr)=>{ const t = tr(m[2]); return ok(t) ? `${PLANET[m[1]]}: ${t}` : undefined; }],
	[re('月 ?接下来会 ', PL, '（', ASP, '，还差 ([\\d.]+)°(，月亮换座后才成)?）( → 事情走向\\/将发生)?'), (m)=>`The Moon next meets ${m[1] === '太阳' ? 'the Sun' : PLANET[m[1]]} (${ASPECT[m[2]]}, ${m[3]}° to go${m[4] ? '; complete only after the Moon changes sign' : ''})${m[5] ? ' → where the matter is heading' : ''}`],
	[re('月亮升格条件命中：(.+) → 判读时月亮可升为主象征。'), (m, tr)=>{ const l = each(m[1], tr, lcFirst); return l ? `Moon promotion conditions met: ${l.join(', ')} → the Moon may be promoted to main significator in judgment.` : undefined; }],
	[re('完成度：(.+)'), (m, tr)=>{ const t = tr(m[1]); return ok(t) ? `Degree of completion: ${lcFirst(t)}` : undefined; }],
	[re('(.+?)（按(汇集较慢腿|传递腿)：', PL, '→', PL, '折算）'), (m, tr)=>{ const t = tr(m[1]); return ok(t) ? `${t} (timed by the ${m[2] === '传递腿' ? 'translating leg' : 'slower leg of the collection'}: ${PLANET[m[3]]} → ${PLANET[m[4]]})` : undefined; }],
	[/^(\d+)\. (.+?)(?:（(已救济)）|（可救济：(.+)）)$/, (m, tr)=>{ const t = tr(m[2]); const l = m[4] ? each(m[4], tr, lcFirst, '；') : []; return ok(t) && l ? `${m[1]}. ${t} (${m[3] ? 'mitigated' : `can be mitigated by: ${l.join('; ')}`})` : undefined; }],
	// 应期:约几天 / 周 / 月 / 年
	[/^约 ([\d.]+) (天|周|月|年)(，且征象星居果宫固定座 → 应期极久、事多迁延难期（数目仅供参考）|（征象星距准确相位 ([\d.]+)°；南纬延长、北纬缩短）)$/, (m)=>`About ${m[1]} ${{ 天: 'day', 周: 'week', 月: 'month', 年: 'year' }[m[2]]}${m[1] === '1' ? '' : 's'}${m[4] ? ` (significators ${m[4]}° from exact aspect; longer in south latitude, shorter in north)` : ', and the significators are cadent in fixed signs → the timing is very long, with much delay, and hard to date (the number is only a guide)'}`],
	// 痣记验证:某座 → 部位 · 左右 · 前后 · 上下
	[re('(上升座|上升定位星所落座|六宫头座|六宫主所落座|月亮所落座)（', SGN, '座?）→ (.+?)(?: · (左侧|右侧))?(?: · 身体(前面|后面))?(?: · (上方|中间|下方))?'), (m, tr)=>{
		const [a, s, l] = [m[1], m[2], m[3]].map((x)=>tr(x)); if(![a, s, l].every(ok)){ return undefined; }
		const more = [{ 左侧: 'left side', 右侧: 'right side' }[m[4]], { 前面: 'front of the body', 后面: 'back of the body' }[m[5]], { 上方: 'upper part', 中间: 'middle part', 下方: 'lower part' }[m[6]]].filter(Boolean);
		return [`${a} (${s}) → ${lcFirst(l)}`, ...more].join(' · ');
	}, HOR],
	// 失物 / 盗贼 / 方位
	[/^(偏年轻|偏年长)；(男性倾向|女性倾向|不定)(（逆行\/停滞 → 偏年长）)?$/, (m)=>`${m[1] === '偏年轻' ? 'Younger' : 'Older'}; ${{ 男性倾向: 'likely male', 女性倾向: 'likely female', 不定: 'sex uncertain' }[m[2]]}${m[3] ? ' (retrograde / stationary → older)' : ''}`],
	[re('上升所落面象：(.+?)；盗贼星 ', PL, '：(.+?)(。)?'), (m, tr)=>{ const a = tr(m[1]); const b = tr(m[3]); return ok(a) && ok(b) ? `Image of the Ascendant’s face: ${lcFirst(a)}; thief’s significator ${PLANET[m[2]]}: ${lcFirst(b)}${m[4] ? '.' : ''}` : undefined; }],
	[re('(.+?)征象星落([火土风水])象 → 方位偏', DIR4, '（(.+?)）(。)?'), (m, tr)=>{ const a = tr(m[1]); const p = tr(m[4]); return ok(a) && ok(p) ? `${{ 小活物: 'Small animals' }[m[1]] || a}: significator in ${/[风土]/.test(m[2]) ? 'an' : 'a'} ${ELEM4_EN[m[2]].toLowerCase()} sign → toward the ${DIR_EN[m[3]].toLowerCase()} (${lcFirst(p)})${m[5] || ''}`.replace(/。$/, '.') : undefined; }],
	[re('月亮（线索）方位：偏', DIR4, '（(.+?)）。'), (m, tr)=>{ const p = tr(m[2]); return ok(p) ? `Moon (clue) direction: toward the ${DIR_EN[m[1]].toLowerCase()} (${lcFirst(p)}).` : undefined; }],
	[re('月亮象限方位：', DIR4, '(?:；元素方位：', DIR4, ')?'), (m)=>`The Moon’s quarter: ${DIR_EN[m[1]].toLowerCase()}${m[2] ? `; direction by element: ${DIR_EN[m[2]].toLowerCase()}` : ''}`],
	// —— 恒星会合(星义里自带括号)、择日各行 ——
	[/^(.+?) 会合(凶恒星|吉恒星|凶性恒星|王者恒星)? ([^（(]+(?:[（(](?:M\d+|牛郎)[)）])?)(?:[（(](.+?)[)）])?(?:[（(]四王者·([东西南北])方守望[)）])?$/, (m, tr)=>{
		const who = tr(m[1]); const star = tr(m[3]); const t = m[4] ? tr(m[4]) : '';
		return ok(who) && ok(star) && ok(t) ? `${who} conjunct ${{ 凶恒星: 'malefic fixed star ', 吉恒星: 'benefic fixed star ', 凶性恒星: 'the malefic star ', 王者恒星: 'the royal star ' }[m[2]] || ''}${star}${t ? ` (${t})` : ''}${m[5] ? ` (Royal Star, Watcher of the ${DIR_EN[m[5]]})` : ''}` : undefined;
	}],
	[/^(.+?)择日：([^（]+(?:（含红线）)?)（(-?\d+) 分）。(?:主要代价：(.+)。)?$/, (m, tr)=>{ const a = tr(m[1]); const b = tr(m[2]); const c = m[4] ? each(m[4], tr) : []; return ok(a) && ok(b) && c ? `Election for ${a.toLowerCase()}: ${b} (${m[3]} pts).${c.length ? ` Main costs: ${c.join('; ')}.` : ''}` : undefined; }],
	[re('现值 ', PL, ' 之时、', PL, ' 之日(?:；此时主题：(.+))?'), (m, tr)=>{ const l = m[3] ? each(m[3], tr, lcFirst, ' / ') : []; return l ? `Now: hour of ${PLANET[m[1]]}, day of ${PLANET[m[2]]}${l.length ? `; themes of this hour: ${l.join('; ')}` : ''}` : undefined; }],
	[re(PL, '(?:·', PL, ')(?:·', PL, ')?(?:·', PL, ')?(?:·', PL, ')?(?:·', PL, ')?(?:·', PL, ')?'), (m)=>m[0].split('·').map((x)=>PLANET[x]).join(' · ')],
	[re('(；)?受(吉星|凶星)', PL, ASP1, '(?:、', PL, ASP1, ')?(?:；受(吉星|凶星)', PL, ASP1, '(?:、', PL, ASP1, ')?)?'), (m)=>{
		const by = (k, i)=>`${k === '吉星' ? 'benefic' : 'malefic'} ${PLANET[m[i]]} (${ASPECT[m[i + 1]]})${m[i + 2] ? ` and ${PLANET[m[i + 2]]} (${ASPECT[m[i + 3]]})` : ''}`;
		return `${m[1] ? '; ' : ''}aspected by ${by(m[2], 3)}${m[7] ? ` and by ${by(m[7], 8)}` : ''}`;
	}],
	[re('月落 (?:', SGN, ' )?(\\d+) 宫'), (m, tr)=>{ const s = m[1] ? tr(m[1]) : ''; return ok(s) ? `Moon in ${s ? `${s}, ` : ''}H${m[2]}` : undefined; }],
	[re('自然征象星 ', PL, ' (顺行|逆行)'), (m)=>`Natural significator ${PLANET[m[1]]} ${m[2] === '顺行' ? 'direct' : 'retrograde'}`],
	[re('凶星 ', PL, ' 受克入角宫'), (m)=>`Malefic ${PLANET[m[1]]} afflicted and angular`],
	[re(PL, '\\((-?\\d+)\\)、', PL, '\\((-?\\d+)\\)(?:、', PL, '\\((-?\\d+)\\))?'), (m)=>`${PLANET[m[1]]} (${m[2]}), ${PLANET[m[3]]} (${m[4]})${m[5] ? `, ${PLANET[m[5]]} (${m[6]})` : ''}`],
	// —— 命主实况的数目条件 ——
	[/^命主实况「(.+)」 ?(≥|≤|＝|=|>|<|≠) ?(-?\d+)$/, (m, tr)=>{ const a = tr(m[1]); return ok(a) ? `Life fact “${a}” ${m[2]} ${m[3]}` : undefined; }],
	// 太乙:将、目与太乙的位置(囚掩格关对、迫击、提挟),简繁写法都认
	[/^(?:文昌|始[击擊]|[主客][大参參][将將])[^，。；（）]{1,14}$/, (m)=>tySituation(m[0])],
	// —— 紫微格局的成立条件 ——
	[/^生年 (.+?) 皆会命三方$/, (m, tr)=>{ const l = each(m[1], tr); return l ? `The birth-year ${l.length === 1 ? `${l[0]} meets` : `${andList(l)} all meet`} the Life triad` : undefined; }, ZW],
	[/^([^、]+) 至少 1 颗会命三方$/, (m, tr)=>{ const a = tr(m[1]); return ok(a) ? `${a} meets the Life triad` : undefined; }, ZW],
	[/^(.+?) 至少 (\d+) 颗会命三方$/, (m, tr)=>{ const l = each(m[1], tr); return l ? `At least ${m[2]} of ${l.join(', ')} ${m[2] === '1' ? 'meets' : 'meet'} the Life triad` : undefined; }, ZW],
	[/^(.+?) 皆不会命三方$/, (m, tr)=>{ const l = each(m[1], tr); return !l ? undefined : l.length === 1 ? `${l[0]} does not meet the Life triad` : l.length === 2 ? `Neither ${l[0]} nor ${l[1]} meets the Life triad` : `None of ${l.join(', ')} meets the Life triad`; }, ZW],
	[/^命宫坐 ([子丑寅卯辰巳午未申酉戌亥](?:、[子丑寅卯辰巳午未申酉戌亥])*) 宫$/, (m)=>`Life Palace sits in ${m[1].split('、').map((x)=>BRANCH_PY[x]).join(' or ')}`, ZW],
	[/^命宫或对宫逢 ([^、]+)$/, (m, tr)=>{ const a = tr(m[1]); return ok(a) ? `${a} in the Life Palace or opposite it` : undefined; }, ZW],
	[/^命宫或对宫逢 (.+)$/, (m, tr)=>{ const l = each(m[1], tr); return l ? `Any of ${l.join(', ')} in the Life Palace or opposite it` : undefined; }, ZW],
	[/^([^与、]+)与生年([^夹]+)夹(.+)$/, (m, tr)=>{ const l = [m[1], m[2], m[3]].map((x)=>tr(x)); return l.every(ok) ? `${l[0]} and the birth-year ${l[1]} on both sides of ${l[2]}` : undefined; }, ZW],
	// —— 六爻占天时 / 小成图 ——
	[/^(世|应) ([子丑寅卯辰巳午未申酉戌亥])([木火土金水])、卦身 ([子丑寅卯辰巳午未申酉戌亥])([木火土金水])$/, (m)=>`${SY_EN[m[1]]} (${BRANCH_PY[m[2]]} ${ELEM5_EN[m[3]]}), hexagram body (${BRANCH_PY[m[4]]} ${ELEM5_EN[m[5]]})`, ['guazhan']],
	[/^(\d)爻 ([子丑寅卯辰巳午未申酉戌亥])([木火土金水]) 克 (\d)爻 ([子丑寅卯辰巳午未申酉戌亥])([木火土金水])$/, (m)=>`Line ${m[1]} ${BRANCH_PY[m[2]]} ${ELEM5_EN[m[3]]} controls Line ${m[4]} ${BRANCH_PY[m[5]]} ${ELEM5_EN[m[6]]}`, ['guazhan']],
	[/^六爻皆(阴|阳)，(有|无)动爻$/, (m)=>`All six lines are ${m[1] === '阴' ? 'yin' : 'yang'}, ${m[2] === '有' ? 'with' : 'without'} moving lines`, ['guazhan']],
	// 双环盘悬停提示:哪一族、哪两点
	[/^(配偶|子女|兄弟姊妹|朋友|上司|宠物|父母|第(\d+)宫人)的(.+)$/, (m, tr)=>`${m[2] ? `House ${m[2]} person’s` : { 配偶: 'Spouse’s', 子女: 'Children’s', 兄弟姊妹: 'Siblings’', 朋友: 'Friend’s', 上司: 'Superior’s', 宠物: 'Pet’s', 父母: 'Parents’' }[m[1]]} ${need(tr, m[3]).toLowerCase()}`, ['auxchart']],
	[/^叠合 (\d+)：(.+?)\(([^()]+)—([^()]+)\)$/, (m, tr)=>`Overlay ${m[1]}: ${[m[3], m[4]].map((x)=>need(tr, x)).join('–')}, ${lcFirst(need(tr, m[2]))}`, HOR],
	[/^叠合 (\d+)：([^ ]+?)—([^ ]+)(?: (.+))?$/, (m, tr)=>`Overlay ${m[1]}: ${[m[2], m[3]].map((x)=>need(tr, x)).join('–')}${m[4] ? `, ${lcFirst(need(tr, m[4]))}` : ''}`, HOR],
	// 塔罗:计时几行;牌义里用顿号并列的几个词(各词单独有译文,连成一行时只有行首大写)
	[/^约 (\d+) (天|周|个月|年)(内)?$/, (m)=>`${m[3] ? 'within ' : ''}about ${m[1]} ${{ 天: 'day', 周: 'week', 个月: 'month', 年: 'year' }[m[2]]}${m[1] === '1' ? '' : 's'}`, TAROT],
	[/^(..)座区间 (\S+)$/, (m, tr)=>`${need(tr, `${m[1]}座`)} period ${m[2]}`, TAROT],
	// 牌的对应几行:外文名后面括着的中文星名、座名只在中文里要,英文档不重说一遍
	[/^占星 (\w+)\([^()]+\) · 希伯来 (\w+)(\(大陆派\))?(?: · 路径 (\d+) · 路径连 (\S+))?$/, (m)=>`Astrology ${m[1]} · Hebrew ${m[2]}${m[3] ? ' (Continental school)' : ''}${m[4] ? ` · Path ${m[4]}, joining ${m[5]}` : ''}`, TAROT],
	[/^("[^"]+") · (\w+)\([^()]+\) in (\w+)\([^()]+\) · (\w+) (\S+)$/, (m, tr)=>`${m[1]} · ${m[2]} in ${m[3]} · ${m[4]} (${need(tr, m[5])})`, TAROT],
	[/^[火水风土]中[火水风土] (\w+ of \w+) · (\d+)°(..)→(\d+)°(..) · (\w+) (\S+)$/, (m, tr)=>`${m[1]} · ${m[2]}° ${need(tr, m[3])} → ${m[4]}° ${need(tr, m[5])} · ${m[6]} (${need(tr, m[7])})`, TAROT],
	[/^(\w+)\((母|双|单)字母\)·义「(.+?)」·数值 ([\d/]+)·天赋「(.+?)」·门户 (.+?)·音 (\S+)$/, (m, tr)=>`${m[1]} (${{ 母: 'mother', 双: 'double', 单: 'simple' }[m[2]]} letter) · meaning: ${need(tr, m[3]).toLowerCase().replace(' · ', ', ')} · value ${m[4]} · gift: ${TAROT_ONE[m[5]] || need(tr, m[5]).toLowerCase()} · gate: ${TAROT_ONE[m[6]] || need(tr, m[6]).toLowerCase()} · note ${m[7]}`, TAROT],
	[/^(.+)\((学徒\(蓄而待学\)|使者\(赴新层级\)|内化掌握|外化施行)\)$/, (m, tr)=>`${need(tr, m[1])} (${TAROT_COURT[m[2]]})`, TAROT],
	[/^宫廷跨段 ([\d-]+)(前后)?~([\d-]+)(\(一季\))?$/, (m)=>`Court span${m[2] ? ', around' : ''} ${m[1]}~${m[3]}${m[4] ? ' (one season)' : ''}`, TAROT],
	[/^[^、：；，。（）\s]+(?:、[^、：；，。（）\s]+)+$/, (m, tr)=>{ const l = m[0].split('、'); return l.some((x)=>TAROT_NAME.test(x)) ? undefined : l.map((x, i)=>{ const w = need(tr, x).trim().toLowerCase().replace(/\bheaven\b/, 'Heaven'); return i ? w : w.charAt(0).toUpperCase() + w.slice(1); }).join(', '); }, TAROT],
	// 风水「择日选择」:黄黑道值神、四柱里的冲害、天干三奇
	[/^([\u4e00-\u9fff]{2})·(黄道|黑道)$/, (m)=>(DAY_GODS[m[1]] ? `${DAY_GODS[m[1]]} · ${m[2] === '黄道' ? 'Yellow' : 'Black'} Path` : undefined), FS],
	[/^(青龙|明堂|金匮|天德|宝光|玉堂|司命|天刑|朱雀|白虎|天牢|玄武|勾陈)·(黄道|黑道)$/, (m, tr)=>`${need(tr, m[1])} · ${m[2] === '黄道' ? 'Yellow' : 'Black'} Path`],
	[/^([年月日时])([子丑寅卯辰巳午未申酉戌亥])([冲害])([年月日时])([子丑寅卯辰巳午未申酉戌亥])(（贴冲）)?$/, (m)=>`${PILLAR_EN[m[1]]} ${BRANCH_PY[m[2]]} ${m[3] === '冲' ? 'clashes with' : 'harms'} ${PILLAR_EN[m[4]]} ${BRANCH_PY[m[5]]}${m[6] ? ' (adjacent)' : ''}`, FS],
	[/^([甲乙丙丁戊己庚辛壬癸])([甲乙丙丁戊己庚辛壬癸])([甲乙丙丁戊己庚辛壬癸])三奇$/, (m)=>`${STEM_PY[m[1]]}-${STEM_PY[m[2]]}-${STEM_PY[m[3]]} Three Wonders`, FS],
	[/^([年月日时][子丑寅卯辰巳午未申酉戌亥][冲害][年月日时].+?)、(.+)$/, (m, tr)=>{ const l = m[0].split('、').map(tr); return l.every(ok) ? l.join(', ') : undefined; }, FS],
	[/^(地支冲|地支害|地支刑|地支自刑|天干三奇)：([^：；、]+)$/, (m, tr)=>{ const v = tr(m[2]); return !ok(v) ? undefined : `${{ 地支冲: 'Branch Clash', 地支害: 'Branch Harm', 地支刑: 'Branch Punishment', 地支自刑: 'Self-Punishment', 天干三奇: 'Stem Three Wonders' }[m[1]]}: ${v}`; }, FS],
	[/^(.+?)\(([木火土金水])\)(比和|生我|克我|我生\(泄\))来龙([木火土金水])·(补龙|伤龙)$/, (m, tr)=>{ const n = tr(m[1]); return !ok(n) ? undefined : `${n} (${ELEM5_EN[m[2]]}) ${{ 比和: 'shares the element of the', 生我: 'generates the', 克我: 'controls the', '我生(泄)': 'drains the' }[m[3]]} incoming dragon’s ${ELEM5_EN[m[4]]} · ${m[5] === '补龙' ? 'supports' : 'harms'} the dragon`; }, FS],
	[/^([子丑寅卯辰巳午未申酉戌亥])冲坐山·大忌$/, (m)=>`${BRANCH_PY[m[1]]} clashes with the sitting · strongly avoided`, FS],
	// 快照里的「甲=乙」(主用神、用神落点、关键神将 …):两边都译得出才换
	[/^([^=；，。：]{1,18})=([^=；。]{1,60})$/, (m, tr)=>{ const k = LR_KEY[m[1]] || tr(m[1]); const v = LR_KEY[m[2]] || BRANCH_PY[m[2]] || (m[2] === '—' ? '—' : tr(m[2])); return ok(k) && ok(v) ? `${k} = ${v}` : undefined; }],
	[/^(天将|六亲):([\u4e00-\u9fff]{2,3})$/, (m, tr)=>{ const v = tr(m[2]); return ok(v) ? `${m[1] === '天将' ? 'General' : 'Relation'} ${v}` : undefined; }, ['liureng']],
	[/^(.+?)（缺(所选时辰|所报之数|本命支|行年支)，此法未生效(?:；实际按「(.)加(.)」起)?）$/, (m, tr)=>{ const n = tr(m[1]); return ok(n) ? `${n} (${{ 所选时辰: 'no hour chosen', 所报之数: 'no number given', 本命支: 'no birth-year branch', 行年支: 'no moving-year branch' }[m[2]]}, so this method did not take effect${m[3] ? `; cast with ${BRANCH_PY[m[3]]} over ${BRANCH_PY[m[4]]}` : ''})` : undefined; }, ['liureng']],
	// 正传
	[/^(\d) 爻动（纳甲 ([甲乙丙丁戊己庚辛壬癸])([子丑寅卯辰巳午未申酉戌亥])）$/, (m)=>`Line ${m[1]} moves (Na Jia ${STEM_PY[m[2]]} ${BRANCH_PY[m[3]]})`],
	[/^([甲乙丙丁戊己庚辛壬癸])([甲乙丙丁戊己庚辛壬癸]) 行$/, (m)=>`Row ${STEM_PY[m[1]]}-${STEM_PY[m[2]]}`],
	[/^([子丑寅卯辰巳午未申酉戌亥])为农历(.+)月$/, (m)=>{ const n = lunarMonth(m[2]) || cnNum(m[2]); return n ? `${BRANCH_PY[m[1]]} is the ${ordinal(n)} lunar month` : undefined; }],
];
