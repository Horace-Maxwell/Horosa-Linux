// 演进推运、推运图、双黄道、回归轴、星历的译法。
import { DIR_TERMS, DIR_PATTERNS } from './directionsTerms';

export const SPAN_PATTERNS = [
	[/^短·(.+)$/, (m, t)=>t(m[1]), (m, t)=>t(m[1])],
].concat(DIR_PATTERNS);
const SHARED = {
	...DIR_TERMS,
	目标时刻: ['Target Time', '対象時刻'], 按回归年: ['in tropical years', '回帰年で'], 年龄: ['Age', '年齢'], 日期: ['Date', '日付'], 本命: ['Natal', 'ネイタル'], 本命点: ['Natal Point', 'ネイタルの点'], 相位: ['Aspect', 'アスペクト'], 误差: ['Orb', 'オーブ'], 入离: ['Phase', '接近・分離'], 入相: ['applying', '接近'], 离相: ['separating', '分離'],
	'短·年龄': ['Age', '年齢'], '短·本命点': ['Natal', 'ネイタル'], '短·相位': ['Aspect', '角度'],
	'短·合相': ['conj.', '合'], '短·六合': ['sext.', '60°'], '短·刑': ['square', '90°'], '短·拱': ['trine', '120°'], '短·冲': ['opp.', '衝'],
	计算口径: ['Calculation Settings', '計算の基準'], 词义: ['Terms Used', '用語'], 读法: ['Reading', '読み方'],
};
export const NEROMAN_TERMS = {
	...SHARED,
	演进推运: ['Néroman Progression', 'ネロマン・プログレッション'], '#演进推运': ['Néroman Progression', 'ネロマン・プログレッション'],
	演进弧: ['Progressed Arc', 'プログレスのアーク'], 去整周后: ['Less Full Turns', '全周を除いた値'], 每年走弧: ['Arc per Year Now', '現在の年間アーク'], 换到赤道: ['Equatorial Conversion', '赤道への換算'], 按黄经度数: ['by ecliptic degrees', '黄経の度数で'], 保留本命赤纬: ['keep natal declination', '出生時の赤緯を保つ'],
	'此刻前后：天顶与上升过本命点': ['Before and After Now: Midheaven and Ascendant over Natal Points', '現在前後：MCとASCのネイタル通過'], '目标时刻前后：天顶与上升过本命点': ['Around the Target Time: Midheaven and Ascendant over Natal Points', '対象時刻の前後：MCとASCのネイタル通過'],
	'天顶与上升过本命点：前后各十年': ['Midheaven and Ascendant over Natal Points: Ten Years Either Side', 'MCとASCのネイタル通過：前後10年'],
	演进点: ['Progressed', 'プログレスの点'], '短·演进点': ['Prog.', '進行'], 演进: ['Progressed', 'プログレス'], 演进位置: ['Progressed Positions', 'プログレスの位置'], 演进位对本命的相位: ['Progressed to Natal Aspects', 'プログレスとネイタルのアスペクト'],
	弧与年龄: ['Arc and Age', 'アークと年齢'], 't 为年龄': ['t = age', 't は年齢'], 't 为年龄，0.75 年即孕期': ['t = age; 0.75 year is the time in the womb', 't は年齢、0.75年は胎内の期間'], '演进星与本命星成相位，为该段主题。': ['Aspects from progressed to natal planets give the theme of the period.', 'プログレスの天体がネイタルの天体とつくるアスペクトが、その時期の主題となる。'], 走向: ['Motion', '動き'],
	'各点赤经逐年后退，越老越慢；出生时每年约 364 度。': ['Every point moves backward in right ascension, more slowly with age; at birth about 364° a year.', '各点の赤経は年ごとに後退し、年を取るほど遅くなる。出生時は年に約364度。'],
	'天顶、上升': ['Midheaven, Ascendant', 'MC・ASC'], '演进天顶又称 Fatum，演进上升又称 Sensitif；过本命星与四轴的年份为人生节点，天顶约在 2、10、38 岁回到本位。': ['The progressed Midheaven is called Fatum and the progressed Ascendant Sensitif. The years in which they pass natal planets and angles are turning points; the Midheaven comes back to its own place at about 2, 10 and 38.', '進行MCはファトゥム、進行ASCはサンシティフとも呼ぶ。ネイタルの天体やアングルを通る年が人生の節目で、MCは2歳・10歳・38歳頃に元の位置へ戻る。'],
	换到赤道的两档: ['Two Conversions', '換算の二方式'], '「按黄经度数」把点当黄道度数取赤经，减弧后换回黄经，黄纬留本命值；「保留本命赤纬」用真实赤经减弧，赤纬不变，再换回黄经黄纬。上升与天顶两档都按黄经度数。': ['“By ecliptic degrees” takes the right ascension of the point’s ecliptic degree, subtracts the arc and converts back, keeping the natal latitude. “Keep natal declination” subtracts the arc from the true right ascension with declination unchanged. The Ascendant and Midheaven always use ecliptic degrees.', '「黄経の度数で」は点を黄道上の度数として赤経を取り、アークを引いて黄経に戻す（黄緯は出生時の値）。「出生時の赤緯を保つ」は実際の赤経からアークを引き、赤緯はそのままで黄経・黄緯に戻す。ASCとMCはどちらの方式でも黄経の度数による。'],
};
const MUNDANE = { 世俗福点: ['Mundane Fortune', 'マンデン・フォーチュン'], 世俗精神点: ['Mundane Spirit', 'マンデン・スピリット'] };
export const BEZZA_TERMS = {
	...SHARED, ...MUNDANE,
	推运图: ['Directed Figure', 'ディレクション図'], '#推运图': ['Directed Figure', 'ディレクション図'], 推运弧: ['Directed Arc', 'ディレクションのアーク'], '#推运弧': ['Directed Arc', 'ディレクションのアーク'], '真太阳弧，赤经': ['true solar arc in right ascension', '真太陽アーク・赤経'],
	此刻前后的接触: ['Contacts Around Now', '現在前後の接触'], 目标时刻前后的接触: ['Contacts Around the Target Time', '対象時刻の前後の接触'], 类别: ['Kind', '種類'], 动点: ['Moving Point', '動く点'], 弧: ['Arc', 'アーク'], 距当前弧: ['From Current Arc', 'アーク差'],
	'短·世俗相位': ['Mundane aspect', 'マンデン'], '短·黄道相位': ['Zodiacal aspect', '黄道'],
	世俗相位: ['Mundane aspect', 'マンデン・アスペクト'], 黄道相位: ['Zodiacal aspect', '黄道アスペクト'], 子午映点: ['Meridian antiscion', '子午線アンティシア'], 地平映点: ['Horizon antiscion', '地平線アンティシア'],
	各点位置: ['Positions', '各点の位置'], 推运: ['Directed', 'ディレクション'], 本命时位: ['Natal Hour', '出生時位'], 推运时位: ['Directed Hour', '推進後時位'], 时位: ['Hour position', '時位'],
	'天顶 0，下降 6，天底 12，上升 18；从子午线起随周日运动向西数，每时为半弧的六分之一。': ['Midheaven 0, Descendant 6, Imum Coeli 12, Ascendant 18; counted westward from the meridian with the diurnal motion, each hour one sixth of a semi-arc.', 'MC 0、DSC 6、IC 12、ASC 18。子午線から日周運動に沿って西へ数え、一時は半弧の六分の一。'],
	'动点推进后与本命点的时位差 0、4、6、8、12 时，即合、六合、刑、拱、冲。': ['The directed point stands 0, 4, 6, 8 or 12 hours from the natal point: conjunction, sextile, square, trine, opposition.', '進めた点とネイタルの点の時位差が0・4・6・8・12時。合・セクスタイル・スクエア・トライン・衝にあたる。'],
	'本命星的黄道相位点推进到某点的本命时位。': ['The zodiacal aspect point of a natal planet is directed to another point’s natal hour position.', 'ネイタル天体の黄道上のアスペクト点が、別の点の出生時位まで進む。'],
	'子午映点、地平映点': ['Meridian and horizon antiscia', '子午線・地平線アンティシア'], '两点时位对子午轴或地平轴对称。': ['The two hour positions are symmetrical about the meridian or the horizon.', '二点の時位が子午線軸または地平線軸に対して対称。'],
	推进: ['Motion', '進め方'], '每点按自身半弧走，地平上用昼半弧，地平下用夜半弧。': ['Each point moves on its own semi-arc: diurnal above the horizon, nocturnal below.', '各点は自身の半弧で進む。地平線の上は昼半弧、下は夜半弧。'],
	'世俗福点、世俗精神点': ['Mundane Fortune and Spirit', 'マンデンのフォーチュンとスピリット'], '取在时位上：上升 18 时加减日月时位差；推进时按天赤道上的点走，每时 15 度。': ['Taken in hour positions: Ascendant (18) plus or minus the hour difference of the luminaries. They are directed as points on the celestial equator, 15° an hour.', '時位で取る。ASC（18時）に日月の時位差を加減する。進めるときは天の赤道上の点として一時15度。'],
	应期: ['Timing', '時期'], '当前弧前后容许度内的接触为近期应期；弧换年龄按真太阳弧逆算。': ['Contacts within orb of the current arc are the near-term timings; arcs are turned back into ages by the true solar arc.', '現在のアークの前後、オーブ内の接触が近い時期。アークは真太陽アークを逆算して年齢に直す。'],
};
const HARM = (n, odd)=>[`${n}th harmonic${odd ? ', odd' : ''}`, `第${n}ハーモニック${odd ? '（奇数）' : ''}`];
export const MICHON_TERMS = {
	...SHARED,
	双黄道: ['Dual Zodiac', '二重黄道'], '#双黄道': ['Dual Zodiac', '二重黄道'], 两黄道: ['The Two Zodiacs', '二つの黄道'], 恒星黄道岁差: ['Ayanamsa', 'アヤナムシャ'], 'J2000 岁差': ['Ayanamsa at J2000', 'J2000のアヤナムシャ'], 随标准岁差: ['moving with standard precession', '標準歳差に従って移動'], 守护: ['Rulers', '支配星'], 现代守护: ['Modern rulers', '現代の支配星'], 传统守护: ['Traditional rulers', '伝統の支配星'], 宫位: ['Houses', 'ハウス'], 本盘宫制: ['as in this chart', 'このチャートの方式'], 容许度: ['Orb', 'オーブ'],
	十二叠合: ['The Twelve Overlays', '十二の重なり'], 序: ['No.', '番号'], 回归座: ['Tropical', 'トロピカル'], 恒星座: ['Sidereal', 'サイデリアル'], 宫: ['Houses', 'ハウス'], 距角: ['Distance', '離角'], 族: ['Family', '系列'], 偏差: ['Off by', '偏差'],
	按族归类: ['By Harmonic Family', '系列別'], 叠合: ['Overlay', '重なり'], '互动：回归守护': ['Interactions, Tropical Rulers', '相互作用：トロピカル'], '互动：恒星守护': ['Interactions, Sidereal Rulers', '相互作用：サイデリアル'],
	叠合之间的互动: ['Interactions Between Overlays', '重なりどうしの相互作用'], 两侧皆有族的互动: ['Interactions with a Family on Both Sides', '両側に系列がある相互作用'], 叠合对: ['Pair', '組'], 回归守护: ['Tropical Rulers', 'トロピカルの支配星'], 恒星守护: ['Sidereal Rulers', 'サイデリアルの支配星'], 回归族: ['Family', '系列'], 恒星族: ['Family', '系列'], 互动: ['Interaction', '相互作用'],
	'12 谐': HARM(12), '18 谐': HARM(18), '20 谐': HARM(20), '14 谐': HARM(14), '24 谐奇族': HARM(24, true),
	有族: ['With a family', '系列あり'], 五族: ['The five families', '五つの系列'], 水金互换: ['Mercury–Venus swap', '水星と金星の交換'],
	'回归第几座叠恒星的前一座，如回归牡羊叠恒星双鱼；两座守护星的本命距角落在哪一族，就是这个叠合的族。': ['Each tropical sign overlays the sidereal sign before it, as tropical Aries over sidereal Pisces. The natal distance between the two rulers gives the overlay its family.', 'トロピカルの各サインに、サイデリアルの一つ前のサインが重なる（トロピカル牡羊座にサイデリアル魚座など）。二つの支配星の出生時の離角が属する系列が、その重なりの系列となる。'],
	'两个叠合之间，回归守护对与恒星守护对各自的族。': ['Between two overlays: the family of the two tropical rulers and that of the two sidereal rulers.', '二つの重なりの間で、トロピカルの支配星どうし・サイデリアルの支配星どうしがそれぞれ属する系列。'],
	'有族的叠合与互动是盘中被点亮的主题。': ['Overlays and interactions with a family are the themes lit up in the chart.', '系列をもつ重なりと相互作用が、チャートで際立つ主題。'],
	'12 谐为 30 度的倍数，18 谐为 20 度，20 谐为 18 度，14 谐为一周的十四分之一，24 谐奇族为 15 度的奇数倍；同时合于几族时取偏差最小的。': ['12th harmonic: multiples of 30°; 18th: 20°; 20th: 18°; 14th: one fourteenth of the circle; 24th, odd: odd multiples of 15°. Where several fit, the closest is taken.', '第12は30度の倍数、第18は20度、第20は18度、第14は円の十四分の一、第24（奇数）は15度の奇数倍。複数に当てはまるときは偏差が最小のものを取る。'],
	'打开时，金牛、天秤与双子、室女的守护对调。': ['When switched on, Taurus and Libra trade rulers with Gemini and Virgo.', 'オンにすると、牡牛座・天秤座と双子座・乙女座の支配星が入れ替わる。'],
};
export const MICHON_PATTERNS = [
	[/^共 (\d+) 组，两侧皆无族的 (\d+) 组不列。$/, (m)=>`${m[1]} pairs in all; the ${m[2]} with no family on either side are not listed.`, (m)=>`全${m[1]}組。両側とも系列のない${m[2]}組は省く。`],
].concat(DIR_PATTERNS);
export const RETURN_TERMS = {
	...SHARED,
	回归轴: ['Return Timeline', 'リターン・タイムライン'], '#回归轴': ['Return Timeline', 'リターン・タイムライン'], 所在返照年: ['Current Solar Return Year', '現在のリターン年'], '短·返照上升': ['SR Ascendant', 'SRのASC'], '短·上升主星': ['Its Ruler', '支配星'], '短·月返上升': ['LR Ascendant', 'LRのASC'], '短·月返主星': ['Its Ruler', '支配星'],
	返照上升: ['Solar Return Ascendant', 'ソーラーリターンのASC'], 上升主星: ['Its Ruler', 'その支配星'], 主星: ['ruler', '支配星'], 本年首个月亮返照: ['First Lunar Return of the Year', '年初のルナリターン'], 月亮返照上升: ['Lunar Return Ascendant', 'ルナリターンのASC'],
	下次太阳返照: ['Next Solar Return', '次のソーラーリターン'], 下次返照上升: ['Its Ascendant', 'そのASC'], 明年首个月亮返照: ['First Lunar Return of Next Year', '翌年初のルナリターン'],
	年份: ['Year', '年'], 岁: ['Age', '年齢'], 太阳返照: ['Solar Return', 'ソーラーリターン'], 首个月亮返照: ['First Lunar Return', '年初のルナリターン'], 月返上升: ['Lunar Return Ascendant', 'ルナリターンのASC'], 月返主星: ['Its Ruler', 'その支配星'], 月亮返照: ['Lunar Return', 'ルナリターン'], 焦点领域: ['Focus', 'フォーカス'],
	'太阳回到本命度的一刻，管这一生日到下一生日；返照上升落座定全年主色。': ['The moment the Sun returns to its natal degree; it governs the year until the next birthday, and the rising sign sets the tone.', '太陽が出生時の度数に戻る瞬間。次の誕生日までの一年を司り、ASCのサインが年の基調を決める。'],
	'月亮回到本命度，约 27 天一次，表中只列每年第一次；返照上升落座定该月主色。': ['The Moon’s return to its natal degree, about every 27 days; only the first of each year is listed. Its rising sign sets the tone of the month.', '月が出生時の度数に戻る瞬間で、約27日ごと。表には各年の最初の一回だけを載せる。ASCのサインがその月の基調を決める。'],
	'看返照上升落在本命盘第几宫；几年并列，可见上升轮转的次序。': ['Note the natal house in which the return Ascendant falls; read across the years, the rising signs show their rotation.', 'リターンASCがネイタルの第何ハウスに入るかを見る。年を並べるとASCの巡りが見える。'],
};
export const RETURN_PATTERNS = [
	[/^短·(.+)$/, (m, t)=>t(m[1]), (m, t)=>t(m[1])],
	[/^逐年返照（(-?\d+)–(-?\d+)）$/, (m)=>`Returns Year by Year, ${m[1]}–${m[2]}`, (m)=>`年ごとのリターン（${m[1]}–${m[2]}年）`],
].concat(DIR_PATTERNS);
const TO_NATAL = { 合相: 'conjunct', 六合: 'sextile', 刑: 'square', 拱: 'trine', 冲: 'opposite' };
export const EPHEMERIS_TERMS = {
	...SHARED,
	星历: ['Ephemeris', '天体暦'], '#星历': ['Ephemeris', '天体暦'], 接下来: ['Coming Up', 'これから'], 区间内最近: ['First in the Range', '期間内で最初'],
	朔望: ['Lunation', '朔望'], 换座: ['Ingress', 'イングレス'], 留: ['Station', 'ステーション'], 食: ['Eclipse', '食'], '#食': ['Eclipses', '日食と月食'], 月亮换座: ['Moon ingress', '月のイングレス'], '#月亮换座': ['Moon Ingresses', '月のイングレス'], 行运触发: ['Transit to natal', 'トランジットの接触'],
	新月: ['New Moon', '新月'], 满月: ['Full Moon', '満月'], 上弦: ['First Quarter', '上弦の月'], 下弦: ['Last Quarter', '下弦の月'], 日食: ['Solar eclipse', '日食'], 月食: ['Lunar eclipse', '月食'], 环食: ['annular', '金環食'], 全食: ['total', '皆既食'], 偏食: ['partial', '部分食'], 半影食: ['penumbral', '半影食'], 全环食: ['hybrid', '金環皆既食'],
	大食: ['large', '大'], 中食: ['medium', '中'], 小食: ['small', '小'],
	事项: ['What', '項目'], '短·留，转逆行': ['stations R', '留・逆行へ'], '短·留，转顺行': ['stations D', '留・順行へ'],
	'留，转逆行': ['stations retrograde', '留・逆行へ'], '留，转顺行': ['stations direct', '留・順行へ'],
	'天象：换座、留逆、朔望弦、食': ['Sky Events: Ingresses, Stations, Lunar Phases, Eclipses', '天象：イングレス・留・月相・食'], 天体: ['Body', '星'], 事件: ['Event', 'イベント'], 时间: ['Time', '時刻'], 类型: ['Type', '種類'], 细分: ['Kind', '種別'], 食分: ['Digits', '食分'], 位置: ['Position', '位置'],
	'行运触发本命：日与诸行星': ['Transits to Natal: Sun and Planets', 'トランジットとネイタル：太陽と惑星'], '行运触发本命：月亮': ['Transits to Natal: Moon', 'トランジットとネイタル：月'], '行运触发本命：月亮（七日内）': ['Transits to Natal: Moon, Next Seven Days', 'トランジットとネイタル：月（7日以内）'], 行运: ['Transiting', 'トランジット'], 进入: ['Enters', '入るサイン'],
	区间: ['Range', '期間'], 时刻: ['Times', '時刻'], '以本命盘地点与时区计。': ['Given for the natal place and time zone.', '出生地とその時間帯による。'], 未列全: ['Not complete', '一部省略'], '本次未勾选。': ['Not selected this time.', '今回は選択されていない。'], '所列为相位正合的时刻；吉凶看本命点的性质。': ['The moments listed are exact aspects; judge good or ill by the nature of the natal point.', 'アスペクトが正確になる時刻を示す。吉凶はネイタルの点の性質で見る。'],
	'定阶段主题。': ['Sets the theme of a phase.', '時期の主題を決める。'], '前后事情易停滞反复。': ['Matters tend to stall or reverse around it.', '前後は物事が停滞・逆戻りしやすい。'], '所落之处为重大转折；食分以 12 为全。': ['Its place marks a major turning point; 12 digits is a total eclipse.', '落ちる場所が大きな転機を示す。食分は12で皆既。'],
	精度: ['Precision', '精度'], '留是黄经停止变化的那一刻，取到分钟；换座、朔望弦、食取到秒。': ['A station is the moment the longitude stops changing, given to the minute; ingresses, lunar phases and eclipses are given to the second.', '留は黄経の動きが止まる瞬間で分まで、イングレス・月相・食は秒まで示す。'],
};
export const EPHEMERIS_PATTERNS = [
	[/^(合相|六合|刑|拱|冲) 本命(\S+)$/, (m, t)=>`${TO_NATAL[m[1]]} natal ${t(m[2])}`, (m, t)=>`ネイタルの${t(m[2])}と${t(m[1])}`],
	[/^入(..)$/, (m, t)=>`enters ${t(m[1])}`, (m, t)=>`${t(m[1])}入り`],
	[/^短·退入(..)$/, (m, t)=>`re-enters ${t(m[1])} (R)`, (m, t)=>`逆行で${t(m[1])}へ`],
	[/^短·(.+)$/, (m, t)=>t(m[1]), (m, t)=>t(m[1])],
	[/^退入(..)$/, (m, t)=>`re-enters ${t(m[1])}, retrograde`, (m, t)=>`逆行で${t(m[1])}へ`],
	[/^连同月亮只列最早的 (\d+) 次，到 (\S+) 为止。$/, (m)=>`Counting the Moon, only the first ${m[1]} contacts are listed, up to ${m[2]}.`, (m)=>`月を含め最初の${m[1]}件のみ（${m[2]}まで）。`],
].concat(DIR_PATTERNS);
