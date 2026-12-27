// 演禽报告的译法。格名四字一句,多是「禽 + 动作 + 所遇」,按三段各查一张小表拼成英文;拼不成的整名另列。日文照古籍写法用原名。
const pairsOf = (s)=>s.trim().split(/\s*;\s*/).filter(Boolean).reduce((a, x)=>{ const i = x.indexOf('='); return { ...a, [x.slice(0, i)]: x.slice(i + 1) }; }, {});
const BEAST = pairsOf('蛟=Dragon;龙=Dragon;貉=Raccoon Dog;兔=Rabbit;狐=Fox;虎=Tiger;豹=Leopard;獬=Xiezhi;牛=Ox;蝠=Bat;鼠=Rat;燕=Swallow;猪=Pig;狳=Yayu;狼=Wolf;犬=Dog;狗=Dog;雉=Pheasant;鸡=Rooster;乌=Crow;鸟=Bird;猴=Monkey;犴=Wild Dog;羊=Goat;獐=Water Deer;马=Horse;鹿=Deer;蛇=Snake;蚓=Earthworm;斗=Xiezhi');
const DOES = pairsOf('吞=Swallows;跃=Leaps to;化=Becomes;登=Climbs to;入=Enters;食=Eats;遇=Meets;隐=Hides in;逢=Meets;遭=Suffers;走=Runs to;值=Meets;忌=Shuns;潜=Lies in;飞=Flies over;行=Walks;乘=Rides;落=Falls into;游=Roams;啸=Roars at;伏=Lies in;逐=Chases;得=Gains;叫=Calls at;呌=Calls at;栖=Roosts at;啄=Pecks;会=Meets at;畏=Fears;犯=Meets;陷=Sinks in');
const THING = pairsOf(`日月=Sun and Moon;沧海=the Deep Sea;雷门=the Thunder Gate;风云=Wind and Cloud;天河=the Milky Way;天禄=Heavenly Bounty;通六=a Six-Way Spirit;巨浪=Great Waves;天麟=a Heavenly Unicorn;天斗=the Heavenly Dipper;鱼池=a Fish Pond;貔貅=a Pixiu;大府=the High Office;帝庭=the Emperor’s Court;玉兔=the Jade Rabbit;蟾宫=the Moon Palace;海山=Sea and Hills;本垣=Its Own Domain;龙穴=the Dragon’s Den;园林=the Garden;月狐=the Moon Fox;月殿=the Moon Hall;帝座=the Throne;玉殿=the Jade Hall;山林=the Mountain Forest;西风=the West Wind;驺虞=a Zouyu;禄位=the Seat of Bounty;狮豸=Lion and Xiezhi;玉帐=the Jade Tent;木猪=the Wood Pig;野猪=a Wild Boar;
飞龙=a Flying Dragon;飞天=a Flying Spirit;玄形=a Dark Form;猛虎=a Fierce Tiger;云汉=the Starry River;玄豹=a Black Leopard;狮子=a Lion;猪羊=Pig and Goat;云豸=a Cloud Xiezhi;蚯蚓=an Earthworm;巽风=the Southeast Wind;文犀=a Patterned Rhino;银河=the Silver River;星桥=the Star Bridge;龙池=the Dragon Pool;天池=the Heavenly Pool;龙庭=the Dragon Court;骆驼=a Camel;天蟾=the Heavenly Toad;芸草=Fragrant Grass;殿阁=the Palace Halls;炎夜=the Hot Night;鼠狼=a Weasel;玉尺=a Jade Rule;天仓=the Heavenly Granary;天厨=the Heavenly Kitchen;孔雀=a Peacock;赤马=the Red Horse;凤凰=a Phoenix;蚌蛤=a Clam;明珠=a Bright Pearl;大鹏=the Great Roc;野象=a Wild Elephant;龙位=the Dragon’s Seat;熊罴=a Bear;蛟龙=a Dragon;天门=the Gate of Heaven;天津=the Heavenly Ford;鹃鸦=a Cuckoo Crow;
白狸=a White Civet;青犲=a Blue Jackal;青豺=a Blue Jackal;猛兽=a Fierce Beast;山鬼=Mountain Ghosts;羊格=the Goat;天彻=a Heavenly Hound;厨事=in the Kitchen;佳宽=Good Ease;黑道=the Dark Road;群党=Its Pack;海蜃=a Sea Clam-Dragon;凤阁=the Phoenix Pavilion;白凤=a White Phoenix;田禾=the Grain Field;鸣莺=a Singing Oriole;彩凤=a Bright Phoenix;彩雉=a Bright Pheasant;日角=the Horn of the Sun;鸣凤=a Singing Phoenix;凤群=the Phoenix Flock;雕鹗=an Osprey;蚓蛇=Worm and Snake;明方=the Bright Quarter;星楼=the Star Tower;龙背=the Dragon’s Back;金牛=the Golden Ox;宝殿=the Treasure Hall;锦野=the Brocade Field;猪食=the Pig’s Food;绵野=the Open Field;后猊=a Lion;金系=a Gold Cord;黄杭=Huanghang;奠阙=the Palace Gate;通天=a Spirit of Heaven;鲸鱼=a Whale;虎穴=the Tiger’s Den;
神羊=a Divine Goat;草野=the Grassland;羚羊=an Antelope;牛马=Ox and Horse;仙獐=an Immortal Deer;麒麟=a Qilin;仙洞=the Immortals’ Cave;龙驹=a Dragon Colt;花街=the Flower Street;天驿=the Heavenly Post;蟒蛇=a Python;白蛇=a White Snake;苍龙=a Blue Dragon;大蟒=a Great Python;蜈蚣=a Centipede;汤火=Boiling Water and Fire;泥鳅=a Loach;病龙=a Sick Dragon;金石=Metal and Stone;蛇蚓=Snake and Worm;霹雳=a Thunderbolt;颠鹅=a Mad Goose;井犴=the Well’s Wild Dog;鹰豺=Hawk and Jackal;兵戈=Weapons;弓箭=Bow and Arrow;围塲=the Hunting Ground;围场=the Hunting Ground;霜雪=Frost and Snow;陷穽=a Pit;陷阱=a Pit;鹰大=Hawk and Hound;黄沙=Yellow Sand;豺狼=Jackals and Wolves;天劫=a Heavenly Disaster;天刼=a Heavenly Disaster;马左=beside the Horse;妖媚=a Seductress;猎道=the Hunters’ Path;瀑水=the Torrent;焚坡=the Burning Slope;狐狸=a Fox;鼠穴=the Rat’s Hole;悬针=a Hanging Needle;崩土=Crumbling Earth;
大海=the Great Sea;大野=the Open Wild;井狂=the Well’s Wild Dog;崩上=Crumbling Earth;门户=the Doorway;火坑=the Fire Pit;市廛=the Marketplace;螃蟹=a Crab;天忌=Heaven’s Taboo;退方=the Retreating Quarter;焚庙=the Burning Temple;焚塲=the Burning Field;焚场=the Burning Field;黑纵=the Black Hound;蜗牛=a Snail;壳鲠=a Choking Shell;衅钟=the Sacrificial Bell;耕犁=the Plow;虎豹=Tiger and Leopard;蜂忙=Swarming Bees;烟火=Smoke and Fire;烟楼=the Smoky Tower;珠网=the Spider’s Web;屋途=the Eaves;风雨=Wind and Rain;草杖=the Straw Stick;飘零=Drifting Alone;猫犬=Cat and Dog;蛇穴=the Snake’s Hole;西煞=the Western Bane;药箭=the Poisoned Arrow;毒药=Poison;牛角=the Ox Horn;蒺藜=the Thorns;雨水=the Rain;狸穴=the Civet’s Den;龙巢=the Dragon’s Nest;丙丁=Bing and Ding;浓云=Thick Clouds;江湖=Rivers and Lakes;空门=the Empty Gate;丘园=the Hill Garden;
捧煞=the Bane of Praise;破圈=a Broken Pen;刀砧=Knife and Block;社坛=the Village Altar;鸟啄=the Bird’s Beak;秽地=Foul Ground;陷奔=a Pitfall;猎箭=the Hunter’s Arrow;米霜=Frost;水道=the Waterway;家园=the Homestead;网地=the Net;煞神=a Baneful Spirit;鎗戈=Spears;枪戈=Spears;药饮=a Poisoned Drink;屠劒=the Butcher’s Sword;屠剑=the Butcher’s Sword;恶鸟=a Fierce Bird;天罗=the Net of Heaven;鼠狗=Rat and Dog;狐貉=Fox and Raccoon Dog;笼草=the Straw Cage;鹑雀=a Quail;金猱=the Golden Ape;雕鹰=the Eagle;陷坑=a Pit;泥坑=the Mud Pit;鹉鸦=Parrot and Crow;罗网=the Net;没溺=Drowning;退神=the Retreating Spirit;海角=the Sea’s Edge;鼠盗=the Thieving Rat;燕宫=the Swallow’s Palace;熊爪=the Bear’s Claw;轸蚓=the Earthworm;病鳌=a Sick Turtle;塞鴈=a Frontier Goose;塞雁=a Frontier Goose;伏地=One Lying Low;獐貉=Deer and Raccoon Dog;刼煞=the Robbery Bane;劫煞=the Robbery Bane;雷公=the Thunder God;火山=the Volcano;栏棚=the Pen;
泥途=the Muddy Road;一厩=the Shared Stable;官塩=the Salt Office;官盐=the Salt Office;鎭锋=the Front Line;镇锋=the Front Line;土山=the Earthen Hill;六害=the Six Harms;觧角=Shedding Horns;解角=Shedding Horns;泥田=the Muddy Field;地网=the Net of Earth;折足=a Broken Leg;犁卸=the Plowshare;兽陷=the Beast Trap;火坡=the Burning Slope;火田=the Burning Field;土穿=the Earthen Hole;鸡碰=the Rooster;犁鉏=Plow and Hoe;犁锄=Plow and Hoe;鸡雉=Rooster and Pheasant;海潭=the Deep Pool;猪口=the Pig’s Mouth;江波=River Waves`);
const WHOLE = pairsOf(`蛟龙吞斗=Dragon Swallows the Dipper;龙口吞珠=Dragon Swallows the Pearl;龙门正化=Transformed at the Dragon Gate;龙掣电光=Dragon Draws the Lightning;青龙缠柱=Green Dragon Coils the Pillar;玉兔吞霞=Jade Rabbit Swallows the Glow;狐假虎威=Fox Borrows the Tiger’s Might;狐身著锦=Fox Dressed in Brocade;狐身着锦=Fox Dressed in Brocade;心狐变豹=Fox Turns into a Leopard;虎蹲凤阙=Tiger Crouches at the Phoenix Gate;醉虎朝天=Drunken Tiger Faces Heaven;虎口吞霞=Tiger Swallows the Glow;虎擒玉兔=Tiger Seizes the Jade Rabbit;豹哨西风=Leopard Howls at the West Wind;斗化麒麟=Xiezhi Becomes a Qilin;斗朝帝阙=Xiezhi Attends the Imperial Gate;獬居台阁=Xiezhi Dwells in the High Pavilion;衣冕乘轩=Robed and Riding the State Carriage;犀牛得珠=Rhino Gains the Pearl;牛女相逢=Oxherd and Weaver Meet;牛犴引驾=Ox and Wild Dog Lead the Carriage;蟾化玉蟾=Toad Becomes the Jade Toad;牛女乘桥=Oxherd and Weaver Cross the Bridge;鼠化鸟=Rat Becomes a Bird;燕衔泥=Swallow Carries Mud;燕语雕梁=Swallow Chatters on the Carved Beam;燕岁幽谷=Swallow in the Secluded Valley;猪身挂甲=Pig Dressed in Armor;狳跨金鞍=Yayu Mounts the Golden Saddle;狳受封荫=Yayu Receives a Title;
狼守天门=Wolf Guards the Gate of Heaven;狼藉虎威=Wolf Borrows the Tiger’s Might;犬正大宰=Dog as Chief Minister;犬吠蛇穴=Dog Barks at the Snake’s Hole;犬坐亭堂=Dog Sits in the Hall;犬喜腊雪=Dog Delights in the Winter Snow;雉喜巽风=Pheasant Delights in the Southeast Wind;金鸡叫日=Golden Rooster Calls the Sun;乌藏宝卵=Crow Hides Precious Eggs;水府真人=Perfected One of the Water Palace;金锁雷门=Golden Lock on the Thunder Gate;猴捧宝瓶=Monkey Holds the Precious Vase;猴戏柳圃=Monkey Plays in the Willow Garden;猴攀马背=Monkey Climbs the Horse’s Back;飞仙降虎=Flying Immortal Subdues the Tiger;猴盗鸡卵=Monkey Steals Eggs;官掌六部=Official over the Six Ministries;犴催麒麟=Wild Dog Drives the Qilin;飞犴乘风=Flying Wild Dog Rides the Wind;羊化白犭矍=Goat Becomes a White Ape;羊化白犭矍=Goat Becomes a White Ape;马骤天庭=Horse Gallops to the Heavenly Court;马居天驷=Horse in the Heavenly Team;马披金鞍=Horse Wears the Golden Saddle;马饮夏泉=Horse Drinks at the Summer Spring;马头带剑=Sword at the Horse’s Head;骅骝浴海=Fine Steed Bathes in the Sea;鹿带花冠=Deer Wears a Crown of Flowers;鹿朝凤阙=Deer Attends the Phoenix Gate;白鹿衔花=White Deer Carries a Flower;蛇化龙=Snake Becomes a Dragon;蚓起虬蜺=Earthworm Rises as a Rainbow;
蛟退化龟=Dragon Dwindles into a Turtle;龙居思杀=Dragon Sits amid Killing;兔厄丧车=Rabbit Meets the Hearse;兔赶蛇穴=Rabbit Driven to the Snake’s Hole;狐投土穿=Fox Falls into the Earthen Hole;狐蟠水路=Fox Coils on the Waterway;虎投门阑=Tiger Falls at the Gate;虎失威势=Tiger Loses Its Might;獬退化鹰=Xiezhi Dwindles into a Hawk;破栏=Broken Fence;牛耕火地=Ox Plows Burning Ground;恒蜂蛇=Ever among Wasps and Snakes;恆蜂蛇=Ever among Wasps and Snakes;逢牛毒药=Ox Meets Poison;鼠盗猴索=Rat Steals the Monkey’s Rope;燕遭鹰=Swallow Caught by the Hawk;瑜入社坛=Yayu Enters the Village Altar;雉金陷猱=Pheasant Trapped by the Golden Ape;家鸡折翅=Rooster Breaks a Wing;犴黑纵=Wild Dog Meets the Black Hound;马行蹄=Horse with a Bad Hoof;马厄塩车=Horse Burdened with the Salt Cart;马厄盐车=Horse Burdened with the Salt Cart;
蛟龙专丑=Dragon Holds Chou;禄登巨浪=Bounty Rides Great Waves;猛虎游林=Fierce Tiger Roams the Forest;虎啸辰位=Tiger Roars in Chen;尾火狮子=The Wei Mansion as a Lion;花豹游林=Spotted Leopard Roams the Forest;箕离白狸=Leopard and the White Civet;狮入未宫=Lion Enters the Wei Palace;牛弄江波=Ox Plays in the River Waves;蝠当盛夏=Bat in High Summer;鼠食牛田=Rat Feeds in the Ox’s Field;燕子乘风=Swallow Rides the Wind;室壁蛟蜃=Shi and Bi Become Dragons;室耕池户=Pig Plows the Pond;偷游土田=Yayu Slips into the Field;狼持虎执=Wolf Holds the Tiger’s Power;奎吞离宫=Wolf Feeds in the Li Palace;鹰大居驰=Hawk and Hound in Full Chase;雉鸣丑位=Pheasant Calls in Chou;鸡叫巽位=Rooster Calls in the Southeast;鸟噪穿林=Birds Clamor through the Wood;毕舞天门=Crow Dances at the Gate of Heaven;猿马得气=Ape and Horse in Season;井缠人马=The Well and the Horseman;羊质虎皮=Goat in a Tiger’s Skin;马行地上=Horse Walks the Earth;蛇入坎宫=Snake Enters the Kan Palace;翌宿待春=The Yi Mansion Awaits Spring;翌轸随龙=Yi and Zhen Follow the Dragon;
蛟入汤中=Dragon in Boiling Water;蛟游刀上=Dragon Walks on Knives;狐鬼丧鹰=Fox and Goat Fall to the Hawk;虎战牛宫=Tiger Fights in the Ox’s Palace;虎恐井犴=Tiger Fears the Wild Dog;虎居木内=Tiger Shut in the Wood;豹居井中=Leopard in the Well;斗春辰位=Xiezhi in Chen in Spring;鼠潜虎穴=Rat Hides in the Tiger’s Den;鼠潜戌宫=Rat Hides in the Xu Palace;燕落辰位=Swallow Falls into Chen;燕飞井上=Swallow Flies over the Well;猪怕刀砧=Pig Fears Knife and Block;豹窥虎穴=Leopard Peers into the Tiger’s Den;猿猴怕未=Apes and Monkeys Fear Wei;井居卯上=The Wild Dog in Mao;鬼临大分=The Goat in the Xu Palace;翌啄井下=The Snake Pecked in the Wei Palace;蛇吞干宫=The Snake Swallowed in the Qian Palace;蛇吞乾宫=The Snake Swallowed in the Qian Palace;轸畏酉宫=The Earthworm Fears the You Palace`);
// 刻本异体先归一
const VAR = { 寛: '宽', 鍾: '钟', 犂: '犁', 貍: '狸', 戸: '户', 啗: '啖' };
const norm = (v)=>v.replace(/[寛鍾犂貍戸啗]/g, (x)=>VAR[x]);
export function patternName(v0){
	const v = norm(v0);
	if(WHOLE[v]){ return WHOLE[v]; }
	const thing = THING[v.slice(2)];
	return v.length === 4 && BEAST[v[0]] && DOES[v[1]] && thing ? `${BEAST[v[0]]} ${DOES[v[1]]} ${thing}` : v0;
}

