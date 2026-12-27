// 条文正文的分句与归类(纯函数)。原文一字不改:这里只决定大字怎么断行、一条归进哪几类。

// 大字断行:空格分句的按空格,其余在句读之后断。行尾的半角句读换成全角、录文里垫底的星号不画。
export function verseLines(text){
	const s = `${text === undefined || text === null ? '' : text}`
		.replace(/\*+/g, ' ')
		.replace(/[，,]\s*$/g, '')
		.trim();
	if(!s){ return []; }
	const full = s.replace(/,/g, '，').replace(/;/g, '；').replace(/!/g, '！').replace(/\?/g, '？');
	const parts = full.match(/[^，。；！？\s]+[，。；！？]*/g) || [full];
	return parts.map((x)=>x.trim()).filter(Boolean);
}

// 列表里一条条文排成一行:句读与大字同一写法(半角换全角、垫底的星号不画),没有句读的分句留一个空格
export function verseInline(text){
	return verseLines(text).map((x)=>(/[，。；！？]$/.test(x) ? x : `${x} `)).join('').trim();
}

// 一条条文大致有几个字(决定大字用哪一号)
export function verseWeight(text){
	return verseLines(text).join('').replace(/[，。；！？]/g, '').length;
}

// 条文归类:按条文里的字判断(简繁两写都认),一条可以同时属于几类,也有归不进任何一类的
export const VERSE_CATS = [
	{ key: 'parents', label: '父母', re: /[父母]|椿|萱|[双雙][亲親]/ },
	{ key: 'siblings', label: '兄弟', re: /[兄弟姊姐妹]|昆玉|手足|棠棣|雁[行影序]|[鸿鴻孤]雁/ },
	{ key: 'marriage', label: '婚姻', re: /妻|妾|[鸳鴛鸾鸞姻嫁娶]|夫[主君宫宮命男配妇婦]|[联聯][姻盟]|洞房|琴[瑟弦]|佳偶|元配/ },
	{ key: 'children', label: '子女', re: /[儿兒麟]|子[息女立嗣]|[生产產][一二三四五六七八九十][子女]|[一二三四五六七八九十][子女](?![日时時])|弄[璋瓦]|丹桂|[兰蘭]桂|石皮/ },
	{ key: 'character', label: '性情', re: /性[^命]|心[慈直高性]|[刚剛聪聰][强強明直柔]|柔|[为為]人|忠厚|[诚誠][实實]|[勤节節][俭儉]/ },
	{ key: 'wealth', label: '财运', re: /[财財货貨]|富[贵貴足豪厚]|金[银銀]|[买買][卖賣]|[经經]商|商[贾賈]|田[园園产產宅]|[产產][业業]|[仓倉][库庫]/ },
	{ key: 'career', label: '功名', re: /功名|科[甲第名场場]|[举舉]人|[进進]士|泮|鹿[鸣鳴]|[榜宦]|官[职職居至运運]|[为為]官|翰林|青[云雲]|桂[宫宮枝]|[贡貢][生士]|秀才|武[职職举舉]/ },
	{ key: 'health', label: '健康寿元', re: /[病疾寿壽亡]|[归歸][阴陰泉土西]|[黄黃]泉|南柯|[黄黃]粱|命[终終]|[灾災][祸禍厄]/ },
	{ key: 'years', label: '年岁大运', re: /[岁歲运運]|流年|大限/ },
	{ key: 'birthday', label: '生辰', re: /生辰|生日|[降出]世|月.{0,6}[降出]生/ },
];

export function catsOf(text){
	const s = `${text || ''}`;
	return VERSE_CATS.filter((c)=>c.re.test(s)).map((c)=>c.key);
}
