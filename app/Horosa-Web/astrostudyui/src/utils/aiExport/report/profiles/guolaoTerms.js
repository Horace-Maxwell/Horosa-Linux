// 七政四余报告的译法。星名、宫名、神煞走全站翻译;这里放报告自己的标题、表头、格局条件与句式。
import { pinyinOf } from '../ganzhi';

const SU_EN = { 角: 'Jiao', 亢: 'Kang', 氐: 'Di', 房: 'Fang', 心: 'Xin', 尾: 'Wei', 箕: 'Ji', 斗: 'Dou', 牛: 'Niu', 女: 'Nü', 虚: 'Xu', 危: 'Wei', 室: 'Shi', 壁: 'Bi', 奎: 'Kui', 娄: 'Lou', 胃: 'Wei', 昴: 'Mao', 毕: 'Bi', 觜: 'Zi', 参: 'Shen', 井: 'Jing', 鬼: 'Gui', 柳: 'Liu', 星: 'Xing', 张: 'Zhang', 翼: 'Yi', 轸: 'Zhen' };
const SU_JA = { 娄: '婁', 毕: '畢', 参: '参', 张: '張', 轸: '軫', 虚: '虚' };
const MOUNT = { 乾: 'Qian', 坤: 'Kun', 艮: 'Gen', 巽: 'Xun' };
const PILLAR = { 年: 'Year', 月: 'Month', 日: 'Day', 时: 'Hour' };

