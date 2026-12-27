import { YIZHANG_JA } from './yizhangjingJa';


// 一掌经报告的译法。带前缀的词(「旺衰·休」「世·根…」)只为把一词多义分开,中文版照样印后半截。
const B = '子丑寅卯辰巳午未申酉戌亥';
const PY = ['Zi', 'Chou', 'Yin', 'Mao', 'Chen', 'Si', 'Wu', 'Wei', 'Shen', 'You', 'Xu', 'Hai'];
const PIL_EN = { 年: 'Year', 月: 'Month', 日: 'Day', 时: 'Hour' };
const PIL_JA = { 年: '年柱', 月: '月柱', 日: '日柱', 时: '時柱' };
const REL_EN = { 冲: 'Clash', 害: 'Harm', 刑: 'Punishment', 自刑: 'Self-Punishment', 破: 'Destruction', 合: 'Combination' };
const group = (p, o)=>Object.keys(o).reduce((a, k)=>({ ...a, [`${p}·${k}`]: o[k] }), {});
const KIN = { 祖上: ['Ancestors', '祖先'], 父母事业: ['Parents and Career', '父母・事業'], 夫妻: ['Spouse', '夫婦'], 子女自身: ['Children and Self', '子女・自身'], 自身主星: ['Self, Main Star', '自身・主星'] };

