// 奇门遁甲的英日词表:只管报告里自己的说法,盘面、格局、克应的译文仍走全站。
import { pinyinOf } from '../ganzhi';

const STEM = '甲乙丙丁戊己庚辛壬癸';
const GATE = { 休: 'Rest', 生: 'Life', 伤: 'Harm', 杜: 'Block', 景: 'Scenery', 死: 'Death', 惊: 'Fear', 开: 'Open' };
const GATE_JA = { 伤: '傷', 惊: '驚', 开: '開' };
const EL = { 木: 'Wood', 火: 'Fire', 土: 'Earth', 金: 'Metal', 水: 'Water' };
const STATE = { 旺: 'Prosperous', 相: 'Strong', 休: 'Resting', 囚: 'Confined', 死: 'Dead' };
const ZOO = { 鼠: ['Rat', '鼠'], 牛: ['Ox', '牛'], 虎: ['Tiger', '虎'], 兔: ['Rabbit', '兎'], 龙: ['Dragon', '龍'], 蛇: ['Snake', '蛇'], 马: ['Horse', '馬'], 羊: ['Goat', '羊'], 猴: ['Monkey', '猿'], 鸡: ['Rooster', '鶏'], 狗: ['Dog', '犬'], 猪: ['Pig', '猪'] };
// 天干的实物:颜色·质地 + 举例
const THING = {
	'亮绿·硬木，如大树/盔甲/严密保护之物': ['bright green, hard wood: large trees, armour, anything tightly guarded', '明るい緑・硬い木：大木、鎧、厳重に守られた物'],
	'暗绿·软植，如绿植/花草/葫芦/绳': ['dark green, soft plants: potted plants, flowers, gourds, rope', '深緑・柔らかい植物：観葉植物、草花、瓢箪、縄'],
	'大红·光源，如灯/圆形发光物': ['bright red, light sources: lamps, round glowing things', '真紅・光源：灯り、丸く光る物'],
	'暗红·尖锐，如蜡烛/刀尖/票证': ['dark red, pointed: candles, knife tips, tickets and papers', '暗い赤・尖った物：蝋燭、刃先、証書'],
	'棕色·容器，如箱柜/钱/土石/大肉': ['brown, containers: chests, money, earth and stone, meat', '茶色・容器：箱や棚、金銭、土石、肉'],
	'暗棕·弯曲，如垃圾/管道/低洼脏物': ['dark brown, bent: rubbish, pipes, dirt in low places', '焦茶・曲がった物：ごみ、配管、低い所の汚れ'],
	'黄白·金属，如刀剑/金属器具/坚硬锋利物': ['pale yellow, metal: blades, metal tools, hard sharp things', '黄白・金属：刀剣、金属器具、硬く鋭い物'],
	'金黄·小金，如首饰/铜钱/药丸/颗粒': ['golden, small metal: jewellery, coins, pills, grains', '金色・小さな金属：装身具、銅銭、丸薬、粒'],
	'亮蓝·净水，如净水/鱼缸/流动液体': ['bright blue, clean water: clear water, aquariums, flowing liquid', '明るい青・清水：きれいな水、水槽、流れる液体'],
	'蓝黑·浑水，如酒/污水/浑浊腐物/鞋': ['blue-black, murky water: alcohol, dirty water, rot, shoes', '青黒・濁り水：酒、汚水、濁った腐敗物、靴'],
};
const thing = (s, i)=>(THING[s] ? THING[s][i] : s);
const py = (z)=>`${z} ${pinyinOf(z)}`;
const g8 = (c, i)=>(STEM.includes(c) ? (i ? c : pinyinOf(c)) : (i ? (GATE_JA[c] || c) : (GATE[c] || c)));
const DIR = { 正北: ['North', '北'], 西南: ['Southwest', '南西'], 正东: ['East', '東'], 东南: ['Southeast', '南東'], 西北: ['Northwest', '北西'], 正西: ['West', '西'], 东北: ['Northeast', '北東'], 正南: ['South', '南'] };
const guaPy = { 坎: 'Kan', 坤: 'Kun', 震: 'Zhen', 巽: 'Xun', 中: 'Center', 乾: 'Qian', 兑: 'Dui', 艮: 'Gen', 离: 'Li' };
const guaJa = { 兑: '兌', 离: '離' };
const gua = (g, i)=>(i ? (guaJa[g] || g) : guaPy[g]);
const days = (s, i)=>s.split('、').map((z)=>(i ? z : py(z))).join(i ? '・' : ' / ');