export const GUOLAO_TERMS = {
	'福德（煞）': ['Fu De (福德)', '福徳'], 男女: ['Children', '男女'],
	日: ['Sun', '日'], 月: ['Moon', '月'], 金: ['Venus', '金'], 木: ['Jupiter', '木'], 水: ['Mercury', '水'], 火: ['Mars', '火'], 土: ['Saturn', '土'],
	天王: ['Uranus', '天王星'], 海王: ['Neptune', '海王星'], 冥王: ['Pluto', '冥王星'],
	福点: ['Lot of Fortune', 'フォーチュン'], 衰: ['Shuai (Decline)', '衰'], 病: ['Bing (Sickness)', '病'], 墓: ['Mu (Tomb)', '墓'], 绝: ['Jue (Extinction)', '絶'], 养: ['Yang (Nurture)', '養'],
	殿: ['Dian', '殿'], 垣: ['Domicile', '垣'], 庙: ['Temple', '廟'], 旺: ['Exalted', '旺'], 乐: ['Joyful', '楽'], 喜: ['Pleased', '喜'], 怒: ['Angry', '怒'],
	顺: ['Direct', '順行'], 逆: ['Retrograde', '逆行'], 留: ['Stationary', '留'], 伏: ['Combust', '伏'], 迟: ['Slow', '遅'], 速: ['Fast', '速'],
	难: ['Hardship', '難'], 仇: ['Enemy', '仇'], 恩: ['Benefactor', '恩'], 用: ['Useful', '用'], 强: ['Strong', '強'], 弱: ['Weak', '弱'], 正宫: ['Cardinal', '正宮'], 恶宫: ['Malefic', '悪宮'],
	难仇恩用: ['Hardship, Enemy, Benefactor, Useful', '難仇恩用'], 主星: ['Ruler', '主星'], 星曜: ['Star', '星曜'], '#星曜': ['Stars', '星曜'], 宿度: ['Mansion', '宿度'], 行度: ['Motion', '行度'], 本命化曜: ['Natal Change', '本命化曜'], 流年化曜: ['Year Change', '流年化曜'], 对度主: ['To Degree Ruler', '度主に対して'], 对宫主: ['To Palace Ruler', '宮主に対して'], 度主: ['Degree Ruler', '度主'], 宫主: ['Palace Ruler', '宮主'], 身主: ['Body Ruler', '身主'], 命主: ['Life Ruler', '命主'], 取宫主: ['by palace', '宮主を取る'], 取度主: ['by degree', '度主を取る'],
	生年化曜: ['Birth-Year Star', '生年化曜'], 身宫: ['Body Palace', '身宮'],
	十二宫: ['The Twelve Palaces', '十二宮'], 星次与星座: ['Station and Sign', '星次と星座'], 落曜: ['Stars Present', '在宮の星'], 长生位: ['Life Stage', '長生'], 长生: ['Chang Sheng (Birth)', '長生'], 太阳: ['Tai Yang', '太陽'], 太阴: ['Tai Yin', '太陰'], 强弱: ['Strength', '強弱'], 虚实: ['Empty / Full', '虚実'], 宫位化曜: ['Palace Change', '宮の化曜'], '#宫位化曜': ['Palace Changes', '宮の化曜'], 命曜: ['Natal Star', '命曜'], 流曜: ['Year Star', '流曜'],
	格局: ['Pattern', '格局'], '#格局': ['Patterns', '格局'], 类别: ['Class', '種類'], 条件: ['Condition', '条件'], 喜格: ['Favorable', '喜格'], 忌格: ['Unfavorable', '忌格'], 察看: ['To check', '要確認'], '未见喜格、忌格': ['No favorable or unfavorable pattern found', '喜格・忌格なし'],
	'疾厄宫主入命，且命临戌亥。': ['The ruler of the Health Palace sits in the Life Palace, and Life falls in Xu or Hai.', '疾厄宮の主が命に入り、命が戌・亥にある。'], '夜生月曜独居一方。': ['Born at night with the Moon alone in its sign.', '夜生まれで月が単独で一宮にある。'], '日月分拱官禄。': ['Sun and Moon trine the Career Palace from both sides.', '日と月が官禄を両側から拱す。'], '金水同宫，且不以冬令破格。': ['Venus and Mercury share a palace, outside winter.', '金と水が同宮し、冬の生まれでない。'], '昼取天贵，日月分拱。': ['By day: Sun and Moon trine Tian Gui from both sides.', '昼は天貴を取り、日と月が両側から拱す。'], '夜取玉贵，日月分拱。': ['By night: Sun and Moon trine Yu Gui from both sides.', '夜は玉貴を取り、日と月が両側から拱す。'], '命度临岁驾。': ['The Life Degree falls on Sui Jia.', '命度が歳駕に臨む。'], '日居西北、月居东南。': ['The Sun is in the west or north, the Moon in the east or south.', '日が西北、月が東南にある。'], '官禄、福德主失垣。': ['The rulers of Career and Fortune are both out of place.', '官禄と福徳の主が失垣。'], '孛与太阳同宫。': ['Yue Bei shares a palace with the Sun.', '孛が太陽と同宮。'], '罗与太阳同宫。': ['Luo Hou shares a palace with the Sun.', '羅が太陽と同宮。'], '罗孛同宫。': ['Luo Hou and Yue Bei share a palace.', '羅と孛が同宮。'], '命度近宫界或宿界。': ['The Life Degree is near a palace or mansion boundary.', '命度が宮または宿の境に近い。'],
	大限: ['Major Limit', '大限'], '#大限': ['Major Limits', '大限'], 流年: ['Year', '流年'], 小限: ['Minor Limit', '小限'], 飞限: ['Flying Limit', '飛限'], 月限: ['Month Limit', '月限'], 童限: ['Childhood Limit', '童限'], 本年限度: ['Year’s Degree', '本年の限度'], 下一大限: ['Next Limit', '次の大限'], 未起限: ['Before the first Major Limit', '起限前'], 虚岁: ['Age (count from 1)', '数え年'], 所选流年: ['Selected Year', '選択した流年'], 限序: ['No.', '限'], 起止年: ['Years', '期間'], 年数: ['Length (years)', '年数'], 标记: ['Mark', '印'], 所选: ['selected', '選択'], 各半年: ['half a year each', '半年ずつ'],
	所选行运法: ['Selected Limit Method', '選択した行運法'], 月限宫: ['Month Limit Palace', '月限の宮'], 流年当月: ['current month', '流年の当月'],
	洞微大限: ['Dong Wei Major Limits', '洞微大限'], 出命宫: ['Leaves the Life Palace', '命宮を出る'], 本年飞星吊度: ['Flying-Star Degree This Year', '本年の飛星吊度'], 入宫吊度: ['Degree on Entry', '入宮の吊度'], 每年吊度: ['Degrees per Year', '一年の吊度'], 童限基数: ['Childhood Base', '童限の基数'], 通行十年: ['ten years', '通行十年'], 古九岁: ['old rule: nine', '古法九歳'], '虚十一（早不过11）': ['eleven at most', '数え十一まで'], '虚十一(早不过11)': ['eleven at most', '数え十一まで'], 童限顺排: ['Childhood Order', '童限の順'], 出童限: ['Childhood Ends', '童限を出る'], 月限法: ['Method', '月限の法'], 生月: ['Birth Month', '生まれ月'], 节气月: ['Solar-Term Month', '節月'], 小限法: ['Method', '小限の法'], 本年小限: ['Minor Limit This Year', '本年の小限'],
	'生月起在当年小限宫，逐月逆退一宫；生月以前用去年的小限宫。按节气月。': ['Starts at the birth month from the Minor Limit palace and steps back one palace a month; earlier months use last year’s palace. Months follow the solar terms.', '生まれ月に当年の小限の宮から始め、ひと月に一宮ずつ逆行。それ以前は前年の小限の宮を使う。節月による。'], '生年支加命宫逆数，逐年逆退一宫，十二年一轮。': ['The birth-year branch is placed on the Life Palace, then one palace back each year, in a twelve-year cycle.', '生年の支を命宮に置き、一年に一宮ずつ逆行し、十二年で一巡。'],
	入庙: ['In Temple', '入廟'], 落陷: ['Fallen', '落陥'], 失垣: ['Out of Domicile', '失垣'],
	天星择日双轮: ['Election: Double Wheel', '天星択日の二重盤'], 择时时刻: ['Chosen Time', '選んだ時刻'], 动盘: ['Moving Plate', '動盤'], 地平动盘: ['Horizon plate', '地平の動盤'], 子正: ['North', '子の正'], 正北: ['True north', '真北'], 二十四山: ['24 Mountains', '二十四山'], 天盘: ['Heaven Plate', '天盤'], 地盘: ['Earth Plate', '地盤'], 人盘: ['Human Plate', '人盤'], 立命: ['Life Palace From', '立命'], 日出立命: ['Sunrise', '日の出'], 正午立命: ['Noon', '正午'], 日落立命: ['Sunset', '日の入り'], 座山: ['Sitting Mountain', '坐山'], 黄道静盘: ['Ecliptic Plate', '黄道の静盤'], 地平: ['Horizon', '地平'], 地平上: ['above', '地平の上'], 地平下: ['below', '地平の下'], 平: ['Neutral', '平'],
	化曜同归: ['Stars Joined to Each Change', '化曜に帰する星'], 本命同归: ['Natal: Joined Stars', '本命で帰する星'], 流年同归: ['Year: Joined Stars', '流年で帰する星'], 化曜与年曜: ['Changes and Year Stars', '化曜と年曜'], 化曜: ['Change', '化曜'], 年曜: ['Year Stars', '年曜'], 十神: ['Ten Gods', '十神'],
	主体: ['From', '星'], 对象: ['To', '相手'], 状态: ['State', '状態'], 误差: ['Orb', 'オーブ'],
	命度取法: ['Life Degree Method', '命度の取り方'], 晚子时归次日: ['Late Zi to Next Day', '夜子時を翌日に入れる'], 四柱时标: ['Four Pillars Time', '四柱の時刻'], 琴堂逢酉的时支: ['Qin Tang Hour Branch', '琴堂の身宮に使う時支'], 钟面时刻: ['Clock time', '時計の時刻'], 报时星太阳时: ['Hour-Star Solar Time', '報時星の太陽時'], 日出口径: ['Sunrise', '日の出の基準'], 是: ['Yes', 'する'], 否: ['No', 'しない'],
	'钟表时（按输入钟面时刻，无真太阳时校正）': ['Clock time as entered', '入力した時計の時刻'], '真太阳时（经度+均时差校正）': ['True solar time (longitude and equation of time)', '真太陽時（経度と均時差）'], '春分定卯时（尚无独立换算，按钟表时刻）': ['Equinox Mao hour (clock time used)', '春分定卯時（時計の時刻による）'], '平太阳时（仅经度校正，无均时差）': ['Mean solar time (longitude only)', '平均太陽時（経度のみ）'], '真太阳时（经度+均时差）': ['True solar time (longitude and equation of time)', '真太陽時（経度と均時差）'], '平太阳时（仅经度）': ['Mean solar time (longitude only)', '平均太陽時（経度のみ）'],
	'日出起算 · 等长时': ['From sunrise, equal hours', '日の出から・等分時'], 昼夜不等时: ['Unequal day and night hours', '昼夜の不等時'], 廿四时等分: ['24 equal hours', '二十四等分'], '日面上缘 · 含大气折射（日出安命与报时星按此刻）': ['Upper limb with refraction', '太陽の上縁・大気差を含む'],
	'改进（上升点真赤经，与行星、宫头同一坐标）': ['Improved (true right ascension of the Ascendant)', '改良（ASC の真赤経）'], '经典（东点黄经，旧版口径）': ['Classic (longitude of the East Point)', '従来（東点の黄経）'],
	'太阴落宫（果老）': ['Moon’s palace (Guo Lao)', '月のある宮（果老）'], '逢酉（琴堂）': ['Meeting You (Qin Tang)', '逢酉（琴堂）'], '赤道回归（元明）': ['Equatorial Tropical (Yuan–Ming)', '赤道回帰（元明）'], 古度限度法: ['Ancient-Degree Limit Method', '古度限度法'],
	'对度主、对宫主': ['To Ruler', '度主・宮主に対して'], '该曜对度主、宫主为难、仇、恩、用。': ['Whether the star is Hardship, Enemy, Benefactor or Useful to that ruler.', 'その星が度主・宮主にとって難・仇・恩・用のいずれか。'], '命曜、流曜': ['Natal / Year Star', '命曜・流曜'], '宫位化曜在本命年、流年所属之星。': ['The star that carries the palace’s Change in the birth year and in the current year.', '宮の化曜が本命年・流年に属する星。'], '虚宫按四柱旬空推；实宫按四柱地支定。': ['Empty: the void branches of the four pillars. Full: the branches of the four pillars.', '虚は四柱の空亡、実は四柱の地支による。'], 岁数: ['Ages', '年齢'], '一律虚岁。': ['Counted from 1 at birth.', 'すべて数え年。'],
};
// 「坚七政」星盘样式另用的词
export const GUOLAO_KIN_TERMS = {
	星次: ['Station', '星次'], 星座: ['Sign', '星座'], 星度: ['Degree', '星度'], 黄经: ['Longitude', '黄経'], 纬度: ['Latitude', '黄緯'], 高度: ['Altitude', '高度'], 岐度: ['Boundary', '岐度'],
	木: ['Wood', '木'], 火: ['Fire', '火'], 土: ['Earth', '土'], 金: ['Metal', '金'], 水: ['Water', '水'], 是: ['Yes', '該当'], 否: ['No', '非該当'],
	宫头: ['Cusp', '宮頭'], 限主: ['Limit Lord', '限主'], 岁数: ['Ages', '年齢'], 年龄: ['Age', '年齢'], 节气月: ['Solar Month', '節気月'], 立命: ['Life Degree', '立命'], 中天: ['Midheaven', '中天'],
	入宿: ['Mansions Entered', '入宿'], 黄道位置: ['Ecliptic Position', '黄道位置'], 今制入宿: ['Modern: Mansion', '今制の入宿'], 今制五行: ['Modern: Element', '今制の五行'], 古制入宿: ['Ancient: Mansion', '古制の入宿'], 古制五行: ['Ancient: Element', '古制の五行'],
	二十八宿宿界: ['Mansion Boundaries', '二十八宿の宿界'], 宿: ['Mansion', '宿'], 今制起点: ['Modern Start', '今制の起点'], 古制起点: ['Ancient Start', '古制の起点'],
	择日: ['Date Selection', '択日'], 用途: ['Purpose', '用途'], 通用: ['General', '一般'], 评分: ['Score', '評点'], 吉星: ['Favorable Stars', '吉星'], 忌星: ['Unfavorable Stars', '忌星'], 宜: ['Good For', '宜'], 忌: ['Avoid', '忌'], 星期: ['Weekday', '曜日'], 干支: ['Pillar', '干支'],
	张果断语: ['Zhang Guo Verdicts', '張果の断語'], 落宫: ['Palace', '在宮'], 断语: ['Verdict (original text)', '断語（原文）'], 合格: ['Favorable', '合格'],
};
export const GUOLAO_KIN_PATTERNS = [
	[/^周([一二三四五六日])$/, (m)=>['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']['一二三四五六日'.indexOf(m[1])], (m)=>'月火水木金土日'['一二三四五六日'.indexOf(m[1])]],
	[/^([角亢氐房心尾箕斗牛女虚危室壁奎娄胃昴毕觜参井鬼柳星张翼轸])宿$/, (m)=>`${SU_EN[m[1]]} (${m[1]})`, (m)=>`${SU_JA[m[1]] || m[1]}宿`],
];
export const GUOLAO_PATTERNS = [
	[/^([角亢氐房心尾箕斗牛女虚危室壁奎娄胃昴毕觜参井鬼柳星张翼轸]) (\d+°\d+′)$/, (m)=>`${SU_EN[m[1]]} (${m[1]}) ${m[2]}`, (m)=>`${SU_JA[m[1]] || m[1]} ${m[2]}`],
	[/^(虚|实)（([年月日时、]+)）$/, (m)=>`${m[1] === '虚' ? 'Empty' : 'Full'}: ${m[2].split('、').map((c)=>PILLAR[c]).join(', ')}`, (m)=>`${m[1] === '虚' ? '虚' : '実'}（${m[2].replace('时', '時').split('、').join('・')}）`],
	[/^(会|合|刑|冲|半合) (\d+°)$/, (m, t)=>`${t(m[1])} ${m[2]}`, (m)=>`${m[1] === '冲' ? '衝' : (m[1] === '会' ? '会' : m[1])} ${m[2]}`],
	[/^虚岁 (\d+)([\s\u200b]*)$/, (m)=>`age ${m[1]}${m[2]}`, (m)=>`数え年${m[1]}${m[2]}`],
	[/^自定(命|身)宫·(.)$/, (m)=>`${m[1] === '命' ? 'Life' : 'Body'} Palace set to ${pinyinOf(m[2])}`, (m)=>`${m[1]}宮を${m[2]}に指定`],
	[/^(.)山(?: (\d+°\d+′))?$/, (m)=>`${MOUNT[m[1]] || pinyinOf(m[1])} (${m[1]}山)${m[2] ? ` ${m[2]}` : ''}`, (m)=>`${m[1]}山${m[2] ? ` ${m[2]}` : ''}`],
	[/^黄道动盘（分宫 (.+)）$/, (m)=>`Ecliptic plate (houses: ${m[1]})`, (m)=>`黄道の動盤（ハウス ${m[1]}）`],
	[/^磁北（磁偏 (-?[\d.]+°)）$/, (m)=>`Magnetic north (declination ${m[1]})`, (m)=>`磁北（偏角 ${m[1]}）`],
	[/^第(\d+)限$/, (m)=>`No. ${m[1]}`, (m)=>`第${m[1]}限`],
];
