// 不是盘的几页(utils/pageOwnExport)导出用的词:一个字、两个字的栏目名在全站词表里另有所指,写在这里只管这一页。[英文, 日文]
export const PAGE_TERMS = {
	page_planetarium: {
		天体清单: ['Bodies', '天体リスト'], 行向: ['Motion', '運行'], 地平: ['Horizon', '地平'], 地平上: ['Above', '地平の上'], 地平下: ['Below', '地平の下'], 天体: ['Body', '天体'], 星座度数: ['Sign Position', 'サインと度数'], 入宿: ['Lunar Mansion', '宿'], 方位: ['Azimuth', '方位'], 高度: ['Altitude', '高度'],
		这一刻: ['At This Moment', 'この時刻の値'], 所属: ['Belongs To', '所属'], 编号: ['Catalogue No.', 'カタログ番号'], 主要的星: ['Main Stars', '主な星'], 照亮: ['Illuminated', '輝面比'], 最高: ['Highest', '最大高度'],
		最高的时刻: ['Highest At', '最も高くなる時刻'], 用什么看: ['Seen With', '見るための道具'], 接下来: ['Coming Up', 'これからの天文現象'], 天象: ['Event', '現象'], 选中: ['Selected', '選択中'], 天色: ['Sky', '空の明るさ'], 夜: ['Night', '夜'], 白天: ['Daytime', '昼'],
	},
	page_dianji: {
		书名: ['Title', '書名'], 卷: ['Chapter', '巻'], 版本: ['Edition', '底本'], 来源: ['Text Source', 'テキストの出典'], 段: ['No.', '段落'], 标签: ['Tags', 'タグ'], 批注: ['Note', '注記'], 划线与批注: ['Highlights and Notes', '下線と注記'],
	},
	page_cntradition: {
		落在: ['Falls On', '支・干'], 断语: ['Reading', '判断'], 命盘: ['In This Chart', '命式'], 太岁在: ['Year Branch', '太歳'], 天干通支: ['Stem Stands With Branch', '天干が通じる支'], 十二星落宫: ['The Twelve Stars by Branch', '十二星の配置'], 苏国圣: ['Su Guosheng Text', '蘇国聖'], 金镖门: ['Jin Biao Men Text', '金鏢門'],
		卦辞与爻辞: ['Hexagram and Line Texts', '卦辞と爻辞'], 彖: ['Tuan Commentary', '彖伝'], 象: ['Xiang Commentary', '象伝'], 小象: ['Line Image', '小象'], 文言: ['Wenyan Commentary', '文言伝'], 爻: ['Line', '爻'], 画: ['Yin / Yang', '陰陽'],
		两卦取的象: ['Images of the Two Trigrams', '両卦の取象'], '《梅花易数》原文': ['Plum Blossom Numerology, Original Text', '『梅花易数』原文'], 八字规则: ['BaZi Rules', '四柱推命の基準'],
	},
	page_astrodata: {
		关系: ['Relation', '関係'], 亲属与往来: ['Family and Associates', '親族と交友'], 这些人的简介: ['About These People', 'これらの人物の略歴'], 大事年表: ['Life Events', '年表'], 年: ['Year', '年'], 岁: ['Age', '歳'], 事: ['Event', '出来事'], 月日: ['Date', '月日'], 行运: ['Period', '運'], 说明: ['Note', '備考'],
		名人库: ['Celebrity Database', '著名人データベース'], 人数: ['People', '人数'], 本页: ['This Page', 'このページ'], 身份: ['Known As', '肩書き'], 等级: ['Rating', '信頼度'], 条件: ['Filters', '絞り込み'], 名录: ['People', '名鑑'], 简介: ['Biography', '略歴'], 出生资料: ['Birth Data', '出生データ'],
	},
	page_verify: { 断语: ['Statement', '断語'], 结果: ['Result', '結果'], 依据: ['Evidence', '根拠'], 条件: ['Condition', '条件'] },
	page_xuanshi: { 栏目: ['Section', '項目'] },
};
