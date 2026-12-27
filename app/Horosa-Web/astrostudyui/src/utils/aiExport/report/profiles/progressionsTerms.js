// 各种推运盘、返照盘、流年的译法。星名、点名、尊贵、相位沿用本命盘那一份词表,这里只写推运自己的词。
import { REPORT_TERMS, REPORT_PATTERNS } from '../terms';
import { expandZh } from '../zhText';
import { DIR_TERMS, DIR_PATTERNS } from './directionsTerms';

// 词表与登记表互相引用,用到时才取
export function west(profile, terms, patterns){
	let t = null;
	let p = null;
	return {
		...profile,
		get terms(){ if(!t){ t = { ...REPORT_TERMS.astrochart, ...DIR_TERMS, ...WHEEL, ...terms }; } return t; },
		get patterns(){ if(!p){ p = [].concat(patterns || [], WHEEL_PATTERNS, DIR_PATTERNS, REPORT_PATTERNS.astrochart); } return p; },
		zh: (s)=>expandZh('astrochart', `${s}`.replace(/^短·/, '')),
	};
}

const WHEEL = {
	星: ['Planet', '惑星'], 点: ['Point', 'ポイント'], 位置: ['Position', '位置'], 宫: ['House', 'ハウス'], 宫头: ['Cusp', 'カスプ'], 宫主: ['Ruler', '支配星'], 宫主落宫: ['Ruler In', '支配星の在住'], 界主: ['Bounds', 'ターム'], 落宫: ['House', '在住'], 顺逆: ['Motion', '運行'], 状态: ['Condition', '状態'],
	误差: ['Orb', 'オーブ'], 入离: ['Phase', '動き'], 入相: ['applying', '接近'], 离相: ['separating', '分離'], 正相: ['exact', '正確'], 正相日期: ['Exact', '正確日'], 移动: ['Moved', '移動量'], 日速: ['Daily Motion', '日運動'], 变化: ['Changed', '変化'], 换座: ['sign', 'サイン'], 换宫: ['house', 'ハウス'],
	本命: ['Natal', 'ネイタル'], 推运: ['Progressed', 'プログレス'], 本命位置: ['Natal Position', 'ネイタルの位置'], 本命宫: ['Natal House', 'ネイタルハウス'], 本命界主: ['Natal Bounds', 'ネイタルのターム'], 本命状态: ['Natal Condition', 'ネイタルの状態'], 落本命宫: ['In Natal House', '入るネイタルハウス'],
	本命宫内: ['Natal Planets', 'ネイタルの惑星'], 推运落入: ['Progressed Planets', 'プログレスの惑星'], 推运位置: ['Progressed Position', 'プログレスの位置'], 十二宫: ['The Twelve Houses', '12ハウス'], 本命的交点与虚点: ['Natal Nodes, Asteroids and Other Points', 'ネイタルのノード・小惑星・感受点'], 小行星与虚点: ['Asteroids and Other Points', '小惑星と感受点'], '希腊点（回归黄道）': ['Lots (Tropical)', 'ロット（トロピカル）'],
	时刻: ['Moment', '日時'], 年龄: ['Age', '年齢'], 月相: ['Moon Phase', '月相'], 下一相: ['Next Phase', '次の月相'], 下一座: ['Next Sign', '次のサイン'], 下一宫: ['Next House', '次のハウス'],
	推运时刻: ['Chart Cast For', '対象日時'], 推运地点: ['Place', '対象の場所'], 起盘地点: ['Place', 'チャートの場所'], 相位容许度: ['Orb Allowed', 'オーブの許容度'], 方法: ['Method', '方式'], 读法: ['Reading', '読み方'], 时间步进: ['Time Step', '時間ステップ'],
	本命的接纳与互容: ['Natal Receptions', 'ネイタルのレセプション'], 本命的光线围攻: ['Natal Besiegement by Ray', 'ネイタルの光線による包囲'], 本命的夹宫与夹星: ['Natal Enclosure of Houses and Planets', 'ネイタルの挟み込み（ハウス・惑星）'], 本命的映点与纬照: ['Natal Antiscia and Declination Contacts', 'ネイタルのアンティシアと赤緯の接触'],
	纳: ['receives', 'による受容：'], 互容: ['Mutual Reception', 'ミューチュアル'], 邪互容: ['Mutual Reception (by detriment or fall)', 'ミューチュアル（デトリメント・フォール）'],
	在住天体: ['Occupants', '在住の惑星'], 新月: ['New Moon', '新月'], 娥眉月: ['Crescent', 'クレセント'], 上弦月: ['First Quarter', '上弦'], 盈凸月: ['Gibbous', 'ギバウス'], 满月: ['Full Moon', '満月'], 散播月: ['Disseminating', 'ディセミネイティング'], 下弦月: ['Last Quarter', '下弦'], 残月: ['Balsamic', 'バルサミック'],
	月亮朔望点: ['Prenatal Syzygy', '出生前の朔望'], '婚姻点（女性）': ['Lot of Marriage (women)', '女性の婚姻ロット'], '婚姻点（男性）': ['Lot of Marriage (men)', '男性の婚姻ロット'], '婚姻点（通式）': ['Lot of Marriage (general)', '一般の婚姻ロット'],
	'短·北交': ['N. Node', 'ヘッド'], '短·南交': ['S. Node', 'テイル'],
	七政命度点: ['Life Degree (Seven Governors)', '七政四余の命度'],
};
const WHEEL_PATTERNS = [];

