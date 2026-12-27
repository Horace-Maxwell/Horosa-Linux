// 主限法、星历、回归一组的译法。英文照古典占星通行说法,日文用本行的片假名与汉字。「短·」开头的只用在折成三栏的窄表里。
const STARS = {
	太阳: ['Sun', '太陽'], 月亮: ['Moon', '月'], 水星: ['Mercury', '水星'], 金星: ['Venus', '金星'], 火星: ['Mars', '火星'], 木星: ['Jupiter', '木星'], 土星: ['Saturn', '土星'],
	天王星: ['Uranus', '天王星'], 海王星: ['Neptune', '海王星'], 冥王星: ['Pluto', '冥王星'], 北交: ['North Node', 'ドラゴンヘッド'], 南交: ['South Node', 'ドラゴンテイル'],
	上升: ['Ascendant', 'ASC'], 中天: ['Midheaven', 'MC'], 下降: ['Descendant', 'DSC'], 天底: ['Imum Coeli', 'IC'], 宿命点: ['Vertex', 'バーテックス'], 福点: ['Fortune', 'フォーチュン'], 精神点: ['Spirit', 'スピリット'],
	产前朔望: ['Prenatal syzygy', '出生前の朔望'], 星: ['Planet', 'ポイント'], 点: ['Point', 'ポイント'],
};
const BRIEF = { ...STARS, 水星: ['Merc.', '水星'], 木星: ['Jup.', '木星'], 土星: ['Sat.', '土星'], 天王星: ['Uran.', '天王星'], 海王星: ['Nept.', '海王星'], 北交: ['Node', 'ノード'], 南交: ['S. Node', '南ノード'], 上升: ['Asc', 'ASC'], 中天: ['MC', 'MC'], 下降: ['Desc', 'DSC'], 天底: ['IC', 'IC'], 宿命点: ['Vertex', 'Vertex'], 福点: ['Fort.', 'PoF'], 精神点: ['Spirit', 'PoS'] };
const pre = (o)=>Object.keys(o).reduce((a, k)=>({ ...a, [`短·${k}`]: o[k] }), {});

// 相位:左 = sinister(黄经在后),右 = dexter(黄经在前)
const ASPECT = { 合相: ['conjunction', 'コンジャンクション'], 合: ['conjunction', 'コンジャンクション'], 六合: ['sextile', 'セクスタイル'], 刑: ['square', 'スクエア'], 拱: ['trine', 'トライン'], 冲: ['opposition', 'オポジション'] };
const DEG = { 六合: 60, 刑: 90, 拱: 120 };
const SIDED = {};
const SIDED_BRIEF = { 合相: ['conj.', '合'], 冲: ['opp.', '衝'] };
Object.keys(DEG).forEach((k)=>{
	SIDED[`左${k}`] = [`sinister ${ASPECT[k][0]}`, `シニスター・${ASPECT[k][1]}`];
	SIDED[`右${k}`] = [`dexter ${ASPECT[k][0]}`, `デクスター・${ASPECT[k][1]}`];
	SIDED_BRIEF[`左${k}`] = [`${DEG[k]}°s`, `左${DEG[k]}`];
	SIDED_BRIEF[`右${k}`] = [`${DEG[k]}°d`, `右${DEG[k]}`];
});

export const DIR_TERMS = {
	...STARS, ...pre(BRIEF), ...ASPECT, ...SIDED, ...pre(SIDED_BRIEF),
	项: ['Item', '項目'], 落宫: ['House', '在住'], 主宰宫: ['Rules', '支配'], 主: ['rules', '支配'], 距今: ['From Now', '現在から'], 当天: ['today', '当日'], 年龄: ['Age', '年齢'], 此刻: ['Now', '現在'],
	昼夜: ['Sect', '昼夜'], 日生盘: ['Day chart', '昼チャート'], 夜生盘: ['Night chart', '夜チャート'], 黄道: ['Zodiac', '黄道'], 回归黄道: ['Tropical', '回帰黄道'], 恒星黄道: ['Sidereal', 'サイデリアル'], 宫制: ['House System', 'ハウスシステム'], 周岁: ['Age', '満年齢'],
	'日期（UTC）': ['Date (UTC)', '日付（UTC）'], 误差: ['Orb', 'オーブ'], 是: ['Yes', 'はい'], 否: ['No', 'いいえ'],
	'#方法说明': ['Notes on Method', '計算法の注記'], 读法: ['Reading', '読み方'],
};
export const DIR_PATTERNS = [
	[/^(\d+) 天(前|后)$/, (m)=>{ const d = `${m[1]} day${m[1] === '1' ? '' : 's'}`; return m[2] === '前' ? `${d} ago` : `in ${d}`; }, (m)=>`${m[1]}日${m[2] === '前' ? '前' : '後'}`],
	[/^(-?\d+)(?:–(-?\d+))? 年$/, (m)=>(m[2] ? `${m[1]}–${m[2]}` : m[1]), (m)=>`${m[1]}${m[2] ? `–${m[2]}` : ''}年`],
];