// 福禄上格、贫贱下命的条件原文(简体)→ 英文;日文照登原文
const LIFE = pairsOf(`春夏日生施云雨有济物之功=born by day in spring or summer: it brings clouds and rain and helps all things|春・夏の昼に生まれれば、雲雨を施して万物を助ける功がある;
春夏夜生江湖之内壬辰是也=born by night in spring or summer amid rivers and lakes, that is, Ren Chen|春・夏の夜、川や湖の中に生まれる。壬辰がこれに当たる;
春夏夜生寅宫是也=born by night in spring or summer, in the Yin palace|春・夏の夜、寅宮に生まれるのがこれである;
秋冬夜生位上得兔狐是也=born by night in autumn or winter, with Rabbit or Fox in the place|秋・冬の夜に生まれ、位に兎と狐を得るのがこれである;
秋冬夜生得申辰乙己为之巽风=born by night in autumn or winter with Shen, Chen, Yi or Ji: this is the Southeast Wind|秋・冬の夜に生まれ、申・辰・乙・己を得れば、巽の風となる;
秋冬夜生下食獐鹿=born by night in autumn or winter: it preys on deer below|秋・冬の夜に生まれれば、下って獐と鹿を食う;
秋冬夜生卯位下食狐兔=born by night in autumn or winter in Mao: it preys on Fox and Rabbit|秋・冬の夜、卯の位に生まれれば、下って狐と兎を食う;
秋冬夜生午位下食獐鹿=born by night in autumn or winter in Wu: it preys on deer|秋・冬の夜、午の位に生まれれば、下って獐と鹿を食う;
为巨狮宫正所也=the rightful seat of the great lion|巨獅の宮で、正しい居場所である;
夏生江湖化犀蛟之贵壬辰是也=born in summer amid rivers and lakes: it becomes a noble rhino-dragon, that is, Ren Chen|夏、川や湖に生まれれば貴い犀蛟に化ける。壬辰がこれに当たる;
夏秋夜生午位飞腾自在=born by night in summer or autumn in Wu: it flies free|夏・秋の夜、午の位に生まれれば、自在に飛び上がる;
秋冬夜降田野得牛之食=born by night in autumn or winter in the fields: it shares the Ox’s food|秋・冬の夜、田野に降りれば、牛の食を得る;
居申酉干得庚辛为天厨冬夜生方贵=in Shen or You with stem Geng or Xin, the Heavenly Kitchen, noble only if born on a winter night|申・酉に居て庚・辛の干を得れば天厨。冬の夜の生まれで初めて貴い;
得乙巳入格丁巳贱格丁酉贵命=Yi Si completes the pattern, Ding Si is a low one, Ding You a noble life|乙巳を得れば格に入り、丁巳は賤格、丁酉は貴命;
二宿春夏生得江湖化为龙蜃大贵=either mansion, born in spring or summer with rivers and lakes, becomes a dragon: very noble|二宿とも春・夏に生まれて川や湖を得れば、竜や蜃に化けて大いに貴い;
得丁巳巳巳癸巳有蛇蚓之食=with Ding Si, Ji Si or Gui Si there are snakes and worms to eat|丁巳・己巳・癸巳を得れば、蛇や蚓の食がある;
得丑得牛宿交合主文科高第=with Chou or the Ox mansion in union: high honors in examinations|丑を得る、または牛宿と合えば、文科で高く及第する;
秋冬夜生寅宫假虎豹之威风=born by night in autumn or winter in Yin: it borrows the might of Tiger and Leopard|秋・冬の夜、寅宮に生まれれば、虎と豹の威を借りる;
夜生午宫下食柳张=born by night in Wu: it preys on Liu and Zhang|夜、午宮に生まれれば、下って柳と張を食う;
冬生巳未为鹰=born in winter in Si or Wei: it is a hawk|冬、巳・未に生まれれば鷹となる;
二宿春夏生丑时谓向寅啼=either mansion, born in spring or summer in the Chou hour: it calls toward Yin|二宿とも春・夏の丑の刻に生まれれば、寅に向かって鳴くという;
辰地化凤巳位有蛇蚓之食=in Chen it becomes a phoenix, in Si it has snakes and worms to eat|辰の地で鳳に化け、巳の位で蛇や蚓の食がある;
春夏得乙卯为林=in spring or summer Yi Mao is its wood|春・夏に乙卯を得れば、林となる;
辛亥为天门化三足神乌庚戌亦是=Xin Hai is the Gate of Heaven, where it becomes the three-legged sun crow, Geng Xu likewise|辛亥は天門で、三本足の神の烏に化ける。庚戌も同じ;
二宿喜秋生得乙卯为花菓见午与马合=either mansion likes autumn birth, Yi Mao is its fruit, and with Wu it joins the Horse|二宿とも秋の生まれを喜び、乙卯を花と実とし、午を見れば馬と合う;
得寅位食虎豹=in Yin it eats Tiger and Leopard|寅の位を得れば、虎と豹を食う;
临山持虎势=near the hills it holds the tiger’s power|山に臨めば、虎の勢いを持つ;
春夏生江湖化海马=born in spring or summer amid rivers and lakes: it becomes a sea horse|春・夏に川や湖に生まれれば、海馬に化ける;
居申位天元得戊字为坤得气=in Shen with stem Wu, which is Kun: it is in its strength|申の位に居て天干に戊を得れば坤となり、気を得る;
三月得乙卯花菓大贵之命=Yi Mao fruit in the third month: a very noble life|三月に乙卯の花と実を得れば、大いに貴い命;
居子地得丙壬戊字化玄武武贵命=in Zi with Bing, Ren or Wu: it becomes the Dark Warrior, a noble military life|子の地に居て丙・壬・戊を得れば、玄武に化けて武で貴い命;
二月于寅午艮山有威=in the second month, in Yin, Wu or Gen, it has power|二月、寅・午・艮山にあれば威がある;
春夏居辰位见庚甲字大贵=in spring or summer in Chen with Geng or Jia: very noble|春・夏に辰の位に居て庚・甲を見れば、大いに貴い;
二宿居巳地退化为蛇蚓无变也=either mansion in Si dwindles into snake or worm and cannot change|二宿とも巳の地に居れば、蛇や蚓に退化して変わることができない;
二宿居申所畏金刃庚辛二字夭折=either mansion in Shen fears the blade, and Geng or Xin means early death|二宿とも申に居れば刃を恐れ、庚・辛があれば早く死ぬ;
秋冬日生畏巳未酉夭=born by day in autumn or winter it fears Si, Wei and You: early death|秋・冬の昼の生まれは巳・未・酉を恐れ、早く死ぬ;
春夏日生田中与牛战不宁=born by day in spring or summer it fights the Ox in the field and has no peace|春・夏の昼に生まれれば、田で牛と争って安らがない;
得乙未宫大凶夭=in the Yi Wei palace: great misfortune, early death|乙未の宮を得れば大凶で、早く死ぬ;
江湖失地遇壬癸没溺=out of place amid rivers and lakes, with Ren or Gui it drowns|川や湖で地の利を失い、壬・癸に会えば溺れる;
得戊地见戊字坎坑纵威不猛=on Wu ground with stem Wu it is in a pit, and its power is not fierce|戊の地で戊の字を見れば穴に落ち、威を振るっても強くない;
春夏日生畏蛟龙之啖=born by day in spring or summer it fears being eaten by the dragon|春・夏の昼に生まれれば、蛟竜に食われるのを恐れる;
日生寅宫狐狸吞戊字大凶=born by day in Yin it is swallowed by the fox, and stem Wu is very unlucky|昼、寅宮に生まれれば狐狸に呑まれ、戊の字は大凶;
畏犬所伏=it fears the dog in wait|犬に伏せられるのを恐れる;
春夏居辰贫困也=in Chen in spring or summer: poverty|春・夏に辰に居れば、貧しい;
己未畏鹰乙未犴=in Ji Wei it fears the hawk, in Yi Wei the wild dog|己未では鷹を、乙未では犴を恐れる;
二八月居庚申辛酉大凶=in the second or eighth month in Geng Shen or Xin You: great misfortune|二月・八月に庚申・辛酉に居れば、大凶;
居寅位畏虎豹所伤=in Yin it fears harm from Tiger and Leopard|寅の位に居れば、虎と豹に傷つけられるのを恐れる;
秋冬日生畏己未损己=born by day in autumn or winter it fears Ji Wei, which harms it|秋・冬の昼の生まれは己未を恐れ、身を損なう;
畏心月狐妖媚触休=it fears the seductive Fox, whose touch ends it|心月狐の妖しい媚びを恐れ、触れれば終わる;
戌宫甲戌庚字是也=the Xu palace, that is, Jia Xu with stem Geng|戌宮で、甲戌と庚の字がこれである;
未宫有鹰所啄=in the Wei palace a hawk pecks it|未宮では鷹についばまれる;
畏猪偷吞=it fears being swallowed by the pig|猪に盗み食いされるのを恐れる;
被鸡雉所食丁巳字贫夭=eaten by Rooster and Pheasant, and Ding Si means poverty and early death|鶏と雉に食われる。丁巳の字があれば貧しく、早く死ぬ`);

