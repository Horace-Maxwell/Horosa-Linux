// 黄历几页的译法:中文 → [英文, 日文];带数字的句式 → [正则, 英文, 日文]。日文按日本历注与占术界的说法,不照搬汉字。
import { GAN, ZHI, pinyinOf } from '../ganzhi';
import { GZ_RE } from './almanacKit';
import { LUNAR_DATE } from './xiaoshuKit';

// ── 用事:英文没有异议的沿用全站词表,只补日文
const JA_USE = {
	祭祀: '神仏の祭祀', 祈福: '祈願', 求嗣: '子宝祈願', 开光: '開眼供養', 塑绘: '神仏像の造立', 斋醮: '斎醮（道教の祭儀）', 酬神: 'お礼参り', 造庙: '寺社の造営', 普渡: '施餓鬼', 谢土: '土地神へのお礼', 解除: 'お祓い', 沐浴: '沐浴',
	嫁娶: '婚礼', 婚嫁: '婚礼', 订婚: '婚約', 纳采: '結納', 问名: '縁談の申し入れ', 纳婿: '婿取り', 归宁: '里帰り', 安床: '寝台設置', 合帐: '帳掛け', 冠笄: '成人の儀', 订盟: '婚約の儀', 进人口: '養子・雇い入れ',
	裁衣: '衣服の裁断', 入学: '入学', 习艺: '習い事始め', 理发: '散髪', 整手足甲: '手足の爪切り', 会亲友: '親族・友人との会合', 见贵: '目上との面会', 求财: '求財',
	上梁: '上棟', 竖柱: '柱立て', 动土: '土を動かす', 起基: '基礎工事', 定磉: '礎石据え', 安门: '門の設置', 安香: '神棚・位牌の安置', 出火: '神位の移動', 入宅: '入居', 新居入伙: '新居への入居', 移徙: '引っ越し', 分居: '分家', 修造: '修繕・造作', 盖屋: '屋根葺き', 合脊: '棟の仕上げ', 建宅: '家の新築',
	开柱眼: '柱のほぞ穴あけ', 作梁: '梁作り', 伐木: '伐採', 架马: '足場の組み立て', 作灶: 'かまど造り', 开厕: '便所造り', 造仓: '倉造り', 开仓: '倉開き', 拆卸: '解体', 破屋: '家屋の取り壊し', 坏垣: '垣の取り壊し', 补垣: '垣の補修', 修饰垣墙: '垣・塀の修繕', 修门: '門の修繕', 平治道涂: '道の整備', 造桥: '橋造り', 造船: '造船', 造车器: '車両造り', 安机械: '機械設置', 安碓磑: '臼の設置',
	开市: '開店・開業', 立券: '契約', 交易: '取引', 交易立券: '取引・契約', 纳财: '集金・入金', 出货财: '出荷・出金', 挂匾: '看板掛け', 置产: '不動産購入', 雇佣: '雇い入れ', 赴任: '赴任', 出行: '外出・旅行', 乘船: '乗船', 词讼: '訴訟',
	求医: '受診', 治病: '治療', 针灸: '鍼灸', 探病: '病気見舞い', 栽种: '種まき・植え付け', 牧养: '家畜の飼育', 纳畜: '家畜の買い入れ', 教牛马: '牛馬の調教', 造畜稠: '畜舎造り', 捕捉: '害獣・害虫の駆除', 畋猎: '狩猟', 取渔: '漁', 结网: '網作り', 经络: '機織り', 割蜜: '採蜜', 断蚁: 'シロアリ駆除', 塞穴: '穴ふさぎ', 掘井: '井戸掘り', 开池: '池掘り', 开渠: '水路掘り', 放水: '水入れ', 筑堤: '堤防造り', 扫舍: '大掃除', 雕刻: '彫刻',
	安葬: '埋葬', 破土: '墓の土起こし', 启钻: '改葬', 修坟: '墓の修繕', 立碑: '墓碑の建立', 入殓: '納棺', 移柩: '出棺', 成服: '喪服の着用', 除服: '喪明け', 行丧: '葬儀', 开生坟: '生前墓造り', 合寿木: '生前の棺作り', 祭祀祈福: '祭祀・祈願', 造命: '造命', 馀事勿取: 'その他は控える', 余事勿取: 'その他は控える', 诸事不宜: '諸事を控える',
};
const EN_USE = { 伐木: 'Fell Trees', 作梁: 'Set Roof Beams', 塞穴: 'Stop Up Burrows', 安碓磑: 'Install a Mill', 开柱眼: 'Cut Pillar Mortises', 断蚁: 'Get Rid of Ants', 筑堤: 'Build Embankments', 造桥: 'Build Bridges', 雕刻: 'Carving', 婚嫁: 'Wedding', 嫁娶: 'Marriage', 见贵: 'Meet Dignitaries' };
const uses = Object.keys(JA_USE).reduce((o, k)=>{ o[k] = [EN_USE[k] || null, JA_USE[k]]; return o; }, {});

