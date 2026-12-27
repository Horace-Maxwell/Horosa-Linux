// 户型图两法(纳气、八卦阳宅)的文字与小规则:标记分组、手里拿着哪件工具该提醒什么、做到哪一步说哪一步。纯函数,不碰界面。
import { MARKER_TYPES, BAGUA_MARKER_TYPES, ADVICE, TIPS } from '../engine/constants';
import { SCHOOL_CN } from '../liqiWorkspace/snapshot';

export const PALETTES = Object.freeze({
	naqi: [
		{ key: 'wind', label: '宜在气位', types: MARKER_TYPES.filter((t)=>t.category === 'wind') },
		{ key: 'water', label: '宜在水位', types: MARKER_TYPES.filter((t)=>t.category === 'water') },
		{ key: 'neutral', label: '别的', types: MARKER_TYPES.filter((t)=>t.category === 'neutral') },
	],
	bagua: [
		{ key: 'member', label: '家里人', types: BAGUA_MARKER_TYPES.filter((t)=>t.kind === 'member') },
		{ key: 'feature', label: '灶、厕、厅、门', types: BAGUA_MARKER_TYPES.filter((t)=>t.kind === 'feature') },
	],
});
export const typeLabel = (id)=>([...MARKER_TYPES, ...BAGUA_MARKER_TYPES].find((t)=>t.id === id) || {}).label || '';

const HINTS = {
	drawRect: '在图上拖一个框，把房子框住',
	drawDoorLine: '从门里往门外，按住拖一条线',
	drawBaguaNorth: '从房屋正中往正北，按住拖一条线',
	drawStoveFacing: '从灶台往做饭的人面朝的那边，按住拖一条线',
};
export const hintOf = (vm)=>(vm.mode === 'placeMarker' ? `点图上的位置，放下「${typeLabel(vm.markerType)}」` : (HINTS[vm.mode] || ''));

const isSet = (n)=>n !== null && n !== undefined;
export const naqiReady = (vm)=>isSet(vm.unitAzimuth) && isSet(vm.doorImageAngle);
// 放错了位的:气位的东西落在水位,水位的东西落在气位;灶台旁的水槽归厨房看,不算
export const misplaced = (vm)=>((vm.naqi && vm.naqi.markers) || []).filter((m)=>m.sector && !m.ok && !m.kitchen && m.category !== 'neutral');

// 结论:做到哪一步说哪一步;判得出来才说结果。todo.focus = 点一下就拿起那件工具
const TOP_NORTH = { t: '没定之前，先当图的上边是正北。' };
export function planHead(vm, view, palette){
	const door = vm.mode === 'drawDoorLine' ? null : { label: '画入户门', focus: 'door' };
	const place = palette ? null : { label: '放标记', focus: 'marker' };
	const naqi = vm.techMode !== 'bagua';
	const eyebrow = [SCHOOL_CN[naqi ? 'naqi' : 'bagua'], view.text, view.yunText];
	if(!vm.imgLoaded){ return { eyebrow, title: '', lead: '' }; }   // 放图的入口就在下面,不再写一遍
	if(!vm.rectActive){ return { eyebrow, title: '把房子框出来', lead: '在图上拖一个框贴住外墙，盘心就落在房屋正中。', todo: vm.mode === 'drawRect' ? null : { label: '开始框', focus: 'rect' } }; }
	if(naqi){
		if(!isSet(vm.unitAzimuth) && !isSet(vm.doorImageAngle)){ return { eyebrow, title: '定门向', lead: '左边填单元门朝几度，再在图上从门里往门外画一条线。', more: TOP_NORTH, todo: door }; }
		if(!isSet(vm.doorImageAngle)){ return { eyebrow, title: '还差入户门的方向', lead: '在图上从门里往门外画一条线，八方才对得准。', more: TOP_NORTH, todo: door }; }
		if(!isSet(vm.unitAzimuth)){ return { eyebrow, title: '还差单元门的度数', lead: '站在单元门口朝外，手机指南针指着几度，就在左边填几度。', more: TOP_NORTH }; }
		const na = vm.naqi, list = (na && na.markers) || [];
		if(!list.length){ return { eyebrow, title: '把门窗灶水点上去', lead: '选一种，点到图上它所在的位置。', todo: place }; }
		const bad = misplaced(vm);
		return {
			eyebrow, title: '', phrases: [{ t: `${na.score} 分，${na.grade}`, bits: [`${na.score} / 100`, na.grade] }], tone: na.grade === '吉' ? 'good' : (na.grade === '慎' ? 'bad' : ''),
			lead: bad.length ? `放上去的 ${list.length} 处，有 ${bad.length} 处位置不对。` : `放上去的 ${list.length} 处，位置都合适。`,
			tags: bad.map((m)=>{ const at = m.actual === 'wind' ? '气位' : '水位'; return { t: `${m.label}在${at}`, bits: [m.label, at], tone: 'bad' }; }),
		};
	}
	if(!isSet(vm.baguaOrient)){ return { eyebrow, title: '定正北', lead: '左边选正北朝图的哪一边，或者直接在图上画。', more: TOP_NORTH, todo: vm.mode === 'drawBaguaNorth' ? null : { label: '在图上画', focus: 'north' } }; }
	const bg = vm.bagua || { members: [], features: [] };
	const got = (bg.members || []).filter((m)=>m.hex);
	if(!got.length && !(bg.features || []).length){ return { eyebrow, title: '把家里人点上去', lead: '选一个人，再点他睡的那间。', todo: place }; }
	if(!got.length){ return { eyebrow, title: '还没有放家里人', lead: '灶、厕这几处已经在右边断了。把人点到各自睡的那间，才得得出卦。', todo: place }; }
	return { eyebrow, title: '', phrases: got.slice(0, 3).map((m)=>({ t: `${m.role}得${m.hex.name}`, bits: [m.role, m.hex.name] })), lead: got.length > 3 ? `另有 ${got.length - 3} 人，见右边。` : '' };
}