export const QIMEN_TERMS = {
	九宫: ['Nine Palaces', '九宮'], 用神: ['Useful God', '用神'], 成立的格局: ['Patterns Present', '成立した格局'], 八宫克应: ['Responses by Palace', '八宮の剋応'], 附加层: ['Extra Layers', '追加の層'],
	'求财、事业、婚恋': ['Money, Career, Love', '財・仕事・恋愛'], 求财: ['Money', '財運'], 事业: ['Career', '仕事'], 婚恋: ['Love and Marriage', '恋愛・結婚'], 行业取象: ['Occupations', '業種の象意'], 神煞: ['Shen Sha', '神殺'], 化解: ['Remedies', '化解'],
	宫: ['Palace', '宮'], 干: ['Stem', '干'], 支: ['Branch', '支'], 天盘干: ['Heaven Stem', '天盤干'], 地盘干: ['Earth Stem', '地盤干'], 暗干: ['Hidden Stem', '暗干'], 五合: ['Pairs With', '五合'], 八门: ['Gate', '八門'], 九星: ['Star', '九星'], 八神: ['Deity', '八神'], 六害: ['Harms', '六害'], 吉格: ['Auspicious Patterns', '吉格'], 凶格: ['Inauspicious Patterns', '凶格'], 落此宫者: ['Also Here', 'この宮に入るもの'],
	落宫: ['Palace', '落宮'], 所主: ['Stands For', '司るもの'], 职场: ['At Work', '職場'], 吉凶: ['Nature', '吉凶'], 所在宫: ['Palaces', '宮'], 吉: ['Auspicious', '吉'], 凶: ['Inauspicious', '凶'], 平: ['Neutral', '平'],
	十干克应: ['Stem on Stem', '十干剋応'], 八门克应: ['Gate on Gate', '八門剋応'], 歌诀: ['Verse', '歌訣'], 干与门: ['Stems and Gates', '干と門'], 奇仪主应: ['Gate on Stem', '門と奇儀の応'], 八神加八门: ['Deity on Gate', '八神加八門'], '演卦（门方）': ['Hexagram (Gate / Direction)', '演卦（門・方）'],
	局: ['Ju', '局'], 盘类: ['Chart Type', '盤の種類'], 时旬: ['Hour Xun', '時旬'], 日旬: ['Day Xun', '日旬'], 旬首: ['Xun Head', '旬首'], 符使演卦: ['Hexagram of Zhi Fu and Zhi Shi', '直符・直使の演卦'], 伏吟反吟: ['Fu Yin / Fan Yin', '伏吟・反吟'], 成格: ['Patterns', '成格'], 日干支: ['Day Pillar', '日柱'],
	庚: ['Geng', '庚'], 白虎: ['Bai Hu', '白虎'], 庚虎: ['Geng / Bai Hu', '庚・白虎'], 击刑: ['Ji Xing (Punishment)', '撃刑'], 替代物: ['Substitutes', '代わりの物'], 注意: ['Note', '注意'],
	生门: ['Life Gate', '生門'], 太阴: ['Tai Yin', '太陰'], 六合: ['Liu He', '六合'], 玄武: ['Xuan Wu', '玄武'], 朱雀: ['Zhu Que', '朱雀'], 勾陈: ['Gou Chen', '勾陳'], 太常: ['Tai Chang', '太常'], 未现: ['Not present', '現れず'],
	大老板: ['Top Boss', '社長'], 同事: ['Colleagues', '同僚'], 下属: ['Subordinates', '部下'], 话语权: ['Voice, authority', '発言権'], 用武之地: ['Room to act', '力を発揮する場'], 一把手: ['No. 1', 'トップ'], 二把手: ['No. 2', 'ナンバー2'], 自己: ['Oneself', '自分'], 生年干: ['Birth Year Stem', '生年干'], 意象: ['Image', '意象'],
	时干·机会: ['Hour Stem · Opportunity', '時干・チャンス'], 日干财: ['Day Stem Wealth', '日干の財'], 生年财: ['Birth Year Stem Wealth', '生年干の財'], 三奇桃花: ['Three Wonders Romance', '三奇の桃花'], 情感不顺: ['Trouble in Love', '恋愛のつまずき'], 斩桃花: ['Cutting Off Stray Romance', '桃花を断つ'], 孤辰: ['Gu Chen', '孤辰'], 寡宿: ['Gua Su', '寡宿'],
	行业: ['Occupation', '業種'], 取象: ['Image', '象意'], 经商: ['Business', '商売'], 合伙: ['Partnership', '共同経営'], 演艺: ['Performing arts', '芸能'], 武职: ['Military and police', '軍人・警察'], 技术: ['Technical work', '技術職'], 技术码农: ['Technical work, programming', '技術職・プログラマー'], 西医: ['Western medicine', '西洋医学'], 内科: ['Internal medicine', '内科'], 中医: ['Chinese medicine', '漢方・中医'], 文教: ['Education and culture', '教育・文化'], 口才法律: ['Speaking and law', '弁論・法律'], 丧葬养老: ['Funerals and elder care', '葬祭・介護'], 公职: ['Public office', '公務員'],
	灭象: ['Remove', '滅象（取り除く）'], 布阵: ['Set in Place', '布陣（置く）'], 时机: ['When', '時機'],
	'移走凶硬、尖锐、金属之物': ['Remove harsh, sharp and metal objects', '硬く鋭い物や金属の物をどける'],
	'保护干合·六合；把「三奇乙丙丁 / 沐浴位 / 太阴 / 玄武 / 壬癸」之象移入入墓宫或空亡宫镇压，断出轨桃花。': ['Protect the Stem Combination and Liu He; move the images of the Three Wonders (Yi, Bing, Ding), the Mu Yu position, Tai Yin, Xuan Wu, Ren and Gui into a palace In Tomb or Void to hold them down and end affairs.', '干合と六合を守り、三奇（乙・丙・丁）、沐浴の位、太陰、玄武、壬癸の象を入墓または空亡の宮へ移して抑え、浮気の縁を断つ。'],
	'击刑＞入墓＞庚＞白虎＞门迫＞空亡；天干＞一切，先解击刑天干。': ['Harm in descending order: Ji Xing > In Tomb > Geng > Bai Hu > Men Po > Kong Wang. Stems come before everything else; resolve the stem in Ji Xing first.', '害の重い順：撃刑＞入墓＞庚＞白虎＞門迫＞空亡。天干が何より優先で、撃刑の干から先に解く。'],
	'只可移、不可扔送（入墓乃机遇/三奇，不可丢）；若用对宫，该宫须无四害。': ['Move only; do not throw away or give away (In Tomb is a chance or a Wonder and must not be lost). If the opposite palace is used, it must be free of the four harms.', '移すだけで、捨てたり人に譲ったりしない（入墓は機会や三奇にあたり失ってはならない）。対宮を使うなら、その宮に四害がないこと。'],
	天内: ['Tian Rui', '天芮'], '即天芮。': ['Also written Tian Nei.', '盤では「天内」と記す。'], '玄武·小人': ['Xuan Wu · Petty People', '玄武・足を引く者'],
	'若本宫另有六害，先灭象、再于对宫放空亡之形象。': ['If this palace has other harms as well, remove those images first, then place the image of what is void in the opposite palace.', 'この宮に他の六害もある場合は、先に滅象し、それから対宮に空亡しているものの象を置く。'],
	驿马方式: ['Horse Star', '駅馬の取り方'], 空亡方式: ['Void Counted By', '空亡の取り方'], 盘式: ['Plate Style', '盤式'], 定局法: ['Ju Method', '定局法'],
	日空: ['Day Void', '日空'], 时空: ['Hour Void', '時空'],
	历法节气: ['Calendar Solar Term', '暦の節気'], 值使取法: ['Zhi Shi Method', '直使の取り方'], 飞宫顺飞: ['Flying Order', '飛宮の順'], 门层跳中: ['Gates Skip the Center', '門は中宮を飛ばす'], 混合装配: ['Mixed Assembly', '混合の組み方'], 刻序: ['Ke Number', '刻の順'], 阴盘起局: ['Yin Plate Casting', '陰盤の起局'], 飞盘体系: ['Flying Plate System', '飛盤の体系'], 飞转混合: ['Flying and Rotating Mix', '飛・転の混合'], 推演说明: ['Derivation Note', '推演の説明'],
	八方星门: ['Stars and Gates by Direction', '八方の星と門'], 十二时辰: ['Twelve Hours', '十二時辰'], 时辰: ['Hour', '時辰'], 神: ['Spirit', '神'], 黄黑道: ['Path', '黄道・黒道'], 黄道: ['Yellow Path', '黄道'], 黑道: ['Black Path', '黒道'], 大吉时: ['Very Auspicious Hour', '大吉の時'], 阴阳盘: ['Yin or Yang Plate', '陰陽盤'],
	东: ['East', '東'], 南: ['South', '南'], 西: ['West', '西'], 北: ['North', '北'], 青龙: ['Qing Long', '青龍'], 明堂: ['Ming Tang', '明堂'], 金匮: ['Jin Kui', '金匱'], 天德: ['Tian De', '天徳'], 贵人: ['Nobleman', '貴人'],
	'冬至后为阳/夏至后为阴': ['Yang after the Winter Solstice, Yin after the Summer Solstice', '冬至の後は陽、夏至の後は陰'],
	'门重于星；开休生=吉门，杜景=平，死惊伤=凶门；天乙太乙太阴青龙=吉星，轩辕招摇=平，摄提咸池天符=凶星。': ['The gate outweighs the star. Open, Rest and Life are auspicious gates, Block and Scenery neutral, Death, Fear and Harm inauspicious. Tian Yi, Tai Yi, Tai Yin and Qing Long are auspicious stars, Xuan Yuan and Zhao Yao neutral, She Ti, Xian Chi and Tian Fu inauspicious.', '門は星より重い。開・休・生は吉門、杜・景は平、死・驚・傷は凶門。天乙・太乙・太陰・青龍は吉星、軒轅・招揺は平、摂提・咸池・天符は凶星。'],
	年空: ['Year Void', '年空'], 月空: ['Month Void', '月空'], 八宫: ['All eight palaces', '八宮すべて'], 各位求和: ['Digit Sum', '各桁の和'], '日空＋时空并标': ['Day Void and Hour Void both marked', '日空と時空をともに示す'],
	'各位求和，除9(余0作9)定局数；以同一余数定用神宫，出处未查到，仅作参考。阴阳遁按节气、局已据报数置换；阴盘奇门取数与余数映射各家有别。': ['The digits are added and divided by 9 (remainder 0 counts as 9) to give the Ju number. The same remainder gives the Useful God palace; no source has been found for this, so treat it as reference only. Yin or Yang Dun follows the solar term, and the Ju has been replaced by the reported number. Schools of Yin Plate Qi Men differ on the numbers and on how remainders are mapped.', '各桁を足して九で割った余り（余り0は9）で局数を定める。用神宮も同じ余りで定めるが、出典は見つかっておらず参考にとどめる。陰陽遁は節気により、局は報数で置き換えてある。陰盤奇門の数の取り方と余りの当て方は流派により異なる。'],
	'洛书飞布九星九门九神（含中宫），九神为符蛇阴合勾常雀地天。': ['Nine stars, nine gates and nine deities fly in Luo Shu order (center included). The nine deities are Zhi Fu, Teng She, Tai Yin, Liu He, Gou Chen, Tai Chang, Zhu Que, Jiu Di and Jiu Tian.', '九星・九門・九神を洛書の順に飛布する（中宮を含む）。九神は直符・螣蛇・太陰・六合・勾陳・太常・朱雀・九地・九天。'],
	'九星=排宫(转盘·星寄坤2不入中、天禽)，八门=飞宫(飞盘·可入中5)，九神=飞泊(含中宫)。': ['Stars rotate through the palaces (the Center star lodges in Kun 2); gates fly and may enter Center 5; the nine deities fly with the center included.', '九星は排宮（転盤。天禽は坤2に寄せ、中宮に入らない）、八門は飛宮（中5に入りうる）、九神は飛泊（中宮を含む）。'],
	'日值以节气月建起建顺数日支，交节当日按新月建；时值以日支为建顺数时支': ['The day officer counts from the branch of the solar month, using the new month on the day the term begins; the hour officer counts from the day branch.', '日の直は節月の月建を建として日支まで数え、節入り当日は新しい月建による。時の直は日支を建として時支まで数える。'], 方位: ['Direction', '方位'], 星吉凶: ['Star', '星の吉凶'], 门吉凶: ['Gate', '門の吉凶'], 吉凶判则: ['Rules', '吉凶の判定'], 大吉: ['Very Auspicious', '大吉'], 喜神: ['Joy Spirit', '喜神'],
};