const MOOD = { 近官利贵: ['close to office, gains from the noble', '官に近く貴人に利あり'], 四海升名: ['famous far and wide', '名を四海に揚げる'], 为人本分: ['honest and dutiful', '分をわきまえ実直'], 胆小心伶: ['timid but clever', '臆病だが利発'], 聪明淫乱: ['clever and sensual', '聡明だが色に溺れる'], 猛勇无心: ['fierce, without guile', '勇猛で裏がない'], 行藏如雅: ['refined in bearing', '立ち居が優雅'], 梗直无私: ['upright and unselfish', '剛直で私心がない'], 辛勤劳碌: ['hard-working, toiling', '勤勉で苦労が多い'], 义善心公: ['kind and fair', '義に厚く公平'], 有终无始: ['ends well, begins poorly', '始めは悪く終わりは良い'], 伶俐多能: ['quick and able', '利口で多才'], 窥洪无毒: ['looks fierce, no malice', '見た目は激しいが悪意はない'], 心高志诚: ['high-minded and sincere', '志が高く誠実'], 多恩恤直: ['generous and straightforward', '恩情があり率直'], 义宗慈仁: ['loyal and merciful', '義理堅く慈悲深い'], 性刚无毒: ['hard-tempered, no malice', '気は強いが悪意はない'], 口快心雄: ['outspoken and bold', '口が早く気が大きい'], 清闲近贵: ['at leisure, near the noble', '悠々として貴人に近い'], 机巧言浮: ['ingenious, loose in speech', '器用だが言葉が軽い'], 心慈口毒: ['kind heart, sharp tongue', '心は優しく口は辛い'], 直梗恩情: ['blunt but warm', 'まっすぐで情が深い'], 有忠有孝: ['loyal and filial', '忠と孝を備える'], 性急无存: ['impatient, keeps nothing', '短気で蓄えが残らない'], 德名出众: ['known for virtue', '徳と名が抜きん出る'], 心善慈仁: ['good and merciful', '善良で慈悲深い'], 性燥心傲: ['hot-tempered and proud', '気短で傲慢'], 三教贤人: ['a sage of the three teachings', '三教に通じた賢人'] };
const DO = { 婚礼: ['weddings', '婚礼'], 出行: ['travel', '旅立ち'], 裁衣: ['cutting clothes', '裁縫'], 动土: ['breaking ground', '動土'], 立柱: ['raising pillars', '立柱'], 移徙: ['moving house', '引っ越し'], 葬: ['burial', '葬儀'], 播种: ['sowing', '種まき'], 买卖: ['trade', '売買'], 建屋: ['building a house', '家を建てる'], 买田园: ['buying land', '田畑の購入'], 建造: ['construction', '建築'], 嫁娶: ['marriage', '嫁取り・嫁入り'], 祭祀: ['worship', '祭祀'], 婚姻: ['marriage', '婚姻'], 上梁: ['raising beams', '棟上げ'], 裁衣外皆凶: ['all but cutting clothes', '裁縫のほかはすべて凶'], 造作: ['building works', '造作'], 开池: ['digging ponds', '池を掘る'], 开门: ['making doors', '門を開ける'], 造屋: ['building houses', '家造り'], 收财: ['collecting money', '集金'], 开门放水: ['making doors and drains', '門と水路を開く'], 造高楼: ['tall buildings', '高い建物'], 修造: ['repairs', '修繕'], 修屋: ['repairing the house', '家の修理'], 开店: ['opening a shop', '開店'], 竖柱起门: ['raising pillars and doors', '柱と門を立てる'], '婚姻(公事吉)': ['marriage (public affairs are fine)', '婚姻（公事は吉）'], '婚姻（公事吉）': ['marriage (public affairs are fine)', '婚姻（公事は吉）'], 造桥: ['building bridges', '橋を架ける'], 掘井: ['digging wells', '井戸掘り'], '百事忌(大恶日)': ['everything (a very bad day)', '万事を忌む（大悪日）'], 立门: ['setting up gates', '門を立てる'], '葬(官禄至)': ['burial (brings office)', '葬儀（官禄至る）'], 起造: ['starting to build', '着工'], 造新房: ['building a new house', '新築'], 百事不宜: ['everything', '万事'], 入学: ['starting school', '入学'], 往北方出行: ['travel to the north', '北への旅立ち'] };
const BIRDS = { 凤凰: ['Phoenix', '鳳凰'], 鸿雁: ['Wild Goose', '鴻雁'], 白鸽: ['White Dove', '白鳩'], 金鸡: ['Golden Rooster', '金鶏'], 孔雀: ['Peacock', '孔雀'], 双雁: ['Pair of Geese', '双雁'], 朱雀: ['Vermilion Bird', '朱雀'], 燕子: ['Swallow', '燕'], 白鹿: ['White Deer', '白鹿'], 仙鹤: ['Crane', '仙鶴'], 鸳鸯: ['Mandarin Ducks', '鴛鴦'], 狮子: ['Lion', '獅子'] };
const SEASON = { 春: ['spring', '春'], 夏: ['summer', '夏'], 秋: ['autumn', '秋'], 冬: ['winter', '冬'] };
const EL = { 木: ['Wood', '木'], 火: ['Fire', '火'], 土: ['Earth', '土'], 金: ['Metal', '金'], 水: ['Water', '水'], 日: ['Sun', '日'], 月: ['Moon', '月'] };
const PY = { 子: 'Zi', 丑: 'Chou', 寅: 'Yin', 卯: 'Mao', 辰: 'Chen', 巳: 'Si', 午: 'Wu', 未: 'Wei', 申: 'Shen', 酉: 'You', 戌: 'Xu', 亥: 'Hai' };
const group = (p, o)=>Object.keys(o).reduce((a, k)=>({ ...a, [`${p}·${k}`]: o[k] }), {});
const REL = { 吞: ['Devours', '呑む'], 啖: ['Bites', '啖う'], 战: ['Fights', '戦う'], 合: ['In harmony', '合'] };

