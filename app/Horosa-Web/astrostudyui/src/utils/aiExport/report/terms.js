// 报告自己的词表:只在导出文档里用的标题、表头、短词。单字与一词多义的放这里,不进全站词表,免得误伤界面别处。
// 每条 = 中文 → [英文, 日文];查不到的仍走全站翻译。句式带数的写在 PATTERNS。
import { PAGE_TERMS } from './pageTerms';
import { pinyinOf } from './ganzhi';
import { profileOf } from './profileLookup';
import { NATAL_MORE, NATAL_MORE_PATTERNS } from './shapeWords';

// 十二星座,各门写法不一(牡羊 / 白羊、室女 / 处女……),译名只有一套
const SIGN = {
	牡羊: ['Aries', '牡羊座'], 金牛: ['Taurus', '牡牛座'], 双子: ['Gemini', '双子座'], 巨蟹: ['Cancer', '蟹座'], 狮子: ['Leo', '獅子座'], 室女: ['Virgo', '乙女座'], 天秤: ['Libra', '天秤座'], 天蝎: ['Scorpio', '蠍座'], 射手: ['Sagittarius', '射手座'], 摩羯: ['Capricorn', '山羊座'], 宝瓶: ['Aquarius', '水瓶座'], 双鱼: ['Pisces', '魚座'],
};
export const SIGN_TERMS = { ...SIGN, 白羊: SIGN.牡羊, 处女: SIGN.室女, 水瓶: SIGN.宝瓶, 人马: SIGN.射手 };
const COMMON = {
	...SIGN_TERMS,
	此刻: ['Now', '現在'], 词义: ['Terms Used', '用語'], 依据: ['Basis', '根拠'], 主: ['Meaning', '意味'], 条: ['No.', '番号'], 名: ['Item', '名称'], 说明: ['Note', '備考'],
	形式: ['Type', '種類'], 事: ['Topic', '事項'], 格局: ['Pattern', '格局'], 计算口径: ['Calculation Settings', '計算の基準'], 规则: ['Rule', '基準'], 性别: ['Sex', '性別'],
	日期: ['Date', '日付'], 周岁: ['Age', '満年齢'], 标记: ['Notes', '印'], 时刻: ['Time', '時刻'], 地点: ['Place', '場所'], 出生: ['Birth', '出生'],
	起于: ['Counted from', '起点'], 慢: ['slow', '遅行'], 快: ['fast', '速行'], 慢速: ['Slow', '遅い'], 快速: ['Fast', '速い'], 平均: ['Average', '平均'], 逆行: ['Retrograde', '逆行'], 逆: ['Retrograde', '逆行'], 顺行: ['Direct', '順行'],
	男: ['Male', '男性'], 女: ['Female', '女性'],
	// 设置项的值:开、关是状态,不是按钮
	关闭: ['Off', 'オフ'], 开启: ['On', 'オン'], 启用: ['On', 'オン'],
	主宰宫: ['rules house', '支配ハウス'], 性质: ['Nature', '性質'], 征象: ['Signifies', '象徴'], 注释: ['Notes', '注釈'], 星释义: ['Planet Meanings', '天体の意味'], 星座释义: ['Sign Meanings', 'サインの意味'], 宫位释义: ['House Meanings', 'ハウスの意味'], 相位释义: ['Aspect Meanings', 'アスペクトの意味'], 希腊点释义: ['Lot Meanings', 'ロットの意味'], 十二神释义: ['The Twelve Branch Spirits', '十二神の意味'], 天将释义: ['The Heavenly Generals', '天将の意味'], 十天干释义: ['The Ten Stems', '十干の意味'], 八门释义: ['The Eight Doors', '八門の意味'], 九星释义: ['The Nine Stars', '九星の意味'], 八神释义: ['The Eight Spirits', '八神の意味'],
};
const LIURENG = {
	顺逆: ['Motion', '順逆'],
	太阳躔度: ['Sun’s Position', '太陽躔度'], 月将: ['Monthly General', '月将'], 顺行: ['Forward', '順行'], 逆行: ['Backward', '逆行'], 上神: ['upper spirit', '上神'], 下神: ['Lower Spirit', '下神'],
	本命: ['Birth Year Branch', '本命'], 行年: ['Moving Year', '行年'], 课体: ['Pattern', '課体'], 十二盘式: ['Plate Type', '十二盤式'], 昼夜: ['Day / Night', '昼夜'], 节气: ['Solar Term', '節気'],
	水: ['Water', '水'], 木: ['Wood', '木'], 火: ['Fire', '火'], 土: ['Earth', '土'], 金: ['Metal', '金'],
	传: ['Transmission', '伝'], 支: ['Branch', '支'], 课: ['Prognostication', '課'], 六亲: ['Six Relations', '六親'], 天将: ['Heavenly General', '天将'], 旺衰: ['Seasonal Strength', '旺衰'], 初传: ['Initial', '初伝'], 中传: ['Middle', '中伝'], 末传: ['Final', '末伝'],
	旺: ['Prosperous', '旺'], 相: ['Strong', '相'], 休: ['Resting', '休'], 囚: ['Confined', '囚'], 死: ['Dead', '死'], 胎: ['Conception', '胎'], 落空地: ['On Void Ground', '落空地'], 丁神: ['Ding Spirit', '丁神'],
	传间生克: ['Between Transmissions', '伝間の生剋'], 中传生初传: ['Middle generates Initial', '中伝が初伝を生ず'], 末传生中传: ['Final generates Middle', '末伝が中伝を生ず'], 初传生中传: ['Initial generates Middle', '初伝が中伝を生ず'], 中传生末传: ['Middle generates Final', '中伝が末伝を生ず'],
	初传克中传: ['Initial controls Middle', '初伝が中伝を剋す'], 中传克末传: ['Middle controls Final', '中伝が末伝を剋す'], 末传克中传: ['Final controls Middle', '末伝が中伝を剋す'], 中传克初传: ['Middle controls Initial', '中伝が初伝を剋す'], 初传生末传: ['Initial generates Final', '初伝が末伝を生ず'],
	上下生克: ['Upper / Lower Relation', '上下の生剋'], 下生上: ['Lower Generates Upper', '下生上'], 上生下: ['Upper Generates Lower', '上生下'], 下克上: ['Lower Controls Upper', '下剋上'], 上克下: ['Upper Controls Lower', '上剋下'], 比和: ['Same Element', '比和'],
	四课: ['Four Prognostications', '四課'], '第一课（日干）': ['1st (Day Stem)', '第一課（日干）'], 第二课: ['2nd', '第二課'], '第三课（日支）': ['3rd (Day Branch)', '第三課（日支）'], 第四课: ['4th', '第四課'],
	三传: ['Three Transmissions', '三伝'], 天地盘: ['Heaven and Earth Plates', '天地盤'], 已成立的格局: ['Patterns Present', '成立した格局'], 已命中的毕法: ['Bi Fa Verses That Apply', '該当する畢法'], 毕法: ['Verse', '畢法'], 占断向导: ['Reading Guide', '占断の手引き'],
	初传空亡: ['Initial Transmission Void', '初伝空亡'], 中传空亡: ['Middle Transmission Void', '中伝空亡'], 末传空亡: ['Final Transmission Void', '末伝空亡'], 三传全空: ['All Transmissions Void', '三伝全空'],
	'斩首：事起即空、起手落空': ['“Beheaded”: the matter is empty from the start', '斬首：事の始めから空'], '折腰：事中落空、半途而虚': ['“Broken waist”: the matter empties midway', '折腰：中途で空になる'], '断足：事终落空、收场不实': ['“Severed feet”: the matter ends in nothing', '断足：終わりに空となる'],
	'遁出丁，主动、信息、奔走': ['Hidden Ding: movement, news, running about', '丁を遁ず。動き、知らせ、奔走'],
	全表: ['Full Table', '一覧'], 神煞全表: ['All Shen Sha', '神殺一覧'], 神煞: ['Shen Sha', '神殺'], 入课传: ['In Prognostications / Transmissions', '課伝に入る'], 入: ['Yes', '入る'], 日: ['Day', '日'], 月: ['Month', '月'], 年: ['Year', '年'],
	七政临支: ['Seven Luminaries by Branch', '七政の臨支'], 七政: ['Luminary', '七政'], 五行: ['Element', '五行'], 度数: ['Degree', '度数'], 备注: ['Note', '備考'], '月将(太阳过宫)': ['Monthly General (Sun’s sign)', '月将（太陽過宮）'], 长生位: ['Stage', '長生の位'], 日干十二长生: ['Twelve Stages of the Day Stem', '日干の十二運'],
	运行: ['Motion', '運行'], 已入课传: ['already in the prognostications / transmissions', '課伝に入る'],
	'折腰：将成而止、中途生变': ['“Broken waist”: stops on the point of success, changes midway', '折腰：成りかけて止まり、途中で変わる'], '勿用：终无结果': ['“Do not use”: nothing comes of it in the end', '勿用：終わりに結果なし'],
	暗鬼: ['Hidden Ghost', '暗鬼'], 遁鬼: ['Dun Ghost', '遁鬼'], 旬头: ['Xun Head', '旬頭'], 丁马: ['Ding Horse', '丁馬'], 闭口: ['Closed Mouth', '閉口'],
	'藏于支下之官鬼，防暗中之险、隐忧': ['The ghost hidden beneath the branch: beware of unseen danger and hidden worries', '支の下に隠れた官鬼。見えない危険や隠れた憂いに注意'], '遁出旬首甲，主端绪、领袖、栋梁之象': ['The Jia that heads the cycle appears: beginnings, leaders, pillars', '旬首の甲が遁出。物事の始まり、頭領、柱となる人の象'], '遁出旬尾癸，主闭塞、缄默、收束': ['The Gui that ends the cycle appears: blockage, silence, closing', '旬尾の癸が遁出。閉塞、沈黙、締めくくり'],
	旬与盘式: ['Xun and Plate', '旬と盤式'], 旬尾: ['Xun End', '旬尾'], 旬丁: ['Xun Ding', '旬丁'], 位序: ['Position', '位序'], 神名: ['Spirit', '神名'], 所在: ['Where', '位置'], 性情: ['Nature', '性質'], 日干长生: ['Stage from Day Stem', '日干の十二運'],
	刑冲合害: ['Punishments, Clashes, Combinations, Harms', '刑冲合害'], 刑: ['Punishment', '刑'], 冲: ['Clash', '冲'], 六合: ['Six Combination', '六合'], 害: ['Harm', '害'], 破: ['Destruction', '破'], 三合: ['Three Harmony', '三合'], 自刑: ['self', '自刑'], 类象: ['Images', '類象'], 人物: ['People', '人物'], 身体: ['Body', '身体'], 事: ['Matters', '事'],
	格局原文与注: ['Pattern Texts and Notes', '格局の原文と注'], 取象: ['Imagery', '取象'], '食禄、身体、力量': ['income, body, strength', '食禄、身体、力量'], 旬空: ['Void', '旬空'], 日空: ['Day Void', '日の空亡'], 时空: ['Hour Void', '時の空亡'], 空: ['void', '空'], 真空: ['true void', '真空'], 假空: ['false void', '仮空'],
	'本旬内与该支相配的天干；旬空两支没有遁干，写「空」。': ['The stem paired with the branch in the current ten-day cycle. The two void branches have none and show “void”.', 'その旬で支に配される天干。旬空の二支には遁干がなく「空」と記す。'],
	'本旬轮不到的两支，力量落空。落空地：天盘支压在旬空的地盘上。': ['The two branches left out of the current ten-day cycle; their force is empty. On Void Ground: a heaven-plate branch sitting on a void earth-plate position.', 'その旬に当たらない二支で、力が空になる。落空地：天盤の支が旬空の地盤に乗る。'],
	'以月令五行为准：旺＞相＞休＞囚＞死。': ['Judged by the element of the month: Prosperous > Strong > Resting > Confined > Dead.', '月令の五行による：旺＞相＞休＞囚＞死。'],
	'落在该天盘支上的神煞。': ['Shen Sha falling on that heaven-plate branch.', 'その天盤の支に付く神殺。'],
};
const BAZI = {
	'大运、流年与小运': ['Luck Pillars, Years and Minor Luck', '大運・流年・小運'], 起运前: ['Before Luck', '立運前'], 干支与结果: ['Stems, Branches and Outcome', '干支と結果'],
	'每格：左上流年，右上虚岁；中间流年干支；右侧地支十神、小运。流年天干与它的十神写在行首。': ['Each cell: year (left) and age counted from 1 (right); the year pillar; its branch ten god and the minor luck pillar. The year stem and its ten god head each row.', '各欄：左上は流年、右上は数え年。中央は流年の干支、右は地支の通変星と小運。流年の天干とその通変星は行の先頭に記す。'], '每格：左上流年，右上周岁；中间流年干支；右侧地支十神、小运。流年天干与它的十神写在行首。': ['Each cell: year (left) and age (right); the year pillar; its branch ten god and the minor luck pillar. The year stem and its ten god head each row.', '各欄：左上は流年、右上は満年齢。中央は流年の干支、右は地支の通変星と小運。流年の天干とその通変星は行の先頭に記す。'],
	印比不透干: ['no Resource or Peer stem shows', '印・比が透干せず'], 变格: ['Special Structure', '変格'], 杂格: ['Other Structures', '雑格'], 判定: ['Verdict', '判定'], 条件: ['Condition', '条件'], 若成立用: ['Use If It Holds', '成立時の用神'], 疑似变格: ['Possible Special Structures', '変格の疑い'],
	'#大运': ['Luck Pillars', '大運'],
	节令: ['Solar Term', '節気'], 命造: ['Chart Type', '命造'], 大运: ['Luck Pillar', '大運'], 流年: ['Year', '流年'], 流月: ['Month', '流月'], 小运: ['Minor Luck', '小運'], 下一步大运: ['Next Luck Pillar', '次の大運'], '未起运，行小运': ['Before the first Luck Pillar (Minor Luck applies)', '立運前（小運）'],
	天干: ['Stem', '天干'], 地支: ['Branch', '地支'], 天干十神: ['Stem Ten God', '天干の通変星'], 地支十神: ['Branch Ten God', '地支の通変星'], '胎元、命宫、身宫': ['Conception, Life and Body Palaces', '胎元・命宮・身宮'], 十二串宫: ['Twelve-Palace Sequence', '十二串宮'], 命宫起法: ['Life Palace Method', '命宮の起法'], 南半球月令: ['Southern Hemisphere Months', '南半球の月令'], 三奇排布: ['Three Wonders', '三奇'],
	五行力量与日主强弱: ['Element Strength and Day Master', '五行の力量と日主の強弱'], 印比占比: ['Resource + Peer Share', '印比の割合'], 异党占比: ['Opposing Side Share', '異党の割合'], 成败判定: ['How Success Is Judged', '成敗の判定'], 节气修正: ['Solar Term Adjustment', '節気の補正'], 年宾: ['Year (guest)', '年賓'], 月宾: ['Month (guest)', '月賓'], 时宾: ['Hour (guest)', '時賓'], 年主: ['Year (host)', '年主'], 月主: ['Month (host)', '月主'], 时主: ['Hour (host)', '時主'], 占比: ['Share', '割合'], '四支无根（虚浮）': ['no root in any branch (floating)', '四支に根なし（浮き）'],
	格局与用神: ['Structure and Useful God', '格局と用神'], 调候用神: ['Climate Useful God', '調候用神'], 禄刃定格: ['Lu / Ren Structure', '禄刃の格'], 取用方法: ['Method', '取用法'], 喜用: ['Favorable', '喜用'], 忌: ['Unfavorable', '忌'],
	干支关系: ['Stem and Branch Relations', '干支の関係'], '与胎元、命宫、身宫的关系': ['Relations with the Conception, Life and Body Palaces', '胎元・命宮・身宮との関係'], 所在: ['Between', '位置'],
	天干五合: ['Stem Combination', '天干五合'], 天干相冲: ['Stem Clash', '天干の冲'], 地支三会: ['Directional Combination', '地支三会'], 地支三合: ['Three Harmony', '地支三合'], 地支六合: ['Six Harmony', '地支六合'], 地支六冲: ['Branch Clash', '地支六冲'], 地支相刑: ['Branch Punishment', '地支の刑'], 地支相害: ['Branch Harm', '地支の害'], 地支相破: ['Branch Break', '地支の破'],
	步: ['No.', '運'], 起始年: ['From', '開始年'], 虚岁: ['Age (count from 1)', '数え年'], 近年流年: ['Years Around Now', '近年の流年'], 全部流年与小运: ['All Years and Minor Luck', '全流年と小運'], 起运: ['Luck Begins', '立運'], 交运日: ['Change Date', '交運日'], 每十年一换: ['every ten years', '十年ごとに交替'], 指定时段: ['Selected Periods', '指定期間'],
	盲派结构: ['Blind School Structure', '盲派の構造'], 月令司令: ['Month Command', '月令司令'], 当令: ['In Command', '当令'], 轮值: ['Rotation', '司令の順'], 各柱卦象: ['Hexagrams by Pillar', '各柱の卦'], 本卦: ['Primary', '本卦'], 互卦: ['Nuclear', '互卦'], 旁通: ['Opposite', '旁通'], 配卦: ['Method', '配卦'], 纳音坐支: ['Na Yin by Branch', '納音の坐支'], 五行权重: ['Element Weights', '五行の重み'],
	'通行示例权重：天干100/本气100/中气60/余气30/月令×1.5': ['Common example weights: stem 100 / main qi 100 / middle qi 60 / residual qi 30 / month ×1.5', '一般的な重み：天干100／本気100／中気60／余気30／月令×1.5'],
	'按真太阳时（年柱、月柱、起运都拿换算后的出生时刻比交节）': ['True solar time (year pillar, month pillar and luck start all compare the converted birth time with the solar term)', '真太陽時（年柱・月柱・立運とも換算後の出生時刻を節入りと比べる）'],
	'日干在该柱地支的十二长生。': ['The Day Stem’s life stage at that pillar’s branch.', '日干がその柱の地支でとる十二運。'], '该柱天干在本柱地支的十二长生。': ['The pillar stem’s own life stage at its branch.', 'その柱の天干が自柱の地支でとる十二運。'],
	'该柱所在旬轮不到的两支。': ['The two branches left out of the pillar’s ten-day cycle.', 'その柱の旬に当たらない二支。'], '按地支本气天干取。': ['Taken from the branch’s main-qi stem.', '地支の本気の天干による。'], '出生当年为 1 岁，过立春加 1 岁。': ['The birth year counts as 1; one is added at each Start of Spring.', '生まれた年を1歳とし、立春ごとに1歳を加える。'],
};
const NATAL = {
	天顶: ['Midheaven', 'MC'], 灵魂: ['Soul', '魂'], '焦伤（统一容许度）': ['combust by the general orb', '一律の許容度ではコンバスト'], '日光束下（统一容许度）': ['under the beams by the general orb', '一律の許容度ではアンダー・ザ・ビーム'],
	七政档案: ['The Seven Planets in Detail', '七惑星の詳細'], '传光、同纬与映点': ['Translation, Parallels and Antiscia', '光の転移・パラレル・アンティシア'], '#光线围攻': ['Besiegement by Ray', '光線による包囲'], '夹宫、夹星与围绕': ['Enclosed Houses and Planets', 'ハウス・天体の挟み込み'],
	'三王星、交点与虚点': ['Outer Planets, Nodes and Points', '外惑星・ノード・感受点'], 天文坐标与速度: ['Coordinates and Speed', '天文座標と速度'], 两方: ['Planets', '両者'], 两侧状态: ['Condition of the Two', '両側の状態'], 跨度: ['Span', '幅'],
	座: ['Sign', 'サイン'], 与: ['with', 'と'], 纳: ['receives', 'が受容'], 和谐: ['Harmony', '調和'], 度数性质: ['Degree Quality', '度数の性質'],
	'左下：度数相位，入相、离相与误差。右上：星座相位，◂ 行上的星居上方，▴ 列上的星居上方，红框为宰制。': ['Lower left: aspects by degree with orb (a applying, s separating, = exact). Upper right: aspects by sign; ◂ the planet in the row overcomes, ▴ the planet in the column does; red outline: domination.', '左下：度数によるアスペクト（接近・分離・オーブ）。右上：サインによるアスペクト。◂ は行の天体、▴ は列の天体が優位、赤枠は支配。'],
	恒星位置: ['Star Position', '恒星の位置'], 视高度: ['Apparent Altitude', '視高度'], 日月同座: ['Sun and Moon Together', '日月同座'], '近朔，两光合一，显赫判读宜降级看待': ['near the new moon the two lights merge, so read the eminence score one step lower', '新月に近く二つの光体が重なるため、顕赫度は一段下げて読む'],
	显赫分档: ['Eminence Bands', '顕赫度の段階'], '≥8 显赫 / 6-7 显著 / 3-5 平凡 / <3 暗晦': ['8 or more eminent / 6–7 notable / 3–5 ordinary / under 3 obscure', '8以上 顕赫／6〜7 顕著／3〜5 平凡／3未満 不明瞭'], 旬的原位: ['Decan in the Old Star Order', '古い恒星順でのデカン'], 转宫法: ['Turning the Houses', '転宮法'], '以任一原宫作第 1 宫可派生十二宫话题(如以田宅 4 宫为命=父母之事盘)': ['any house can be taken as house 1 to derive twelve topics (house 4 as the first gives the parents’ chart)', '任意のハウスを第1ハウスとして十二の話題を導く（第4ハウスを第1とすれば親のチャート）'],
	生命主受克: ['Hyleg Afflicted By', 'ハイレグを傷つける星'], 宰执: ['governing', '統治'], 凶剧见血: ['severe, bloodshed', '凶が激しく流血'], 日木制约凶减半: ['restrained by the Sun and Jupiter, harm halved', '太陽と木星が抑え、凶は半減'], 未能确定: ['could not be determined', '特定できず'],
	'猎户 Saḥ 之肩臂': ['the shoulder of Orion (Saḥ)', 'オリオン座（サフ）の肩'], '猎户 Saḥ 之下肩': ['the lower shoulder of Orion (Saḥ)', 'オリオン座（サフ）の下の肩'], '猎户 Saḥ 相关': ['stars of Orion (Saḥ)', 'オリオン座（サフ）に関わる星'], 'Kenmut 群「前」': ['the fore part of the Kenmut group', 'ケンムト群の前部'], '舟之中央(ḥry-ỉb wỉꜣ)': ['the middle of the boat (ḥry-ỉb wỉꜣ)', '舟の中央（ḥry-ỉb wỉꜣ）'], 'Chnoumis / Knum(狮蛇宝石旬)': ['Chnoumis / Knum (the lion-serpent gem decan)', 'クヌーミス（獅子蛇の宝石のデカン）'], '天狼星 Sirius / Sothis': ['Sirius (Sothis)', 'シリウス（ソティス）'], Charchnoumis: ['Charchnoumis', 'カルクヌーミス'],
	乳: ['breasts', '乳房'], 臂: ['arms', '腕'], 手: ['hands', '手'], 腰: ['loins', '腰'], 肠: ['intestines', '腸'],
	宫: ['House', 'ハウス'], 宫头: ['Cusp', 'カスプ'],
	命宫: ['Life', '生命'], 自我: ['Self', '自己'], 财帛: ['Wealth', '金銭'], 兄弟: ['Siblings', '兄弟姉妹'], 近邻: ['Neighbors', '近隣'], 田宅: ['Property', '家'], 父母: ['Parents', '両親'], 子女: ['Children', '子ども'], 创造: ['Creativity', '創造'], 奴仆: ['Servants', '使用人'], 疾厄: ['Illness', '病気'], 夫妻: ['Spouse', '結婚'], 伴侣: ['Partner', 'パートナー'], 死亡: ['Death', '死'], 迁移: ['Travel', '旅'], 信仰: ['Faith', '信仰'], 官禄: ['Status', '地位'], 事业: ['Career', '職業'], 福德: ['Good Spirit', '幸運'], 友群: ['Friends', '友人'], 玄秘: ['Secrets', '秘密'], 隐患: ['Hidden dangers', '隠れた危険'],
	'#相位': ['Aspects', 'アスペクト'], '#希腊点': ['Lots', 'ロット'], '#恒星': ['Fixed Stars', '恒星'], '#身体部位': ['Body Parts (Melothesia)', '身体部位（メロテシア）'],
	星盘: ['Natal Chart', 'ネイタルチャート'], 本命星盘: ['Natal Chart', 'ネイタルチャート'], 昼夜: ['Sect of Chart', '昼夜'], 星: ['Planet', '天体'], 法达主期: ['Major Firdar', 'フィルダリア大期'], 法达小期: ['Minor Firdar', 'フィルダリア小期'], 下一小期: ['Next Minor Firdar', '次の小期'], 年小限: ['Annual Profection', '年のプロフェクション'], 小限主星: ['Lord of the Year', '年の支配星'],
	月限: ['Moon’s Quadrant', '月の象限'], 增益: ['increase', '増益'], 六宫头: ['6th cusp', '第6ハウスカスプ'],
	两光与月相: ['The Lights and Lunar Phase', '両光体と月相'], 月相吉凶: ['Phase Quality', '月相の吉凶'], 月亮受损: ['Moon’s Afflictions', '月の損傷'], 未见: ['none found', 'なし'], 水星随伴: ['Mercury’s Company', '水星の同伴'],
	'近朔，月相最凶': ['near New Moon: at its worst', '朔に近く最も凶'], '近望，月相最吉': ['near Full Moon: at its best', '望に近く最も吉'], '朔后渐盈，月相论吉': ['waxing: judged benefic', '朔から満ちる：吉とみる'], '望后渐亏，月相论凶': ['waning: judged malefic', '望から欠ける：凶とみる'],
	落陷宫: ['in detriment', 'デトリメント'], 落降宫: ['in fall', 'フォール'], '在六、八、十二宫': ['in house 6, 8 or 12', '6・8・12ハウスにある'], '主六、八、十二宫': ['rules house 6, 8 or 12', '6・8・12ハウスを支配'], '受火星、土星光线围攻': ['besieged by the rays of Mars and Saturn', '火星と土星の光線に包囲される'], 受火星宰制: ['overcome by Mars', '火星に制される'], 受土星宰制: ['overcome by Saturn', '土星に制される'], 与火星相合: ['conjunct Mars', '火星とコンジャンクション'], 与火星相刑: ['square Mars', '火星とスクエア'], 与火星相冲: ['opposite Mars', '火星とオポジション'], 与土星相合: ['conjunct Saturn', '土星とコンジャンクション'], 与土星相刑: ['square Saturn', '土星とスクエア'], 与土星相冲: ['opposite Saturn', '土星とオポジション'],
	'吉凶星皆有联系': ['tied to both benefics and malefics', '吉星・凶星の両方とつながる'], '近吉星，随之为吉': ['tied to benefics: acts as a benefic', '吉星につながり吉'], '近凶星，随之为凶': ['tied to malefics: acts as a malefic', '凶星につながり凶'], '无吉凶星联系，取中性': ['no tie to either: neutral', 'どちらとも無縁で中立'],
	本质尊贵: ['Essential Dignity', 'エッセンシャル・ディグニティ'], 游走: ['Peregrine', 'ペレグリン'], '主宰宫（整宫）': ['Rules (whole sign)', '支配ハウス（ホールサイン）'], 主事: ['Topics', '主題'], 歧度: ['critical degree', 'クリティカル度数'], 行星: ['Planets', '天体'], 宫主: ['Ruler', '支配星'], 宫内星: ['Occupants', '在住天体'], 整宫座: ['Whole-Sign', 'ホールサイン'],
	七政状态: ['Condition of the Seven Planets', '七惑星の状態'], 与太阳: ['To the Sun', '太陽との関係'], 远近与迟疾: ['Apsis and Speed', '遠近と遅速'], 升: ['ascending', '上昇'], 降: ['descending', '下降'], 趋远地点: ['toward apogee', '遠地点へ'], 趋近地点: ['toward perigee', '近地点へ'], 数减: ['decreasing in number', '数の減'], 数增: ['increasing in number', '数の増'], 渐迟: ['slowing', '減速'], 渐疾: ['quickening', '加速'], 光减: ['losing light', '光の減'], 光增: ['gaining light', '光の増'], 渐亏: ['waning', '欠けていく'], 渐盈: ['waxing', '満ちていく'], 核心: ['cazimi', 'カジミ'], 焦伤: ['combust', 'コンバスト'], 日光束下: ['under the beams', 'アンダー・ザ・ビーム'],
	各度主星: ['Lords of the Degrees', '各度数の支配星'], 本垣主: ['Domicile Lord', 'ドミサイルの支配星'], 单度主: ['Monomoiria', 'モノモイリア'], 构成: ['Made up of', '内訳'], 受惠: ['Bonified by', '吉化'], 受厄: ['Maltreated by', '凶化'], 胜主得分: ['Almuten Score', 'アルムーテン得点'], 偶然尊贵: ['Accidental Dignity', 'アクシデンタル・ディグニティ'], 力量与吉凶: ['Strength, Bonification and Maltreatment', '力量と吉凶'],
	接纳方: ['Receives', '受ける側'], 凭据: ['By', '根拠'], 另一方: ['Received', '相手'], 另一方凭据: ['By', '根拠'], '接纳（拒绝）': ['Reception (refused)', 'レセプション（拒否）'], 邪接纳: ['Reception (by detriment or fall)', 'レセプション（デトリメント・フォール）'], 邪互容: ['Mutual Reception (by detriment or fall)', 'ミューチュアル・レセプション（デトリメント・フォール）'],
	围攻与夹辅: ['Besiegement and Enclosure', '包囲と挟み'], 两侧: ['Either Side', '両側'], 居中: ['Between', '中央'], 两侧性质: ['Nature', '両側の性質'], '胁迫（夹宫）': ['House hemmed in', 'ハウスを挟む'], 胁迫: ['House hemmed in', 'ハウスを挟む'], 夹星: ['Planet enclosed', '天体を挟む'], 围攻: ['Besieged', '包囲'], 围荣: ['Enclosed (honor)', '栄の囲み'], 围耀: ['Enclosed (nobility)', '貴の囲み'], 光线围攻: ['Besieged by rays', '光線による包囲'], 围绕: ['Encircled', '取り囲み'], 两凶: ['two malefics', '二凶星'], 两吉: ['two benefics', '二吉星'], 一吉一凶: ['one of each', '一吉一凶'], 跨: ['span', '間隔'], 协防: ['Defense', '防護'], 断语: ['Reading', '判断'],
	优势位置与宰制: ['Superior Position and Overcoming', '優位とオーバーカミング'], 优势位置: ['Superior position', '優位'], 在上: ['Superior', '優位の星'], 在下: ['Inferior', '劣位の星'], 宰制: ['Overcomes', '制する'], 所在: ['Sign', 'サイン'], 四分: ['Square', 'スクエア'], 六分: ['Sextile', 'セクスタイル'], 三分: ['Trine', 'トライン'],
	入离: ['App. / Sep.', '接近・分離'], 角度: ['Angle', '角度'], 相位: ['Aspect', 'アスペクト'], 同纬: ['Parallel', 'パラレル'], 反纬: ['Contra-parallel', 'コントラパラレル'], 映点接触: ['Antiscion Contacts', 'アンティシアの接触'], 虚点与小行星: ['Points and Asteroids', '感受点と小惑星'], 近: ['near', '近い'],
	寿数修正: ['Adjusted by', '寿命の補正'], 年数: ['Years', '年数'], 吉星: ['Benefic', '吉星'], 凶星: ['Malefic', '凶星'],
	各事主星: ['Rulers by Topic', '事項ごとの支配星'], 自然主星: ['Natural Significator', '自然表示星'], 主星: ['Ruler', '支配星'], 点: ['Lot / Point', '点'], 位置: ['Position', '位置'], 与生命主相照: ['Aspect to the Hyleg', 'ハイレグとのアスペクト'], 寿主星细节: ['Alcocoden Details', 'アルココーデンの詳細'], 修正: ['Adjustment', '補正'], 生命主候选: ['Hyleg Candidate', 'ハイレグ候補'], 投射: ['aphetic', 'アフェタ'], 非投射: ['not aphetic', 'アフェタでない'], 胜主: ['Almuten', 'アルムーテン'], 模态: ['Modes', 'モダリティ'], 元素: ['Elements', 'エレメント'],
	'十二分度、映点与主宰链': ['Twelfth-Parts, Antiscia and Dispositors', '十二分度・アンティシア・支配の連鎖'], '虚点与小行星的十二分度、映点': ['Twelfth-Parts and Antiscia of Points and Asteroids', '感受点・小惑星の十二分度とアンティシア'], 旬与埃及历: ['Decans and Egyptian Calendar', 'デカンとエジプト暦'], 埃及民用历: ['Egyptian Civil Date', 'エジプト民用暦'], '行星时、气候带与参照星': ['Planetary Hour, Climate and Babylonian Stars', 'プラネタリーアワー・クリマ・バビロニアの基準星'], 巴比伦参照星: ['Babylonian Star', 'バビロニアの基準星'], 距离: ['Distance', '距離'], 方位: ['Direction', '方位'], 身体部位: ['Body Parts', '身体部位'],
	盘面细节: ['Further Details', 'チャートの詳細'], '盘面细节（续）': ['Further Details (continued)', 'チャートの詳細（続き）'], 波斯尊贵总分: ['Persian Dignity', 'ペルシア式ディグニティ'], 偶然尊贵总分: ['Accidental Dignity (Lilly’s Table)', 'アクシデンタル・ディグニティ（リリーの表）'], 占比: ['Share', '割合'], 高度: ['Altitude', '高度'], 速度占均值: ['Speed vs. Mean', '平均速度比'], 快慢变化: ['Change', '速度の変化'], 加速: ['speeding up', '加速'], 减速: ['slowing', '減速'], 最终定位星: ['Final Dispositor', '最終ディスポジター'], 失位: ['Out of Place', '失位'],
	寿主诸法: ['Length-of-Life Rulers by Author', '寿命の支配星（諸説）'], 法: ['Author', '説'], 相位格局: ['Aspect Patterns', 'アスペクト・パターン'], 组成: ['Members', '構成'], 成相日期: ['When Aspects Perfect', 'アスペクト完成日'], 精细相位: ['Fine Aspects', '精密アスペクト'], '近宫头（2° 内）': ['Cusps (within 2°)', 'カスプ（2°以内）'], 同度投照: ['Same Degree', '同度数'], '世俗相位（比例）': ['Mundane Aspects (proportional)', 'マンデン・アスペクト（比例）'], '中点（1.5° 内）': ['Midpoints (within 1.5°)', 'ミッドポイント（1.5°以内）'], 分布统计: ['Distribution', '分布'], 阴: ['yin', '陰'], 阳: ['yang', '陽'], 热冷: ['hot–cold', '熱冷'], 湿干: ['wet–dry', '湿乾'], 离相后下一轮: ['next cycle after separating', '分離後の次回'],
	名望判据: ['Eminence Tests Met', '名声の判定基準'], 判前考量: ['Considerations Before Judgment', '判断前の考慮'], 奴役判据: ['Servitude Tests Met', '隷属の判定基準'], '火、土在角宫或续宫': ['Mars or Saturn angular or succedent', '火星・土星がアンギュラーかサクシデント'], '金、木在果宫': ['Venus or Jupiter cadent', '金星・木星がカデント'],
	其他虚点与小行星: ['Other Points and Asteroids', 'その他の感受点と小惑星'], 行星落座描述: ['Planets in Signs', '天体のサイン別描写'], 天文坐标: ['Astronomical Coordinates', '天文座標'], 七政命度点: ['Ascendant (Seven Governors)', '七政の命度'], 地平高度: ['Altitude', '高度'], 地平方位: ['Azimuth', '方位角'], 速度: ['Speed', '速度'], 日速: ['Daily Motion', '日速'], 平均日速: ['Mean Motion', '平均日速'], 快慢: ['Pace', '遅速'],
	各星座上升时度: ['Rising Times of the Signs', '各サインの上昇時間'], 全日行星时: ['Planetary Hours of the Day', '一日のプラネタリーアワー'], 东出与西入: ['Oriental and Occidental', 'オリエンタルとオクシデンタル'], 次序: ['Order', '順序'], 星座相位: ['Aspects by Sign', 'サインによるアスペクト'], 广义时位相位: ['Aspects in Hours', '時角アスペクト'], '相差（时）': ['Difference (h)', '差（時）'], 危机日: ['Critical Days', 'クリティカル・デイ'], 受孕期: ['Fertile Moments', '受胎期'], 月行: ['Moon’s Travel', '月の移動'], 星座对应的身体部位: ['Body Parts by Sign', 'サインと身体部位'], '宫主：整宫制与分宫制': ['House Rulers: Whole-Sign and Quadrant', 'ハウス支配星：ホールサインと分割ハウス'], 整宫制: ['Whole-Sign', 'ホールサイン'], 分宫制: ['Quadrant Houses', '分割ハウス'], 宫头座: ['Cusp Sign', 'カスプのサイン'], 落宫: ['House', '在住ハウス'], 落座: ['Sign', '在住サイン'], 星座: ['Sign', 'サイン'], 细节口径: ['Detail Settings', '詳細の基準'], 昼: ['Day', '昼'], 夜: ['Night', '夜'],
	颈: ['neck', '首'], 喉: ['throat', '喉'], 胸: ['chest', '胸'], 胃: ['stomach', '胃'], 心: ['heart', '心臓'], 背: ['back', '背中'], 头: ['head', '頭'], 面: ['face', '顔'], 足: ['feet', '足'], 膝: ['knees', '膝'],
	脸: ['face', '顔'], 眼: ['eyes', '目'], 鼻: ['nose', '鼻'], 耳: ['ears', '耳'], 甲状腺: ['thyroid', '甲状腺'], 手臂: ['arms', '腕'], 肩: ['shoulders', '肩'], 肺: ['lungs', '肺'], 神经: ['nerves', '神経'], 气管: ['trachea', '気管'], 子宫: ['womb', '子宮'], 卵巢: ['ovaries', '卵巣'], 牙: ['teeth', '歯'],
	心脏: ['heart', '心臓'], 脊椎: ['spine', '脊椎'], 脊髓: ['spinal cord', '脊髄'], 小肠: ['small intestine', '小腸'], 胰: ['pancreas', '膵臓'], 脾: ['spleen', '脾臓'], 腹: ['abdomen', '腹'], 十二指肠: ['duodenum', '十二指腸'], 下背: ['lower back', '腰'], 肾: ['kidneys', '腎臓'], 静脉: ['veins', '静脈'], 生殖: ['reproductive organs', '生殖器'], 排泄: ['excretory organs', '排泄器'], 结肠: ['colon', '結腸'], 膀胱: ['bladder', '膀胱'], 摄护腺: ['prostate', '前立腺'],
	大腿: ['thighs', '太もも'], 臀: ['hips', '臀部'], 坐骨神经: ['sciatic nerve', '坐骨神経'], 肝: ['liver', '肝臓'], 动脉: ['arteries', '動脈'], 关节: ['joints', '関節'], 胆囊: ['gallbladder', '胆嚢'], 头发: ['hair', '髪'], 皮肤: ['skin', '皮膚'], 骨: ['bones', '骨'], 骨骼: ['bones', '骨格'], 小腿: ['calves', 'ふくらはぎ'], 踝: ['ankles', '足首'], 血液循环: ['circulation', '血液循環'], 神经系统: ['nervous system', '神経系'], 肌肉: ['muscles', '筋肉'], 生殖排泄: ['reproductive and excretory organs', '生殖器・排泄器'], 循环: ['circulation', '循環'], 脚: ['feet', '足'], 脚掌: ['soles of the feet', '足の裏'], 淋巴: ['lymphatic system', 'リンパ'],
	火象: ['Fire', '火'], 土象: ['Earth', '地'], 风象: ['Air', '風'], 水象: ['Water', '水'], '胆汁（热干）': ['choleric (hot, dry)', '胆汁質（熱・乾）'], '忧郁（冷干）': ['melancholic (cold, dry)', '黒胆汁質（冷・乾）'], '多血（热湿）': ['sanguine (hot, moist)', '多血質（熱・湿）'], '黏液（冷湿）': ['phlegmatic (cold, moist)', '粘液質（冷・湿）'],
	显赫计分: ['Eminence Score', '顕達の点数'], '五指标各 0-2 分(现代计分便于横向比较，非典籍原文权重)': ['five indicators, 0–2 each (a modern score for comparison, not weights from the classical texts)', '五つの指標に各0〜2点（比較のための現代的な採点で、古典の重みではない）'], 有利宫: ['favorable house', '有利なハウス'], 区分得体: ['sect in order', 'セクトが整う'],
	庙主: ['domicile lord', 'ドミサイル・ロード'], 界主: ['bound lord', 'バウンド・ロード'], 主宰主星: ['Master of the Predominator', '主宰星の主'], 主宰主星取法: ['Master Chosen By', '主の取り方'], 上升时度: ['Rising Times', '上昇時間'], 四柱日界: ['Day Boundary for the Pillars', '四柱の日界'],
	'斜升时度按闭式(ε≈23.44°)计，各座之和恒 360 时度，15 时度折 1 恒星小时': ['ascensional times computed in closed form (ε≈23.44°); the twelve signs sum to 360 time-degrees, 15 of which make one sidereal hour', '斜昇時間は閉じた式（ε≈23.44°）で計算。12サインの合計は常に360時度、15時度で1恒星時'],
	'医疗危机：6 宫 + 生命主受凶星硬相位 + 身体部位提示；非宿命论判断，仅供研究参考': ['medical crisis: 6th house, hard aspects from malefics to the hyleg, and body parts; not a fatalistic judgment, for research only', '健康の危機：第6ハウス、ハイレグへの凶星のハードアスペクト、身体部位による。宿命の断定ではなく研究用'],
	有情无情: ['Concord', '有情・無情'], 有情: ['concordant', '有情'], 无情: ['discordant', '無情'], 世俗纯粹: ['worldly', '世俗で純粋'], 玄纯粹: ['occult (8/12)', '玄で純粋（8・12）'], 玄谋世俗: ['occult serving the worldly', '玄が世俗をはかる'], 互换: ['house exchange', 'ハウス交換'],
	主宰循环: ['Rulership Loop', '支配の循環'], 终极: ['Final:', '最終：'], 环: ['Loop:', '環：'], 二体宫: ['double-bodied sign', '柔軟サイン'], 定宫: ['fixed sign', '不動サイン'], 转宫: ['cardinal sign', '活動サイン'], 野逸: ['feral', 'フェラル'],
	'心性（月）': ['Temper (Moon)', '気性（月）'], '智识（水）': ['Intellect (Mercury)', '知性（水星）'], '职业（月第一西没）': ['Vocation (first to set after the Moon)', '職業（月の次に沈む星）'], '行事（日第一西没）': ['Conduct (first to set after the Sun)', '行い（太陽の次に沈む星）'],
	'昼生，非八杀朝天': ['day birth, not the great-nobility pattern', '昼生まれ、八殺朝天ではない'], '夜生，八杀朝天大贵': ['night birth, great-nobility pattern', '夜生まれ、八殺朝天の大貴'], 孤月独明: ['Lone Moon', '孤月独明'], '是（夜生·唯月在地平上）': ['yes (night birth, only the Moon above the horizon)', 'あり（夜生まれ、月だけが地平線上）'],
	气质与分布: ['Temperament and Distribution', '気質と分布'], 希腊化主星: ['Hellenistic Ruler', 'ヘレニズム占星術の支配星'], 平: ['neutral', '中立'], 吉: ['benefic', '吉'], 凶: ['malefic', '凶'],
	模式: ['Modes', 'モダリティ'], 本位: ['Cardinal', '活動'], 固定: ['Fixed', '不動'], 变动: ['Mutable', '柔軟'],
	宗派: ['Sect', 'セクト'], '昼生以太阳、木星、土星为同宗，夜生以月亮、金星、火星为同宗。': ['By day the Sun, Jupiter and Saturn are of the sect; by night the Moon, Venus and Mars.', '昼生まれは太陽・木星・土星、夜生まれは月・金星・火星が同セクト。'],
	'甲星落在乙星有尊贵的位置，乙星接纳甲星。': ['A planet placed where another has dignity is received by that other planet.', 'ある天体が別の天体の品位の場所にあるとき、後者が前者を受け入れる。'],
	'同一相位里黄道次序在前的一方居上，合相与对冲不分上下。宰制：居上一方正在对方起算的第十座。': ['In an aspect, the planet earlier in the zodiac is superior; conjunctions and oppositions have no superior. Overcoming: the superior planet stands in the tenth sign from the other.', 'アスペクトでは黄道上で先行する側が優位。合とオポジションに優劣はない。制する：優位の星が相手から数えて第10のサインにある。'],
	'两星分居一宫的前后两宫。围攻：两星的星体或光线夹住同一颗星。': ['Two planets occupy the houses on either side of a house. Besieged: the bodies or rays of two planets close in on one planet.', '二つの天体があるハウスの前後にある。包囲：二つの天体の本体または光線が一つの天体を挟む。'],
	'按整宫制取：自上升所在星座起，一座一宫。星体所在的宫按本盘宫制。': ['Rulers follow whole signs, one sign per house from the rising sign. A planet’s house follows this chart’s house system.', '支配星は上昇サインから一サイン一ハウスのホールサインによる。天体の在住ハウスは本チャートのハウス方式による。'],
	误差: ['Orb', 'オーブ'], '离正相位的度数，越小越紧。': ['Distance from the exact aspect; smaller is tighter.', '正確なアスペクトからの差。小さいほど緊密。'],
};
export const REPORT_TERMS = { common: COMMON, liureng: LIURENG, bazi: BAZI, astrochart: { ...NATAL_MORE, ...NATAL } };

