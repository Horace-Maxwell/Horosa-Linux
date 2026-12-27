import { pinyinOf } from '../ganzhi';

// 六爻报告的译法:只收全站没有、或在这里另有说法的词。中文 → [英文, 日文];带数、带爻位的句式写在 PATTERNS。
const TRI_EN = { 乾: 'Qian', 兑: 'Dui', 离: 'Li', 震: 'Zhen', 巽: 'Xun', 坎: 'Kan', 艮: 'Gen', 坤: 'Kun' };
const TRI_JA = { 兑: '兌', 离: '離' };
const te = (c)=>TRI_EN[c] || c;
const tj = (c)=>TRI_JA[c] || c;
const POS_EN = { 初: 1, 二: 2, 三: 3, 四: 4, 五: 5, 上: 6 };
const EL_EN = { 木: 'Wood', 火: 'Fire', 土: 'Earth', 金: 'Metal', 水: 'Water' };

export const SIXYAO_TERMS = {
	六爻: ['Liu Yao (Six Lines)', '断易（六爻）'], '#装卦': ['The Six Lines', '六爻の配当'], '#用神与世应': ['Useful God, Shi and Ying', '用神と世応'], '#卦辞与动爻爻辞': ['Judgment and Moving Lines', '卦辞と動爻の爻辞'], '#卦辞': ['Judgment', '卦辞'],
	'#断诀': ['Rules That Apply', '断訣'], '#变爻作用他爻': ['Changed Lines Acting on Others', '変爻が他の爻に及ぼす作用'], '#天时诸家': ['Weather, by Author', '天時・諸家の説'], '#互、伏、综、错': ['Nuclear, Hidden, Inverted and Opposite', '互卦・伏神・綜卦・錯卦'],
	'#月令神煞': ['Monthly Shen Sha', '月令の神殺'], '#古法': ['Older Methods', '古法'], '#占例与断语': ['Precedent and Sayings', '占例と断語'], '#参考诀': ['Reference Rules', '参考の訣'], '#卦爻辞全文': ['Full Texts', '卦辞・爻辞の全文'],
	'#六亲持世与发动': ['Six Relations: Holding Shi, Moving', '六親の持世と発動'], '#六神发动': ['Six Spirits Moving', '六獣の発動'], '#爻位象': ['What Each Line Stands For', '爻位の象'], '#占类取用': ['Useful God by Question', '占類ごとの用神'],
	本卦: ['Hexagram', '本卦'], 变卦: ['Changed Hexagram', '之卦'], 伏神卦: ['Hidden Spirits', '伏神卦'], 本宫首卦: ['Palace Hexagram', '本宮の首卦'], 无动爻: ['none (no moving line)', '動爻なし'],
	'财在卦旺而不动、近世': ['Wealth on the hexagram, strong and still, near the Shi line', '財が卦にあって旺で動かず、世爻に近い'],
	日空: ['Day Void', '日の空亡'], 月空: ['Month Void', '月の空亡'], 流派: ['School', '流派'], 性别: ['Sex of Querent', '性別'],
	纳甲: ['Stem and Branch', '納甲'], 变卦纳甲: ['Changed Line', '之卦の納甲'], 变化: ['Change', '変化'], 变爻: ['Changed Line', '変爻'], 作用: ['Acts On', '作用'],
	旺衰: ['Strength', '旺衰'], 月建作用: ['From Month', '月建の作用'], 日辰作用: ['From Day', '日辰の作用'], 状态: ['State', '状態'],
	旺: ['Prosperous', '旺'], 相: ['Strong', '相'], 休: ['Resting', '休'], 囚: ['Confined', '囚'], 死: ['Dead', '死'], 平: ['Neutral', '平'],
	养: ['Yang (Nurture)', '養'], 衰: ['Shuai (Decline)', '衰'], 病: ['Bing (Sickness)', '病'], 墓: ['Tomb', '墓'], 绝: ['Jue (Extinction)', '絶'],
	合: ['Combination', '合'], 刑: ['Punishment', '刑'], 冲: ['Clash', '冲'], 克: ['Controls', '剋'], 生: ['Generates', '生'], 德: ['Virtue', '徳'], 空: ['Void', '空'], 受克: ['Controlled', '剋される'], 得生: ['Generated', '生じられる'], 泄气: ['Drained', '洩気'],
	年: ['Year', '年'], 月: ['Month', '月'], 日: ['Day', '日'], 时: ['Hour', '時'], 胎: ['Conception', '胎'], 没: ['Sunk', '没'], 废: ['Abandoned', '廃'],
	乾卦: ['Qian', '乾'], 兑卦: ['Dui', '兌'], 离卦: ['Li', '離'], 震卦: ['Zhen', '震'], 巽卦: ['Xun', '巽'], 坎卦: ['Kan', '坎'], 艮卦: ['Gen', '艮'], 坤卦: ['Kun', '坤'],
	动: ['moving', '動'], 有动爻: ['with a moving line', '動爻あり'], 不上卦: ['not on the hexagram', '卦に現れない'], 伏于: ['hidden under', '伏する爻は'], 手选用神: ['Useful God chosen by hand', '用神は手動選択'], 上卦: ['on the hexagram', '卦に現れる'],
	占测: ['Question', '占う事'], 世应: ['Shi / Ying', '世応'], 世: ['Shi', '世'], 应: ['Ying', '応'], 世爻: ['Shi Line', '世爻'], 应爻: ['Ying Line', '応爻'], 世身: ['Shi Body', '世身'], 卦: ['Trigram', '卦'], 忌神: ['Adverse Spirit', '忌神'], 原神: ['Source Spirit', '原神'], 仇神: ['Enemy Spirit', '仇神'],
	卦象: ['Clash or Harmony', '卦の冲合'], 成例: ['Classic Case', '定例'], 岁月日: ['Year, Month, Day', '歳・月・日'], 阴居阳下: ['a yin line beneath a yang line', '陰爻が陽爻の下にある'], 月建余气助之: ['helped by the month’s residual qi', '月建の余気が助ける'],
	'金锁八要素（世爻）': ['Eight Factors at the Shi Line', '金鎖八要素（世爻）'], 八项皆平: ['none of the eight apply', '八項目とも平'], 世爻量化: ['Shi Line Score', '世爻の評点'], 用神量化: ['Useful God Score', '用神の評点'], 伏难出: ['cannot come out', '伏神は出にくい'], 杀墓: ['Killing Tomb', '殺墓'], 随鬼入墓: ['Following the Officer into the Tomb', '随鬼入墓'], 发动相生: ['moving to its aid', 'が動いて生ず'], 得: ['with', ''],
	被日辰冲: ['clashed by the day', '日辰に冲される'], 被日辰害: ['harmed by the day', '日辰に害される'], 害: ['Harm', '害'],
	应于: ['Comes on', '応ずる時'], 看: ['Count by', '単位'],
	卦辞: ['Judgment', '卦辞'], 彖: ['Commentary', '彖伝'], 大象: ['Image', '大象'], 小象: ['Line Image', '小象'], 变卦卦辞: ['Changed Hexagram: Judgment', '之卦の卦辞'],
	持世: ['Holding Shi', '持世'], 发动: ['Moving', '発動'], 发动主: ['When Moving', '発動の意味'], 身: ['Body', '身体'], 宅: ['House', '家宅'], 占类: ['Question', '占類'], 吉: ['Favorable', '吉'], 凶: ['Unfavorable', '凶'],
	历史占例: ['Historical Precedent', '歴史上の占例'], 十六变: ['Sixteen Changes', '十六変'], 三限: ['Three Periods', '三限'], 过去未来: ['Past or Future', '過去・未来'], 过去: ['past', '過去'], 当位: ['present', '当位'], 未来: ['future', '未来'], 内卦气: ['Lower Trigram Qi', '内卦の気'],
	内卦: ['lower trigram', '内卦'], 外卦: ['upper trigram', '外卦'], 得度: ['in measure', '度を得る'], '阴阳反度(主退损)': ['yin and yang reversed: loss', '陰陽が反す（退損）'],
	年建: ['Year', '年建'], 日建: ['Day', '日建'], 时建: ['Hour', '時建'], 天符: ['Heaven Talisman', '天符'], 直符: ['Duty Talisman', '直符'], 传符: ['Relay Talisman', '伝符'], 时符: ['Hour Talisman', '時符'],
	通则: ['General Rule', '通則'], 动爻爻辞: ['Moving Line Text', '動爻の爻辞'], 体用之党: ['Allies', '体用の党'], 变象: ['Image of the Change', '変象'], 日子: ['Day', '日'], 中间有阻: ['Blocked Midway', '途中の障り'],
	'各家自成体系，彼此有冲突，不可合成一个结论。': ['Each author has a separate system and they contradict one another; do not merge them into one verdict.', '諸家はそれぞれ独立した体系で互いに食い違う。ひとつの結論にまとめてはならない。'],
	'财动生鬼克世(身)，凶': ['Wealth moves, feeds the Officer and attacks Shi (the self): bad', '妻財が動いて官鬼を生じ、世（身）を剋す。凶'],
	'月建、日辰作用': ['From Month, From Day', '月建・日辰の作用'], '世应之间的爻，看中介、媒人、第三方。': ['The lines between Shi and Ying: go-betweens, matchmakers, third parties.', '世と応の間の爻。仲介・仲人・第三者を見る。'], '世是问卦的人，应是对方或所问的事。': ['Shi is the person asking; Ying is the other party or the matter asked about.', '世は占う本人、応は相手または占う事柄。'],
	'问天时不分体用，不按体用推日子。': ['Questions about the weather do not use Ti and Yong, so no day is derived from them.', '天時を占うときは体用を分けず、体用から日を推さない。'],
	'占卜当月、当日的地支对这一爻的作用；「平」是没有生克冲合。': ['What the branch of the month or day of casting does to the line. “Neutral” means none of the relations applies.', '占った月・日の地支がその爻に及ぼす作用。「平」は生剋冲合のいずれもないこと。'],
	'以月令五行为准：旺＞相＞休＞囚＞死。': ['Judged by the element of the month: Prosperous > Strong > Resting > Confined > Dead.', '月令の五行による：旺＞相＞休＞囚＞死。'],
	'旬空、月破、入墓、暗动，以及该爻五行在日支的十二长生。': ['Void, Month Breaker, In Tomb, Hidden Movement, and the line element’s life stage at the day branch.', '旬空・月破・入墓・暗動、およびその爻の五行が日支でとる十二運。'],
	'世应比和': ['Shi and Ying Are the Same Element', '世応比和'], 比和: ['Same Element', '比和'],
	// 古籍断语与梅花的生体、克体诸条:外文读者看译文
	'乾卦生体，则主公门中有喜益，或功名上有喜，或因官有财，或问讼得理，或有金宝之利，或有老人进财，或尊长惠送，或有官贵之喜。': ['Qian generates Ti: gain at a government office, joy in rank and name, money through an official, a lawsuit won, profit in gold and jewels, wealth from an old man, a gift from an elder, or favor from a person of rank.', '乾卦が体を生ずる：役所のことで利益と喜びがある。功名の喜び、官による財、訴訟で理を得ること、金や宝の利、老人からの財、目上からの贈り物、官貴の喜びなど。'],
	'兑卦生体，有西方之财，或喜悦事，或有食物金玉货利之源，或商音之人，或带口之人欣逢，或主宾之乐，或朋友讲习之事。': ['Dui generates Ti: wealth from the west, a happy event, a source of food, gold, jade or goods; someone whose name has the metal sound or the character for mouth arrives gladly; pleasure between host and guest, or friends studying together.', '兌卦が体を生ずる：西方の財、喜び事、食べ物・金玉・貨利のもと。商音の人や口の字を持つ人が喜んで訪れる。主客の楽しみ、友と学び合うこともある。'],
	'离卦生体，主有南方之财，或有文书之喜，或有炉冶场之利，或因火姓人而得财。': ['Li generates Ti: wealth from the south, good news in documents, profit from furnaces and foundries, or money through someone with a fire surname.', '離卦が体を生ずる：南方の財、文書の喜び、炉や鋳物の場の利、火の姓の人による財。'],
	'震卦生体，则主山林之益，或因山林得财，或进东方之财，或因动中有喜，或有木货交易之利，或因草木姓氏人称心。': ['Zhen generates Ti: gain from mountains and forests, money made through woodland, wealth from the east, joy that comes through movement, profit from trade in timber, or satisfaction through someone with a grass or wood surname.', '震卦が体を生ずる：山林の益、山林による財、東方からの財、動く中での喜び、木材取引の利、草木の姓の人によって意にかなうこと。'],
	'巽卦生体，亦主山林之益，或因山林得财，或于东南得财，或因草木姓人而进利，或以茶果得利，或有茶果菜蔬之喜。': ['Xun generates Ti: also gain from mountains and forests, money made through woodland or in the southeast, profit through someone with a grass or wood surname, gain from tea and fruit, or a welcome gift of tea, fruit or vegetables.', '巽卦が体を生ずる：これも山林の益、山林による財、東南での財、草木の姓の人による利、茶や果物の利、茶・果物・野菜を贈られる喜び。'],
	'坎卦生体，有北方之喜，或受北方之财，或水边人进利，或因点水人称心，或有因鱼盐酒货文书交易之利，或有馈送鱼盐酒之喜。': ['Kan generates Ti: joy from the north, wealth from the north, profit through people by the water, satisfaction through someone with a water surname, profit from trade in fish, salt, wine or documents, or a welcome gift of fish, salt or wine.', '坎卦が体を生ずる：北方の喜びと財、水辺の人による利、さんずいの姓の人によって意にかなうこと、魚・塩・酒・文書の取引の利、魚・塩・酒を贈られる喜び。'],
	'艮卦生体，有东北方之财，或山田之喜，或因山林田土获财，或得宫音带土人之财。物当安稳，事有终始。': ['Gen generates Ti: wealth from the northeast, joy in hill land, money through forests and fields, or wealth from someone whose name has the gong sound or the character for earth. Things are settled, and matters have both a beginning and an end.', '艮卦が体を生ずる：東北方の財、山の田の喜び、山林や田土による財、宮音または土の字を持つ人の財。物は安らかに落ち着き、事には始めと終わりがある。'],
	'坤卦生体，主有田土之喜，或有田土进财，或得乡人之益，或得阴人之利，或有果谷之利，或有布帛之喜。': ['Kun generates Ti: joy in land and fields, wealth from land, benefit from local people, gain through a woman, profit in fruit and grain, or the pleasure of cloth and silk.', '坤卦が体を生ずる：田土の喜び、田土による財、郷里の人からの益、女性からの利、果物や穀物の利、布や絹の喜び。'],
	'乾卦克体，主有公事之忧，或门户之忧，或有财宝之失，或于金谷有损，或有怒于尊长，或得罪于贵人。': ['Qian controls Ti: worry over public affairs or one’s household, loss of treasure, damage to gold and grain, anger from an elder, or offense given to a person of rank.', '乾卦が体を剋す：公事の憂い、家門の憂い、財宝を失うこと、金や穀物の損、目上の怒りを買うこと、貴人の機嫌を損ねること。'],
	'兑卦克体，不利西方，主口舌事之纷争。或带口人侵欺，或有毁折之患，或因饮食而生忧。': ['Dui controls Ti: the west is unfavorable; disputes and quarrels; cheating by someone whose name has the character for mouth; harm by breakage; or worry arising from food and drink.', '兌卦が体を剋す：西方に利がなく、口舌の争いがある。口の字を持つ人の欺き、物が壊れる患い、飲食から生ずる憂い。'],
	'离卦克体，主文书之忧，或失火之惊，或有南方之忧，或火人相害。': ['Li controls Ti: worry over documents, alarm from fire, trouble from the south, or harm from people of fire.', '離卦が体を剋す：文書の憂い、失火の驚き、南方の憂い、または火に属する人に害される。'],
	'震卦克体，主有虚惊，常多恐惧，或身心不能安静，或家宅见妖灾，或草木姓氏之人相侵，或于山林有所失。': ['Zhen controls Ti: false alarms and frequent fear, no rest for body or mind, strange happenings at home, attacks by someone with a grass or wood surname, or a loss in mountains and forests.', '震卦が体を剋す：空騒ぎと恐れが多く、心身が落ち着かない。家に怪しいことが起こり、草木の姓の人に侵され、山林で失うものがある。'],
	'巽卦克体，亦有草木姓人相害，或于山林上生忧。谋事，乃东南方之人；处家，忌阴人小口之厄。': ['Xun controls Ti: again harm from someone with a grass or wood surname, or worry arising in mountains and forests. In plans it is a person from the southeast; at home, beware of trouble to women and children.', '巽卦が体を剋す：これも草木の姓の人に害され、山林で憂いを生ずる。謀り事では東南方の人、家では女性と子供の災いに気をつける。'],
	'坎卦克体，主有险陷之事，或寇盗之忧，或失意于水边人，或生灾于酒后，或点水人相害，或北方人见殃。': ['Kan controls Ti: peril and pitfalls, worry over thieves, disappointment with people by the water, trouble after drinking, harm from someone with a water surname, or misfortune through a person from the north.', '坎卦が体を剋す：険しく陥る事、盗賊の憂い、水辺の人に失望すること、酒の後の災い、さんずいの姓の人からの害、北方の人による災い。'],
	'艮卦克体，诸事多违，百谋中阻。或有山林田土之失，或带土人相侵，防东北方之祸害，或忧坟墓不当。': ['Gen controls Ti: most things go wrong and plans stall halfway; loss of woods or fields, attacks by someone whose name has the character for earth, harm from the northeast, or worry over a badly placed grave.', '艮卦が体を剋す：諸事はくい違い、計画は途中で止まる。山林や田土を失う、土の字を持つ人に侵される、東北方の災いを防ぐ、墳墓の具合が悪い憂い。'],
	'坤卦克体，主有田土之忧，或于田土有损，或有阴人之侵，或有小人之害，或失布帛之财，或丧谷粟之利。': ['Kun controls Ti: worry over land and fields, damage to land, harm from a woman or a petty person, loss of cloth and silk, or loss of the profit in grain.', '坤卦が体を剋す：田土の憂いと損、女性による侵害、小人の害、布や絹の財を失う、穀物の利を失う。'],
	'易卦不妄成，神爻岂乱发。': ['A hexagram does not form at random; how could its lines move without cause?', '易卦は妄りに成らず、神爻もまた故なく動かない。'],
	'（卦有六爻，爻配六亲，六亲分占，各自为用。世爻为自己，应爻为他人，用神为测事之用。神鬼是指阴阳二气之变化，各爻都有一神所主。预测时，卦随事成，爻随事发。）': ['(A hexagram has six lines, each matched to one of the Six Relations, and each relation serves its own purpose. The Shi line is oneself, the Ying line is the other party, and the Useful God stands for the matter asked. Spirits here means the changes of yin and yang; every line is ruled by one. In a reading, the hexagram forms with the matter and the lines move with it.)', '（卦には六爻があり、爻に六親を配し、それぞれに役割がある。世爻は自分、応爻は相手、用神は占う事柄を表す。神鬼とは陰陽二気の変化のことで、どの爻にも主る神がいる。占うとき、卦は事に随って成り、爻は事に随って動く。）'],
	'（卦有六爻，爻配六亲，六亲分占，各自为用。世爻为自己，应爻为他人，用神为测事之用。神鬼是指阴阳二气之变化，各爻都有一神所主。）': ['(A hexagram has six lines, each matched to one of the Six Relations, and each relation serves its own purpose. The Shi line is oneself, the Ying line is the other party, and the Useful God stands for the matter asked. Spirits here means the changes of yin and yang; every line is ruled by one.)', '（卦には六爻があり、爻に六親を配し、それぞれに役割がある。世爻は自分、応爻は相手、用神は占う事柄を表す。神鬼とは陰陽二気の変化のことで、どの爻にも主る神がいる。）'],
	'祷神祈福要官爻。更宜生旺合相交。若无鬼爻神不在。虚劳拜恳口叨叨。发迹父母祀上圣。': ['Praying to the gods needs the Officer line, best when growing or prosperous and in combination. Without an Officer the god is absent, and the prayers are words wasted. If Parents moves, make offerings to the high gods.', '神に祈り福を求めるには官爻が要る。生旺で合に逢えばなおよい。鬼爻がなければ神は居らず、いくら拝んでもむだである。父母が動けば上位の神を祀る。'],
	'如变列位小神遭。及忌身爻尅官鬼。阴间嗔责不从依。若得子孙同喜助。禳灾求福应无违。': ['If it changes, the lesser gods are met with. Avoid the body line controlling the Officer: the spirits are angered and do not consent. With Offspring helping, averting disaster and asking for blessing will be granted.', '変ずれば小神に当たる。身爻が官鬼を剋すのを忌む。神霊が怒って聞き入れない。子孫が助ければ、災いを祓い福を求めて違うことはない。'],
	'求晴见火爻修吉。祈雨见水必淋漓。': ['Asking for clear skies, a Fire line is auspicious; praying for rain, a Water line brings a downpour.', '晴れを求めるなら火の爻を見て吉、雨を祈るなら水の爻を見れば必ず大いに降る。'],
	'坤离两卦表示文章，乾卦表示自强不息，逢此三卦，利于进德修业。其余的卦不主学问，不是愚鲁，就是虚度荒废时光。求师要看父母爻的情况，坤离乾三卦中出现的最好，是良师。其余卦出现，就是一般的老师了。若卦无父母，求师不得，或者有老师，也学不到什么。朱雀也可以表示文章，亦须旺相才有用。父母爻化官鬼爻，即可登科及第，有吉神临和助也一样。父母爻静，利于专业经史学习，发动，则利于诗词歌赋等杂学。': ['Kun and Li stand for writing and Qian for steady self-improvement: with these three, study and character advance. The other trigrams do not favor learning; the student is dull or wastes the time. For a teacher, look at the Parents line: in Kun, Li or Qian it is best and the teacher is good; in the others the teacher is ordinary. With no Parents on the hexagram, no teacher is found, or little is learned from one. Zhu Que also stands for writing, but only when prosperous or strong. Parents changing into Officer means passing the examination, and so does the help of auspicious spirits. Parents still favors study of the classics and histories; moving, it favors poetry and other arts.', '坤と離は文章、乾は自ら努めて息まないことを表し、この三卦に逢えば学業に利がある。ほかの卦は学問を主らず、愚かであるか、むなしく時を過ごす。師を求めるには父母爻を見る。坤・離・乾の中に現れるのが最もよく、良師である。ほかの卦に現れれば並の師。卦に父母がなければ師は得られず、得ても学ぶものは少ない。朱雀も文章を表すが、旺相でなければ役に立たない。父母が官鬼に化せば及第し、吉神の助けがあるときも同じ。父母爻が静かなら経史の専門の学に利があり、動けば詩文などの雑学に利がある。'],
	'更详观互卦、变卦，以断吉凶；复究盛衰，以明休咎。无生克，止断本卦。': ['Then study the nuclear and changed hexagrams to judge good and bad, and weigh strength and decline to see the outcome. With neither generating nor controlling, judge by the first hexagram alone.', 'さらに互卦と之卦をよく見て吉凶を断じ、また盛衰を究めて休咎を明らかにする。生剋がなければ本卦だけで断ずる。'],
	'以本卦所在宫的五行为我；变卦、互卦也按本卦的宫取。': ['The element of the hexagram’s palace is “self”; the changed and nuclear hexagrams use the same palace.', '本卦の属する宮の五行を我とする。之卦・互卦も本卦の宮による。'],
};

