// 浑天仪 · 名目:四象分宿、各类对象一句话的来历、观测上的说法。
export const MANSION_SETS = ['角亢氐房心尾箕', '斗牛女虚危室壁', '奎娄胃昴毕觜参', '井鬼柳星张翼轸'];
// 英文界面的宿名:拼音(同音的靠位置分)
const PINYIN = ['Jiao Kang Di Fang Xin Wei Ji', 'Dou Niu Nü Xu Wei Shi Bi', 'Kui Lou Wei Mao Bi Zi Shen', 'Jing Gui Liu Xing Zhang Yi Zhen'].map((s)=>s.split(' '));
export const mansionPinyin = (name)=>{ const g = MANSION_SETS.findIndex((s)=>s.indexOf(name) >= 0); return g < 0 ? name : PINYIN[g][MANSION_SETS[g].indexOf(name)]; };
export const MANSION_GROUP = (name)=>Math.max(0, MANSION_SETS.findIndex((s)=>s.indexOf(name) >= 0));
export const GROUP_NAMES = ['东方青龙七宿之一', '北方玄武七宿之一', '西方白虎七宿之一', '南方朱雀七宿之一'];
export const BODY_KIND = {
	Sun: ['离我们最近的恒星', '盘分昼夜，就看它在不在地平上。'], Moon: ['地球的卫星', '约二十七天走完一圈。'],
	Mercury: ['内行星', '离太阳最近，只在晨昏低空露面。'], Venus: ['内行星', '日月之外最亮；晨见叫启明，昏见叫长庚。'], Mars: ['外行星', '色红，约两年与太阳相对一次。'],
	Jupiter: ['外行星', '约十二年一周天，一年大致走过一个星座。'], Saturn: ['外行星', '约二十九年半一周天，古人肉眼能见的最远行星。'],
	Uranus: ['外行星', '约八十四年一周天。'], Neptune: ['外行星', '约一百六十五年一周天。'], Pluto: ['矮行星', '约二百四十八年一周天。'],
	'North Node': ['推算点', '月亮由南向北穿过黄道之处，天上没有实体。'], 'South Node': ['推算点', '月亮由北向南穿过黄道之处，天上没有实体。'],
	'Pars Fortuna': ['推算点', '由上升、太阳、月亮三者的距离推出。'], 'Dark Moon': ['推算点', '月亮轨道离地球最远的方向，也叫月孛、莉莉丝。'], 'Purple Clouds': ['推算点', '古法推算的星，约二十八年一周天。'],
	Chiron: ['小天体', '走在土星与天王星之间，约五十年一周天。'], Ceres: ['矮行星', '火星与木星之间最大的一颗。'], Pallas: ['小行星', '在火星与木星之间。'], Juno: ['小行星', '在火星与木星之间。'], Vesta: ['小行星', '小行星里最亮的一颗。'],
	Syzygy: ['推算点', '起盘之前最近一次朔或望时，月亮所在的黄经。'],
};
export const LOT_KIND = ['推算点', '由上升点与两颗星的距离推出，天上没有实体。'];
export const AXIS_KIND = {
	Asc: '正从东边地平升起的黄道度数。', Desc: '正从西边地平落下的黄道度数。', MC: '正过子午圈、走到最高处的黄道度数。', IC: '正过子午圈、在脚下最低处的黄道度数。',
};
export const CIRCLES = {
	ecliptic: ['黄道', '太阳一年走的路。十二星座排在这条带上，每座三十度。'], equator: ['天赤道', '把地球的赤道投到天上。二十八宿沿着它排开。'], meridian: ['子午圈', '过正南、天顶、正北的一圈。星走到这里最高。'],
	vertical: ['卯酉圈', '过正东、天顶、正西的一圈。'], galactic: ['银道', '银河的中线。'], precession: ['岁差圈', '天极绕黄极走的一圈，约两万五千八百年走完；圈上的数字是年份。'], horizon: ['地平圈', '天与地相接之处。圈以下此刻看不见。'],
};
export const POINTS = {
	pn: ['北天极', '满天的星绕着它转；它在地平上的高度就是当地的北纬。'], ps: ['南天极', '南半球的星绕着它转。'], zenith: ['天顶', '头顶正上方。'], nadir: ['天底', '天顶正对面，脚下的方向。'],
	en: ['北黄极', '离黄道各处都是九十度。'], es: ['南黄极', '离黄道各处都是九十度。'], gn: ['北银极', '离银河最远的方向之一。'], gs: ['南银极', '离银河最远的方向之一。'], gc: ['银心', '银河系中心的方向，在人马座。'],
};
export const PHASES = { Exact: '正相位', Applicative: '入相', Separative: '出相' };
