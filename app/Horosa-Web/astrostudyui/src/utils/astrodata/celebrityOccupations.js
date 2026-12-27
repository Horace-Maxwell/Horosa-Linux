// 名人库的职业目录:库里没有职业栏,按英文维基简介第一句「是一位……」里的职业名归类(一人可以在几类里)。
// 次序即位序(前 32 个进第一个位图),只往后加、不改已有次序。
const O = (key, zh, re)=>({ key, zh, re });
export const OCCUPATION_GROUPS = [
	{ zh: '演艺', items: [
		O('actor', '演员', '\\bact(?:or|ress)\\b'),
		O('director', '导演与编剧', '\\b(?:(?:film|theat(?:re|er)|stage|television|movie) director|filmmaker|screenwriter|film-?maker|director and (?:producer|screenwriter|writer|actor|actress|editor|cinematographer|playwright|choreographer)|(?:actor|actress|writer|producer|screenwriter|playwright|comedian|singer|editor|cinematographer),? (?:and )?director|cinematographer)\\b'),
		O('singer', '歌手', '\\b(?:singer|vocalist|soprano|mezzo|tenor|baritone|contralto|rapper|crooner)\\b'),
		O('musician', '作曲与演奏', '\\b(?:composer|songwriter|musician|conductor|instrumentalist|bandleader|arranger|organist|cellist|flautist|flutist|drummer|bassist|percussionist|trumpeter|harpsichordist|saxophonist|clarinetist|guitarist|pianist|violinist|disc jockey|dj)\\b'),
		O('dancer', '舞者', '\\b(?:dancer|choreographer|ballerina|ballet)\\b'),
		O('comedian', '喜剧演员', '\\b(?:comedian|comedienne|humorist|humourist|comic(?! (?:books?|strips?|series|artist|writer|author|playwright)))\\b'),
		O('presenter', '主持人', '\\b(?:presenter|broadcaster|(?:radio|television|tv|talk show|game show|show) (?:host|personality)|newsreader|announcer|sportscaster|commentator)\\b'),
		O('producer', '制作人', '\\bproducer\\b'),
		O('model', '模特', '\\b(?:model|supermodel|beauty pageant|pageant titleholder|playmate)\\b'),
	] },
	{ zh: '文字', items: [
		O('writer', '作家', '\\b(?:writer|novelist|author|essayist|biographer|memoirist|storyteller)\\b'),
		O('poet', '诗人', '\\bpoet(?:ess)?\\b'),
		O('playwright', '剧作家', '\\b(?:playwright|dramatist|librettist)\\b'),
		O('journalist', '记者与评论', '\\b(?:journalist|reporter|columnist|editor|critic|correspondent|publicist)\\b'),
	] },
	{ zh: '艺术', items: [
		O('painter', '画家', '\\b(?:painter|illustrator|printmaker|cartoonist|draughtsman|engraver|lithographer|caricaturist|visual artist|graphic artist|comics artist|watercolou?rist)\\b|^artist\\b|\\b(?!martial|recording|make-?up|hip|hop|rap|tattoo|con|escape|effects|performance|tab|stunt)[\\w-]+ artist\\b'),
		O('sculptor', '雕塑家', '\\b(?:sculptor|sculptress|ceramist|medallist and sculptor)\\b'),
		O('photographer', '摄影师', '\\bphotographer\\b'),
		O('architect', '建筑师', '\\barchitect\\b'),
		O('designer', '设计师', '\\b(?:designer|couturier|stylist)\\b'),
	] },
	{ zh: '学问', items: [
		O('scientist', '科学家', '\\b(?:physicist|chemist|biologist|scientist|astronomer|botanist|geologist|zoologist|naturalist|physiologist|biochemist|geneticist|meteorologist|entomologist|astrophysicist|paleontologist|pharmacologist|crystallographer|bacteriologist|ornithologist|mineralogist)\\b'),
		O('mathematician', '数学家', '\\b(?:mathematician|statistician)\\b'),
		O('physician', '医生', '\\b(?:physician|surgeon|doctor|psychiatrist|neurologist|pathologist|anatomist|gyn(?:a)?ecologist|cardiologist|nurse|pharmacist|dentist|psychoanalyst)\\b'),
		O('psychologist', '心理学家', '\\b(?:psychologist|psychoanalyst|psychotherapist)\\b'),
		O('philosopher', '哲学家', '\\bphilosopher\\b'),
		O('historian', '史学与考古', '\\b(?:historian|arch(?:a)?eologist|egyptologist|anthropologist|ethnologist|medievalist|orientalist|sinologist)\\b'),
		O('economist', '经济学家', '\\beconomist\\b'),
		O('scholar', '学者与教师', '\\b(?:professor|scholar|academic|teacher|educator|linguist|philologist|sociologist|lecturer|pedagogue|librarian|polymath|intellectual)\\b'),
		O('astrologer', '占星师', '\\bastrologer\\b'),
	] },
	{ zh: '政法与军', items: [
		O('politician', '政治人物', '\\b(?:politician|statesman|stateswoman|president of (?:the )?(?:united states|french republic|republic|france|mexico|brazil|chile|argentina|peru|venezuela|nicaragua|costa rica|colombia|germany|portugal|poland|romania|yugoslavia|philippines|east german|national assembly|senate|federal senate)|prime minister|senator|congress(?:man|woman)|governor|mayor|member of (?:the )?(?:parliament|national assembly|senate|bundestag|house of (?:representatives|commons|lords)|u\\.?s\\.? (?:house|senate|congress)|united states (?:house|senate|congress))|chancellor of (?:germany|austria|the exchequer)|civil servant|minister of|dictator)\\b'),
		O('royal', '王室与贵族', '\\b(?:king(?! of (?:the )?(?:hill|road|ring|blues|rock|pop|comedy|swing|cowboys|jazz|ragtime|horror))|queen|prince|princess|emperor|empress|duke|duchess|archduke|archduchess|count|countess|landgrave|margrave|elector|nobleman|noblewoman|aristocrat|monarch|tsar|czar|sultan|earl|baron|baroness|marquess|marquis|viscount|grand duke|grand duchess|royal family)\\b'),
		O('soldier', '军人', '\\b(?:soldier|general in|army (?:officer|general)|naval officer|military (?:officer|leader|commander)|admiral|lieutenant(?! governor)|field marshal|marshal of|army general|brigadier|colonel|air force (?:officer|general)|major general|officer in the|commander|resistance (?:fighter|member)|flying ace|fighter ace)\\b'),
		O('diplomat', '外交官', '\\b(?:diplomat|ambassador|consul)\\b'),
		O('lawyer', '律师与法官', '\\b(?:lawyer|attorney|judge|jurist|barrister|solicitor|magistrate|associate justice|chief justice|notary)\\b'),
		O('activist', '社会活动家', '\\b(?:activist|feminist|suffragist|suffragette|revolutionary|trade unionist|campaigner|reformer|abolitionist|anarchist|environmental activist|social worker|environmentalist)\\b'),
	] },
	{ zh: '工商与技术', items: [
		O('business', '企业家', '\\b(?:businessman|businesswoman|businessperson|entrepreneur|industrialist|banker|financier|business (?:executive|magnate|leader)|investor|merchant|chief executive|restaurateur|manufacturer|magnate|hotelier|economic leader)\\b'),
		O('engineer', '工程与发明', '\\b(?:engineer|inventor|programmer|computer scientist|technician)\\b'),
		O('publisher', '出版人', '\\b(?:publisher|bookseller|typographer|printer)\\b'),
		O('chef', '厨师', '\\b(?:chef|(?:television|celebrity|american|french|british|english) cook|cook(?=,| and| who|$)|baker|winemaker)\\b'),
	] },
	{ zh: '体育', items: [
		O('football', '足球', '\\b(?:association football|football player and|footballer|soccer|professional football (?:manager|coach))\\b(?!.*\\bAmerican football\\b)'),
		O('gridiron', '美式足球与橄榄球', '\\b(?:American football|gridiron|NFL|National Football League|quarterback|linebacker|fullback in|halfback|wide receiver|running back|defensive (?:back|end|tackle|lineman)|offensive (?:guard|tackle|lineman)|rugby|football player|football coach)\\b'),
		O('baseball', '棒球', '\\b(?:baseball|Major League(?! Soccer)|pitcher|outfielder|shortstop|infielder)\\b'),
		O('basketball', '篮球', '\\b(?:basketball|NBA)\\b'),
		O('tennis', '网球', '\\btennis\\b'),
		O('cyclist', '自行车', '\\b(?:cyclist|bicycle racer|cycling|cyclo-cross)\\b'),
		O('racer', '赛车', '\\b(?:racing driver|race car driver|racecar driver|rally driver|motorcycle racer|Formula One|NASCAR|auto racing)\\b'),
		O('swimmer', '游泳跳水', '\\b(?:swimmer|swimming(?! pool)|diver|water polo)\\b'),
		O('winter', '冰雪', '\\b(?:skier|skiing|skater|ice hockey|biathlete|bobsledder|luger|snowboarder|figure skating|curler|ski jumper)\\b'),
		O('track', '田径', '\\b(?:sprinter|runner(?!-up)|long jumper|high jumper|hurdler|decathlete|javelin|pole vaulter|track and field|middle-distance|marathon|discus|shot putter|racewalker|triple jumper)\\b'),
		O('fighter', '拳击与格斗', '\\b(?:boxer|wrestler|judoka|martial artist|karateka|kickboxer|taekwondo|mixed martial|fencer)\\b'),
		O('sport', '其他运动', '\\b(?:gymnast|golfer|rower|sailor who|competitive sailor|canoeist|equestrian|jockey|handball|volleyball|field hockey|cricketer|mountaineer|weightlifter|bodybuilder|surfer|archer|sport shooter|table tennis|badminton|racing sailor|sportsman|athlete|chess)\\b'),
	] },
	{ zh: '其他', items: [
		O('clergy', '宗教人物', '\\b(?:prelate|head of the catholic church|bishop|archbishop|priest|pope|cardinal|theologian|nun|monk|friar|rabbi|pastor|missionary|clergyman|evangelist|mystic|preacher|religious leader|(?:catholic|orthodox|christian) saint|abbot)\\b'),
		O('aviator', '飞行与航天', '\\b(?:aviator|aviatrix|astronaut|cosmonaut|test pilot|balloonist|airline pilot|pilot)\\b'),
		O('explorer', '探险家', '\\b(?:explorer|navigator|adventurer)\\b'),
		O('socialite', '社交名流', '\\b(?:socialite|philanthropist|heiress|media personality|television personality|courtesan|internet celebrity|influencer)\\b'),
		O('criminal', '罪案人物', '\\b(?:serial killer|killer|criminal(?! (?:lawyer|attorney|defen[cs]e|justice|law|groups?|anthropolog|psycholog|profiler|court|investigat))|murderer|convicted|gangster|mobster|bank robber|outlaw|spy(?! (?:novels?|fiction|films?|series|thrillers?))|terrorist|fraudster|mass murderer|rapist)\\b'),
	] },
];
export const OCCUPATIONS = OCCUPATION_GROUPS.reduce((all, g)=>all.concat(g.items), []);
export const OCCUPATION_PATTERNS = OCCUPATIONS.map((o)=>o.re);
// 哪几类连「某某的儿子 / 妻子」后面说的也算(王室多半只写与谁是什么亲属)
export const OCCUPATION_KIN = OCCUPATIONS.map((o)=>(o.key === 'royal' ? 1 : 0));
// 并提时让位的:从政的人简介多写「律师、政治人物」,律师是出身,名录按后一样叫(两类里都仍找得到他)
const rowOf = (key)=>OCCUPATIONS.findIndex((o)=>o.key === key);
export const OCCUPATION_YIELDS = { [rowOf('lawyer')]: rowOf('politician') };

