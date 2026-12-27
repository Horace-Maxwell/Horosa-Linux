// 「择日」整页的「常用条件」。每一条都有出处:书名 + 原文(摘句照书里的字,不改字),对不上书的不写。
// 书里还提到、而条件表里没有对应项的,在 rest 里写明,不假装已经算进去。
// 原文都核对过本机「典籍」书库(《煙波釣叟歌》《欽定協紀辨方書》《太乙金鏡式經》《六壬大全》)与公开原典(《Bṛhat Saṃhitā》第九十九章)。
// 没有查到成说的技法(紫微)只给常看的几类条件,不编口诀。
//
// 一条 = { key, title, quote, from, rest?, leaves: () => [{ type, params, negate?, joiner? }], focus? }
//   focus:加进来以后点选好第几条(有需要自己定的项,如往哪个方向)
//   options:书里的说法要连设置一起换的(如按日干看贵人),点了一并换上;「设置」那一行会写出来,撤销时一起回去

const XIEJI33 = '《欽定協紀辨方書》卷三十三';
const XIEJI34 = '《欽定協紀辨方書》卷三十四';
const XIEJI7 = '《欽定協紀辨方書》卷七';
const YANBO = '《煙波釣叟歌》';

// 黄历:按「什么事」问。只列通书用事词表里真有的词(宜忌判定与黄历页同一张表)
export const HUANGLI_EVENTS = ['嫁娶', '入宅', '移徙', '开市', '交易', '出行', '动土', '修造', '安床', '安葬', '祭祀', '求医'];
export function huangliEventLeaf(event){
	return { type: 'yongshi_verdict', params: { event, want: ['yi'] } };
}

const PILLARS = ['year', 'month', 'day', 'time'];
function pillarPairs(){
	const out = [];
	PILLARS.forEach((a, i)=>PILLARS.slice(i + 1).forEach((b)=>out.push([a, b])));
	return out;
}

const QIMEN_STARTERS = [
	{
		key: 'qm_ji', title: '青龙返首或飞鸟跌穴',
		quote: '丙加甲兮鳥跌穴，甲加丙兮龍返首。只此二者是吉神，為事如意十八九。', from: YANBO,
		leaves: ()=>[{ type: 'pattern_ji', params: { names: ['青龙回首', '飞鸟跌穴'], palaces: [], matchMode: 'any' } }],
	},
	{
		key: 'qm_men', title: '要去的方向上有开、休、生门',
		quote: '八門若遇開休生，諸事逢之總趁情。', from: YANBO,
		rest: '先按正南写好，点开这一条改成你要去的方向。',
		leaves: ()=>[{ type: 'door', params: { values: ['开', '休', '生'], palaces: [2], matchMode: 'any' } }],
		focus: 0,
	},
	{
		key: 'qm_xiong', title: '避开四个凶格',
		quote: '請觀四者是凶神，百事逢之莫措手。', from: YANBO,
		leaves: ()=>[{ type: 'pattern_xiong', params: { names: ['螣蛇夭矫', '朱雀投江', '青龙逃走', '白虎猖狂'], palaces: [], matchMode: 'any' }, negate: true }],
	},
	{
		key: 'qm_buyu', title: '不要五不遇时、时干入墓',
		quote: '五不遇時龍不精，號為日月損光明。……又有時干入墓宮，課中時下忌相逢。', from: YANBO,
		leaves: ()=>[{ type: 'pattern_xiong', params: { names: ['五不遇时', '时干入墓'], palaces: [], matchMode: 'any' }, negate: true }],
	},
];

const BAZI_STARTERS = [
	{
		key: 'bz_chong', title: '四柱地支互不相冲',
		quote: '四柱最忌地支相衝，大凶。', from: XIEJI34,
		leaves: ()=>pillarPairs().map(([a, b])=>({ type: 'zhi_relation', params: { a, b, rel: 'chong' }, negate: true })),
	},
	{
		key: 'bz_he', title: '时支与日支六合或三合',
		quote: '或與日支三合六合，即吉。', from: XIEJI34,
		leaves: ()=>[
			{ type: 'zhi_relation', params: { a: 'day', b: 'time', rel: 'liuhe' } },
			{ type: 'zhi_relation', params: { a: 'day', b: 'time', rel: 'sanhe' }, joiner: 'any' },
		],
	},
	{
		key: 'bz_guiren', title: '时辰逢天乙贵人',
		quote: '惟貴人禄馬為吉。如甲戊庚日，以丑未時為貴人。', from: XIEJI34,
		rest: '书里的贵人按日干看，所以会把设置里的「神煞查法」一起换成「按日柱查」。',
		options: { godKeyPos: '日' },
		leaves: ()=>[{ type: 'shensha_has', params: { values: ['天乙贵人'], pillars: ['time'], matchMode: 'any' } }],
	},
	{
		key: 'bz_buyu', title: '不要五不遇时',
		quote: '五不遇時次凶，時干尅日干也。如甲日庚午時之類。', from: XIEJI34,
		leaves: ()=>[{ type: 'shishen_at', params: { layer: 'stem', gods: ['七杀'], pillars: ['time'], matchMode: 'any' }, negate: true }],
	},
	{
		key: 'bz_kong', title: '出行不用旬空的时辰',
		quote: '旬中空亡，截路空亡，忌出行，不忌葬事。', from: XIEJI34,
		rest: '截路空亡没有对应的条件，这里只管旬空。',
		leaves: ()=>[{ type: 'xunkong', params: { pillar: 'time', mode: 'not' } }],
	},
];