// ── 彭祖百忌二十二句
const PENGZU = {
	'不开仓，财物耗散': ['Do not open the granary: wealth will scatter', '倉を開かず。財物が散る'],
	'不栽植，千株不长': ['Do not plant: a thousand plants will not grow', '植え付けをせず。千株植えても育たない'],
	'不修灶，必见灾殃': ['Do not repair the stove: disaster will follow', 'かまどを直さず。必ず災いに遭う'],
	'不剃头，头必生疮': ['Do not shave the head: sores will break out', '頭を剃らず。できものが出る'],
	'不受田，田主不祥': ['Do not take over farmland: ill luck for the owner', '田を受け取らず。持ち主に不吉'],
	'不破券，二比并亡': ['Do not break contracts: both sides lose', '契約を破らず。双方が損をする'],
	'不经络，织机虚张': ['Do not warp the loom: the work will be wasted', '機に糸を掛けず。織機が無駄になる'],
	'不合酱，主人不尝': ['Do not make sauce: the master will not taste it', '味噌・醤を仕込まず。主人が口にできない'],
	'不泱水，更难提防': ['Do not channel water: it will be hard to hold back', '水を引かず。かえって防ぎにくい'],
	'不词讼，理弱敌强': ['Do not go to court: a weak case, a strong opponent', '訴えを起こさず。こちらの理は弱く相手は強い'],
	'不问卜，自惹祸殃': ['Do not consult oracles: you invite trouble', '占いを立てず。自ら災いを招く'],
	'不冠带，主不还乡': ['Do not hold a coming-of-age rite: no return home', '成人の儀をせず。郷里に帰れなくなる'],
	'不祭祀，神鬼不尝': ['Do not offer sacrifice: the spirits will not accept', '祭祀をせず。神霊が受け取らない'],
	'不穿井，水泉不香': ['Do not dig wells: the water will not be sweet', '井戸を掘らず。水がまずい'],
	'不哭泣，必主重丧': ['Do not weep: another mourning will follow', '泣かず。喪が重なる'],
	'不远行，财物伏藏': ['Do not travel far: wealth lies out of reach', '遠出をせず。財物が隠れる'],
	'不苫盖，屋主更张': ['Do not thatch the roof: the house changes owners', '屋根を葺かず。家の主が替わる'],
	'不服药，毒气入肠': ['Do not take medicine: toxins enter the bowels', '薬を飲まず。毒が腸に入る'],
	'不安床，鬼祟入房': ['Do not set up a bed: ill spirits enter the room', '寝台を据えず。物の怪が部屋に入る'],
	'不会客，醉坐颠狂': ['Do not receive guests: drunken disorder', '客を招かず。酔って乱れる'],
	'不吃犬，作怪上床': ['Do not eat dog meat: strange troubles at the bed', '犬を食べず。寝床に怪異が起こる'],
	'不嫁娶，不利新郎': ['Do not marry: harmful to the groom', '婚礼をせず。新郎に不利'],
};

const ANIMALS = { 鼠: ['Rat', '子（ね）'], 牛: ['Ox', '丑（うし）'], 虎: ['Tiger', '寅（とら）'], 兔: ['Rabbit', '卯（う）'], 龙: ['Dragon', '辰（たつ）'], 蛇: ['Snake', '巳（み）'], 马: ['Horse', '午（うま）'], 羊: ['Goat', '未（ひつじ）'], 猴: ['Monkey', '申（さる）'], 鸡: ['Rooster', '酉（とり）'], 狗: ['Dog', '戌（いぬ）'], 猪: ['Pig', '亥（い）'] };
const GUA = { 坎: ['Kan', '坎'], 艮: ['Gen', '艮'], 震: ['Zhen', '震'], 巽: ['Xun', '巽'], 离: ['Li', '離'], 坤: ['Kun', '坤'], 兑: ['Dui', '兌'], 乾: ['Qian', '乾'] };
const SIDE = { 东: ['East', '東'], 南: ['South', '南'], 西: ['West', '西'], 北: ['North', '北'] };
const LUCK = { 吉: ['Good', '吉'], 凶: ['Bad', '凶'], 平: ['Neutral', '平'], 慎: ['Caution', '慎'], 上上吉: ['Best', '大吉'], 上吉: ['Very good', '上吉'] };