// ── 二次、三次、小推运
const S = ['Secondary Progressions', 'セカンダリー・プログレッション'];
const V = ['Sidereal Progressions', 'サイデリアル・プログレッション'];
const T = ['Tertiary Progressions', 'ターシャリー・プログレッション'];
const N = ['Minor Progressions', 'マイナー・プログレッション'];
const heads = (zh, [en, ja])=>({
	[zh]: [en, ja], [`#${zh}`]: [en, ja], [`此刻的${zh}`]: [`${en} Now`, `現在の${ja}`], [`所选时刻的${zh}`]: [`${en} at the Chosen Time`, `選んだ日時の${ja}`],
	[`${zh}与本命的相位`]: [`${en.split(' ')[0]}-Progressed Aspects to Natal`, `${ja.split('・')[0]}とネイタルのアスペクト`], [`本命与${zh}`]: [`Natal and ${en}`, `ネイタルと${ja}`],
	[`${zh}位置`]: [`${en.split(' ')[0]} Position`, `${ja.split('・')[0]}の位置`], [`${zh}落宫`]: [`${en.split(' ')[0]} House`, `${ja.split('・')[0]}の在住`], [`${zh}日速`]: [`${en.split(' ')[0]} Daily Motion`, `${ja.split('・')[0]}の日運動`],
});
// 虚点名写短:宽的长表靠它才折得成两栏
const POINT_TERMS = {
	日月中点: ['Sun/Moon', '太陽/月'], 火土中点: ['Mars/Saturn', '火星/土星'], 金木中点: ['Venus/Jupiter', '金星/木星'], 月亮插值远地点: ['Interp. Apogee', '月の遠地点'], 月亮插值近地点: ['Interp. Perigee', '月の近地点'], 月亮平均远地点: ['Interp. Apogee', '月の遠地点'], 月亮平均近地点: ['Interp. Perigee', '月の近地点'], 七政命度点: ['Life Degree', '七政の命度'],
};
export const PROG_TERMS = {
	...POINT_TERMS,
	...heads('二次推运', S), ...heads('恒星推运', V), ...heads('三次推运', T), ...heads('小推运', N),
	三次推运与小推运: ['Tertiary and Minor Progressions', 'ターシャリーとマイナー・プログレッション'],
	一日行一年: ['a day for a year', '1日＝1年'], 一日行一月: ['a day for a month', '1日＝1か月'], 一月行一年: ['a month for a year', '1か月＝1年'], 月长算法: ['Month Length', '月の長さ'],
	回归: ['Tropical', 'トロピカル'], '本命位置（回归）': ['Natal Position (tropical)', 'ネイタルの位置（トロピカル）'],
	'宫头（回归）': ['Cusp (tropical)', 'カスプ（トロピカル）'], '宫头（恒星）': ['Cusp (sidereal)', 'カスプ（サイデリアル）'], '本命各点（回归黄道）': ['Natal Positions (Tropical)', 'ネイタルの位置（トロピカル）'], 岁差: ['Ayanamsa', 'アヤナムシャ'],
	'上升、中天': ['Ascendant and Midheaven', 'ASCとMC'],
	'取推运那一刻的实际天象：二次推运里，寿数每过一日约进 1 度，一年走完一周。': ['Taken from the actual sky at the progressed moment: in secondary progressions they move about 1° for every day of life and go once round the zodiac in a year.', 'プログレスの時刻の実際の空から取る。セカンダリーでは人生の1日ごとに約1度進み、1年で黄道を一周する。'],
	'推运星按当时行度走到正相位的日子，只列前后三年以内的；二次推运的行星到月，其余到日。': ['When the progressed planet, at its motion then, makes the aspect exact; listed only within three years either way, to the month for secondary-progressed planets and to the day for the rest.', 'プログレスの天体がその時の動きで正確なアスペクトになる時期。前後3年以内だけを載せ、セカンダリーの惑星は月まで、ほかは日まで示す。'],
	'推运那一刻每日的行度，负号是逆行。': ['Motion per day at the progressed moment; a minus sign means retrograde.', 'プログレスの時刻における1日の移動量。マイナスは逆行。'],
	'推运点落在本命盘的第几宫。': ['The natal house the progressed point falls in.', 'プログレスの点が入るネイタルのハウス。'],
	'朔望月每年（标准·默认）': ['Synodic month per year (standard)', '朔望月を1年とする（標準）'], '恒星月每年': ['Sidereal month per year', '恒星月を1年とする'],
	'回归黄道下的推运(二次推运一日抵一年、三次推运与小推运同族)，叠加本命对照。': ['Progressions in the tropical zodiac (secondary at a day for a year, with tertiary and minor of the same family), set against the natal chart.', 'トロピカル黄道でのプログレッション（1日を1年とするセカンダリーと、同系のターシャリー・マイナー）をネイタルに重ねる。'],
	'以恒星黄道计的推运(含二次推运一日抵一年)，叠加本命对照。': ['Progressions reckoned in the sidereal zodiac (including secondary, a day for a year), set against the natal chart.', 'サイデリアル黄道でのプログレッション（1日を1年とするセカンダリーを含む）をネイタルに重ねる。'],
	'推运位与本命位的星座宫位迁移及相位，按恒星制口径判断。': ['Read the change of sign and house from natal to progressed and the aspects between them, judged by sidereal rules.', 'ネイタルからプログレスへのサイン・ハウスの移動と、両者のアスペクトをサイデリアルの基準で読む。'],
	'推运位与本命位的星座宫位迁移及相位，合冲刑三分为主，应期看推运点行至本命点。': ['Read the change of sign and house from natal to progressed and the aspects between them, chiefly conjunction, opposition, square and trine; events fall due when the progressed point reaches the natal one.', 'ネイタルからプログレスへのサイン・ハウスの移動と、両者のアスペクト（合・衝・スクエア・トラインを中心に）を読む。時期はプログレスの点がネイタルの点に届くときとする。'],
};
export const PROG_PATTERNS = [
];