const TAIYI_STARTERS = [
	{
		key: 'ty_shi', title: '没有掩、迫，算数也和',
		quote: '但取時計太乙門具將發，陽隂和，主客無掩迫，則為吉時。', from: '《太乙金鏡式經》卷十「推太乙擇時法」',
		rest: '门具、将发没有对应的条件，需要在盘上自己看。',
		leaves: ()=>[
			{ type: 'geju_kind', params: { values: ['yan', 'po'], mode: 'without' } },
			{ type: 'shuli_kind', params: { suan: 'home', kinds: ['不和'] }, negate: true },
			{ type: 'shuli_kind', params: { suan: 'away', kinds: ['不和'] }, negate: true },
		],
	},
	{
		key: 'ty_ri', title: '没有掩、迫、关、击',
		quote: '無掩迫闗撃，則某日可以行師出軍征討，興造百事，反此俱不利也。', from: '《太乙金鏡式經》卷十「推太乙擇日」',
		leaves: ()=>[{ type: 'geju_kind', params: { values: ['yan', 'po', 'guan', 'ji'], mode: 'without' } }],
	},
];

const LIURENG_STARTERS = [
	{
		key: 'lr_tianmen', title: '贵人登天门（贵人在亥）',
		quote: '貴登天門為選時第一義。', from: XIEJI7,
		leaves: ()=>[{ type: 'guiren_pos', params: { values: ['亥'], dir: 'any' } }],
	},
	{
		key: 'lr_kong', title: '三传不落空亡',
		quote: '謂三傳皆空亡者是也……唯宜解散憂疑，欲成事而不可得也。', from: '《六壬大全》卷十',
		leaves: ()=>[{ type: 'chuan_kong', params: { mode: 'none' } }],
	},
];

const QIZHENG_STARTERS = [
	{
		key: 'qz_ni', title: '金星、水星不逆行，也不被太阳遮住',
		quote: '七政四餘，共十一曜，若遇逆伏，則凶者愈凶，吉者亦凶矣。', from: XIEJI33,
		rest: '书里说五星之中金、水二星吉，这里先管这两颗。',
		leaves: ()=>[
			{ type: 'speed_state', params: { body: '金', state: 'retro' }, negate: true },
			{ type: 'speed_state', params: { body: '水', state: 'retro' }, negate: true },
			{ type: 'combust', params: { body: '金', mode: 'free' } },
			{ type: 'combust', params: { body: '水', mode: 'free' } },
		],
	},
];

const BRIHAT99 = '《Bṛhat Saṃhitā》第九十九章';
const INDIA_STARTERS = [
	{
		key: 'in_vishti', title: '不用 Vishti 这个 Karana',
		quote: 'न हि विष्टिकृतं विदधाति शुभं', from: BRIHAT99,
		leaves: ()=>[{ type: 'karana', params: { values: ['Vishti'] }, negate: true }],
	},
	{
		key: 'in_hun', title: '婚嫁：避开 Rikta 日、Vishti、Vyatipata 与 Vaidhriti',
		quote: 'त्यक्त्वा च व्यतिपातवैधृतिदिनं विष्टिं च रिक्तां तिथिं', from: BRIHAT99,
		leaves: ()=>[
			{ type: 'tithi', params: { values: [4, 9, 14, 19, 24, 29] }, negate: true },
			{ type: 'karana', params: { values: ['Vishti'] }, negate: true },
			{ type: 'yoga', params: { values: [17, 27] }, negate: true },
		],
	},
];

const TIANXING_STARTERS = [
	{
		key: 'tx_voc', title: '月亮不空亡',
		quote: 'All manner of matters goe hardly on … when the Moon is voyd of course.', from: 'William Lilly, Christian Astrology (1647), p. 122',
		leaves: ()=>[{ type: 'considerations', params: { item: 'moon_voc', vocMode: 'classic' }, negate: true }],
	},
	{
		key: 'tx_via', title: '月亮不在燃烧之路',
		quote: '', from: 'Dorotheus of Sidon, Carmen Astrologicum V.5',
		leaves: ()=>[{ type: 'considerations', params: { item: 'via_combusta', variant: 'standard' }, negate: true }],
	},
];

function prefixed(prefix, list){
	return list.map((s)=>({ ...s, leaves: ()=>s.leaves().map((l)=>({ ...l, type: `${prefix}_${l.type}` })) }));
}

const STARTERS = {
	huangli: HUANGLI_EVENTS.map((event)=>({ key: `hl_${event}`, title: `宜${event}`, leaves: ()=>[huangliEventLeaf(event)] })),
	qimen: QIMEN_STARTERS,
	bazi: BAZI_STARTERS,
	taiyi: TAIYI_STARTERS,
	liureng: LIURENG_STARTERS,
	sanshi: [...prefixed('lr', LIURENG_STARTERS.slice(0, 1)), ...prefixed('qm', QIMEN_STARTERS.slice(0, 1)), ...prefixed('qm', QIMEN_STARTERS.slice(2, 3)), ...prefixed('ty', TAIYI_STARTERS.slice(1))],
	qizheng: QIZHENG_STARTERS,
	india: INDIA_STARTERS,
	tianxing: TIANXING_STARTERS,
};

export function startersOf(school){
	return STARTERS[school && school.key] || [];
}

// 问法 → 条件叶(参数以该类型的缺省打底,再盖上问法写的)
export function starterLeaves(school, starter){
	return starter.leaves().map((l)=>{
		const base = school.newLeaf(l.type);
		return { ...base, params: { ...base.params, ...l.params }, negate: !!l.negate, joiner: l.joiner || 'all' };
	});
}