// 八字「败中复成」里解救的一句:「癸(水)克制丁」「辛 被丙合去」
const rescueJa = (x)=>x.replace(/^(.)\((.)\)\s*克制(.)$/, '$1（$2）が$3を制し').replace(/^(.)\s*被(.)合去$/, '$1が$2に合去され');
// 带数字的句式:[匹配, 英文写法, 日文写法];t 译里面的一段
const HOUSE_EN = (s)=>s.replace(/(\d+)宫/g, 'house $1');
const HOUSE_JA = (s)=>s.replace(/(\d+)宫/g, '第$1ハウス');
const each = (s, sep, fn, out)=>s.split(sep).map((x)=>fn(x.trim())).join(out);
const ELEMENT = { 火: ['Fire', '火'], 土: ['Earth', '土'], 风: ['Air', '風'], 水: ['Water', '水'], 热: ['hot', '熱'], 冷: ['cold', '冷'], 干: ['dry', '乾'], 湿: ['wet', '湿'], 始: ['cardinal', '活動'], 固: ['fixed', '不動'], 变: ['mutable', '柔軟'], 东: ['east', '東'], 西: ['west', '西'], 地平上: ['above horizon', '地平線上'], 地平下: ['below horizon', '地平線下'] };
const counts = (s, i)=>s.split(/\s+/).map((x)=>{ const m = x.match(/^(地平上|地平下|\D)(\d+)$/); return m && ELEMENT[m[1]] ? `${ELEMENT[m[1]][i]} ${m[2]}` : x; }).join(i ? '、' : ', ');
const BODY1 = { 日: ['Sun', '太陽'], 月: ['Moon', '月'], 水: ['Mercury', '水星'], 金: ['Venus', '金星'], 火: ['Mars', '火星'], 木: ['Jupiter', '木星'], 土: ['Saturn', '土星'], 天: ['Uranus', '天王星'], 海: ['Neptune', '海王星'], 冥: ['Pluto', '冥王星'] };
const b1 = (c, i)=>(BODY1[c] ? BODY1[c][i] : c);
const Z = (c)=>`${c} ${pinyinOf(c)}`;
const ROOT = { 禄刃: ['Lu / Blade root', '禄刃'], 本气库: ['main-qi storage', '本気の庫'], 本气: ['main qi', '本気'], 长生: ['Birth stage', '長生'], 中气: ['middle qi', '中気'], 余气: ['residual qi', '余気'] };
const PILLAR_EN = { 年: 'year', 月: 'month', 日: 'day', 时: 'hour' };
const PILLAR_JA = { 年: '年', 月: '月', 日: '日', 时: '時' };
const WHO_EN = { 初传: 'Initial', 中传: 'Middle', 末传: 'Final', 干: 'Spirit over the Day Stem', 支: 'Spirit over the Day Branch', 行年: 'Spirit over the Moving Year', 本命: 'Spirit over the Birth Year' };
const WHO_JA = { 初传: '初伝', 中传: '中伝', 末传: '末伝', 干: '干上神', 支: '支上神', 行年: '行年上神', 本命: '本命上神' };
const GUARD = [/（(以身作盾|遥光)·护(.)侧·(强|弱)）/, (m)=>`(${m[1] === '遥光' ? 'by ray' : 'by body'}, screens ${b1(m[2], 0)}’s side, ${m[3] === '强' ? 'strong' : 'weak'})`, (m)=>`（${m[1] === '遥光' ? '光線' : '本体'}、${b1(m[2], 1)}側を守る、${m[3] === '强' ? '強' : '弱'}）`];
const SG = (v, t)=>{ const r = t(v); return /座$/.test(r) ? r : `${r}座`; };
const SANQI = {
	乙丙丁: ['for Yi-Bing-Ding the order hardly matters (Yi hour, Bing day and Ding year is even prized)', '乙丙丁は順逆を問わないらしい（乙時・丙日・丁年はかえって貴い）'],
	甲戊庚: ['prized in order; reversed, fortune comes slowly; scrambled, life is not long', '順を貴ぶ。逆なら福が遅く、乱れれば長寿でない'],
	辛壬癸: ['the “human” Three Wonders, which the source itself calls unfounded; Xin-Ren-Gui in a row is called San Tai', '人間の三奇。原書は根拠なしとする。辛壬癸の連珠は三台という'],
};
export const REPORT_PATTERNS = {
	common: [
		[/^(\S+) 纳 (\S+)$/, (m, t)=>`${t(m[1])} receives ${t(m[2])}`, (m, t)=>`${t(m[1])}が${t(m[2])}を受容`],
		[/^所携天干=([甲乙丙丁戊己庚辛壬癸])$/, (m)=>`its stem ${Z(m[1])}`, (m)=>`帯びる天干は${m[1]}`],
		[/^月建=([子丑寅卯辰巳午未申酉戌亥])$/, (m)=>`month branch ${Z(m[1])}`, (m)=>`月建は${m[1]}`],
		[/^月建序=(\d+)$/, (m)=>`month ${m[1]} counted from Yin`, (m)=>`月建は寅から数えて${m[1]}番目`],
		[/^(晚子时归次日|23 点换日)：(是|否)$/, (m)=>`${m[1] === '23 点换日' ? 'day changes at 23:00' : 'late Zi hour belongs to the next day'}: ${m[2] === '是' ? 'yes' : 'no'}`, (m)=>`${m[1] === '23 点换日' ? '23時で日替わり' : '夜子時は翌日扱い'}：${m[2] === '是' ? 'はい' : 'いいえ'}`],
	],
	liureng: [
		[/^三传(\S+?)尽入四课上神，事在目前$/, null, (m)=>`三伝${m[1]}がすべて四課の上神に入り、事は目前にある`],
		[/^日干\/日支在贵人之前：(.) \/ (.)$/, null, (m)=>`日干・日支が貴人の前にある：${m[1]}・${m[2]}`],
		[/^(初传|中传|末传)与(初传|中传|末传)比和$/, (m)=>`${WHO_EN[m[1]]} and ${WHO_EN[m[2]]} share an element`, (m)=>`${WHO_JA[m[1]]}と${WHO_JA[m[2]]}が比和`],
		[/^(干|支|行年|本命)上神空亡$/, (m)=>`${WHO_EN[m[1]]} Void`, (m)=>`${WHO_JA[m[1]]}空亡`],
		[/^太阴([子丑寅卯辰巳午未申酉戌亥])$/, (m)=>`Moon ${Z(m[1])}`, (m)=>`太陰${m[1]}`],
		[/^全局·([木火土金水])$/, (m, t)=>`all ${t(m[1])}`, (m)=>`全局：${m[1]}`],
		[/^第([一二三四])课([上下])$/, (m)=>`${{ 一: '1st', 二: '2nd', 三: '3rd', 四: '4th' }[m[1]]} ${m[2] === '上' ? 'upper' : 'lower'}`, (m)=>`第${m[1]}課の${m[2]}`],
	],
	bazi: [
		[/^败中复成：(.+?)；幸 (.+)，破而有救。?$/, null, (m, tr)=>`敗中の復成：${tr(m[1])}。幸い${m[2].split('、').map(rescueJa).join('、')}、破れても救いがある。`],
		[/^成格：相神(.)(?:本气藏支|透干\((.)\))得力，格局有成。?$/, null, (m)=>`成格：相神の${m[1]}が${m[2] ? `透干（${m[2]}）して` : '本気として地支に蔵され'}力を得、格局が成る。`],
		[/^(年月日|月日时)(...)（(乙丙丁|甲戊庚|辛壬癸)）(顺布|逆布|乱布)——.+$/, (m)=>`${m[1] === '年月日' ? 'year, month, day' : 'month, day, hour'}: ${m[2]} ${pinyinOf(m[2])}, ${{ 顺布: 'in order', 逆布: 'reversed', 乱布: 'scrambled' }[m[4]]}; ${SANQI[m[3]][0]}`, (m)=>`${m[1].replace('时', '時')}に${m[2]}、${{ 顺布: '順布', 逆布: '逆布', 乱布: '乱布' }[m[4]]}：${SANQI[m[3]][1]}`],
		[/^((?:[年月日时]支.\([^()]+\)、?)+)（\+(\d+)）$/, (m)=>`${m[1].split('、').map((x)=>{ const y = x.match(/^(.)支(.)\((.+)\)$/); return `${PILLAR_EN[y[1]]} branch ${Z(y[2])} (${(ROOT[y[3]] || [y[3]])[0]})`; }).join(', ')}; score ${m[2]}`, (m)=>`${m[1].split('、').map((x)=>{ const y = x.match(/^(.)支(.)\((.+)\)$/); return `${PILLAR_JA[y[1]]}支${y[2]}（${(ROOT[y[3]] || ['', y[3]])[1]}）`; }).join('、')}・得点${m[2]}`],
		[/^(.)(.)相刑（(.)(.)(.)三刑之二支）$/, (m)=>`${Z(m[1])} and ${Z(m[2])} punish each other (two of the three: ${Z(m[3])}, ${Z(m[4])}, ${Z(m[5])})`, (m)=>`${m[1]}${m[2]}の刑（${m[3]}${m[4]}${m[5]}三刑のうち二支）`],
		[/^(余气|中气|本气)(\d+)日$/, (m)=>`${{ 余气: 'residual', 中气: 'middle', 本气: 'main' }[m[1]]} qi, ${m[2]} days`, (m)=>`${{ 余气: '余気', 中气: '中気', 本气: '本気' }[m[1]]}${m[2]}日`],
		[/^(.)（岁首=(.+)）$/, (m, t)=>`${t(m[1])} (year starts at ${t(m[2])})`, (m, t)=>`${t(m[1])}（年の始まり：${t(m[2])}）`],
		[/^出生后约(\d+)年$/, (m)=>`about ${m[1]} year${m[1] === '1' ? '' : 's'} after birth`, (m)=>`出生後約${m[1]}年`],
		[/^出生后不足1年$/, ()=>'less than 1 year after birth', ()=>'出生後1年未満'],
		[/^出生后(\d+)年(?:(\d+)个月)?(?:(\d+)天)?$/, (m)=>`${m[1]} y ${m[2] || 0} m ${m[3] || 0} d after birth`, (m)=>`出生後${m[1]}年${m[2] || 0}か月${m[3] || 0}日`],
		[/^正?(.+格)（月令(.)·(.+)）$/, (m, t)=>`${t(m[0].split('（')[0])} (from the month branch, ${t(m[3])})`, (m, t)=>`${t(m[0].split('（')[0])}（月令・${t(m[3])}）`],
		[/^((?:[年月日时][干支].\(.\)、?)+)（(.+)）$/, (m)=>`${m[1].split('、').map((x)=>{ const y = x.match(/^([年月日时])([干支])(.)\((.)\)$/); return y ? `${{ 年: 'year', 月: 'month', 日: 'day', 时: 'hour' }[y[1]]} ${y[2] === '干' ? 'stem' : 'branch'} ${Z(y[3])} (${{ 印: 'Resource', 枭: 'Indirect Resource', 比: 'Friend', 劫: 'Rob Wealth' }[y[4]] || y[4]})` : x; }).join(', ')} (${m[2]})`, null],
		[/^(\d+(?:\.\d+)?%)$/, (m)=>m[1], (m)=>m[1]],
	],
	astrochart: [
		...NATAL_MORE_PATTERNS,
		[/^(自由光|核心|焦伤|日光束下)（距日([\d.]+)°）·(晨星初现|昏星初没)$/, (m, t)=>`${m[1] === '自由光' ? 'free of the beams' : t(m[1])} (${m[2]}° from the Sun), ${m[3] === '晨星初现' ? 'heliacal rising' : 'heliacal setting'}`, (m, t)=>`${m[1] === '自由光' ? 'ビーム外' : t(m[1])}（太陽から${m[2]}°）・${m[3] === '晨星初现' ? 'ヘリアカル・ライジング' : 'ヘリアカル・セッティング'}`],
		[/^出界\+([\d.]+)°(?:（(远行|回归)）)?$/, (m)=>`out of bounds by ${m[1]}°${m[2] ? (m[2] === '远行' ? ' (still moving away)' : ' (coming back)') : ''}`, (m)=>`アウト・オブ・バウンズ+${m[1]}°${m[2] ? (m[2] === '远行' ? '（離れていく）' : '（戻る）') : ''}`],
		[/^((?:[日月水金火木土天海冥]（(?:以身作盾|遥光)·护.侧·[强弱]），?)+)$/, (m)=>m[1].split('，').map((x)=>`${b1(x.charAt(0), 0)} ${GUARD[1](x.match(GUARD[0]))}`).join(', '), (m)=>m[1].split('，').map((x)=>`${b1(x.charAt(0), 1)}${GUARD[2](x.match(GUARD[0]))}`).join('、')],
		[/^上升 (\d+)°(..)(\d+)分；位于 (.+?) 界（第(\d+)宫）$/, (m, t)=>`Ascendant ${m[1]}°${m[3].padStart(2, '0')}′ ${t(m[2])}, bounds of ${t(m[4])}, house ${m[5]}`, (m, t)=>`アセンダント ${SG(m[2], t)} ${m[1]}°${m[3].padStart(2, '0')}′、${t(m[4])}のターム、第${m[5]}ハウス`],
		[/^第(\d+)旬(?:·星认定 (.+))?$/, (m, t)=>`decan ${m[1]}${m[2] ? `, identified with ${t(m[2])}` : ''}`, (m, t)=>`第${m[1]}デカン${m[2] ? `・同定：${t(m[2])}` : ''}`],
		[/^(火星|土星|木星|金星|水星|太阳|月亮)·(合|刑|冲)$/, (m, t)=>`${t(m[1])}, ${{ 合: 'conjunction', 刑: 'square', 冲: 'opposition' }[m[2]]}`, (m, t)=>`${t(m[1])}・${{ 合: 'コンジャンクション', 刑: 'スクエア', 冲: 'オポジション' }[m[2]]}`],
		[/^自由光（距日([\d.]+)°）$/, (m)=>`free of the beams (${m[1]}° from the Sun)`, (m)=>`ビーム外（太陽から${m[1]}°）`],
		[/^(核心|焦伤|日光束下)（距日([\d.]+)°）$/, (m, t)=>`${t(m[1])} (${m[2]}° from the Sun)`, (m, t)=>`${t(m[1])}（太陽から${m[2]}°）`],
		[/^((?:[热冷干湿]\d+\s*)+)$/, (m)=>counts(m[1].trim(), 0), (m)=>counts(m[1].trim(), 1)],
		[/^((?:[火土风水]\d+\s*)+)$/, (m)=>counts(m[1].trim(), 0), (m)=>counts(m[1].trim(), 1)],
		[/^((?:[始固变]\d+\s*)+)$/, (m)=>counts(m[1].trim(), 0), (m)=>counts(m[1].trim(), 1)],
		[/^((?:(?:东|西|地平上|地平下)\d+\s*)+)$/, (m)=>counts(m[1].trim(), 0), (m)=>counts(m[1].trim(), 1)],
		[/^盘主(（上升主）)? (\d+)宫((?:·角宫✓)?)((?:·尊贵✓)?)$/, (m)=>`chart ruler${m[1] ? ' (Ascendant ruler)' : ''} in house ${m[2]}${m[3] ? ', angular ✓' : ''}${m[4] ? ', dignified ✓' : ''}`, (m)=>`チャート支配星${m[1] ? '（上昇の支配星）' : ''}が第${m[2]}ハウス${m[3] ? '・アンギュラー✓' : ''}${m[4] ? '・ディグニティあり✓' : ''}`],
		[/^日(\d+)宫(✓?) \/ 月(\d+)宫(✓?)（.+）$/, (m)=>`Sun house ${m[1]}${m[2]} / Moon house ${m[3]}${m[4]} (useful houses, angles weighted, not besieged)`, (m)=>`太陽 第${m[1]}ハウス${m[2]} / 月 第${m[3]}ハウス${m[4]}（有用ハウス、アンギュラー加点、包囲なし）`],
		[/^福点(\d+)宫(✓?)\s*主星·(.+)$/, (m, t)=>`Fortune in house ${m[1]}${m[2]}; its ruler ${t(m[3]).toLowerCase()}`, (m, t)=>`フォーチュンが第${m[1]}ハウス${m[2]}、支配星は${t(m[3])}`],
		[/^(\S+?星|太阳|月亮) 护卫 (太阳|月亮)（([\d.]+)°）$/, (m, t)=>`${t(m[1])} attends the ${t(m[2])} (${m[3]}°)`, (m, t)=>`${t(m[1])}が${t(m[2])}を護衛（${m[3]}°）`],
		[/^福点(\d+)宫·(角宫|续宫|果宫)(✓?)\s*主星·(.+)$/, (m, t)=>`Fortune in house ${m[1]}, ${t(m[2]).toLowerCase()}${m[3]}; its ruler ${t(m[4]).toLowerCase()}`, (m, t)=>`フォーチュンが第${m[1]}ハウス・${t(m[2])}${m[3]}、支配星は${t(m[4])}`],
		[/^福点(\d+)宫(✓?) \/ 精神点(\d+)宫(✓?) \/ 根基点(\d+)宫(✓?) \/ 擢升点(\d+)宫(✓?)$/, (m)=>`Fortune house ${m[1]}${m[2]} / Spirit house ${m[3]}${m[4]} / Basis house ${m[5]}${m[6]} / Exaltation house ${m[7]}${m[8]}`, (m)=>`フォーチュン 第${m[1]}ハウス${m[2]} / スピリット 第${m[3]}ハウス${m[4]} / 根基 第${m[5]}ハウス${m[6]} / 高揚 第${m[7]}ハウス${m[8]}`],
		[/^六宫(..)；六宫主 (.+)$/, (m, t)=>`house 6 in ${t(m[1])}; its ruler ${t(m[2])}`, (m, t)=>`第6ハウス ${SG(m[1], t)}、支配星 ${t(m[2])}`],
		[/^经(.+?)；(.+?)；限 (.+?)；基础([\d.]+)年$/, (m, t)=>`by ${t(m[1]).toLowerCase()}; ${t(m[2])}; ${{ 大限: 'greater', 中限: 'middle', 小限: 'lesser' }[m[3]] || t(m[3])} years; base ${m[4]} years`, (m, t)=>`${t(m[1])}による；${t(m[2])}；${{ 大限: '大年', 中限: '中年', 小限: '小年' }[m[3]] || t(m[3])}；基礎${m[4]}年`],
		[/^占控星 (.+?)；家主星 (.+?)；盘主星 (.+?)（家主=盘主，格局相合）$/, (m, t)=>`Predominator ${t(m[1])}; Master of the House ${t(m[2])}; Lord of the Chart ${t(m[3])} (the same planet: they agree)`, (m, t)=>`プレドミネーター ${t(m[1])}；オイコデスポテス ${t(m[2])}；チャートの主 ${t(m[3])}（両者一致）`],
		[/^占控星 (.+?)；家主星 (.+?)；盘主星 (.+?)$/, (m, t)=>`Predominator ${t(m[1])}; Master of the House ${t(m[2])}; Lord of the Chart ${t(m[3])}`, (m, t)=>`プレドミネーター ${t(m[1])}；オイコデスポテス ${t(m[2])}；チャートの主 ${t(m[3])}`],
		[/^龙(截|首|尾)? ?(.)（(..)·(\d+)宫·主([\d/]+)宫）$/, (m, t)=>`the nodes cut ${b1(m[2], 0)} (${t(m[3])}, house ${m[4]}, rules ${m[5]})`, (m, t)=>`ノードが${b1(m[2], 1)}を遮る（${SG(m[3], t)}、第${m[4]}ハウス、支配 ${m[5]}）`],
		[/^(\S+?)(?:与(\S+?)(互容|同在主宰环|合相|成映点)|接纳(\S+?))（([\d·]+)）$/, (m, t)=>`${t(m[1])} ${m[4] ? 'receives' : { 互容: 'in mutual reception with', 同在主宰环: 'in a rulership loop with', 合相: 'conjunct', 成映点: 'in antiscion with' }[m[3]]} ${t(m[2] || m[4])} (${m[5]})`, (m, t)=>(m[4] ? `${t(m[1])}が${t(m[4])}を受ける（${m[5]}）` : `${t(m[1])}と${t(m[2])}が${{ 互容: 'ミューチュアル・レセプション', 同在主宰环: '同じ支配の環', 合相: 'コンジャンクション', 成映点: 'アンティシア' }[m[3]]}（${m[5]}）`)],
		[/^龙截 (.)(.)（两星联结）$/, (m)=>`the nodes cut off ${b1(m[1], 0)} and ${b1(m[2], 0)} (a linked pair)`, (m)=>`ノードが${b1(m[1], 1)}と${b1(m[2], 1)}を分ける（二星の連結）`],
		[/^区间光体受 (\d+) 星随侍（盘面派生）$/, (m)=>`the sect light is attended by ${m[1]} planet${m[1] === '1' ? '' : 's'} (derived from the chart)`, (m)=>`セクトの光体に${m[1]}つの天体が随侍（盤から算出）`],
		[/^龙拥（七星聚一侧（(昼|夜)限））$/, (m)=>`all seven planets on one side of the nodes (${m[1] === '昼' ? 'day' : 'night'} chart)`, (m)=>`七天体がノードの片側に集まる（${m[1] === '昼' ? '昼' : '夜'}）`],
		[/^(非强吉|强吉)·(..)(?:·([^·]{1,2}))?·照耀(\d+)星(?:（(.+?)）)?$/, (m, t)=>`${m[1] === '强吉' ? 'strongly benefic' : 'not strongly benefic'}; ${t(m[2])}${m[3] ? ` (${t(m[3])})` : ''}; aspects ${m[4]} planet${m[4] === '1' ? '' : 's'}${m[5] ? ` (${each(m[5], '、', (x)=>b1(x, 0), ', ')})` : ''}`, (m, t)=>`${m[1] === '强吉' ? '強い吉' : '強い吉ではない'}・${SG(m[2], t)}${m[3] ? `（${t(m[3])}）` : ''}・${m[4]}天体を照らす${m[5] ? `（${each(m[5], '、', (x)=>b1(x, 1), '、')}）` : ''}`],
		[/^埃及名 (.+?) \/ 科普特-希腊名 (.+?) \/ 赫尔墨斯名 (.+?)；面主(.)$/, (m)=>`Egyptian ${m[1]} / Coptic-Greek ${m[2]} / Hermetic ${m[3]}; face lord ${b1(m[4], 0)}`, (m)=>`エジプト名 ${m[1]} / コプト・ギリシア名 ${m[2]} / ヘルメス名 ${m[3]}；フェイスの支配星 ${b1(m[4], 1)}`],
		[/^(权杖|圣杯|星币|宝剑)(\d+)\(.\)「\S+ (.+?)」——(.+)$/, (m)=>`${m[2]} of ${{ 权杖: 'Wands', 圣杯: 'Cups', 星币: 'Pentacles', 宝剑: 'Swords' }[m[1]]} “${m[3]}”`, (m)=>`${{ 权杖: 'ワンド', 圣杯: 'カップ', 星币: 'ペンタクル', 宝剑: 'ソード' }[m[1]]}の${m[2]}「${m[3]}」`],
		[/^秘名 (.+?)；身体部位 (.+?)；主管疾病 (.+?)$/, (m, t)=>`secret name ${m[1]}; body: ${each(m[2].replace(/\(.*$/, ''), '/', t, ', ')}; ailments of the same parts (inferred by melothesia)`, (m, t)=>`秘名 ${m[1]}；身体：${each(m[2].replace(/\(.*$/, ''), '/', t, '・')}；同部位の病（メロテシアからの推定）`],
		[/^(-?\d+) 年 (泛滥季|出苗季|生长季|收获季|夏季)第 (\d+) 月\((.+?)\) (\d+) 日\(锚点：公元 (\d+) 年重合点\)·第(\d+)旬列$/, (m)=>`year ${m[1]}, ${{ 泛滥季: 'Inundation', 出苗季: 'Emergence', 生长季: 'Emergence', 收获季: 'Harvest', 夏季: 'Harvest' }[m[2]]} month ${m[3]} (${m[4]}), day ${m[5]}; anchored at 139 CE; decan ${m[7]}`, (m)=>`${m[1]}年 ${{ 泛滥季: '氾濫季', 出苗季: '播種季', 生长季: '播種季', 收获季: '収穫季', 夏季: '収穫季' }[m[2]]}第${m[3]}月（${m[4]}）${m[5]}日；基点：西暦${m[6]}年；第${m[7]}デカン`],
		[/^距锚点 ([\d.]+) 年，周期内位置 ([\d.]+)\/1460 年\((.+?)\)；民用历较锚点已漂 ([\d.]+) 日$/, (m)=>`${m[1]} years from the anchor; ${m[2]} of 1460 years into the cycle (${m[3]}); the civil calendar has drifted ${m[4]} days`, (m)=>`基点から${m[1]}年、周期の${m[2]}/1460年（${m[3]}）、民用暦のずれ ${m[4]}日`],
		[/^(..)至(..)上升时度 (.+)$/, (m, t)=>`${t(m[1])} to ${t(m[2])} rise in ${m[3]} time-degrees`, (m, t)=>`${SG(m[1], t)}から${SG(m[2], t)}の上昇時間 ${m[3]}`],
		[/^([上下])([前后]) (\d+) 肘 (\d+) 指$/, (m)=>`${m[1] === '上' ? 'above' : 'below'}, ${m[2] === '前' ? 'in front' : 'behind'}: ${m[3]} cubits ${m[4]} fingers`, (m)=>`${m[1]}${m[2] === '前' ? '前' : '後'} ${m[3]}キュービット${m[4]}指`],
		[/^七政范式位：(.+)$/, (m, t)=>`Planets in the Thema Mundi: ${m[1].split(/\s+/).map((x)=>{ const y = x.match(/^(.)(..)(\d+°)$/); return y ? `${b1(y[1], 0)} ${y[3]} ${t(y[2])}` : x; }).join(', ')}`, (m, t)=>`テーマ・ムンディの配置：${m[1].split(/\s+/).map((x)=>{ const y = x.match(/^(.)(..)(\d+°)$/); return y ? `${b1(y[1], 1)} ${t(y[2])}${y[3]}` : x; }).join('、')}`],
		[/^(\d+)宫·(.+)$/, (m, t)=>`${HOUSE_EN(`${m[1]}宫`)}, ${t(m[2])}`, (m, t)=>`${HOUSE_JA(`${m[1]}宫`)}・${t(m[2])}`],
	],
};

