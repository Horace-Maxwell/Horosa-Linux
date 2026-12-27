// 北极神数两张姓氏表用到的姓(拼音),与鬼谷分定经一百格的格名英译。
const map = (s)=>s.trim().split(/\s*[;\n]\s*/).reduce((m, x)=>{ const i = x.indexOf(' '); return i > 0 ? { ...m, [x.slice(0, i)]: x.slice(i + 1) } : m; }, {});
export const SURNAME = map('郝 Hao;陶 Tao;史 Shi;吴 Wu;沈 Shen;秦 Qin;曹 Cao;许 Xu;张 Zhang;金 Jin;程 Cheng;江 Jiang;阎 Yan;汤 Tang;窦 Dou;吕 Lü;余 Yu;黄 Huang;宗 Zong;樊 Fan;蒋 Jiang;顾 Gu;孔 Kong;靳 Jin;孙 Sun;常 Chang;刘 Liu;康 Kang;蔺 Lin;毛 Mao;麻 Ma;苏 Su;王 Wang;仲 Zhong;魏 Wei;杨 Yang;关 Guan;董 Dong;鲍 Bao;崔 Cui;李 Li;芦 Lu;姚 Yao;潘 Pan;朱 Zhu;胡 Hu;林 Lin;殷 Yin;丁 Ding;卞 Bian;陈 Chen;巫 Wu;武 Wu;瞿 Qu;邓 Deng;白 Bai;孟 Meng;马 Ma;徐 Xu;贾 Jia;高 Gao;杜 Du;薛 Xue;栗 Li;何 He;谢 Xie;和 He;冯 Feng;田 Tian;牛 Niu;唐 Tang;童 Tong;赵 Zhao;范 Fan;袁 Yuan;屈 Qu;乔 Qiao;申 Shen;苗 Miao;郭 Guo;周 Zhou;雷 Lei;郑 Zheng;罗 Luo;纪 Ji;陆 Lu;鲁 Lu;安 An;梁 Liang;倪 Ni;钱 Qian;司 Si;苟 Gou;敬 Jing;钟 Zhong;锺 Zhong;侯 Hou;彭 Peng;方 Fang;石 Shi;傅 Fu;左 Zuo;穆 Mu;文 Wen;艾 Ai;宋 Song;燕 Yan;楚 Chu;贺 He;步 Bu;栾 Luan;任 Ren;费 Fei;廖 Liao;温 Wen;姜 Jiang;尹 Yin;容 Rong;苑 Yuan;甘 Gan;公 Gong;商 Shang;葛 Ge;洪 Hong;萧 Xiao;肖 Xiao');
export const PATTERN_NAME = map(`
远震雷霆 Thunder Shaking Afar;流水鸳鸯 Mandarin Ducks on Flowing Water;马过山川 Horse Crossing Hills and Streams;春暖莺啼 Orioles Singing in Warm Spring;渔父收论 Fisherman Reeling In
凤宿梧桐 Phoenix Roosting in the Parasol Tree;花遇残春 Flowers Meeting Late Spring;月隐云霞 Moon Hidden in Rosy Cloud;芳草逢春 Fragrant Grass Meeting Spring;白玉离尘 White Jade Free of Dust
竹间疏梅 Sparse Plum among Bamboo;雁过潇湘 Geese Crossing the Xiao and Xiang;日月同明 Sun and Moon Shining Together;鱼游清波 Fish Swimming in Clear Waves;雀立松林 Sparrow in the Pine Wood
篱外海棠 Crabapple beyond the Fence;邂逅金门 Chance Meeting at the Golden Gate;海底明珠 Bright Pearl on the Sea Floor;雁渡长沙 Geese Crossing Changsha;松柏同荣 Pine and Cypress Flourishing Together
盖水双莲 Twin Lotus Covering the Water;雀宿深林 Sparrow Roosting in the Deep Wood;虎困松林 Tiger Trapped in the Pine Wood;燕争莺巢 Swallow Contesting the Oriole’s Nest;雁逐鸾飞 Goose Flying after the Luan
孤雁失群 Lone Goose Parted from the Flock;天际孤鸿 Lone Swan at the Sky’s Edge;鹤立青松 Crane Standing on a Green Pine;山顶寒松 Cold Pine on the Summit;雁傍云霄 Geese beside the Clouds
枯木逢春 Withered Tree Meeting Spring;月透浮云 Moon Piercing Drifting Cloud;张弓持箭 Bow Drawn, Arrow in Hand;耕锄得宝 Treasure Found while Hoeing;桃杨开荣 Peach and Poplar in Bloom
乘槎渡水 Crossing the Water on a Raft;画楼独倚 Leaning Alone in the Painted Tower;月映浮云 Moon Shining on Drifting Cloud;鼠守陈仓 Rat Guarding the Old Granary;云开见月 Clouds Parting to Show the Moon
仙鹤凌云 Immortal Crane above the Clouds;鸿雁失群 Wild Goose Parted from the Flock;夜雨蟠桃 Night Rain on the Peaches of Immortality;独倚朱门 Leaning Alone at the Vermilion Gate;击破玉环 The Jade Ring Broken
驻扎孤军 A Lone Army Encamped;紫燕营巢 Purple Swallow Building Its Nest;芳草芝兰 Fragrant Grass and Orchids;沙里淘金 Panning Gold from Sand;池长双莲 Twin Lotus Growing in the Pond
云散月明 Clouds Scattered, Moon Bright;秋晚芙蓉 Hibiscus in Late Autumn;接树逢春 Grafted Tree Meeting Spring;雁过寒江 Geese Crossing the Cold River;凿石见玉 Jade Found by Cutting Stone
雨打荷花 Rain Beating the Lotus;石上栽松 Pine Planted on Rock;鸳鸯戏水 Mandarin Ducks Playing in Water;花落秋深 Flowers Falling in Deep Autumn;莺语东风 Orioles Speaking in the East Wind
革故鼎新 Casting off the Old, Founding the New;月照幽轩 Moon Shining on a Secluded Pavilion;孤雁带书 Lone Goose Bearing a Letter;春花秋叶 Spring Flowers, Autumn Leaves;鳌隐沧波 Great Turtle Hidden in the Deep;鼇隐沧波 Great Turtle Hidden in the Deep
莺宿野林 Oriole Roosting in the Wild Wood;云罩层城 Cloud over the Tiered City;双鱼戏水 Two Fish Playing in Water;云翳蟾光 Cloud Veiling the Moonlight;雁过高山 Geese Crossing High Mountains
云雾连山 Cloud and Mist Joining the Hills;玉碾连环 Linked Rings Cut from Jade;鱼龙波浪 Fish and Dragons in the Waves;石上灵芝 Lingzhi on the Rock;月勃金星 Moon Surging over Venus
宝剑重磨 Precious Sword Ground Again;松透旧林 Pine Rising through the Old Wood;玉宛蟠桃 Peaches in the Jade Garden;猿戏松林 Gibbons Playing in the Pine Wood;雁宿芦江 Geese Roosting on the Reed River
换骨成仙 New Bones, Becoming an Immortal;雁阵横空 Geese in Formation across the Sky;鱼翻吞藻 Fish Leaping, Swallowing Waterweed;花柳同荣 Flowers and Willows Flourishing Together;秋夜月华 Moonlight on an Autumn Night
鹏鹗搏风 Roc and Osprey Striking the Wind;金桥为名 The Golden Bridge;鸾镜新磨 Luan Mirror Newly Polished;雁行风急 Geese in a Hard Wind;青松傲雪 Green Pine Defying the Snow
岩前松桧 Pine and Juniper before the Cliff;芙蓉映水 Hibiscus Mirrored in Water;虎踞梅林 Tiger Crouching in the Plum Wood;松栽深岭 Pine Planted on the Deep Ridge`);
