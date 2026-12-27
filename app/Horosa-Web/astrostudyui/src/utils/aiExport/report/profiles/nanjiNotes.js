// 南极神数条文后面的评语:都是「此乃 X 过宿断 Y」这一类定式,一百多句逐句收太散,按成分拆开再组成句子。
// 每项 [中文, 类别, 英文, 日文];类别 s=从哪里看 x=过宿过星 a=犯煞 t=断什么 空=虚字。长的在前。
const PARTS = [
	['命元时日刻分', 's', 'the birth day, hour and quarter', '生まれた日・時・刻分'], ['命元日时刻分', 's', 'the birth day, hour and quarter', '生まれた日・時・刻分'],
	['命元之日辰', 's', 'the birth day', '日辰'], ['命元日辰', 's', 'the birth day', '日辰'], ['八字日辰', 's', 'the birth day', '日辰'], ['命元日主', 's', 'the Day Master', '日主'],
	['时之命元', 's', 'the birth hour', '生まれた時'], ['时刻命元', 's', 'the hour and quarter', '時刻'], ['命元之时刻', 's', 'the hour and quarter', '時刻'], ['命元时刻', 's', 'the hour and quarter', '時刻'],
	['命元之时', 's', 'the birth hour', '生まれた時'], ['命元之刻', 's', 'the birth quarter', '生まれた刻'], ['命元三刻', 's', 'the third quarter', '三刻'], ['命元时', 's', 'the birth hour', '生まれた時'], ['时刻', 's', 'the hour and quarter', '時刻'], ['日辰', 's', 'the birth day', '日辰'],
	['十二宫妻妾宫', 's', 'the Spouse palace', '妻妾宮'], ['十二宫之妻宫', 's', 'the Spouse palace', '妻宮'], ['十二宫妻宫', 's', 'the Spouse palace', '妻宮'], ['十二宫兄弟宫', 's', 'the Siblings palace', '兄弟宮'], ['十二宫兄宫', 's', 'the Siblings palace', '兄弟宮'], ['十二宫子息宫', 's', 'the Children palace', '子息宮'], ['十二宫于息宫', 's', 'the Children palace', '子息宮'], ['十二宫', 's', 'the twelve palaces', '十二宮'],
	['父母宫', 's', 'the Parents palace', '父母宮'], ['兄弟宫', 's', 'the Siblings palace', '兄弟宮'], ['子息宫', 's', 'the Children palace', '子息宮'], ['子妻宫', 's', 'the Children and Spouse palaces', '子息宮・妻宮'], ['寿宫', 's', 'the Lifespan palace', '寿宮'],
	['四利三元', 's', 'Si Li San Yuan', '四利三元'], ['上利三元', 's', 'Si Li San Yuan', '四利三元'], ['化五星', 's', 'the Five Planets', '五星'], ['五星', 's', 'the Five Planets', '五星'],
	['犯勾绞煞', 'a', 'struck by the Gou Jiao sha', '勾絞殺'], ['犯煞星', 'a', 'struck by sha', '犯殺'], ['犯贵煞', 'a', 'struck by a noble sha', '貴殺'], ['犯煞', 'a', 'struck by sha', '犯殺'], ['遇煞', 'a', 'meeting sha', '遇殺'], ['重煞', 'a', 'under heavy sha', '重殺'], ['神煞', 's', 'the shen sha', '神殺'], ['星煞', 's', 'the shen sha', '神殺'],
	['大运限', 's', 'the decade', '大運'], ['运限', 's', 'the luck period', '運限'], ['限运', 's', 'the luck period', '運限'], ['大限', 's', 'the major period', '大限'], ['月限', 's', 'the month', '月限'], ['童限', 's', 'the childhood years', '童限'], ['流年', 's', 'the year', '流年'], ['大运', 's', 'the decade', '大運'], ['小运', 's', 'the minor luck', '小運'], ['八字', 's', 'the eight characters', '八字'], ['命元', 's', 'the natal chart', '命元'], ['命格局', 's', 'the chart pattern', '命格'], ['命格', 's', 'the chart pattern', '命格'], ['格局', 's', 'the chart pattern', '格局'],
	['过星宿', 'x', 'crossing a mansion', '過宿'], ['过星位', 'x', 'crossing a star', '過星'], ['过星宫', 'x', 'crossing a star', '過星'], ['过宿', 'x', 'crossing a mansion', '過宿'], ['过星', 'x', 'crossing a star', '過星'], ['守宿', 'x', 'held by a mansion', '守宿'], ['地宿', '', '', ''],
	['父母寿元', 't', "the parents' lifespan", '父母の寿元'], ['父母两姓', 't', 'two sets of parents', '父母の二姓'], ['异父母', 't', 'different parents', '異父母'], ['父母相', 't', "the parents' animals", '父母の相'], ['父相', 't', "the father's animal", '父の相'], ['寿时子息', 't', 'lifespan and children', '寿元と子息'], ['寿元', 't', 'lifespan', '寿元'], ['寿尽', 't', 'the end of life', '寿の尽き'], ['寿日', 't', 'the day of death', '寿の尽きる日'], ['死之月日时', 't', 'the month, day and hour of death', '亡くなる月日時'], ['死日', 't', 'the day of death', '亡くなる日'], ['定死', 't', 'death', '死'], ['死命', 't', 'death', '死'],
	['婚元', 't', 'marriage', '婚姻'], ['婚缘', 't', 'marriage', '婚姻'], ['妻宫', 's', 'the Spouse palace', '妻宮'], ['兄弟', 't', 'siblings', '兄弟'], ['兄母', 't', 'siblings and mother', '兄弟と母'], ['子息', 't', 'children', '子息'], ['情性', 't', 'temperament', '性情'], ['性情', 't', 'temperament', '性情'], ['吉凶', 't', 'good or ill fortune', '吉凶'], ['命造', 't', 'the chart as a whole', '命造'], ['妻', 't', 'the wife', '妻'], ['夫', 't', 'the husband', '夫'],
	['断命元', '', '', ''], ['定命元', '', '', ''], ['占断法', '', '', ''], ['断法', '', '', ''], ['占断', '', '', ''], ['占法', '', '', ''], ['之断', '', '', ''], ['之占', '', '', ''], ['入格', '', '', ''], ['运', 's', 'the luck period', '運'], ['时', 's', 'the birth hour', '生まれた時'], ['刻', 's', 'the birth quarter', '生まれた刻'], ['命', 's', 'the natal chart', '命元'], ['限', 's', 'the luck period', '運限'],
	['断', '', '', ''], ['占', '', '', ''], ['法', '', '', ''], ['之', '', '', ''], ['中', '', '', ''], ['上', '', '', ''], ['和', '', '', ''], ['流', '', '', ''], ['数', '', '', ''], ['定', '', '', ''], ['在', '', '', ''], ['过', '', '', ''], ['入', '', '', ''], ['丑', 's', 'the branch Chou', '丑'],
];
// 不成定式的几句
const WHOLE = {
	此乃阴阳人之命格: ['The pattern of a person of both sexes.', '両性具有の命格。'], 此乃神经病之命格: ['The pattern of a troubled mind.', '心を病む命格。'], 此乃老来之怪命格: ['An odd pattern that shows in old age.', '老いてから現れる奇命の格。'], 此乃坤造之贵格: ['A noble pattern for a woman.', '女命の貴格。'], 此乃无子之命造: ['A chart without children.', '子のない命。'], 此乃坤造二婚命格: ['A woman who marries twice.', '女命で二度嫁ぐ命格。'], 此乃童限犯煞短寿命格: ['A short life: sha strikes in the childhood years.', '童限に殺を犯す短命の格。'], 此乃八字犯刑孤命格: ['A solitary chart: punishment in the eight characters.', '八字に刑を犯す孤独の命格。'],
	此星宿反校时刻法: ['The mansions are used in reverse to check the hour and quarter.', '星宿から時刻を逆に確かめる法。'], 此命格过宿定局: ['The mansion crossed fixes the pattern.', '過宿によって局が定まる命格。'], 此八字化星反断时刻分: ['The planets of the eight characters are used in reverse to judge the hour and quarter.', '八字の化星から時刻を逆に断ずる。'], 流年犯煞失母: ['The mother is lost in a year struck by sha.', '流年に殺を犯して母を失う。'], 此为此度过宿吉凶断: ['Good or ill fortune, judged from this degree crossing a mansion.', 'この度数の過宿による吉凶の断。'], 此为八字造化大运之限断吉凶: ['Good or ill fortune, judged from the decades of the eight characters.', '八字の大運による吉凶の断。'],
};
const uniq = (l)=>l.filter((x, i)=>l.indexOf(x) === i);
const and = (l)=>(l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);