// ── 十六吉曜的断语、奇门叠数的解:英文大半已在全站词表,日文译成句子
const SAYINGS = {
	'福荫后世，光大门楣': [null, '後の世まで福が及び、家名が上がる'], '福荫后世，福泽绵延。': [null, '後の世まで福が絶えない'], '子孙繁盛，福荫后世': [null, '子孫が栄え、後の世まで福が及ぶ'], '福荫后世，泽披众生': [null, '後の世まで福が及び、人々にも恵みが行き渡る'],
	'腾达显贵，光耀门楣': [null, '出世して家の誉れとなる'], '子秀孙贤，才人辈出': [null, '子も孫も優れ、人材が続く'], '世代福禄，天赐禄勋': [null, '代々福禄に恵まれ、天から禄を賜る'], 子孙发福: [null, '子孫が栄える'], '福寿延年，世享福禄': [null, '長寿と福に恵まれ、代々その恩恵を受ける'],
	'诸神守护，子孙安康': [null, '神々に守られ、子孫が健やか'], 子孙繁盛: [null, '子孫が栄える'], '人才辈出，孝德永存': [null, '人材が続き、孝の徳が受け継がれる'], '后嗣绵延，出类拔萃': [null, '跡継ぎが絶えず、抜きん出た者が出る'], '庇荫后代，子孙显达': [null, '後の代を守り、子孫が出世する'], '光耀门楣，世代荣昌': [null, '家の誉れとなり、代々栄える'],
	'门高驷马，秀启文龙。': [null, '家格が高まり、学問で名を上げる'], '点石成金，如意吉祥': [null, '何事も利に変わり、思い通りに運ぶ'], '点石成金，千祥云集': [null, '何事も利に変わり、めでたいことが集まる'],
	'万煞齐消，千祥云集': [null, 'あらゆる凶殺が消え、めでたいことが集まる'], '千祥云集，百业祯祥。': [null, 'めでたいことが集まり、どの仕事も吉'], 千祥云集: [null, 'めでたいことが集まる'], '人才辈出，华丽堂皇': [null, '人材が続き、家が華やぐ'], '人才辈出，财禄丰盈': [null, '人材が続き、財禄が満ちる'], '子孙贵显，福禄绵延': [null, '子孫が高い地位に就き、福禄が続く'],
	'家宅兴隆，既尊且贵': [null, '家が栄え、尊ばれる'], 富贵双全: [null, '富も地位も備わる'], '富贵绵延，贵且有寿': [null, '富貴が続き、長寿も得る'], '富贵逼人，财福满门': [null, '富貴が押し寄せ、家に財と福が満ちる'], '崇基永固，鸿图无疆': [null, '土台が揺るがず、大きな計画が広がる'], '文运昌隆，聪慧勤学。': [null, '学業運が盛んで、聡明で勤勉'], '最宜克绍箕裘，忠孝见闻，功名显达': [null, '家業を継ぐのに最適。忠孝で知られ、功名を得る'],
	'民富安康，福禄绵延': [null, '豊かで安らか、福禄が続く'], '瑞气东来，财星拱照': [null, '瑞気が訪れ、財の星に照らされる'], '瑞气盈门，富贵无疆': [null, '家に瑞気が満ち、富貴が尽きない'], '瑞霭临门，子孙贵盛': [null, '家に瑞気が訪れ、子孫が栄える'], '福禄双全，最宜商贾。': [null, '福と禄が揃い、商売に最適'], '福禄寿考，长发祯祥': [null, '福禄長寿、吉事が長く続く'], 福禄绵延: [null, '福禄が続く'], 财福绵延: [null, '財と福が続く'],
	'贵显于时，众仁爱戴': [null, '高い地位に就き、人々に慕われる'], '贵显于时，利济百世': [null, '高い地位に就き、後の世まで人を助ける'], '迎祥纳福，长乐永康': [null, '吉を迎え福を納め、末永く安らか'], '重礼尊卑，延寿之功，得享遐龄': [null, '礼を重んじ、長寿を得る'], '金玉满堂，声誉名扬': [null, '財宝が家に満ち、名声が広まる'], '门弟昌荣，基业永固': [null, '一門が栄え、家業が長く固まる'], '门迎洪福，再创巅峰，最宜安床': [null, '大きな福を迎え、再び盛り返す。寝台を据えるのに最適'],
	'降福降煞，人财兴旺。': [null, '福を授け凶殺を抑え、人も財も栄える'], '鸿运即来，最宜安灶': [null, '幸運がすぐ訪れる。かまどの据え付けに最適'], '龙门启秀，骏业发祥': [null, '登竜門が開け、事業が興る'],
	'俊秀英挺，志节昂扬，开大业享荣名。': [null, '容姿も志も優れ、大業を興して名声を得る'], '品学兼优，才德兼具，位居高津。': [null, '人柄も学問も優れ、才と徳を備えて要職に就く'], '容貌清秀，性情温厚，福寿连绵': [null, '容貌すぐれ、温厚で、福と寿が続く'], '才大志刚，机谋远虑，栋梁之才，人中之龙。': [null, '才も志も大きく、先を見通す。国を支える器'], '文高采华，威权服众，成就远大，爵禄昌荣。': [null, '文才と威厳で人を従え、大成して爵禄に恵まれる'], '有中正之德，位居显达，有福有寿，名利双收。': [null, '中正の徳があり、高い地位に就き、福と寿、名と利をともに得る'],
	'气宇轩昂，才华洋溢，聪慧勤学，文章贵显，福禄昌荣。': [null, '堂々として才に溢れ、聡明で勤勉。文筆で世に出て福禄に恵まれる'], '气宇轩昂，英华昂扬，有才有德，富贵之命。': [null, '堂々として英気に満ち、才も徳もある富貴の命'], '气宇非凡，建丰功伟业之材，富贵双全': [null, '並外れた気概で偉業を成す器。富も地位も備わる'], '英姿焕发，得富得贵，多福多寿，为领袖之才': [null, '英気に溢れ、富貴と福寿を得る。人を率いる器'], '英挺俊拔，有智有谋，忠孝节议，统御之才': [null, '優れた容姿と智謀、忠孝を備え、人を統べる器'],
	'作事出门，推合阴阳，营谋媒娶，起造营昌，子孙官贵。禄遇时良。': ['Set out and act: yin and yang agree. Good for plans, matchmaking and building; descendants rise to office. A fine hour for gain.', '事を起こし外出してよい。陰陽が合い、縁談・商談・建築が栄え、子孫が官に就く。禄を得る良い時'],
	'有人穿紫或是皂衣。前有大坑，后有白虎，凶恶相及，不宜嫁娶，休去远行，凡事难遇。': ['Someone in purple or black appears. A pit ahead, a tiger behind: do not marry or travel far; little succeeds.', '紫か黒の衣の人が現れる。前に大穴、後ろに白虎。婚礼も遠出も避ける。何事も叶いにくい'],
	'日月左前，光明丽天。驷马时从，千事皆好。非但殡葬，亦宜修造。': ['Sun and moon ahead, a bright sky, horses in attendance: all is good, for burial and for building alike.', '日月が前に輝き、四頭立ての馬が従う。万事よし。葬儀だけでなく造作にもよい'],
	'出遇财珍，兼逢酒食。营谋起造，必遇贵人。交易婚姻，得宜获福。': ['Going out brings valuables, wine and food. Plans and building meet a benefactor; trade and marriage bring blessings.', '外出して財や酒食に出会う。計画や建築では必ず貴人に会い、取引も縁談も福を得る'],
	'死尸在前，病符在后。营谋嫁娶，所求灾咎。若遇此时，不获良久。': ['A corpse ahead, sickness behind. Plans and marriage bring calamity; nothing good lasts.', '前に屍、後ろに病符。計画や縁談は災いを招く。この時に当たれば長くは続かない'],
	'不宜嫁娶，万事吉昌。若遇此时，必要升官。': ['Not for marriage; all else prospers. This hour brings promotion.', '婚礼には向かないが、ほかは万事吉。この時に当たれば必ず昇進する'],
	'俱是凶兆，不是吉祥。故难动用，守静为良。': ['All bad omens. Hard to act; best to stay still.', 'すべて凶兆。動くのは難しく、静かに守るのがよい'],
	'前有律梁，后有猪羊。若遇此时，万事俱殃。': ['Barriers ahead, pigs and sheep behind. In this hour everything goes wrong.', '前に梁、後ろに豚と羊。この時に当たれば万事に災いがある'],
	'此时所游，青云上益。百事吉昌，不敢移改。': ['Setting out now lifts you to the clouds. All goes well; do not change the hour.', 'この時に出れば青雲に乗る。万事吉。時を改めてはならない'],
	'乘车驾马，携酒相看。万事皆吉，必遇平安。': ['Carriage and horses, wine in hand: all is good, and the way is safe.', '車馬に乗り、酒を携えて訪ねる。万事吉で、必ず平安'],
	'万事皆叠，难于远行。功则遇侵，静则安宁。': ['Obstacles pile up; do not travel far. Acting invites attack, stillness brings peace.', '万事が滞り、遠出は難しい。動けば侵され、静かにしていれば安らか'],
	'飞鸟在前，玉士在后。利见长官，嫁娶无咎。': ['Birds ahead, worthy men behind. Good for meeting superiors; marriage is safe.', '前に飛ぶ鳥、後ろに立派な人。上役との面会によく、婚礼にも障りがない'],
	'见四足物，百事称心。出逢长者，更遇知音。': ['Four-footed animals appear: all goes as wished. You meet an elder and a true friend.', '四つ足の物を見れば万事思い通り。年長者に会い、知己にも出会う'],
	'以上诸时，此时最吉。但试其事，万无一失。': ['The best hour of all. Try anything: it cannot fail.', 'すべての時のうち最も吉。何を試みても失敗がない'],
	'福荫后世，福泽绵延': [null, '後の世まで福が絶えない'],
};

