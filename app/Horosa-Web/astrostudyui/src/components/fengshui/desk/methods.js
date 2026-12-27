// 风水二十种看法:分组与一句话说明(右侧竖排页签与搜索同一出处;名字取 SCHOOL_CN,与 AI 快照段名同一份)。
export const METHOD_GROUPS = Object.freeze([
	{ key: 'plan', label: '户型图', items: [
		{ key: 'naqi', desc: '在户型图上定门向，看门窗灶水各落在气位还是水位。' },
		{ key: 'bagua', desc: '家里每个人睡在哪一方，合成一个六十四卦来断。' },
	] },
	{ key: 'home', label: '宅与命', items: [
		{ key: 'bazhai', desc: '按坐山把八方分成四吉四凶，再看住的人合不合这座宅。' },
		{ key: 'mingli', desc: '先定这个人的命卦，再看哪几方对他有利。' },
		{ key: 'zhaiduan', desc: '外局、内局、流年合在一起断一座宅。' },
		{ key: 'huasha', desc: '哪里有形煞、气煞，各用什么办法化解。' },
	] },
	{ key: 'xuan', label: '玄空', items: [
		{ key: 'xuankong', desc: '按坐向和元运排运、山、向三盘，看旺星落在哪一方。' },
		{ key: 'liufa', desc: '谈养吾一派：零正、雌雄、金龙、挨星、城门、太岁六项合看。' },
		{ key: 'daxuankong', desc: '只排一张挨星盘，正神方要满、零神方要空。' },
		{ key: 'dagua', desc: '向首落在六十四卦的哪一卦，论卦气生旺。' },
		{ key: 'zibai', desc: '今年、这个月、这一天，九颗星各飞到哪一方。' },
	] },
	{ key: 'water', label: '水法', items: [
		{ key: 'sanhe', desc: '由去水口定局，起十二长生，看来水去水。' },
		{ key: 'shuilong', desc: '平地没有山，以水为龙，看水形抱不抱。' },
		{ key: 'fuxing', desc: '翻卦得九星，吉星方宜来水，凶星方宜去水。' },
		{ key: 'jingyin', desc: '来龙、向首、来水三者要同阴同阳。' },
		{ key: 'qiankun', desc: '由坐山定先天、后天等九个水位，看来去合不合局。' },
		{ key: 'jinsuo', desc: '坎坤震巽四方要有砂，乾兑艮离四方要有水。' },
	] },
	{ key: 'form', label: '罗经与形势', items: [
		{ key: 'luopan', desc: '转动指针，读出这个度数在罗盘每一层落在哪。' },
		{ key: 'xingshi', desc: '龙、穴、砂、水、向逐项看，合成一个分数。' },
	] },
	{ key: 'date', label: '择日', items: [
		{ key: 'zeri', desc: '动土、入宅挑日子：本年哪几方不能动，这一天合不合这座山。' },
	] },
]);
export const METHOD_KEYS = Object.freeze(METHOD_GROUPS.reduce((a, g)=>a.concat(g.items.map((x)=>x.key)), []));
const DESC = METHOD_GROUPS.reduce((o, g)=>{ g.items.forEach((x)=>{ o[x.key] = x.desc; }); return o; }, {});
export const methodDesc = (key)=>DESC[key] || '';
// 户型图两法:画在用户的图上(画布);其余十八法只要坐向与元运
export const isPlanMethod = (key)=>key === 'naqi' || key === 'bagua';