function parse(text){
	const woman = /^(评?此)?坤造?(?![之二])/.test(text);
	let rest = text.replace(/^评?(此为|此乃|此)?/, '').replace(/^坤造?，?/, '');
	const got = { s: [], x: [], a: [], t: [] };
	while(rest){
		const hit = PARTS.find((p)=>rest.indexOf(p[0]) === 0);   // 表按长短排,先中先用
		if(!hit){ return null; }
		if(hit[1]){ got[hit[1]].push(hit); }
		rest = rest.slice(hit[0].length);
	}
	// 「命元」只在没有更具体的位置时才说
	const s = got.s.filter((x, i, l)=>x[3] !== '命元' || l.every((y)=>y[3] === '命元'));
	return s.length + got.x.length + got.a.length ? { ...got, s, woman } : null;
}
// lang: 0 英文,1 日文;拆不开的返回 null,交给全站译文
export function nanjiNote(s, lang){
	const text = `${s || ''}`.trim().replace(/。$/, '');
	if(WHOLE[text]){ return WHOLE[text][lang]; }
	const p = parse(text);
	if(!p){ return null; }
	const col = (k)=>uniq(p[k].map((x)=>x[2 + lang]));
	const [from, over, hit, on] = ['s', 'x', 'a', 't'].map(col);
	if(lang === 0){
		const base = [and(from) || 'the chart', over[0], and(hit)].filter(Boolean).join(from.length > 1 || (over.length && hit.length) ? ', ' : ' ');
		return `${p.woman ? 'For a woman: judged' : 'Judged'} from ${base}${on.length ? `; about ${and(on)}` : ''}.`;
	}
	const way = over.concat(hit).join('・');
	return `${p.woman ? '女命。' : ''}${from.join('・')}${way ? `${from.length ? 'の' : ''}${way}` : ''}による断${on.length ? `（${on.join('・')}）` : ''}。`;
}
