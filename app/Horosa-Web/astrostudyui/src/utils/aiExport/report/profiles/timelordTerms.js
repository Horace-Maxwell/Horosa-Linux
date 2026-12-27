// 星运按时期论的各门:英文、日文的行内叫法。日文用占星界通行的片假名与汉字。
const COMMON = {
	主宰宫: ['Rules', '支配ハウス'], 本命状态: ['Natal Condition', '出生図での状態'], 本命位置: ['Natal Position', '出生図での位置'], 宫: ['House', 'ハウス'],
	本垣: ['domicile', 'ドミサイル'], 擢升: ['exaltation', 'エグザルテーション'], 陷: ['detriment', 'デトリメント'], 落: ['fall', 'フォール'], 逆行: ['retrograde', '逆行'],
	序: ['No.', '順'], 起: ['From', '開始'], 止: ['To', '終了'], 起始岁: ['Age', '開始年齢'], 年龄: ['Age', '年齢'], 年数: ['Years', '年数'], 主题: ['Themes', 'テーマ'], 昼夜: ['Sect', '昼夜'], 日生盘: ['Day chart', '昼チャート'], 夜生盘: ['Night chart', '夜チャート'],
	规则: ['Rule', 'ルール'], 读法: ['Reading', '読み方'], 计算口径: ['Calculation Settings', '計算の基準'],
};
const MAJOR = ['Major Firdar', '大期'];
const MINOR = ['Minor Firdar', '小期'];
export const FIRDARIA = {
	terms: {
		...COMMON,
		主限: MAJOR, 子限: MINOR, 主限起止: ['Major Dates', '大期の期間'], 子限起止: ['Minor Dates', '小期の期間'], 下一子限: ['Next Minor Firdar', '次の小期'], 下一主限: ['Next Major Firdar', '次の大期'],
		'#主限一览': ['Major Firdars', '大期の一覧'], '#当前主限的子限': ['Minor Firdars of the Current Major', '現在の大期の小期'], '#其余主限的子限': ['Minor Firdars of the Other Majors', 'ほかの大期の小期'], '#前后主限的子限': ['Minor Firdars of the Adjacent Majors', '前後の大期の小期'],
		'波斯行星期法，日生盘自太阳、夜生盘自月亮起，诸星依序各主政若干年，内再均分子期。': ['A Persian system of planetary periods. A day birth begins with the Sun, a night birth with the Moon; each planet in turn rules a fixed number of years, divided into equal minor firdars.', 'ペルシャ起源の惑星期法。昼生まれは太陽、夜生まれは月から始まり、各天体が順に定められた年数を支配し、その中を小期に等分する。'],
		'主期星定大主题、子期星定阶段事项，两星本命状态与彼此关系定吉凶成色。': ['The major lord sets the overall theme and the minor lord the matters of the stage; their natal condition and their relation to each other show how well it turns out.', '大期の支配星が全体のテーマを、小期の支配星が各段階の事柄を示す。吉凶は両星の出生図での状態と互いの関係で見る。'],
	},
};

// 黄道星释:座名后带「座」的是窄格里用的短写
const SIGN3 = { 牡羊: 'Ari', 金牛: 'Tau', 双子: 'Gem', 巨蟹: 'Can', 狮子: 'Leo', 室女: 'Vir', 天秤: 'Lib', 天蝎: 'Sco', 射手: 'Sag', 摩羯: 'Cap', 宝瓶: 'Aqu', 双鱼: 'Pis' };
const SHORT_SIGN = /^(牡羊|金牛|双子|巨蟹|狮子|室女|天秤|天蝎|射手|摩羯|宝瓶|双鱼)座$/;
const signPattern = [SHORT_SIGN, (m)=>SIGN3[m[1]], (m, t)=>`${t(m[1])}`.replace(/座$/, '')];
// 行星名后带「短」的也是窄格里的短写
const STAR4 = { 太阳: 'Sun', 月亮: 'Moon', 水星: 'Merc', 金星: 'Ven', 火星: 'Mars', 木星: 'Jup', 土星: 'Sat' };
const SHORT_STAR = /^(太阳|月亮|水星|金星|火星|木星|土星)短$/;
const starPattern = [SHORT_STAR, (m)=>STAR4[m[1]], (m, t)=>t(m[1])];
export const plainSign = (text)=>`${text}`.replace(SHORT_SIGN, '$1').replace(SHORT_STAR, '$1');
export const RELEASE = {
	zh: plainSign,
	patterns: [signPattern],
	terms: {
		...COMMON,
		一级期: ['Level 1', 'レベル1'], 二级期: ['Level 2', 'レベル2'], 三级期: ['Level 3', 'レベル3'], 四级期: ['Level 4', 'レベル4'],
		一级期起止: ['Level 1 Dates', 'レベル1の期間'], 二级期起止: ['Level 2 Dates', 'レベル2の期間'], 三级期起止: ['Level 3 Dates', 'レベル3の期間'], 四级期起止: ['Level 4 Dates', 'レベル4の期間'],
		下一二级期: ['Next Level 2', '次のレベル2'], 下一解结: ['Next Loosing (LB)', '次のLB'], 下一第10座: ['Next 10th from Fortune', '次の第10サイン'],
		起算点: ['Starting Point', 'リリースの基点'], 期主: ['Lord', '支配星'], 座: ['Sign', 'サイン'], 福点起: ['From Fortune', 'フォーチュンから'], 天数: ['Days', '日数'], 标记: ['Marks', '備考'], 级: ['Level', 'レベル'], 起止: ['Dates', '期間'],
		高峰: ['Peak', 'ピーク'], '高峰（最显）': ['Peak (strongest)', 'ピーク（最強）'], 解结: ['LB', 'LB'], 截短: ['cut short', '途中終了'],
		'二级期（起日）': ['Level 2 (start dates)', 'レベル2（開始日）'], '三级期（起日）': ['Level 3 (start dates)', 'レベル3（開始日）'],
		'#一级期': ['Level 1 Periods', 'レベル1の期間'], '#当前一级期的二级期': ['Level 2 within the Current Level 1', '現在のレベル1内のレベル2'], '#当前二级期的三级期': ['Level 3 within the Current Level 2', '現在のレベル2内のレベル3'], '#当前三级期的四级期': ['Level 4 within the Current Level 3', '現在のレベル3内のレベル4'],
		'#其余一级期的二级期': ['Level 2 within the Other Level 1 Periods', 'ほかのレベル1内のレベル2'], '#前后一级期的二级期': ['Level 2 within the Adjacent Level 1 Periods', '前後のレベル1内のレベル2'], '#当前一级期内其余各二级期的三级期': ['Level 3 within the Other Level 2 Periods of the Current Level 1', '現在のレベル1のほかのレベル2内のレベル3'],
		'#页面上选中的一支': ['Branch Selected on the Page', '画面で選択した期間'], '#各级期': ['Periods by Level', '各レベルの期間'],
		'加粗的是高峰期；LB 是解结。': ['Peak periods are in bold; LB marks the loosing of the bond.', '太字はピーク期、LB は結び目の解放。'],
		各座年数: ['Years of the Signs', '各サインの年数'],
		'从福点所在座数到该座是第几座；第 1、4、7、10 座为高峰期，第 10 座最显。': ['The place of the sign counted from the sign of Fortune. Places 1, 4, 7 and 10 are peak periods, the 10th the strongest.', 'フォーチュンのあるサインから数えて何番目のサインかを示す。1・4・7・10番目がピーク期で、10番目が最も強い。'],
		'自所选起算点(默认福点，可改精神点等)所在星座起，按各星座守护星小年逐座、逐层释放(摩羯例外取 27 年)，划分人生篇章(一级期，一年按 360 日)与子期(二级期，一月按 30 日)。': ['From the sign of the chosen lot (Fortune by default, or Spirit and others), the signs release in zodiacal order, level by level, each for the least years of its ruler (Capricorn is the exception, 27 years). Level 1 marks the chapters of life, with a year of 360 days; Level 2 divides them, with a month of 30 days.', '選んだロット（初期設定はフォーチュン、スピリットなどにも変更可）のあるサインから、サインの順に、各サインの支配星の小年数で段階ごとにリリースする（山羊座だけは27年）。レベル1は人生の章で1年を360日、レベル2はその下の区分で1か月を30日とする。'],
		'期主星及其本命状态定该段主题；解结(LB，子期转满十二座后跳到对座，同一上级期内只一次)为重大转折；子期落福点所在座的四正位(第 1 / 4 / 7 / 10 座，第 10 座尤显)为高峰期 —— 更活跃、更关键，不等于吉；从精神点释放也按福点量；吉凶先看该座里与照到该座的星曜(吉星、凶星同座或相照)，再看期主星的状态。': ['The lord of the period and its natal condition set the theme. The loosing of the bond (LB), when the sub-periods have run through twelve signs and jump to the opposite sign (once within each higher period), marks a major turning point. Sub-periods in signs angular to Fortune (1st, 4th, 7th, 10th, above all the 10th) are peak periods: more active and more important, not necessarily fortunate; releasing from Spirit is also measured from Fortune. For good or ill, look first at the planets in or aspecting the sign (benefics and malefics), then at the condition of its lord.', '期間の支配星とその出生図での状態がテーマを決める。結び目の解放（LB。下位の期間が12サインを一巡して対向のサインへ移る。上位の期間ごとに一度だけ）は大きな転換点。フォーチュンのサインからアンギュラーのサイン（1・4・7・10番目、特に10番目）に当たる下位の期間はピーク期で、活発で重要な時期だが吉とは限らない。スピリットからのリリースもフォーチュンを基準に測る。吉凶はまずそのサインに在住またはアスペクトする天体（ベネフィックとマレフィック）を見て、次に支配星の状態を見る。'],
	},
};

