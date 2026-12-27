// 太乙的英日词表:只管报告里自己的说法;断语原句是繁体(见 taiyi.js),译文多数在全站,这里补全站没有的。
import { enT2s } from '../../../scriptConvert/enT2s';
import { pinyinOf } from '../ganzhi';

const YANG = { 阏逢: 'Yanfeng', 旃蒙: 'Zhanmeng', 柔兆: 'Rouzhao', 强圉: 'Qiangyu', 著雍: 'Zhuyong', 屠维: 'Tuwei', 上章: 'Shangzhang', 重光: 'Chongguang', 玄黓: 'Xuanyi', 昭阳: 'Zhaoyang' };
const YIN = { 摄提格: 'Shetige', 单阏: 'Chanyan', 执徐: 'Zhixu', 大荒落: 'Dahuangluo', 敦牂: 'Dunzang', 协洽: 'Xieqia', 涒滩: 'Tuntan', 作噩: 'Zuo’e', 阉茂: 'Yanmao', 大渊献: 'Dayuanxian', 困敦: 'Kundun', 赤奋若: 'Chifenruo' };
const YANG_JA = { 阏逢: '閼逢', 强圉: '強圉', 屠维: '屠維', 昭阳: '昭陽' };
const YIN_JA = { 摄提格: '摂提格', 单阏: '単閼', 执徐: '執徐', 协洽: '協洽', 涒滩: '涒灘', 阉茂: '閹茂', 大渊献: '大淵献', 赤奋若: '赤奮若' };
const SIDE = { 主: ['Host', '主'], 客: ['Guest', '客'] };