// 设置项与常见取值;冷门取值(各种钥匙率、投影)用全站界面的译法
const SETTINGS = {
	忽略应星黄纬: ['Ignore Significator Latitude', 'シグニフィケーターの黄緯を無視'], 忽略迫星黄纬: ['Ignore Promissor Latitude', 'プロミッターの黄緯を無視'], 月亮视差: ['Lunar Parallax', '月の視差'], 逆向弧用出生前太阳: ['Pre-Birth Sun for Converse Arcs', 'コンバースに出生前の太陽を使用'],
	日期年长: ['Year Length for Dates', '日付の年の長さ'], 实际天数: ['Actual days', '実日数'], '365 天': ['365 days', '365日'], '366 天': ['366 days', '366日'],
	相位点黄纬: ['Aspect Point Latitude', 'アスペクト点の黄緯'], 在黄道上: ['On the ecliptic', '黄道上'], 合冲带黄纬: ['Latitude for conjunction and opposition', '合と衝に黄緯を含める'], 余弦递减: ['Cosine decrease', '余弦で減らす'], 线性递减: ['Linear decrease', '直線で減らす'], 按宫位: ['By house position', 'ハウス位置による'],
	'Ptolemy（半弧）': ['Ptolemy (semi-arc)', 'Ptolemy（半弧）'], 'Placidus（半弧严密）': ['Placidus (strict semi-arc)', 'Placidus（厳密な半弧）'], '赤纬平行（映点法）': ['Parallels of declination (by antiscia)', '赤緯パラレル（アンティシア法）'], 世界平行: ['Mundane parallels', 'マンデン・パラレル'],
};
const NOTE_PD = {
	'天体按周日运动(赤经/方位弧)推进,约 1 度合 1 年;迫星抵达应星的弧量换算年龄,用于判大事应期。': ['Bodies are carried by the diurnal rotation (arcs in right ascension or azimuth), about 1° to a year. The arc that brings the promissor to the significator is converted to an age and used to time major events.', '天体を日周運動（赤経・方位のアーク）で進め、およそ1°を1年とする。プロミッターがシグニフィケーターに達するアークを年齢に換算し、大きな出来事の時期をみる。'],
	'表中每行=一次抵达事件;以应星宫职与迫星性质合断吉凶主题。': ['Each row is one perfection. Judge the topic from the houses the significator occupies and rules together with the nature of the promissor.', '一行が一度の到達。シグニフィケーターの在住・支配ハウスとプロミッターの性質を合わせて主題と吉凶を判断する。'],
	'黄道制里迫星相位点缺省在黄道上(黄纬 0),「相位点黄纬」可改为合冲带黄纬 / 余弦递减 / 线性递减 / 按宫位(按宫位 = 相位点离黄道垂足的宫位偏移与迫星本体相同,只对 Placidus / Regiomontanus / Campanus / Topocentric / Horizontal / Koch / Alcabitius / Meridian 起作用;见扩展设置行);应星用自身黄纬。': ['In zodiacal directions the promissor’s aspect point lies on the ecliptic by default (latitude 0). “Aspect Point Latitude” can instead give latitude to conjunctions and oppositions only, let it fall off by cosine or linearly, or set it by house position (the aspect point is offset from its ecliptic foot by the same house position as the promissor’s body; effective only with Placidus, Regiomontanus, Campanus, Topocentric, Horizontal, Koch, Alcabitius and Meridian). The significator keeps its own latitude.', '黄道方式ではプロミッターのアスペクト点は既定で黄道上（黄緯0）に置く。「アスペクト点の黄緯」で、合と衝だけ黄緯をもたせる・余弦で減らす・直線で減らす・ハウス位置による（黄道上の足からのハウス位置のずれを天体本体と同じにする。Placidus・Regiomontanus・Campanus・Topocentric・Horizontal・Koch・Alcabitius・Meridian のみ有効）に変えられる。シグニフィケーターは自身の黄緯を使う。'],
	'整年取第 N 个周年(出生时刻按公历加 N 年)、年内零头按「日期年长」折成天数(默认到下一周年日的实际天数,或 365 / 366 定长年,两档最多差 1 天,见扩展设置行);2 月 29 日生于平年,主限周年取 2 月 28 日(小限 / 太阳弧 / 行星弧年表的行取 3 月 1 日,同一周岁两表可差一天)。': ['Whole years are counted to the Nth birthday anniversary; the remainder is turned into days by “Year Length for Dates” (actual days to the next anniversary by default, or a fixed 365 / 366-day year; the two differ by at most one day). For a birth on February 29, anniversaries in common years fall on February 28 here (March 1 in the profection, solar arc and planetary arc tables, so the two may differ by a day).', '満年数はN回目の誕生日まで数え、端数は「日付の年の長さ」で日数に直す（既定は次の誕生日までの実日数。365／366日の固定年も選べ、差は最大1日）。2月29日生まれの平年の応当日はここでは2月28日（プロフェクション・ソーラーアーク・惑星アークの年表では3月1日のため、一日ずれることがある）。'],
};
export const PRIMARY_TERMS = {
	...DIR_TERMS, ...SETTINGS, ...NOTE_PD,
	主限法: ['Primary Directions', 'プライマリー・ディレクション'], 主限天球: ['Primary Directions Sphere', 'プライマリー・ディレクション天球'], '#主限法': ['Primary Directions', 'プライマリー・ディレクション'], 此刻前后: ['Before and After Now', '現在の前後'], 此刻弧: ['Arc Now', '現在のアーク'],
	起算口径: ['How the Arcs Are Reckoned', '計算の設定'], 各星的本命宫位: ['Natal Houses', '各天体のネイタルハウス'], 天球上选中的向运: ['Direction Selected on the Sphere', '天球で選んだディレクション'],
	'此设置下没有应期。': ['No directions fall due with these settings.', 'この設定で生じるディレクションはない。'],
	全部应期: ['All Directions', '全ディレクション'], '应期（上升、中天、太阳、月亮、福点为应星）': ['Directions to the Ascendant, Midheaven, Sun, Moon and Fortune', 'ASC・MC・太陽・月・フォーチュンへのディレクション'],
	弧: ['Arc', 'アーク'], 相位: ['Aspect', 'アスペクト'], 顺逆: ['Direction', '方向'], 顺向: ['Direct', 'ダイレクト'], 逆向: ['Converse', 'コンバース'], '顺向 Direct': ['Direct', 'ダイレクト'], '逆向 Converse': ['Converse', 'コンバース'], 顺: ['D', '順'], 逆: ['C', '逆'],
	迫星: ['Promissor', 'プロミッター'], 应星: ['Significator', 'シグニフィケーター'], '迫星 P': ['Promissor', 'プロミッター（P）'], '应星 S': ['Significator', 'シグニフィケーター（S）'], '短·弧': ['Arc', 'アーク'], '短·迫星': ['Prom.', 'P'], '短·相位': ['Aspect', '角度'], '短·应星': ['Sig.', 'S'],
	'每格一年，数字是当年应期次数。': ['One cell per year; the number counts that year’s directions.', '一枠が一年、数字はその年の件数。'],
	推运方法: ['Method', '方式'], 弧算法: ['Arc Method', 'アーク計算法'], 盘面宫制: ['House System', 'ハウスシステム'], 度数换算: ['Time Key', 'タイムキー'], 方向类型: ['Type', '種類'], 向运方向: ['Direction', '方向'], 框架: ['Framework', '枠組み'], 界系: ['Bounds', 'ターム'],
	'黄道（In Zodiaco）': ['Zodiacal (in zodiaco)', '黄道（イン・ゾディアコ）'], '世俗（In Mundo）': ['Mundane (in mundo)', 'マンデン（イン・ムンド）'], '场平面（Field Plane）': ['Field Plane', 'フィールド・プレーン'], 相位主限: ['Aspect directions', 'アスペクトによるディレクション'], '界行·分配星': ['Distribution through the bounds', 'タームによる分配'], '释放（hyleg）': ['Release (hyleg)', 'ハイレグの放出'],
	'1° 合 1 年': ['1° = 1 year', '1°＝1年'], '0°59′08″ 合 1 年': ['0°59′08″ = 1 year', '0°59′08″＝1年'], 等: ['and others', 'ほか'], 界: ['bounds', 'ターム'], 映点: ['antiscion', 'アンティシア'], 反映点: ['contra-antiscion', 'コントラアンティシア'], 赤纬平行点: ['parallel of declination', 'パラレル'], 反平行点: ['contra-parallel', 'コントラパラレル'],
	'短·映点': ['antis.', '映点'], '短·反映点': ['c.-antis.', '反映点'], '短·赤纬平行点': ['par.', '平行'], '短·反平行点': ['c.-par.', '反平行'],
	映点迫星: ['Antiscia as Promissors', 'アンティシアのプロミッター'], 界迫星: ['Bounds as Promissors', 'タームのプロミッター'], 显示界限法: ['Show Bound Directions', 'タームのディレクションを表示'], 平行迫星: ['Parallels as Promissors', 'パラレルのプロミッター'], 急动平行迫星: ['Rapt Parallels as Promissors', 'ラプト・パラレルのプロミッター'], 应星扩展: ['Added Significators', '追加のシグニフィケーター'], 迫星扩展: ['Added Promissors', '追加のプロミッター'], 自定义钥匙率: ['Custom Key Rate', 'カスタムキーの率'],
	相位侧: ['Aspect Side', 'アスペクトの側'], 两侧都出: ['both sides', '両側'], 只出右旋: ['dexter only', 'デクスターのみ'], 只出左旋: ['sinister only', 'シニスターのみ'], 传统逆向: ['Traditional Converse', '伝統的コンバース'], 真位置: ['True Position', '真位置'],
	主限法注: ['Method', '方法'], 黄纬: ['Latitude', '黄緯'], 日期: ['Date', '日付'], 表中距今最近行: ['Nearest Row', '最も近い行'],
	'走动的一方，定事情的性质。': ['The moving point; it shows the nature of the event.', '動く側。出来事の性質を示す。'], '被触及的一方，定事情落在哪一面。': ['The point reached; it shows the area of life concerned.', '到達される側。どの分野に現れるかを示す。'],
	'顺向、逆向': ['Direct, converse', 'ダイレクト・コンバース'], '弧为正是顺向，为负是逆向。': ['A positive arc is direct, a negative one converse.', 'アークが正ならダイレクト、負ならコンバース。'],
	'左、右': ['Sinister (s), dexter (d)', '左（シニスター）・右（デクスター）'], '相位点在迫星黄经之后（加相位）为左，之前（减相位）为右。': ['Sinister: the aspect falls later in the zodiac than the promissor (aspect added); dexter: earlier (aspect subtracted).', 'アスペクト点がプロミッターより黄道上で後ろ（加算）ならシニスター（左）、前（減算）ならデクスター（右）。'],
};
export const PRIMARY_PATTERNS = [
	[/^(.+)（(世界主限|Field Plane )下走核内基线）$/, (m, t)=>`${t(m[1])}; core baseline ${m[2] === '世界主限' ? 'in mundo' : 'in the field plane'}`, (m, t)=>`${t(m[1])}（${m[2] === '世界主限' ? 'マンデン' : 'フィールド・プレーン'}では基準計算）`],
	[/^近 15 年应期（(-?\d+)–(-?\d+)）$/, (m)=>`Directions, ${m[1]}–${m[2]}`, (m)=>`${m[1]}–${m[2]}年のディレクション`],
	[/^其后应期（(-?\d+) 年起）$/, (m)=>`Later Directions, from ${m[1]}`, (m)=>`以後のディレクション（${m[1]}年から）`],
	[/^往年应期（(-?\d+) 年以前）$/, (m)=>`Past Directions, up to ${m[1]}`, (m)=>`過去のディレクション（${m[1]}年まで）`],
	[/^短·(\d+°)$/, (m)=>m[1], (m)=>m[1]],
	[/^短·([左右])(\d+°)$/, (m)=>`${m[2]}${m[1] === '左' ? 's' : 'd'}`, (m)=>`${m[1]}${m[2]}`],
	[/^([左右])(\d+°)$/, (m)=>`${m[1] === '左' ? 'sinister' : 'dexter'} ${m[2]}`, (m)=>`${m[1] === '左' ? 'シニスター' : 'デクスター'} ${m[2]}`],
	[/^(?:短·)?(..)界$/, (m, t)=>`bounds in ${t(m[1])}`, (m, t)=>`${t(m[1])}のターム`],
	[/^(?:短·)?(世界平行|急动平行)·(\S+)$/, (m)=>`${m[1] === '世界平行' ? 'mundane' : 'rapt'} parallel, ${m[2]}`, (m)=>`${m[1] === '世界平行' ? 'マンデン' : 'ラプト'}・パラレル（${m[2]}）`],
	[/^(?:短·)?第(\d+)宫头$/, (m)=>`Cusp ${m[1]}`, (m)=>`第${m[1]}カスプ`],
	[/^短·(.+)$/, (m, t)=>t(m[1]), (m, t)=>t(m[1])],
].concat(DIR_PATTERNS);

