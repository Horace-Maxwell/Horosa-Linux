// 小成图报告的译法
import { LUNAR_DATE } from './xiaoshuKit';

const G = { 乾: ['Qian', '乾'], 兑: ['Dui', '兌'], 离: ['Li', '離'], 震: ['Zhen', '震'], 巽: ['Xun', '巽'], 坎: ['Kan', '坎'], 艮: ['Gen', '艮'], 坤: ['Kun', '坤'] };
const n = (en)=>(en ? 0 : 1);
const g = (c, en)=>(G[c] || [c, c])[n(en)];
const JUDGE = { 吉: ['good', '吉'], 凶: ['bad', '凶'], 悔: ['regret', '悔'], 吝: ['distress', '吝'], 利: ['benefit', '利'], 害: ['harm', '害'], 亨: ['success', '亨'], 貞: ['firmness', '貞'], 贞: ['firmness', '貞'], 情: ['genuine', '情'], 伪: ['false', '偽'] };
const LEVEL = { 大: ['large', '大'], 中: ['middling', '中'], 小: ['small', '小'], 上: ['top', '上'], 下: ['bottom', '下'] };
export const XIAOCHENGTU_TERMS = {
	...G, ...JUDGE,
	小成图: ['Xiao Cheng Tu', '小成図'], '#九宫': ['The Nine Palaces', '九宮'], '#用宫推导': ['Following the Palace of the Matter', '用宮の推導'], '#四象': ['The Four Images', '四象'], '#应期': ['Timing', '応期'], '#应期逐步推法': ['Timing, Step by Step', '応期の推し方'], '#起卦步骤': ['How It Was Cast', '立卦の手順'], '#股市': ['Stock Market', '株式'], '#词义与口径': ['Terms Used', '用語'],
	所问: ['Question', '問い'], 起法: ['Casting', '立卦の法'], 农历: ['Lunar Date', '旧暦'], '与本卦同，无动爻': ['same as the original; no moving line', '本卦と同じ、動爻なし'], 动爻: ['Moving Lines', '動爻'],
	初爻: ['Line 1', '初爻'], 二爻: ['Line 2', '二爻'], 三爻: ['Line 3', '三爻'], 四爻: ['Line 4', '四爻'], 五爻: ['Line 5', '五爻'], 上爻: ['Line 6', '上爻'],
	宫: ['Palace', '宮'], 天盘: ['Heaven Plate', '天盤'], 用宫与推次: ['Steps', '用宮と順'], 用宫: ['Palace of the Matter', '用宮'], 宫主: ['Governs', '宮の司るもの'], 正推: ['Forward Derivation', '正推'], 旁推: ['Side Derivation', '旁推'], 到此而止: ['stops here', 'ここで止まる'], '天地盘相同，伏位不动': ['Heaven and Earth Plates agree; it stays in place', '天盤と地盤が同じで、伏位のまま動かない'],
	命病盗: ['life, illness, theft', '命・病・盗難'],
	卦: ['Hexagram', '卦'], 四象: ['Image', '四象'], 其势: ['Tendency', 'その勢い'], '上卦、下卦': ['Upper, Lower', '上卦・下卦'], 阴阳: ['Yin and Yang', '陰陽'], 断: ['Verdict', '断'], '本卦、之卦': ['Both hexagrams', '本卦・之卦'],
	往: ['Wang (going)', '往'], 來: ['Lai (coming)', '来'], 闔: ['He (closing)', '闔'], 闢: ['Pi (opening)', '闢'],
	向心: ['toward the center', '求心'], 离心: ['away from the center', '遠心'], 外引: ['drawn outward', '外へ引く'], 内引: ['drawn inward', '内へ引く'], 得配: ['matched', '得配'], 失配: ['unmatched', '失配'],
	应期推演: ['Derived Date', '推演した応期'], 依古籍载例归纳: ['worked out from a recorded case', '古籍の占例による'], 数占: ['Number', '数占'], '正推各宫之数相加，问数以此应': ['sum of the palaces passed; answers questions of number', '通った宮の数の合計。数を問うときの答え'], '伏位不动，参看旁推': ['stays in place; see the side derivation', '伏位で動かず、旁推を見る'], 三分定旬: ['Ten-day Period', '三分で旬を定める'], 两分定半月: ['Half of the Month', '二分で半月を定める'], 上旬: ['first ten days', '上旬'], 中旬: ['middle ten days', '中旬'], 下旬: ['last ten days', '下旬'], 前半月: ['first half', '前半月'], 后半月: ['second half', '後半月'],
	东: ['East', '東'], 南: ['South', '南'], 西: ['West', '西'], 北: ['North', '北'], 东南: ['Southeast', '東南'], 西南: ['Southwest', '西南'], 东北: ['Northeast', '東北'], 西北: ['Northwest', '西北'],
	少阳: ['young yang', '少陽'], 少阴: ['young yin', '少陰'], 老阳: ['old yang', '老陽'], 老阴: ['old yin', '老陰'], '老阳 ○': ['old yang, moving', '老陽・動'], '老阴 ×': ['old yin, moving', '老陰・動'],
	步: ['Step', '段'], 推法: ['Working', '推し方'], 起宫: ['Starting palace', '起宮'], 正推得日卦: ['Forward derivation: trigram of the day', '正推で日卦を得る'], 日候选: ['Possible days', '日の候補'], 旁推得月卦: ['Side derivation: trigram of the month', '旁推で月卦を得る'], 两分定支: ['Two-part choice of branch', '二分で支を定める'], 定支: ['Branch', '支を定める'], 定月: ['Month', '月を定める'], 经过: ['Working', '経過'], 所得: ['Result', '得たもの'], 上卦: ['Upper Trigram', '上卦'], 下卦: ['Lower Trigram', '下卦'], 主卦上: ['Original, upper', '主卦の上'], 主卦下: ['Original, lower', '主卦の下'], 变卦上: ['Changed, upper', '之卦の上'], 变卦下: ['Changed, lower', '之卦の下'],
	开盘: ['Open', '寄り付き'], 收盘: ['Close', '引け'], 本卦上卦: ['Upper Trigram of the Original', '本卦の上卦'], 涨跌: ['Direction', '騰落'], 看涨: ['rises', '上がる'], 看跌: ['falls', '下がる'], 'K 线定用宫': ['Palace from the Candlestick', 'ローソク足で用宮を定める'], '十字星判空，不定用宫。': ['A doji gives no palace.', '十字線は用宮を定めない。'],
	'各宫所得之卦；宫名是洛书地盘之卦。中宫无卦。': ['The trigram that falls in each palace; the palace itself is named for its Earth Plate trigram. The center has none.', '各宮に入った卦。宮の名は洛書の地盤の卦。中宮に卦はない。'], '看用宫得何卦，再到那一卦的本宫去看，直到重复或天地盘相同。': ['See which trigram falls in the palace, go to that trigram’s own palace, and repeat until a palace recurs or its two plates agree.', '用宮に入った卦を見て、その卦の本宮へ進む。宮が重なるか、天地盤が同じになるまで続ける。'], '往是上下皆升，來是上下皆降，闔是上降下升，闢是上升下降。': ['Wang: both trigrams rise. Lai: both sink. He: the upper sinks and the lower rises. Pi: the upper rises and the lower sinks.', '往は上下とも昇る。来は上下とも降る。闔は上が降り下が昇る。闢は上が昇り下が降る。'], '上下卦一阴一阳为得配，同阴同阳为失配。': ['One yin and one yang trigram are matched; two of a kind are unmatched.', '上下の卦が一陰一陽なら得配、同じ陰陽なら失配。'], 闢卦细判: ['Reading Pi', '闢卦の細判'],
};
export const XIAOCHENGTU_PATTERNS = [
	[/^用宫 (\d)([乾兑离震巽坎艮坤])宫，天盘得([乾兑离震巽坎艮坤])$/, (m)=>`The palace of the matter is ${m[1]} ${g(m[2], 1)}; its heaven plate holds ${g(m[3], 1)}`, (m)=>`用宮は ${m[1]} ${g(m[2])}宮、天盤は${g(m[3])}`],
	[/^([乾兑离震巽坎艮坤])宫（(\d)）$/, (m)=>`${g(m[1], 1)} (${m[2]})`, (m)=>`${g(m[1])}宮（${m[2]}）`],
	[/^([乾兑离震巽坎艮坤])宫得([乾兑离震巽坎艮坤])$/, (m)=>`${g(m[1], 1)} Palace holds ${g(m[2], 1)}`, (m)=>`${g(m[1])}宮に${g(m[2])}`],
	[/^上(升|降)下(升|降)$/, (m)=>`upper ${m[1] === '升' ? 'rises' : 'sinks'}, lower ${m[2] === '升' ? 'rises' : 'sinks'}`, (m)=>`上は${m[1] === '升' ? '昇り' : '降り'}、下は${m[2] === '升' ? '昇る' : '降る'}`],
	[/^主([吉凶悔吝])$/, (m)=>`${{ 吉: 'auspicious', 凶: 'inauspicious' }[m[1]] || `means ${JUDGE[m[1]][0]}`}`, (m)=>`${JUDGE[m[1]][1]}を主る`],
	[/^为([情伪])$/, (m)=>JUDGE[m[1]][0], (m)=>JUDGE[m[1]][1]],
	[/^第 (\d) 推$/, (m)=>`step ${m[1]}`, (m)=>`第${m[1]}推`],
	[/^幅度([大中小])$/, (m)=>`${LEVEL[m[1]][0]} move`, (m)=>`値幅は${LEVEL[m[1]][1]}`],
	[/^主爻在([上中下])$/, (m)=>`ruling line at the ${{ 上: 'top', 中: 'middle', 下: 'bottom' }[m[1]]}`, (m)=>`主爻は${m[1]}`],
	LUNAR_DATE,
	[/^(阳|阴)线(双影|仅上影|仅下影|无影)$/, (m)=>`${m[1] === '阳' ? 'rising' : 'falling'} candle, ${{ 双影: 'both shadows', 仅上影: 'upper shadow only', 仅下影: 'lower shadow only', 无影: 'no shadow' }[m[2]]}`, (m)=>`${m[1] === '阳' ? '陽' : '陰'}線・${{ 双影: '上下ヒゲ', 仅上影: '上ヒゲのみ', 仅下影: '下ヒゲのみ', 无影: 'ヒゲなし' }[m[2]]}`],
	[/^(开盘|收盘)(整数|小数)位数字和 (\d+)，除以 8 余 (\d)$/, (m)=>`digits ${m[2] === '整数' ? 'before' : 'after'} the point of the ${m[1] === '开盘' ? 'open' : 'close'} add to ${m[3]}; remainder ${m[4]} on dividing by 8`, (m)=>`${m[1] === '开盘' ? '始値' : '終値'}の${m[2] === '整数' ? '整数部' : '小数部'}の数字の和は ${m[3]}、8で割って余り ${m[4]}`],
	[/^用宫 (\d)[乾兑离震巽坎艮坤]宫天地盘同卦[(（]伏位[)）]，依旁推自 (\d)([乾兑离震巽坎艮坤])宫起，天盘得([乾兑离震巽坎艮坤])$/, (m)=>`palace ${m[1]} has the same trigram on both plates and stays in place, so take the side derivation from palace ${m[2]} ${g(m[3], 1)}, whose heaven plate holds ${g(m[4], 1)}`, (m)=>`用宮 ${m[1]} は天地盤が同じ（伏位）なので、旁推で ${m[2]}${g(m[3])}宮から起こし、天盤に${g(m[4])}を得る`],
	[/^三变得 (\d)背(\d)字 → (\d)[(（](.+?)[)）]$/, (m, t)=>`${m[1]} tails and ${m[2]} heads: ${m[3]} (${t(m[4])})`, (m, t)=>`背${m[1]}・字${m[2]} → ${m[3]}（${t(m[4])}）`],
	[/^十八变之三变得 (\d)[(（](.+?)[)）]$/, (m, t)=>`three of the eighteen changes give ${m[1]} (${t(m[2])})`, (m, t)=>`十八変のうち三変で ${m[1]}（${t(m[2])}）`],
	[/^(\d+) 配数$/, (m)=>`from the number ${m[1]}`, (m)=>`${m[1]} を配して得る`],
];