const line = (y)=>`${/^[初上]/.test(y) ? (y.charAt(1) === '九' ? 9 : 6) : (y.charAt(0) === '九' ? 9 : 6)} at Line ${POS_EN[/^[初上]/.test(y) ? y.charAt(0) : y.charAt(1)]}`;
// 算式里的卦名、时支:巽5 + 坎6 + 未时8 = 19，÷6 余 1
const sum = (s, en)=>s.replace(/([乾兑离震巽坎艮坤])(\d)/g, (a, g, n)=>`${en ? `${te(g)} ` : tj(g)}${n}`).replace(/([子丑寅卯辰巳午未申酉戌亥])时(\d+)/g, (a, z, n)=>(en ? `${pinyinOf(z)} hour ${n}` : `${z}時${n}`));
export const SIXYAO_PATTERNS = [
	[/^(世|\d爻) ([子丑寅卯辰巳午未申酉戌亥])([木火土金水])( 动)?$/, (m)=>`${m[1] === '世' ? 'Shi' : `Line ${m[1].charAt(0)}`}: ${pinyinOf(m[2])} ${EL_EN[m[3]]}${m[4] ? ', moving' : ''}`, (m)=>`${m[1]} ${m[2]}${m[3]}${m[4] ? '・動' : ''}`],
	[/^(.+? = \d+)，÷6 余 (\d)$/, (m)=>`${sum(m[1], 1)}, remainder ${m[2]} on dividing by 6`, (m)=>`${sum(m[1], 0)}、6で割って余り${m[2]}`],
	[/^内 (.) 外 (.)$/, (m)=>`lower ${te(m[1])}, upper ${te(m[2])}`, (m)=>`内卦は${tj(m[1])}、外卦は${tj(m[2])}`],
	[/^(内卦|外卦) (.)$/, (m)=>`${m[1] === '内卦' ? 'lower' : 'upper'} trigram ${te(m[2])}`, (m)=>`${m[1]}が${tj(m[2])}`],
	[/^本\/变卦含 (.(?:、.)*)$/, (m)=>`${m[1].split('、').map(te).join(' and ')} in the hexagram or the changed one`, null],
	[/^(.+)动泄(父母|兄弟|子孙|妻财|官鬼)气$/, (m, t)=>`${t(m[1])} moving drains ${t(m[2])}`, (m, t)=>`${t(m[1])}が動いて${t(m[2])}の気を洩らす`],
	[/^(-?[\d.]+) 分$/, (m)=>`score ${m[1]}`, (m)=>`${m[1]}点`],
	[/^第 (\d+–\d+) 年$/, (m)=>`years ${m[1]}`, (m)=>`${m[1]}年目`],
	[/^(父母|兄弟|子孙|妻财|官鬼)持世$/, (m, t)=>`${t(m[1])} Holding Shi`, null],
	[/^(父母|兄弟|子孙|妻财|官鬼|青龙|朱雀|勾陈|螣蛇|白虎|玄武)动$/, (m, t)=>`${t(m[1])} Moving`, (m, t)=>`${t(m[1])}の発動`],
	[/^上(.)下(.)$/, (m)=>`${te(m[1])} above, ${te(m[2])} below`, (m)=>`上${tj(m[1])}下${tj(m[2])}`],
	[/^在(上|下)$/, (m)=>(m[1] === '上' ? 'above' : 'below'), (m)=>`${m[1]}にあり`],
	[/^(.)月(旺|相|休|囚|死|衰|平|不旺不衰)$/, (m, t)=>`${t(m[2]).replace(/ \(.*$/, '').toLowerCase().replace('不旺不衰', 'neither strong nor weak').replace('shuai', 'weak')} in the ${pinyinOf(m[1])} month`, (m)=>`${m[1]}月に${{ 不旺不衰: '旺でも衰でもない' }[m[2]] || m[2]}`],
	[/^看(用卦|变卦)(.)$/, (m, t)=>`${m[1] === '用卦' ? 'Yong Trigram' : 'Changed Trigram'}: ${te(m[2])}`, (m, t)=>`${m[1] === '用卦' ? '用卦' : '之卦'}の${tj(m[2])}`],
	[/^(生体|克体)的(.)(.)$/, (m)=>`${te(m[2])} ${EL_EN[m[3]]} ${m[1] === '生体' ? 'generates' : 'controls'} Ti`, (m)=>`体を${m[1] === '生体' ? '生ずる' : '剋す'}${tj(m[2])}${m[3]}`],
	[/^第(\d+)卦$/, (m)=>`No. ${m[1]}`, (m)=>`第${m[1]}卦`],
	[/^([初上][九六]|[九六][二三四五])$/, (m)=>line(m[1]), (m)=>m[1]],
	// 间爻与世应的关系
	[/^(合|冲|克|生|刑|害)(世|应)$/, (m)=>`${{ 合: 'Combines with', 冲: 'Clashes with', 克: 'Controls', 生: 'Generates', 刑: 'Punishes', 害: 'Harms' }[m[1]]} ${m[2] === '世' ? 'Shi' : 'Ying'}`, (m)=>`${m[2] === '世' ? '世' : '応'}${{ 合: 'と合', 冲: 'を冲す', 克: 'を剋す', 生: 'を生ず', 刑: 'を刑す', 害: 'を害す' }[m[1]]}`],
	[/^(受|得)(世|应)(克|生)$/, (m)=>`${m[3] === '克' ? 'Controlled' : 'Generated'} by ${m[2] === '世' ? 'Shi' : 'Ying'}`, (m)=>`${m[2] === '世' ? '世' : '応'}に${m[3] === '克' ? '剋される' : '生じられる'}`],
	[/^问(.{1,6})$/, (m, t)=>`Asked: ${t(m[1])}`, (m, t)=>`${t(m[1])}を問う`],
];