// ── 双盘一组。每门:名称、外圈怎么叫(英文、日文)
const RING = {
	小限: ['Profections', 'プロフェクション', '推进', 'Profected', 'プロフェクト', 'Profected'], 太阳弧: ['Solar Arc', 'ソーラーアーク', '推进', 'Directed', '進行'], 行星弧: ['Planetary Arc', 'プラネタリー・アーク', '推进', 'Directed', '進行'],
	太阳返照: ['Solar Return', 'ソーラーリターン', '返照', 'Return', 'リターン'], 月亮返照: ['Lunar Return', 'ルナーリターン', '返照', 'Return', 'リターン'], 流年: ['Transits', 'トランジット', '行运', 'Transit', 'トランジット', 'Transit'],
};
const ringsOf = (names)=>names.reduce((o, zh)=>{
	const [en, ja, r, re, rj, adj = en] = RING[zh];
	return { ...o,
		[zh]: [en, ja], [`#${zh}`]: [en, ja], [`此刻的${zh}`]: [`${en} Now`, `現在の${ja}`], [`所选时刻的${zh}`]: [`${en} at the Chosen Time`, `選んだ日時の${ja}`], [`${zh}与本命的相位`]: [`${adj} Aspects to Natal`, `${ja}とネイタルのアスペクト`], [`本命与${zh}`]: [`Natal and ${en}`, `ネイタルと${ja}`],
		[r]: [re, rj], [`${r}位置`]: [`${re} Position`, `${rj}の位置`], [`${r}界主`]: [`${re} Bounds`, `${rj}のターム`], [`${r}宫`]: [`${re} House`, `${rj}のハウス`], [`${r}主宰宫`]: [`${re} Rules`, `${rj}の支配`], [`${r}状态`]: [`${re} Condition`, `${rj}の状態`], [`${r}顺逆`]: [`${re} Motion`, `${rj}の運行`],
		[`${r}落入`]: [`${re} Planets`, `${rj}の惑星`], [`${r}四轴`]: [`${re} Angles`, `${rj}のアングル`], [`${r}盘十二宫`]: [`${re} Chart Houses`, `${rj}図の12ハウス`],
		[`${r}点落在本命盘的第几宫。`]: [`The natal house the ${re.toLowerCase()} point falls in.`, `${rj}の点が入るネイタルのハウス。`], [`${r}盘的点落在本命盘的第几宫。`]: [`The natal house the ${re.toLowerCase()} point falls in.`, `${rj}の点が入るネイタルのハウス。`],
	};
}, {});
const rings = ringsOf(Object.keys(RING));
export const WHEEL_TERMS = {
	...POINT_TERMS,
	...rings,
	本命主宰宫: ['Natal Rules', 'ネイタルの支配'], 本命十二宫: ['Natal Houses', 'ネイタルの12ハウス'], 其余相位: ['Other Aspects', 'その他のアスペクト'], 其余入相相位: ['Other Applying Aspects', 'その他のアスペクト（接近）'], 其余离相相位: ['Other Separating Aspects', 'その他のアスペクト（分離）'], 落本命: ['Natal House', 'ネイタルハウス'], 宫内星: ['Occupants', '在住の惑星'],
	弧长: ['Arc', 'アーク'], 推进弧: ['Arc', 'アーク'], 弧源: ['Arc From', 'アークの基準'], 推进上升: ['Directed Ascendant', '進行ASC'], 推进中天: ['Directed Midheaven', '進行MC'],
	与各星同向推: ['directed forward with the planets', '惑星と同じ向きに進める'], 逆黄道方向推: ['directed backward through the zodiac', '黄道を逆向きに進める'], 交点: ['Nodes', 'ノード'], '每年 30 度，匀速': ['30° a year at a uniform rate', '1年に30度、等速'],
	'弧长长到正相位的年月，按出生后太阳的实际行度。': ['When the arc grows to the exact aspect, following the Sun’s actual motion after birth.', 'アークが正確なアスペクトに達する年月。出生後の太陽の実際の動きによる。'],
	'弧长长到正相位的日子，按弧源星出生后的实际行度。': ['When the arc grows to the exact aspect, following the actual motion after birth of the planet the arc is taken from.', 'アークが正確なアスペクトに達する日。基準の惑星の出生後の実際の動きによる。'],
	'推进弧长到正相位的日子。': ['When the arc grows to the exact aspect.', 'アークが正確なアスペクトに達する日。'],
	'正相日期（离相）': ['Exact (Separating)', '正確日（分離）'], '正相日期（入相）': ['Exact (Applying)', '正確日（接近）'],
	'由弧长反推。': ['Worked back from the length of the arc.', 'アークの長さから逆算。'], '#弧长': ['Arc', 'アーク'],
	各点相同: ['the same for every point', 'すべての点で同じ'], 与自己的本命位: ['To its own natal place', '自分のネイタル位置と'], 与对面的本命轴点: ['To the opposite point', '向かい側のネイタルの軸と'],
	'全盘诸点按太阳年均约 1 度的弧量整体推进。': ['Every point of the chart is moved forward by the same arc, about 1° a year with the Sun.', 'チャートの全ての点を、太陽の1年約1度のアークだけ一斉に進める。'],
	'推进点与本命点形成的入相位(容许度约 1 度)标记事件年份；点性组合定事件性质。': ['Applying aspects of directed to natal points (orb about 1°) mark the years of events; the nature of the two points gives the kind of event.', '進行の点からネイタルの点への接近のアスペクト（オーブ約1度）が出来事の年を示し、二つの点の性質が内容を決める。'],
	'同太阳弧原理，但以选定行星的推进速率作弧量整体前移。': ['As with solar arc, but the whole chart is moved by the progressed motion of the chosen planet.', 'ソーラーアークと同じ原理だが、選んだ惑星の進行分だけ全体を進める。'],
	'弧主星的性质给全部触发事件染色；入相位年份为应期。': ['The nature of the planet the arc is taken from colors every event it brings; the years of applying aspects are when they fall due.', 'アークの基準となる惑星の性質が全ての出来事を彩り、接近のアスペクトの年に実現する。'],
	'每满一岁命宫顺推一宫，该宫为当年小限宫，其宫主星为年主星。': ['With each birthday the Ascendant moves on one house; that is the profected house of the year, and its ruler is lord of the year.', '誕生日ごとにASCを1ハウス進める。そのハウスがその年のプロフェクションのハウス、その支配星が年の主星となる。'],
	'年主星本命状态与流年动态定当年吉凶；小限宫宫职指示当年主战场。': ['The natal condition of the lord of the year and its transits show how the year goes; the topics of the profected house show where.', '年の主星のネイタルでの状態とその年の動きが吉凶を、ハウスの意味がその年の舞台を示す。'],
	满岁: ['Completed Years', '満年齢'], 起点: ['Counted From', '数え始め'], 年小限: ['Year', '年'], 月小限: ['Month', '月のプロフェクション'], 日小限: ['Day', '日のプロフェクション'], 本年: ['this year', '今年'], 下一年: ['next year', '翌年'], 岁: ['Age', '年齢'], 座: ['Sign', 'サイン'], 主星: ['Lord', '主星'], 主星本命: ['Its Natal Place', 'その位置'], 主星本命宫: ['Lord In', '主星の在住'], 起: ['From', '開始日'], 月: ['Month', '月'],
	小限逐年: ['Profected Houses by Age', '年齢ごとのプロフェクション'], 本年各月小限: ['Monthly Profections This Year', '今年の月ごとのプロフェクション'], 座内本命星: ['Natal Planets There', 'サイン内の惑星'], 区分光: ['Sect Light', 'セクトの光体'],
	年主星: ['Lord of the Year', '年の主星'], 主星主宰: ['It Rules', 'その支配'], 主星状态: ['Its Condition', 'その状態'], 本次返照: ['This Return', '今回のリターン'],
	返照时刻: ['Return Time', 'リターンの日時'], 下次返照: ['Next Return', '次のリターン'], 所选时刻: ['Chosen Time', '選んだ日時'], 上升主星: ['Ascendant Ruler', 'ASCの支配星'], 主星落本命: ['Its Natal House', 'そのネイタルハウス'], 两盘星位的界主: ['Bounds in Both Charts', '両チャートのターム'],
	'由盘上日月位置反推，前后差几分钟。': ['Worked back from the Sun and Moon in the chart; within a few minutes.', 'チャートの太陽と月の位置から逆算したもので、数分の誤差がある。'], '行星按当时行度走到正相位的日子。': ['When the planet, at its motion then, makes the aspect exact.', '惑星がその時の動きで正確なアスペクトになる日。'],
	'太阳每年回归本命黄经时刻起盘，该盘统领此后一个太阳年。': ['Cast for the moment each year when the Sun comes back to its natal longitude; it governs the solar year that follows.', '太陽が毎年ネイタルの黄経に戻る瞬間のチャート。その後の1太陽年を司る。'],
	'返照盘上升与其主星定年度基调；返照盘行星落本命宫位看事项落点。': ['The return Ascendant and its ruler set the tone of the year; the natal houses the return planets fall in show where matters land.', 'リターン図のASCとその支配星が一年の基調を決め、リターンの惑星が入るネイタルのハウスで事柄の現れる場所を見る。'],
	'月亮每月回归本命黄经时刻起盘，统领此后一个太阴月。': ['Cast for the moment each month when the Moon comes back to its natal longitude; it governs the lunar month that follows.', '月が毎月ネイタルの黄経に戻る瞬間のチャート。その後の1か月を司る。'],
	'与日返同理，颗粒度为月；月亮状态与四轴最要紧。': ['Read as a solar return, month by month; the Moon’s condition and the angles matter most.', 'ソーラーリターンと同じ見方で月単位に読む。月の状態とアングルが最も重要。'],
	'按所给年份的时刻与地点起一张实时天象盘，与本命对照。': ['A chart of the sky at the given moment and place, set against the natal chart.', '指定した日時と場所の天象図を立て、ネイタルと照らし合わせる。'],
	'天象盘行星落本命宫位与两盘相位定该年主题。': ['The natal houses the transiting planets fall in and the aspects between the two charts give the themes of the year.', 'トランジットの惑星が入るネイタルのハウスと、両チャートのアスペクトがその年の主題を示す。'],
	太阳返照法: ['Solar Return Method', 'ソーラーリターンの方式'],
	年: ['Year', '年'], 天: ['Day', '日'], 小时: ['Hour', '時'], 四分钟: ['Four minutes', '4分'],
};
// 小限的外圈不叫 Directed(那是向运)
export const PROFECTION_TERMS = { ...WHEEL_TERMS, ...ringsOf(['小限']) };
export const WHEEL_ROW_PATTERNS = [
	[/^希腊式（月定上升）(?:；实际起盘时刻 (.+))?$/, (m)=>`Hellenistic (Ascendant set by the Moon)${m[1] ? `; chart cast for ${m[1]}` : ''}`, (m)=>`ヘレニズム式（月でASCを定める）${m[1] ? `。実際の作成日時 ${m[1]}` : ''}`],
];

