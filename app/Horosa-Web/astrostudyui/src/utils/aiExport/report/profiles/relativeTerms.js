// 合盘的译法。甲方、乙方:英文 Person A / Person B(窄栏只写 A、B),日文 A・B。
const A = '甲方';
const B = '乙方';
const SIDE = { [A]: 'A', [B]: 'B' };
export const RELATIVE_TERMS = {
	合盘: ['Relationship Chart', '相性'], 比较盘: ['Comparison Chart (Bi-wheel)', '比較チャート（二重円）'], 组合盘: ['Composite Chart', 'コンポジット・チャート'], 影响盘: ['House Overlay', 'ハウス・オーバーレイ'], 时空中点盘: ['Davison Chart', 'ダヴィソン・チャート'], 马克斯盘: ['Marks Chart', 'マークス・チャート'],
	甲方: ['Person A', 'A'], 乙方: ['Person B', 'B'], 甲方本命: ['Person A Natal', 'Aのネイタル'],
	'#两盘星位与落宫': ['Placements and House Overlay', '天体の位置と入るハウス'], '#两盘星位': ['Placements', '天体の位置'], '#落宫': ['House Overlay', '相手のハウスへの入り方'],
	入乙宫: ['In B’s', 'Bのハウス'], 入甲宫: ['In A’s', 'Aのハウス'], 主乙宫: ['Rules in B', 'Bの支配'], 主甲宫: ['Rules in A', 'Aの支配'],
	'乙方＼甲方': ['B ＼ A', 'B＼A'], '横是甲方的星，竖是乙方的星。粗字：度数相位与误差；浅字：只成星座相位。': ['Person A across, Person B down. Bold with orb: aspect by degree; gray: aspect by sign only.', '横がA、縦がBの天体。太字はオーブ内のアスペクト、薄字はサインどうしの関係だけ。'],
	'#互相位': ['Inter-Aspects', '相互アスペクト'], 互相位: ['Inter-aspects', '相互アスペクト'], '#互相位：虚点、小行星与下降、天底': ['Inter-Aspects: Points, Asteroids, Dsc and IC', '相互アスペクト：感受点・小惑星・DSC・IC'],
	'#十二宫与落入的星': ['Houses and Incoming Planets', '十二ハウスと入る天体'], '#十二宫': ['Twelve Houses', '十二ハウス'], 甲方的宫: ['A’s Houses', 'Aのハウス'], 乙方的宫: ['B’s Houses', 'Bのハウス'], 乙方落入: ['B’s Planets In', '入るBの天体'], 甲方落入: ['A’s Planets In', '入るAの天体'], 落入的乙方星: ['B’s Planets In', '入るBの天体'], 落入的甲方星: ['A’s Planets In', '入るAの天体'],
	'甲方宫主（乙方的星）': ['A Ruler (B’s planet)', 'Aの支配星（Bの天体）'], '乙方宫主（甲方的星）': ['B Ruler (A’s planet)', 'Bの支配星（Aの天体）'],
	'#本质尊贵与主宰宫': ['Essential Dignity and Rulership', '品位と支配ハウス'], '#本质尊贵': ['Essential Dignity', 'エッセンシャル・ディグニティ'],
	'#中点接触': ['Midpoint Contacts', 'ミッドポイントの接触'], '#中点接触（半度以内）': ['Midpoint Contacts (within 0°30′)', 'ミッドポイントの接触（0°30′以内）'],
	甲方的星在乙方的中点上: ['A’s Planets on B’s Midpoints', 'Bのミッドポイントに乗るAの天体'], 乙方的星在甲方的中点上: ['B’s Planets on A’s Midpoints', 'Aのミッドポイントに乗るBの天体'], 甲方中点: ['A’s Midpoint', 'Aのミッドポイント'], 乙方中点: ['B’s Midpoint', 'Bのミッドポイント'], 甲方星: ['A’s Planet', 'Aの天体'], 乙方星: ['B’s Planet', 'Bの天体'], 甲方的星: ['A’s Planets', 'Aの天体'], 乙方的星: ['B’s Planets', 'Bの天体'],
	甲方的星在: ['A’s Planet At', 'Aの天体の位置'], 乙方的星在: ['B’s Planet At', 'Bの天体の位置'],
	'甲方宫位·乙方星': ['A’s Houses, B’s Planets', 'Aのハウス × Bの天体'], '乙方宫位·甲方星': ['B’s Houses, A’s Planets', 'Bのハウス × Aの天体'],
	'把一方的星放进另一方的宫位，看它落在哪一宫。': ['One person’s planets placed in the other’s houses.', '一方の天体をもう一方のハウスに置き、どのハウスに入るかを見る。'],
	'两盘之间的相位，容许度一度（随整体倍率增减），不分入离。': ['Aspects between the two charts within 1° (scaled with the global orb setting); applying and separating are not distinguished.', '二つのチャートの間のアスペクト。オーブは1°（全体の倍率に従う）。接近・分離は区別しない。'],
	'甲方的上升与十二宫不动，把乙方的星与点放进去。': ['A’s Ascendant and houses are kept; B’s planets and points are placed in them.', 'Aの上昇点と十二ハウスはそのままに、Bの天体と感受点を入れる。'], '乙方的上升与十二宫不动，把甲方的星与点放进去。': ['B’s Ascendant and houses are kept; A’s planets and points are placed in them.', 'Bの上昇点と十二ハウスはそのままに、Aの天体と感受点を入れる。'],
	'两人各自再与两人的时空中点盘取一次时刻与地点的中点，得到各自在这段关系里的盘。': ['Each person’s birth data are averaged once more with the Davison chart, giving how each experiences the relationship.', '各人の出生データとダヴィソン・チャートとで、もう一度日時と場所の中点をとり、関係のなかでのそれぞれのチャートとする。'],
	'取两人出生时刻的中点与出生地的球面中点，在那一刻、那一地起一张真实的盘。': ['A real chart cast for the midpoint in time between the two births and the great-circle midpoint of the two birthplaces.', '二人の出生時刻の中間と、出生地を結ぶ大円の中点で立てた、実在の瞬間のチャート。'],
	'两盘同一颗星、同一宫头各取黄经的短弧中点，合成一张盘；不是真实时刻，不论入离与逆行。': ['Each planet and house cusp is the short-arc midpoint of the two natal positions. It is not a real moment, so applying/separating and retrogradation do not apply.', '同じ天体・同じカスプの黄経を短い弧の中点でまとめた合成図。実在の瞬間ではないため、接近・分離や逆行は論じない。'],
	中点时刻: ['Midpoint in Time', '中点の日時'], 中点地点: ['Midpoint in Space', '中点の場所'], 甲方盘时刻: ['A’s Marks Chart', 'Aのマークス図'], 乙方盘时刻: ['B’s Marks Chart', 'Bのマークス図'], 宫制说明: ['House Note', 'ハウスの注記'], 合成盘黄经: ['Composite Long.', '合成の黄経'],
	关系量化: ['Relationship Score', '関係スコア'], 契合分数: ['Score', 'スコア'], 分度: ['Scale', '目盛り'], '五十为中性，越高越顺畅，越低张力越大。': ['50 is neutral; higher is easier, lower is more tense.', '50が中立。高いほど円滑、低いほど緊張が強い。'], 顺畅连接: ['Harmonious Links', '調和のアスペクト'], 张力连接: ['Tense Links', '緊張のアスペクト'], 权重: ['Weight', '重み'],
	八重合: ['Ashtakoota Matching', 'アシュタクータ（八項目の相性）'], 总分: ['Total Score', '合計点'], 八项得分: ['The Eight Kootas', '八つのクータ'], 梵名: ['Koota', 'クータ'], 所看: ['Looks At', '見るもの'], 满分: ['Max', '満点'], 通行表: ['Common Table', '通行の表'], 传统表: ['Traditional Table', '伝統の表'], 合计: ['Total', '合計'], 岁差: ['Ayanamsa', 'アヤナーンシャ'], 男方月亮: ['Groom’s Moon', '男性側の月'], 女方月亮: ['Bride’s Moon', '女性側の月'],
	种姓: ['Varna', 'ヴァルナ'], 相制: ['Vashya', 'ヴァシュヤ'], 星宿吉凶: ['Tara', 'ターラー'], 生类: ['Yoni', 'ヨーニ'], 星主友谊: ['Graha Maitri', 'グラハ・マイトリー'], 性情组: ['Gana', 'ガナ'], 星座距: ['Bhakoot', 'バクート'], 脉: ['Nadi', 'ナーディ'],
	品性高低: ['Spiritual rank', '精神性の高低'], 相互的牵引: ['Mutual attraction', '互いに引きつける力'], 健康与福运: ['Health and fortune', '健康と幸運'], 身体的相合: ['Physical affinity', '身体の相性'], 心意的投合: ['Friendship of minds', '気持ちの通い合い'], 性情: ['Temperament', '気質'], 情感与家业: ['Love and household', '情愛と家庭'], 体质与子嗣: ['Constitution and children', '体質と子ども'],
	化解条件: ['Cancellation', '解消の条件'], 不满足: ['none met', '該当なし'], '化解条件只作标注，分数照原样；各家认不认、认哪几条说法不一': ['Cancellations are noted only; the score is unchanged. Schools differ on which ones they accept.', '解消の条件は注記のみで、点数は変えない。どれを認めるかは流派で異なる。'],
	两人月亮同座不同宿: ['same Moon sign, different nakshatra', '月が同サイン・別ナクシャトラ'], 两人月亮同宿不同座: ['same nakshatra, different Moon sign', '月が同ナクシャトラ・別サイン'], 两人月亮同宿不同足: ['same nakshatra, different pada', '月が同ナクシャトラ・別パーダ'], 两人月亮所在座的座主是同一颗星: ['same lord of both Moon signs', '月のサインの支配星が同じ'], 两人月亮所在座的座主互为天然之友: ['lords of both Moon signs are natural friends', '月のサインの支配星どうしが生来の友星'],
	'两盘统一按甲方的宫制 / 黄道 / 古典口径起盘(乙方 的单盘段仍按它自己记录的口径)': ['Both charts use A’s house system, zodiac and classical settings; B’s own single-chart section keeps the settings recorded with it.', '両チャートともAのハウス方式・黄道・古典の基準で作成（Bの単独の段はB自身の記録に従う）'],
	整宫一类宫制在组合盘上统一按组合上升所在星座起第一宫: ['Whole-sign type systems count House 1 from the sign of the composite Ascendant.', 'ホールサイン系の方式は、合成の上昇点があるサインを第1ハウスとする。'],
	'题·Dosha': ['Dosha', 'ドーシャ'], '题·Nadi Dosha': ['Nadi Dosha', 'ナーディ・ドーシャ'], '题·Bhakoot Dosha': ['Bhakoot Dosha', 'バクート・ドーシャ'],
	'脉、星座距两项都不是 0 分，没有 Nadi / Bhakoot Dosha': ['Neither Nadi nor Bhakoot scores 0: no Nadi or Bhakoot dosha.', 'ナーディもバクートも0点ではなく、ナーディ・ドーシャ、バクート・ドーシャはない。'],
};
const SHORT = { 位置: ['Position', '位置'], 宫: ['House', 'ハウス'], 运动: ['Motion', '運行'], 宫头: ['Cusp', 'カスプ'], 宫主: ['Ruler', '支配星'], 宫内星: ['Occupants', '在住する天体'], 尊贵: ['Dignity', '品位'], 得分: ['Score', '得点'] };
const WHO = { 两盘: ['Both charts', '両方のチャート'], 甲方: ['Chart A', 'Aのチャート'], 乙方: ['Chart B', 'Bのチャート'] };
export const RELATIVE_PATTERNS = [
	[/^(两盘|甲方|乙方)在所选宫制下处于极区无解，两盘统一改用 Porphyry 合出组合宫头$/, (m)=>`${WHO[m[1]][0]} cannot be divided by the chosen house system at that latitude; both use Porphyry cusps for the composite.`, (m)=>`${WHO[m[1]][1]}は高緯度のため選んだ方式で分割できず、両方ともポーフィリーのカスプで合成。`],
	[/^(Porphyry|所选宫制) ?在这对星盘上也?合不出有效宫头,已改按整宫制\(组合上升所在星座起第一宫\)显示$/, (m)=>`${m[1] === 'Porphyry' ? 'Porphyry' : 'The chosen system'} gives no valid composite cusps for this pair; whole-sign houses from the composite Ascendant are used.`, (m)=>`${m[1] === 'Porphyry' ? 'ポーフィリー' : '選んだ方式'}ではこの二人の有効なカスプを合成できず、合成の上昇点のサインから数えるホールサインを使用。`],
	[/^(甲方|乙方)(位置|宫|运动|宫头|宫主|宫内星|尊贵|得分)$/, (m)=>`${SIDE[m[1]]}’s ${SHORT[m[2]][0]}`, (m)=>`${SIDE[m[1]]}の${SHORT[m[2]][1]}`],
	[/^(甲方|乙方)主宰宫（整宫）$/, (m)=>`${SIDE[m[1]]} Rules (whole sign)`, (m)=>`${SIDE[m[1]]}の支配ハウス（ホールサイン）`],
	[/^落(甲方|乙方)第几宫$/, (m)=>`In ${SIDE[m[1]]}’s House`, (m)=>`入る${SIDE[m[1]]}のハウス`],
	[/^主宰(甲方|乙方)的宫（整宫）$/, (m)=>`Rules in ${SIDE[m[1]]}’s Chart (whole sign)`, (m)=>`${SIDE[m[1]]}の図で支配するハウス（ホールサイン）`],
];
