// 紫微报告的译法。星名、宫名、十二神走全站翻译;这里只放报告自己的标题、表头与句式。
import { pinyinOf } from '../ganzhi';
const each = (s, t, sep, out)=>`${s}`.split(sep).filter(Boolean).map((x)=>t(x.trim())).join(out);
const TAG_EN = { 生年: 'Birth-Year', 命宫: 'Life-Stem', 自化: 'Self', 日干: 'Day-Stem' };
const HUA_EN = { 禄: 'Lu', 权: 'Quan', 科: 'Ke', 忌: 'Ji' };
const HUA_JA = { 禄: '禄', 权: '権', 科: '科', 忌: '忌' };
const TAG_JA = { 生年: '生年', 命宫: '命宮', 自化: '自化', 日干: '日干' };
const tags = (s, ja)=>s.split('、').map((x)=>{ const a = x.slice(0, 2); const b = x.slice(2); return ja ? `${TAG_JA[a]}${HUA_JA[b]}` : `${TAG_EN[a]} ${HUA_EN[b]}`; }).join(ja ? '、' : ', ');

export const ZIWEI_TERMS = {
	// 格名照原字写:全站词典给这几个配的是释义,进窄栏会折成好几行
	君子在野: ['The Worthy Out of Office', '君子在野'], 命无正曜: ['No Major Star in the Life Palace', '命無正曜'], 巨日同宫: ['Ju Men and Tai Yang in One Palace', '巨日同宮'], 紫府同宫: ['Zi Wei and Tian Fu in One Palace', '紫府同宮'],
	// 英文格名一律写意思,命宫一律写 Life(与宫名一致),不夹整串拼音
	府相朝垣: ['Tian Fu and Tian Xiang Facing Life', '府相朝垣'], 君臣庆会: ['Sovereign and Ministers in Council', '君臣慶会'], 机月同梁: ['Tian Ji, Tai Yin, Tian Tong, Tian Liang', '機月同梁'], 日月并明: ['Sun and Moon Both Bright', '日月並明'],
	明珠出海: ['Pearl Rising from the Sea', '明珠出海'], 文星拱命: ['Literary Stars Supporting Life', '文星拱命'], 辅弼夹命: ['Zuo Fu and You Bi Flanking Life', '輔弼夾命'], 双禄朝垣: ['Double Lu Facing Life', '双禄朝垣'],
	羊陀夹命: ['Qing Yang and Tuo Luo Flanking Life', '羊陀夾命'], 火铃夹命: ['Huo Xing and Ling Xing Flanking Life', '火鈴夾命'], 空劫夹命: ['Di Kong and Di Jie Flanking Life', '空劫夾命'], 刑囚夹印: ['Punishment and Prisoner Flanking the Seal', '刑囚夾印'],
	巨机居酉: ['Ju Men and Tian Ji in You', '巨機居酉'], '巨机破荡(女命)': ['Ju Men and Tian Ji in Ruin (female chart)', '巨機破蕩（女命）'], 禄逢冲破: ['Lu Broken by Clashes', '禄逢冲破'], 火铃照命: ['Huo Xing and Ling Xing Shining on Life', '火鈴照命'],
	紫府朝垣: ['Zi Wei and Tian Fu Facing Life', '紫府朝垣'], 日月夹命: ['Sun and Moon Flanking Life', '日月夾命'], 紫府夹命: ['Zi Wei and Tian Fu Flanking Life', '紫府夾命'], 文星失位: ['Literary Stars Out of Place', '文星失位'],
	四化流派: ['Si Hua School', '四化の流派'],
	杂曜与十二神: ['Minor Stars and the Three Rings of Twelve', '雑曜と十二神'], 流曜: ['Flowing Stars', '流曜'],
	命: ['Life', '命'], 辅星与煞星: ['Assisting and Malefic Stars', '輔星と殺星'], '命主、身主': ['Life / Body Ruler', '命主・身主'], 子年斗君: ['Zi year', '子年の斗君'], 得: ['Gaining', '得'], 地: ['On Its Ground', '地'], 闲: ['Idle', '閑'],
	四化: ['Four Transformations', '四化'], 层次: ['Layer', '区分'], 天干: ['Stem', '天干'], 生年: ['Birth Year', '生年'], 命宫宫干: ['Life Palace Stem', '命宮の宮干'], 自化: ['Self-Transformation', '自化'],
	化禄: ['Hua Lu', '化禄'], 化权: ['Hua Quan', '化権'], 化科: ['Hua Ke', '化科'], 化忌: ['Hua Ji', '化忌'], 盘中无: ['not in this chart', '盤にない'],
	大限: ['Decade Limit', '大限'], 流年: ['Year', '流年'], 流月: ['Month', '流月'], 流日: ['Day', '流日'], 流时: ['Hour', '流時'], 流年小限: ['Year with Minor Limit', '流年と小限'], 小限: ['Minor Limit', '小限'], 下一大限: ['Next Limit', '次の大限'], 未起限: ['Before the first Decade Limit', '起限前'], 虚岁: ['Age (count from 1)', '数え年'],
	大限与流年流曜: ['Flowing Stars of Decade and Year', '大限と流年の流曜'], 十二宫: ['The Twelve Palaces', '十二宮'], 主星: ['Major Stars', '主星'], 辅星: ['Assisting Stars', '輔星'], 煞星: ['Malefic Stars', '殺星'], 杂曜: ['Minor Stars', '雑曜'],
	长生位: ['Life Stage', '長生'], 博士: ['Bo Shi', '博士'], 将前: ['Jiang Qian', '将前'], 岁前: ['Sui Qian', '歳前'], 年解: ['Nian Jie', '年解'], 天空: ['Tian Kong', '天空'], 副截空: ['Jie Kong (secondary)', '副截空'], 副旬空: ['Xun Kong (secondary)', '副旬空'],
	三方四正: ['Triad and Opposite', '三方四正'], 对宫: ['Opposite Palace', '対宮'], '三合（官禄位）': ['Triad: Career Position', '三合（官禄の位）'], '三合（财帛位）': ['Triad: Wealth Position', '三合（財帛の位）'], 无主星: ['no major star', '主星なし'],
	格局: ['Pattern', '格局'], '#格局': ['Patterns', '格局'], 类别: ['Class', '種類'], 断语: ['Reading', '判断'], 成格条件: ['How Each Pattern Forms', '格局の成立条件'], 成局条件: ['Forms When', '成立の条件'], 破格条件: ['Broken By', '破格の条件'], 出处: ['Source', '出典'],
	'富贵·破': ['Wealth & Honor (broken)', '富貴・破'], '文贵·破': ['Scholarly Honor (broken)', '文貴・破'], '武贵·破': ['Martial Honor (broken)', '武貴・破'], '破格·破': ['Broken Structure (cancelled)', '破格・破'],
	需同时满足: ['All of', 'すべて満たす'], 满足其一即可: ['Any one of', 'いずれか一つ'], 已触发: ['triggered', '該当'], 未触发: ['not triggered', '該当せず'], 女命: ['female chart', '女命'],
	'大限、流年与小限': ['Decade Limits, Years and Minor Limits', '大限・流年・小限'], '#大限': ['Decade Limits', '大限'], 本限流年: ['Years of This Decade Limit', 'この大限の流年'], 起止年: ['Years', '期間'], 流年命宫: ['Year’s Life Palace', '流年の命宮'], 小限命宫: ['Minor Limit Palace', '小限の命宮'], 该限流年: ['Years', '該当する流年'], 宫干支: ['Palace Pillar', '宮の干支'],
	'流年到宫（虚岁）': ['Year Reaches the Palace (age)', '流年が巡る数え年'], '小限到宫（虚岁）': ['Minor Limit Reaches the Palace (age)', '小限が巡る数え年'],
	'每格：左上流年，右上虚岁；中间流年干支；右侧上为流年命宫，下为小限所在宫的干支。': ['Each cell: year (left) and age counted from 1 (right); the year pillar; then the year’s Life Palace and the pillar of the Minor Limit palace.', '各欄：左上は流年、右上は数え年。中央は流年の干支。右は上が流年の命宮、下が小限の宮の干支。'],
	所选运限: ['Selected Periods', '選択した運限'], 运限: ['Period', '運限'], 时段: ['Span', '期間'], 运限三合: ['Triads of These Periods', '運限の三合'], 运限宫: ['Period Palace', '運限の宮'], 本命宫: ['Natal Palace', '本命の宮'], '流年神煞·将前': ['Year Shen Sha · Jiang Qian', '流年神殺・将前'], '流年神煞·岁前': ['Year Shen Sha · Sui Qian', '流年神殺・歳前'],
	十干四化落宫: ['Where Each Stem’s Transformations Land', '十干四化の落宮'], 宫干相同的宫: ['Palaces with This Stem', 'この宮干の宮'],
	八字大运: ['BaZi Luck Pillars', '四柱推命の大運'], 起始年份: ['From', '開始年'], 起运虚岁: ['Age (count from 1)', '数え年'], 大运干支: ['Luck Pillar', '大運の干支'], 命局: ['Chart Type', '命局'], 斗君: ['Dou Jun', '斗君'], 身宫: ['Body Palace', '身宮'], 来因宫: ['Origin Palace', '来因宮'],
	流派叠层: ['School Layers', '流派別の重ね読み'], 童限: ['Childhood Limits', '童限'], 河洛气数位: ['He Luo Qi-Shu Palace', '河洛気数位'], 中州借宫安星: ['Borrowed Stars (Zhongzhou)', '中州派の借宮安星'], 紫云太岁入卦: ['Tai Sui Entry (Zi Yun)', '紫雲派の太歳入卦'], 活盘太极点: ['Re-centered Palaces', '活盤の太極点'], 宫干飞化: ['Palace-Stem Flights', '宮干の飛化'],
	定年界线: ['Year Boundary', '年の境目'], 正月初一换年: ['Changes at Lunar New Year', '旧正月で年が替わる'], 立春换年: ['Changes at the Start of Spring', '立春で年が替わる'], '男顺行，女逆行': ['Forward for men, backward for women', '男は順行、女は逆行'], '阳男阴女顺行，阴男阳女逆行': ['Forward for Yang men and Yin women, backward for the rest', '陽男陰女は順行、陰男陽女は逆行'],
	安星时辰: ['Hour Used for the Stars', '安星の時辰'], 晚子时双盘: ['Late Zi Hour Charts', '夜子時の二盤'], 初一口径年柱: ['Year Pillar by Lunar New Year', '旧正月基準の年柱'], 传本设置: ['Tradition Settings', '伝本の設定'], 未生效的排盘设置: ['Settings Not Applied', '適用されなかった設定'], 流派: ['School', '流派'], 岁数: ['Ages', '年齢'],
	'生年天干引动的四化。': ['Set off by the birth-year stem.', '生年の天干による四化。'], '命宫天干引动的四化，表中写「命宫禄」等。': ['Set off by the Life Palace stem; marked “Life-Stem Lu” and so on.', '命宮の天干による四化。表では「命宮禄」などと記す。'], '星所在宫的宫干引动的四化。': ['Set off by the stem of the palace the star sits in.', '星のある宮の宮干による四化。'],
	'隔六位的宫；加三合两宫，合称三方四正。': ['The palace six places away. With the two triad palaces it makes the triad and opposite.', '六つ隔てた宮。三合の二宮と合わせて三方四正という。'], '宫干与生年天干相同的宫，不取子丑。': ['The palace whose stem matches the birth-year stem; Zi and Chou are not used.', '宮干が生年の天干と同じ宮。子と丑は取らない。'], '一律虚岁。': ['Counted from 1 at birth.', 'すべて数え年。'],
	'本盘年份超出本地引擎范围（公元 1~9999 年）': ['year outside the engine range (1–9999 CE)', '計算範囲外の年（西暦1~9999年）'],
	气数位: ['Qi-Shu Palace', '気数位'], 四化落宫: ['Transformations Land In', '四化の落宮'], 一六共宗: ['One-Six Pairs', '一六共宗'], 回照本宫: ['reflects the Life Palace', '本宮に回照'], 未上盘: ['not in this chart', '盤にない'], 空宫: ['Empty Palace', '空宮'], 借对宫之星: ['Stars Borrowed from Opposite', '対宮から借りる星'],
	生肖支: ['Birth-Year Branch', '生まれ年の支'], 关系: ['Relation', '続柄'], 落宫: ['Palace', '落宮'], 斗分: ['Dipper', '斗の区分'], '南斗（男）': ['Southern Dipper (male)', '南斗（男）'], '北斗（女）': ['Northern Dipper (female)', '北斗（女）'], 太极点: ['New Life Palace', '太極点'], 活盘宫: ['Re-centered Palace', '活盤の宮'],
	'当日盘（日不换）': ['Same-day chart (day not changed)', '当日の盤（日を替えない）'], '次日盘（过 23 点换日）': ['Next-day chart (day changes at 23:00)', '翌日の盤（23時で日を替える）'], '超出大限范围，未列流年': ['Outside the Decade Limits; year not listed', '大限の範囲外のため流年は載せない'],
	'大限跨度=局数年（出处待考）': ['Decade span = Bureau number (source unverified)', '大限の幅=局数（出典未確認）'], '天马=月马': ['Tian Ma by birth month', '天馬=月馬'], '星集=精简18星（河洛）': ['Star set: 18 stars (He Luo)', '星の範囲=十八星（河洛）'], '观察盘=地盘（身宫起）': ['Viewed as Earth chart (from the Body Palace)', '観察盤=地盤（身宮から）'], '观察盘=人盘（福德起）': ['Viewed as Human chart (from the Fortune Palace)', '観察盤=人盤（福徳宮から）'], '三盘命主=随观察盘命宫重取': ['Life ruler follows the viewed chart', '命主=観察盤の命宮で取り直す'],
	'天伤天使=阴阳互换（中州）': ['Tian Shang / Tian Shi swap by Yin-Yang (Zhongzhou)', '天傷・天使=陰陽で入れ替え（中州派）'], '闰月=整月归下月': ['Leap month counts as the next month', '閏月=全体を次の月に'], '闰月=整月归上月': ['Leap month counts as the previous month', '閏月=全体を前の月に'], '闰月=前后半分割（按实际天数取中点）': ['Leap month split at its midpoint', '閏月=実日数の中間で分割'], '闰月=命身下月·月系上月（存疑）': ['Leap month: Life and Body by next month, month stars by previous (doubtful)', '閏月=命身は次の月・月系の星は前の月（疑義あり）'], '闰月=按节气分界（过节归下月）': ['Leap month split at the solar term', '閏月=節気で分割'],
	'晚子时=子初换日（强制）': ['Late Zi hour: day changes at 23:00', '夜子時=23時で日を替える'], '晚子时=夜子折中': ['Late Zi hour: split convention', '夜子時=折衷'], '晚子时=子正换日': ['Late Zi hour: day changes at midnight', '夜子時=0時で日を替える'], '晚子时=双盘（当日/次日）': ['Late Zi hour: two charts (same day / next day)', '夜子時=二盤（当日・翌日）'], '晚子时=照《全书》23 点安星作亥时（柱随全局）': ['Late Zi hour: stars placed as Hai hour, after the Quan Shu', '夜子時=『全書』により23時台は亥時として安星'], '亥时（晚子时照《全书》：23 点段作亥时，不换日；上面四柱的时柱仍按子时）': ['Hai hour (after the Quan Shu: 23:00–24:00 counts as Hai, same day; the hour pillar stays Zi)', '亥時（『全書』により23時台は亥時、日は替えない。四柱の時柱は子時のまま）'],
	'定年界线=立春（八字口径）': ['Year changes at the Start of Spring (BaZi rule)', '年の境目=立春（四柱の基準）'], '火铃=南派（忽略生时）': ['Huo Xing / Ling Xing: Southern School (birth hour ignored)', '火鈴=南派（生時を使わない）'], '空劫=天空/地劫（古本）': ['Kong / Jie named Tian Kong and Di Jie (old text)', '空劫=天空・地劫（古本）'], '命主取法=生年支': ['Life ruler by birth-year branch', '命主=生年の支で取る'],
	'长生十二神=火土同宫（土五起寅）': ['Twelve Life Stages: Earth starts with Fire at Yin', '長生十二神=火土同宮（土は寅から）'], '长生十二神=一律顺行（不分阴阳）': ['Twelve Life Stages always forward', '長生十二神=すべて順行'], '长生十二神=男顺女逆（《全书》）': ['Twelve Life Stages: men forward, women backward (Quan Shu)', '長生十二神=男順女逆（『全書』）'], '截空旬空=只安正空（单星）': ['Jie Kong / Xun Kong: main star only', '截空・旬空=正空のみ'],
	'魁钺歌诀=庚辛逢马虎（庚年魁午钺寅）': ['Kui / Yue: Geng year at Wu and Yin', '魁鉞=庚辛逢馬虎（庚年は魁午・鉞寅）'], '魁钺歌诀=六辛逢虎马（辛年魁寅钺午）': ['Kui / Yue: Xin year at Yin and Wu', '魁鉞=六辛逢虎馬（辛年は魁寅・鉞午）'], '魁钺歌诀=庚辛逢虎马（庚辛年魁寅钺午）': ['Kui / Yue: Geng and Xin years at Yin and Wu', '魁鉞=庚辛逢虎馬（庚辛年は魁寅・鉞午）'],
	'流月=太岁宫起正月': ['Months start from the Tai Sui palace', '流月=太歳の宮から正月'], '流年四化=依流年命宫天干': ['Year transformations by the stem of the year’s Life Palace', '流年四化=流年命宮の天干'], '流曜含流鸾/流喜': ['Flowing Luan and Xi included', '流曜に流鸞・流喜を含む'], '流曜含流火/流铃': ['Flowing Huo and Ling included', '流曜に流火・流鈴を含む'], '流年神煞上盘（将前/岁前随流年）': ['Year Shen Sha shown (Jiang Qian, Sui Qian)', '流年神殺を盤に表示（将前・歳前）'],
	'星曜亮度=《全书》版（擎羊子酉旺/铃星独立表/亥卯未火星得）': ['Brightness after the Quan Shu', '廟旺=『全書』版'], '星曜亮度=《全书》七档全表（庙旺得利平不陷；未载之曜按默认表）': ['Brightness: the Quan Shu seven-grade table', '廟旺=『全書』の七段階表'], '童限（上大限前逐岁本命宫）': ['Childhood Limits before the first Decade Limit', '童限（最初の大限まで一年ずつ）'], '沈氏三限（大限细分2.5年中限）': ['Decade Limits split into 2.5-year parts', '大限を2.5年ずつの中限に分ける'], '活盘（太极点可转移重排宫名）': ['Re-centered palaces', '活盤（太極点を移す）'], '河洛气数位（官禄宫干四化回照）': ['He Luo Qi-Shu palace', '河洛気数位'], '中州借宫（空宫借对宫正曜）': ['Empty palaces borrow the opposite palace’s stars', '中州派の借宮（空宮は対宮の主星を借りる）'], '紫云太岁入卦（关系人生肖落宫）': ['Tai Sui entry of related people (Zi Yun)', '紫雲派の太歳入卦（関係者の生まれ年の支）'],
	// 全站词典把「本格」(这一格)译成了日文的「本格」
	'四杀(擎羊陀罗火星铃星)守身命而临陷地(卷一定贫贱局「谓四杀守身命而言临陷地是也」，本格的取法：四杀任一坐命宫或身宫且落陷即算，命中面较宽)；或紫微坐命无辅弼同行(孤君)，更与诸杀同宫或诸凶合照(诸星问答论「君子在野，小人在位」)，主有位无权、孤立少助。': ['Any of the four malefics (Qing Yang, Tuo Luo, Huo Xing, Ling Xing) fallen in the Life or Body Palace (vol. 1, Poor and Humble Patterns; one star is enough here, so the pattern is broad); or Zi Wei in the Life Palace without Zuo Fu and You Bi (a lonely ruler) and joined or faced by malefics (Questions and Answers on the Stars): position without power, isolated and with little help.', '四殺（擎羊・陀羅・火星・鈴星）が命宮か身宮にあって陥地に臨む（巻一「定貧賤局」に「謂四殺守身命而言臨陥地是也」とある。ここでは四殺のうち一つでも命宮か身宮で落陥すれば成立とするので、当てはまる盤はやや多い）。または紫微が命宮にあって左輔・右弼が同行せず（孤君）、さらに諸殺と同宮するか諸凶が合照する（諸星問答論「君子在野、小人在位」）。地位があっても権限がなく、孤立して助けが少ない。'],
	父: ['Father', '父'], 母: ['Mother', '母'], 配偶: ['Spouse', '配偶者'], 子女: ['Children', '子女'],
	'亮度条件按默认亮度表判(盘面所显亮度来自所选亮度来源，两者可能不同)': ['Brightness conditions use the default brightness table; the brightness shown in the chart follows the chosen source and may differ', '廟旺の条件は既定の廟旺表で判定。盤の廟旺は選んだ出典によるため、異なることがある'],
};
const TRI_EN = 'the Life Palace’s triad and opposite';
export const ZIWEI_PATTERNS = [
	// 「天同 旺」「天同（旺）」
	[/^([一-鿿]{2,4})(?: |（)(庙|旺|得|地|利|平|闲|不|陷)）?$/, (m, t)=>`${t(m[1])} (${t(m[2])})`, (m, t)=>`${t(m[1])} ${t(m[2])}`],
	[/^([一-鿿]{2,4}) ((?:(?:生年|命宫|自化|日干)[禄权科忌]、?)+)$/, (m, t)=>`${t(m[1])}: ${tags(m[2], 0)}`, (m, t)=>`${t(m[1])} ${tags(m[2], 1)}`],
	[/^([一-鿿]{2,4})化([禄权科忌])$/, (m, t)=>`${t(m[1])} (Hua ${HUA_EN[m[2]]})`, (m, t)=>`${t(m[1])}化${HUA_JA[m[2]]}`],
	// 三方四正:「迁移宫：地空、火星」
	[/^([一-鿿]{1,3}宫)：(.+)$/, (m, t)=>`${t(m[1])}: ${each(m[2], t, '、', ', ')}`, (m, t)=>`${t(m[1])}：${each(m[2], t, '、', '、')}`],
	// 成局条件
	[/^(需同时满足|满足其一即可|已触发|未触发)：(.+)$/, (m, t)=>`${t(m[1])}: ${each(m[2], t, '；', '; ')}`, (m, t)=>`${t(m[1])}：${each(m[2], t, '；', '；')}`],
	[/^(且|或) (.+)$/, (m, t)=>`${m[1] === '且' ? 'and' : 'or'} ${t(m[2])}`, (m, t)=>`${m[1] === '且' ? 'かつ' : 'または'}${t(m[2])}`],
	[/^(\S+?)亮度为 (.+)$/, (m, t)=>`${t(m[1])} is ${each(m[2], t, '、', ' or ')}`, (m, t)=>`${t(m[1])}が${each(m[2], t, '、', 'か')}`],
	[/^(\S+?)会照命宫三方四正$/, (m, t)=>`${t(m[1])} meets ${TRI_EN}`, (m, t)=>`${t(m[1])}が命宮の三方四正に会う`],
	[/^(.+?) 至少 (\d+) 颗会命三方$/, (m, t)=>`at least ${m[2]} of ${each(m[1], t, '、', ', ')} meet ${TRI_EN}`, (m, t)=>`${each(m[1], t, '、', '、')}のうち${m[2]}つ以上が命宮の三方に会う`],
	[/^生年化([禄权科忌])星坐命宫$/, (m)=>`the birth-year Hua ${HUA_EN[m[1]]} star sits in the Life Palace`, (m)=>`生年化${HUA_JA[m[1]]}の星が命宮に坐す`],
	[/^(\S+?)坐(命|身)宫$/, (m, t)=>`${t(m[1])} sits in the ${m[2] === '命' ? 'Life' : 'Body'} Palace`, (m, t)=>`${t(m[1])}が${m[2]}宮に坐す`],
	[/^(\S+?)不在命宫$/, (m, t)=>`${t(m[1])} is not in the Life Palace`, (m, t)=>`${t(m[1])}が命宮にない`],
	[/^([^与]+?)与生年化([禄权科忌])星同宫$/, (m, t)=>`${t(m[1])} shares a palace with the birth-year Hua ${HUA_EN[m[2]]} star`, (m, t)=>`${t(m[1])}が生年化${HUA_JA[m[2]]}の星と同宮`],
	[/^(\S+?)与 (.+?) 任一同宫$/, (m, t)=>`${t(m[1])} shares a palace with any of ${each(m[2], t, '、', ', ')}`, (m, t)=>`${t(m[1])}が${each(m[2], t, '、', '、')}のいずれかと同宮`],
	[/^(.+?)\((.)\)·(.+?)\((.)\)不同宫$/, (m, t)=>`${t(m[1])} (${pinyinOf(m[2])}) and ${t(m[3])} (${pinyinOf(m[4])}) are not in the same palace`, null],
	[/^([^与 :：]*[^与 :：不])同宫$/, (m, t)=>`${each(m[1], t, '、', ' and ')} share a palace`, (m, t)=>`${each(m[1], t, '、', 'と')}が同宮`],
	[/^命宫坐 (.+?) 宫$/, (m, t)=>`the Life Palace is in ${each(m[1], t, '、', ', ')}`, (m)=>`命宮が${m[1]}にある`],
	[/^(\S+?)落 (.+?) 宫$/, (m, t)=>`${t(m[1])} is in ${each(m[2], t, '、', ', ')}`, (m, t)=>`${t(m[1])}が${m[2]}にある`],
	[/^(\S+?)夹命宫$/, (m, t)=>`${each(m[1], t, '、', ' and ')} flank the Life Palace`, (m, t)=>`${each(m[1], t, '、', 'と')}が命宮を夾む`],
	[/^(\S+?)与生年化([禄权科忌])夹(.+)$/, (m, t)=>`${t(m[1])} and the birth-year Hua ${HUA_EN[m[2]]} flank ${t(m[3])}`, (m, t)=>`${t(m[1])}と生年化${HUA_JA[m[2]]}が${t(m[3])}を夾む`],
	[/^命宫被生年化([禄权科忌])相夹$/, (m)=>`the Life Palace is flanked by the birth-year Hua ${HUA_EN[m[1]]}`, (m)=>`命宮が生年化${HUA_JA[m[1]]}に夾まれる`],
	[/^命宫无正曜（借对宫安星）$/, ()=>'the Life Palace has no major star (stars borrowed from the opposite palace)', ()=>'命宮に主星がない（対宮の星を借りる）'],
	[/^生年 (.+?) 皆会命三方$/, (m)=>`birth-year ${m[1].replace(/化([禄权科忌])/g, (a, h)=>`Hua ${HUA_EN[h]}`).replace(/、/g, ', ')} all meet ${TRI_EN}`.replace(/( Hua \S+) all meet/, (a, b)=>(m[1].indexOf('、') < 0 ? `${b} meets` : a)), (m)=>`生年の${m[1].replace(/权/g, '権')}が${m[1].indexOf('、') < 0 ? '' : 'すべて'}命宮の三方に会う`],
	[/^命宫或对宫逢 (.+)$/, (m, t)=>`the Life Palace or its opposite holds ${each(m[1], t, '、', ' or ')}`, (m, t)=>`命宮か対宮に${each(m[1], t, '、', '、')}がある`],
	[/^迁移宫（对宫）有 (.+)$/, (m, t)=>`${each(m[1], t, '、', ' or ')} in the Travel Palace (opposite)`, (m, t)=>`遷移宮（対宮）に${each(m[1], t, '、', 'か')}がある`],
	[/^(.+?) 皆不会命三方$/, (m, t)=>`none of ${each(m[1], t, '、', ', ')} meets ${TRI_EN}`, (m, t)=>`${each(m[1], t, '、', '、')}がいずれも命宮の三方に会わない`],
	[/^生年天干为 (.+)$/, (m, t)=>`born in a ${each(m[1], t, '、', ', ')} year`, (m)=>`生年の天干が${m[1]}`],
	[/^虚岁 (\d+)([\s\u200b]*)$/, (m)=>`age ${m[1]}${m[2]}`, (m)=>`数え年${m[1]}${m[2]}`],
	[/^(.+?宫)（(回照本宫)）$/, (m, t)=>`${t(m[1])} (${t(m[2])})`, (m, t)=>`${t(m[1])}（${t(m[2])}）`],
	[/^沈氏三限（.+?）：(.+)$/, (m)=>`Decade Limit in four parts of 2.5 years: ${m[1].replace(/中限(\d) ([\d.~]+)岁/g, '($1) ages $2').replace(/、/g, ', ')}`, (m)=>`沈氏の中限（大限を2.5年ずつ四分）：${m[1].replace(/岁/g, '歳')}`],
	// 运限里的时段
	[/^(\d+~\d+)岁$/, (m)=>`ages ${m[1]}`, (m)=>`${m[1]}歳`],
	[/^(-?\d+)年(?:(\d+)月)?(?:(\d+)日)?$/, (m)=>`${m[1]}${m[2] ? `, month ${m[2]}` : ''}${m[3] ? `, day ${m[3]}` : ''}`, (m)=>`${m[1]}年${m[2] ? `${m[2]}月` : ''}${m[3] ? `${m[3]}日` : ''}`],
];