const HEADS = '角亢氐房心尾箕斗牛女虚危室壁奎娄胃昴毕觜参井鬼柳星张翼轸';
const HEAD_PY = 'Jiao Kang Di Fang Xin Wei Ji Dou Niu Nü Xu Wei Shi Bi Kui Lou Wei Mao Bi Zi Shen Jing Gui Liu Xing Zhang Yi Zhen'.split(' ');
export const XIANQIN_TERMS = {
	'#宿曜相性': ['Xiu Yao Compatibility', '宿曜の相性'], 本命宿: ['Birth Mansion', '本命宿'], 业宿: ['Karma Mansion', '業宿'], 胎宿: ['Womb Mansion', '胎宿'], 对方本命宿: ['Other’s Birth Mansion', '相手の本命宿'], 相性: ['Relation', '相性'], 由使用者指定: ['chosen by you', '使用者の指定'],
	'命、业、胎三位以外只给距离': ['beyond the Life, Karma and Womb mansions only the distance is given', '命・業・胎の三つ以外は距離だけを示す'], 难遇的强缘: ['a rare, strong bond', 'まれな強い縁'], '三九·命': ['Life', '命'], '三九·业': ['Karma', '業'], '三九·胎': ['Womb', '胎'],
	'重心·重三传锁泊(飞伏得地失位为主)': ['Three Transmissions and the Locked Berth first (hidden or in place, out of place)', '三伝と鎖泊を重く見る（飛伏・得地・失位が主）'], '重心·重翻禽倒将(我彼禽胜负为主)': ['Fan Qin and Dao Jiang first (whether Self or Other wins)', '翻禽と倒将を重く見る（我と彼の勝負が主）'],
	演禽: ['Yan Qin', '演禽'], 演禽命盘: ['Yan Qin (28 Animals) Reading', '演禽 命盤'],
	星: ['Star', '星'], 日柱: ['Day Pillar', '日柱'], 禽: ['Animal', '禽'], ...group('元', { 上元: ['Upper', '上元'], 中元: ['Middle', '中元'], 下元: ['Lower', '下元'] }), 情性: ['Nature', '情性'], 所在宫: ['Palace', '所在の宮'], 与胎星: ['To Conception Star', '胎星との関係'], 三宫三星与格局: ['Three Palaces, Three Stars, Grade', '三宮三星と格局'], 元辰禽: ['Birth-Year Animal', '元辰禽'], 判语: ['Reason', '判語'], 四季得时: ['In Season', '四季の得時'], 当令得时: ['in season now', '当季で得時'], 得时: ['in season', '得時'],
	部分得时得地: ['partly in season and in place', '一部は時と地を得る'], 得时得地: ['in season and in place', '時と地を得る'], 失时失地: ['out of season and out of place', '時も地も失う'], '日/火禽日生，得气': ['a Sun or Fire animal born by day, in its strength', '日・火の禽で昼生まれ、気を得る'], '月/水禽夜生，得气': ['a Moon or Water animal born by night, in its strength', '月・水の禽で夜生まれ、気を得る'],
	...group('格', { 上格: ['Upper Grade', '上格'], 中格: ['Middle Grade', '中格'], 下格: ['Lower Grade', '下格'] }), ...group('行', EL), ...group('性', MOOD), ...group('关系', REL), ...group('事', DO), ...group('胎兽', BIRDS), ...group('季', SEASON), ...group('占', { 我: ['Self', '我'], 彼: ['Other', '彼'] }),
	...group('候', { 春: ['spring', '春'], 月: ['month', '月'], 春夏: ['spring or summer', '春夏'], 夜: ['night', '夜'], 日: ['day', '日'], 夏夜: ['summer night', '夏の夜'], 土: ['Earth', '土'], 日生: ['born by day', '昼生まれ'], 年见: ['in the year pillar', '年に見る'], 春凶: ['unlucky in spring', '春は凶'], 二八月: ['months 2 and 8', '二・八月'], 冬见: ['seen in winter', '冬に見る'], 二: ['month 2', '二月'] }),
	日生: ['Day birth', '昼生まれ'], 夜生: ['Night birth', '夜生まれ'], 季令: ['Season', '季節'], 昼夜: ['Day / Night', '昼夜'], 三元: ['Era', '三元'],
	十二宫与宫星: ['Twelve Palaces and Their Stars', '十二宮と宮星'], 宫: ['Palace', '宮'], 宫星: ['Star', '宮星'], '大限（虚岁）': ['Decade (age)', '大限（数え年）'], 同宫: ['Also Here', '同宮'], 科名星: ['Honors Star', '科名星'], 寿数星: ['Longevity Star', '寿星'], 官禄宫: ['Career Palace', '官禄宮'], 奴仆宫: ['Servants Palace', '奴僕宮'], 下一大限: ['Next Decade', '次の大限'], 大限: ['Decade Limit', '大限'], 小限: ['Year Limit', '小限'],
	大限与流年小限: ['Decade and Year Limits', '大限と小限'], 起运虚岁: ['First Decade at Age', '起運の数え年'], 行限方向: ['Direction', '進む向き'], 命宫天干: ['Life Palace Stem', '命宮の天干'], 小限起法: ['Year Limit Rule', '小限の起こし方'], '胎星起一岁，一年一宿': ['age 1 at the Conception Star, one mansion per year', '胎星から一歳、一年に一宿'], 小限虚岁: ['Age', '数え年'], 顺行: ['forward', '順行'], 逆行: ['backward', '逆行'],
	胎命二星的贵贱格: ['Noble and Low Patterns of the Two Stars', '胎星・命星の貴格と賤格'], 类: ['Class', '類'], 格: ['Pattern', '格'], 条件: ['Condition', '条件'], 所需干支: ['Pillars Required', '必要な干支'], 贵格: ['Noble', '貴格'], 贱格: ['Low', '賤格'], 福禄上格: ['Blessed', '福禄上格'], 贫贱下命: ['Poor', '貧賤下命'],
	'演法：起禽与占断': ['Casting: Animals and Judgment', '演法：起禽と占断'], 禽位: ['Position', '禽の位'], 我彼: ['Self / Other', '我と彼'], 时禽: ['Hour Animal', '時禽'], 日禽: ['Day Animal', '日禽'], 月禽: ['Month Animal', '月禽'], 活曜: ['Active Star', '活曜'], 我彼胜负: ['Self against Other', '我彼の勝負'], 断法重心: ['Judged by', '断法の重点'], 三传四课: ['three transmissions and four lessons', '三伝四課'], 翻禽倒将: ['turned animal and reversed general', '翻禽倒将'], 锁泊: ['locking and mooring', '鎖泊'], 值日宿: ['Mansion of the Day', '値日宿'], 宜: ['Good for', '宜'], 忌: ['Avoid', '忌'], 投胎: ['Came as', '投胎'],
	...group('胜负', { '比和→相持': ['same element: a stand-off', '比和：互角'], '我克彼→吉(我胜)': ['Self controls Other: favorable, Self wins', '我が彼を剋す：吉（我の勝ち）'], '彼克我→凶(彼胜)': ['Other controls Self: unfavorable, Other wins', '彼が我を剋す：凶（彼の勝ち）'], '我生彼→泄': ['Self feeds Other: drained', '我が彼を生む：洩れる'], '彼生我→受助': ['Other feeds Self: helped', '彼が我を生む：助けを得る'] }),
	日曜: ['Sun', '日曜'], 月曜: ['Moon', '月曜'], 火曜: ['Mars', '火曜'], 水曜: ['Mercury', '水曜'], 木曜: ['Jupiter', '木曜'], 金曜: ['Venus', '金曜'], 土曜: ['Saturn', '土曜'],
	半吉: ['Half lucky', '半吉'], 半吉半凶: ['Mixed', '半吉半凶'], 大吉: ['Very lucky', '大吉'], 大凶: ['Very unlucky', '大凶'],
	二十八宿对照: ['The 28 Mansions', '二十八宿の対照'], 合宿: ['Paired Mansion', '合宿'], 三元起宿: ['Era Start', '三元の起宿'], 科名月: ['Honors Month', '科名の月'], 正像: ['True Image', '正像'], 吞啖战合规则: ['Devour, Bite, Fight, Harmony', '呑・啖・戦・合の規則'], 贵贱赋与鉴形赋: ['Rhapsodies of the Noble and the Low', '貴賤賦と鑑形賦'],
	入式历法: ['Calendar', '入式の暦'], 自动换算农历: ['converted to the lunar calendar', '旧暦に自動換算'], 行限顺逆: ['Direction of Limits', '大限の順逆'], '万化仙禽 命星宫天干阴阳定顺逆(男阳顺阴逆、女反)': ['Wan Hua Xian Qin: set by the stem of the Life Palace (men: yang forward, yin backward; women the reverse)', '『万化仙禽』は命宮の天干の陰陽による（男は陽順陰逆、女は逆）'], '三僚作 男女皆顺': ['Sanliao: always forward', '三僚の説は男女とも順行'], 演法流派: ['School', '流派'], 我彼取法: ['Self and Other', '我彼の取り方'], 演法设置: ['Options', '設定'], '翻禽=我/倒将=彼': ['turned animal is Self, reversed general is Other', '翻禽が我、倒将が彼'], '时禽=我/翻禽=彼': ['hour animal is Self, turned animal is Other', '時禽が我、翻禽が彼'], '到将=我正将/番禽=彼正将': ['reversed general is Self, turned animal is Other', '到将が我、番禽が彼'],
	不用活曜: ['no active star', '活曜を用いない'], 活曜取番禽系: ['active star by the Fan Qin line', '活曜は番禽系'], 活曜取翻禽系: ['active star by the turned-animal line', '活曜は翻禽系'], 加旬头位移: ['with ten-day shift', '旬頭の位移を加える'], 不加旬头位移: ['without ten-day shift', '旬頭の位移を加えない'], '禽星五行 七政': ['elements by the seven luminaries', '禽の五行は七政による'], '禽星五行 汪绂重配': ['elements as reassigned by Wang Fu', '禽の五行は汪紱の配当'],
};
export const XIANQIN_PATTERNS = [
	[/^宿名·(.)$/, (m)=>`${HEAD_PY[HEADS.indexOf(m[1])]} ${m[1]}`, (m)=>`${{ 参: '参', 娄: '婁', 毕: '畢', 张: '張', 轸: '軫', 虚: '虚' }[m[1]] || m[1]}宿`],
	[/^宿距·(\d+)$/, (m)=>`${m[1]} mansions apart`, (m)=>`${m[1]}宿離れる`],
	[/^格名·(.+)$/, (m)=>patternName(m[1]), (m, t)=>t(m[1])],
	[/^命宫(.)\((.)\)生\/助(...)\((.)\)，得地$/, (m, t)=>`the Life Palace ${PY[m[1]]} (${t(`行·${m[2]}`)}) feeds ${t(m[3])} (${t(`行·${m[4]}`)}): in place`, (m, t)=>`命宮${m[1]}（${m[2]}）が${t(m[3])}（${m[4]}）を助け、地を得る`],
	[/^(...)于(.)季得时$/, (m, t)=>`${t(m[1])} is in season in ${t(`季·${m[2]}`)}`, (m, t)=>`${t(m[1])}は${m[2]}に時を得る`],
	[/^农历(\d+)年(闰?\d+)月(\d+)日$/, (m)=>`${m[1]}, ${m[2].charAt(0) === '闰' ? 'leap ' : ''}month ${m[2].replace('闰', '')}, day ${m[3]}`, (m)=>`${m[1]}年${m[2].replace('闰', '閏')}月${m[3]}日`],
	[/^农历(闰?)(\d+)月(?:(\d+)日)?$/, (m)=>`${m[1] ? 'leap ' : ''}lunar month ${m[2]}${m[3] ? `, day ${m[3]}` : ''}`, (m)=>`旧暦${m[1] ? '閏' : ''}${m[2]}月${m[3] ? `${m[3]}日` : ''}`],
	[/^(\d)元(\d)将$/, (m)=>`era ${m[1]}, general ${m[2]}`, (m)=>`${m[1]}元${m[2]}将`],
	[/^月禽口诀 (.) 版$/, (m)=>`month animal by verse ${m[1]}`, (m)=>`月禽は口訣${m[1]}版`],
	[/^(古人贵赋|古人贱赋|鉴形赋)：(.+)$/, (m)=>`${{ 古人贵赋: 'On the noble', 古人贱赋: 'On the low', 鉴形赋: 'On judging form' }[m[1]]}: ${m[2]}`, (m)=>`${m[1]}：${m[2]}`],
];
XIANQIN_TERMS['鉴形赋：开篇：三才奠位，五行化生。主旨：颜回仁学早岁夭亡，盗跖凶顽年高矍铄(论穷达寿夭)。'] = ['Rhapsody of Reflected Forms: it opens with the Three Powers taking their places and the Five Elements giving birth. Its point: Yan Hui, kind and learned, died young, while the brutal Robber Zhi lived long and hale (on poverty and success, long life and early death).', '鑑形賦：三才が位を定め、五行が生み出すところから始まる。主旨：仁と学の顔回は若くして死に、凶暴な盗跖は老いても矍鑠としていた（窮達と寿夭を論じる）。'];
Object.keys(LIFE).forEach((k)=>{ XIANQIN_TERMS[k] = LIFE[k].split('|'); });
XIANQIN_TERMS['春夏日生畏蛟龙之啗'] = XIANQIN_TERMS['春夏日生畏蛟龙之啖'];
// 栏名已写「农历」,值里不再重一遍
const LUNAR = /^农历(\d+年闰?\d+月\d+日)$/;
const PRE = /^(?:元|行|性|关系|格|季|候|格名|事|占|胜负|胎兽|重心)·(.+)$/;
// 前缀只给译名分义用,中文里去掉;宿名、三九的单字补成「毕宿」「业宿」,距离写成一句
export const xianqinZh = (s)=>{
	const m = s.match(PRE) || s.match(LUNAR);
	if(m){ return m[1]; }
	const x = s.match(/^(宿名|三九|宿距)·(.+)$/);
	return x ? (x[1] === '宿距' ? `相隔 ${x[2]} 宿` : `${x[2]}宿`) : s;
};