export const FILTERS = Object.freeze([
	{ key: 'all', label: '全部', test: ()=>true },
	{ key: 'ok', label: '位置合适', test: (m)=>m.ok },
	{ key: 'wind-bad', label: '气位冲突', test: (m)=>m.category === 'wind' && !!m.sector && !m.ok },
	{ key: 'water-bad', label: '水位冲突', test: (m)=>m.category === 'water' && !!m.sector && !m.ok },
	{ key: 'unknown', label: '未定位', test: (m)=>!m.sector },
]);
// 一处标记的状态:一两个字 + 颜色
export function verdictOf(m){
	if(m.center){ return { t: '不计', tone: '' }; }
	if(!m.sector){ return { t: '未定位', tone: '' }; }
	if(m.category === 'neutral'){ return { t: '观察', tone: '' }; }
	if(m.kitchen){ return { t: '归厨房看', tone: '' }; }
	return m.ok ? { t: '合适', tone: 'good' } : { t: '冲突', tone: 'bad' };
}

export const NAQI_TIPS = TIPS;
export const NAQI_ADVICE = ADVICE;
export const BAGUA_TIPS = [
	'先框出房屋，盘心就是整层的正中（太极点）；再定正北。',
	'选一个人或一处格局，点到图上对应的位置，卦就出来了。',
	'成员以「在家中的名分」为准：有子女＝父/母，未婚长子女＝长子/长女，依兄姐婚况顺延。',
];
export const MEMBER_RULE = '成员以在家中的「名分」定卦（传统八卦阳宅法）：① 有子女→父(乾)/母(坤)（含已婚之夫/妻、未婚生子、离婚有子）；② 未婚第一子/女→长子(震)/长女(巽)；③ 自己未婚、上有 1 个未婚兄/姐→次子(坎)/次女(离)；④ 上有 2 个未婚兄/姐→三子(艮)/三女(兑)；⑤ 兄姐婚嫁后排序顺延（如姐出嫁，次女升长女）；⑥ 子女多于三者「三个一组」循环对应 1·4 / 2·5 / 3·6（即第 4 子当长子、第 4 女当长女）。';
// 传统八卦阳宅:判定方法与特例
export const BAGUA_METHODS = [
	'取卦法：名在上（人在家名分之本命卦）× 位在下（卧房在整层正中·太极点所看的方位卦）→ 得一 64 卦，依此卦之卦象读断其人事吉凶。',
	'成员定义：有子女＝父(乾)/母(坤)；未婚第一子女＝长子(震)/长女(巽)；自己未婚、上有 1 未婚兄/姐＝次子(坎)/次女(离)，上有 2 个＝三子(艮)/三女(兑)；兄姐婚嫁后顺延。',
	'三个一组：子女多于三者按 1·4 / 2·5 / 3·6 循环对应——第 4 子当长子、第 4 女当长女，以此类推。',
	'四个儿子之源：夫命有二子、妻命有二子，合为四子，故子或貌似父、或貌似母（命理统计之经验）。',
	'成格逢三：3 天~3 月起效、3 月~3 年、最慢 6 年成格；凶宅多在第三年应灾（皆“三”字出头）。',
	'形神论：名＝位（同卦）主家和万事兴；居父母位者心态早熟（男居西北乾多晚婚）。',
	'排位升降：父1 母2 长子3 长女4 次子5 次女6 三子7 三女8——居较长位则升官发财/婚期提前，居较幼位则延后。',
	'四类象：厨房＝刀象（此卦家人易血光，宜调灶口避正向）；厕所＝浊气（此卦家人易气病/破财/口舌）；客厅＝客象（聚少离多）；卧房＝即宫位（在此排 64 卦）。',
	'缺角断法：缺角超过三分之一，则该卦位对应之家人待不住此宅（如西南缺→母待不住）；宜先补全为方正再从中心测向。',
	'一层一论断：只计睡人之层；一层有厨房、另层睡人无厨房，则只算睡人那层。',
	'方位特法：东南角(巽)宜嫁女、代表无婚之女将很快出嫁；西北角(乾)为夫妻一世之位，缺则难得丈夫助力；求子东往北主生男、东往南主生女；床位脚朝吉（延年）方利健康。',
	'三代同堂：长子娶媳后父母退位、住三子之位（天山遁/屯，退隐之象），以子女之耐心奉养父母即为孝。',
];

// 八宅「照图上的标记填」:图上的门、床、灶各在哪一方(按叠图的正北算)。两套标记都认;一样东西有几处就取先放的那处
export const FROM_PLAN = Object.freeze({ doorGua: ['entryDoor', 'f-door'], mainGua: ['bed'], stoveGua: ['stove', 'f-kitchen'] });