export const TAIYI_TERMS = {
	沿用底盘: ['From the Base Chart', '基本の盤のまま'], 其余从盘: ['the rest follow the chart', 'その他は盤のまま'], 按所选流派重算: ['recalculated by the chosen school', '選択した流派で再計算'],
	'三門不具。': ['The Three Gates are not complete.', '三門具わらず。'], '三門具。': ['The Three Gates are complete.', '三門具わる。'],
	岁名: ['Year Name', '歳名'],
	十六宫: ['Sixteen Palaces', '十六宮'], 主客定算: ['Host, Guest and Fixed Counts', '主・客・定の算'], 格局: ['Pattern', '格局'], '#格局': ['Patterns', '格局'], 宿曜: ['Lunar Mansions', '宿曜'], 断法: ['Judgment', '断法'], 断语: ['Reading', '断語'], 诸神之算: ['Counts of the Deities', '諸神の算'], 太岁与限运: ['Tai Sui and Limit Periods', '太歳と限運'], 命法: ['Life Method', '命法'], 十二命宫与行限: ['Twelve Life Palaces and Limits', '十二命宮と行限'], 博弈分析: ['Game Theory Reading', 'ゲーム理論による分析'],
	计式: ['Method', '計式'], 局: ['Ju', '局'], 积数: ['Accumulated Count', '積数'], 积年: ['years', '積年'], 积月: ['months', '積月'], 积日: ['days', '積日'], 积时: ['double-hours', '積時'], 年号: ['Reign Year', '年号'], 分柱: ['Minute Pillar', '分柱'], 五子元局: ['Ju in the Five Zi Epochs', '五子元局'],
	神将: ['Deities and Generals', '神将'], 八门: ['Gate', '八門'], 金函门: ['Jin Han Gate', '金函の門'], 金函星: ['Jin Han Star', '金函の星'], 宫: ['Palace', '宮'], 支: ['Branch', '支'], 天盘: ['Heaven Plate', '天盤'],
	方: ['Side', '側'], 目: ['Eye', '目'], 算: ['Count', '算'], 数理: ['Number Quality', '数理'], 算之所主: ['What the Count Points To', '算の示すこと'], 定方: ['Fixed', '定'], 主方: ['Host', '主'], 客方: ['Guest', '客'], 神: ['Deity', '神'], 宿: ['Mansion', '宿'], 断: ['Reading', '断'], 兵法: ['Method', '兵法'],
	旺: ['Prosperous', '旺'], 相: ['Strong', '相'], 胎: ['Conception', '胎'], 没: ['Sunk', '没'], 死: ['Dead', '死'], 囚: ['Confined', '囚'], 休: ['Resting', '休'], 废: ['Abandoned', '廃'],
	青龙: ['Qing Long', '青龍'], 天空: ['Tian Kong', '天空'], 白虎: ['Bai Hu', '白虎'], 玄武: ['Xuan Wu', '玄武'], 天后: ['Tian Hou', '天后'], 朱雀: ['Zhu Que', '朱雀'], 六合: ['Liu He', '六合'], 勾陈: ['Gou Chen', '勾陳'], 生门: ['Life Gate', '生門'], 五行: ['Wu Xing (deity)', '五行'],
	主将: ['Host General', '主将'], 客将: ['Guest General', '客将'], 将算同宫关系: ['Generals and Counts Sharing a Palace', '将と算の同宮関係'], 多少占胜负: ['Larger or Smaller Count', '多少による勝負'], 阴阳厄会: ['Yin-Yang Calamity', '陰陽の厄会'], 厄会: ['Calamity', '厄の会'], 始击落宫: ['Palace of Shi Ji', '始撃の落宮'], 和: ['He (Harmony)', '和'], 大限: ['Major Limit', '大限'], 小限: ['Minor Limit', '小限'],
	命宫: ['Life Palace', '命宮'], 飞马: ['Flying Horse', '飛馬'], 虚岁: ['Age (count from 1)', '数え年'], 阳九行限: ['Yang Jiu Limit', '陽九の行限'], 百六行限: ['Bai Liu Limit', '百六の行限'],
	'按农历（正月初一换年、农历月）（年计积年、月计积月与五福、游神、阳九、百六、太岁禽星同用农历年）': ['By the lunar calendar: the year changes on the 1st of the 1st lunar month and months are lunar. The year count, month count, Wu Fu, the traveling deities, Yang Jiu, Bai Liu and the Tai Sui mansion all use the lunar year.', '旧暦による（正月一日で年が替わり、月も旧暦の月）。年計の積年、月計の積月、五福、遊神、陽九、百六、太歳の禽星はいずれも旧暦の年を用いる。'],
	'各派原常数（统宗、金镜、淘金歌照原常数推，不对日辰；太乙局仍以书中实例为锚）': ['Each school’s original constant (Tong Zong, Jin Jing and Tao Jin Ge follow their original constants without matching the day pillar; Tai Yi Ju stays anchored to the worked example in the book).', '各派の元の定数（統宗・金鏡・淘金歌は元の定数で推し、日の干支には合わせない。太乙局は書中の実例を基準とする）。'],
	主方最优纯策略: ['Host’s best pure strategy', '主側の最適純粋戦略'], 客方最优纯策略: ['Guest’s best pure strategy', '客側の最適純粋戦略'], 主方胜率判断: ['Host’s chances', '主側の勝算'], 八宫旺衰状态: ['Seasonal strength of the palace', '八宮の旺衰'], 古法推主客相关: ['Host–Guest relation (classical)', '古法による主客の関係'],
	'謀攻（智取）': ['Win by strategy', '謀攻（智をもって取る）'], '正攻（硬打）': ['Frontal attack', '正攻（正面から攻める）'], '奇兵（偷襲）': ['Surprise attack', '奇兵（不意を突く）'], '守勢（固守）': ['Hold and defend', '守勢（固く守る）'],
	'主方大勝（博弈均衡值顯著正值，主方策略佔優）': ['Host wins clearly (the equilibrium value is well above zero)', '主側の大勝（均衡値が明らかに正で、主側の策が優る）'], '主方小勝（博弈均衡值略正，主方略佔優勢）': ['Host has a slight edge (the equilibrium value is slightly positive)', '主側の小勝（均衡値がやや正で、主側がやや優勢）'], '主客均勢（博弈均衡值為零，雙方勢均力敵）': ['Even (the equilibrium value is zero)', '互角（均衡値は零）'], '客方小勝（博弈均衡值略負，客方略佔優勢）': ['Guest has a slight edge (the equilibrium value is slightly negative)', '客側の小勝（均衡値がやや負で、客側がやや優勢）'], '客方大勝（博弈均衡值顯著負值，客方策略佔優）': ['Guest wins clearly (the equilibrium value is well below zero)', '客側の大勝（均衡値が明らかに負で、客側の策が優る）'],
	'君基與五福同宮，皇國鞏固，宇內清寧，家有祥瑞，福祿並慶。': ['Jun Ji shares a palace with Wu Fu: the realm is firm and at peace, households see good omens, fortune and rank together.', '君基が五福と同宮すれば、国は固く天下は安らかで、家には瑞祥があり、福と禄がともに至る。'],
	'君基與地乙同宮，人民宜愛君，勸穡稼，則德永昌，而天下風和命維新矣，如若淫慢，則地生妖言，異物病疫傷民而喪亡也。': ['Jun Ji shares a palace with Di Yi: when the people love the ruler and farming is encouraged, virtue lasts and the world is renewed; if the ruler is dissolute, strange rumors, freaks and epidemics harm the people.', '君基が地乙と同宮すれば、民は君を愛し農を励ますのがよく、徳は長く栄えて天下は改まる。もし淫らで怠れば、地に妖言が生じ、異物や疫病が民を損なう。'],
	'君基與小游同宮，人君宜修德，布恩，明刑，修武，以御奸寇。': ['Jun Ji shares a palace with Xiao You: the ruler should cultivate virtue, spread kindness, keep the law clear and ready the army against raiders.', '君基が小遊と同宮すれば、君主は徳を修め恩を施し、刑を明らかにし武を整えて、賊に備えるのがよい。'],
	'臣基與五福同宮，利於輔宰，貴極人臣，常親帝座，能大任以定治亂，所以臨於分野之方，人民豐稔，其出英俊。': ['Chen Ji shares a palace with Wu Fu: good for ministers, who rise to the highest rank and can settle disorder; the region concerned has rich harvests and produces talented people.', '臣基が五福と同宮すれば、宰相に利あり、人臣の極みに昇って大任を負い、治乱を定める。その分野では民が豊かに実り、英俊が出る。'],
	'臣基與值符同宮，其分禮法不明，民無所止，而有火旱。': ['Chen Ji shares a palace with Zhi Fu: in that region rites and law are unclear, the people are unsettled, and there is fire and drought.', '臣基が直符と同宮すれば、その分野では礼法が明らかでなく、民は拠り所を失い、火災と旱魃がある。'],
	'民基與五福同宮，民富而壽家，出賢良。': ['Min Ji shares a palace with Wu Fu: the people are rich and long-lived, and worthy people appear.', '民基が五福と同宮すれば、民は富んで寿命長く、賢良の人が出る。'],
	'民基與地乙同宮，其分土工役作，妨農禾不收，民多疫災。': ['Min Ji shares a palace with Di Yi: in that region construction labor hinders farming, crops fail and epidemics spread.', '民基が地乙と同宮すれば、その分野では土木の労役が農を妨げ、作物は実らず、民に疫病が多い。'],
	'民基與值符同宮，其分火旱傷，飛蝗，兵盜。': ['Min Ji shares a palace with Zhi Fu: in that region drought, locusts, soldiers and robbers.', '民基が直符と同宮すれば、その分野では旱魃の害、飛蝗、兵乱と盗賊がある。'],
	'民基與四神同宮，其分水旱飢荒，民多流徙。': ['Min Ji shares a palace with Si Shen: in that region floods, drought and famine; many people are displaced.', '民基が四神と同宮すれば、その分野では水害・旱魃・飢饉があり、民の多くが流浪する。'],
	'五福與君基同宮，人君福壽祚享，如同宮在初爻之始合，生賢儲。如遇君基相衝之所，乃生草寇之君。': ['Wu Fu shares a palace with Jun Ji: the ruler enjoys fortune and long life; at the start of the conjunction a worthy heir is born. Opposite Jun Ji, an outlaw king arises.', '五福が君基と同宮すれば、君主は福寿と位を享け、同宮の初めなら賢い世継ぎが生まれる。君基と相冲する所に遇えば、草賊の君が出る。'],
	'五福與臣基同宮，福利輔宰，如同宮在初爻之始，賢相當生貴人之家。': ['Wu Fu shares a palace with Chen Ji: fortune for ministers; at the start of the conjunction a worthy minister is born into a noble house.', '五福が臣基と同宮すれば、宰相に福利があり、同宮の初めなら賢相が貴人の家に生まれる。'],
	'五福與民基同宮，四民樂業，天下熙和，如同宮在初交之始，其分富貴人生於白屋之家。': ['Wu Fu shares a palace with Min Ji: everyone is content in their work and the world is at peace; at the start of the conjunction, people of wealth and rank are born into poor homes in that region.', '五福が民基と同宮すれば、四民は業を楽しみ天下は和らぐ。同宮の初めなら、その分野では富貴の人が貧しい家に生まれる。'],
	'天乙與地乙同宮，其分兵戈發土工興廢農桑傷百姓，交兵結雙仇，盜賊凶攘人民愁困。': ['Tian Yi shares a palace with Di Yi: in that region war breaks out, construction ruins farming and hurts the people, feuds form, and robbers bring misery.', '天乙が地乙と同宮すれば、その分野では戦が起こり、土木が興って農桑が廃れ民を損ない、仇を結び、盗賊が横行して民は苦しむ。'],
	'天乙與值符同宮，其分火旱刀兵飢饉疾困。': ['Tian Yi shares a palace with Zhi Fu: in that region drought, war, famine and disease.', '天乙が直符と同宮すれば、その分野では旱魃・戦乱・飢饉・疾病がある。'],
	'天乙與四神同宮，其分水澇、霜雪、兵喪，舟車不通，盜賊四起。': ['Tian Yi shares a palace with Si Shen: in that region floods, frost and snow, war deaths, blocked travel and robbers everywhere.', '天乙が四神と同宮すれば、その分野では水害・霜雪・戦死があり、舟も車も通わず、盗賊が四方に起こる。'],
	'地乙與值符同宮，其分大旱、兵盜，土工興，人民受病，五穀不成，農人受困。': ['Di Yi shares a palace with Zhi Fu: in that region great drought, soldiers and robbers, construction, sickness, failed crops and hardship for farmers.', '地乙が直符と同宮すれば、その分野では大旱と兵盗があり、土木が興り、民は病み、五穀は実らず、農民は困窮する。'],
	'地乙與四神同宮，其分水旱不調，民多病困，而地中生妖異。': ['Di Yi shares a palace with Si Shen: in that region floods and droughts, much sickness, and strange things from the ground.', '地乙が四神と同宮すれば、その分野では水と旱が整わず、民に病苦が多く、地中に怪異が生じる。'],
	'值符與四神同宮，其分旱涸乾不均，四時失節，民飢疾疫多生，兵盜溺於水火刀兵之厄。': ['Zhi Fu shares a palace with Si Shen: in that region uneven drought, seasons out of order, hunger and epidemics, and losses to water, fire and arms.', '直符が四神と同宮すれば、その分野では旱が偏り、四季は節を失い、民は飢えて疫病が多く、水火と刀兵の厄に遭う。'],
};