// ── 奇门叠数十五首:出门会遇见什么
const OMENS = {
	'十三遁甲见阴阳，西北乾宫老妇娘。手持棉布将小女，此时有应主亨昌。': ['In the northwest an old woman with cotton cloth leads a girl; when this appears, all prospers.', '北西に、綿布を持ち娘を連れた老婦人。これに会えば栄える'],
	'遁甲俱十四，东北有人至。白马或青驴，弓箭身穿紫。': ['Someone comes from the northeast on a white horse or dark donkey, with bow and arrows, dressed in purple.', '北東から人が来る。白馬か青驢に乗り、弓矢を持ち紫の衣'],
	'南方有少女，牵半抱婴儿。东方车与马，更有男赶来。': ['In the south a young woman holds a baby; from the east come a carriage and horses, and a man hurrying.', '南に赤子を抱いた若い女。東に車馬、男も駆けて来る'],
	'东北有禽蜚，西北白色衣。老人持杖橛，脱却西黄衣。': ['Birds in the northeast, white clothes in the northwest; an old man with a staff, a yellow robe laid aside in the west.', '北東に鳥、北西に白い衣。杖を持つ老人、西に黄の衣を脱ぐ人'],
	'西北风雨云，西方孝服子。两个驾车人，十七必逢是。': ['Wind, rain and cloud in the northwest, a mourner in the west, two people driving a cart.', '北西に風雨の雲、西に喪服の人。車を御する二人に会う'],
	'南方有少妇，太子或青驴。东主忽见行，克应必无疑。': ['In the south a young wife, a young lord or a dark donkey; the host suddenly appears on the road.', '南に若妻、貴公子か青驢。主人がふいに道に現れる'],
	'鸦鹃并弓弩，铜铁东方舞。更有著白衣，西方唤驴狗': ['Crows and cuckoos, bows and crossbows; metal flashes in the east; someone in white calls donkeys and dogs in the west.', '鴉と郭公、弓と弩。東に銅鉄が舞い、西で白衣の人が驢馬や犬を呼ぶ'],
	'北方有人驴，乾方僧道尼。屠赶猪羊去，诸凶必应之。': ['A person with a donkey in the north, clergy in the northwest; a butcher drives pigs and sheep.', '北に驢馬を連れた人、北西に僧尼や道士。豚や羊を追う屠殺人'],
	'东方有孝子，更与妇人逢。老人持杖板，西北应乾宫。': ['In the east a mourner meets a woman; in the northwest an old man with a staff.', '東に喪中の人が婦人と会う。北西に杖を持つ老人'],
	'求乞持杖子，西方鼓笛声。坤兑应更寄，提笼有妇人。': ['A beggar with a stick, drum and flute in the west; in the southwest or west a woman with a basket.', '杖を持つ物乞い、西に鼓と笛の音。南西か西に籠を提げた婦人'],
	'男妇携宝剑，南方执铁瓶。文字并猪羊，毁骂并迎门。': ['A man and woman with a sword, an iron jar in the south; writings, pigs and sheep, abuse at the door.', '剣を携えた男女、南に鉄瓶を持つ人。書き物と豚や羊、門前で罵り合い'],
	'南方送祸仙，少女手持钱。兑宫羊又至，物色黑青缠。': ['In the south a rite to send off misfortune, a girl holding money; from the west come sheep, black and dark blue.', '南に厄払いの人、銭を持つ少女。西から羊が来て、黒と青の物'],
	'驴子共猿狲，南方有妇人。西方老人至，克应最为灵。': ['A donkey and a monkey, a woman in the south, an old man from the west.', '驢馬と猿、南に婦人。西から老人が来る'],
	'北方公文行，南方小儿啼。子孙封官禄，大吉不须疑。': ['An official letter on its way in the north, a child crying in the south; descendants receive office: very good.', '北に公文書が行き、南に子の泣き声。子孫が官禄を得て大吉'],
	'白马共紫驴，西方一骑出。东方逢贵人，冠缨来应必。': ['A white horse and a purple donkey; a rider sets out in the west, a dignitary in official cap in the east.', '白馬と紫の驢馬、西に一騎。東で冠をつけた貴人に会う'],
};