export const YIZHANG_TERMS = {
	年柱押运: ['Year Pillar: Escorts the Luck', '年柱（押運）'], 月柱串宫: ['Month Pillar: Threads the Palaces', '月柱（串宮）'], 日柱守户: ['Day Pillar: Guards the Door', '日柱（守戸）'], 时柱巡门: ['Hour Pillar: Patrols the Gate', '時柱（巡門）'],
	大限运势: ['Outlook of the Limit', '大限の運勢'], 一掌经命盘: ['Yi Zhang Jing (One Palm Classic)', '一掌経 命盤'], 生年支: ['Birth Year Branch', '生年支'], 生时支: ['Birth Hour Branch', '生時支'], 农历生日: ['Lunar Birthday', '旧暦の誕生日'], 命宫: ['Life Palace', '命宮'], 本命主星: ['Main Star', '本命主星'], 本命阴阳: ['Yin / Yang Direction', '本命の陰陽'], '阳年 → 顺行': ['Yang year, forward', '陽年・順行'], '阴年 → 顺行': ['Yin year, forward', '陰年・順行'], '阳年 → 逆行': ['Yang year, backward', '陽年・逆行'], '阴年 → 逆行': ['Yin year, backward', '陰年・逆行'],
	天贵: ['Tian Gui', '天貴'], 天厄: ['Tian E', '天厄'], 天权: ['Tian Quan', '天権'], 天破: ['Tian Po', '天破'], 天奸: ['Tian Jian', '天奸'], 天文: ['Tian Wen', '天文'], 天福: ['Tian Fu', '天福'], 天驿: ['Tian Yi (Post Horse)', '天駅'], 天孤: ['Tian Gu', '天孤'], 天刃: ['Tian Ren', '天刃'], 天艺: ['Tian Yi (Arts)', '天芸'], 天寿: ['Tian Shou', '天寿'],
	年: [' y', '年'], 星: ['Star', '星'], 道: ['Realm', '道'], 柱: ['Pillar', '柱'], 宫: ['Palace', '宮'], 主管: ['Governs', '主管'], 地支: ['Branch', '地支'], 品级: ['Grade', '品級'], 五行旺衰: ['Element and Strength', '五行と旺衰'], 四世: ['Four Lives', '四世'], 年龄段: ['Stage of Life', '年齢期'], 权重: ['Weight', '重み'], 位置速断: ['Quick Verdict', '位置の速断'], 逢星速断: ['Star in Pillar', '逢星の速断'], 宫断: ['Palace Reading', '宮の断語'],
	...KIN,
	...group('旺衰', { 旺: ['Prosperous', '旺'], 相: ['Strong', '相'], 休: ['Resting', '休'], 囚: ['Confined', '囚'], 死: ['Dead', '死'] }), ...group('行', { 木: ['Wood', '木'], 火: ['Fire', '火'], 土: ['Earth', '土'], 金: ['Metal', '金'], 水: ['Water', '水'] }), 旺衰: ['Strength', '旺衰'],
	...group('世', { '根·前第三世': ['Root: three lives ago', '根：三つ前の世'], '苗·前第二世': ['Sprout: two lives ago', '苗：二つ前の世'], '花·今世本身': ['Flower: this life', '花：今世'], '果·来世子孙': ['Fruit: next life, descendants', '果：来世・子孫'] }),
	...group('段', { '少年（祖上根基）': ['Childhood (ancestral base)', '少年期（祖先の基盤）'], '青年（父母庇荫）': ['Youth (parents’ shelter)', '青年期（父母の庇護）'], '中年（自身作为）': ['Middle age (own efforts)', '中年期（自らの働き）'], '晚年（子孙福泽）': ['Old age (children’s blessing)', '晩年（子孫の福）'] }),
	...group('生肖', { 鼠: ['Rat', '鼠'], 牛: ['Ox', '牛'], 虎: ['Tiger', '虎'], 兔: ['Rabbit', '兎'], 龙: ['Dragon', '龍'], 蛇: ['Snake', '蛇'], 马: ['Horse', '馬'], 羊: ['Goat', '羊'], 猴: ['Monkey', '猿'], 鸡: ['Rooster', '鶏'], 狗: ['Dog', '犬'], 猪: ['Pig', '猪'] }),
	命宫与十二宫: ['Life Palace and Twelve Palaces', '命宮と十二宮'], 宫位: ['Palace', '宮'], 入宫的柱: ['Pillar Here', '入る柱'], 所主: ['Governs', '司る事柄'], '田宅（父母）': ['Property (Parents)', '田宅（父母）'],
	四宫等第: ['Rank of the Four Palaces', '四宮の等級'], 命格: ['Destiny Type', '命格'], 九品: ['Nine Grades', '九品'], 四柱品级: ['Grades of the Pillars', '四柱の品級'], 加权总分: ['Weighted Score', '加重点'], '男命：': ['Male:', '男命：'], '女命：': ['Female:', '女命：'], 喜事到来: ['a happy event arrives', '慶事が訪れる'], 阴阳: ['Yin / Yang', '陰陽'], 阳: ['Yang', '陽'], 阴: ['Yin', '陰'], 兄弟数: ['Number of Siblings', '兄弟の数'],
	'年一成、月一成半、日二成半、时五成；上品 +1、中品 0、下品 −1': ['year 10%, month 15%, day 25%, hour 50%; upper grade +1, middle 0, lower −1', '年10%・月15%・日25%・時50%。上品+1、中品0、下品−1'],
	'四吉·吉星居时·不重犯': ['four lucky stars, one on the hour, none repeated', '四吉がそろい、時にも吉星、重なりなし'],
	四柱全凶: ['all four pillars unlucky', '四柱すべて凶'], '年月凶·日时吉': ['year and month unlucky, day and hour lucky', '年・月は凶、日・時は吉'], '年月吉·日时凶': ['year and month lucky, day and hour unlucky', '年・月は吉、日・時は凶'],
	'凶星三犯或时凶+多凶': ['a malefic repeated three times, or a malefic hour with many malefics', '凶星が三つ重なるか、時が凶で凶星が多い'],
	'时坐破/厄+多凶·带疾可延': ['Po or E on the hour with many malefics; life may be prolonged with chronic illness', '時に破・厄が座り凶が多い。持病を抱えれば延命も可'],
	吉凶中平混见: ['mixed, middling fortune', '吉凶と中平が混在'], '吉凶混见·以时宫为主': ['mixed fortune; the hour palace leads', '吉凶混在、時宮を主とする'], '时凶日凶·年月吉': ['hour and day unlucky, year and month lucky', '時・日は凶、年・月は吉'], '时吉日吉·年月不足': ['hour and day lucky, year and month lacking', '時・日は吉、年・月は不足'], 四宫全吉: ['all four palaces lucky', '四宮すべて吉'], '吉星两犯·福不久长': ['a lucky star doubled; the blessing does not last', '吉星が重なり福は長続きしない'], 按品级数估: ['estimated from the grades', '品級の数による'],
	叠断: ['Combined Sign', '重ね判断'], 断语: ['Reading', '断語'], 刑冲害: ['Punishment, Clash, Harm', '刑・冲・害'], 互见: ['Stars Together', '互見'], 交互格: ['Day × Hour', '日×時'],
	重犯: ['Repeated Stars', '重犯'], 次数: ['Times', '回数'], 常见组口诀: ['Common Verses', '通行組の口訣'], 异传组口诀: ['Variant Verses', '異伝組の口訣'], 本盘所宗: ['Version Followed', '本盤の採用'], 常见组: ['Common version', '通行組'], 异传组: ['Variant version', '異伝組'],
	六道分布: ['Six Realms', '六道の分布'], 柱数: ['Pillars', '柱数'], 共通特质: ['Shared Traits', '共通の性質'], 前世身份: ['Past Life', '前世'],
	主星与断语: ['Main Star and Readings', '主星と断語'], 年上运程: ['Fortune from the Year Star', '年上の運'], 职业适性: ['Suitable Work', '職業適性'], 流年总论: ['Yearly Outlook', '流年総論'], 各柱主星象义与星性: ['Star of Each Pillar: Meaning and Nature', '各柱の主星：象意と星性'], 象义: ['Meaning', '象意'], 星性: ['Nature', '星性'], '时柱（本命主星）': ['Hour (Main Star)', '時柱（本命主星）'],
	大限: ['Major Limits', '大限'], '年龄（虚岁）': ['Age (count from 1)', '数え年'], 运势: ['Outlook', '運勢'], 起法: ['How Counted', '起こし方'], '小限、童限与流月': ['Minor Limits, Childhood Limits, Months', '小限・童限・流月'], 小限: ['Minor Limit', '小限'], 小限起法: ['Minor Limit Rule', '小限の起こし方'], 起日柱宫: ['starts at the day palace', '日柱宮から'], 随盘向: ['follows the chart direction', '盤の向きに従う'], 一律顺行: ['always forward', '一律順行'], 一宫一年: ['one palace per year', '一宮一年'], 十二年一轮: ['a 12-year cycle', '十二年で一巡'], 流年十二神: ['Twelve Year Spirits', '流年十二神'], 值神: ['Spirit', '値神'], 十二神口径: ['Spirit Set', '十二神の組'], '童限（虚岁）': ['Childhood Limit (age)', '童限（数え年）'], 童限起法: ['Childhood Limit Rule', '童限の起こし方'], '未交大限以前用，从命宫逆行，一宫一年': ['used before the first major limit; runs backward from the Life Palace, one palace per year', '大限に入る前に用い、命宮から逆行、一宮一年'], 本命年起流月: ['Month, Counted from the Birth-Year Palace', '本命年から数える流月'], 本命年起流日: ['Day, Counted from the Birth-Year Palace', '本命年から数える流日'], 本命年起流时: ['Hour, Counted from the Birth-Year Palace', '本命年から数える流時'],
	虚岁与大限: ['Age and Major Limit', '数え年・大限'], 顺行: ['forward', '順行'], 逆行: ['backward', '逆行'], '快照没有生年，按生年支列出可能的年龄': ['the source gives no birth year, so every age matching the year branch is listed', '生年が記録されていないため、生年支に合う数え年を並べた'],
	古本诗文: ['Traditional Verses', '古本の詩文'], 四柱文献: ['Traditional Texts by Pillar', '四柱の文献'], 命宫定法: ['Life Palace Method', '命宮の定め方'], 大限起运: ['Major Limit Start', '大限の起運'], 大限年数: ['Years per Major Limit', '大限の年数'], 逐年法: ['Yearly Method', '逐年法'], 重犯口诀: ['Repeat Verses', '重犯口訣'],
};
const STAR_DAY = { 天福星: ['Tian Fu', '天福星'], 太乙星: ['Tai Yi', '太乙星'], 太阳星: ['The Sun', '太陽星'] };
const PRE = /^(?:旺衰|世|段|生肖|值神|农历|柱|行)·(.+)$/;
const MON = '正二三四五六七八九十';
const monthNo = (v)=>(v.length === 1 ? MON.indexOf(v) + 1 : (v === '十一' || v === '冬' ? 11 : 12));
const WHOLE_JA = new RegExp(`^(?:${Object.keys(YIZHANG_JA).map((x)=>x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})$`);
export const YIZHANG_PATTERNS = [
	[/^([A-D])组$/, (m)=>`Set ${m[1]}`, (m)=>`${m[1]}組`],
	[/^流年十二神[(（]([A-D])组[)）]$/, (m)=>`Annual Twelve Spirits (Set ${m[1]})`, (m)=>`流年十二神（${m[1]}組）`],
	[/^([子丑寅卯辰巳午未申酉戌亥]{2,3})(冲|害|自刑|刑|破|合)$/, (m)=>`${m[1].split('').map((x)=>PY[B.indexOf(x)]).join('-')} ${REL_EN[m[2]]} (${m[0]})`, (m)=>`${m[1]}の${m[2]}`],
	[/^农历·(闰?)(\d+)月(\d+)日$/, (m)=>`${m[1] ? 'leap ' : ''}month ${m[2]}, day ${m[3]}`, (m)=>`${m[1] ? '閏' : ''}${m[2]}月${m[3]}日`],
	[/^柱·([年月日时])柱·(.+?)·(天.)$/, (m, t)=>`${PIL_EN[m[1]]} Pillar · ${t(m[2])} · ${t(m[3])}`, (m, t)=>`${PIL_JA[m[1]]}・${t(m[2])}・${t(m[3])}`],
	[/^本月生人诗（(.+)月）$/, (m)=>`Verse for Birth in Month ${monthNo(m[1])}`, (m)=>`生まれ月の詩（${m[1]}月）`],
	[/^本时生人（(.)时·(.+?)出生）$/, (m)=>`Verse for the ${PY[B.indexOf(m[1])]} Hour (${m[2]})`, (m)=>`生まれ時の詩（${m[1]}刻・${m[2]}）`],
	[/^时组诗（(.+)）$/, (m)=>`Verse for the Hour Group ${m[1].split('').map((x)=>PY[B.indexOf(x)] || x).join('-')}`, (m)=>`時の組の詩（${m[1]}）`],
	[/^#?(.+?)值日（(.+)）$/, (m, t)=>`${(STAR_DAY[m[1]] || [t(m[1])])[0]} Rules the Day (lunar days ${m[2].split(/[，、,]/).map(dayNo).join(', ')})`, (m, t)=>`${(STAR_DAY[m[1]] || ['', t(m[1])])[1]}の値日（${m[2].replace(/，/g, '・')}）`],
	[/^(.)时([初中末])（约[于於]?\s*(.+)）$/, (m)=>`${{ 初: 'Early', 中: 'Middle', 末: 'Late' }[m[2]]} ${PY[B.indexOf(m[1])]} Hour (about ${m[3]})`, (m)=>`${m[1]}刻の${m[2]}（およそ${m[3]}）`],
	[/^从月宫起$/, ()=>'starts at the month palace', ()=>'月宮から'],
	[/^一宫(\d+)年$/, (m)=>`${m[1]} years per palace`, (m)=>`一宮${m[1]}年`],
	// 日文整句:全站词表没收的断语
	[WHOLE_JA, null, (m)=>YIZHANG_JA[m[0]]],
	[PRE, (m, t)=>t(m[1]), (m, t)=>t(m[1])],
];
const CN = '一二三四五六七八九';
function dayNo(v){ const s = `${v}`.trim().replace(/^初/, ''); const a = s.match(/^(二|三)?十(.)?$/); return a ? (a[1] ? CN.indexOf(a[1]) + 1 : 1) * 10 + (a[2] ? CN.indexOf(a[2]) + 1 : 0) : CN.indexOf(s) + 1 || s; }
export const yizhangZh = (s)=>{ const m = s.match(PRE); return m ? m[1] : s; };
