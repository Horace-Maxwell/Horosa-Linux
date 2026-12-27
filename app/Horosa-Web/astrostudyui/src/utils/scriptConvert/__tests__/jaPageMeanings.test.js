// 日文对照表(真表,不 mock):同一个词在不同页意思不同时,各页按本页的意思
import { toJa } from '../jaConverter';

describe('一词多义:各页按本页意思', ()=>{
	test('东方页不借西洋页 / 别页的译法', ()=>{
		expect(toJa('家人', 'guazhan')).not.toMatch(/家族/);      // 六爻:卦名
		expect(toJa('三主', 'guolao')).not.toMatch(/支配星/);     // 七政:命主・宮主・度主
		expect(toJa('主水', 'taiyi')).not.toMatch(/水星/);
		expect(toJa('转宫', 'dunjia')).not.toMatch(/ハウス/);     // 奇门:转盘排法
	});
	test('本页自己的译法保留', ()=>{
		expect(toJa('不落', 'astrochart')).toBe('沈まない');     // 恒星不没
		expect(toJa('转宫', 'cnyibu')).toBe('派生ハウス');       // 地占:以对方之宫为新命宫
		expect(toJa('三主', 'direction')).toMatch(/支配星/);
		expect(toJa('家人', 'calendar')).toBe('家族');
	});
	test('只在别页登记的词不被借到意思不同的页', ()=>{
		expect(toJa('王后', 'tarot')).toBe('クイーン');            // 宫廷牌;辅助盘里同字是星名
		expect(toJa('增益', 'tarot')).not.toMatch(/ウパチャヤ/);
		expect(toJa('世俗', 'tarot')).not.toMatch(/マンデン/);
		expect(toJa('一月', 'tarot')).not.toMatch(/第1月/);        // 十二月牌阵与二月…十二月同写
		expect(toJa('对冲', 'bazi')).not.toMatch(/オポジション/);
		expect(toJa('暂无行运数据', 'bazi')).not.toMatch(/トランジット/);
		expect(toJa('落陷', 'guolao')).not.toMatch(/減衰/);
		expect(toJa('中限', 'ziwei')).not.toMatch(/年数/);
		expect(toJa('木土', 'xingming')).not.toMatch(/木星/);
	});
	test('五运六气与占星卡片标题', ()=>{
		expect(toJa('中运', 'mingother')).not.toMatch(/ダシャー/);
		expect(toJa('主运', 'mingother')).not.toMatch(/年齢/);
		expect(toJa('围绕', 'astrochart')).not.toMatch(/^が/);      // 卡片标题不是连接用的半句
		expect(toJa('围绕', 'aspattail')).toMatch(/^が/);
	});
	// 英文手写目录(enCatalog SCOPED)里有、日文原先没有的分区:没有就按汉字回落(「三分」「冲」「時空亡」)
	test('手写目录里的分区日文也有', ()=>{
		expect(toJa('三分·左', 'aspect')).toBe('トライン・左');   // 年龄点 / 分配法的相位
		expect(toJa('对冲', 'aspect')).toBe('オポジション');
		expect(toJa('拱', 'geomancy cnyibu')).toBe('トライン');
		expect(toJa('围绕', 'classtitle')).toBe('取り囲み');
		expect(toJa('庙', 'aspnote')).toBe('ドミサイル');
		expect(toJa('侯', 'direction')).toBe('ラスアルハゲ');      // 单字星官名
		expect(toJa('（回归）', 'oob')).toBe('（戻り）');         // 月出界往回走,不是回归黄道
		expect(toJa('时空', 'horary')).toBe('時期と場所');
		expect(toJa('太白', 'xuanshi')).toBe('太白');
		expect(toJa('月限', 'guolao')).toBe('月限');
		expect(toJa('木火', 'elempair')).toBe('木火');           // 五行之组,不是木星–火星
		expect(toJa('生意', 'lingqian')).toBe('商売');
		expect(toJa('中平', 'lingqian')).toBe('中平');
		expect(toJa('小限', 'direction')).toBe('プロフェクション');
		expect(toJa('顺', 'pdmotion direction')).toBe('ダイレクト');
		expect(toJa('上升')).toBe('アセンダント');               // 分区外的浮层
		expect(toJa('上升', 'indiachart')).toBe('ラグナ');
	});
	test('分区另写不拿掉同一个词的全站译文', ()=>{
		expect(toJa('完成')).toBe('完了');
		expect(toJa('火土')).toBe('火星・土星');
		expect(toJa('月限')).toBe('月相');
	});
	test('星盘释义浮窗整行有日文', ()=>{
		expect(toJa('**意义**：代表身体、生计、财产、名誉和特权。', 'astromeaning')).toBe('**意味**：身体、生計、財産、名誉、特権を表す。');
		expect(toJa('**链接行星**：土星', 'astromeaning')).toBe('**関連する天体**：土星');
	});
	test('卦名「豫」与五兆「反制」', ()=>{
		expect(toJa('豫', 'huangji')).toBe('豫');                 // 卦名不换成「予」(字形表留旧字)
		expect(toJa('豫卦', 'guazhan')).toBe('豫卦');
		expect(toJa('犹豫')).not.toMatch(/豫/);                  // 一般词照常有整词译文
		expect(toJa('反制', 'wuzhao')).toBe('反制');
	});
	test('字形表不换成别的字、不换成旧字', ()=>{
		const KANJI = require('../ja/kanji.json');
		expect(KANJI['豫']).toBeUndefined();   // 卦名、豫州
		expect(KANJI['濾']).toBeUndefined();   // 不能成「沪」(上海)
		expect(KANJI['遥']).toBeUndefined();   // 常用字本身
		expect(KANJI['遙']).toBe('遥');
	});
	test('只登记在别的领域的词不借错意思', ()=>{
		expect(toJa('老人', 'babylon')).toBe('老人');               // 巴比伦星表的英仙座,不是老人星
		expect(toJa('老人', 'planetarium')).toBe('カノープス');
		expect(toJa('子宫', 'bodypart')).toBe('子宮');
		expect(toJa('子宫', 'ziwei')).toBe('子の宮');
		expect(toJa('方案名', 'zeri')).toBe('プラン名');            // 同页「保存方案 → プランを保存」
		expect(toJa('方案名', 'aianalysis')).toBe('プロファイル名');
		expect(toJa('#### 征象', 'astromeaning')).toBe('#### 象意');
		expect(toJa('关联 Osiris', 'egypt')).toBe('Osiris と関連');
		expect(toJa('第十二宫')).toBe('第12ハウス');
	});
	test('照原文的槽(名字 / 拼接的后半句):对照里有就译,同英文档', ()=>{
		expect(toJa('已保存方案「我的测试」(覆盖了同名的旧方案)', 'zeri')).toBe('プラン「我的测试」を保存しました（同名の古いプランを上書き）');
		expect(toJa('已保存方案「A」;方案已满 30 个，移除了最旧的「旧1」', 'zeri')).not.toMatch(/方案已满|移除/);
		expect(toJa('已导入：新增 2 个;覆盖 1 个(「甲」)', 'zeri')).toBe('インポートしました：新規 2件、上書き 1件（「甲」）');
		expect(toJa('已保存方案「我的测试」', 'zeri')).toMatch(/我的测试/);   // 名字没有对照,照原文
	});
	test('句式槽里的并列清单逐项译,同英文档', ()=>{
		expect(toJa('两次的排盘设置差在：宫制、黄道 等 2 项。')).toMatch(/ハウスシステム、/);
	});
	test('印占瑜伽强度档「弱」不当落陷', ()=>{
		expect(toJa('弱', 'yogalevel')).not.toMatch(/フォール/);
		expect(toJa('弱', 'indiachart')).toBe('フォール');
	});
	test('清单槽:整条对照先于拆分;单字句式每项都得查到', ()=>{
		expect(toJa('两次的排盘设置差在：5宫主受火土剋、月落不育座、燃烧 等 2 项。')).toMatch(/第5ハウスの?支配星が/);
		expect(toJa('主星、副星', 'bazi')).not.toMatch(/星星/);
		expect(toJa('征象', 'hellenastro')).toBe('シグニフィケーター');
	});
});

