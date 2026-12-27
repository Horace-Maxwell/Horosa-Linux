// 风水各派的译法:中文 → [英文, 日文];句式 → [正则, 英文, 日文]。全站词表已有的不重抄,只补报告里新拆出来的小格与说法不对的。
import { ZHI } from '../ganzhi';

const G24 = { 乾: 'Qian', 坤: 'Kun', 艮: 'Gen', 巽: 'Xun', 坎: 'Kan', 离: 'Li', 震: 'Zhen', 兑: 'Dui' };
const JA_G = { 离: '離', 兑: '兌' };
const guaTerms = Object.keys(G24).reduce((o, g)=>{ o[g] = [G24[g], JA_G[g] || g]; return o; }, {});
const SIDES = { 北: ['North', '北'], 东北: ['Northeast', '北東'], 东: ['East', '東'], 东南: ['Southeast', '南東'], 南: ['South', '南'], 西南: ['Southwest', '南西'], 西: ['West', '西'], 西北: ['Northwest', '北西'], 中宫: ['Center', '中宮'] };

// 过路阴阳断诀:英文全站已有,日文照意思写成句子
const JINSUO_JA = {
	'壬水乏嗣，二房先绝': '壬水は跡継ぎに乏しく、二房から絶える', 壬砂发武贵: '壬砂は武官として栄達する', 文武全才: '文武両道の才',
	'子水直去不回头，主外逃凶死': '子水がまっすぐ流れ去り戻らなければ、家を出て非業の死を遂げる', 子砂二房发富: '子砂は二房が富む',
	癸水主妇女不育: '癸水は婦人に子ができない', '癸砂妇女兴业，男子平庸': '癸砂は女性が家業を興し、男性は凡庸',
	未水出盗贼犯事: '未水は盗みや犯罪に関わる者が出る', 未砂发财但行为不正: '未砂は財を得るが行いが正しくない',
	坤水伤妻: '坤水は妻を損なう', 坤砂妇女持家: '坤砂は女性が家を切り盛りする', 申水伤小女: '申水は幼い娘を損なう', 申砂生美女: '申砂は美しい娘が生まれる',
	'甲水长房绝后，患肿瘤、结石，主手术刀伤': '甲水は長房の跡が絶え、腫瘍・結石を患い、手術や刃物の傷がある', '甲砂高大，长二房速发富': '甲砂が高大なら、長房・二房が早く富む', 财官双旺: '財運・官運ともに旺盛',
	卯水先女后子: '卯水は先に娘、後に息子が生まれる', '卯砂能发财，但长二房易血光之灾': '卯砂は財を得るが、長房・二房は流血の災いに遭いやすい', 女多男少: '女が多く男が少ない',
	'乙水曲曲沟，叔嫂暗相偷': '乙水が曲がりくねった溝なら、義理の姉弟の密通がある', 乙砂出文人: '乙砂は文人が出る',
	'辰水主遭贼，三房出蛮横之人': '辰水は盗難に遭い、三房に横暴な者が出る', 辰砂主发富但行为不端: '辰砂は富むが品行が悪い',
	巽水长女与母亲淫乱是非: '巽水は長女と母親に色情のもめごとがある', 巽砂女兴家: '巽砂は女性が家を興す',
	'巳水主出烟花之女，并有与和尚私通之事发生': '巳水は花柳界に入る娘が出て、僧との密通も起こる', '巳砂中子发科甲，出官贵': '巳砂は中の子が試験に合格し、官途で栄える',
	'戌水出土豪，暗通匪类，性情残冷': '戌水は土地のボスが出て、裏で悪党と通じ、性情が冷酷', '戌砂主官司、血光、亦主意外之灾，多有思想反复之人': '戌砂は訴訟・流血・不慮の災いがあり、考えの定まらない者が多い',
	'乾水主富贵，水势愈大愈吉': '乾水は富貴を表し、水勢が大きいほど吉', '乾砂若高逼，主父亲不长寿，三房人丁孤苦': '乾砂が高く迫れば、父親は長寿でなく、三房は身寄りが少なく苦労する',
	'亥水主小儿夜啼，亦有文昌': '亥水は幼児の夜泣きがあるが、学問の才も出る', '亥砂高耸，长二房出浪荡之人，钱财消耗': '亥砂が高くそびえれば、長房・二房に放蕩者が出て財を失う',
	'庚水主出武贵，八字年柱带庚者最易成才': '庚水は武官の貴人が出る。年柱に庚を持つ者が最も大成しやすい', '庚砂惹祸端，官司伤灾': '庚砂は災いを招き、訴訟や負傷がある',
	酉水桃花: '酉水は色恋沙汰', '酉砂直射，主妇女婚外情或淫乱无度，长房女儿多凶灾': '酉砂がまっすぐ射せば、婦人の不倫や乱れがあり、長房の娘に凶災が多い',
	'辛水出才貌双全之女，长二房富贵': '辛水は才色兼備の娘が出て、長房・二房が富貴になる', 辛砂主肺病: '辛砂は肺の病',
	'丑水发田庄，但行为不正，做事霸道': '丑水は田地で富むが、行いが正しくなく強引', '丑砂长二房出贼盗，三房无丁': '丑砂は長房・二房に盗人が出て、三房は男子がない',
	艮水旺人丁: '艮水は子孫が増える', 艮砂三房绝后: '艮砂は三房の跡が絶える', '寅水心灵手巧，易出名医': '寅水は器用で、名医が出やすい', '寅砂出僧道、医师、或礼佛之人，否则人口不安，灾患无穷': '寅砂は僧侶・道士・医師・信心深い者が出る。そうでなければ家族が落ち着かず災いが絶えない',
	'丙水得位，长二房发富贵': '丙水が得位なら、長房・二房が富貴になる', '丙砂高起，长二房目疾吐血': '丙砂が高ければ、長房・二房に眼病や吐血がある',
	'午水主发财，但心性不正，贪花恋酒': '午水は財を得るが、心根が正しくなく酒色に溺れる', '午砂贫困，亦多伤亡': '午砂は貧しく、死傷も多い',
	'丁水不仅发财，亦多出人才，福禄绵绵': '丁水は財を得るだけでなく人材も多く、福禄が続く', 丁砂主病灾: '丁砂は病の災い',
};
const saying = Object.keys(JINSUO_JA).reduce((o, k)=>{ o[k] = [null, JINSUO_JA[k]]; return o; }, {});