// 日文:「主將不發（甲、乙）；客將發」与「太乙在陰宮，主筭得奇，主沒厄」两种句式逐段说
const general = (s, t)=>enT2s(s).replace(/。$/, '').split('；').map((x)=>{
	const m = x.match(/^([主客])将不发[（(](.+)[）)]$/);
	if(m){ return `${m[1]}将は発せず（${m[2].split('、').reduce((a, y)=>{ if(a.length && /^始击$|^文昌$|^.大将$|^.参将$/.test(a[a.length - 1])){ a[a.length - 1] += `、${y}`; }else{ a.push(y); } return a; }, []).map((y)=>t(y)).join('、')}）`; }
	const n = x.match(/^([主客])将发$/);
	if(n){ return `${n[1]}将は発する`; }
	const c = x.match(/^([主客])将.参不出中门，杜塞无门$/);
	if(c){ return `${c[1]}将・${c[1]}参が中門を出ず、杜塞して門なし`; }
	return x === enT2s(s).replace(/。$/, '') ? x : t(x);   // 整句就是这一段、又没有句式对得上:照原样,不再回头查自己
}).join('；');
const calamity = (s)=>`${enT2s(s).replace(/筭/g, '算').split('。').filter(Boolean).map((x)=>{
	const m = x.match(/^太乙在([阴阳])宫，([主客])算得([奇偶])，(?:[主客]没厄|为重([阴阳])，厄在([水火])，[主客]厄)$/);
	if(!m){ return x; }
	const y = (c)=>({ 阴: '陰', 阳: '陽' }[c]);
	return `太乙が${y(m[1])}宮にあり、${m[2]}算は${m[3]}数。${m[4] ? `重${y(m[4])}となり、厄は${m[5]}にあって${m[2]}に厄あり` : `${m[2]}に厄なし`}`;
}).join('。')}。`;