describe('程序拼的悬停 / 读屏提示按日文说法', ()=>{
	// 运行时日文档总是先装好繁体转换器(汉字回落 = 繁体再换日本字形),这里同样装上
	beforeAll(()=>{ const { setKanjiBase } = require('../jaConverter'); const { toHant, toHantClassic } = require('../hantConverter'); setKanjiBase(toHant, toHantClassic); });
	test('虚实点、紫微每宫的键盘提示', ()=>{
		expect(toJa('实年日')).toBe('実：年日柱');
		expect(toJa('虚时')).toBe('虚：時柱');
		expect(toJa('命 巳,回车看飞化,方向键往上下左右换宫', 'liureng')).toBe('命宮 巳、Return キーで飛化を表示、矢印キーで上下左右の宮に移動');
		expect(toJa('海王星', 'zeri')).toBe('海王星');
	});
});

describe('一行拆成几个节点时的半截', ()=>{
	test('中式各页的「宫 · 」「位 · 」写宮 / 位,不写成ハウス / ポジション', ()=>{
		['mingother', 'cnyibu', 'dunjia', 'guolao'].forEach((page)=>{
			expect(toJa('宫 · ', page)).toBe('宮 · ');
			expect(toJa('位 · ', page)).toBe('位 · ');
		});
	});
	test('带编号的照常', ()=>{ expect(toJa('宫 5', 'astrochart')).toBe('ハウス5'); });
});