// 名录里一个人的「本行」:第一句里最先说到的那个词 → 中文叫法;不在表里的用所属职业的统称(WHO)
const LEAD_WORDS = {
	演员: 'actor|actress', 电影导演: 'film director|movie director', 电影人: 'filmmaker|film-maker', 电视导演: 'television director', 戏剧导演: 'theatre director|theater director|stage director',
	编剧: 'screenwriter', 电影摄影师: 'cinematographer', 歌手: 'singer|vocalist|crooner', 说唱歌手: 'rapper', 女高音: 'soprano', 女中音: 'mezzo', 男高音: 'tenor', 男中音: 'baritone', 女低音: 'contralto',
	音乐人: 'musician', 作曲家: 'composer', 词曲作者: 'songwriter', 指挥家: 'conductor', 钢琴家: 'pianist', 小提琴家: 'violinist', 大提琴家: 'cellist', 吉他手: 'guitarist', 贝斯手: 'bassist', 鼓手: 'drummer', 小号手: 'trumpeter',
	萨克斯手: 'saxophonist', 管风琴家: 'organist', 单簧管演奏家: 'clarinetist', 长笛演奏家: 'flautist|flutist', 打击乐手: 'percussionist', 羽管键琴演奏家: 'harpsichordist', 演奏家: 'instrumentalist', 乐队领队: 'bandleader', 编曲家: 'arranger', DJ: 'dj|disc jockey',
	舞者: 'dancer', 芭蕾舞者: 'ballet|ballerina', 编舞家: 'choreographer', 喜剧演员: 'comedian|comedienne|comic', 幽默作家: 'humorist|humourist',
	主持人: 'presenter|show host|game show host', 电视主持人: 'television host|tv host', 电台主持人: 'radio host|radio personality', 脱口秀主持人: 'talk show host', 播音员: 'broadcaster|announcer|newsreader', 体育评论员: 'sportscaster', 评论员: 'commentator', 电视名人: 'television personality|tv personality',
	制作人: 'producer', 模特: 'model|supermodel', 选美佳丽: 'beauty pageant|pageant titleholder',
	作家: 'writer|author|storyteller', 小说家: 'novelist', 散文家: 'essayist', 传记作家: 'biographer', 诗人: 'poet|poetess', 剧作家: 'playwright|dramatist|librettist', 记者: 'journalist|reporter|correspondent', 专栏作家: 'columnist', 编辑: 'editor', 评论家: 'critic',
	画家: 'painter', 插画家: 'illustrator', 漫画家: 'cartoonist|caricaturist|comics artist', 版画家: 'printmaker|engraver|lithographer', 雕塑家: 'sculptor|sculptress', 陶艺家: 'ceramist', 摄影师: 'photographer', 建筑师: 'architect', 设计师: 'designer|couturier|stylist',
	科学家: 'scientist', 物理学家: 'physicist', 化学家: 'chemist', 生物学家: 'biologist', 天文学家: 'astronomer', 植物学家: 'botanist', 地质学家: 'geologist', 动物学家: 'zoologist', 博物学家: 'naturalist', 生理学家: 'physiologist', 生物化学家: 'biochemist', 遗传学家: 'geneticist', 气象学家: 'meteorologist',
	昆虫学家: 'entomologist', 天体物理学家: 'astrophysicist', 古生物学家: 'paleontologist', 药理学家: 'pharmacologist', 细菌学家: 'bacteriologist', 鸟类学家: 'ornithologist', 矿物学家: 'mineralogist', 数学家: 'mathematician', 统计学家: 'statistician',
	医生: 'physician|doctor', 外科医生: 'surgeon', 精神科医生: 'psychiatrist', 神经科医生: 'neurologist', 病理学家: 'pathologist', 解剖学家: 'anatomist', 妇科医生: 'gynecologist|gynaecologist', 护士: 'nurse', 药剂师: 'pharmacist', 牙医: 'dentist', 精神分析学家: 'psychoanalyst', 心理学家: 'psychologist', 心理治疗师: 'psychotherapist',
	哲学家: 'philosopher', 历史学家: 'historian|medievalist', 考古学家: 'archaeologist|archeologist', 埃及学家: 'egyptologist', 人类学家: 'anthropologist', 民族学家: 'ethnologist', 东方学家: 'orientalist', 经济学家: 'economist', 教授: 'professor', 学者: 'scholar|academic', 教师: 'teacher|lecturer', 教育家: 'educator|pedagogue', 语言学家: 'linguist', 语文学家: 'philologist', 社会学家: 'sociologist', 图书馆员: 'librarian', 博学家: 'polymath', 知识分子: 'intellectual', 占星师: 'astrologer',
	政治人物: 'politician', 政治家: 'statesman|stateswoman', 公务员: 'civil servant', 参议员: 'senator', 市长: 'mayor', 独裁者: 'dictator',
	国王: 'king', 王子: 'prince', 公主: 'princess', 皇帝: 'emperor', 皇后: 'empress', 公爵: 'duke', 大公: 'grand duke|archduke', 女大公: 'grand duchess|archduchess', 伯爵: 'count|earl', 男爵: 'baron', 沙皇: 'tsar|czar', 贵族: 'nobleman|noblewoman|aristocrat|duchess|countess|baroness|margrave|landgrave|marquess|marquis|viscount|elector',
	军人: 'soldier', 军官: 'military officer|army officer|officer in the|lieutenant|colonel', 将军: 'general in|army general|major general|brigadier', 海军上将: 'admiral', 海军军官: 'naval officer', 空军军官: 'air force officer', 空军将领: 'air force general', 元帅: 'field marshal|marshal of', 军事指挥官: 'commander|military commander|military leader', 王牌飞行员: 'flying ace|fighter ace', 抵抗运动成员: 'resistance fighter|resistance member',
	外交官: 'diplomat|consul', 大使: 'ambassador', 律师: 'lawyer|attorney|barrister|solicitor', 法官: 'judge|magistrate|associate justice|chief justice', 法学家: 'jurist',
	社会活动家: 'activist|campaigner', 女性主义者: 'feminist', 革命者: 'revolutionary', 工会活动家: 'trade unionist', 改革家: 'reformer', 无政府主义者: 'anarchist', 环保人士: 'environmental activist|environmentalist', 社会工作者: 'social worker',
	企业家: 'businessman|businesswoman|businessperson|entrepreneur|business leader', 实业家: 'industrialist|manufacturer', 银行家: 'banker', 金融家: 'financier', 投资人: 'investor', 商人: 'merchant', 企业高管: 'business executive|chief executive', 商业大亨: 'magnate|business magnate', 餐厅老板: 'restaurateur',
	工程师: 'engineer', 发明家: 'inventor', 程序员: 'programmer', 计算机科学家: 'computer scientist', 出版人: 'publisher', 厨师: 'chef|television cook|american cook|cook', 面包师: 'baker', 酿酒师: 'winemaker',
	篮球运动员: 'basketball|nba', 网球运动员: 'tennis', 赛车手: 'racing driver|race car driver|racecar driver|formula one|nascar|auto racing', 拉力赛车手: 'rally driver', 摩托车赛车手: 'motorcycle racer', 游泳运动员: 'swimmer|swimming', 水球运动员: 'water polo',
	滑雪运动员: 'skier|skiing', 滑冰运动员: 'skater|figure skating', 冰球运动员: 'ice hockey', 冬季两项运动员: 'biathlete', 雪车运动员: 'bobsledder', 雪橇运动员: 'luger', 单板滑雪运动员: 'snowboarder', 冰壶运动员: 'curler', 跳台滑雪运动员: 'ski jumper',
	短跑运动员: 'sprinter', 赛跑运动员: 'runner', 中长跑运动员: 'middle-distance', 马拉松运动员: 'marathon', 跨栏运动员: 'hurdler', 跳高运动员: 'high jumper', 跳远运动员: 'long jumper', 三级跳远运动员: 'triple jumper', 撑竿跳运动员: 'pole vaulter', 标枪运动员: 'javelin', 铁饼运动员: 'discus', 铅球运动员: 'shot putter', 十项全能运动员: 'decathlete', 竞走运动员: 'racewalker',
	拳击手: 'boxer', 摔跤手: 'wrestler', 柔道运动员: 'judoka', 空手道运动员: 'karateka', 跆拳道运动员: 'taekwondo', 综合格斗选手: 'mixed martial', 武术家: 'martial artist', 击剑运动员: 'fencer', 橄榄球运动员: 'rugby',
	体操运动员: 'gymnast', 高尔夫球手: 'golfer', 赛艇运动员: 'rower', 皮划艇运动员: 'canoeist', 马术运动员: 'equestrian', 骑师: 'jockey', 手球运动员: 'handball', 排球运动员: 'volleyball', 曲棍球运动员: 'field hockey', 板球运动员: 'cricketer', 登山家: 'mountaineer', 举重运动员: 'weightlifter', 健美运动员: 'bodybuilder', 冲浪运动员: 'surfer', 射箭运动员: 'archer', 射击运动员: 'sport shooter', 乒乓球运动员: 'table tennis', 羽毛球运动员: 'badminton', 棋手: 'chess',
	高级教士: 'prelate', 主教: 'bishop', 大主教: 'archbishop', 枢机主教: 'cardinal', 教宗: 'pope|head of the catholic church', 神学家: 'theologian', 修女: 'nun', 修士: 'monk|friar', 拉比: 'rabbi', 牧师: 'pastor', 传教士: 'missionary', 教士: 'priest|clergyman', 布道家: 'evangelist|preacher', 神秘主义者: 'mystic', 宗教领袖: 'religious leader',
	飞行家: 'aviator|aviatrix', 飞行员: 'pilot|airline pilot', 试飞员: 'test pilot', 宇航员: 'astronaut|cosmonaut', 探险家: 'explorer|adventurer', 航海家: 'navigator',
	社交名流: 'socialite', 慈善家: 'philanthropist', 名门继承人: 'heiress', 媒体名人: 'media personality', 网络红人: 'influencer|internet celebrity',
	连环杀手: 'serial killer', 杀人犯: 'murderer|killer|mass murderer', 罪犯: 'criminal|convicted', 黑帮成员: 'gangster|mobster', 间谍: 'spy', 恐怖分子: 'terrorist',
};
const LEAD_LABEL = {};
Object.keys(LEAD_WORDS).forEach((zh)=>LEAD_WORDS[zh].split('|').forEach((w)=>{ LEAD_LABEL[w] = zh; }));
const WHO = {
	director: '影视导演', musician: '音乐人', journalist: '记者', painter: '艺术家', historian: '历史学家', scholar: '学者', royal: '王室成员', soldier: '军人', lawyer: '法律人士',
	engineer: '工程师', football: '足球运动员', gridiron: '美式足球运动员', baseball: '棒球运动员', cyclist: '自行车运动员', racer: '赛车手', swimmer: '水上运动员', winter: '冰雪运动员', track: '田径运动员', fighter: '格斗选手', sport: '运动员', clergy: '宗教人士', aviator: '飞行员', criminal: '罪犯',
};
/** 本行怎么称呼:o = OCCUPATIONS 里的一项,word = 简介里那个词(小写)。 */
export const leadLabel = (o, word)=>LEAD_LABEL[word] || WHO[o.key] || o.zh;
export default OCCUPATIONS;