export const PRIMARY_CHART_TERMS = {
	...DIR_TERMS, ...SETTINGS,
	主限法盘: ['Primary Directions Chart', 'プライマリー・ディレクション図'], '#主限法盘': ['Primary Directions Chart', 'プライマリー・ディレクション図'],
	所选时间: ['Selected Time', '選択した時刻'], 时刻: ['Time', '時刻'], 该时年龄: ['Age Then', 'その時の年齢'], 主限弧: ['Arc of Direction', 'ディレクションのアーク'],
	弧算法: PRIMARY_TERMS.弧算法, 盘面宫制: PRIMARY_TERMS.盘面宫制, 度数换算: PRIMARY_TERMS.度数换算, 向运方向: PRIMARY_TERMS.向运方向, 顺向: PRIMARY_TERMS.顺向, 逆向: PRIMARY_TERMS.逆向,
	'主限位触及本命（1 度内）': ['Directed Positions to Natal (within 1°)', 'ネイタルへの接触（1度以内）'], 主限: ['Directed', 'ディレクション'], 本命: ['Natal', 'ネイタル'], 入离: ['Phase', '接近・分離'], 相位: ['Aspect', 'アスペクト'],
	入相: ['applying', '接近'], 离相: ['separating', '分離'],
	星位对照: ['Bodies, Natal and Directed', '天体の対照'], 宫头对照: ['Cusps, Natal and Directed', 'カスプの対照'], 其余虚点: ['Other Points and Lots', 'その他の感受点'],
	宫: ['House', 'ハウス'], 界主: ['Bound lord', 'ターム'], 位移: ['Shift', '移動量'], 逆行: ['Retrograde', '逆行'], 顺逆: ['Motion', '順逆'],
	读盘: ['Reading the Chart', '図の見方'], 内圈: ['Inner wheel', '内円'], 外圈: ['Outer wheel', '外円'], '本命盘。': ['The natal chart.', 'ネイタルチャート。'],
	'按所选时间与上列口径推出的主限位，投影回黄道后套在本命盘外。': ['Positions directed to the selected time with the settings above, projected back onto the ecliptic and set around the natal chart.', '選択した時刻まで上記の設定で進めた位置を黄道に投影し、ネイタルの外側に重ねたもの。'],
	'主限位减本命位的黄经差；逆行星盘面仍按本命标注逆行。': ['Directed longitude minus natal longitude. Planets retrograde at birth keep the retrograde mark.', 'ディレクション位置とネイタル位置の黄経差。出生時に逆行していた天体には逆行の印を残す。'],
	七政命度点: ['Ascendant degree (Qi Zheng)', '命度（七政）'],
	南北交: ['Lunar nodes', '月のノード'],
	'本命盘按「月交点」的设置取平交点，主限一圈用真交点推，所以南北交的位移与别的星不同。': ['The natal wheel uses the mean node chosen in “Lunar Nodes”, while the directed wheel is worked from the true node, so the nodes shift by a different amount from the other bodies.', 'ネイタルの円は「月の交点」の設定どおり平均ノードを、ディレクションの円は真ノードを使うため、ノードの移動量は他の天体と異なる。'],
	'弱点、必然点': ['Lot of Necessity (Mercury)', '必然のロット（弱）'], '爱点、爱欲点': ['Lot of Eros (Venus)', '愛欲のロット（愛）'], '勇点、勇气点': ['Lot of Courage (Mars)', '勇気のロット（勇）'], '赢点、胜利点': ['Lot of Victory (Jupiter)', '勝利のロット（勝）'], '罪点、报应点': ['Lot of Nemesis (Saturn)', '応報のロット（罪）'],
};
export const PRIMARY_CHART_PATTERNS = DIR_PATTERNS;