// 十年大运:名义年龄「10年9个月」「3天 04:20」
const span = (m, u)=>[[m[1], u[0]], [m[2], u[1]], [m[3], u[2]], [m[4], '']].filter((x)=>x[0]).map((x)=>`${x[0]}${x[1]}`).join(u[3]);
const NOMINAL = /^(?=.)(?:(\d+)年)?(?:(\d+)个月)?(?:(\d+)天)?(?: (\d{2}:\d{2}))?$/;
export const DECENNIALS = {
	zh: plainSign,
	patterns: [starPattern, [NOMINAL, (m)=>span(m, ['y', 'm', 'd', ' ']), (m)=>span(m, ['年', 'か月', '日', ''])]],
	terms: {
		...COMMON,
		主期: ['Major Period', 'メジャー期'], 子期: ['Sub-period', 'サブ期'], 三级期: ['Level 3', '第3レベル'], 四级期: ['Level 4', '第4レベル'], 主星: ['Lord', '支配星'], 级: ['Level', 'レベル'],
		主期起止: ['Major Dates', 'メジャー期の期間'], 子期起止: ['Sub-period Dates', 'サブ期の期間'], 三级期起止: ['Level 3 Dates', '第3レベルの期間'], 四级期起止: ['Level 4 Dates', '第4レベルの期間'],
		下一主期: ['Next Major Period', '次のメジャー期'], 下一子期: ['Next Sub-period', '次のサブ期'], 名义年龄: ['Nominal Age', '名目年齢'], 月数: ['Months', '月数'],
		'子期（起日）': ['Sub-periods (start dates)', 'サブ期（開始日）'], '三级期（起日）': ['Level 3 (start dates)', '第3レベル（開始日）'],
		'#主期': ['Major Periods', 'メジャー期'], '#当前主期的子期': ['Sub-periods of the Current Major Period', '現在のメジャー期のサブ期'], '#当前子期的三级期': ['Level 3 within the Current Sub-period', '現在のサブ期内の第3レベル'], '#当前三级期的四级期': ['Level 4 within the Current Level 3', '現在の第3レベル内の第4レベル'],
		'#其余主期的子期': ['Sub-periods of the Other Major Periods', 'ほかのメジャー期のサブ期'], '#前后主期的子期': ['Sub-periods of the Adjacent Major Periods', '前後のメジャー期のサブ期'], '#各主期的三级期': ['Level 3 in Every Major Period', '各メジャー期の第3レベル'], '#各级期': ['Periods by Level', '各レベルの期間'], '#页面上选中的一支': ['Branch Selected on the Page', '画面で選択した期間'],
		起运主星: ['Starting Planet', '起点となる天体'], 得时光体: ['sect light', 'セクトの光体'], 分配次序: ['Order', '配分の順序'], 实际黄道次序: ['zodiacal order in the chart', '出生図での黄道順'], 迦勒底星序: ['Chaldean order', 'カルデア・オーダー'],
		日限体系: ['Day Method', '日数の配分法'], 'Valens（精确）': ['Valens (exact)', 'ウァレンス（精密）'], 'Hephaistio（整日表）': ['Hephaistio (whole-day table)', 'ヘファイスティオン（整数日の表）'], 时间口径: ['Year Length', '1年の長さ'],
		'希腊期法，诸星依序轮值主政各 129 个月(约 10.75 年)，内按行星小年分子期。': ['A Hellenistic period system: the planets take turns ruling 129 months each (about 10.75 years), divided into sub-periods by the least years of the planets.', 'ヘレニズム起源の期法。各天体が順に129か月（約10.75年）ずつ支配し、その中を惑星の小年数でサブ期に分ける。'],
		'主政星+子期星组合定阶段主题；换主政为人生大节点。': ['The ruler of the major period together with the sub-period planet sets the theme; a change of major ruler is a turning point in life.', 'メジャー期の支配星とサブ期の天体の組み合わせがその段階のテーマを決める。メジャー期の交代は人生の大きな節目となる。'],
	},
};