const remedy = [
	[/^找出天盘干「(.)」的现实物（(.+?)），移出本方位（(只可移|可移、可扔、可送)）$/, (m)=>`Find the real-life objects of the Heaven Stem ${py(m[1])} (${thing(m[2], 0)}) and take them out of this direction (${m[3] === '只可移' ? 'move only' : 'move, throw away or give away'})`, (m)=>`天盤干「${m[1]}」の実物（${thing(m[2], 1)}）を探し、この方位から移す（${m[3] === '只可移' ? '移すだけ' : '移す・捨てる・譲る、いずれも可'}）`],
	[/^拆走与「(.)门」对应的现实物$/, (m)=>`Take away the real-life objects of the ${GATE[m[1]]} Gate`, (m)=>`「${g8(m[1], 1)}門」にあたる実物を取り除く`],
	[/^本宫（或对宫 (.)·(..)）放「(.)」（.＝(.)象）$/, (m)=>`This palace (or the opposite palace, ${gua(m[1], 0)} · ${DIR[m[2]][0]}): place ${py(m[3])} (${ZOO[m[4]][0]})`, (m)=>`この宮（または対宮 ${gua(m[1], 1)}・${DIR[m[2]][1]}）に「${m[3]}」（${ZOO[m[4]][1]}）を置く`],
	[/^低处放·地支「(.)」（.＝(.)象）$/, (m)=>`Low down: place the branch ${py(m[1])} (${ZOO[m[2]][0]})`, (m)=>`低い所に地支「${m[1]}」（${ZOO[m[2]][1]}）を置く`],
	[/^高处放·天干「(.)」（(.+)）$/, (m)=>`High up: place the stem ${py(m[1])} (${thing(m[2], 0)})`, (m)=>`高い所に天干「${m[1]}」（${thing(m[2], 1)}）を置く`],
	[/^填实·本宫（或对宫）补「(.)」（(.+)）的现实物，缺啥补啥$/, (m)=>`Fill the void: in this palace (or the opposite one) add objects of ${py(m[1])} (${thing(m[2], 0)}); supply what is missing`, (m)=>`空亡を埋める：この宮（または対宮）に「${m[1]}」の実物（${thing(m[2], 1)}）を補う。欠けたものを補えばよい`],
	[/^(本宫|对宫) (.(?:、.)?)日 (\d\d.\d\d) 时$/, (m)=>`${m[1] === '本宫' ? 'This palace' : 'Opposite palace'}: ${days(m[2], 0)} day, ${m[3]}`, (m)=>`${m[1] === '本宫' ? '本宮' : '対宮'} ${days(m[2], 1)}の日 ${m[3]}時`],
	[/^(水盆代龙|红烛代蛇|猫科代虎)（(.)）$/, (m)=>({ 水盆代龙: 'a basin of water for the Dragon', 红烛代蛇: 'a red candle for the Snake', 猫科代虎: 'a cat figure for the Tiger' }[m[1]] + ` (${m[2]})`), (m)=>({ 水盆代龙: '龍の代わりに水盤', 红烛代蛇: '蛇の代わりに赤い蝋燭', 猫科代虎: '虎の代わりに猫の像' }[m[1]] + `（${m[2]}）`)],
];
const OFFICER = { 建: 'Establish', 除: 'Remove', 满: 'Full', 平: 'Balance', 定: 'Stable', 执: 'Initiate', 破: 'Destruction', 危: 'Danger', 成: 'Success', 收: 'Receive', 开: 'Open', 闭: 'Close' };
const JX = { 吉: 'auspicious', 凶: 'inauspicious', 平: 'neutral' };
const OFFICER_JA = { 满: '満', 执: '執', 收: '納', 开: '開', 闭: '閉' };
const DIAL = { 九星: ['stars', '九星'], 九门: ['gates', '九門'], 九神: ['deities', '九神'] };
const layers = [
	[/^((?:九[星门神]、?)+)（阴阳遁皆顺）$/, (m)=>`${m[1].split('、').map((x)=>DIAL[x][0]).join(', ')} (always forward, in Yin and Yang Dun alike)`, (m)=>`${m[1].split('、').map((x)=>DIAL[x][1]).join('、')}（陰遁・陽遁とも順行）`],
	[/^八门不入中宫(（中宫标「中」）)?$/, (m)=>`The eight gates do not enter the center${m[1] ? ' (the center is marked “center”)' : ''}`, (m)=>`八門は中宮に入らない${m[1] ? '（中宮には「中」と記す）' : ''}`],
	[/^((?:[上下]\d+ .宫（.）(?: → )?)+)$/, (m)=>m[1].replace(/([上下])(\d+) (.)宫（(.)）/g, (x, d, n, g, s)=>`${d === '上' ? 'up' : 'down'} ${n} ${guaPy[g]} (${pinyinOf(s)})`), (m)=>m[1].replace(/([上下])(\d+) (.)宫（(.)）/g, (x, d, n, g, s)=>`${d}${n} ${gua(g, 1)}宮（${s}）`)],
	[/^([日时])值(.)（(.)）$/, (m)=>`${m[1] === '日' ? 'Day' : 'Hour'}: ${OFFICER[m[2]] || m[2]} (${JX[m[3]] || m[3]})`, (m)=>`${m[1] === '日' ? '日' : '時'}は${OFFICER_JA[m[2]] || m[2]}（${m[3]}）`],
	[/^(.)宫→(.)宫((?:、.宫→.宫)*)$/, (m, t)=>`${guaPy[m[1]]} → ${guaPy[m[2]]}${m[3] ? `, ${t(m[3].slice(1))}` : ''}`, (m, t)=>`${gua(m[1], 1)}宮→${gua(m[2], 1)}宮${m[3] ? `、${t(m[3].slice(1))}` : ''}`],
	[/^本时辰第(\d+)刻（刻柱(..)）（(.+)）$/, (m, t)=>`Ke ${m[1]} of the double-hour (Ke pillar ${m[2]} ${pinyinOf(m[2])}) (${t(m[3])})`, (m, t)=>`時辰の第${m[1]}刻（刻柱${m[2]}）（${t(m[3])}）`],
];

