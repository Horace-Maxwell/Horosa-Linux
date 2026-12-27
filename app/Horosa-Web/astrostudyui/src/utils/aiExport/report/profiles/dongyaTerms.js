// 东亚诸术报告的译法。带前缀的词只为把一词多义分开,中文版照样印后半截。
const B = '子丑寅卯辰巳午未申酉戌亥';
const PY = ['Zi', 'Chou', 'Yin', 'Mao', 'Chen', 'Si', 'Wu', 'Wei', 'Shen', 'You', 'Xu', 'Hai'];
const group = (p, o)=>Object.keys(o).reduce((a, k)=>({ ...a, [`${p}·${k}`]: o[k] }), {});
const EL = { 木: ['Wood', '木'], 火: ['Fire', '火'], 土: ['Earth', '土'], 金: ['Metal', '金'], 水: ['Water', '水'], 铁: ['Iron', '鉄'], '天(铁)': ['Sky (Iron)', '天（鉄）'], '山(土)': ['Mountain (Earth)', '山（土）'], '天（铁）': ['Sky (Iron)', '天（鉄）'], '山（土）': ['Mountain (Earth)', '山（土）'], '风(木)': ['Wind (Wood)', '風（木）'], '风（木）': ['Wind (Wood)', '風（木）'] };
const QI = { 厥阴风木: ['Jueyin Wind-Wood', '厥陰風木'], 少阴君火: ['Shaoyin Sovereign Fire', '少陰君火'], 少阳相火: ['Shaoyang Ministerial Fire', '少陽相火'], 太阴湿土: ['Taiyin Damp-Earth', '太陰湿土'], 阳明燥金: ['Yangming Dry-Metal', '陽明燥金'], 太阳寒水: ['Taiyang Cold-Water', '太陽寒水'] };
const LUM = { 日曜: ['Sunday', '日曜'], 月曜: ['Monday', '月曜'], 火曜: ['Tuesday', '火曜'], 水曜: ['Wednesday', '水曜'], 木曜: ['Thursday', '木曜'], 金曜: ['Friday', '金曜'], 土曜: ['Saturday', '土曜'] };
const DIR = { 北: ['north', '北'], 南: ['south', '南'], 东: ['east', '東'], 西: ['west', '西'], 东北: ['northeast', '北東'], 东南: ['southeast', '南東'], 西北: ['northwest', '北西'], 西南: ['southwest', '南西'] };
const NUM = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const HUE = { 白: 'White', 黑: 'Black', 碧: 'Jade', 绿: 'Green', 黄: 'Yellow', 赤: 'Red', 紫: 'Purple', 蓝: 'Blue', 红: 'Red' };
const HUE_JA = { 黑: '黒', 绿: '緑', 蓝: '青', 红: '赤', 黄: '黄' };
const ANIMAL = { 鼠: ['Mouse', '鼠'], 牛: ['Ox', '牛'], 虎: ['Tiger', '虎'], 兔: ['Hare', '兎'], 龙: ['Dragon', '龍'], 蛇: ['Snake', '蛇'], 马: ['Horse', '馬'], 羊: ['Sheep', '羊'], 猴: ['Monkey', '猿'], 鸡: ['Bird', '鳥'], 狗: ['Dog', '犬'], 猪: ['Boar', '猪'] };
const TONE = { 角: 'Jue', 徵: 'Zhi', 宫: 'Gong', 商: 'Shang', 羽: 'Yu' };
const ORD = { 初: 1, 二: 2, 三: 3, 四: 4, 五: 5, 终: 6 };
const step = (c, last)=>(c === '终' ? last : ORD[c]);
const REL = { 冲: ['clash', '冲'], 自刑: ['self-punishment', '自刑'], 三刑: ['Three Punishments', '三刑'], 穿: ['harm', '害'], 刑: ['punishment', '刑'], 害: ['harm', '害'], 破: ['destruction', '破'] };