// 129 年系统与 Balbillus
const LORDS = {
	...COMMON,
	主限: ['Major Period', 'メジャー期'], 子限: ['Sub-period', 'サブ期'], 主限起止: ['Major Dates', 'メジャー期の期間'], 子限起止: ['Sub-period Dates', 'サブ期の期間'], 下一子限: ['Next Sub-period', '次のサブ期'], 下一主限: ['Next Major Period', '次のメジャー期'],
	'#主限一览': ['Major Periods', 'メジャー期の一覧'], '#当前主限的子限': ['Sub-periods of the Current Major Period', '現在のメジャー期のサブ期'], '#其余主限的子限': ['Sub-periods of the Other Major Periods', 'ほかのメジャー期のサブ期'], '#前后主限的子限': ['Sub-periods of the Adjacent Major Periods', '前後のメジャー期のサブ期'],
	余下无子限: ['none (rest of the period)', 'なし（残りの期間）'], 空: ['none', 'なし'], 起始星: ['Starting Planet', '起点となる天体'], 区分光体: ['sect light', 'セクトの光体'], 次序: ['Order', '順序'], 本命黄经序: ['by natal longitude', '出生図の黄経順'], '黄道顺序（本命黄经递增）': ['zodiacal, by natal longitude', '黄道順（出生図の黄経順）'], '迦勒底序（土木火日金水月）': ['Chaldean order', 'カルデア・オーダー'],
	年制: ['Year Length', '1年の長さ'], '回归年（365.2422 日）': ['tropical year (365.2422 days)', '回帰年（365.2422日）'], '希腊化配期年（360 日）': ['Hellenistic period year (360 days)', 'ヘレニズムの期法の年（360日）'],
	子限算法: ['Sub-period Method', 'サブ期の計算'], 距离口径: ['Distance', '距離の取り方'], 最近角距: ['shortest arc', '最短の弧'], 顺黄道距: ['along the zodiac', '黄道順の弧'], 距擢升度: ['From Exaltation Degree', '高揚度からの距離'],
	'日数法（子星小年 × ⌊2.5 × 主星小年⌋ 日，不填满主限）': ['by days (least years of the sub-planet × ⌊2.5 × least years of the major planet⌋ days; does not fill the major period)', '日数法（サブ期の天体の小年数 × ⌊2.5 × メジャー期の天体の小年数⌋ 日。メジャー期は埋まらない）'],
	'比例法（主限 × 子星小年 ⁄ 129，填满主限）': ['proportional (major period × least years of the sub-planet ⁄ 129; fills the major period)', '比例法（メジャー期 × サブ期の天体の小年数 ⁄ 129。メジャー期を埋める）'],
	'七等分（主限 ⁄ 7）': ['seven equal parts (major period ⁄ 7)', '7等分（メジャー期 ⁄ 7）'],
	'一轮（各子限 = 该星上一层时长 ÷ 12，不填满父期）': ['one round (each sub-period = the planet\'s length one level up ÷ 12; does not fill the period)', '一巡のみ（各サブ期 = その天体の一つ上の期間 ÷ 12。上の期間は埋まらない）'],
	'循环（一轮接一轮直到父期末）': ['repeating (round after round to the end of the period)', '繰り返し（上の期間の終わりまで巡回）'], '填满（一轮，末段拉长到父期末）': ['filled (one round, the last sub-period extended to the end)', '埋める（一巡し、最後のサブ期を終わりまで延ばす）'],
};
const yearPattern = [/^(恒星|Abu Ma'shar |Masha'allah |Bija )年（([\d.]+) 日）$/, (m)=>`${m[1] === '恒星' ? 'sidereal' : m[1].trim()} year (${m[2]} days)`, (m)=>`${m[1] === '恒星' ? '恒星年' : `${m[1].trim()} の年`}（${m[2]}日）`];
export const YEAR129 = {
	zh: plainSign,
	patterns: [[/^([\d.]+) 年$/, (m)=>`${m[1]} yr`, (m)=>`${m[1]}年`], yearPattern, starPattern],
	terms: {
		...LORDS, '129 年系统': ['129-Year System', '129年体系'],
		'七星各管其小年(土30木12火15日19金8水20月25，合 129 年)；主限长度 = 小年 × 年长，七星按所选次序(本命黄经序或迦勒底序)从起始星铺开。': ['Each of the seven planets rules its least years (Saturn 30, Jupiter 12, Mars 15, Sun 19, Venus 8, Mercury 20, Moon 25; 129 in all). Major period = least years × year length, in the chosen order (natal longitude or Chaldean) from the starting planet.', '七つの天体がそれぞれの小年数を支配する（土星30・木星12・火星15・太陽19・金星8・水星20・月25、合計129年）。メジャー期 = 小年数 × 1年の長さ。選んだ順序（出生図の黄経順またはカルデア・オーダー）で起点の天体から並べる。'],
		'子限从本主限星起按同一次序：日数法每颗 = 子星小年 × ⌊2.5 × 主星小年⌋ 日(一轮不填满主限，余下时段无子限)；比例法 = 主限 × 子星小年 ⁄ 129；七等分 = 主限 ⁄ 7。': ['Sub-periods follow the same order from the major planet. By days: least years of the sub-planet × ⌊2.5 × least years of the major planet⌋ days (the rest of the major period has none). Proportional: major period × least years of the sub-planet ⁄ 129. Equal: major period ⁄ 7.', 'サブ期はメジャー期の天体から同じ順序で並ぶ。日数法：サブ期の天体の小年数 × ⌊2.5 × メジャー期の天体の小年数⌋ 日（一巡ではメジャー期が埋まらず、残りにサブ期はない）。比例法：メジャー期 × サブ期の天体の小年数 ⁄ 129。7等分：メジャー期 ⁄ 7。'],
		'主限星定大阶段，子限星定小阶段，起讫日期定应期窗口。': ['The major planet sets the larger stage, the sub-planet the smaller one; the dates give the window of timing.', 'メジャー期の天体が大きな段階を、サブ期の天体が小さな段階を示す。開始日と終了日が時期の目安となる。'],
	},
};
export const BALBILLUS = {
	zh: plainSign,
	patterns: [[/^(..)主限末尾的(..)子限截短为 ([\d.]+) 年。$/, (m, tr)=>`The last sub-period of ${tr(m[1])}, that of ${tr(m[2])}, is cut short at ${m[3]} years.`, (m, tr)=>`${tr(m[1])}のメジャー期は最後の${tr(m[2])}サブ期が${m[3]}年で打ち切られる。`], yearPattern, starPattern],
	terms: {
		...LORDS,
		'罗马期法，主限长度 = N′ ×(360 − d)⁄ 360 年，d 为本命星所在度(黄经取整加一)离其擢升度的整度角距，N′ = 水20 / 金8 / 木12 / 土30 / 日18 / 月24 / 火14；七星按本命黄经序自起始星铺开。': ['A Roman period system. Major period = N′ × (360 − d) ⁄ 360 years, where d is the distance in whole degrees between the planet\'s natal degree and its exaltation degree, and N′ = Mercury 20, Venus 8, Jupiter 12, Saturn 30, Sun 18, Moon 24, Mars 14. The planets follow in order of natal longitude from the starting planet.', 'ローマ時代の期法。メジャー期 = N′ ×（360 − d）⁄ 360 年。d は出生図での天体の度数とその高揚度との整数度の距離、N′ は水星20・金星8・木星12・土星30・太陽18・月24・火星14。起点の天体から出生図の黄経順に並べる。'],
		'子限从父期主星起按同一次序，每颗 = 该星上一层时长 ÷ 12(第三层 ÷ 144)；一轮合计不到父期。': ['Sub-periods follow the same order from the lord of the period; each = the planet\'s length one level up ÷ 12 (÷ 144 at the third level). One round falls short of the whole period.', 'サブ期はその期間の支配星から同じ順序で並び、それぞれ = その天体の一つ上の期間 ÷ 12（第3レベルは ÷ 144）。一巡の合計は上の期間に満たない。'],
		'主限星与子限星组合断该段主题；换限日期为节点。': ['Read the major and sub-period planets together for the theme of the stage; the changeover dates are the turning points.', 'メジャー期とサブ期の天体を組み合わせてその段階のテーマを読む。交代の日付が節目となる。'],
	},
};