export const FENGSHUI_TERMS = {
	...guaTerms, ...SIDES, ...saying,
	// 题头与段名
	单元门角度: ['Building Door', '建物入口の角度'], 入户门角度: ['Entrance Door', '玄関の角度'], 正北角度: ['North at', '北の角度'], 盘旋转: ['Plate Turn', '盤の回転'], 运期: ['Period', '運期'],
	综合评分: ['Score', '総合点'], 排盘时刻: ['Cast at', '作成時刻'], 未量: ['not measured', '未測定'], 尚未放标记: ['no markers yet', 'マーカー未配置'], 尚未放成员: ['No family members placed yet.', '家族のマーカーが未配置。'],
	'#八方': ['Eight Directions', '八方位'], '#判定': ['Placement', '判定'], '#冲突与危害': ['Conflicts & Effects', '衝突とその影響'], '#龙虎灶台': ['Stove & Sink (Dragon–Tiger)', '竜虎法（コンロと水まわり）'], '#移动盘': ['Moving Plate', '移動盤'],
	'#调整建议': ['What to Change', '直し方'], '#量法': ['How to Measure', '測り方'], '#要点': ['Key Points', '要点'], '#口径': ['Method', '取り方'], '#卦象与改运': ['Hexagrams & Advice', '卦象と開運法'],
	'#四数': ['Four Numbers', '四つの数'], '#九水位': ['Nine Water Positions', '九水位'], '#断诀': ['Verdicts by Mountain', '断訣'], '#交通': ['Connections', '交通'], '#逐纲评分': ['Scores', '項目別の点数'], '#逐项评分': ['Scores', '項目別の点数'],
	'#造命四纲': ['Destiny Selection: Four Aims', '造命の四綱'], '#六法': ['Six Methods', '六法'], '#分金择优': ['Choosing the Fen Jin', '分金の選び方'], '#穿山择优': ['Choosing the Mountain Dragon', '穿山の選び方'], '#三针': ['Three Needles', '三針'], '#线法': ['Lines', '線法'],
	'#形煞': ['Form Sha', '形殺'], '#气煞': ['Qi Sha', '気殺'], '#内局': ['Inside the House', '内局'],
	'风水·乾坤国宝': ['Feng Shui · Qian Kun Guo Bao', '風水・乾坤国宝（龍門八局）'],
	// 八方表
	方位: ['Direction', '方位'], 卦: ['Trigram', '卦'], 数: ['No.', '数'], 气水: ['Kind', '気・水'], 气位: ['Qi', '気位'], 水位: ['Water', '水位'], 家人: ['Family', '家族'], 家人位: ['Family Seat', '家族の位'], 所放: ['Placed', '置いたもの'], 判定: ['Fit', '判定'],
	合适: ['Good', '適合'], 冲突: ['Conflict', '衝突'], '父辈/男主人': ['Father', '父・男性の家長'], '母辈/女主人': ['Mother', '母・女性の家長'],
	'盘心（不计）': ['At the center (not counted)', '盤の中心（対象外）'], 未定位: ['Not located', '位置未定'], 气位宜放: ['Qi positions suit', '気位に置くとよいもの'], 水位宜放: ['Water positions suit', '水位に置くとよいもの'],
	门: ['doors', 'ドア'], 窗: ['windows', '窓'], 宠物床: ['pet beds', 'ペットベッド'], 厕所: ['WC', 'トイレ'], '#宜放之物': ['What Goes Where', '置くとよいもの'],
	标记: ['Item', 'マーカー'], 现在: ['Now at', '現在の方位'], 现为: ['Is', '現在'], 应在: ['Needs', '本来'], 破局: ['Breach', '破局'], 影响: ['Effect', '影響'], 尤不利: ['Worst for', '特に不利'],
	水槽与灶口: ['Sink and stove mouth', 'シンクとかまど口'], 待补: ['Missing', '未入力'],
	// 八卦阳宅
	所住: ['Lives here', '居る人'], 得卦: ['Hexagram', '得る卦'], 居: ['Room', '部屋の方位'], 名位: ['Seat', '名と位'], 相同: ['same', '一致'], 应期: ['Timing', '応期'], 迟速: ['Pace', '遅速'], 排位: ['Marriage Timing', '順位による前後'], 偏快: ['early', '早め'], 偏缓: ['late', '遅め'],
	标记未落在盘内: ['outside the plate', 'マーカーが盤の外'], 改运: ['Advice', '開運法'], 成员: ['Member', '家族'],
	// 玄空
	下卦: ['Regular Chart', '下卦'], 替卦: ['Replacement Chart', '替卦'], 起盘: ['Chart', '起盤'], 断: ['Verdict', '断'], 力缓: ['weak', '力が弱い'], 流年会断: ['Year Combinations', '流年の組み合わせ'], 流月会断: ['Month Combinations', '流月の組み合わせ'],
	流月入中: ['Month star in the center', '月盤の中宮'], 向首流月星: ['Month star at the facing', '向首の月星'], '流月五黄（忌动）': ['Month 5-Yellow (keep still)', '月の五黄（動かさない）'], 三吉星: ['Three Good Stars', '三吉星'], 形势: ['Landform', '形勢'], 收煞: ['Result', '収殺'],
	五黄取法: ['5-Yellow rule', '五黄の取り方'], 兼向度界: ['Replacement range', '兼向の範囲'], 替星: ['Replacement stars', '替星'], 高: ['high', '高'], 合: ['fits', '合'], 违: ['breaks', '違'], 半: ['half', '半ば'],
	// 三合、紫白、八宅、乾坤、金锁、辅星、净阴净阳
	局: ['Frame', '局'], 格: ['Grade', '格'], 立向: ['Facing', '立向'], 水法断: ['Water verdict', '水法の断'], 格龙: ['Dragon check', '格龍'], 拨砂: ['Hills against self', '撥砂'], 砂: ['Hill', '砂'], 赖公人盘中针: ['Lai Gong, Human Plate', '頼公・人盤中針'], 穿山: ['Chuan Shan', '穿山'], 透地: ['Tou Di', '透地'], 黄泉: ['Yellow Springs', '黄泉'], 长生: ['Birth', '長生'],
	年星入中: ['Center star', '年盤の中宮'], 月星入中: ['Month center star', '月盤の中宮'], 日星入中: ['Day center star', '日盤の中宮'], 时星入中: ['Hour center star', '時盤の中宮'], 吉凶: ['Luck', '吉凶'],
	游星: ['Star', '遊星'], 伏位卦: ['Fu Wei Trigram', '伏位の卦'], 起伏位: ['Fu Wei from', '伏位の起点'], 宅命: ['House & Person', '宅命'], 宅对命: ['House to person', '宅から命'], 不论命卦: ['life trigram not used', '命卦は用いない'], 三要: ['Door, Master, Stove', '三要（門・主・灶）'], 三要断: ['Verdict', '三要の断'], 三要未齐: ['Still missing', '三要の未入力'],
	宅命同组: ['same group', '宅と命が同じ組'], 相配为吉: ['a good match', '相性は吉'], 宅命跨组: ['different groups', '宅と命の組が違う'], '不利（宜用游年吉方布局补救）': ['unfavorable; make up for it by using the good You Nian directions', '不利（遊年の吉方を使って補う）'],
	三吉宅: ['Three-Good house', '三吉宅'], '门主灶互见吉星→福寿财丁': ['good stars between door, master and stove: blessing, long life, wealth and children', '門・主・灶が互いに吉星を見て、福・寿・財・子に恵まれる'], 吉凶相杂: ['mixed', '吉凶混在'], 宜调门主灶归吉方: ['move door, master or stove to good directions', '門・主・灶を吉方へ移すとよい'],
	'仅分类标注；八方游星仍按静宅单盘': ['a label only; the stars still use the single static-house chart', '分類の表示のみ。遊星は静宅の単盤のまま'], 仅分类标注: ['a label only', '分類の表示のみ'], 八方游星仍按静宅单盘: ['the stars still use the single static-house chart', '遊星は静宅の単盤のまま'],
	'未设大门之卦——本档以门向定宅，请先在左栏设「门卦」': ['Main door trigram not set: this lineage goes by the door', '門の卦が未設定。この流儀は門の向きで宅を定める'], '未设门卦，兴替未定': ['no door trigram, so rise and decline are undecided', '門の卦が未設定のため、盛衰は未定'],
	'先天位（主丁）': ['Early Heaven (children)', '先天位（子孫）'], '后天位（主财）': ['Later Heaven (wealth)', '後天位（財）'], 案劫位: ['An Jie position', '案劫位'],
	'得来水·旺（合）': [null, '来水を得て旺（適合）'], '反去水·失（损）': [null, '逆に水が去って失（損）'], '去水关锁·合': [null, '去水に関鎖があり適合'], '来水冲·忌': [null, '来水が冲して忌む'], '来水刑伤·妻财两空': [null, '来水が傷つけ、妻も財も失う'], '去水破·妻财两空': [null, '去水が破り、妻も財も失う'],
	得位: ['In Place', '得位'], 失位: ['Out of Place', '失位'], 平: ['Flat', '平'], 砂水: ['Hill/Water', '砂水'], 见: ['Seen', '見るもの'], 水: ['Water', '水'], 山: ['Hill', '山'], 跨宫: ['Across palaces', '宮をまたぐ形'], 宫全: ['Whole palace', '宮全体'], '三山参差（未定）': ['Mixed palaces (undecided)', '三山が不揃い（未定）'],
	'六白乾宫全是水，主房房出人才': ['If the 6-White side is all water, every branch produces talent', '六白の乾宮がすべて水なら、どの房からも人材が出る'], 水形整齐则为官清正有声名: ['neat water brings an honest and respected official', '水の形が整えば、清廉で名のある官となる'],
	'二黑之砂完全，主世代积富': ['If the 2-Black side is all hills, wealth builds over generations', '二黒の砂が完全なら、代々富を蓄える'], '砂形整齐、高大秀美，主为官清正，妻贤子孝': ['neat, tall and fine hills bring an honest official, a good wife and filial children', '砂の形が整い高く美しければ、清廉な官となり、妻は賢く子は孝行'],
	起星: ['Start from', '起星'], 来水: ['Incoming', '来水'], 去水: ['Outgoing', '去水'], 龙: ['Dragon', '龍'], 向: ['Facing', '向'], 坐: ['Sitting', '坐'],
	龙向水俱净阳: ['Dragon, facing and water are all pure Yang', '龍・向・水がすべて浄陽'], 龙向水俱净阴: ['Dragon, facing and water are all pure Yin', '龍・向・水がすべて浄陰'], '清纯为吉（阳见阳/阴见阴）': ['unmixed, so good (Yang with Yang, Yin with Yin)', '純粋で吉（陽は陽、陰は陰を見る）'], 阴阳混杂: ['Yin and Yang mixed', '陰陽が混じる'], '凶（宜龙向水同净）': ['bad (all three should match)', '凶（龍・向・水を同じ浄にそろえる）'],
	// 大卦、峦头
	四数: ['Four Numbers', '四つの数'], 气: ['Qi', '気'], 位: ['Place', '位'], 运: ['Period', '運'], 宫: ['Palace', '宮'], 山水: ['Point', '山水'], 亲缘: ['Family', '親縁'], 打劫: ['Robbery', '打劫'], 无打劫: ['none', '打劫なし'], 卦运: ['Period', '卦運'], 向首卦爻: ['Hexagram at the facing', '向首の卦爻'], 向首度数: ['Facing degree', '向首の度数'], 入卦: ['Degrees into it', '入卦の度数'], 正神四运: ['Zheng Shen periods', '正神の四運'], 零神四运: ['Ling Shen periods', '零神の四運'], 抽爻换象: ['Line change', '抽爻換象'], 交通: ['Pair', '交通'], 龙与山: ['Dragon and mountain', '龍と山'], 向与水: ['Facing and water', '向と水'], 二元八运: ['Eight Periods', '二元八運'],
	'交通有合有不合，须逐条权衡': ['some links fit and some do not; weigh each', '通じるものと通じないものがあり、一つずつ見る'], '龙山向水三校俱合，合些子法': ['dragon, mountain, facing and water pass all three checks', '龍・山・向・水が三つの照合すべてに合い、些子法に適う'], '有一路全不交通，雌雄不交': ['one pair does not connect at all', '一組がまったく通じず、雌雄が交わらない'],
	总分: ['Total', '合計点'], 纲: ['Item', '項目'], 分: ['Score', '点'], 项: ['Item', '項目'], 穴: ['Lair', '穴'], 定穴: ['Lair siting', '定穴'], 只作参考: ['For reference', '参考のみ'],
	// 择日
	年: ['Year', '年'], 柱: ['Pillar', '柱'], 作用: ['Relation', '作用'], 坐山本年: ['Sitting this year', '坐山の今年'], 忌动: ['Do not disturb', '動かさない方位'], 黄道: ['Yellow Path', '黄道'], 黄黑道: ['Path', '黄道・黒道'], 课评: ['Verdict', '日課の評価'], 课分: ['Score', '日課の点'], 干支搭配: ['Stems & branches', '干支の組み合わせ'], 寒暖: ['Climate', '寒暖'], 斗首: ['Dou Shou', '斗首'], 斗首得位: ['Dou Shou count', '斗首の数'], 值宿: ['Mansion', '宿'], 补龙: ['Aid the dragon', '補龍'], 扶山: ['Support the mountain', '扶山'], 相主: ['Aid the owner', '相主'], 避煞: ['Avoid Sha', '避殺'], 伤龙: ['harms the dragon', '龍を傷つける'], 伤主: ['harms the owner', '主を傷つける'], 避: ['avoid', '避ける'], 大忌: ['very bad', '大忌'],
	// 六法、命理、罗经
	闰: ['leap', '閏'], 宅命大体相得: [null, '宅と命はおおむね合う'],
	法: ['Method', '法'], 合违: ['Balance', '合と違'], 依据: ['Basis', '根拠'], 宜: ['Suits', '適するもの'], 命主: ['Person', '命主'], 度界: ['Range', '度数の範囲'], 缘由: ['Reason', '理由'], 可用: ['Usable', '可否'], 位置: ['Zone', '位置'], 不可用: ['no', '不可'], 边位: ['edge', '辺位'], 居中三位: ['middle three', '中ほどの三位'],
	针: ['Needle', '針'], 偏: ['Offset', 'ずれ'], 落山: ['Mountain', '山'], 线: ['Line', '線'], 分金首选: ['Best Fen Jin', '分金の第一候補'], 分金择优: ['Fen Jin', '分金'], 穿山择优: ['Chuan Shan', '穿山'], 兼线: ['Combined line', '兼線'], 兼线断: ['Combined line verdict', '兼線の判定'], 兼线校验: ['Combined line checks', '兼線の照合'], 天星八贵: ['Eight Noble Stars', '天星八貴'], 卦爻: ['Hexagram & line', '卦と爻'], 元龙: ['Dragon class', '元龍'], 盘式: ['Plate', '盤の種類'], 盘式口径: ['Plate rule', '盤の取り方'], 本盘式无此层: ['Layers not on this plate', 'この盤にない層'], 人盘: ['Human Plate', '人盤'], 天盘: ['Heaven Plate', '天盤'], 易卦层: ['hexagram layer', '易卦の層'], 判向: ['How the facing was set', '向の定め方'], 三针分工: ['Use of the three needles', '三針の使い分け'], 挨星: ['Period star', '挨星'],
	'等分示意，非周天盈缩实度': ['equal divisions for orientation, not the true mansion widths', '等分の目安で、実際の宿の広さではない'], '正针格龙立向、中针消砂、缝针纳水。': ['Correct Needle for dragon and facing, Central Needle for hills, Seam Needle for water.', '正針は格龍と立向、中針は消砂、縫針は納水に使う。'],
	'以阳定向法——楼下大门坐向一般情况下不能当作每个单元住宅的坐向，而开在楼梯间的入户门不能算正门、只是一个出入口，所以要以阳取向——即以大阳台、窗户最多最大、采光最多的一面为向。': ['By the bright side: neither the building’s main door nor the door on the stairwell gives a flat its facing, so the side with the large balcony, the most and largest windows and the most light is the facing.', '陽の面で向を定める。建物の正面玄関は各戸の坐向にならず、階段側の玄関は出入口にすぎない。広いバルコニーがあり、窓が最も多く大きく、採光が最もよい面を向とする。'],
	'【外局气场明显十分强大（虽然室内阳面不在这一方）】此时应以外局定向。': ['The outside qi is clearly very strong, though the bright side lies elsewhere: set the facing by the outside.', '外局の気が明らかに強い（室内の明るい面はこの方位にない）。この場合は外局で向を定める。'],
	'【外局与内局不一致（室内阳面在室外并非最空旷，而与坐山方的空旷程度差不多）】这样还是要以内局的阳面取向。': ['Outside and inside disagree, and the bright side is no more open than the sitting side: still go by the bright side inside.', '外局と内局が一致せず、明るい面の外も坐山側と同じ程度の広さ。この場合はやはり内局の明るい面を向とする。'],
	// 大玄空、水龙、化煞、阳宅
	入中: ['Center star', '中宮の星'], 合反: ['Balance', '合と反'], 实况: ['Surroundings', '実況'], 警示: ['Warning', '注意'], 合十主财: ['sum of ten: wealth', '合十で財'], 合生成主贵: ['generating pair: rank', '生成で貴'],
	分派: ['Branch', '分派'], '一水单缠——即能成穴（局势宜紧，不宜过于阔大，阔大则散漫其气不聚）': ['one stream winds round: enough for a lair (keep it compact; too wide and the qi scatters)', '一筋の水がめぐるだけで穴になる（こぢんまりがよく、広すぎると気が散る）'], '双流界抱——毓秀钟灵更美': ['two streams embrace it: better still', '二筋の水が抱き、さらによい'], '二至三重——大吉穴': ['two to three layers: a very good lair', '二重から三重で大吉の穴'], '二转三转——贵不歇': ['two or three turns: honor without end', '二転三転して貴が続く'], '金星——金水土为吉': ['Metal: Metal, Water and Earth are good', '金星。金・水・土は吉'],
	水龙平洋: ['Water Dragon', '水龍'], 水龙: ['Water Dragon', '水龍'], '以水为龙，取支不取干，得水为先；山龙水龙口径多处相反（五星吉凶、穴后高低、开面判据），不可互相套用。': ['Water is the dragon; take branches, not the trunk, and reach water first. Mountain and water dragons differ on many points (five stars, height behind the lair, how it opens) and are not interchangeable.', '水を龍とし、幹ではなく枝を取り、水を得ることを第一とする。山龍とは五星の吉凶、穴の後ろの高低、開面の判断など逆の点が多く、混用しない。'],
	气煞: ['Qi Sha', '気殺'], 煞: ['Sha', '殺'], 由来: ['From', 'もと'], 日课: ['date', '日課'], 理气: ['stars', '理気'], 动静: ['State', '動静'], 害: ['Harm', '害'], 化解: ['Remedy', '化解'], 总论: ['Overall', '総論'], 五黄逢劫煞: [null, '五黄が劫殺に逢う'], 当令向星: ['Facing star in season', '当令の向星'],
	城市阳宅: ['City home', '都市の陽宅'], 农村阳宅: ['Country home', '農村の陽宅'], 外局: ['Outside', '外局'], 内局: ['Inside', '内局'], 星: ['Star', '星'], 处: ['Place', '場所'], 外局合违: ['Outside balance', '外局の合と違'], 内局合违: ['Inside balance', '内局の合と違'], 峤星断: ['Qiao star verdict', '嶠星の断'], 主客: ['Form first', '主と客'], 几何检测: ['Plan check', '間取りの検出'], '户型图检出（未经人工确认）': ['Found on the plan (not confirmed)', '間取り図での検出（未確認）'],
};