// 取一门技法的译法:先技法自己的词,再通用词,再句式;都没有 → null(交给全站翻译)
export function reportTerm(key, lang, text, tr){
	const i = lang === 'en' ? 0 : (lang === 'ja' ? 1 : -1);
	if(i < 0){ return null; }
	const hit = lookTerm(key, i, text, tr);
	// 快照入口把度号统一成「˚」,词表与句式里写的是「°」
	return hit === null && text.indexOf('˚') >= 0 ? lookTerm(key, i, text.replace(/˚/g, '°'), tr) : hit;
}
function lookTerm(key, i, text, tr){
	const p = profileOf(key) || {};
	const own = REPORT_TERMS[key] || PAGE_TERMS[key] || p.terms || {};
	const hit = Object.prototype.hasOwnProperty.call(own, text) ? own[text] : (Object.prototype.hasOwnProperty.call(COMMON, text) ? COMMON[text] : null);
	if(hit){ return hit[i]; }
	const pats = (REPORT_PATTERNS[key] || p.patterns || []).concat(REPORT_PATTERNS.common);
	for(let n = 0; n < pats.length; n += 1){
		const m = text.match(pats[n][0]);
		const fn = pats[n][i + 1];
		if(m && fn){ return fn(m, tr); }
	}
	return null;
}