export const AGES = {
	terms: {
		...COMMON,
		当前主政: ['Current Lord', '現在の支配星'], 主政: ['Lord', '支配星'], 下一主政: ['Next Lord', '次の支配星'], 定位星: ['Dispositor', 'ディスポジター'], 年龄段: ['Ages', '年齢'], 起止: ['Dates', '期間'], 星: ['Planet', '天体'],
		'#人生七段': ['The Seven Ages', '人生の七つの時期'], 人生七段: ['Seven Ages', '七つの時期'], '#七政四档年数': ['Four Grades of Planetary Years', '七天体の四種の年数'], 四档年数: ['Four Grades', '四種の年数'],
		小年: ['Least', '小年数'], 中年: ['Middle', '中年数'], 大年: ['Greater', '大年数'], 极大年: ['Greatest', '極大年数'],
		'各年龄带由一颗古典行星主管，当前年龄所落之带为主运行星。': ['Ptolemy\'s seven ages: each age band is ruled by one classical planet; the band of the current age gives the planet in charge.', 'プトレマイオスによる人生の七段階。各年齢層を古典の一天体が支配し、現在の年齢層の天体がその時期を司る。'],
		'七政各有四档通用年数：小年为传统定数（七政小年之和为 129），中年为小年与大年之平均，大年为五星各自所辖界度数之和（日取 120、月取 108），极大年为传统极数。': ['Each planet has four grades of years. Least years are the traditional numbers (129 in all); middle years are the average of least and greater; greater years are the total degrees of the bounds each of the five planets rules (Sun 120, Moon 108); greatest years are the traditional maximum.', '七天体にはそれぞれ四種の年数がある。小年数は伝統的な定数（合計129）、中年数は小年数と大年数の平均、大年数は五惑星がそれぞれ支配するタームの度数の合計（太陽は120、月は108）、極大年数は伝統的な最大値。'],
		'人生依序由月亮/水星/金星/太阳/火星/木星/土星主政固定年岁段(4/10/8/19/15/12/30 年制式)。': ['Life is ruled in turn by the Moon, Mercury, Venus, the Sun, Mars, Jupiter and Saturn for fixed spans of 4, 10, 8, 19, 15, 12 and 30 years.', '人生は月・水星・金星・太陽・火星・木星・土星の順に、4・10・8・19・15・12・30年の決まった期間ずつ支配される。'],
		'当前年龄所处主政星定人生阶段基调；主政星本命状态定该阶段顺逆。': ['The planet ruling the current age sets the tone of this stage of life; its natal condition shows whether the stage runs smoothly.', '現在の年齢を支配する天体が人生のその段階の基調を決め、その天体の出生図での状態が順調かどうかを示す。'],
	},
};
const HALF = { 上半生: ['first half of life', '前半生'], 下半生: ['second half of life', '後半生'], 贯穿: ['throughout life', '生涯'], 贯穿全程: ['throughout life', '生涯'] };
const ROLE = { 主三分主星: ['First ruler', '第一ルーラー'], 次三分主星: ['Second ruler', '第二ルーラー'], 协作主星: ['Cooperating ruler', '協力ルーラー'], 单主: ['Sole ruler', '単独のルーラー'], 唯一主星: ['Sole ruler', '単独のルーラー'] };
const roleText = (m, i)=>`${ROLE[m[1]][i]}${m[2] ? (i ? `（${HALF[m[2]][1]}）` : ` (${HALF[m[2]][0]})`) : ''}`;
export const TRIPLICITY = {
	patterns: [[/^(主三分主星|次三分主星|协作主星|单主|唯一主星)(?:（(上半生|下半生|贯穿|贯穿全程)）)?$/, (m)=>roleText(m, 0), (m)=>roleText(m, 1)]],
	terms: {
		...COMMON,
		阶段: ['Stage', '段階'], 主星: ['Ruler', 'ルーラー'], 宫性: ['House Type', 'ハウスの種類'], 强弱: ['Strength', '強さ'], 状态: ['Dignity', 'ディグニティ'], 年龄段: ['Ages', '年齢'], 起止: ['Dates', '期間'], 小年: ['Least Years', '小年数'], 下一阶段: ['Next Stage', '次の段階'],
		角宫: ['angular', 'アンギュラー'], 续宫: ['succedent', 'サクシデント'], 果宫: ['cadent', 'カデント'], 旺: ['strong', '強い'], 中: ['moderate', '中程度'], 衰: ['weak', '弱い'],
		入庙: ['domicile', 'ドミサイル'], 入旺: ['exaltation', 'エグザルテーション'], 无尊贵: ['no dignity', 'ディグニティなし'],
		'#各阶段主星': ['Rulers of the Stages of Life', '人生の各段階のルーラー'], '#十二宫三分主星象征': ['Triplicity Rulers of the Twelve Houses', '十二ハウスのトリプリシティ・ルーラーの意味'], 一主: ['First', '第一'], 二主: ['Second', '第二'], 三主: ['Third', '第三'],
		得时光体: ['Sect Light', 'セクトの光体'], 三分体系: ['Triplicity System', 'トリプリシティの方式'], 分段: ['Division', '区分'],
		'多罗特三主（昼/夜/共同）': ['Dorotheus: three rulers (day, night, cooperating)', 'ドロテウスの三ルーラー（昼・夜・協力）'], '托勒密二主（昼/夜）': ['Ptolemy: two rulers (day, night)', 'プトレマイオスの二ルーラー（昼・夜）'], '托勒密·水象变体': ['Ptolemy, variant for the water signs', 'プトレマイオス（水のサインの異説）'],
		'三分（0–25 / 25–50 / 50–75）': ['thirds (0–25, 25–50, 50–75)', '三分割（0–25 / 25–50 / 50–75）'], '两分（上半生 / 下半生 + 协作贯穿）': ['halves (first and second half of life; the cooperating ruler throughout)', '二分割（前半生・後半生、協力するルーラーは生涯を通じて）'], 二主各掌上下半生: ['two rulers, one for each half of life', '二つのルーラーが前半生と後半生を一つずつ受け持つ'], 单主贯穿全程: ['one ruler throughout life', '一つのルーラーが生涯を通じて受け持つ'],
		'行星落角宫主该阶段鼎盛、续宫居中、果宫衰减；再结合入庙旺/受克与定位星综合论断。': ['An angular ruler makes the stage flourish, a succedent one is moderate, a cadent one weakens it; weigh this with dignity, affliction and the dispositor.', 'ルーラーがアンギュラーならその段階は栄え、サクシデントなら中程度、カデントなら衰える。ディグニティ、傷つき、ディスポジターと合わせて判断する。'],
		'当值光体(昼生取太阳、夜生取月亮)所在星座的三分性三主星(日/夜/伴)依序主管人生前/中/后三段。': ['The three triplicity rulers (day, night, cooperating) of the sign of the sect light (the Sun by day, the Moon by night) rule the first, middle and last parts of life in turn.', 'セクトの光体（昼生まれは太陽、夜生まれは月）のあるサインの三つのトリプリシティ・ルーラー（昼・夜・協力）が、人生の前・中・後の三つの時期を順に司る。'],
		'各段主星的本命状态(庙旺陷落/宫位/受克)直接定该人生阶段的整体成色。': ['The natal condition of each ruler (dignity, house, affliction) shows how that stage of life goes as a whole.', '各ルーラーの出生図での状態（ディグニティ、ハウス、傷つき）が、その人生段階全体の良し悪しを示す。'],
	},
};