// 太乙断法几行由计算引擎直接出繁体:句式按简体写,折成简体也要套得上;整句真有译文时不许停在「照汉字显示」
describe('引擎直接出繁体的整句', ()=>{
	test('太乙断法', ()=>{
		expect(toJa('主大將與主參將提太乙', 'taiyi')).toBe('主大将と主参将が太乙を提す');
		const line = '主將不發（主大將內宮迫，主參將外宮迫，主大將與主參將提太乙）；客將客參不出中門，杜塞無門。';
		expect(toJa(line, 'taiyi')).toBe('主将発せず（主大将内宮迫、主参将外宮迫、主大将と主参将が太乙を提す）；客将・客参が中門を出ず、杜塞して門なし。');
		expect(toJa('看風雲飛鳥從哪一方來：衝擊太乙所在的乾方，大敗之兆；從主目巳方來擊客，客敗；從客目午方來擊主，主敗；擁向主人陣，主人勝；擁向客人陣，客人勝。', 'taiyi')).toMatch(/^風雲や飛鳥がどの方角から来るかを見る。/);
	});
	test('照汉字显示的词仍照汉字', ()=>{ expect(toJa('主大將囚', 'taiyi')).toBe('主大将囚'); });
});

describe('解说句写成日文,不只换字形', ()=>{
	test('诀文与原文照汉字;解说有假名', ()=>{
		expect(toJa('吉。利见大人，利有攸往，所作必成。', 'cnyibu')).toMatch(/[ぁ-ん]/);
		expect(toJa('风五爻·匮乏·元素自给', 'cnyibu')).toBe('風五爻・欠乏・エレメント自給');
		expect(toJa('木星造作', 'cnyibu')).not.toMatch(/undefined/);
	});
});

describe('句式槽里再带括注 / 分号并列', ()=>{
	test('卜卦盘「可救济」、择日盘「相合」后面几条都译', ()=>{
		expect(toJa('（可救济：问卜者年轻且体貌合上升星座（自评确认））', 'auxchart')).toBe('（救済可能：相談者が若く、容姿がアセンダントのサインに合う（本人が確認））');
		expect(toJa('相合：时主星＝命主星（同星）；时主星是上升星座三方主之一（行星-星座统辖口径）', 'auxchart')).toBe('一致:時の支配星＝チャートルーラー（同一天体）；時の支配星がアセンダントのサインのトリプリシティ支配星の一つ（天体-サインの支配関係による方式）');
	});
	test('策天杂曜的取法(引擎直接出繁体)与英文同一句', ()=>{
		expect(toJa('辰起子時順數至生時', 'mingother')).toBe('辰を子の刻として起こし、生時まで順に数える');
		expect(toJa('祿前第八位', 'mingother')).toBe('禄の前の第八位');
	});

	it('几句话连着写、其中一句的句式写着句号:照样整句译', ()=>{
		const j = toJa('用神所临，约主旬内应。用神休囚，应之多迟（取远）。', 'cnyibu');
		expect(j).toMatch(/おおむね旬内に応じる。用神が休囚なら/);
	});
});