// ── 赤纬推运
const DEC = ['Declination Progressions', '赤緯プログレッション'];
const parallels = ['二次推运', '三次推运', '小推运'].reduce((o, zh, i)=>{
	const en = ['Secondary', 'Tertiary', 'Minor'][i];
	const ja = ['セカンダリー', 'ターシャリー', 'マイナー'][i];
	return { ...o, [`${zh}与本命的平行、反平行`]: [`${en}-Progressed Parallels to Natal`, `${ja}とネイタルのパラレル`], [`${zh}赤纬`]: [`${en} Declination`, `${ja}の赤緯`], [`${zh}出界`]: [`${en} Out of Bounds`, `${ja}のOOB`], [zh]: [en, ja] };
}, {});
export const DEC_TERMS = {
	...PROG_TERMS, ...parallels,
	赤纬推运: DEC, '#赤纬推运': DEC, 此刻的赤纬推运: ['Declination Progressions Now', '現在の赤緯プログレッション'], 所选时刻的赤纬推运: ['Declination Progressions at the Chosen Time', '選んだ日時の赤緯プログレッション'], 本命与推运的赤纬: ['Natal and Progressed Declinations', 'ネイタルとプログレスの赤緯'],
	赤纬: ['Declination', '赤緯'], 本命赤纬: ['Natal Declination', 'ネイタルの赤緯'], 本命出界: ['Natal Out of Bounds', 'ネイタルのOOB'], 本命主宰宫: ['Natal Rules', 'ネイタルの支配'], 本命十二宫: ['Natal Houses', 'ネイタルの12ハウス'],
	出界: ['Out of Bounds', 'アウト・オブ・バウンズ（OOB）'], 平行: ['Parallel', 'パラレル'], 反平行: ['Contra-parallel', 'コントラパラレル'],
	'赤纬越过太阳所能到的 23°26′。': ['Declination beyond 23°26′, the farthest the Sun can reach.', '太陽が届く限界の23°26′を超えた赤緯。'], '两星同在赤道一侧、纬度相同；反平行是一南一北、纬度相同。': ['The same declination on the same side of the equator; contra-parallel is the same declination on opposite sides.', '赤道の同じ側で赤緯が等しいこと。コントラパラレルは南北に分かれて赤緯が等しいこと。'],
	'推运星走到同纬、反纬的日子，只列前后三年以内的；二次推运到月，其余到日。': ['When the progressed planet reaches the same or the opposite declination; listed only within three years either way, to the month for secondary progressions and to the day for the others.', 'プログレスの天体が同じ赤緯、または反対側の同じ赤緯に達する時期。前後3年以内だけを載せ、セカンダリーは月まで、ほかは日まで示す。'],
	'只看推运星与本命星的赤纬平行(同纬同侧)与反平行(同纬异侧)。': ['Only parallels (same declination, same side) and contra-parallels (same declination, opposite sides) between progressed and natal planets are used.', 'プログレスとネイタルの天体のパラレル（同緯・同じ側）とコントラパラレル（同緯・反対側）だけを見る。'],
	'平行视作强合相、反平行视作强对冲；成对年份即应期。': ['Read a parallel as a strong conjunction and a contra-parallel as a strong opposition; events fall due in the years they form.', 'パラレルは強いコンジャンクション、コントラパラレルは強いオポジションとして読み、成立する年に実現する。'],
};