// 神将相对太乙的位置(囚、掩、击、迫、格、关、对)。英文写成一句看得懂的话,同一种格局只有一种写法
const WHO = '(文昌|始击|主大将|主参将|客大将|客参将)';
const SEAT_EN = { 囚: 'Imprisoned with Tai Yi', 掩: 'Covers Tai Yi', 格: 'Obstructs Tai Yi (Ge)', 关: 'Blocked by the Other Side (Guan)', 对: 'Opposite Tai Yi' };
const FROM_EN = { 外宫: 'the Outer Palace', 内宫: 'the Inner Palace', 外辰: 'the Outer Branch', 内辰: 'the Inner Branch' };
const TI = { 提: ['', 'を提す'], 挟: ['', 'を挟む'] };
export const TAIYI_PATTERNS = [
	[/^所选流派改了([^；]+)，未重推$/, (m, t)=>`the chosen school changed ${m[1].split('、').map((x)=>t(x)).join(', ')}; not recalculated`, (m, t)=>`選択した流派で${m[1].split('、').map((x)=>t(x)).join('・')}が変わったが再計算していない`],
	[/^所选流派改了([^；]+)；底盘「(.+?)」各条没有断语，换宫后可能应有，此处未补推$/, (m, t)=>`the chosen school changed ${m[1].split('、').map((x)=>t(x)).join(', ')}; the base chart has no reading for ${m[2].split('、').map((x)=>t(x.replace(/^明/, ''))).join(', ')}, which may apply in the new palaces and is not worked out here`, (m, t)=>`選択した流派で${m[1].split('、').map((x)=>t(x)).join('・')}が変わった。基本の盤には${m[2].split('、').map((x)=>t(x.replace(/^明/, ''))).join('・')}の断がなく、宮が変われば本来あるかもしれないが、ここでは補っていない`],
	[new RegExp(`^${WHO}([囚掩格关对])$`), (m, t)=>`${t(m[1])} ${SEAT_EN[m[2]]}`, null],
	[new RegExp(`^${WHO}([外内][宫辰])([击迫])$`), (m, t)=>`${t(m[1])} ${m[3] === '击' ? 'Strikes' : 'Presses'} from ${FROM_EN[m[2]]}`, null],
	[new RegExp(`^${WHO}关${WHO}$`), (m, t)=>`${t(m[1])} Blocks ${t(m[2])} (Guan)`, (m, t)=>`${t(m[1])}が${t(m[2])}を関す`],
	[/^天目在(大武|陰德|和德|大靈)(.)，出(.)方。$/, (m)=>`Tian Mu is at ${{ 大武: 'Da Wu (Kun)', 陰德: 'Yin De (Qian)', 和德: 'He De (Gen)', 大靈: 'Da Ling (Xun)' }[m[1]]}: the patrol goes ${{ 东: 'east', 東: 'east', 南: 'south', 西: 'west', 北: 'north' }[m[3]]}.`, (m)=>`天目は${{ 陰德: '陰徳', 和德: '和徳', 大靈: '大霊' }[m[1]] || m[1]}・${m[2]}にあり、${m[3].replace('东', '東')}方へ出る。`],
	[/^与(.)六合$/, (m)=>`Six Combination with ${m[1]} ${pinyinOf(m[1])}`, (m)=>`${m[1]}と六合`],
	[/^(阏逢|旃蒙|柔兆|强圉|著雍|屠维|上章|重光|玄黓|昭阳)(摄提格|单阏|执徐|大荒落|敦牂|协洽|涒滩|作噩|阉茂|大渊献|困敦|赤奋若)$/, (m)=>`${YANG[m[1]]} ${YIN[m[2]]}`, (m)=>`${YANG_JA[m[1]] || m[1]}${YIN_JA[m[2]] || m[2]}`],
	[/^([主客])胜 — [主客]算 (\d+) > [主客]算 (\d+)，.方得算、利.\((?:后应|先动)\/(?:彼方|我方)\)。$/, null, (m)=>`${m[1]}の勝ち — ${m[1]}算 ${m[2]} > ${m[1] === '主' ? '客' : '主'}算 ${m[3]}。${m[1] === '主' ? '主側（先に動く側・自分）に有利' : '客側（後に応じる側・相手）に有利'}。`],
	[/^[主客][將将](?:[不發发客主参參出中門门]|，|杜塞|無|无)+(?:[（(].*[）)])?(?:；.+)?。?$/, null, (m, t)=>`${general(m[0], t)}。`],
	[/^太乙在[陰陽]宮，[主客]筭得.+$/, null, (m)=>calamity(m[0])],
	[/^看風雲飛鳥從哪一方來：衝擊太乙所在的(.+?)方，大敗之兆；從主目(.+?)方來擊客，客敗；從客目(.+?)方來擊主，主敗；.+$/, null, (m)=>`風雲や飛鳥がどの方角から来るかを見る。太乙のいる${m[1]}の方を衝けば大敗の兆し。主目${m[2]}の方から客を撃てば客の負け、客目${m[3]}の方から主を撃てば主の負け。主の陣に群がれば主の勝ち、客の陣に群がれば客の勝ち。`],
	[/^看風雲飛鳥/, null, (m, t)=>t(enT2s(m.input))],
	[/^(.+)与太乙([提挟])(.+)$/, null, (m, t)=>`${t(m[1])}と太乙が${t(m[3])}${TI[m[2]][1]}`],
	[/^([^、]+)、(.+)与(.+)([提挟])太乙$/, null, (m, t)=>`${t(m[1])}・${t(m[2])}と${t(m[3])}が太乙${TI[m[4]][1]}`],
	[/^(.)大将对$|^(.)参将对$/, null, (m)=>`${m[1] ? `${m[1]}大将` : `${m[2]}参将`}が対する`],
	[/^依太乙推主客相/, (m)=>`Combining the Host–Guest method, the seven battle methods, the Ju and the palace of Tai Yi with the Nash equilibrium of game theory, the Host’s best course is ${/守勢/.test(m.input) ? '“Hold and defend”' : (/謀攻/.test(m.input) ? '“Win by strategy”' : (/正攻/.test(m.input) ? '“Frontal attack”' : '“Surprise attack”'))}${((x)=>(x ? ` (share ${x[1]})` : ''))(m.input.match(/配置比例 ([\d.]+%)/))}${((x)=>(x ? `; the largest expected payoff is ${x[1]}` : ''))(m.input.match(/支付值為 ([-\d.]+\d)/))}.`, (m)=>`主客相関の法・七大兵法・局数・太乙の落宮にゲーム理論のナッシュ均衡を合わせると、主側の最適な策は${/守勢/.test(m.input) ? '「守勢」' : (/謀攻/.test(m.input) ? '「謀攻」' : (/正攻/.test(m.input) ? '「正攻」' : '「奇兵」'))}${((x)=>(x ? `（配分 ${x[1]}）` : ''))(m.input.match(/配置比例 ([\d.]+%)/))}${((x)=>(x ? `、期待利得の最大値は ${x[1]}` : ''))(m.input.match(/支付值為 ([-\d.]+\d)/))}。`],
	[/^(夬|需|讼|师|比|小畜|履|泰|否|同人|大有|谦|豫|随|蛊|临|观|噬嗑|贲|剥|复|无妄|大畜|颐|大过|坎|离|咸|恒|遁|大壮|晋|明夷|家人|睽|蹇|解|损|益|姤|萃|升|困|井|革|鼎|震|艮|渐|归妹|丰|旅|巽|兑|涣|节|中孚|小过|既济|未济|屯|蒙|乾|坤)卦$/, (m)=>GUA_EN[m[1]], (m, t)=>`${t(m[1])}卦`],
	[/^([主客])方得算$/, (m)=>`${SIDE[m[1]][0]} has the count`, (m)=>`${m[1]}側が算を得る`],
];
export const GUA_EN = { 乾: 'Qian', 坤: 'Kun', 屯: 'Zhun', 蒙: 'Meng', 需: 'Xu', 讼: 'Song', 师: 'Shi', 比: 'Bi', 小畜: 'Xiao Xu', 履: 'Lü', 泰: 'Tai', 否: 'Pi', 同人: 'Tong Ren', 大有: 'Da You', 谦: 'Qian (Modesty)', 豫: 'Yu', 随: 'Sui', 蛊: 'Gu', 临: 'Lin', 观: 'Guan', 噬嗑: 'Shi He', 贲: 'Bi (Grace)', 剥: 'Bo', 复: 'Fu', 无妄: 'Wu Wang', 大畜: 'Da Xu', 颐: 'Yi', 大过: 'Da Guo', 坎: 'Kan', 离: 'Li', 咸: 'Xian', 恒: 'Heng', 遁: 'Dun', 大壮: 'Da Zhuang', 晋: 'Jin', 明夷: 'Ming Yi', 家人: 'Jia Ren', 睽: 'Kui', 蹇: 'Jian', 解: 'Xie', 损: 'Sun', 益: 'Yi (Increase)', 夬: 'Guai', 姤: 'Gou', 萃: 'Cui', 升: 'Sheng', 困: 'Kun (Oppression)', 井: 'Jing', 革: 'Ge', 鼎: 'Ding', 震: 'Zhen', 艮: 'Gen', 渐: 'Jian (Development)', 归妹: 'Gui Mei', 丰: 'Feng', 旅: 'Lü (Traveler)', 巽: 'Xun', 兑: 'Dui', 涣: 'Huan', 节: 'Jie', 中孚: 'Zhong Fu', 小过: 'Xiao Guo', 既济: 'Ji Ji', 未济: 'Wei Ji' };
