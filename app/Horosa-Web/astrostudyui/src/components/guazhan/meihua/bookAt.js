// 「翻原文」落到典籍书架里《梅花易数》的哪一卷哪一段。text = 那一段的开头:书库重排后段号变了,抽屉按它找回。
const BOOK = 'meihua-yishu';
const at = (chapter, paragraph, text)=>({ book: BOOK, mine: false, chapter, paragraph, text });

// 卷一 八卦萬物屬類:每卦一节
const GUA_AT = {
	乾: [142, '乾卦　一 金'], 坤: [172, '坤卦　八 土'], 震: [202, '震卦　四 木'], 巽: [232, '巽卦　五 木'],
	坎: [262, '坎卦　六 水'], 离: [291, '離卦　三 火'], 艮: [321, '艮卦　七 土'], 兑: [350, '兌卦　二 金'],
};
export const leixiangAt = (gua)=>(GUA_AT[gua] ? at(0, GUA_AT[gua][0], GUA_AT[gua][1]) : at(0, 141, '八卦萬物屬類'));

// 卷二 十八占
const TOPIC_AT = {
	tianshi: [38, '天時占第一'], renshi: [41, '人事占第二'], jiazhai: [44, '家宅占第三'], wushe: [46, '屋舍占第四'], hunyin: [48, '婚姻占第五'],
	shengchan: [59, '生產占第六'], yinshi: [61, '飲食占第七'], qiumou: [64, '求謀占第八'], qiuming: [66, '求名占第九'], qiucai: [68, '求財占第十'],
	jiaoyi: [71, '交易占第十一'], chuxing: [73, '出行占第十二'], xingren: [76, '行人占第十三'], yejian: [79, '謁見占第十四'], shiwu: [81, '失物占第十五'],
	jibing: [84, '疾病占第十六'], guansong: [89, '官訟占第十七'], fenmu: [91, '墳墓占第十八'],
};
export const topicAt = (key)=>(TOPIC_AT[key] ? at(1, TOPIC_AT[key][0], TOPIC_AT[key][1]) : at(1, 16, '體用總訣'));
export const yingAt = ()=>at(1, 137, '十應奧論');
