// 英文报告里,中国术语头一次出现时在后面附原文。只附「认得原文才查得到书」的词:
// ① 英文是音译的(Tian Yi、Bai Hu);② 英文是意译、但它是行内的专名(七杀 = Seven Killings),名单在这里。
// 平常话(中指、内科、应迟、嫁娶)和由几个词拼出来的说法(贵神生将神、丁壬合木、水囚)不附,附了只是杂音。
const CRAFT = new Set(`
正官 七杀 正财 偏财 正印 偏印 食神 伤官 比肩 劫财 胎元 命宫 身宫 命宫宫干 用神 忌神 寡宿 孤辰 将星 驿马 华盖 桃花 天马 天德贵人 月德贵人 阴贵人 阳贵人 返吟 伏吟 医星
格局派 调候派 病药派 通关派 天干五合 天干相冲 地支三会 地支三合 地支六合 地支六冲 地支相刑 地支相害 地支相破
海中金 炉中火 大林木 路旁土 剑锋金 山头火 涧下水 城头土 白蜡金 杨柳木 泉中水 屋上土 霹雳火 松柏木 长流水 沙中金 山下火 平地木 壁上土 金箔金 覆灯火 天河水 大驿土 钗钏金 桑柘木 大溪水 沙中土 天上火 石榴木 大海水
三合 六合 天医 月德 天德 天德合 月德合 天贼 天火 福神 喜神 财神 岁破 月破 日破 月建 日建 日冲 日德 亡神 支德 三刑 六害 自刑 天煞 灾煞 灾杀 建除 黄黑道 黄道 黑道 紫白九星 物候
年柱 月柱 日柱 时柱 仙命 生成 合十 生入 生出 克入 克出 同旺 比和 五行齐全流通
上卦 下卦 本卦 变卦 互卦 错卦 综卦 动爻 体互 用互 六穿 对爻 泄气 假空 入日墓 临日建 临月建 回头生 回头克 化墓 官鬼 妻财 兄弟 子孙 父母
三日住 本位 四正拱照 忌限 正曜 副曜 夜啼关 岁前 庙旺 入垣 失垣 落陷 度主 宫主 正宫 恶宫 恩 仇 难 喜格 忌格 合格 命坐两歧 日月失所 月空 垣 庙 陷 闲
原神 天星 建星
初传 中传 末传 干上神 支上神 行年 行年上神 本命 本命上神 闭口 间传 落空地 六仪 暗鬼 干墓 墓神 四墓 支将 入课 旬空 逢空
天地合德 将干近合 支六合 移神法 换将法 换日辰法 移星换将 三奇合 三合补字 所临之支
休门 生门 伤门 杜门 景门 死门 惊门 开门 月门 日门 火门 水门 鬼门 三门 入墓 星门入墓 干合 奇仪相合 天子巡狩 三奇入墓 三奇得使 三奇受制 三奇桃花 日马 年马
主大将 主参将 客大将 客参将 定大将 定参将 五将 长数 短数 上和数 次和数 下和数 厄会 值日宿 五福主事 主客胜负 多少占胜负 主客关系 风云飞鸟 孤单成败 分野 雷公入水 临津问道 狮子反掷 白云卷空 猛虎相拒 白龙得云 回军无言
从 违 休 咎 旺 相 囚 死 王 废 没 胎 孤 籥 兆 本兆 化鬼 进鬼 时驿马 年驿马 日驿马 射覆 扶乡 抑乡
胎星 命星 身星 元辰禽 胎宫 科名星 寿数星 年禽 月禽 日禽 时禽 翻禽 倒将 福禄上格 贫贱下命 活曜
用宫 离心 得配 起宫 天数成卦 地数成卦 三清 雷祖 玉皇 玉皇大帝 城隍
天格 人格 地格 外格 总格 佛道 仙道 人道 修罗道 阿修罗道 鬼道 饿鬼道 畜生道 交互格
夫妻 子女 财帛 疾厄 迁移 交友 官禄 田宅 福德 来因宫 交友宫 夫妻宫 子女宫 财帛宫 疾厄宫 迁移宫 官禄宫 田宅宫 福德宫 父母宫 兄弟宫 相貌宫 男女宫 武贵 富贵 破格
圣意 东坡解 碧仙注 解曰
`.trim().split(/\s+/));
const DAY_OFFICER = /^[建除满平定执破危成收开闭][日星]$/;
// 由几个词拼出来的说法:五行加旺衰、两支三支的合冲会刑、「谁生谁 / 谁克谁」。每个词自己已经讲过
const BUILT = /^(?:[金木水火土][旺相休囚死]|(?!甲乙)[㐀-鿿]{2,3}[合会][金木水火土]|[甲乙丙丁戊己庚辛壬癸]{2}[合冲]|[子丑寅卯辰巳午未申酉戌亥]{2,3}(?:[合冲害刑破穿]|自刑|会局|合局)|[生克](?:父母|兄弟|子孙|妻财|官鬼)|(?:人元|贵神|将神|地分)[生克].+|[㐀-鿿]{2}同[气性]|[天地人][生克][天地人]|[上下][生克][上下])$/;
// 英文里有没有拼音写的词(Tian、Bai Hu)。英语里本来就有的短词不算
const SYLLABLE = /^(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?(?:iang|iong|uang|ang|eng|ing|ong|ian|iao|uai|uan|ai|ei|ao|ou|an|en|in|un|ia|ie|iu|ua|ui|uo|üe|ue|er|a|o|e|i|u|ü)$/;
const ENGLISH = new Set('a an the in on to do me he she we no so go pan can man men ten sun run fan gun hang long song sing king ring wing bang gang be by at tie die lie pie too wan bin pin tin win ban ran tan pen hen den dan sue due cue one come some done gone sake take make like fire wire hire tire pure sure cure rude use are ate age ice woe toe foe hoe see bee fee qi yin yang tai'.split(' '));
const romanized = (out)=>`${out}`.split(/[^A-Za-zü]+/).some((w)=>/^[A-Z]/.test(w) && !ENGLISH.has(w.toLowerCase()) && SYLLABLE.test(w.toLowerCase()));

// 条文归类里的「兄弟」「子女」是平常话,不是六亲、宫位的名目
export const PLAIN_KIN = '-兄弟 -子女 -父母 -夫妻';
// extra = 这一门自己的专名(字符串,空格分开);前面带减号的 = 在这一门里是平常话,不附
export function worthOriginal(src, out, extra){
	if(BUILT.test(src) || (typeof extra === 'string' && ` ${extra} `.indexOf(` -${src} `) >= 0)){ return false; }
	return CRAFT.has(src) || DAY_OFFICER.test(src) || (typeof extra === 'string' && ` ${extra} `.indexOf(` ${src} `) >= 0) || romanized(out);
}