// ── 周日小限、月相推运、多重回归、产前朔望
export const CYCLE_TERMS = {
	周日小限: ['Diurnal Profections', '日周プロフェクション'], '#周日小限': ['Diurnal Profections', '日周プロフェクション'], 此刻的周日小限: ['Diurnal Profections Now', '現在の日周プロフェクション'], 所选时刻的周日小限: ['Diurnal Profections at the Chosen Time', '選んだ日時の日周プロフェクション'],
	小限上升: ['Profected Ascendant', 'プロフェクトASC'], 小限中天: ['Profected Midheaven', 'プロフェクトMC'], 中天主星: ['Midheaven Ruler', 'MCの支配星'], 下一岁起: ['Next Birthday', '次の誕生日'], 当前: ['Now', '現在'], 各点的位置: ['Positions', '各点の位置'], 各星走到第几圈: ['Cycles since Birth', '出生からの周回'], 逐年小限: ['Year by Year', '年ごとのプロフェクション'],
	'天球按周日运动每年转一宫(赤经中天 +30°，十二年一周)，上升 / 天顶取转动后的轴；诸星保持本命 Placidus 世俗位置随天球转动，取同一世俗位置的黄道点；福点按世俗时位取。': ['The sphere is turned one house a year by the diurnal motion (right ascension of the Midheaven +30°, a full turn in twelve years). The Ascendant and Midheaven are taken from the turned sphere; the planets keep their natal Placidus mundane positions and are read at the zodiacal point with the same mundane position; Fortune is taken by mundane position.', '天球を日周運動で1年に1ハウスずつ回す（MCの赤経＋30°、12年で一周）。ASCとMCは回した後の軸を取り、天体はネイタルのプラシーダス式マンデン位置を保ったまま天球とともに回り、同じマンデン位置の黄道点で読む。フォーチュンもマンデン位置で取る。'],
	'小限上升落在本命盘第几宫(按本盘宫制)。非整年按回归年年龄连续转动。': ['The natal house the profected Ascendant falls in, by the chart’s own house system. Between birthdays the turn is continuous, by age in tropical years.', 'プロフェクトASCが入るネイタルのハウス（このチャートのハウスシステムによる）。誕生日の間は回帰年の年齢で連続して回す。'],
	'小限上升 / 天顶所临本命宫与所遇本命星定该年主题；满十二年重返本命位置。': ['The natal house and planets met by the profected Ascendant and Midheaven give the themes of the year; after twelve years everything returns to its natal place.', 'プロフェクトASC・MCが入るネイタルのハウスと出会う惑星がその年の主題を示し、12年でネイタルの位置に戻る。'],
	月相推运: ['Progressed Lunation Cycle', 'プログレス月相'], '#月相推运': ['Progressed Lunation Cycle', 'プログレス月相'], 推运月相: ['Progressed Phase', 'プログレスの月相'], 日月差: ['Moon ahead of Sun', '太陽と月の離角'], 本相起: ['Began', '始まり'], 下一相: ['Next Phase', '次の月相'], 本命月相: ['Natal Phase', 'ネイタルの月相'], 要义: ['Keywords', 'キーワード'], 一生各相: ['The Phases of a Lifetime', '一生の月相'], 各相历时: ['Length of Each Phase', '各月相の長さ'], '历时（年）': ['Years', '年数'],
	月相: ['Phase', '月相'], 萌发: ['emergence', '芽生え'], 新启: ['new start', '新しい始まり'], 直觉行动: ['acting on instinct', '直感で動く'], 挣扎立足: ['struggle for a footing', '足場を固める苦闘'], 突破惯性: ['breaking with the past', '過去からの脱却'], 行动建构: ['building through action', '行動して築く'], 危机决断: ['crisis and decision', '危機と決断'], 修炼完善: ['refinement', '磨き上げ'], 趋向目标: ['nearing the goal', '目標へ向かう'],
	圆满显化: ['fulfillment', '成就と顕れ'], 觉察对照: ['awareness through others', '対比による気づき'], 传播分享: ['sharing', '広めて分かち合う'], 成果输出: ['giving out the results', '成果を届ける'], 反省转向: ['reflection and reorientation', '内省と方向転換'], 旧序重整: ['reordering the old', '古い秩序の組み替え'], 消融释放: ['release', '解放と手放し'], 蓄势待新: ['gathering for what comes next', '次への蓄え'],
	'二次推运(一日为一年)的日月黄经差约 29.5 年走完一轮朔望循环，分八相；N 岁的推运日月差 = 出生后第 N 天真实的月日黄经差，各相起始岁数按星历精算。': ['The angle from the secondary-progressed Sun to the Moon (a day for a year) runs through one lunation cycle in about 29.5 years, divided into eight phases. The angle at age N is the actual angle between Sun and Moon on the Nth day after birth; the ages at which the phases begin are computed from the ephemeris.', 'セカンダリー・プログレッション（1日＝1年）の太陽と月の離角は約29.5年で朔望を一巡し、八つの月相に分かれる。N歳の離角は出生後N日目の実際の離角で、各月相の始まる年齢は天体暦から計算する。'],
	'新月=起始、上弦=建设、满月=显化、下弦=释放；当前相定人生大节奏。': ['New Moon begins, First Quarter builds, Full Moon reveals, Last Quarter lets go; the current phase sets the larger rhythm of life.', '新月は始まり、上弦は建設、満月は顕れ、下弦は手放し。現在の月相が人生の大きなリズムを示す。'],
	多重回归: ['Planetary Returns', '惑星リターン'], '#多重回归': ['Planetary Returns', '惑星リターン'], 各星的上次与下次: ['Last and Next Return of Each Planet', '各惑星の前回と次回'], '一周（年）': ['Cycle (years)', '周期（年）'], 上次: ['Last', '前回'], 下次: ['Next', '次回'], 回: ['No.', '回'], 日期: ['Date', '日付'], 时间: ['Time', '時刻'], 距今: ['From Now', '現在から'], 此后的返照: ['Returns to Come', 'これからのリターン'], 已过的返照: ['Past Returns', '過去のリターン'], 经过: ['Pass', '通過'], 本命位置: ['Natal Position', 'ネイタルの位置'],
	'走满几圈；逆行时同一回会经过三次。': ['How many full circuits; with retrogradation one return can be crossed three times.', '何周したかの数。逆行をはさむと一度のリターンで三回通過する。'], 平交点: ['mean node', '平均ノード'], 真交点: ['true node', '真ノード'], 范围内未找到: ['Not found in range', '範囲内になし'],
	'土星 / 木星 / 月交回到本命黄经的整回归时刻表(第 n 回 = 走满 n 圈；逆行同一回三过逐过列出；黄道与平 / 真交点随本盘)。': ['Times at which Saturn, Jupiter and the Moon’s node come back to their natal longitude (return n = n full circuits; each of the three passes caused by retrogradation is listed; zodiac and mean or true node follow the chart).', '土星・木星・月のノードがネイタルの黄経に戻る時刻の一覧（第n回＝n周した時。逆行による三回の通過もそれぞれ載せ、黄道と平均・真ノードはチャートの設定に従う）。'],
	'整回归=大周期重启(如土星回归约 29.5 岁)；两次回归之间可自行取中点作阶段参照，表内不列。': ['A full return restarts a major cycle (the Saturn return comes at about 29.5); the midpoint between two returns may be taken as a further marker and is not listed.', 'リターンは大きな周期の再出発（サターンリターンは約29.5歳）。二つのリターンの中間点も節目の目安にできるが、表には載せない。'],
	产前朔望: ['Prenatal Syzygy', '出生前の朔望'], '#产前朔望': ['Prenatal Syzygy', '出生前の朔望'], 出生前最近一次朔望: ['The Last New or Full Moon before Birth', '出生直前の新月または満月'], 类型: ['Type', '種類'], 朔望时刻: ['Time', '日時'], 出生前: ['Before Birth', '出生まで'], 取度: ['Degree Taken', '採る度数'], 取度之光: ['Light', '基準の光体'], 取度座主: ['Sign Ruler', 'サインの支配星'], 座主位置: ['Ruler At', '支配星の位置'], 座主整宫: ['Ruler’s House', '支配星のハウス'], '同度 3° 内': ['Within 3°', '3度以内'],
	'朔 · 日月合': ['New Moon (conjunction)', '新月（合）'], '望 · 日月冲': ['Full Moon (opposition)', '満月（衝）'], 朔望盘的星位: ['Positions in the Syzygy Chart', '朔望図の天体位置'], 整宫: ['House', 'ハウス'], 座主: ['Ruler', '支配星'], '朔望盘十二宫（整宫）': ['Syzygy Chart Houses (Whole Sign)', '朔望図の12ハウス（ホールサイン）'], 宫主整宫: ['Ruler In', '支配星の在住'], 朔望盘: ['Syzygy Chart', '朔望図'],
	'朔取日月相合的度数。': ['For a new moon, the degree of the conjunction.', '新月では太陽と月が合する度数を採る。'], '望取当时在地平之上那颗光体的度数。': ['For a full moon, the degree of whichever light is above the horizon.', '満月では地平線の上にある光体の度数を採る。'], '以朔望时刻、出生地起盘。': ['Cast for the time of the syzygy at the birthplace.', '朔望の時刻と出生地で立てる。'], '从朔望盘上升所在的座起数。': ['Counted from the rising sign of the syzygy chart.', '朔望図のASCのサインから数える。'],
	'自出生时刻回溯最近的朔(日月合)或望(日月冲)，取更晚者为产前朔望，以该时刻、出生地排盘。': ['The latest new moon (conjunction) or full moon (opposition) before birth, whichever is nearer, with a chart cast for that time at the birthplace.', '出生から遡って最も近い新月（合）または満月（衝）を採り、その時刻と出生地でチャートを立てる。'],
	'朔取合相度、望取地平之上发光体度为「取度」；该度及其主星为古典寿主/命主判定的重要候选，产前盘星体位置为本命的先天背景。': ['The degree taken is that of the conjunction for a new moon, and of the light above the horizon for a full moon. That degree and its rulers are leading candidates for hyleg and lord of the geniture; the planets in the syzygy chart form the background to the nativity.', '新月は合の度数、満月は地平線上の光体の度数を採る。この度数とその支配星は古典のハイレグやチャートの主星を決める有力候補で、朔望図の天体配置はネイタルの背景となる。'],
	当天: ['today', '当日'], 本命十二宫: ['Natal Houses', 'ネイタルの12ハウス'],
};
export const CYCLE_PATTERNS = [
	[/^第 (\d) 过$/, (m)=>['1st', '2nd', '3rd', '4th', '5th'][m[1] - 1] || `${m[1]}th`, (m)=>`${m[1]}回目`],
	[/^第 (\d+) (轮|圈)$/, (m)=>`Cycle ${m[1]}`, (m)=>`第${m[1]}周`],
	[/^([\d.]+) (天|年)(前|后)$/, (m)=>{ const u = m[2] === '天' ? (m[1] === '1' ? 'day' : 'days') : 'years'; return m[3] === '前' ? `${m[1]} ${u} ago` : `${m[1]} ${u} ahead`; }, (m)=>`${m[1]}${m[2] === '天' ? '日' : '年'}${m[3] === '前' ? '前' : '後'}`],
	[/^([\d.]+) (岁|天)$/, (m)=>(m[2] === '天' ? `${m[1]} days` : `age ${m[1]}`), (m)=>`${m[1]}${m[2] === '天' ? '日' : '歳'}`],
];