const RAY = { 六合: ['sextile', 'セクスタイル'], 四分: ['square', 'スクエア'], 三分: ['trine', 'トライン'] };
const rayPattern = [/^(六合|四分|三分)·(左|右)$/, (m)=>`${m[2] === '左' ? 'left' : 'right'} ${RAY[m[1]][0]}`, (m)=>`${m[2]}${RAY[m[1]][1]}`];
export const DISTRIBUTIONS = {
	zh: plainSign,
	patterns: [starPattern, rayPattern, [/^(牡羊|金牛|双子|巨蟹|狮子|室女|天秤|天蝎|射手|摩羯|宝瓶|双鱼)界$/, (m, t)=>`${t(m[1])} bounds`, (m, t)=>`${t(m[1])}のターム`], [/^(\d+) 年$/, (m)=>`${m[1]} years`, (m)=>`${m[1]}年`]],
	terms: {
		...COMMON,
		分配星: ['Distributor', 'ディストリビューター'], 伙伴星: ['Partner', 'パートナー'], 界: ['Bounds', 'ターム'], 所在界: ['Bounds', 'ターム'], 分配星起止: ['Distributor Dates', 'ディストリビューターの期間'], 伙伴星起止: ['Partner Dates', 'パートナーの期間'], 下一伙伴星: ['Next Partner', '次のパートナー'], 下一分配星: ['Next Distributor', '次のディストリビューター'], 期内伙伴星: ['Partners Entering', '期間内に入るパートナー'],
		'#七星本命': ['Natal Planets', '七天体の出生図での位置'], 星: ['Planet', '天体'], '#分配星（界主）': ['Distributors (Bound Lords)', 'ディストリビューター（タームのロード）'], '#伙伴星': ['Partners', 'パートナー'], '#分配星与伙伴星逐段': ['Distributor and Partner, Stage by Stage', 'ディストリビューターとパートナーの組み合わせ'], '#此刻前后各段': ['Stages Around Now', '現在前後の組み合わせ'],
		相位: ['Aspect', 'アスペクト'], 相位点: ['Aspect Point', 'アスペクト点'], 本体: ['body', '本体に会合'], 对冲: ['opposition', 'オポジション'],
		'上升时间（星座内均匀，古典）': ['ascensional times (uniform within each sign, classical)', '上昇時間（サイン内で均一、古典）'], '斜升差（逐度精确）': ['oblique ascension (degree by degree)', '斜昇差（度ごとに精密）'], 'Qisma（每度 1 年）': ['Qisma (1 year per degree)', 'Qisma（1度1年）'], '埃及年（365 日）': ['Egyptian year (365 days)', 'エジプト年（365日）'], '儒略年（365.25 日）': ['Julian year (365.25 days)', 'ユリウス年（365.25日）'], '回归年（365.2422 日）': ['tropical year (365.2422 days)', '回帰年（365.2422日）'],
		发放点: ['Releaser', 'リリース点'], 时间算法: ['Timing', '時間の計算'], 年长: ['Year Length', '1年の長さ'], 推算年限: ['Span', '計算範囲'], 时间与伙伴: ['Timing and Partners', '時間とパートナー'],
		'左、右': ['Left, Right', '左・右'], '左为顺黄道一侧（本命黄经加角度），右为逆黄道一侧（减角度）。': ['Left is the side in the order of the signs (natal longitude plus the angle); right is the side against it (minus the angle).', '左はサインの順方向の側（出生図の黄経に角度を加える）、右は逆方向の側（角度を引く）。'],
		'周日运动把黄道各度依次带上地平，发放点(默认上升)顺黄道走过其后各界，每一界一期，界主星即该期的「分配星」；界表用当前全局界系设置。': ['As the diurnal motion brings each degree of the zodiac over the horizon, the releaser (the Ascendant by default) passes through the bounds that follow. Each set of bounds is one period, and its lord is the distributor. The table of bounds follows the global setting.', '日周運動で黄道の各度が順に地平線を昇るにつれ、リリース点（初期設定はアセンダント）が後に続くタームを通過する。一つのタームが一つの期間で、そのロードがディストリビューターとなる。タームの表は全体設定に従う。'],
		'上升时间法(古典)每度年数 = 该星座在出生纬度的上升时间 ÷ 30；斜升差法逐度取斜升差；Qisma 每度 1 年。伙伴星 = 发放点最近经过的七星本体或其左右 60˚ / 90˚ / 120˚、180˚ 相位点，各管到下一点为止。': ['Ascensional times (classical): years per degree = the sign\'s rising time at the birth latitude ÷ 30. Oblique ascension: the difference is taken degree by degree. Qisma: 1 year per degree. The partner is the body of one of the seven planets, or its left or right 60° / 90° / 120° or its 180° aspect point, that the releaser passed most recently; each rules until the next point.', '上昇時間法（古典）：1度あたりの年数 = 出生緯度でのそのサインの上昇時間 ÷ 30。斜昇差法：度ごとに斜昇差を取る。Qisma：1度1年。パートナーは、リリース点が直近に通過した七天体の本体、または左右60°・90°・120°と180°のアスペクト点で、次の点まで支配する。'],
		'分配星定该期大方向，伙伴星定其中的具体境遇；换界、换伙伴即换阶段。': ['The distributor sets the general direction of the period, the partner the particular circumstances within it; a change of bounds or of partner begins a new stage.', 'ディストリビューターが期間の大きな方向を、パートナーがその中の具体的な状況を示す。タームやパートナーが替わると新しい段階に入る。'],
	},
};

const HITS = { 应期: ['Contacts', 'アスペクト'], 上一应期: ['Previous Contact', '前のアスペクト'], 下一应期: ['Next Contact', '次のアスペクト'], '#此刻前后的应期': ['Contacts Around Now', '現在前後のアスペクト'], '#全部应期': ['All Contacts', 'すべてのアスペクト'], 本命点: ['Natal Point', '出生図のポイント'],
	合: ['conjunct', 'コンジャンクション'], 冲: ['opposite', 'オポジション'], 六合: ['sextile', 'セクスタイル'], 刑: ['square', 'スクエア'], 四分: ['square', 'スクエア'], 拱: ['trine', 'トライン'], 三分: ['trine', 'トライン'],
	'左、右': ['Left, Right', '左・右'], '左为顺黄道一侧（本命黄经加角度），右为逆黄道一侧（减角度）。': DISTRIBUTIONS.terms['左为顺黄道一侧（本命黄经加角度），右为逆黄道一侧（减角度）。'], 年长: ['Year Length', '1年の長さ'], '回归年（365.2422 日）': LORDS['回归年（365.2422 日）'], '希腊化配期年（360 日）': LORDS['希腊化配期年（360 日）'] };