export const DONGYA_TERMS = {
	东亚诸术: ['East Asian Systems', '東アジア諸術'], 干支: ['Pillars', '干支'], 柱: ['Pillar', '柱'], 星: ['Planet', '星'], 卦: ['Trigram', '卦'], 数: ['Number', '数'], 年: ['Year', '年'], 曜: ['Day', '曜'], 宿: ['Mansion', '宿'], 周岁: ['full years', '満'],
	藏占流年: ['Tibetan Year Parkha', '蔵占の流年八卦'], 洛书当年数: ['Lo Shu Number', '洛書の当年数'], 流年运气: ['Qi of the Year', '流年の運気'], 现行运气: ['Current Phase', '現在の運と気'], 天中杀: ['Tenchusatsu (Void)', '天中殺'], 易卦推运: ['Hexagram of Today', '易卦の推運'], 环位: ['gate', '環位'],
	藏历与藏占: ['Tibetan Calendar and Astrology', '蔵暦と蔵占'], 出生藏历: ['Tibetan Birth Date', '出生の蔵暦'], 真太阳: ['True Sun', '真太陽'], 出生日八卦: ['Birth Parkha', '出生日の八卦'], 流年八卦: ['Year Parkha', '流年の八卦'], 九宫: ['Mewa', '九宮'], 魂命煞: ['Vital Points', '魂・命・殺'],
	...group('九宫', { 本命: ['Natal', '本命'], 当年: ['Year', '当年'], 生命力: ['Life Force', '生命力'], 个人力: ['Power', '個人力'], 下降: ['Descending', '下降'], 太阴日: ['Lunar Day', '太陰日'], 历日: ['Weekday', '暦日'] }),
	...group('魂命', { 魂: ['Soul (La)', '魂（ラ）'], 命: ['Life (Sog)', '命（ソク）'], 力: ['Power', '力'], 凶: ['Adverse', '凶'], 魔: ['Demon', '魔'], 煞: ['Enemy', '殺'] }), ...LUM, ...group('行', EL), ...group('蕃行', EL), ...group('方', DIR), ...group('六气', QI),
	算命学与蒙古占星: ['Sanmeigaku and Mongolian Zurkhai', '算命学とモンゴル占星'], 藏干: ['Hidden Stem', '蔵干'], 藏干取: ['Layer', '蔵干の層'], ...group('藏', { 初元: ['Shogen (first)', '初元'], 中元: ['Chugen (middle)', '中元'], 本元: ['Hongen (main)', '本元'] }), 节入: ['Since Solar Term', '節入り'], 三支关系: ['Branch Relations', '三支の関係'], 蒙古年月支: ['Year and Month Animals', '年支と月支'], 相位: ['phase', '相位'],
	...group('支位', { 日年: ['Day–Year', '日支と年支'], 日月: ['Day–Month', '日支と月支'], 月年: ['Month–Year', '月支と年支'] }), ...group('合会', { 六合: ['six-harmony', '六合'], 三合: ['trine', '三合'], 半合: ['half trine', '半合'], 方合: ['directional', '方合'], 冲: ['clash', '冲'], 刑: ['punishment', '刑'], 害: ['harm', '害'], 破: ['destruction', '破'] }),
	...group('隔', { 同支: ['same sign', '同支'], 相邻: ['adjacent', '隣り合う'], 隔一支: ['one apart', '一支おき'], 隔二支: ['two apart', '二支おき'], '隔三支(三合位)': ['three apart (trine)', '三支おき（三合）'], '隔三支（三合位）': ['three apart (trine)', '三支おき（三合）'], 隔四支: ['four apart', '四支おき'], 对冲: ['opposite', '対冲'] }),
	九星气学与洛书流年: ['Nine Star Ki and Lo Shu Years', '九星気学と洛書の流年'], 本命星: ['Natal Star', '本命星'], 月命星: ['Month Star', '月命星'], 日命星: ['Day Star', '日命星'], 立春年: ['Solar Year', '立春年'], 洛书中宫: ['Lo Shu Center', '洛書の中宮'], 洛书身位: ['Body Place', '身体の位置'], 当年数: ['Number', '当年数'],
	...group('身', { 头: ['Head', '頭'], 左肩: ['L Shoulder', '左肩'], 右肩: ['R Shoulder', '右肩'], 胸: ['Chest', '胸'], 左手: ['L Hand', '左手'], 右手: ['R Hand', '右手'], 腹: ['Belly', '腹'], 左脚: ['L Foot', '左足'], 右脚: ['R Foot', '右足'] }),
	五运六气: ['Five Movements and Six Qi', '五運六気'], 中运: ['Year Movement', '中運'], 司天: ['Controlling Heaven', '司天'], 在泉: ['at the Spring', '在泉'], 运与气: ['Movement vs. Qi', '運と気'], 同化与平气: ['Assimilation', '同化と平気'], 出生年: ['Birth Year', '出生年'], 五运: ['Phase', '五運'], 六气: ['Six Qi', '六気'], '#出生年的运与气': ['Movements and Qi of the Birth Year', '出生年の運と気'], 主运: ['Host', '主運'], 客运: ['Guest', '客運'], 主气: ['Host Qi', '主気'], 客气: ['Guest Qi', '客気'], 客主加临: ['Guest over Host', '客主加臨'], 起: ['From', '開始'], 出生落在: ['Born in', '出生時'], 出生年起: ['Birth Year Starts', '出生年の開始'], 流年起止: ['This Year Runs', '流年の期間'], 大寒: ['Great Cold', '大寒'],
	...group('关', { 气克运: ['qi controls movement', '気が運を剋す'], 运克气: ['movement controls qi', '運が気を剋す'], 气生运: ['qi feeds movement', '気が運を生む'], 运生气: ['movement feeds qi', '運が気を生む'], 运气同: ['movement and qi alike', '運気同じ'] }),
	...group('同化', { 天刑: ['Heavenly Punishment', '天刑'], 不和: ['Disharmony', '不和'], 小逆: ['Minor Adversity', '小逆'], 顺化: ['Smooth Transformation', '順化'], 天符: ['Heavenly Correspondence', '天符'], 岁会: ['Year Convergence', '歳会'], 同天符: ['Similar Heavenly Correspondence', '同天符'], 同岁会: ['Similar Year Convergence', '同歳会'], 太乙天符: ['Supreme Correspondence', '太乙天符'] }),
	...group('平', { 非平气: ['not balanced', '平気でない'], '平气(太过被司天所抑)': ['balanced (excess held by heaven)', '平気（太過が司天に抑えられる）'], '平气(不及得司天之助)': ['balanced (shortfall helped by heaven)', '平気（不及を司天が助ける）'], '平气(不及得岁支之助)': ['balanced (shortfall helped by the branch)', '平気（不及を歳支が助ける）'] }),
	...group('临', { 相得: ['agree', '相得'], 不相得: ['disagree', '不相得'], 客生主: ['guest feeds host', '客が主を生む'], 主生客: ['host feeds guest', '主が客を生む'], '客胜主(从)': ['guest beats host (follows)', '客が主に勝つ（従）'], '主胜客(逆)': ['host beats guest (reverses)', '主が客に勝つ（逆）'], 同气: ['same qi', '同気'], '君位臣(顺)': ['sovereign over minister (smooth)', '君が臣の位に臨む（順）'], '臣位君(逆)': ['minister over sovereign (reverse)', '臣が君の位に臨む（逆）'] }),
	易卦星盘: ['Hexagram Chart of the Planets', '易卦の星盤'], 度卦: ['By Degree', '度の卦'], 座卦: ['By Sign', 'サインの卦'], 宫卦: ['By House', 'ハウスの卦'], 合卦规则: ['How Joined', '卦の合わせ方'], 地平上合上卦: ['above the horizon joins the upper trigram', '地平の上は上卦と合わせる'], '地平上合上卦、地平下合下卦': ['above the horizon joins the upper trigram, below it the lower', '地平の上は上卦、下は下卦と合わせる'],
	换日: ['Day Change', '日の変わり目'], 零点换日: ['at midnight', '零時'], 藏干取法: ['Hidden Stem Rule', '蔵干の取り方'], 按节入后的日数: ['by days since the solar term', '節入り後の日数による'],
};
export const DONGYA_PATTERNS = [
	[/^节后·(.+)·([\d.]+)$/, (m, t)=>`${m[2]} days after ${t(m[1])}`, (m, t)=>`${t(m[1])}の${m[2]}日後`],
	[/^九星·(.)(.)$/, (m)=>`${NUM[m[1]] || m[1]} ${HUE[m[2]] || m[2]}`, (m)=>`${m[1]}${HUE_JA[m[2]] || m[2]}`],
	[/^星数·(\d)(.)$/, (m)=>`${m[1]} ${HUE[m[2]] || m[2]}`, (m)=>`${m[1]}${HUE_JA[m[2]] || m[2]}`],
	[/^遁·([阳阴]遁(?:[上中下]元|闰))$/, (m, t)=>t(m[1]), (m, t)=>t(m[1])],
	[/^藏年·(.)(阳|阴)(.)$/, (m)=>`${m[2] === '阳' ? 'Male' : 'Female'} ${(EL[m[1]] || [m[1]])[0]} ${(ANIMAL[m[3]] || [m[3]])[0]}`, (m)=>`${m[2] === '阳' ? '陽' : '陰'}の${(EL[m[1]] || ['', m[1]])[1]}・${(ANIMAL[m[3]] || ['', m[3]])[1]}`],
	[/^第 (\d+) 胜生周第 (\d+) 年$/, (m)=>`Rabjung ${m[1]}, year ${m[2]}`, (m)=>`第${m[1]}ラプチュン 第${m[2]}年`],
	[/^(.曜)日$/, (m)=>(LUM[m[1]] || [m[1]])[0], (m)=>`${m[1]}日`],
	[/^宿·(.)$/, ()=>'', (m)=>({ 张: '張', 娄: '婁', 轸: '軫', 毕: '畢' }[m[1]] || m[1])],
	[/^运·(太|少)(.)$/, (m)=>`${m[1] === '太' ? 'greater' : 'lesser'} ${TONE[m[2]]}`, (m)=>`${m[1]}${m[2] === '宫' ? '宮' : (m[2] === '徵' ? '徴' : m[2])}`],
	[/^太过·(.)运(太过|不及)$/, (m)=>`${m[2] === '太过' ? 'excess' : 'shortfall'}`, (m)=>`${m[1]}運${m[2] === '太过' ? '太過' : '不及'}`],
	[/^(初|二|三|四|终)运$/, (m)=>`Step ${step(m[1], 5)}`, (m)=>`${m[1] === '终' ? '終' : m[1]}の運`],
	[/^(初|二|三|四|五|终)之气$/, (m)=>`Qi ${step(m[1], 6)}`, (m)=>`${m[1] === '终' ? '終' : m[1]}の気`],
	[/^化·([子丑寅卯辰巳午未申酉戌亥]{2,3})合(.)?$/, (m)=>`${m[1].split('').map((x)=>PY[B.indexOf(x)]).join('-')}${m[2] ? ` to ${(EL[m[2]] || [m[2]])[0]}` : ''}`, (m)=>`${m[1]}${m[2] ? `（${m[2]}に化す）` : '合'}`],
	[/^化·([子丑寅卯辰巳午未申酉戌亥]{2,3})(冲|自刑|三刑|刑|害|穿|破)$/, (m)=>`${m[1].split('').map((x)=>PY[B.indexOf(x)]).join('-')} ${REL[m[2]][0]}`, (m)=>`${m[1]}${REL[m[2]][1]}`],
	[/^卦·(.)$/, (m, t)=>({ 乾: 'Qian (Heaven)', 坤: 'Kun (Earth)', 坎: 'Kan (Water)', 离: 'Li (Fire)', 震: 'Zhen (Thunder)', 巽: 'Xun (Wind)', 艮: 'Gen (Mountain)', 兑: 'Dui (Lake)' }[m[1]] || t(m[1])), (m, t)=>t(m[1])],
	[/^卦名·(.+)$/, (m, t)=>t(m[1]), (m, t)=>t(m[1])],
];
export const dongyaZh = (s)=>{ const n = s.match(/^节后·(.+)·([\d.]+)$/); if(n){ return `${n[1]}后 ${n[2]} 日`; } const m = s.match(/^(?:运|行|卦|方|蕃行|藏年|九宫|星数|宿|魂命|藏|支位|合会|化|隔|九星|遁|身|六气|太过|同化|关|平|临|卦名)·(.+)$/); return m ? m[1] : s; };