const sp = (t, k)=>t(k);
const OFFICER = { 建: ['Establish', '建'], 除: ['Remove', '除'], 满: ['Full', '満'], 平: ['Balance', '平'], 定: ['Stable', '定'], 执: ['Initiate', '執'], 破: ['Destruction', '破'], 危: ['Danger', '危'], 成: ['Success', '成'], 收: ['Receive', '納'], 开: ['Open', '開'], 闭: ['Close', '閉'] };
const FIVE = '木火土金水';
const REL = { 生我: ['generates', 'が生じる'], 我生: ['is generated by', 'へ漏れる'], 克我: ['controls', 'を剋す'], 我克: ['is controlled by', 'に剋される'], 克: ['controls', 'を剋す'], 比和: ['same element as', 'と比和'] };
const PERSON = { 来龙: ['the dragon', '来龍'], 主命: ['the owner', '主命'] };
export const FENGSHUI_PATTERNS = [
	[/^(\d)运$/, (m)=>`Period ${m[1]}`, (m)=>`${m[1]}運`],
	[/^(\d+)分$/, (m)=>`${m[1]}/100`, (m)=>`${m[1]}点`],
	[/^第(\d+)条$/, (m)=>`No. ${m[1]}`, (m)=>`第${m[1]}条`],
	[/^第(\d)爻$/, (m)=>`line ${m[1]}`, (m)=>`第${m[1]}爻`],
	[/^(\d)主$/, (m)=>`${m[1]} main`, (m)=>`主証${m[1]}`],
	[/^合(\d+)·(违|反)(\d+)$/, (m)=>`${m[1]} fit, ${m[3]} ${m[2] === '违' ? 'break' : 'reverse'}`, (m)=>`合${m[1]}・${m[2] === '违' ? '違' : '反'}${m[3]}`],
	[/^正确 (\d+)·冲突 (\d+)$/, (m)=>`${m[1]} right, ${m[2]} in conflict`, (m)=>`適合 ${m[1]}・衝突 ${m[2]}`],
	[/^(延后|提前)约 (\d+) 年$/, (m)=>`about ${m[2]} years ${m[1] === '延后' ? 'later' : 'earlier'}`, (m)=>`約${m[2]}年${m[1] === '延后' ? '遅い' : '早い'}`],
	[/^出中(.+?)[°˚]$/, (m)=>`beyond ${m[1]}° from the center`, (m)=>`中心から${m[1]}°を超える`],
	[/^向星 (\d)$/, (m)=>`facing star ${m[1]}`, (m)=>`向星 ${m[1]}`],
	[/^坐(.)向(.)$/, null, (m, t)=>`${sp(t, m[1])}山${sp(t, m[2])}向`],
	[/^坐(.)兼(.)$/, (m, t)=>`Sitting ${sp(t, m[1])} leaning to ${sp(t, m[2])}`, (m, t)=>`坐${sp(t, m[1])}兼${sp(t, m[2])}`],
	[/^坐([坎坤震巽乾兑艮离])$/, (m)=>`Sitting ${G24[m[1]]}`, (m, t)=>`坐${sp(t, m[1])}`],
	[/^([坎坤震巽乾兑艮离])命$/, (m)=>G24[m[1]], (m, t)=>`${sp(t, m[1])}命`],
	[/^我＝(?:(.)山)?([木火土金水])$/, (m, t)=>`self is ${m[1] ? `${sp(t, m[1])}, ` : ''}${sp(t, m[2])}`, (m)=>`我＝${m[1] ? `${m[1]}山・` : ''}${m[2]}`],
	[new RegExp(`^(.{2,4})[（(]([${FIVE}])[）)](克我|我生|生我|我克|克|比和)(?:[（(][泄洩][）)])?(来龙|主命)(.?)([${FIVE}])$`), (m, t)=>`${sp(t, m[1])} (${sp(t, m[2])}) ${REL[m[3]][0]} ${PERSON[m[4]][0]}, ${sp(t, m[6])}`,
		(m, t)=>(m[3] === '生我' ? `${sp(t, m[1])}が${PERSON[m[4]][1]}の${m[6]}を生じる` : m[3] === '我生' ? `${PERSON[m[4]][1]}の${m[6]}が${sp(t, m[1])}へ漏れる` : m[3] === '我克' ? `${sp(t, m[1])}が${PERSON[m[4]][1]}の${m[6]}に剋される` : `${sp(t, m[1])}が${PERSON[m[4]][1]}の${m[6]}${REL[m[3]][1]}`)],
	[/^(.)冲(坐山|主命)(.?)$/, (m, t)=>`${sp(t, m[1])} clashes with ${m[2] === '坐山' ? 'the sitting' : `the owner’s ${sp(t, m[3])}`}`, (m)=>`${m[1]}が${m[2] === '坐山' ? '坐山' : `主命の${m[3]}`}を冲する`],
	[/^(.)犯(坐山八曜煞|年三煞|年.+|坐山.+)$/, (m, t)=>`${sp(t, m[1])} hits ${{ 坐山八曜煞: 'the Eight Killings of the sitting', 年三煞: 'the year’s Three Killings' }[m[2]] || sp(t, m[2])}`, (m, t)=>`${m[1]}が${{ 坐山八曜煞: '坐山の八曜殺', 年三煞: '年の三殺' }[m[2]] || sp(t, m[2])}を犯す`],
	[/^(.)入坐山三合局$/, (m, t)=>`${sp(t, m[1])} joins the sitting in a Three Harmony frame`, (m)=>`${m[1]}が坐山の三合局に入る`],
	[/^(湿|暖)干支（(.+?)）(已具|未见)$/, (m)=>`${m[1] === '湿' ? 'cool, moist' : 'warm'} stems and branches ${m[3] === '已具' ? 'present' : 'missing'}`, (m)=>`${m[1] === '湿' ? '湿' : '暖'}の干支（${m[2]}）${m[3] === '已具' ? 'あり' : 'なし'}`],
	[/^八字团结（(.+?)），无相战$/, ()=>'the four pillars hold together, with no clash', (m)=>`四柱がまとまり（${m[1]}）、争いなし`],
	[/^有轻度相战（(.+?)），须权衡$/, ()=>'a mild clash among the pillars; weigh it', (m)=>`四柱に軽い争いがある（${m[1]}）。見合わせて判断`],
	[/^天干「(.)」(不属|属)丙子／庚子旬(?:——(可用|不可用))?$/, (m, t)=>`stem ${sp(t, m[1])} ${m[2] === '属' ? 'is in' : 'is not in'} the Bing Zi or Geng Zi decade`, (m)=>`天干「${m[1]}」は丙子・庚子の旬に${m[2] === '属' ? '入る' : '入らない'}`],
	[/^纳甲「(.)」在丙丁庚辛之列$/, (m, t)=>`Na Jia ${sp(t, m[1])}: one of Bing, Ding, Geng, Xin`, (m)=>`納甲「${m[1]}」は丙・丁・庚・辛に入る`],
	[/^纳甲「(.)」龟甲空亡$/, (m, t)=>`Na Jia ${sp(t, m[1])}: Tortoise Void`, (m)=>`納甲「${m[1]}」は亀甲空亡`],
	[/^纳甲「(.)」不在丙丁庚辛之列——罗盘面上此位是空的，不宜立向$/, (m, t)=>`Na Jia ${sp(t, m[1])}: not one of Bing, Ding, Geng, Xin; blank on the compass, not for facing`, (m)=>`納甲「${m[1]}」は丙・丁・庚・辛に入らず、羅盤では空欄。立向に向かない`],
	[/^坐(.)(东北|东南|西南|西北|东|南|西|北)＝(..)、向(.)(东北|东南|西南|西北|东|南|西|北)＝(..)$/, (m, t)=>`Sitting ${G24[m[1]]} = ${sp(t, m[3])}; facing ${G24[m[4]]} = ${sp(t, m[6])}`, (m, t)=>`坐${sp(t, m[1])}（${sp(t, m[2])}）は${sp(t, m[3])}、向${sp(t, m[4])}（${sp(t, m[5])}）は${sp(t, m[6])}`],
	[/^([建除满平定执破危成收开闭])日$/, (m)=>OFFICER[m[1]][0], (m)=>OFFICER[m[1]][1]],
	[new RegExp(`^([${ZHI.join('')}])犯岁破$`), (m, t)=>`${sp(t, m[1])} hits the Year Breaker`, (m)=>`${m[1]}が歳破を犯す`],
	[/^地支相战较重（(.+?)）$/, ()=>'a strong clash among the branches', (m)=>`地支の争いが重い（${m[1]}）`],
	[/^(得位逢时|失位又逢凶星)·(吉应显|灾应)（(\d+) 年(..)(飞临本宫|到)）$/, null, (m, t)=>`${m[1] === '得位逢时' ? '得位して時を得る、吉応' : '失位のうえ凶星に逢う、災応'}（${m[3]}年は${sp(t, m[4])}が本宮に入る）`],
	[/^(得位待时)（.+）$/, null, ()=>'得位だが時を待つ（当運に至らず本星も未到）'],
];