export const QIMEN_PATTERNS = [
	[/^([坎坤震巽中乾兑艮离])(\d)$/, (m)=>`${guaPy[m[1]]} ${m[2]}`, (m)=>`${gua(m[1], 1)}${m[2]}`],
	[/^([木火土金水])([旺相休囚死])$/, (m)=>`${EL[m[1]]} ${STATE[m[2]]}`, (m)=>`${m[1]}${m[2]}`],
	[/^([甲乙丙丁戊己庚辛壬癸休生伤杜景死惊开])加([甲乙丙丁戊己庚辛壬癸休生伤杜景死惊开])：(.+)$/, (m, t)=>`${g8(m[1], 0)} over ${g8(m[2], 0)}: ${t(m[3])}`, (m, t)=>`${g8(m[1], 1)}加${g8(m[2], 1)}：${t(m[3])}`],
	[/^(击刑|入墓|门迫|空亡|庚虎)(\d+)$/, (m, t)=>`${t(m[1])} ${m[2]}`, (m, t)=>`${t(m[1])} ${m[2]}`],
	[/^吉格 (\d+)、凶格 (\d+)$/, (m)=>`${m[1]} auspicious, ${m[2]} inauspicious`, (m)=>`吉格 ${m[1]}、凶格 ${m[2]}`],
	[/^定局取(..)$/, (m, t)=>`Ju taken from ${t(m[1])}`, (m, t)=>`定局は${t(m[1])}`],
	[/^(..)（(..法?)超神，定局取(..)）$/, (m, t)=>`${t(m[1])} (${t(m[2])}, the Ju runs ahead and takes ${t(m[3])})`, (m, t)=>`${t(m[1])}（${t(m[2])}・超神、定局は${t(m[3])}）`],
	[/^用「(.)（(.)）」六合住$/, (m)=>`bind it with ${py(m[1])} (${ZOO[m[2]][0]}) by Six Combination`, (m)=>`「${m[1]}（${ZOO[m[2]][1]}）」の六合で留める`],
	[/^(.)（(.)令）。当令者旺、我生者相、生我者休、克我者囚、我克者死；旺相有力，休囚死无力。$/, (m)=>`${py(m[1])} (${EL[m[2]]} in command). The element in command is Prosperous, what it generates is Strong, what generates it is Resting, what controls it is Confined, what it controls is Dead. Prosperous and Strong have force; Resting, Confined and Dead do not.`, (m)=>`${m[1]}（${m[2]}の令）。令に当たるものは旺、令が生じるものは相、令を生じるものは休、令を剋すものは囚、令に剋されるものは死。旺・相は力があり、休・囚・死は力がない。`],
	...remedy, ...layers,
];