export const ALMANAC_TERMS = {
	...OMENS,
	...uses, ...PENGZU, ...ANIMALS, ...GUA, ...SIDE, ...LUCK, ...SAYINGS,
	黄历: ['Chinese Almanac', '中国暦'], 老黄历: ['Traditional Almanac', '伝統的な暦（老黄暦）'], 农历: ['Lunar Calendar', '旧暦'], 通书择日: ['Tong Shu Date Selection', '通書の日取り'], 日子馆: ['Date Studio', '個人向け吉日選び'],
	宜忌: ['Good For & Avoid', '宜と忌'], '#宜忌': ['Good For & Avoid', '宜と忌'], 宜: ['Good For', '宜'], 忌: ['Avoid', '忌'], 无: ['None', 'なし'],
	时辰吉凶: ['Hours', '時刻の吉凶'], 时辰: ['Hour', '時'], 时段: ['Clock Time', '時刻'], 时: ['Hour', '時'], 冲: ['Clash', '冲'], 吉凶: ['Luck', '吉凶'],
	值日诸神: ['Officer & Stars', '当日の暦注'], '#值日诸神': ['Day Officers & Stars', '当日の暦注'], 项: ['Cycle', '暦注'], 值: ['Today', '当日'], 所属: ['Group', '区分'], 建除: ['Day Officer', '十二直'], 黄黑道: ['Yellow / Black Path', '黄道・黒道'], 二十八宿: ['28 Mansions', '二十八宿'],
	紫白九星: ['Purple-White Star', '日家九星'], 乌兔九星: ['Wu Tu Star', '烏兎九星'], 计都: ['Ketu', '計都'], 罗喉: ['Rahu', '羅睺'], 日纳音: ['Day Na Yin', '日の納音'], 年纳音: ['Year Na Yin', '年の納音'],
	'#冲煞与方位': ['Clash & Directions', '冲殺と方位'], 冲煞与方位: ['Clash & Directions', '冲殺と方位'], 方位: ['Direction', '方位'], 卦: ['Gua', '卦'], 吉神: ['Good', '吉神'], 凶煞: ['Bad', '凶殺'], 动土: ['Digging', '動土'], 六合: ['Six Harmony', '六合'],
	阳贵人: ['Yang Noble', '陽貴神'], 阴贵人: ['Yin Noble', '陰貴神'], 日煞: ['Day Sha', '日殺'], 劫煞: ['Robbery Sha', '劫殺'], 日冲: ['Day Clash', '日の冲'], 三煞: ['Three Sha', '三殺'], 胎神: ['Fetus God', '胎神'], 日禄: ['Day Lu', '日禄'],
	'#吉神凶煞': ['Good & Bad Spirits of the Day', '吉神と凶殺'], 吉神宜趋: ['Auspicious', '吉神'], 凶煞宜忌: ['Inauspicious', '凶殺'], 小时: ['Xiao Shi', '小時'], 阴德: ['Yin De', '陰徳'],
	'#彭祖百忌': ['Peng Zu Taboos', '彭祖百忌'], '#时令': ['Season', '季節'], 物候: ['Pentad', '七十二候'], 数九: ['Nine Nines', '数九'], 三伏: ['Dog Days', '三伏'], 六曜: ['Rokuyo', '六曜'], 节候: ['Solar Term', '節気'], 奇门年卦: ['Qi Men Year Gua', '奇門の年卦'],
	年度吉日: ["Year's Best Days", '年間の吉日'], 合参: ['Read With', '併用'], 历算经度: ['Longitude', '計算経度'], 节气朔望: ['Terms & Moon', '節気と朔望'], 朔: ['New Moon', '朔'], 望: ['Full Moon', '望'],
	'宜忌须与坐向、主事年命合参，忌逢关键凶煞': ['Weigh against the sitting direction and the birth year of the person concerned; avoid days with a key Sha', '座向と当主の生まれ年を併せて見る。要となる凶殺は避ける'],
	'须与老黄历日课、坐向、主事年命合参': ['Weigh against the daily almanac, the sitting direction and the birth year of the person concerned', '老黄暦の日課、座向、当主の生まれ年を併せて見る'],
	'格内为得分，不含敏感事项，各事取前十二日': ['Cells show scores; the twelve best days per purpose, sensitive purposes left out', '欄内は得点。用事ごとに上位12日、葬儀関係は除く'],
	'交节当日仍作上月，次日起为新月建（历书惯例）；按时刻排盘的八字、奇门等以交节时刻为界，交节当日交节之后已属新月建': ['On the day a solar term begins the almanac still shows the old month; the new month pillar starts the next day. Charts cast by the hour switch at the exact moment.', '節入り当日はまだ前月扱いで、翌日から新しい月建になる（暦書の慣例）。時刻で立てる八字・奇門などは節入りの瞬間に切り替わる'],
	'年柱以立春换年；月柱看当日正午是否已交节。农历年月日以朔望月与置闰为准': ['Year pillar changes at Start of Spring; month pillar is judged at noon of the day. Lunar dates follow the synodic months with leap months', '年柱は立春で改まり、月柱は当日正午の時点で決める。旧暦の年月日は朔望月と閏月による'],
	'历算经度下的真时刻；上弦、望、下弦取日月黄经差 90°、180°、270°，准到分（公历 1583～9999 年）': ['True times for the longitude above; quarters and full moon at Sun–Moon elongation of 90°, 180° and 270°, accurate to the minute (1583–9999)', '上記経度での真の時刻。上弦・望・下弦は日月の黄経差 90°・180°・270° による。分単位（西暦 1583～9999 年）'],
	日期: ['Date', '日付'], 星期: ['Weekday', '曜日'], 日: ['Day', '日'], 整月: ['Whole Month', '月間一覧'], 月历: ['Calendar', '暦（太字は新暦、「日」は旧暦）'], 节气与月相: ['Solar Terms & Moon', '節気と月相'], 值星: ['Star', '値星'], 干支: ['Pillars', '干支'], 生肖: ['Year Animal', 'えと'],
	// 通书
	断: ['Verdict', '判断'], 综断: ['Verdict', '総合判断'], 用事: ['Purpose', '用事'], 用事日期: ['Date', '用事の日'], 流派: ['School', '流派'], 日柱: ['Day Pillar', '日柱'], 月令建除: ['Month & Officer', '月令と十二直'], 金神七煞: ['Jin Shen Qi Sha', '金神七殺'], 三吉星: ['Three Good Stars', '三吉星'], 三煞方: ['Three Sha Side', '三殺方'], 四离四绝: ['Term Eves', '四離・四絶'], 董公断语: ['Dong Gong Text', '董公の断語'],
	通书宜: ['Tong Shu: good', '通書：宜'], 通书忌: ['Tong Shu: avoid', '通書：忌'], 通书宜忌相冲: ['Tong Shu: good and bad conflict', '通書：宜と忌が重なる'], '通书无明确宜忌，参酌董公断语与建除': ['Tong Shu gives no ruling; go by the Dong Gong text and the day officer', '通書に明らかな宜忌なし。董公の断語と十二直を参考にする'],
	按董公逐日断语参酌: ['Go by the Dong Gong text for the day', '董公の日々の断語を参考にする'], '金神七煞值日·大凶切不可犯': ['Jin Shen Qi Sha on duty: very bad, do not use', '金神七殺の値日。大凶、決して用いない'],
	三吉星亦不能解: ['even the Three Good Stars cannot undo it', '三吉星でも解けない'], 能解凶星: ['can undo bad stars', '凶星を解く'], 忌修造动土: ['avoid building and digging', '造作・土を動かすことを避ける'], 本月宜: ['Good Days This Month', '今月の吉日'], 宜忌相冲: ['Conflict', '宜忌が重なる'],
	依据: ['Basis', '根拠'], '玉函天星诀九星飞星·太阳值日上吉·太阴值日次吉': ['Nine stars flown by the Yu Han formula; a Sun day is best, a Moon day next', '玉函天星訣による九星の飛泊。太陽の値日が最も吉、太陰がそれに次ぐ'], '金神七煞·煞贡直星人专·十二月建除逐日宜忌断语': ['Jin Shen Qi Sha, the Three Good Stars, and the day texts for the twelve months', '金神七殺、三吉星、十二か月の日ごとの断語'],
	'天干地支配数叠加 13~27 吉凶，出行择时': ['Numbers of the day and hour stems and branches added up (13–27), for choosing a travel hour', '日時の干支に配した数を足した 13～27 の吉凶。外出の時刻選び'],
	'十六吉曜节气加临·建宅安葬修造造命断语': ['Sixteen lucky stars by solar term, with verdicts for building, burial, renovation and destiny selection', '十六吉曜の節気加臨と、新築・埋葬・造作・造命の断語'],
	'古法只有天帝以节气定日：芒种后四日、大雪后三日；其余十五曜须按七政星历另算': ['Only Tian Di is fixed by solar term: 4 days after Grain in Ear and 3 days after Major Snow; the other fifteen need a planetary ephemeris', '古法で節気から日が決まるのは天帝だけ（芒種の4日後、大雪の3日後）。残る十五曜は七政の暦で別に求める'],
	'六十甲子配六十四卦·五吉·日课吉凶·天人配合': ['Sixty pillars matched to the 64 hexagrams, the five good relations, and the match with the person’s year', '六十甲子に六十四卦を配し、五吉と命主の年との相性を見る'], '坐向之卦须查六十四卦天圆图，此处不计': ['The hexagram of the sitting direction is not included here', '座向の卦はここには含まない'],
	坐向: ['Sitting', '座向'], 加临: ['Arrival', '加臨'], 十二时叠数: ['Stacked Numbers by Hour', '十二時の重ね数'], 叠数: ['Number', '重ね数'], 所见: ['Omen', '見えるもの'], 出行吉时: ['Good Travel Hours', '外出の吉時'], '本日无吉时，宜静守': ['None today; best to stay put', '本日は吉時なし。静かに過ごす'],
	天帝加临: ['Tian Di Arrival', '天帝の加臨'], 非天帝加临之日: ['Not a Tian Di day', '天帝加臨の日ではない'], '制煞解厄，百事吉': ['curbs Sha and lifts misfortune; good for everything', '凶殺を抑え厄を解き、万事吉'], 当日: ['Today', '当日'], 最近: ['Nearest', '最も近い日'], 当年: ['This Year', '今年'], 十六吉曜: ['Sixteen Lucky Stars', '十六吉曜'], 吉曜: ['Star', '吉曜'],
	乌兔值星: ['Wu Tu Star of the Day', '烏兎の値星'], 逐日值星: ['Star by Day', '日ごとの値星'], 月朔: ['First of Lunar Month', '朔日'], 本月太阳日: ['Sun Days', '太陽の日'], 本月太阴日: ['Moon Days', '太陰の日'], 太阳: ['Sun', '太陽'], 太阴: ['Moon', '太陰'], 太阳日: ['Sun day', '太陽の日'], 太阴日: ['Moon day', '太陰の日'], 备注: ['Note', '備考'],
	日课配卦: ['Hexagrams of the Four Pillars', '日課の配卦'], 柱: ['Pillar', '柱'], 年柱: ['Year', '年柱'], 月柱: ['Month', '月柱'], 时柱: ['Hour', '時柱'], 卦数: ['Number', '卦数'], 卦运: ['Period', '卦運'], 对日: ['To the Day', '日との関係'], 仙命: ['Birth Year', '仙命'], 日对仙命: ['day to birth year:', '日から仙命へ'], 时对日: ['hour to day:', '時から日へ'], 所选时辰: ['Chosen Hour', '選んだ時刻'], 格局: ['Pattern', '格局'], 宜用时辰: ['Good Hours', '用いてよい時刻'], 本日无上吉时: ['No very good hour today', '本日は上吉の時刻なし'],
	同旺: ['same strength', '同旺'], 生成: ['generating pair', '生成'], 合十: ['sum of ten', '合十'], 生入: ['generates in', '生入'], 克入: ['controls in', '剋入'], 生出: ['generates out', '生出'], 克出: ['controls out', '剋出'],
	// 日子馆
	事项: ['Purpose', '用事'], 年份: ['Year', '年'], 入榜: ['Shown', '掲載'], 取前: ['top', '上位'], 全年候选: ['Candidates in Year', '年間候補'], 当事人八字: ['People & Their Charts', '当事者の四柱'], 当事人: ['Person', '当事者'], 年命: ['Birth Year', '年命'], 旺衰: ['Strength', '旺衰'], 喜用: ['Helpful', '喜用神'], 合婚: ['Match', '相性'], 甲方: ['Party A', '甲'], 乙方: ['Party B', '乙'], 本人: ['Self', '本人'], 配偶: ['Spouse', '配偶者'], 家人: ['Family', '家族'], 命主: ['Person', '命主'],
	吉日榜: ['Best Days', '吉日一覧'], 次: ['No.', '順'], 值神: ['Path God', '値神'], 宿: ['Mansion', '宿'], 神煞: ['Spirits', '神殺'], 综分: ['Score', '点'], 无冲无扶: ['neutral', '影響なし'], 刑本命: ['Punishment', '刑'], 冲日柱: ['Day Clash', '日柱冲'], 值太岁: ['Tai Sui', '太歳'], 得分缘由: ['Reasons', '理由の見方'], '喜为日柱五行生扶用神，忌为日柱五行属忌神，三合、六合指日支与本命年支': ['“+” the element of the day supports the Useful God, “−” it is Unfavorable; Three and Six Harmony and Punishment are between the day branch and the birth-year branch', '「＋」は日柱の五行が用神を助ける、「−」は忌神にあたる。三合・六合・刑は日支と本命の年支の関係'],
	命主得分与缘由: ['Personal Scores & Reasons', '命主ごとの得点と理由'], 所选吉日: ['Chosen Day', '選んだ吉日'], 本命分: ['Personal Score', '本命の点'],
	'通书分（事项宜日、建除吉位、黄道，减关键凶煞）加各命主本命分': ['Almanac points (suited to the purpose, good officer, Yellow Path, minus key Sha) plus the personal score of each person', '通書の点（用事に宜しい日・吉の十二直・黄道、要の凶殺は減点）に、命主ごとの点を加える'],
	'冲本命年支者淘汰；日柱五行生扶用神加分，属忌神减分；多命主取交集；婚嫁以女命为重': ['Days that clash with a birth-year branch are dropped; the day pillar scores up when it supports the Useful God and down when it is Unfavorable; with several people a day must suit all; weddings weigh the bride most', '本命の年支を冲する日は除外。日柱の五行が用神を助ければ加点、忌神なら減点。複数人のときは全員に合う日を採り、婚礼は女性側を重く見る'],
	四柱卦运皆同: ['all four pillars share one period', '四柱の卦運がすべて同じ'],
};
// 节气盘:星盘的词另有一份,这里只放节气与宿盘自己的
export const JIEQI_TERMS = {
	节气盘: ['Solar Term Chart', '節気盤'], '#二十四节气': ['The 24 Solar Terms', '二十四節気'], 节气: ['Solar Term', '節気'], 太阳黄经: ['Sun Longitude', '太陽黄経'], 交节时刻: ['Exact Time', '節入り時刻'], 当令节气: ['Current Term', '現在の節気'], 下一节气: ['Next Term', '次の節気'],
	年柱: ['Year', '年柱'], 月柱: ['Month', '月柱'], 日柱: ['Day', '日柱'], 时柱: ['Hour', '時柱'], 年份: ['Year', '年'], 地点: ['Place', '場所'],
	交节: ['Exact Time', '節入り'], 春分盘: ['Spring Equinox Chart', '春分図'], 夏至盘: ['Summer Solstice Chart', '夏至図'], 秋分盘: ['Autumn Equinox Chart', '秋分図'], 冬至盘: ['Winter Solstice Chart', '冬至図'],
	春分宿盘: ['Spring Equinox: 28 Mansions', '春分・二十八宿'], 夏至宿盘: ['Summer Solstice: 28 Mansions', '夏至・二十八宿'], 秋分宿盘: ['Autumn Equinox: 28 Mansions', '秋分・二十八宿'], 冬至宿盘: ['Winter Solstice: 28 Mansions', '冬至・二十八宿'],
	宫位: ['Branch', '宮'], 星次: ['Station', '十二次'], 入宿度: ['Degree in Mansion', '入宿度'], 二十八宿: ['Mansion', '二十八宿'], 星曜: ['Star', '星'],
};
const XIU = { 角: 'Jiao', 亢: 'Kang', 氐: 'Di', 房: 'Fang', 心: 'Xin', 尾: 'Wei', 箕: 'Ji', 斗: 'Dou', 牛: 'Niu', 女: 'Nü', 虚: 'Xu', 危: 'Wei (Danger)', 室: 'Shi', 壁: 'Bi (Wall)', 奎: 'Kui', 娄: 'Lou', 胃: 'Wei (Stomach)', 昴: 'Mao', 毕: 'Bi (Net)', 觜: 'Zi', 参: 'Shen', 井: 'Jing', 鬼: 'Gui', 柳: 'Liu', 星: 'Xing', 张: 'Zhang', 翼: 'Yi', 轸: 'Zhen' };
const T = (t, x)=>t(x);
const DAYS = '初一 初二 初三 初四 初五 初六 初七 初八 初九 初十 十一 十二 十三 十四 十五 十六 十七 十八 十九 二十 廿一 廿二 廿三 廿四 廿五 廿六 廿七 廿八 廿九 三十'.split(' ');
export const JIEQI_PATTERNS = [[new RegExp(`^([${Object.keys(XIU).join('')}])宿$`), (m)=>XIU[m[1]], null]];
// 择吉读数里的百忌连写、没有逗号:「百忌:甲不开仓财物耗散」
const TABOO = Object.keys(PENGZU).reduce((o, k)=>({ ...o, [k.replace(/，/g, '')]: PENGZU[k] }), {});
const tabooDay = (c)=>(GAN.includes(c) ? 'stem' : 'branch');
export const ALMANAC_PATTERNS = [
	[/^百忌[:：](.)(不.+)$/, (m)=>{ const x = TABOO[m[2].replace(/，/g, '')]; return x ? `Peng Zu taboo (day ${tabooDay(m[1])} ${m[1]} ${pinyinOf(m[1])}): ${x[0]}` : m.input; }, (m)=>{ const x = TABOO[m[2].replace(/，/g, '')]; return x ? `百忌：${m[1]}の日は${x[1]}` : m.input; }],
	LUNAR_DATE,
	[new RegExp(`^([${GAN.join('')}])([木火土金水])用事$`), (m, t)=>`${T(t, m[1])} ${T(t, m[2])} in command`, (m, t)=>`${m[1]}${T(t, m[2])}が司令`],
	[/^(.)宿([吉凶])$/, null, (m, t)=>`${T(t, `${m[1]}宿`)}（${m[2]}）`],
	[/^(初.|十.|廿.|二十|三十)$/, null, (m)=>`${DAYS.indexOf(m[1]) + 1}日`],
	[new RegExp(`^(${GZ_RE})年(闰?)([正二三四五六七八九十冬腊])月(初.|十.|廿.|二十|三十)$`), null, (m)=>`${m[1]}年 旧暦${m[2] ? '閏' : ''}${'正二三四五六七八九十冬腊'.indexOf(m[3]) + 1}月${DAYS.indexOf(m[4]) + 1}日`],
	[/^(\d)宫$/, (m)=>`Palace ${m[1]}`, (m)=>`${m[1]}宮`],
	[/^两分法作(.)$/, (m, t)=>`two-way scheme: ${T(t, m[1])}`, (m)=>`二分法では${m[1]}`],
	[/^(.{2})前一日为(四离|四绝)$/, (m, t)=>`the day before ${T(t, m[1])} is a ${m[2] === '四离' ? 'Separation' : 'Extinction'} day`, (m, t)=>`${T(t, m[1])}の前日は${m[2] === '四离' ? '四離' : '四絶'}`],
	[/^(.{2})后忌修造动土$/, (m, t)=>`avoid building and digging after ${T(t, m[1])}`, (m, t)=>`${T(t, m[1])}以後は造作・土を動かすことを避ける`],
	[/^(煞贡|直星|人专)值日·最吉三星，能解凶星$/, (m, t)=>`${T(t, m[1])} on duty: one of the three best stars, undoes bad stars`, (m, t)=>`${T(t, m[1])}の値日。最も吉の三星で、凶星を解く`],
	[/^(芒种|大雪)\+(\d)日$/, (m, t)=>`${T(t, m[1])} +${m[2]} d`, (m, t)=>`${T(t, m[1])}の${m[2]}日後`],
	[/^(\d+) 天(前|后)$/, (m)=>`${m[1]} days ${m[2] === '前' ? 'before' : 'after'}`, (m)=>`${m[1]}日${m[2] === '前' ? '前' : '後'}`],
	[/^([木火土金水])(喜|忌)$/, (m, t)=>`${T(t, m[1])} ${m[2] === '喜' ? '+' : '−'}`, (m)=>`${m[1]}${m[2] === '喜' ? '＋' : '−'}`],
	[/^([+-])([木火土金水])$/, (m, t)=>`${T(t, m[2])} ${m[1] === '+' ? '+' : '−'}`, null],
	[new RegExp(`^[${ZHI.join('')}](三合|六合)$`), (m)=>(m[1] === '三合' ? 'Three Harmony' : 'Six Harmony'), (m)=>m[1]],
	[/^:(.+)$/, (m)=>({ 三合: 'Three Harmony', 六合: 'Six Harmony', 刑本命: 'Punishment', 冲日柱: 'Day Clash', 值太岁: 'Tai Sui' }[m[1]] || m[1]), null],
	[/^(闰?)([正二三四五六七八九十冬腊])月(初.|十.|廿.|二十|三十)$/, null, (m)=>`${m[1] ? '閏' : ''}${'正二三四五六七八九十冬腊'.indexOf(m[2]) + 1}月${DAYS.indexOf(m[3]) + 1}日`],
	[new RegExp(`^历书按日，本日整日记(${GZ_RE})月(?:、(${GZ_RE})年)?；按时刻排的盘在交节前仍属上一(?:年、上一)?月$`), (m, t)=>`The almanac goes by whole days: all of today counts as ${T(t, m[1])} month${m[2] ? `, ${T(t, m[2])} year` : ''}; a chart cast by the hour before the solar term still belongs to the previous month${m[2] ? ' and year' : ''}`, (m)=>`暦書は日単位で、本日は終日${m[1]}月${m[2] ? `・${m[2]}年` : ''}とする。時刻で立てる盤は、節入り前ならまだ前の${m[2] ? '年・' : ''}月に属する`],
	[/^卦不出位·一气清纯$/, ()=>'All within one hexagram: one clear breath', ()=>'卦が位を出ない・一気清純'],
	[/^玄空挨星·卦运合十$/, ()=>'Xuan Kong stars: periods sum to ten', ()=>'玄空挨星・卦運合十'],
];
