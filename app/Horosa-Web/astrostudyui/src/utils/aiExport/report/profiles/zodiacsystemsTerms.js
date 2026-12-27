// 黄道制的译法。天上所在的星座:英文用国际天文学会的拉丁名,日文用国立天文台一系的假名星座名;分段的座名照占星的叫法。
const CONSTELLATIONS = {
	仙女: ['Andromeda', 'アンドロメダ座'], 唧筒: ['Antlia', 'ポンプ座'], 天燕: ['Apus', 'ふうちょう座'], 天鹰: ['Aquila', 'わし座'], 宝瓶: ['Aquarius', 'みずがめ座'], 天坛: ['Ara', 'さいだん座'],
	白羊: ['Aries', 'おひつじ座'], 御夫: ['Auriga', 'ぎょしゃ座'], 牧夫: ['Boötes', 'うしかい座'], 大犬: ['Canis Major', 'おおいぬ座'], 小犬: ['Canis Minor', 'こいぬ座'], 猎犬: ['Canes Venatici', 'りょうけん座'],
	雕具: ['Caelum', 'ちょうこくぐ座'], 鹿豹: ['Camelopardalis', 'きりん座'], 摩羯: ['Capricornus', 'やぎ座'], 船底: ['Carina', 'りゅうこつ座'], 仙后: ['Cassiopeia', 'カシオペヤ座'], 半人马: ['Centaurus', 'ケンタウルス座'],
	仙王: ['Cepheus', 'ケフェウス座'], 鲸鱼: ['Cetus', 'くじら座'], 蝘蜓: ['Chamaeleon', 'カメレオン座'], 圆规: ['Circinus', 'コンパス座'], 巨蟹: ['Cancer', 'かに座'], 天鸽: ['Columba', 'はと座'],
	后发座: ['Coma Berenices', 'かみのけ座'], 南冕: ['Corona Australis', 'みなみのかんむり座'], 北冕: ['Corona Borealis', 'かんむり座'], 巨爵: ['Crater', 'コップ座'], 南十字: ['Crux', 'みなみじゅうじ座'], 乌鸦: ['Corvus', 'からす座'],
	天鹅: ['Cygnus', 'はくちょう座'], 海豚: ['Delphinus', 'いるか座'], 剑鱼: ['Dorado', 'かじき座'], 天龙: ['Draco', 'りゅう座'], 小马: ['Equuleus', 'こうま座'], 波江: ['Eridanus', 'エリダヌス座'],
	天炉: ['Fornax', 'ろ座'], 双子: ['Gemini', 'ふたご座'], 天鹤: ['Grus', 'つる座'], 武仙: ['Hercules', 'ヘルクレス座'], 时钟: ['Horologium', 'とけい座'], 长蛇: ['Hydra', 'うみへび座'],
	水蛇: ['Hydrus', 'みずへび座'], 印第安: ['Indus', 'インディアン座'], 小狮: ['Leo Minor', 'こじし座'], 蝎虎: ['Lacerta', 'とかげ座'], 狮子: ['Leo', 'しし座'], 天兔: ['Lepus', 'うさぎ座'],
	天秤: ['Libra', 'てんびん座'], 豺狼: ['Lupus', 'おおかみ座'], 天猫: ['Lynx', 'やまねこ座'], 天琴: ['Lyra', 'こと座'], 山案: ['Mensa', 'テーブルさん座'], 显微镜: ['Microscopium', 'けんびきょう座'],
	麒麟: ['Monoceros', 'いっかくじゅう座'], 苍蝇: ['Musca', 'はえ座'], 矩尺: ['Norma', 'じょうぎ座'], 南极: ['Octans', 'はちぶんぎ座'], 蛇夫: ['Ophiuchus', 'へびつかい座'], 猎户: ['Orion', 'オリオン座'],
	孔雀: ['Pavo', 'くじゃく座'], 飞马: ['Pegasus', 'ペガスス座'], 英仙: ['Perseus', 'ペルセウス座'], 凤凰: ['Phoenix', 'ほうおう座'], 绘架: ['Pictor', 'がか座'], 南鱼: ['Piscis Austrinus', 'みなみのうお座'],
	双鱼: ['Pisces', 'うお座'], 船尾: ['Puppis', 'とも座'], 罗盘: ['Pyxis', 'らしんばん座'], 网罟: ['Reticulum', 'レチクル座'], 玉夫: ['Sculptor', 'ちょうこくしつ座'], 天蝎: ['Scorpius', 'さそり座'],
	盾牌: ['Scutum', 'たて座'], 巨蛇: ['Serpens', 'へび座'], 六分仪: ['Sextans', 'ろくぶんぎ座'], 天箭: ['Sagitta', 'や座'], 人马: ['Sagittarius', 'いて座'], 金牛: ['Taurus', 'おうし座'],
	望远镜: ['Telescopium', 'ぼうえんきょう座'], 南三角: ['Triangulum Australe', 'みなみのさんかく座'], 三角: ['Triangulum', 'さんかく座'], 杜鹃: ['Tucana', 'きょしちょう座'], 大熊: ['Ursa Major', 'おおぐま座'], 小熊: ['Ursa Minor', 'こぐま座'],
	船帆: ['Vela', 'ほ座'], 室女: ['Virgo', 'おとめ座'], 飞鱼: ['Volans', 'とびうお座'], 狐狸: ['Vulpecula', 'こぎつね座'],
};
const LETTER = { 甲: 'A', 乙: 'B', 丙: 'C', 丁: 'D', 戊: 'E', 己: 'F' };
const KIND = { 十三星座: ['Thirteen signs', '十三星座'], 十四星座: ['Fourteen signs', '十四星座'], 十二段: ['Twelve unequal signs', '不等分の十二星座'] };
const VERSION = { 官方边界: ['IAU boundaries', 'IAU境界'], 官方边界实测: ['IAU boundaries, measured', 'IAU境界（実測）'], 巨蟹零度起: ['from 0° Cancer', '蟹座0°起点'], 中点: ['midpoint', '中点'], 等分: ['equal', '等分'], 综合本: ['composite version', '総合版'] };
// 「十三星座 · 甲本」「十三星座 · 甲乙均值」「十三星座 · 巨蟹零度起(旧排法)」
const version = (m, i)=>{
	const v = m[2];
	const old = /[(（]旧排法[)）]$/.test(v);
	const base = v.replace(/[(（]旧排法[)）]$/, '');
	const one = base.match(/^(\S)本$/);
	const two = base.match(/^(\S)(\S)均值$/);
	const t = VERSION[base] ? VERSION[base][i] : one && LETTER[one[1]] ? [`version ${LETTER[one[1]]}`, `${LETTER[one[1]]}版`][i] : two && LETTER[two[1]] ? [`mean of versions ${LETTER[two[1]]} and ${LETTER[two[2]]}`, `${LETTER[two[1]]}版と${LETTER[two[2]]}版の平均`][i] : base;
	return i ? `${KIND[m[1]][1]}・${t}${old ? '（旧配列）' : ''}` : `${KIND[m[1]][0]}, ${t}${old ? ' (older arrangement)' : ''}`;
};
export const ZODIACSYSTEMS_TERMS = {
	...Object.keys(CONSTELLATIONS).reduce((a, k)=>{ a[`座·${k}`] = CONSTELLATIONS[k]; return a; }, {}),
	黄道制: ['Zodiac Systems', '黄道の方式'], 白羊: ['Aries', '牡羊座'], 处女: ['Virgo', '乙女座'], 水瓶: ['Aquarius', '水瓶座'], 蛇夫: ['Ophiuchus', 'へびつかい座'], 鲸鱼: ['Cetus', '鯨座'],
	分段: ['Division', '分割'], 银心黄经: ['Galactic center', '銀河中心の黄経'],
	回归黄道: ['Tropical', 'トロピカル'], 这种分段: ['This Division', 'この分割'], 天上所在星座: ['Constellation in the Sky', '実際の星座'], 银河黄道: ['Galactic Zodiac', '銀河黄道'], 十三宫: ['Thirteen Houses', '十三ハウス'],
	'#与回归黄道相比': ['Compared with the Tropical Zodiac', 'トロピカルとの違い'], 换了座: ['Sign changes', 'サインが変わる'], 仍在本座: ['Same sign', 'サインが同じ'], 不在黄道星座: ['Off the zodiac', '黄道外の星座'], 分段与天上不同座: ['Division and sky differ', '分割と実際が異なる'], 没有: ['None', 'なし'],
	'#各座里的星': ['Occupants by Sign', 'サイン別の天体'], '#各星位置': ['Positions', '天体の位置'],
	'#进出星座的时刻': ['Constellation Ingresses', '星座の出入り'], 来自: ['From', '前の星座'], 进入时刻: ['Entered', '入った時刻'], 现在: ['Now In', '現在'], 离开时刻: ['Leaves', '出る時刻'], 去往: ['To', '次の星座'], 其他: ['Other', 'その他'],
	'黄经不变，只把黄道按长短不等的十三段来分，天蝎与射手之间多出蛇夫；一段可以长过三十度，度数从段头起算。': ['Longitudes do not change; the ecliptic is divided into thirteen unequal segments, with Ophiuchus between Scorpio and Sagittarius. A segment may be longer than 30°, and degrees count from its start.', '黄経はそのままで、黄道を長さの異なる十三の区間に分ける。蠍座と射手座の間にへびつかい座が入る。30°を超える区間もあり、度数は区間の始まりから数える。'],
	'黄经不变，只把黄道按长短不等的十二段来分；一段可以长过三十度，度数从段头起算。': ['Longitudes do not change; the ecliptic is divided into twelve unequal segments. A segment may be longer than 30°, and degrees count from its start.', '黄経はそのままで、黄道を長さの異なる十二の区間に分ける。30°を超える区間もあり、度数は区間の始まりから数える。'],
	'黄经不变，只把黄道分成十四段，多出鲸鱼与蛇夫；度数从段头起算。': ['Longitudes do not change; the ecliptic is divided into fourteen segments, adding Cetus and Ophiuchus. Degrees count from the start of the segment.', '黄経はそのままで、黄道を十四の区間に分け、鯨座とへびつかい座を加える。度数は区間の始まりから数える。'],
	'按天文学的八十八星座边界，由赤经赤纬定；星有黄纬，可能落在黄道以外的星座。': ['By the boundaries of the 88 modern constellations, from right ascension and declination. A body has latitude, so it can lie in a constellation off the zodiac.', '現代の八十八星座の境界により、赤経・赤緯から決める。天体には黄緯があるため、黄道外の星座に入ることもある。'],
	'以银河系中心的黄经为白羊零度，重新数十二座。': ['The twelve signs counted again with the galactic center at 0° Aries.', '銀河中心の黄経を牡羊座0°として、十二サインを数え直したもの。'],
	'上升为第一宫头，各宫宽窄依次取十三星座的座长；宫号后面是宫内度数，按每宫三十度折算。': ['The Ascendant is cusp 1, and each house is as wide as the thirteen signs in order; the figure after the house number is the degree within it, scaled to 30° per house.', 'アセンダントを第1カスプとし、各ハウスの幅は十三星座の長さを順に取る。ハウス番号の後の数字はハウス内の度数で、1ハウス30°に換算する。'],
};
export const ZODIACSYSTEMS_PATTERNS = [
	[/^(十三星座|十四星座|十二段) · (\S+)$/, (m)=>version(m, 0), (m)=>version(m, 1)],
];