const sidePattern = [/^(六合|四分|三分|刑|拱)·(左|右)$/, (m)=>`${m[2] === '左' ? 'left' : 'right'} ${HITS[m[1]][0]}`, (m)=>`${m[2]}${HITS[m[1]][1]}`];
// 一行要写两件应期的表:四轴、交点用占星软件通行的短写,日文的合与衝照古典派写法
const NARROW = { 上升: ['Asc', 'ASC'], 下降: ['Desc', 'DSC'], 中天: ['MC', 'MC'], 天底: ['IC', 'IC'], 北交: ['N Node', 'ヘッド'], 南交: ['S Node', 'テイル'], 合: ['conj.', '合'], 冲: ['opp.', '衝'] };
export const AGEPOINT = {
	patterns: [sidePattern, yearPattern, [/^(\d+) 岁$/, (m)=>`${m[1]} years`, (m)=>`${m[1]}歳`]],
	terms: {
		...COMMON, ...HITS, ...NARROW,
		福点: ['Lot of Fortune', 'フォーチュン'], 年龄推进点: ['Age Point', 'エイジポイント'], 年龄点: ['Age Point', 'エイジポイント'], 本宫起止: ['Dates in This House', 'このハウスの期間'], 本宫年龄: ['Ages in This House', 'このハウスの年齢'], '#十二宫': ['The Twelve Houses', '十二ハウス'], 入宫位置: ['Position on Entry', '入る時の位置'], 每年行度: ['Motion per Year', '1年の移動度数'], '格内为宫数。': ['The figures are house numbers.', '数字はハウス番号。'],
		'#各点应期（岁）': ['Ages of Contact by Natal Point', 'ポイント別アスペクトの年齢'], '#逐年位置': ['Position Year by Year', '年ごとの位置'], 位置: ['Position', '位置'],
		推进方式: ['Progression', '進め方'], 'Koch 宫（每宫 6 年，宫内匀速）': ['Koch houses (6 years each, even motion within a house)', 'コッホ・ハウス（1ハウス6年、ハウス内は等速）'], '等速（自上升每年 5˚）': ['uniform (5° a year from the Ascendant)', '等速（アセンダントから1年5°）'],
		应期范围: ['Contacts Listed', '対象'], '全部点 × 五种相位': ['all points × five aspects', '全ポイント × 五種のアスペクト'], 只报合七星: ['conjunctions with the seven planets only', '七天体との会合のみ'], 推算年限: ['Span', '計算範囲'],
		'年龄点自上升点起逐宫顺行，每宫 6 年、72 年回到上升。Koch 宫档在每宫内按黄道跨度匀速(宽宫走得快)；等速档自上升每年 5˚(= 上升起等宫)。': ['The age point starts at the Ascendant and moves through the houses in order, 6 years to a house, returning to the Ascendant at 72. With Koch houses it moves evenly within each house (faster in a wide house); with uniform motion it covers 5° a year from the Ascendant (equal houses).', 'エイジポイントはアセンダントから始まり、ハウスの順に1ハウス6年で進み、72年でアセンダントに戻る。コッホ・ハウスでは各ハウスの中を黄道の幅に応じて等速で進み（広いハウスほど速い）、等速の場合はアセンダントから1年に5°進む（イコール・ハウス）。'],
		'年龄点经过本命点(日月五星、天王 / 海王 / 冥王、北交、福点、四轴)或其左右六合 / 四分 / 三分与冲的位置，按精确穿越岁数列出；只报合档只看合七星。': ['The ages at which the age point crosses a natal point (the seven planets, Uranus, Neptune, Pluto, the North Node, Fortune and the four angles) or its left or right sextile, square or trine, or its opposition.', 'エイジポイントが出生図のポイント（七天体、天王星・海王星・冥王星、ドラゴンヘッド、フォーチュン、四つのアングル）またはその左右のセクスタイル・スクエア・トライン、オポジションの位置を通過する正確な年齢を示す。'],
		'落宫定人生课题场域，事件岁数标记该年龄的关键主题；合与冲最强，四分次之，三分 / 六合较顺。': ['The house shows the field of life, the ages of contact the key theme of that year; conjunction and opposition are the strongest, then the square, while trine and sextile run more smoothly.', '滞在するハウスが人生の課題の分野を、通過する年齢がその年の主なテーマを示す。合と衝が最も強く、スクエアがそれに次ぎ、トラインとセクスタイルは比較的穏やか。'],
	},
};
export const PERSIAN = {
	patterns: [[/^第 (\d+) 宫头$/, (m)=>`cusp ${m[1]}`, (m)=>`${m[1]}カスプ`], [/^黄经序第 (\d+) 个宫头$/, (m)=>`cusp no. ${m[1]} by longitude`, (m)=>`黄経順で${m[1]}番目のカスプ`], [/^(波斯|Profected|Naibod) ([\d˚°′″]+)\/年$/, (m)=>`${m[1] === '波斯' ? 'Persian' : m[1]}, ${m[2]} per year`, (m)=>`${m[1] === '波斯' ? 'ペルシャ式' : m[1]}、1年に${m[2]}`], yearPattern],
	terms: {
		推运时间: ['Target Time', '対象の時刻'],
		...COMMON, ...HITS, ...NARROW, 六合: ['sextile', '60度'], 刑: ['square', '90度'], 拱: ['trine', '120度'], 福点: ['Fortune', 'フォーチュン'],
		向运年龄: ['Directed Age', 'ディレクションの年齢'], 再下一应期: ['The One After', 'その次のアスペクト'], 向运星: ['Directed', '進行天体'], '#一生合与冲（七政、四轴、福点）': ['Lifetime Conjunctions and Oppositions', '生涯の合と衝（七天体・アングル・フォーチュン）'],
		推进速率: ['Rate', '進む速さ'], 方向: ['Direction', '方向'], 顺向: ['direct', '順行方向'], 逆向: ['converse', '逆行方向'], 七龄周期律: ['periods of the seven ages', '七つの時期の周期'], 周期: ['Periods', '周期'],
		'十星各按所配年数走一周顺向推进(月 4、金 8、水 10、木 12、火 15、日 19、土 30、天 84、海 165、冥 248 年一周；七曜取托勒密人生七龄的年数、土星取小年、三王星取恒星周期)，交点与阿拉伯点不向运，本命宫头不动；下表为向运星触及本命的应期。': ['Each of the ten planets circles the zodiac in its own number of years, moving direct (Moon 4, Venus 8, Mercury 10, Jupiter 12, Mars 15, Sun 19, Saturn 30, Uranus 84, Neptune 165, Pluto 248). The nodes and lots are not directed.', '十天体がそれぞれの年数で黄道を順方向に一周する（月4・金星8・水星10・木星12・火星15・太陽19・土星30・天王星84・海王星165・冥王星248年）。ノードとロットは進めない。'],
		'十星各按所配年数走一周逆向(Converse)推进(月 4、金 8、水 10、木 12、火 15、日 19、土 30、天 84、海 165、冥 248 年一周；七曜取托勒密人生七龄的年数、土星取小年、三王星取恒星周期)，交点与阿拉伯点不向运，本命宫头不动；下表为向运星触及本命的应期。': ['Each of the ten planets circles the zodiac in its own number of years, moving converse (Moon 4, Venus 8, Mercury 10, Jupiter 12, Mars 15, Sun 19, Saturn 30, Uranus 84, Neptune 165, Pluto 248). The nodes and lots are not directed.', '十天体がそれぞれの年数で黄道を逆方向に一周する（月4・金星8・水星10・木星12・火星15・太陽19・土星30・天王星84・海王星165・冥王星248年）。ノードとロットは進めない。'],
		'本命宫头不动；第 1、4、7、10 宫头与四轴重合时只写四轴。': ['The natal cusps stay fixed. Where the cusps of houses 1, 4, 7 and 10 fall on the angles, only the angle is named.', '出生図のカスプは動かさない。第1・4・7・10ハウスのカスプがアングルと重なる場合はアングルのみを記す。'],
		'中世纪波斯法，诸点按约 1 度/年向前推进与本命点会照。': ['A medieval Persian method: the points move forward about 1 degree a year and meet the natal points by conjunction and aspect.', '中世ペルシャの方法。各ポイントを1年に約1度ずつ進め、出生図のポイントとのアスペクトを見る。'],
		'向运点与本命点的相位事件按年龄排布；近期命中(距今最近)优先解读。': ['The contacts are listed by age; read those closest to the present first.', 'アスペクトの起こる年齢順に並べる。現在に近いものから読む。'],
	},
};
export const KEYPOINTS = {
	terms: {
		...COMMON,
		年龄: ['Age', '年齢'], 星: ['Planet', '天体'], 起止: ['Dates', '期間'], 位置激活: ['Active by Place', '位置による活性'], 小年激活: ['Active by Least Years', '小年数による活性'], 本年没有: ['none this year', '今年はなし'], 两样都激活: ['Active by Both', '両方で活性'], 十二年内激活最多: ['Most Active in the Next 12 Years', '今後12年で最も活性の多い年'],
		'#各星挂钩的数': ['Number of Each Planet', '各天体の数'], 自释放点起: ['From Release Point', 'リリース点から'], 位置激活岁: ['Next Ages by Place', '位置による次の年齢'], 小年激活岁: ['Next Ages by Least Years', '小年数による次の年齢'], 小年: ['Least Years', '小年数'], 年: ['Year', '年'], 日: ['Su', '日'], 月: ['Mo', '月'], 水: ['Me', '水'], 金: ['Ve', '金'], 火: ['Ma', '火'], 木: ['Ju', '木'], 土: ['Sa', '土'], '● 位置激活　○ 小年激活　◉ 两样都激活': ['● by place  ○ by least years  ◉ both', '● 位置　○ 小年数　◉ 両方'], 因数: ['Factors', '因数の組'], 质数: ['prime', 'なし（素数）'], '#近年': ['Years Around Now', '現在前後の年'], '#逐岁激活': ['Active Planets Year by Year', '年齢ごとの活性天体'],
		释放点: ['Release Point', 'リリース点'], '身（月亮起）': ['Body (from the Moon)', '身体（月から）'], '命（上升起）': ['Life (from the Ascendant)', '命（アセンダントから）'], '魂（太阳起）': ['Soul (from the Sun)', '魂（太陽から）'], '灵（太阳起）': ['Spirit (from the Sun)', '霊（太陽から）'],
		'每颗星取「自释放点起第几个星座」k(1–12)，年龄为 k 的倍数时该星被激活；另按各星专用小年(3/8/18/5/7/9/13)的倍数激活一次。': ['Each planet takes the number k (1–12) of its sign counted from the release point and is active at every age divisible by k; it is also active at multiples of its own least years (Saturn 3, Mercury 8, Sun 18, Venus 5, Mars 7, Jupiter 9, Moon 13).', '各天体はリリース点から数えたサインの番号 k（1–12）を取り、年齢が k の倍数になると活性化する。さらに固有の小年数（土星3・水星8・太陽18・金星5・火星7・木星9・月13）の倍数でも活性化する。'],
		'命中即激活年；k 越小复现越密；结合被激活点的本命性质定主题。': ['A match marks an active year; the smaller k is, the more often it recurs. The natal nature of the active planet gives the theme.', '該当する年が活性の年。k が小さいほど頻繁に繰り返す。活性化した天体の出生図での性質からテーマを読む。'],
	},
};
const METHODS = {
	轮主: ['Lord of the Turn', 'ターンの支配星'], 轨主: ['Lord of the Orb', '軌道の支配星'], 年度分配: ['Annual Distribution', '年度配分'], 月相四分: ['Lunar Quarters', '月相四分'], 月亮单度主: ['Moon Monomoiria', '月のモノモイリア支配星'], 月亮九年: ['Moon Nine Years', '月の9年法'], 九分主: ['Ninth-Part Lord', '九分支配星'], 匀速点: ['Uniform Point', '等速ポイント'], 发展年龄: ['Developmental Ages', '発達年齢'], 周日象限: ['Diurnal Quadrants', '日周象限'], 对数时标: ['Logarithmic Time Scale', '対数時間軸'], 月亮日: ['Moon Days', '月の日'],
	'一年一段，沿所选次序循环': ['one year each, cycling in the chosen order', '1年ずつ、選んだ順序で巡る'], '从出生时的行星时主起，一年一段': ['from the planetary hour lord at birth, one year each', '出生時のプラネタリーアワーのロードから1年ずつ'], '每个太阳返照一段，年主 = 当年小限主，子段按天数表分': ['one period per solar return; the lord of the year is the lord of the annual profection, sub-periods by a table of days', 'ソーラーリターンごとに一期間。年のロードはその年のプロフェクションのロードで、下位の期間は日数表で分ける'],
	'段长 = 小年 × 90 日，沿黄经序走，每轮起点后移三位': ['length = least years × 90 days, in order of longitude, each round starting three places further on', '長さ = 小年数 × 90日。黄経順に進み、一巡ごとに起点が三つ後ろへ移る'], '从月亮所在度的单度主起，年数 = 迦勒底序位，合 28 年一轮': ['from the lord of the Moon\'s degree; years = the place in the Chaldean order, 28 years a round', '月のある度のロードから。年数はカルデア・オーダーの順位で、28年で一巡'], '从月亮所在座起逐座，每座 9 年': ['sign by sign from the Moon\'s sign, 9 years each', '月のあるサインから順に、1サイン9年'], '上升点每走 1˚06′40″ 换一段，段主取九分度主与三分子主': ['a new period each time the Ascendant moves 1°06′40″; its lords are the lord of the ninth part and the sub-lord by thirds', 'アセンダントが1°06′40″進むごとに期間が替わり、九分のロードと三分のサブロードを取る'],
	'一个点从起始位置按黄道匀速前进，走到各点的相位位置记一件事': ['a point moves evenly along the zodiac from the starting position; each aspect point it reaches is an event', '一つの点が起点から黄道を等速で進み、各ポイントのアスペクト位置に達するたびに出来事とする'], '十二段依次 2 到 13 年，合 90 年，把盘上各点换成年龄': ['twelve stages of 2 to 13 years, 90 in all, turn the points of the chart into ages', '2年から13年までの12段階（合計90年）で、チャートの各ポイントを年齢に換える'], '移动点从上升起顺时针走，依次过 12、11 … 1 宫': ['the moving point goes clockwise from the Ascendant through houses 12, 11 … 1', '動点がアセンダントから時計回りに第12、11…1ハウスを通る'],
	'盘面一周按对数时标换成一生，越早的年份占的弧越大；上升是起点，天顶与各星、宫头、座首为目标，同一位置只列一行': ['the circle of the chart is turned into a lifetime on a logarithmic scale, the earliest years taking the largest arcs; the Ascendant is the start, the Midheaven, planets, cusps and sign beginnings the targets', 'チャートの一周を対数の尺度で一生に換える。若い年ほど大きな弧を占める。アセンダントが起点で、MC・天体・カスプ・サインの始まりが目標となる'], '第 3、7、40 日：月亮到达本命月加 30˚、90˚、180˚ 的时刻。改进档取离该日最近的那次到达(第 40 日约在生后第 41 天，是第二次到冲)，经典档取第一次到达': ['days 3, 7 and 40: when the Moon reaches 30°, 90° and 180° from the natal Moon. The improved version takes the arrival nearest to that day (day 40 falls about 41 days after birth, the second opposition), the classic version the first arrival', '第3・7・40日：月が出生図の月から30°・90°・180°に達する時。改良版はその日に最も近い到達（第40日は生後約41日、二度目のオポジション）、古典版は最初の到達を取る'],
};
export const TIMELORDS = {
	patterns: [sidePattern, [/^(牡羊|金牛|双子|巨蟹|狮子|室女|天秤|天蝎|射手|摩羯|宝瓶|双鱼)座首$/, (m, t)=>`0° ${t(m[1])}`, (m, t)=>`${t(m[1])}0°`], yearPattern, [/^每宫 (\d+) 年$/, (m)=>`${m[1]} years per house`, (m)=>`1ハウス${m[1]}年`], [/^(\d+) 年一周$/, (m)=>`one circle in ${m[1]} years`, (m)=>`${m[1]}年で一周`], [/^(\d+)˚\/年$/, (m)=>`${m[1]}° per year`, (m)=>`1年に${m[1]}°`]],
	terms: {
		...COMMON, ...HITS, ...METHODS,
		方法: ['Method', '方法'], 走法说明: ['How It Runs', '進み方'], 目标时刻: ['Target Time', '対象の時刻'], 当前段主: ['Current Lord', '現在のロード'], 起止: ['Dates', '期間'], 当前子段: ['Current Sub-period', '現在のサブ期'], 下一子段: ['Next Sub-period', '次のサブ期'], 下一段主: ['Next Lord', '次のロード'],
		'#后续各段': ['Coming Periods', '今後の期間'], 目标时刻不在列表范围内: ['The target time falls before the first period', '対象の時刻は最初の期間より前'],
		'#当前与后续各段': ['Current and Coming Periods', '現在と今後の期間'], '#当前段的子段': ['Sub-periods of the Current Period', '現在の期間のサブ期'], 段主: ['Lord', 'ロード'], '#各主所管年岁': ['Ages Ruled by Each Lord', '各ロードが司る年齢'], 子段: ['Sub-period', 'サブ期'], '#三个时刻': ['The Three Moments', '三つの時刻'], 日: ['Day', '日目'], 月亮离本命月: ['Moon from Natal Moon', '出生図の月からの距離'], 生后天数: ['Days After Birth', '生後の日数'],
		最近一件: ['Most Recent', '直近の出来事'], 下一件: ['Next', '次の出来事'], 此前没有: ['none so far', 'これまでなし'], '#最近与后续各件': ['Most Recent and Coming Events', '直近と今後の出来事'], 点: ['Point', 'ポイント'], 相位: ['Aspect', 'アスペクト'],
		次序: ['Order', '順序'], 走法: ['Cycle', '巡り方'], 起始星: ['Starting Planet', '起点となる天体'], 出生行星时主: ['Planetary Hour Lord at Birth', '出生時のプラネタリーアワーのロード'], 释放星: ['Releaser', 'リリースする天体'], 子段天数: ['Days of Sub-periods', 'サブ期の日数'], 子段次序: ['Order of Sub-periods', 'サブ期の順序'], 算法: ['Version', '計算法'], 时间: ['Timing', '時間の取り方'], 子主: ['Sub-lord', 'サブロード'], 速率: ['Rate', '速さ'], 起点: ['Start', 'スタート位置'], 分段: ['Division', '区分'], 说明: ['Note', '備考'],
		本命黄经序: ['natal longitude', '出生図の黄経順'], 天文序: ['astronomical order', '天文学的な順序'], 迦勒底序: ['Chaldean order', 'カルデア・オーダー'], 宫主序: ['order of the house lords', 'ハウスのロードの順'], 当年返照盘黄经序: ['longitude in the solar return of the year', 'その年のソーラーリターン図の黄経順'], '单轮(十二年)': ['single round (twelve years)', '一巡（12年）'], '循环(二十四年)': ['cycle (twenty-four years)', '循環（24年）'],
		'甲表(金 22、火 42、木 34)': ['table A (Venus 22, Mars 42, Jupiter 34)', '表A（金星22・火星42・木星34）'], '乙表(金 33、火 36、木 30)': ['table B (Venus 33, Mars 36, Jupiter 30)', '表B（金星33・火星36・木星30）'], 改进: ['improved', '改良版'], 经典: ['classic', '古典版'], '度数(1˚ = 1 年)': ['degrees (1° = 1 year)', '度数（1° = 1年）'], 上升时: ['ascensional times', '上昇時間'], 不反转: ['not reversed', '反転しない'], 首段子主反转: ['first sub-lord reversed', '最初のサブロードを反転'], 按星座: ['by sign', 'サインごと'], 按宫位: ['by house', 'ハウスごと'], '四象限 90 年': ['four quadrants, 90 years', '四つの四分円で90年'],
		'极圈内斜升不单调，上升时档不成立，已改按度数': ['Within the polar circle the oblique ascension is not monotonic, so ascensional times do not apply; degrees are used.', '極圏内では斜昇が単調でなく上昇時間が使えないため、度数で計算した。'],
		'把人生时间分给某颗星或某个座，或把盘上的点换成年龄。期表类(轮主、轨主、年度分配、月相四分、月亮单度主、月亮九年、九分主)看当前段的主星；事件类(匀速点、发展年龄、周日象限、对数时标、月亮日)看被走到的点。': ['These methods assign the time of life to a planet or a sign, or turn the points of the chart into ages. Period methods (Lord of the Turn, Lord of the Orb, annual distribution, lunar quarters, Moon monomoiria, Moon nine years, ninth-part lord) are read by the lord of the current period; event methods (uniform point, developmental ages, diurnal quadrants, logarithmic scale, Moon days) by the point that is reached.', '人生の時間を天体やサインに割り当てる、あるいはチャートのポイントを年齢に換える方法。期間の方法（ターンの支配星、軌道の支配星、年度配分、月相四分、月のモノモイリア支配星、月の9年法、九分支配星）は現在の期間のロードを見る。出来事の方法（等速ポイント、発達年齢、日周象限、対数時間軸、月の日）は到達したポイントを見る。'],
		段起点: ['Period Start', '期間の開始'], '出生 + 累计年数 × 年长；年度分配以真实太阳返照时刻为段起点。': ['Birth + accumulated years × year length; the annual distribution starts at the exact solar return.', '出生 + 累計年数 × 1年の長さ。年度配分は実際のソーラーリターンの時刻から始まる。'],
		'当前段主星的本命状态定这段时间的基调，子段主星定其中的小阶段；事件类以走到的点及相位论当年主题。': ['The natal condition of the current lord sets the tone of the period, the lord of the sub-period the smaller stage within it; with event methods, the point reached and its aspect give the theme of the year.', '現在のロードの出生図での状態がその期間の基調を、サブ期のロードがその中の小さな段階を示す。出来事の方法では、到達したポイントとアスペクトがその年のテーマを示す。'],
	},
};
// 「此刻」里的「主宰宫 3, 6」是一整句
const rulesPattern = [/^主宰宫 ([\d, ]+)$/, (m)=>`rules ${m[1]}`, (m)=>`支配ハウス ${m[1]}`];
FIRDARIA.zh = plainSign;
FIRDARIA.patterns = [starPattern];
[FIRDARIA, RELEASE, DECENNIALS, YEAR129, BALBILLUS, AGES, DISTRIBUTIONS, TIMELORDS].forEach((x)=>{ x.patterns = [rulesPattern].concat(x.patterns || []); });
