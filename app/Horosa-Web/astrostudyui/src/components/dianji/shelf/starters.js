// 「从这里开始」:每个门类挑一本好入手的。
// 没读过任何书时,「全部典籍」顶上先给三本:五行是各门共用的底子,命与卜各一本。
export const FIRST_STARTERS = ['wuxing-dayi', 'yuanhai-ziping', 'huangjin-ce'];
export const STARTERS = [
	{ id: 'wuxing-dayi', category: '术数总论' },
	{ id: 'yuanhai-ziping', category: '八字' },
	{ id: 'huangjin-ce', category: '六爻' },
	{ id: 'kr3g0041', category: '七政四余' },
	{ id: 'kr3g0020', category: '堪舆' },
	{ id: 'kr3g0031', category: '大六壬' },
	{ id: 'ws-yisi-zhan', category: '天文占候' },
	{ id: 'kr3g0047', category: '太乙' },
	{ id: 'yanbo-diaosou-ge', category: '奇门遁甲' },
	{ id: 'kr3g0051', category: '择日历法' },
	{ id: 'kr3g0030', category: '易占' },
	{ id: 'kr1a0001', category: '易经' },
	{ id: 'kr3g0028', category: '杂占' },
	{ id: 'meihua-yishu', category: '梅花易数' },
	{ id: 'cezi-midie', category: '测字' },
	{ id: 'ziweidoushu-quanshu', category: '紫微斗数' },
	{ id: 'kr3g0005', category: '象数易学' },
	{ id: 'ws-guandi-lingqian', category: '灵签' },
	{ id: 'kr3b0011', category: '兵阴阳' },
	{ id: 'ws-zhoubi-suanjing', category: '天文历算' },
	{ id: 'ws-shaobing-ge', category: '谶纬预言' },
];

// 取「从这里开始」的书:门类页 = 这一门的那一本;总书架 = 三本。读过的不再列(读过的归「接着读」);书库里没有的跳过
export function startersFor(books, category, readIds){
	const read = readIds || [];
	const byId = {};
	(books || []).forEach((b)=>{ byId[b.id] = b; });
	const ids = category ? STARTERS.filter((s)=>s.category === category).map((s)=>s.id) : FIRST_STARTERS;
	return ids.map((id)=>STARTERS.find((s)=>s.id === id)).filter((s)=>s && byId[s.id] && read.indexOf(s.id) < 0).map((s)=>({ book: byId[s.id] }));
}
